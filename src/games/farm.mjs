import {bonusSeconds,chores,crops,goods,maxBonus,npcs,places,upgrades} from '../../public/games/farm-data.js';

const cropIds=Object.keys(crops),tasks=Object.keys(chores),residents=Object.keys(npcs);
const producers=Object.fromEntries(tasks.map(id=>[chores[id].item,id]));
const npcAt=Object.fromEntries(residents.flatMap(id=>[[npcs[id].place,id],[npcs[id].name.toLowerCase(),id],[id,id]]));
const alias={plant:'sow',harvest:'reap',visit:'go',bring:'deliver',ship:'sell',work:'chore'};
const signs=Object.fromEntries(Object.entries(places).map(([id,label])=>[label.toLowerCase(),id]));
const seedAlias={carrots:'carrot',cabbages:'cabbage',tomatoes:'tomato',pumpkins:'pumpkin',strawberry:'berry',strawberries:'berry',fruit:'berry',wheat:'grain'};
const verbs=['sow','water','mulch','reap','sell','chore','talk','go','deliver','skip','upgrade','grain','fruit'];
const choose=(cmd,label)=>({cmd:'!'+cmd,label});
const choices=[
  choose('sow grain','Plant grain'),choose('water','Water'),choose('mulch','Compost'),
  choose('reap','Harvest'),choose('sell','Sell surplus'),choose('talk baker','Meet Pip'),choose('deliver','Deliver')
];
const actions=[choose('chore coop','Gather eggs'),choose('go mill','Visit mill'),choose('upgrade','Improve tools')];
const hint='Plant with !sow grain, then !water and !reap. Try !coop for eggs or !work for a high-paying chore. !talk baker starts a request. !quest repeats it. !sell protects requested goods.';
const help=hint+' Chores pay +1 coin per 12s left undone, up to +4. !go mill visits the mill. !deliver turns in your request, !skip cancels. !upgrade buys tools. Also talk to merchant, smith, innkeeper or keeper. One action per 0.8s each.';
const noticeMs=3500;
const own=(obj,key)=>Object.hasOwn(obj,key);
const valid=(obj,key)=>own(obj,key)?key:null;
const lookup=(obj,key)=>own(obj,key)?obj[key]:null;
const number=(player,fallback)=>Number.isSafeInteger(+player.key)&&+player.key>0?+player.key:fallback;
const count=(m,item)=>m.bag[item]||0;
const stack=(item,qty)=>goods[item].name+' ×'+qty;
const coins=n=>n+' coin'+(n===1?'':'s');
const premium=n=>n?' · +'+coins(n):'';
const seconds=ms=>Math.ceil(ms/1000)+'s';
const bonus=elapsed=>Math.min(maxBonus,Math.floor(Math.max(0,elapsed)/(bonusSeconds*1000)));
const ripe=(s,m)=>!!m.crop&&s.now>=m.readyAt;
const extra=(s,m)=>ripe(s,m)?bonus(s.now-m.readyAt):0;
const goal=s=>36+20*Math.max(0,s.workers-1);
const jobs=s=>2+Math.ceil(Math.max(0,s.workers-1)/2);
const weather=s=>['Sunshine','High clouds','Golden hour','Morning mist'][Math.floor((s.now-(s.startedAt??s.now))/60000)%4];
const taskBonus=(s,id)=>bonus(s.now-(s.last[id]??s.startedAt??s.now));
const wait=(s,m,id)=>Math.max(0,(m?.until[id]||0)-s.now);
const reward=(s,m,id)=>chores[id].coins+taskBonus(s,id)+Number(m?.tools>=2);
const quantity=(m,id)=>chores[id].yield+Number(m.tools>=3);
const harvest=m=>crops[m.crop].yield+m.quality+Number(m.tools>=1);
const saleAmount=(m,id)=>Math.max(0,count(m,id)-(m.quest?.item===id?m.quest.qty:0));
const surplus=m=>Object.keys(m.bag).reduce((sum,id)=>sum+saleAmount(m,id),0);
const done=(m,q=m.quest)=>q?.visited&&count(m,q.item)>=q.qty;
const taskInfo=(s,m,id)=>({id,place:chores[id].place,bonus:taskBonus(s,id),reward:reward(s,m,id),readyIn:wait(s,m,id)});
function bestTask(s,m){
  let best;
  for(const id of tasks){
    if(wait(s,m,id))continue;
    if(!best||reward(s,m,id)>reward(s,m,best))best=id;
  }
  return best;
}
function farmer(n){
  return {n,place:'field',action:'idle',task:null,at:0,earned:0,
    crop:null,seed:'grain',plantedAt:0,readyAt:0,watered:false,quality:0,
    stageAt:0,stageGrowth:0,bag:{},until:{},coins:0,points:0,tools:0,level:1,
    quests:0,quest:null,completed:{},shipped:0,harvests:0,chores:0,working:false,
    feedback:'Sow a crop or visit a neighbour.'};
}
function create({legacy={},now=0}={}){
  return {realtime:true,now,startedAt:null,people:new Map(),serial:0,turn:0,
    season:Number.isSafeInteger(legacy.expeditions)?legacy.expeditions:0,
    workers:0,output:0,quests:0,last:{},notice:null,ended:false};
}
function join(s,player,{returning}={}){
  if(s.people.has(player.key))return s.people.get(player.key);
  const n=number(player,++s.serial),m=returning||farmer(n);
  m.n=n;
  s.people.set(player.key,m);
  return m;
}
function leave(s,key){
  if(s.notice?.n===s.people.get(key)?.n)s.notice=null;
  s.people.delete(key);
}
// Advance only on the pause-aware room clock. A sleeping browser can catch
// up from a timestamp without replaying each tick, growing or paying twice.
function tick(s,ctx){
  const now=typeof ctx==='number'?ctx:ctx.now;
  if(s.ended||!(now>s.now))return null;
  const before=s.now;
  s.now=now;
  // The village moves before the first viewer acts. Only actions start
  // the harvest and shared chore clocks.
  let changed=Math.floor(now/1000)!==Math.floor(before/1000);
  if(s.notice&&now-s.notice.at>=noticeMs){s.notice=null;changed=true;}
  if(!changed)for(const m of s.people.values()){
    if(m.crop&&m.readyAt>before&&now>=m.readyAt){changed=true;break;}
  }
  return changed?{}:null;
}
// Watering multiplies remaining time by .75. Saving the progress at the
// instant of watering keeps the visual plant from jumping between stages.
function growth(s,m){
  if(!m.crop)return 0;
  if(ripe(s,m))return 1;
  return m.stageGrowth+(1-m.stageGrowth)*(s.now-m.stageAt)/(m.readyAt-m.stageAt);
}
function instructions(s,m){
  const q=m?.quest;
  if(!q)return 'Try !talk baker to meet Pip.';
  if(done(m))return 'Ready for '+npcs[q.npc].name+' · !deliver';
  const parts=[goods[q.item].name+' '+Math.min(q.qty,count(m,q.item))+'/'+q.qty];
  if(count(m,q.item)<q.qty){
    const id=producers[q.item];
    if(id)parts.push('!chore '+id+(wait(s,m,id)?' in '+seconds(wait(s,m,id)):''));
    else if(!m.crop)parts.push('!sow '+q.item);
    else if(ripe(s,m))parts.push(crops[m.crop].name+' ready · !reap');
    else parts.push(crops[m.crop].name+' in '+seconds(m.readyAt-s.now));
  }
  if(!q.visited)parts.push('!go '+q.visit);
  return parts.join(' · ');
}
const questHint=(s,player)=>instructions(s,s.people.get(player.key));

