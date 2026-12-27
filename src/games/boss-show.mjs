import {showMs,finalAt,loadIn,period,settleMs,charges,zones,impact,
  parseViewer,parseBoss,makeGuard,guardAt,commitGuard,requestGuard} from './boss-rules.mjs';
import {offer,cancel,pair,reserve,land} from './boss-stunts.mjs';

const viewer=cmd=>typeof cmd==='string'?parseViewer(cmd):cmd;
const splitHint='Try !cannon high hook or !sling low.';
export function open({now=0}={}){
  return {now,t:0,origin:null,nextRoster:0,roster:[],N:0,serial:0,
    seats:new Map(),people:new Map(),offers:new Map(),pairs:new Map(),
    bells:{high:0,mid:0,low:0},rings:0,floor:null,guard:makeGuard(),flights:[],events:[],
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
    eliminated:false,net:null,ticket:false,credit:0,saves:0,assists:0,shots:0,last:''};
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
  const input=typeof cmd==='string'?parseBoss(cmd):cmd;
  if(!input||s.ending)return {error:'Choose an available defence.'};
  if(input.zone&&s.bells[input.zone]>=3)return {error:'That bell has already rung.'};
  return requestGuard(s.guard,input,s.t,s.origin===null||s.now<s.origin);
}

function schedule(s,boundary){
  const active=[...s.seats.values()].filter(p=>p.active&&p.remaining>0);
  active.sort((a,b)=>Number(a.shots>0)-Number(b.shots>0)||a.n-b.n);
  return active.map(({n},i)=>({n,at:boundary+1000+Math.floor((period-1000-settleMs)*i/active.length)}));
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
    actor.remaining--;
    actor.shots++;
  }
  const zone=target(s,p.zone),g=guardAt(s.guard,s.t);
  const ticket=p.ticket&&(s.floor==='low'||(s.floor==='mid'&&p.launcher==='cannon')||
    (s.floor==='high'&&p.launcher==='sling'));
  const shot={id:++s.serial,at:s.t,due:s.t+settleMs,n:p.n,loader,N:s.N,body:p.body,
    launcher:p.launcher,zone,guard:g.zone===zone?g.mode:'open',reply:g.reply,
    swept:!!g.sweep?.active&&g.sweep.zone===zone&&p.launcher==='cannon',ticket,final:s.t>=finalAt};
  Object.assign(shot,impact(shot));
  if(shot.ticket&&shot.value>0)p.ticket=false;
  else shot.ticket=false;
  s.flights.push(Object.freeze(shot));
}
function finish(s,end){
  s.ending=end;
  if(end==='lost')s.awards.decisive=s.lastBlock;
  s.flights=[];
  s.roster=[];
  s.pairs.clear();
  s.offers.clear();
  return {end,note:end==='won'?'All three bells! Chat wins.':'A silent bell! The giant wins.'};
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
  if(s.origin===null)return null;
  const until=Math.min(showMs,Math.floor(now-s.origin));
  let changed=Math.floor(now/250)!==Math.floor(prior/250);
  if(until<0)return changed?{}:null;
  let note;
  for(;;){
    const next=Math.min(s.nextRoster,s.roster[0]?.at??Infinity,s.flights[0]?.due??Infinity,
      s.guard.pending?.at??Infinity,s.guard.pendingReply?.at??Infinity,showMs);
    if(next>until)break;
    s.t=next;
    changed=true;
    while(s.flights[0]?.due===next){
      const event=land(s,s.flights.shift());
      if(event.ring)note='#'+event.n+' rang the '+event.zone+' bell!';
      if(s.rings===3||zones.every(z=>s.bells[z]===3))return finish(s,'won');
    }
    if(next===showMs||(s.t>=finalAt&&!s.flights.length&&[...s.seats.values()].every(p=>p.eliminated)))
      return finish(s,'lost');
    expire(s);
    if(s.nextRoster===next){
      s.roster=schedule(s,next);
      s.N=s.roster.length;
      reserve(s,s.roster);
      s.nextRoster+=period;
      if(s.nextRoster===showMs)s.offers.clear();
      if(next===finalAt)note='Final 30 seconds · an unprotected block knocks you out!';
    }
    while(s.roster[0]?.at===next)depart(s,s.roster.shift());
  }
  s.t=until;
  expire(s);
  return note?{note}:changed?{}:null;
}

// No identity keys, provider metadata or mutable ledger references on the
// broadcast. Future slots are estimates until the next roster closes.
export function project(s){
  const times=new Map();
  if(s.nextRoster<showMs&&!s.ending){
    for(const {n,at} of schedule(s,s.nextRoster))times.set(n,at);
    for(const team of new Set(s.pairs.values())){
      if(team.boundary!==s.nextRoster||!times.has(team.flyer)||!times.has(team.loader))continue;
      const first=Math.min(times.get(team.flyer),times.get(team.loader));
      times.set(team.flyer,first);
      times.set(team.loader,first);
    }
  }
  for(const {n,at} of s.roster)times.set(n,s.pairs.get(n)?.at??at);
  const seats=[...s.seats.values()].map(p=>{
    const team=s.pairs.get(p.n);
    return {...p,target:target(s,p.zone),offerUntil:s.offers.get(p.n)??null,
      partner:team?(p.n===team.loader?team.flyer:team.loader):null,nextAt:times.get(p.n)??null};
  });
  return {started:s.origin!==null,elapsedMs:s.t,t:s.t,
    loadInMs:s.origin===null?0:Math.max(0,s.origin-s.now),remainingMs:showMs-s.t,
    final:s.t>=finalAt,bells:{...s.bells},floor:s.floor,guard:structuredClone(guardAt(s.guard,s.t)),seats,
    flights:s.flights.map(f=>({...f})),events:s.events.map(e=>({...e})),
    ending:s.ending,awards:structuredClone(s.awards)};
}
