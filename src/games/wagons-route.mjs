import {emptyNature,natureVerbs,natureIssue,beginNature,gather} from './wagons-nature.mjs';

// All times are journey milliseconds. A single advance crosses every due event,
// including capped echoes just before a departure. No browser owns a deadline.
export const route=[
  {title:'Fogbound Ferry',craft:'bell',guests:{bell:'dog',lamp:'duck'},
    sites:[['mill','Flour wheel'],['oak','Acorn'],['boat','Oar']]},
  {title:'Silk Orchard',craft:'kite',guests:{kite:'pigeon',lamp:'moth',bell:'bee'},
    sites:[['gate','Latch'],['hive','Honeycomb'],['well','Bucket']]},
  {title:'Lantern Headland',craft:'scope',guests:{scope:'owl',lamp:'moth',bell:'goat',kite:'pigeon'},
    sites:[['cave','Bat'],['post','Envelope'],['star','Twinkle']]},
];
export const STOP=110000, GIFTS=100000, SUPPER=3*STOP, END=360000;
const endings=['Small supper','Small supper','Reunion','Lantern procession'];
export const ticket=s=>s.ticketBase+s.index;
export const elapsed=s=>s.t-s.index*STOP;
export const phase=s=>s.origin===null?'waiting':s.t===END?'ended':s.t>=SUPPER?'supper':elapsed(s)>=GIFTS?'travel':'gift';
export const closed=s=>s.seats.size>=99||s.t>=SUPPER||elapsed(s)>=GIFTS;
const signalFor={owl:'star',moth:'star',pigeon:'post',goat:'cave'};
export const parse=text=>{
  const match=/^!(gift|lend|echo|trail|row|water|pick|beam|fish|forage|plant|build) ([1-9]\d{0,8})(?: ([a-z]+|\d{1,2}))?$/.exec(text);
  if(!match)return null;
  const [,verb,id,arg]=match;
  if(['echo','row','water','pick','fish','forage','plant'].includes(verb)&&arg||
    verb==='beam'&&!['cave','post','star'].includes(arg)||
    verb==='build'&&!['pond','nest','garden'].includes(arg)||
    verb==='lend'&&arg&&!/^(?:0?[1-9]|[1-9]\d)$/.test(arg)||
    verb==='gift'&&!['pack','new','lamp','bell','kite','scope'].includes(arg)||
    verb==='trail'&&!route.some(stop=>stop.sites.some(([place])=>place===arg)))return null;
  return {verb,id:Number(id),arg};
};