// Public chat may repeat the request. Keep inventory and timers private.
function query(s,player,text){
  if(text!=='!quest')return null;
  const m=s.people.get(player?.key),q=m?.quest;
  if(!q)return 'Meet Pip with !talk baker.';
  const source=producers[q.item]?'!'+producers[q.item]:'!sow '+q.item;
  return ['#'+m.n,npcs[q.npc].name,stack(q.item,q.qty)+' ('+source+')',
    q.visited?'Trip complete':'!go '+q.visit,'!deliver'].join(' · ');
}

// The parser canonicalizes chat aliases without mutating the farm. When a
// first action auto-joins, entryError checks the proposed (or saved) seat.
function normalize(s,raw,m){
  const match=/^!([a-z]+)(?: ([a-z]+))?$/.exec(String(raw).trim().toLowerCase().replace(/\s+/g,' '));
  if(!match)return null;
  let [,verb,arg]=match;
  if(own(chores,verb)&&!arg){arg=verb;verb='chore';}
  verb=lookup(alias,verb)||verb;
  if(!verbs.includes(verb))return null;
  if(verb==='sow'){
    arg=lookup(seedAlias,arg)||arg||m?.seed||'grain';
    if(!own(crops,arg))return null;
  }else if(verb==='chore'){
    if(arg&&!own(chores,arg))return null;
    // Resolve !work only after an enrolled farmer's personal timer is known.
    if(!arg&&m)arg=bestTask(s,m);
  }else if(verb==='talk'){
    arg=lookup(npcAt,arg||'baker');
    if(!arg)return null;
    if(m?.quest&&!m.quest.visited&&m.quest.visit===npcs[arg].place)return '!go '+m.quest.visit;
  }else if(verb==='go'){
    const npc=lookup(npcAt,arg);
    arg=valid(places,arg)||lookup(signs,arg)||npcs[npc]?.place||lookup(chores,arg)?.place;
    if(!arg)return null;
  }else if(arg)return null;
  return '!'+verb+(arg?' '+arg:'');
}
function invalid(s,m,cmd){
  if(s.ended)return 'The market charter is complete.';
  if(!cmd)return 'Try !sow carrot, !chore coop or !talk baker.';
  if(!m)return '';
  const [verb,arg]=cmd.slice(1).split(' ');
  switch(verb){
    case 'sow':if(m.crop)return ripe(s,m)?'Use !reap before planting.':'Your field is already growing '+m.crop+'.';break;
    case 'water':case 'mulch':
      if(!m.crop)return 'Plant first with !sow carrot.';
      if(ripe(s,m))return 'Your crop is ready. Use !reap.';
      if(verb==='water'&&m.watered)return 'Already watered.';
      if(verb==='mulch'&&m.quality)return 'Already mulched.';
      break;
    case 'reap':
      if(!m.crop)return 'Plant first with !sow carrot.';
      if(!ripe(s,m))return 'Harvest in '+seconds(m.readyAt-s.now)+'.';
      break;
    case 'chore':
      if(!arg)return 'Your chores are resting. Try the town or your field.';
      if(wait(s,m,arg))return chores[arg].name+' again in '+seconds(wait(s,m,arg))+'.';
      break;
    case 'talk':if(m.quest)return 'Finish '+m.quest.title+' or use !skip.';break;
    case 'go':if(m.place===arg)return 'Already at '+places[arg]+'.';break;
    case 'deliver':if(!done(m))return instructions(s,m);break;
    case 'skip':if(!m.quest)return 'No active request.';break;
    case 'sell':if(!surplus(m))return m.quest?'No surplus. Requested goods are set aside.':'Gather something to sell first.';break;
    case 'upgrade':
      if(!upgrades[m.tools])return 'All three upgrades equipped.';
      if(m.coins<upgrades[m.tools].price)return 'Save '+upgrades[m.tools].price+' coins for '+upgrades[m.tools].name+'.';
      break;
  }
  return '';
}
function orderError(s,cmd,player){
  const m=s.people.get(player?.key);
  return invalid(s,m,normalize(s,cmd,m));
}
function parse(s,raw,{player}={}){
  const m=s.people.get(player?.key);
  const cmd=normalize(s,raw,m);
  return invalid(s,m,cmd)?null:cmd;
}
function entryError(s,cmd,player,returning){
  const m=returning||farmer(number(player,s.serial+1));
  return invalid(s,m,normalize(s,cmd,m));
}

