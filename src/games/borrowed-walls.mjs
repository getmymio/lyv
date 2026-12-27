import {RULES as r,closed,dusk,estates,houses,seat,standings,title,travel,weight} from './borrowed-walls-rules.mjs';
import {open,advance,claim,park} from './borrowed-walls-time.mjs';
import {issue,parseOrder,refusal} from './borrowed-walls-orders.mjs';

const intro='The duke’s horse returned without him. !join as an envoy. Hold the most estates at dusk.';
const help='!join · !back hart, fox or boar · !ride keep, abbey or ford · !bribe spends a coin for influence · !expose voids bribes at the cost of your vote · !pact 17 both ways, then split up for +1 each · !pact off · !me · !score';
const seconds=t=>Math.max(0,Math.ceil(t/1000))+'s';
const byId=(a,b)=>a.n-b.n;
const commands=[...estates.map(id=>'!ride '+id),...houses.map(id=>'!back '+id),'!bribe','!expose'];
function choice(cmd){
  const [verb,arg]=cmd.split(' ');
  const names={'!bribe':'Spend one coin','!expose':'Give up vote and audit','!me':'Find my rider',
    '!join':'Become an envoy','!help':'All commands','!score':'My renown'};
  const label=names[cmd]??(verb==='!ride'?'Ride to '+title(arg):verb==='!back'?'Back '+title(arg):
    arg==='off'?'Leave pact':'Pact with #'+arg);
  return {cmd,label};
}

function locate(s,p){
  const h=seat(s,p);
  if(!h||h.parked||s.ending)return;
  h.pulseAt=s.t;
  s.locate++;
  s.locator={n:h.n,label:p.label,until:s.t+6000};
}

const writ=bid=>bid?title(bid.house)+' +'+bid.strength+' at '+title(bid.site):'No bid';
function guidance(s,sites){
  if(s.origin===null)return {hint:intro,commands:['!join','!help']};
  if(s.ending)return {hint:s.reason,commands:[]};
  const left=dusk(s)-s.t;
  const paid=sites.find(a=>a.bribes&&!a.exposed);
  const seats=[...s.seats.values()].filter(h=>!h.parked);
  const rivals=sites.toSorted((a,b)=>margin(a)-margin(b));
  const list=[];
  function add(cmd){
    if(list.length>=4||list.includes(cmd))return;
    const order=parseOrder(cmd);
    if(seats.some(h=>!refusal(s,h,order)))list.push(cmd);
  }
  const deadline=left<r.rideMs+r.lagMs;
  if(!closed(s))list.push('!join');
  if(paid)add('!expose');
  if(!deadline){
    add('!ride '+rivals[0].id);
    if(s.day===1&&s.t<12000)add('!back fox');
    else add('!bribe');
    const offer=seats.find(h=>h.offer);
    if(offer)add('!pact '+offer.n);
    add('!ride '+rivals[1].id);
  }
  if(list.length<4)list.push('!me');
  const hint=deadline?'Dusk in '+seconds(left)+' · riders must arrive before the bell.':
    paid?title(paid.id)+' has paid votes. !expose there gives up your vote and voids them.':
    s.card.detail+'. '+(s.bid?'Council bid · '+writ(s.bid):'Hold the most estates at dusk.');
  return {hint,commands:list};
}

function margin(site){
  const top=Object.values(site.influence).sort((a,b)=>b-a);
  return top[0]-top[1];
}

export function project(s){
  const {t,day,phase,seed,ending,reason,mvp,winner}=s;
  const sites=standings(s);
  const seats=[...s.seats.values()].map(h=>({
    ...h,influence:weight(s,h),pulseAt:h.pulseAt!==null&&t-h.pulseAt<6000?h.pulseAt:null
  }));
  return {t,day,phase,seed,ending,reason,mvp,winner,sites,seats,started:s.origin!==null,closed:closed(s),
    duskAt:dusk(s),safeAt:dusk(s)-r.rideMs-r.lagMs,sealAt:dusk(s)-r.sealMs,
    crowns:{...s.crowns},totals:{...s.totals},honours:[...s.honours],
    bid:s.bid?{...s.bid}:null,card:{...s.card},nextCard:day<r.days?{...s.calendar[day].card}:null,
    locator:s.locator&&t<s.locator.until?{...s.locator}:null,
    events:s.events.map(e=>({...e})),chronicle:s.chronicle.map(e=>({...e,leaders:{...e.leaders},won:{...e.won}})),
    showHelp:false,...guidance(s,sites)};
}

function view(s){
  const a=project(s);
  // When a single rider is present, lead with a journey they can take.
  const choices=commands.slice(0,6);
  if(a.seats.length===1&&choices[0]==='!ride '+a.seats[0].site)choices.push(choices.shift());
  return {scene:{now:s.now,started:a.started,realtime:true,elapsed:s.t,locate:s.locate,walls:a},
    choices:a.ending?[]:choices.map(choice),actions:a.commands.map(choice),
    seconds:0,prompt:a.reason||'Win the most crowns in five days',hint:a.hint,help,
    stats:houses.map(h=>title(h)+' '+a.crowns[h])};
}

function contacts(s,h){
  return [...s.seats.values()].filter(p=>p!==h&&!p.parked&&p.house===h.house&&!p.pact)
    .sort((a,b)=>Number(b.offer===h.n)-Number(a.offer===h.n)||Number(b.site!==h.site)-Number(a.site!==h.site)||byId(a,b));
}

