import {randomInt,randomUUID} from 'node:crypto';
import {mkdirSync,readFileSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {dirname} from 'node:path';
import {WorkspaceError} from './store.mjs';

const initial = () => ({
  commands:[],timers:[],quotes:[],nextQuote:1,
  queue:{open:false,entries:[]},raffle:null,poll:null,
  loyalty:{enabled:false,points:1,interval:60,accounts:{},rewards:[],pending:[]}
});
const providers=['twitch','kick','youtube'];
const reserved=new Set(['!quote','!addquote','!join','!leave','!queue','!raffle','!vote','!loyalty','!redeem','!password','!link','!game','!score']);
const valid=(condition,message,status=422)=>{if(!condition)throw new WorkspaceError(status,message)};
const stale=condition=>valid(condition,'That item changed. Refresh and try again.',409);
const text=(value,max)=>{
  valid(typeof value==='string'&&value.trim()&&value.trim().length<=max&&!/[\x00-\x1F\x7f]/u.test(value),
    `Enter text of up to ${max} characters on one line.`);
  return value.trim();
};
const number=(value,min,max)=>{
  valid(Number.isSafeInteger(value)&&value>=min&&value<=max,`Enter a whole number from ${min} to ${max}.`);
  return value;
};
const target=(value,any=false)=>{
  valid(providers.includes(value)||(any&&value==='any'),'Choose a chat platform.');
  return value;
};
const outbound=value=>{
  const result=text(value,280);
  valid(!/^[!/.]/u.test(result),'Start a reply with text instead of a command.');
  return result;
};
function remove(items,id){
  const index=items.findIndex(item=>item.id===id);
  stale(index>=0);
  items.splice(index,1);
}
function addQuote(r,value){
  const quote=text(value,240);
  valid(r.quotes.length<500,'Remove a quote before adding another.');
  const id=r.nextQuote++;
  r.quotes.push({id,text:quote});
  return id;
}
function upsert(items,next,key,limit) {
  const index=items.findIndex(row=>row[key]===next[key]);
  valid(index>=0||items.length<limit,'Remove an entry before adding another.');
  if(index===-1)items.push(next);
  else items[index]=next;
}
const state=()=>({enabled:false,seen:new Map(),cooldown:new Map(),due:new Map(),lines:new Map(),log:[],revision:0});
const publicPerson=({name,platform,id})=>({name,platform,id});

export function createChatTools({file,time=Date.now,createId=randomUUID,post,notify=()=>{}}={}) {
  let rooms={live:initial(),rehearsal:initial()};
  const runtime={live:state(),rehearsal:state()};
  let warning='',blocked=false,dirty=false,closed=false;
  if(file){
    try {
      const raw=JSON.parse(readFileSync(file,'utf8'));
      valid(raw?.version===1,'Unsupported version.');
      for (const mode of ['live','rehearsal']) {
        const item=raw.rooms[mode];
        valid(Array.isArray(item?.commands)&&Array.isArray(item?.timers)&&Array.isArray(item?.quotes)&&
          Array.isArray(item?.queue?.entries)&&Array.isArray(item?.loyalty?.pending)&&Array.isArray(item?.loyalty?.rewards)&&
          item.loyalty.accounts&&typeof item.loyalty.accounts==='object','Invalid data.');
      }
      rooms=raw.rooms;
    } catch (error) {
      if(error.code!=='ENOENT'){
        warning='Could not load Chat tools. Restore its data file and restart Lyv.';
        blocked=true;
      }
    }
  }
  function check(mode){
    valid(mode==='live'||mode==='rehearsal','Choose Live or Rehearsal.');
    return runtime[mode];
  }
  function save(){
    if(!file||!dirty||blocked)return;
    const temp=file+'.'+randomUUID()+'.tmp';
    try{
      mkdirSync(dirname(file),{recursive:true});
      writeFileSync(temp,JSON.stringify({version:1,rooms}),{flag:'wx',mode:0o600,flush:true});
      renameSync(temp,file);
      dirty=false;
      warning='';
    }catch{
      warning='Chat tools could not save changes. Check disk space and folder access.';
      try{rmSync(temp,{force:true})}catch{}
    }
  }
  function changed(mode,persist=true){
    if(persist)dirty=true;
    runtime[mode].revision++;
    notify(mode);
  }
  function snapshot(mode){
    const rt=check(mode);
    const {commands,timers,quotes,queue,raffle,poll,loyalty}=rooms[mode];
    const {accounts,pending,...config}=loyalty;
    const leaders=Object.values(accounts).sort((a,b)=>b.balance-a.balance).slice(0,25)
      .map(({name,platform,balance})=>({name,platform,balance}));
    return structuredClone({mode,enabled:rt.enabled,revision:rt.revision,warning,commands,timers,quotes,
      queue:{open:queue.open,entries:queue.entries.map(publicPerson)},
      raffle:raffle&&{id:raffle.id,title:raffle.title,platform:raffle.platform,phase:raffle.phase,
        count:raffle.entries.length,winner:raffle.winner},
      poll:poll&&{id:poll.id,platform:poll.platform,question:poll.question,options:poll.options,
        counts:poll.counts,open:poll.open,deadline:poll.deadline},
      loyalty:{...config,leaders,pending:pending.map(({key,...entry})=>entry)},log:rt.log});
  }
  function say(mode,platform,reply){
    const rt=runtime[mode];
    const limit=platform==='youtube'?200:500;
    const body=reply.replace(/[\x00-\x1F\x7f]/gu,' ').slice(0,limit).replace(/[\uD800-\uDBFF]$/u,'');
    if(!rt.enabled||/^[!/.]/u.test(body.trimStart()))return;
    const row={at:time(),platform,text:body,status:mode==='live'?'sending':'preview'};
    rt.log.unshift(row);
    rt.log.length=Math.min(20,rt.log.length);
    changed(mode,false);
    if(mode==='rehearsal')return;
    Promise.resolve().then(()=>{
      if(closed||!rt.enabled||!post)throw new Error();
      return post(platform,body);
    }).then(result=>{row.status=result===false?'failed':'sent'},()=>{row.status='failed'})
      .finally(()=>{if(!closed)changed(mode,false)});
  }
  function finishPoll(mode){
    const p=rooms[mode].poll;
    if(!p?.open)return;
    p.open=false;
    say(mode,p.platform,'Poll closed · '+p.options.map((choice,i)=>choice+' '+p.counts[i]).join(' / '));
    changed(mode);
  }
  function tick(){
    if(closed)return;
    const now=time();
    for(const mode of ['live','rehearsal']){
      const rt=runtime[mode],r=rooms[mode];
      if(r.poll?.open&&now>=r.poll.deadline)finishPoll(mode);
      if(!rt.enabled)continue;
      for(const timer of r.timers){
        if(now>=rt.due.get(timer.id)){
          rt.due.set(timer.id,now+timer.interval*1000);
          if((rt.lines.get(timer.id)??0)<timer.minLines)continue;
          rt.lines.delete(timer.id);
          say(mode,timer.platform,timer.text);
        }
      }
      for(const [key,until] of rt.cooldown)if(until<=now)rt.cooldown.delete(key);
    }
    save();
  }
  const interval=setInterval(tick,1000);
  interval.unref();
  function execute(mode,value){
    const rt=check(mode);
    valid(!blocked&&!closed,warning||'Chat tools closed.',503);
    valid(value&&typeof value.action==='string','Choose a Chat tools action.');
    const r=rooms[mode],l=r.loyalty;
    const {action,id}=value;
    const now=time();
    let announcement;
    switch(action){
      case 'enabled':
        valid(typeof value.enabled==='boolean','Choose on or off.');
        rt.enabled=value.enabled;
        rt.due.clear();
        rt.lines.clear();
        if(rt.enabled)for(const t of r.timers)rt.due.set(t.id,now+t.interval*1000);
        break;
      case 'command.save': {
        const command=text(value.command,33).toLowerCase();
        valid(/^![a-z0-9_-]{1,32}$/.test(command)&&!reserved.has(command),'Choose a free command such as !socials.');
        const permission=value.permission??'everyone';
        valid(['everyone','moderator','broadcaster'].includes(permission),'Choose who can use this command.');
        let platform=target(value.platform??'any',true);
        if(permission!=='everyone'){
          valid(platform==='any'||platform==='twitch','Restricted commands require Twitch.');
          platform='twitch';
        }
        upsert(r.commands,{command,permission,reply:outbound(value.reply),platform,
          cooldown:number(value.cooldown??10,2,3600)},'command',100);
        break;
      }
      case 'command.remove':
        stale(r.commands.some(c=>c.command===value.command));
        r.commands=r.commands.filter(c=>c.command!==value.command);
        break;
      case 'timer.save': {
        const timer={id:createId(),platform:target(value.platform),text:outbound(value.text),interval:number(value.interval,60,86400),
          minLines:number(value.minLines??0,0,100)};
        valid(r.timers.length<20,'Remove a timer before adding another.');
        r.timers.push(timer);
        if(rt.enabled)rt.due.set(timer.id,now+timer.interval*1000);
        break;
      }
      case 'timer.remove':remove(r.timers,id);rt.due.delete(id);rt.lines.delete(id);break;
      case 'quote.add':addQuote(r,value.text);break;
      case 'quote.remove':remove(r.quotes,id);break;
      case 'queue.open':case 'queue.close':r.queue.open=action==='queue.open';break;
      case 'queue.next':{
        const first=r.queue.entries[0];
        stale(first&&first.id===id);
        r.queue.entries.shift();
        announcement=[first.platform,'Next up · '+first.name];break;
      }
      case 'queue.remove':remove(r.queue.entries,id);break;
      case 'raffle.open':{
        stale(!r.raffle||['drawn','cancelled'].includes(r.raffle.phase));
        r.raffle={id:createId(),platform:target(value.platform),title:text(value.title,90),phase:'open',entries:[],winner:null};
        announcement=[r.raffle.platform,'Giveaway · '+r.raffle.title+' · Type !raffle to enter.'];break;
      }
      case 'raffle.close':case 'raffle.draw':case 'raffle.cancel':{
        const f=r.raffle;
        stale(f&&id===f.id&&['open','closed'].includes(f.phase));
        if(action==='raffle.draw'){
          valid(f.phase==='closed'&&f.entries.length,'Close entries and check that someone entered before drawing.',409);
          f.winner=f.entries[randomInt(f.entries.length)].name;f.phase='drawn';
          announcement=[f.platform,'Winner · '+f.winner+' won '+f.title];
        }else{
          f.phase=action==='raffle.cancel'?'cancelled':'closed';
          announcement=[f.platform,'Giveaway '+f.phase+' · '+f.title];
        }
        break;
      }
      case 'poll.start':{
        stale(!r.poll?.open);
        valid(Array.isArray(value.options)&&value.options.length>=2&&value.options.length<=5,'Use 2 to 5 choices.');
        const options=value.options.map(o=>text(o,35));
        valid(new Set(options.map(o=>o.toLowerCase())).size===options.length,'Use distinct choices.');
        r.poll={id:createId(),question:text(value.question,90),platform:target(value.platform),options,
          deadline:now+number(value.seconds,15,1800)*1000,counts:options.map(()=>0),votes:[],open:true};
        announcement=[r.poll.platform,'Poll · '+r.poll.question+' · '+options.map((o,i)=>(i+1)+' '+o).join(' / ')+' · !vote 1'];
        break;
      }
      case 'poll.close':stale(r.poll?.open&&r.poll.id===id);finishPoll(mode);break;
      case 'loyalty.configure':{
        valid(typeof value.enabled==='boolean','Choose whether to award points.');
        Object.assign(l,{enabled:value.enabled,points:number(value.points,1,1000),interval:number(value.interval,30,3600)});
        break;
      }
      case 'reward.save':{
        const code=text(value.code,24).toLowerCase();
        valid(/^[a-z0-9_-]+$/.test(code),'Choose a reward code using letters, numbers, - or _.');
        upsert(l.rewards,{code,name:text(value.name,60),cost:number(value.cost,1,100000)},'code',20);break;
      }
      case 'reward.remove':
        stale(l.rewards.some(item=>item.code===value.code));
        l.rewards=l.rewards.filter(item=>item.code!==value.code);break;
      case 'reward.resolve':{
        const item=l.pending.find(row=>row.id===id);
        stale(item);
        valid(['fulfilled','refunded'].includes(value.decision),'Choose fulfil or refund.');
        if(value.decision==='refunded')l.accounts[item.key].balance+=item.cost;
        remove(l.pending,id);
        announcement=[item.platform,'Reward '+value.decision+' · '+item.name+' · '+item.reward];break;
      }
      default:throw new WorkspaceError(422,'Unknown Chat tools action.');
    }
    changed(mode);
    save();
    if(announcement)say(mode,...announcement);
    return snapshot(mode);
  }
  function identify(mode,msg) {
    if(!check(mode).enabled||closed||msg?.replayed||msg?.own||msg?.isOwn||typeof msg?.text!=='string'||
      (msg.status!=null&&msg.status!=='visible'))return;
    const platform=msg.provider??msg.platform;
    if(!providers.includes(platform)&&!(mode==='rehearsal'&&['local','rehearsal'].includes(platform)))return;
    const name=String(msg.name||'Viewer').replace(/[\x00-\x1F\x7f]/gu,' ').slice(0,80);
    const author=msg.authorId||(mode==='rehearsal'?name.normalize('NFKC').toLowerCase():null);
    if(!author)return;
    const channel=String(msg.channelId??'');
    const key=JSON.stringify([platform,channel,String(author)]);
    const messageId=msg.providerId??msg.id;
    const receipt=messageId?JSON.stringify([platform,channel,messageId]):null;
    const [cmd,...words]=msg.text.trim().toLowerCase().split(/\s+/u);
    const arg=words.join(' ');
    const r=rooms[mode];
    const custom=r.commands.find(c=>c.command===cmd&&(c.platform==='any'||c.platform===platform));
    const claimed=!!custom||cmd==='!quote'||cmd==='!addquote'||cmd==='!queue'||(cmd==='!join'&&r.queue.open)||
      (cmd==='!leave'&&r.queue.entries.some(e=>e.key===key))||
      (cmd==='!raffle'&&r.raffle?.phase==='open'&&r.raffle.platform===platform)||
      (cmd==='!vote'&&r.poll?.open===true&&r.poll.platform===platform)||
      (r.loyalty.enabled&&['!loyalty','!redeem'].includes(cmd));
    return {name,key,receipt,platform,channel,cmd,arg,custom,claimed};
  }
  function receive(mode,msg){
    const user=identify(mode,msg);
    if(!user)return false;
    const {name,key,receipt,platform,channel,cmd,arg,custom,claimed}=user;
    const rt=runtime[mode],r=rooms[mode],l=r.loyalty,now=time();
    if(receipt){
      if(rt.seen.has(receipt))return rt.seen.get(receipt);
      rt.seen.set(receipt,claimed);
      if(rt.seen.size>8000)rt.seen.delete(rt.seen.keys().next().value);
    }
    for(const timer of r.timers)if(timer.platform===platform&&timer.minLines)
      rt.lines.set(timer.id,(rt.lines.get(timer.id)??0)+1);
    const bucket=JSON.stringify([platform,channel,cmd]);
    function reply(body,seconds=3){
      if(rt.cooldown.get(bucket)>now)return;
      rt.cooldown.set(bucket,now+seconds*1000);
      say(mode,platform,body);
    }
    if(l.enabled){
      const account=l.accounts[key];
      if(!account||now>=account.at+l.interval*1000){
        l.accounts[key]={name,platform,at:now,balance:(account?.balance??0)+l.points};
        changed(mode);
      }
    }
    if(!claimed)return false;
    const role=mode==='live'&&platform==='twitch'?msg.role:null;
    const canModerate=role==='moderator'||role==='broadcaster';
    if(custom){
      const permission=custom.permission??'everyone';
      if(permission==='everyone'||(permission==='moderator'&&canModerate)||(permission==='broadcaster'&&role==='broadcaster'))
        reply(custom.reply.replaceAll('{user}',()=>name),custom.cooldown);
    }else if(cmd==='!addquote'){
      if(!canModerate||rt.cooldown.get(bucket)>now)return true;
      let id;
      try{id=addQuote(r,msg.text.trim().slice(cmd.length))}
      catch(error){if(error instanceof WorkspaceError)return true;throw error}
      changed(mode);
      reply('Saved quote #'+id+'.');
    }else if(cmd==='!quote'){
      const quote=arg?r.quotes.find(q=>String(q.id)===arg.replace(/^#/,'')):r.quotes.length?r.quotes[randomInt(r.quotes.length)]:null;
      reply(quote?'#'+quote.id+' · '+quote.text:'No matching quote yet.');
    }else if(['!join','!leave','!queue'].includes(cmd)){
      const q=r.queue,position=q.entries.findIndex(entry=>entry.key===key);
      if(cmd==='!join'||arg==='join'){
        if(q.open&&position<0&&q.entries.length<500){
          q.entries.push({key,name,platform,id:createId()});changed(mode);
        }
      }else if(cmd==='!leave'||arg==='leave'){
        if(position>=0){q.entries.splice(position,1);changed(mode)}
      }else reply('Queue · '+(q.open?'open':'closed')+' · '+q.entries.length+' waiting'+
          (position>=0?' · '+name+' is #'+(position+1):q.open?' · !queue join':''));
    }else if(cmd==='!raffle'){
      if(r.raffle.entries.length<10000&&!r.raffle.entries.some(e=>e.key===key)){
        r.raffle.entries.push({key,name});changed(mode);
      }
    }else if(cmd==='!vote'){
      const p=r.poll;
      if(now>=p.deadline)finishPoll(mode);
      else if(p.votes.length<10000&&!p.votes.includes(key)){
        const index=p.options.findIndex((o,i)=>o.toLowerCase()===arg||String(i+1)===arg);
        if(index>=0){p.counts[index]++;p.votes.push(key);changed(mode)}
      }
    }else if(cmd==='!loyalty'){
      const rewards=l.rewards.map(row=>row.code+' '+row.cost).join(', ');
      reply('Points · '+name+' has '+l.accounts[key].balance+(rewards?' · !redeem code · '+rewards:''));
    }else if(cmd==='!redeem'){
      const reward=l.rewards.find(item=>item.code===arg),account=l.accounts[key];
      if(!reward)reply('Use !loyalty to find a reward code.');
      else if(account.balance<reward.cost)reply('Points · '+name+' needs '+(reward.cost-account.balance)+' more.');
      else if(l.pending.length>=500)reply('Rewards are full. Try again later.');
      else {
        account.balance-=reward.cost;
        l.pending.push({id:createId(),key,name,platform,reward:reward.name,cost:reward.cost});
        changed(mode);save();
        reply('Reward requested · '+name+' · '+reward.name);
      }
    }
    return true;
  }
  function close(){closed=true;clearInterval(interval);save()}
  return {snapshot,execute,receive,claims:(mode,msg)=>!!identify(mode,msg)?.claimed,tick,close};
}