function visit(m,id){
  m.place=id;
  if(m.quest?.visit===id)m.quest.visited=true;
}
function add(m,id,n){m.bag[id]=count(m,id)+n;}
function take(m,id,n){
  m.bag[id]-=n;
  if(!m.bag[id])delete m.bag[id];
}
function act(s,raw,{player}){
  const m=s.people.get(player.key);
  if(!m)return {error:'Join the farm first.'};
  const cmd=normalize(s,raw,m),error=invalid(s,m,cmd);
  if(error)return {error};
  const [verb,arg]=cmd.slice(1).split(' ');
  s.startedAt??=s.now;
  m.earned=0;
  m.action=verb;m.at=s.now;m.task=null;
  let points=0,note='';
  switch(verb){
    case 'grain':case 'fruit':
      m.seed=verb==='fruit'?'berry':'grain';
      note='Next planting · '+crops[m.seed].name;
      break;
    case 'sow':
      visit(m,'field');
      m.crop=arg;m.seed=arg;m.plantedAt=m.stageAt=s.now;
      m.readyAt=s.now+crops[arg].seconds*1000;
      m.stageGrowth=0;m.watered=false;m.quality=0;
      note=crops[arg].name+' planted · '+crops[arg].seconds+'s';
      points=1;break;
    case 'water':
      visit(m,'field');
      m.stageGrowth=growth(s,m);m.stageAt=s.now;m.watered=true;
      m.readyAt=s.now+Math.ceil((m.readyAt-s.now)*.75);
      note='Watered · '+seconds(m.readyAt-s.now)+' to harvest';
      points=1;break;
    case 'mulch':
      visit(m,'field');m.quality=1;
      note='Mulched · +1 at harvest';
      points=1;break;
    case 'reap':{
      visit(m,'field');
      const qty=harvest(m);
      add(m,m.crop,qty);
      m.earned=extra(s,m);
      note='Picked '+stack(m.crop,qty)+premium(m.earned);
      points=qty+m.earned;m.harvests++;
      m.crop=null;m.quality=0;m.watered=false;m.readyAt=0;
      break;
    }
    case 'chore':{
      const task=chores[arg],qty=quantity(m,arg);
      visit(m,task.place);m.task=arg;
      const overdue=taskBonus(s,arg);
      m.earned=reward(s,m,arg);
      add(m,task.item,qty);
      s.last[arg]=s.now;m.until[arg]=s.now+task.seconds*1000;
      note=stack(task.item,qty)+premium(m.earned)+(overdue?' (includes +'+overdue+' overdue)':'');
      points=m.earned;m.chores++;break;
    }
    case 'talk':{
      const npc=npcs[arg],quest=npc.quests[(m.completed[arg]||0)%npc.quests.length];
      visit(m,npc.place);
      m.quest={...quest,npc:arg,visited:false};
      note=npc.name+' · '+quest.dialogue;
      s.notice={n:m.n,text:npc.name+' · '+stack(quest.item,quest.qty)+' + visit '+places[quest.visit],at:s.now};
      break;
    }
    case 'go':
      visit(m,arg);
      note='Visited '+places[arg]+(m.quest?.visit===arg?' · '+questHint(s,player):'');
      break;
    case 'deliver':{
      const q=m.quest,npc=npcs[q.npc];
      visit(m,npc.place);take(m,q.item,q.qty);
      m.quests++;s.quests++;m.shipped+=q.qty;s.output+=q.qty;
      m.completed[q.npc]=(m.completed[q.npc]||0)+1;
      m.earned=points=q.reward;
      note=q.title+' · '+npc.name+' paid '+points+' coins';
      s.notice={n:m.n,text:note,at:s.now};
      m.quest=null;break;
    }
    case 'skip':
      note='Returned '+m.quest.title+' to the board.';
      if(s.notice?.n===m.n)s.notice=null;
      m.quest=null;break;
    case 'sell':{
      visit(m,'market');
      for(const id of Object.keys(m.bag)){
        const qty=saleAmount(m,id);
        points+=qty;m.earned+=qty*goods[id].price;
        take(m,id,qty);
      }
      m.shipped+=points;s.output+=points;
      note='Sold '+points+(points===1?' crate':' crates')+premium(m.earned);break;
    }
    case 'upgrade':{
      visit(m,'smith');
      const tool=upgrades[m.tools++];
      m.coins-=tool.price;note=tool.name+' · '+tool.effect;break;
    }
  }
  if(!m.working&&points>0){m.working=true;s.workers++;}
  m.coins+=m.earned;m.points+=points;m.level=1+Math.floor(m.points/25);
  if(m.quest&&m.quest.visit===m.place&&m.quest.visited&&verb!=='go')note+=' · Visit logged';
  m.feedback=note;
  s.turn++;
  const result={points,note:'#'+m.n+' · '+note};
  if(s.output>=goal(s)&&s.quests>=jobs(s)){
    s.ended=true;s.notice=null;
    result.end='won';result.note='Market charter earned · '+s.output+' crates · '+s.quests+' deliveries';
    result.legacy={expeditions:s.season+1,clear:true};
  }
  return result;
}

