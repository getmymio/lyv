import {showMs,finalAt,loadIn,period,settleMs,charges,zones,impact,
  parseViewer,parseBoss,makeGuard,guardAt,commitGuard,requestGuard} from './boss-rules.mjs';
import {offer,cancel,pair,reserve,land} from './boss-stunts.mjs';
import {fighter,fightView,input,step,contact,settleArc} from './boss-fight.mjs';
import {championFor} from '../../public/games/boss-champions.js';

const viewer=cmd=>typeof cmd==='string'?parseViewer(cmd):cmd;
const splitHint='Try !cannon high hook or !sling low.';
export function open({now=0,champion}={}){
  return {champion:championFor(champion).id,now,t:0,origin:null,nextRoster:0,circuit:period,weight:1,roster:[],volley:new Set(),N:0,serial:0,kos:0,
    seats:new Map(),people:new Map(),offers:new Map(),pairs:new Map(),
    bells:{high:0,mid:0,low:0},rings:0,floor:null,guard:makeGuard(),fight:fighter(champion),flights:[],events:[],
    ending:null,lastBlock:null,awards:{decisive:null,rescue:null,reversal:null}};
}
export const seat=(s,p)=>s.seats.get(s.people.get(p?.key??p));
export const closed=s=>!!s.ending||s.t>=finalAt||s.seats.size>=99;
export function entryError(s,cmd,returning){
  const verb=viewer(cmd)?.verb;
  if(!verb||['offer','fire','cancel'].includes(verb)||(verb==='again'&&!returning))return splitHint;
  if(returning){
    const old=s.seats.get(returning.n);
    return !old||old.eliminated||s.ending?'Join the next show.':null;
  }
  return closed(s)?'The arena is closed. Join the next show.':null;
}
function firstTarget(s){
  const g=guardAt(s.guard,s.t);
  const live=['mid','low','high'].filter(z=>s.bells[z]<3);
  return live.find(z=>g.mode==='open'||z!==g.zone)??live[0]??'mid';
}
function target(s,zone){
  const start=zones.indexOf(zone);
  for(let i=0;i<zones.length;i++){
    const next=zones[(i+start)%zones.length];
    if(s.bells[next]<3)return next;
  }
  return zone;
}
export function arrive(s,p,{returning}={}){
  const existing=seat(s,p);
  if(existing)return existing;
  if(entryError(s,'!join',returning))return null;
  const n=returning?.n??s.seats.size+1;
  const a=s.seats.get(n)??{n,launcher:'cannon',zone:firstTarget(s),body:'rubber',
    eliminated:false,deaths:0,respawnAt:null,net:null,ticket:false,credit:0,saves:0,assists:0,shots:0,last:''};
  Object.assign(a,{label:p.label,active:true,away:false,remaining:charges});
  s.seats.set(n,a);
  s.people.set(p.key,n);
  s.origin??=s.now+loadIn;
  return a;
}
export function park(s,p){
  const a=seat(s,p);
  if(!a)return;
  cancel(s,a.n);
  a.active=false;
  a.away=true;
  s.people.delete(p?.key??p);
  // The denominator of the current roster is deliberately not changed.
  s.roster=s.roster.filter(slot=>slot.n!==a.n);
  if(!s.people.size&&s.now<s.origin){
    s.origin=null;
    s.guard=makeGuard();
    s.fight=fighter(s.champion);
  }
}
export function order(s,n,cmd){
  const a=s.seats.get(n),input=viewer(cmd);
  if(!a||a.eliminated||s.ending||a.away)return {error:'No available fighter.'};
  if(!input)return {error:splitHint};
  if(input.verb==='offer')return offer(s,n);
  if(input.verb==='fire')return pair(s,n,input.n);
  if(input.verb==='cancel')return cancel(s,n);
  if(input.body)a.body=input.body;
  if(input.zone){
    a.launcher=input.verb;
    a.zone=input.zone;
  }
  a.remaining=charges;
  a.active=true;
  return {note:'#'+n+' · '+a.body+' · '+a.launcher+' '+target(s,a.zone)};
}
export function direct(s,cmd){
  if(s.fight.active)return {error:'Keyboard controls are active for this show.'};
  const input=typeof cmd==='string'?parseBoss(cmd):cmd;
  if(!input||s.ending)return {error:'Choose an available defence.'};
  if(input.zone&&s.bells[input.zone]>=3)return {error:'That bell has already rung.'};
  return requestGuard(s.guard,input,s.t,s.origin===null||s.now<s.origin);
}