function initialise(p){
  Object.assign(p,{gift:null,side:null,guest:'',partner:null,loaned:false,rescued:false,order:0,
    giftAt:null,rescueAt:null,foundAt:null,task:null,taskAt:null,taskDue:null,signal:null,
    echoAt:null,clue:'',found:null,retryAt:0,missed:false});
}
export function open({now=0,random=Math.random,pace,stakes='crew',ticketBase=1,legacy={}}={}){
  return {now,origin:null,t:0,rate:pace==='relaxed'?.8:1,seed:Math.floor(random()*3)%3,ticketBase,stakes,
    index:0,people:new Map(),seats:new Map(),stops:[],previous:new Set(),arrivals:new Set(),active:new Set(),
    counted:null,trimmed:false,chairs:0,order:0,sites:new Set(),lastEvent:null,ending:'',locate:0,
    legacy:{landmarks:route.map((_,i)=>legacy.landmarks?.[i]===true),
      endings:[...new Set(endings.filter(e=>Array.isArray(legacy.endings)&&legacy.endings.includes(e)))]}};
}
function event(s,kind,n,text){
  s.lastEvent={id:(s.lastEvent?.id??0)+1,kind,n,text,at:s.t};
}
export function arrive(s,p,{returning}={}){
  const n=returning?.n??s.seats.size+1;
  if(!s.seats.has(n)){
    const w={n,pack:'lamp',marks:0,misses:0,out:false,stamps:[],nature:emptyNature()};
    initialise(w);
    s.seats.set(n,w);
    s.arrivals.add(n);
  }
  s.seats.get(n).parked=false;
  s.people.set(p.key,n);
  s.origin??=s.now;
  event(s,'join',n,'Wagon '+n+' on the road');
}
export function park(s,key){
  const p=s.seats.get(s.people.get(key));
  if(p)p.parked=true;
  s.people.delete(key);
}
function electorate(s){return new Set([...s.previous,...s.arrivals,...s.active]);}
export function goals(s){
  const census=Math.max(1,(s.counted??electorate(s)).size);
  return {census,target:Math.ceil(census*2/3),sitesNeeded:Math.min(3,census),locked:!!s.counted};
}
function rescue(s,p,partner=null){
  const clues=route[s.index].sites;
  p.clue=clues[(s.chairs+s.index+s.seed)%3][1];
  p.partner=partner;
  p.rescued=true;
  p.echoAt=p.task=p.taskDue=p.signal=null;
  p.rescueAt=s.t;
  p.marks++;
  p.stamps.push({stop:s.index+1,guest:p.guest,partner,found:null,rescueAt:s.t,foundAt:null});
  s.chairs++;
}
export function partnerFor(s,p,n){
  if(!p?.gift||p.loaned||s.t>=SUPPER)return null;
  let oldest=null;
  for(const q of s.seats.values()){
    if(q.gift&&!q.parked&&!q.rescued&&q.side!==p.side&&(!n||q.n===n)&&(!oldest||q.order<oldest.order))oldest=q;
  }
  return oldest;
}
export function canHunt(s,p){
  return p.rescued&&!p.found&&s.t>=p.retryAt&&!(s.stakes==='high'&&p.missed)&&s.t<SUPPER;
}
function issue(s,p,o){
  if(!o||o.id!==ticket(s))return 'Use the current ticket '+ticket(s)+'.';
  if(s.t>=SUPPER)return 'The guests are at supper.';
  if(natureVerbs.includes(o.verb)){
    if(elapsed(s)>=GIFTS)return 'Gather again at the next stop.';
    return natureIssue(p,o.verb,o.arg);
  }
  if(o.verb==='gift'){
    if(elapsed(s)>=GIFTS)return 'Gifts closed. Finish a favour or follow a clue.';
    if(p?.gift)return 'Already given. Use !me to see your next action.';
    if(!['pack','new',route[s.index].craft,p?.pack??'lamp'].includes(o.arg))return 'Give new or pack.';
  }else if(!p?.gift)return 'Give a tool first with !gift '+ticket(s)+' new.';
  else if(o.verb==='echo'&&(p.rescued||p.echoAt!==null||['queued','rowing','beaming'].includes(p.task)))return 'This rescue is already arranged.';
  else if(o.verb==='lend'&&!partnerFor(s,p,Number(o.arg)))return 'No opposite open hook. Try !echo '+ticket(s)+'.';
  else if(['row','water','pick','beam'].includes(o.verb)){
    if(p.rescued||p.echoAt!==null)return 'This rescue is already arranged.';
    if(o.verb==='pick')return ['growing','ripe'].includes(p.task)?null:'Water your tree before picking.';
    if(p.task!==null)return 'Your rescue is already under way.';
    if(o.verb!==['row','water','beam'][s.index])return 'Choose the rescue at this stop.';
  }
  else if(o.verb==='trail'){
    if(!p.rescued)return 'Rescue a guest before following their trail.';
    if(!canHunt(s,p))return p.retryAt>s.t?'Wait for the clue to clear.':'Trail already played here.';
    if(!route[s.index].sites.some(([place])=>place===o.arg))return 'Choose a landmark at this stop.';
  }
  return null;
}
export function entryError(s,cmd,player,returning){
  return issue(s,s.seats.get(returning?.n),parse(cmd));
}
export function order(s,p,cmd){
  const o=parse(cmd),error=issue(s,p,o);
  if(error)return {error};
  s.active.add(p.n);
  const stop=route[s.index],id='#'+p.n;
  if(natureVerbs.includes(o.verb)){
    event(s,o.verb,p.n,id+' '+beginNature(p,o,s.t));
  }else if(o.verb==='gift'){
    p.giftAt=s.t;
    const local=o.arg==='new'||o.arg===stop.craft;
    p.side=local?'new':'pack';
    p.gift=local?stop.craft:p.pack;
    if(!local)p.pack=stop.craft;
    p.guest=stop.guests[p.gift];
    if(s.index===2)p.signal=signalFor[p.guest];
    p.order=++s.order;
    event(s,'gift',p.n,id+' left a '+p.gift+' for the '+p.guest+' · kept '+p.pack);
  }else if(o.verb==='echo'){
    p.task=p.taskDue=null;
    p.echoAt=Math.min(s.t+12000,(s.index+1)*STOP);
    event(s,'echo',p.n,id+' rigged a solo echo');
  }else if(o.verb==='pick'){
    if(p.task==='growing'){
      p.task='queued';
      event(s,'pick',p.n,id+' will pick as soon as the fruit ripens');
    }else{
      rescue(s,p);
      event(s,'rescue',p.n,id+' picked fruit for the '+p.guest);
    }
  }else if(o.verb==='beam'&&o.arg!==p.signal){
    event(s,'signal',p.n,id+' · aim at the '+p.signal+' with !beam '+ticket(s)+' '+p.signal);
  }else if(['row','water','beam'].includes(o.verb)){
    const [task,duration,action]=[
      ['rowing',7000,'rowed out to the ferry'],['growing',6000,'watered a tree'],['beaming',4000,'lit the '+p.signal]
    ][s.index];
    p.task=task;
    p.taskAt=s.t;
    p.taskDue=Math.min(s.t+duration,(s.index+1)*STOP);
    event(s,o.verb,p.n,id+' '+action);
  }else if(o.verb==='lend'){
    const q=partnerFor(s,p,Number(o.arg));
    p.loaned=true;
    q.loaned=true;
    rescue(s,q,p.n);
    if(!p.rescued)rescue(s,p,q.n);
    else{
      p.partner=q.n;
      p.stamps.at(-1).partner=q.n;
    }
    event(s,'lend',p.n,id+' answered #'+q.n+' · '+s.chairs+' seated');
  }else if(stop.sites.find(([,clue])=>clue===p.clue)[0]===o.arg){
    p.found=o.arg;
    p.foundAt=s.t;
    p.stamps.at(-1).found=p.found;
    p.stamps.at(-1).foundAt=s.t;
    p.marks++;
    s.sites.add(o.arg);
    event(s,'trail',p.n,id+' found a stitch at the '+o.arg);
  }else{
    // Retired hunters still contribute to the shared dish on subsequent stops.
    if(s.stakes==='high'&&!p.out){
      p.missed=true;
      p.out=++p.misses>=2;
    }else p.retryAt=s.t+8000;
    event(s,'miss',p.n,id+(!p.missed?' · try again in '+8/s.rate+'s':p.out?' · still helping the crew':' · try at the next stop'));
  }
  return {note:s.lastEvent.text};
}
function depart(s){
  const {target,sitesNeeded}=goals(s);
  s.stops.push({stop:s.index+1,chairs:s.chairs,target,won:s.chairs>=target,dish:s.sites.size>=sitesNeeded});
  if(s.t===SUPPER){
    s.ending=endings[s.stops.filter(x=>x.won).length];
    event(s,'supper',0,s.ending);
    return;
  }
  s.index++;
  s.previous=s.active;
  s.active=new Set();
  s.arrivals.clear();
  s.counted=null;
  s.trimmed=false;
  s.chairs=s.order=0;
  s.sites.clear();
  for(const p of s.seats.values())initialise(p);
  event(s,'start',0,route[s.index].title+' · ticket '+ticket(s));
}
export function advance(s,now){
  if(now<=s.now||s.t===END)return null;
  s.now=now;
  if(s.origin===null)return null;
  const until=Math.min(END,Math.floor((now-s.origin)*s.rate));
  if(until<=s.t)return null;
  const before=s.lastEvent;
  const lastSecond=Math.floor(s.t/1000);
  while(s.t<until&&s.t<SUPPER){
    const start=s.index*STOP;
    let due=start+(!s.counted?25000:!s.trimmed?75000:elapsed(s)<GIFTS?GIFTS:STOP);
    for(const p of s.seats.values())due=Math.min(due,p.echoAt??Infinity,p.taskDue??Infinity,p.nature.due??Infinity);
    s.t=Math.min(until,due);
    if(s.t<due)break;
    for(const p of s.seats.values()){
      if(p.nature.due===s.t)event(s,'gather',p.n,'#'+p.n+' brought a '+gather(p.nature));
      if(p.taskDue===s.t&&p.task==='growing'){
        p.task='ripe';
        p.taskDue=null;
        event(s,'ripe',p.n,'#'+p.n+' · ripe fruit · !pick '+ticket(s));
      }else if(p.echoAt===s.t||p.taskDue===s.t){
        rescue(s,p);
        event(s,'rescue',p.n,'#'+p.n+' · '+p.guest+' is safe');
      }
    }
    if(elapsed(s)===25000)s.counted=electorate(s);
    if(elapsed(s)===75000){
      for(const n of s.previous)if(!s.active.has(n)&&!s.arrivals.has(n))s.counted.delete(n);
      s.trimmed=true;
    }
    if(elapsed(s)===GIFTS)event(s,'departure',0,'Ten seconds to finish a favour');
    if(elapsed(s)===STOP)depart(s);
  }
  s.t=until;
  if(s.t===END){
    s.legacy={landmarks:s.stops.map(x=>x.won),endings:[...new Set([...s.legacy.endings,s.ending])]};
    event(s,'ending',0,s.ending);
    return {end:s.stops.filter(x=>x.won).length>=2?'won':'lost',legacy:s.legacy,note:s.ending};
  }
  return before!==s.lastEvent||lastSecond!==Math.floor(s.t/1000)?{}:null;
}