function member(s,player){
  const m=s.people.get(player.key);
  if(!m)return;
  const role=m.place==='field'?'Grower':m.place==='market'?'Trader':m.task?'Caretaker':m.quest?'Courier':'Farmer';
  return {role,level:m.level,detail:places[m.place]+' · '+m.shipped+' shipped'};
}
function view(s){
  const target=goal(s),questTarget=jobs(s),sky=weather(s);
  return {seconds:0,choices:s.ended?[]:choices,actions:s.ended?[]:actions,
    prompt:'Earn the market charter. Ship '+target+' crates and complete '+questTarget+' town requests.',
    stats:['Crates '+s.output+'/'+target,'Requests '+s.quests+'/'+questTarget,sky],hint,help,
    scene:{realtime:true,turn:s.turn,now:s.now,output:s.output,target,quests:s.quests,questTarget,
      weather:sky,notice:s.notice?{...s.notice}:null,chores:tasks.map(id=>taskInfo(s,null,id)),
      assets:Array.from(s.people.values(),m=>({
        n:m.n,place:m.place,action:m.action,task:m.task,at:m.at,earned:m.earned,
        crop:m.crop,growth:growth(s,m),ripe:ripe(s,m),watered:m.watered,quality:m.quality,
        bonus:extra(s,m),readyIn:m.crop?Math.max(0,m.readyAt-s.now):0
      }))}};
}