export function keyboard(s,packet){
  if(s.ending)return {error:'This show is over.'};
  const takeover=!s.fight.active;
  const result=input(s.fight,packet,s.flights);
  if(takeover&&s.fight.active){
    s.guard=makeGuard();
    // Take control of inbound shots too, but never reroll a settled collision.
    s.flights=s.flights.map(shot=>{
      if(shot.contactAt<=s.t)return shot;
      const {value,reason,contact,...pending}=shot;
      if(shot.ticket)s.seats.get(shot.n).ticket=true;
      return Object.freeze({...pending,guard:'open',reply:'cannon',swept:false,resolved:false});
    });
  }
  return result;
}

// Split quiet volleys into up to five circuits. Choose the cadence once per
// volley so joins, disconnects and guard changes cannot move a scheduled shot.
function cadence(s,boundary,size){
  if(boundary%period)return s.circuit;
  if(!s.fight.active||!size)return period;
  return period/(size===1?5:size===2?4:size===3?3:size<=7?2:1);
}
function schedule(s,boundary,pending){
  // Repeat only the original small group. A raid of 99 must never be squeezed
  // into the two-second firing window reserved for one or two viewers.
  const returning=p=>p.shots>0||!!pending?.has(p.n);
  const active=[...s.seats.values()].filter(p=>p.active&&
    (!(boundary%period)||s.volley.has(p.n))&&
    p.remaining>Number(!(boundary%period)&&!!pending?.has(p.n)));
  active.sort((a,b)=>Number(returning(a))-Number(returning(b))||a.n-b.n);
  const circuit=cadence(s,boundary,active.length),span=circuit-1000-settleMs;
  // Use all of the short circuit. The last hit settles before a new
  // roster is drawn and even its victim gets a full second to return.
  const slots=circuit<period?Math.max(1,active.length-1):active.length;
  return active.map(({n},i)=>({n,at:boundary+1000+Math.floor(span*i/slots)}));
}
function depart(s,{n}){
  const team=s.pairs.get(n);
  const together=team?.at===s.t;
  const p=s.seats.get(together?team.flyer:n);
  const loader=together?team.loader:null;
  if(together){
    team.launched=true;
    s.roster=s.roster.filter(slot=>slot.n!==loader&&slot.n!==p.n);
  }
  for(const actor of loader?[p,s.seats.get(loader)]:[p]){
    if(s.nextRoster%period===0)actor.remaining--;
    actor.shots++;
  }
  const zone=target(s,p.zone),g=guardAt(s.guard,s.t);
  const ticket=p.ticket&&(s.floor==='low'||(s.floor==='mid'&&p.launcher==='cannon')||
    (s.floor==='high'&&p.launcher==='sling'));
  const shot={id:++s.serial,at:s.t,due:s.t+settleMs,n:p.n,loader,N:s.N,body:p.body,
    launcher:p.launcher,zone,guard:g.zone===zone?g.mode:'open',reply:g.reply,
    swept:!!g.sweep?.active&&g.sweep.zone===zone&&p.launcher==='cannon',ticket,final:s.t>=finalAt};
  Object.assign(shot,{side:p.n%2?-1:1,contactAt:s.t+1500,resolved:!s.fight.active});
  if(s.fight.active)shot.weight=s.weight;
  if(!s.fight.active){
    Object.assign(shot,impact(shot));
    // A chat guard stands at centre. Lock the impact there even if the host
    // switches to the keyboard before the victim lands.
    if(shot.value===0)shot.contact={x:0,y:0};
    if(shot.ticket&&shot.value>0)p.ticket=false;
    else shot.ticket=false;
  }
  s.flights.push(Object.freeze(shot));
}
function finish(s,end){
  s.ending=end;
  if(end==='lost')s.awards.decisive=s.lastBlock;
  s.flights=[];
  s.roster=[];
  s.pairs.clear();
  s.offers.clear();
  return {end,note:end==='won'?'All three bells! Chat wins.':'A silent bell! '+championFor(s.champion).name+' wins.'};
}
function expire(s){
  for(const [n,until] of s.offers)if(until<=s.t)s.offers.delete(n);
  commitGuard(s.guard,s.t);
}