function playerChoices(s,p){
  const h=seat(s,p);
  if(!h||h.parked||s.ending)return [];
  const options=commands.slice();
  if(!h.pact)for(const a of contacts(s,h).slice(0,3))options.push('!pact '+a.n);
  if(h.pact||h.offer)options.push('!pact off');
  const legal=options.filter(cmd=>!refusal(s,h,parseOrder(cmd)));
  return [...legal,'!me'].map(choice);
}

// Rehearsal riders use only legal orders. They can accept invitations, break
// enemy bribes and target close contests without privileged simulation data.
function next(s,p){
  const h=seat(s,p);
  if(!h||h.parked||s.ending||travel(s,h))return null;
  const list=playerChoices(s,p);
  const pick=cmd=>list.find(a=>a.cmd===cmd);
  const sites=standings(s),here=sites.find(f=>f.id===h.site);
  const ready=contacts(s,h).find(a=>a.offer===h.n);
  const joining=ready&&pick('!pact '+ready.n);
  if(joining)return joining;
  if(here.bribes&&!here.exposed&&here.leader!==h.house&&pick('!expose'))return pick('!expose');
  if(here.leader!==h.house&&margin(here)<4&&pick('!bribe'))return pick('!bribe');
  if(h.n%4===0&&!h.offer&&!h.pact){
    const invite=list.find(c=>c.cmd.startsWith('!pact '));
    if(invite)return invite;
  }
  const targets=sites.filter(f=>f.id!==h.site&&f.leader!==h.house&&pick('!ride '+f.id))
    .sort((a,b)=>margin(a)-margin(b));
  if(!targets.length||h.exposing)return null;
  if(here.leader===h.house&&margin(here)<=weight(s,h)&&here.noble!==h.house)return null;
  return pick('!ride '+targets[0].id);
}

function query(s,p,text){
  if(text==='!help')return help;
  if(text!=='!me'&&text!=='!score')return null;
  const h=seat(s,p);
  if(!h)return closed(s)?'New envoys are closed. !join returns to your horse.':intro;
  if(text==='!me')locate(s,p);
  const offer=contacts(s,h).find(a=>a.offer===h.n);
  return ['#'+h.address,title(h.house),title(h.site)+(travel(s,h)?' in '+seconds(h.arriveAt-s.t):''),
    weight(s,h)+' influence',h.points+' renown',h.coins+' coins',
    h.pact?'pact #'+h.pact:offer?'ally offered · !pact '+offer.n:''].filter(Boolean).join(' · ');
}

function stats(s,p){
  const h=seat(s,p);
  const offer=contacts(s,h).find(a=>a.offer===h.n);
  return {personal:{Envoy:'#'+h.address,House:title(h.house),Estate:title(h.site)+(travel(s,h)?' in '+seconds(h.arriveAt-s.t):''),
    Influence:weight(s,h),Renown:h.points,Coins:h.coins,Pact:h.pact?'#'+h.pact:'None',
    Offer:offer?'Accept with !pact '+offer.n:h.offer?'Sent to #'+h.offer:'None',
    Order:h.intrigueAt?(h.bribed?'Bribe at ':'Audit at ')+title(h.intrigueAt):'Intrigue available'},
    shared:{Day:s.day+'/'+r.days,Dusk:seconds(dusk(s)-s.t),Hart:s.crowns.hart,Fox:s.crowns.fox,Boar:s.crowns.boar,Edict:s.card.detail,Council:writ(s.bid)}};
}

export function wallsBulletin(scene,end,seen){
  const a=scene.walls;
  if(!a.started)return null;
  const entry=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return entry('end',a.reason+' · '+houses.map(k=>title(k)+' '+a.crowns[k]).join(' · ')+
    (a.mvp?' · Top envoy #'+a.mvp:''));
  if(!seen.has('open'))return entry('open',intro+' !ride ford · !back fox · !me');
  if(a.t>a.safeAt)return null;
  const paid=a.sites.find(f=>f.bribes&&!f.exposed);
  if(paid&&!seen.has('bribe'+a.day))return entry('bribe'+a.day,title(paid.id)+' has paid votes. !ride '+paid.id+' then !expose to void them at the cost of your vote.');
  return entry('day'+a.day,'Day '+a.day+'/5 · '+a.card.detail+'. '+(a.bid?'Council bid · '+writ(a.bid)+'. ':'')+a.commands.join(' '));
}

export const walls={
  realtime:true,individual:true,keepProgress:true,capacity:r.maxSeats,
  verbs:['ride','back','bribe','expose','pact','me','help'],interactions:['!ride','!bribe','!expose','!pact'],
  create:open,closed,leave:park,join:(s,p,{returning}={})=>claim(s,p.key,s.now,returning?.n),
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  canMove:(s,p)=>!!seat(s,p)&&!seat(s,p).parked&&!s.ending,
  entryError(s,cmd,p,returning){
    if(cmd!=='!join')return 'Type !join before giving orders.';
    if(returning)return null;
    return closed(s)?'The court is closed. Use !join to reclaim your horse.':null;
  },
  parse:(_s,text)=>parseOrder(text)?.canonical??null,
  act:(s,text,{player})=>issue(s,seat(s,player)?.n,parseOrder(text)),
  tick:(s,{now})=>advance(s,now),view,stats,query,locate,playerChoices,next,
  scoreView(s){return {best:Math.max(...Object.values(s.crowns)),
    byKey:new Map([...s.people].map(([key,n])=>[key,s.seats.get(n).points]))};},
  member(s,p){
    const h=seat(s,p);
    return {role:'#'+h.address+' · '+title(h.house),level:h.points+1,
      detail:title(h.site)+' · '+h.points+' renown · '+h.coins+' coins'};
  }
};