function stats(s,player){
  const m=s.people.get(player.key),q=m.quest;
  const report=m.crop?crops[m.crop].name+' · '+(ripe(s,m)?'Ready · '+harvest(m)+' items'+premium(extra(s,m)):
    seconds(m.readyAt-s.now)+' remaining'):'Empty';
  const bag=Object.keys(m.bag).map(id=>stack(id,m.bag[id])).join(', ');
  return {personal:{Coins:m.coins,Level:m.level,Field:report,Basket:bag||'Empty',
    Request:q?npcs[q.npc].name+' · '+q.title:'Choose a townsfolk request',
    Dialogue:q?.dialogue,'Next step':s.ended?null:q?questHint(s,player):next(s,player)?.cmd,
    'Task bonus':m.crop&&ripe(s,m)?extra(s,m):null,
    Tools:m.tools+'/3','Next tool':upgrades[m.tools]?upgrades[m.tools].name+' · '+upgrades[m.tools].price+' coins':null,
    Harvests:m.harvests,Chores:m.chores,Shipped:m.shipped,Deliveries:m.quests,'Last action':m.feedback},
    shared:{Crates:s.output+'/'+goal(s),Requests:s.quests+'/'+jobs(s),Weather:weather(s)}};
}
function taskChoice(s,m,id){
  return choose('chore '+id,chores[id].name+' · '+stack(chores[id].item,quantity(m,id))+premium(reward(s,m,id)));
}
function seedChoice(id){return choose('sow '+id,crops[id].name+' · '+crops[id].seconds+'s · '+crops[id].yield+' items');}
function talkChoice(id){return choose('talk '+id,npcs[id].name+' · '+npcs[id].role);}
function routeChoice(id){return choose('go '+id,'Visit '+places[id]);}
function next(s,player){
  const m=s.people.get(player.key);
  if(!m||s.ended)return null;
  const q=m.quest;
  if(done(m))return choose('deliver','Deliver to '+npcs[q.npc].name);
  if(ripe(s,m))return choose('reap','Harvest '+stack(m.crop,harvest(m))+premium(extra(s,m)));
  if(surplus(m)>=4)return choose('sell','Ship '+surplus(m)+' crates');
  if(!q&&s.quests<jobs(s))return talkChoice(residents[(m.n-1+m.quests)%residents.length]);
  if(q&&count(m,q.item)<q.qty){
    if(own(crops,q.item)&&!m.crop)return seedChoice(q.item);
    const id=producers[q.item];
    if(id&&!wait(s,m,id))return taskChoice(s,m,id);
  }
  if(q&&!q.visited)return routeChoice(q.visit);
  if(!m.crop)return seedChoice(cropIds[(m.n-1+m.harvests)%cropIds.length]);
  if(!m.watered)return choose('water','Water for faster growth');
  if(!m.quality)return choose('mulch','Compost for +1 harvest');
  const id=bestTask(s,m);
  if(id)return taskChoice(s,m,id);
  if(surplus(m))return choose('sell','Ship spare goods');
  return null;
}
function playerChoices(s,player){
  const m=s.people.get(player.key);
  if(!m||s.ended)return [];
  const q=m.quest,list=[];
  if(!m.crop)list.push(...cropIds.map(seedChoice));
  else if(ripe(s,m))list.push(choose('reap','Harvest '+stack(m.crop,harvest(m))+premium(extra(s,m))));
  else{
    if(!m.watered)list.push(choose('water','Reduce remaining time by 25%'));
    if(!m.quality)list.push(choose('mulch','Add one item to the harvest'));
  }
  if(q){
    if(done(m))list.push(choose('deliver','Deliver to '+npcs[q.npc].name));
    list.push(choose('skip','Return this request'));
  }else list.push(...residents.map(talkChoice));
  if(surplus(m))list.push(choose('sell','Sell '+surplus(m)+' spare goods'));
  const tool=upgrades[m.tools];
  if(tool&&m.coins>=tool.price)list.push(choose('upgrade',tool.name+' · '+tool.effect));
  for(const id of tasks)if(!wait(s,m,id))list.push(taskChoice(s,m,id));
  list.push(...Object.keys(places).filter(id=>m.place!==id).map(routeChoice));
  const pick=next(s,player);
  const start=pick?list.findIndex(x=>x.cmd===pick.cmd):-1;
  if(start>0)list.unshift(...list.splice(start,1));
  return list;
}

export const farm={realtime:true,individual:true,keepProgress:true,
  verbs:['quest',...verbs,...tasks,...Object.keys(alias)],interactions:['!sow','!chore','!talk'],
  create,join,leave,checkout:(s,p)=>s.people.get(p.key),
  tick,member,orderError,parse,entryError,act,view,stats,playerChoices,next,questHint,query,
  choresFor:(s,player)=>tasks.map(id=>taskInfo(s,s.people.get(player.key),id))};