// Both queues are strictly chronological. Every event crossed by a coarse
// tick still resolves, including when the final credit lands on the buzzer.
export function advance(s,now){
  if(s.ending||!Number.isFinite(now)||now<=s.now)return null;
  const prior=s.now;
  s.now=now;
  // The host can practise while the stands are empty or during load-in.
  // Advance moves and held-key expiry without spending match time.
  if(s.fight.active&&(s.origin===null||prior<s.origin)){
    s.fight.warmup+=Math.min(s.origin??now,now)-prior;
    step(s.fight,0);
  }
  if(s.origin===null)return s.fight.active?{}:null;
  const until=Math.min(showMs,Math.floor(now-s.origin));
  let changed=s.fight.active||Math.floor(now/250)!==Math.floor(prior/250);
  if(until<0)return changed?{}:null;
  let note;
  for(;;){
    const incoming=s.fight.active?s.flights.find(f=>!f.resolved):null;
    const next=Math.min(s.nextRoster,s.roster[0]?.at??Infinity,s.flights[0]?.due??Infinity,
      incoming?.contactAt??Infinity,
      s.guard.pending?.at??Infinity,s.guard.pendingReply?.at??Infinity,showMs);
    if(next>until)break;
    s.t=next;
    step(s.fight,next);
    changed=true;
    while(s.flights[0]?.due===next){
      const event=land(s,s.flights.shift());
      settleArc(s.fight,event);
      if(event.ring)note='#'+event.n+' rang the '+event.zone+' bell!';
      if(s.rings===3||zones.every(z=>s.bells[z]===3))return finish(s,'won');
    }
    if(incoming?.contactAt===next){
      const shot=contact(s.fight,incoming);
      if(shot.ticket&&shot.value>0)s.seats.get(shot.n).ticket=false;
      else shot.ticket=false;
      s.flights[s.flights.indexOf(incoming)]=Object.freeze(shot);
    }
    if(next===showMs||(s.t>=finalAt&&!s.flights.length&&[...s.seats.values()].every(p=>p.eliminated)))
      return finish(s,'lost');
    expire(s);
    if(s.nextRoster===next){
      s.roster=schedule(s,next);
      s.N=s.roster.length;
      if(next%period===0)s.volley=new Set(s.roster.map(r=>r.n));
      reserve(s,s.roster);
      s.circuit=cadence(s,next,s.N);
      // Sparse shots are easier to parry individually. Give each leak more weight,
      // while keeping the volley budget stable when it is split into circuits.
      if(s.fight.active)s.weight=(s.circuit/period)*(s.N<=5?1.5:s.N<=24?1.25:1.125);
      s.nextRoster+=s.circuit;
      if(s.nextRoster===showMs)s.offers.clear();
      if(next===finalAt)note='Final 30 seconds · an unprotected block knocks you out!';
    }
    while(s.roster[0]?.at===next)depart(s,s.roster.shift());
  }
  s.t=until;
  step(s.fight,until);
  expire(s);
  return note?{note}:changed?{}:null;
}

// No identity keys, provider metadata or mutable ledger references on the
// broadcast. Future slots are estimates until the next roster closes.
export function project(s){
  const times=new Map();
  if(s.nextRoster<showMs&&!s.ending){
    const pending=new Set(s.roster.map(slot=>slot.n));
    const full=Math.ceil(s.nextRoster/period)*period;
    if(full>s.nextRoster&&full<showMs){
      for(const {n,at} of schedule(s,full,pending))times.set(n,at);
    }
    for(const {n,at} of schedule(s,s.nextRoster,pending))times.set(n,at);
    for(const team of new Set(s.pairs.values())){
      if(team.launched||!times.has(team.flyer)||!times.has(team.loader))continue;
      const first=Math.min(times.get(team.flyer),times.get(team.loader));
      if(first<team.boundary)continue;
      times.set(team.flyer,first);
      times.set(team.loader,first);
    }
  }
  for(const {n,at} of s.roster)times.set(n,s.pairs.get(n)?.at??at);
  const seats=[...s.seats.values()].map(p=>{
    const team=s.pairs.get(p.n);
    return {...p,respawnAt:p.respawnAt>s.t&&!s.ending?p.respawnAt:null,target:target(s,p.zone),offerUntil:s.offers.get(p.n)??null,
      partner:team?(p.n===team.loader?team.flyer:team.loader):null,nextAt:times.get(p.n)??null};
  });
  return {champion:s.champion,started:s.origin!==null,elapsedMs:s.t,t:s.t,
    loadInMs:s.origin===null?0:Math.max(0,s.origin-s.now),remainingMs:showMs-s.t,
    final:s.t>=finalAt,kos:s.kos,bells:{...s.bells},floor:s.floor,guard:structuredClone(guardAt(s.guard,s.t)),seats,
    fight:fightView(s.fight),flights:s.flights.map(publicShot),events:s.events.map(publicShot),
    ending:s.ending,awards:structuredClone(s.awards)};
}
function publicShot(shot){
  return shot.contact?{...shot,contact:{...shot.contact}}:{...shot};
}
