import {RULES as r,CARDS,deadlines,finalHorn,fronts,goods,address,emit} from './borrowed-walls-rules.mjs';
import {completeMends,resolveHit,resolveCold,finishIfDue} from './borrowed-walls-resolution.mjs';
import {workUntil,arrive} from './borrowed-walls-orders.mjs';

export function open({random=Math.random}={}){
  return {now:0,origin:null,t:0,seed:Math.floor(random()*9),seats:new Map(),people:new Map(),
    phase:'waiting',raid:null,bolts:r.bolts,held:0,attempted:0,abbeyUsed:false,seq:0,
    ledger:[],chronicle:[],events:[],eventId:0,ending:null,reason:''};
}
export function closed(s){
  return !!s.ending||s.t>=finalHorn||s.seats.size>=r.maxSeats;
}
export function claim(s,key,now,returningN){
  advance(s,now);
  if(s.ending)return null;
  if(s.people.has(key)){
    const h=s.seats.get(s.people.get(key));
    return h.eliminated?null:h;
  }
  if(returningN!=null){
    const h=s.seats.get(returningN);
    if(!h?.parked||h.eliminated)return null;
    s.people.set(key,h.n);
    h.parked=false;
    return h;
  }
  if(closed(s))return null;
  if(s.origin===null){s.origin=s.now;s.phase='prep';}
  const counts={chain:0,stakes:0,bread:0};
  for(const h of s.seats.values())if(!h.parked&&!h.eliminated)counts[h.trade]++;
  const trade=goods.reduce((a,b)=>counts[b]<counts[a]?b:a);
  const n=s.seats.size+1;
  const h={n,address:address(n),trade,lastActive:s.t,parked:false,eliminated:false,roof:'intact',
    shelf:[],workMs:0,nextWorkMs:r.firstCraftMs,lastMadeWorkMs:{},replace:false,dispatch:null,
    coldAt:null,mendAt:null,host:null,guest:null,hostUntil:0,bedUsed:false,roofUsed:false,
    favour:null,abbeyEligible:false,points:0,rescues:0,pulseAt:null};
  s.seats.set(n,h);
  s.people.set(key,n);
  return h;
}
export function park(s,key){
  const h=s.seats.get(s.people.get(key));
  if(!h||s.ending)return;
  h.parked=true;
  s.people.delete(key);
}
export function activeSeats(s,t){
  const active=new Set();
  for(const h of s.seats.values())if(!h.eliminated&&t-h.lastActive<=r.activeMs)active.add(h.n);
  return active;
}

function scout(s,timing){
  const active=activeSeats(s,s.t);
  s.raid={...timing,active,fronts:fronts(s.seed,timing.hit,active.size),resolved:false};
  s.phase='scout';
  emit(s,'scout');
}

export function advance(s,now){
  s.now=Math.max(s.now,Math.floor(now));
  if(s.origin===null||s.ending)return null;
  const target=s.now-s.origin,previous=s.t,lastEvent=s.eventId;
  let changed=false;
  while(s.t<target){
    const next=(s.raid?.hit??0)+1;
    const timing=next<=CARDS.length?deadlines(next):null;
    let t=target;
    if(timing)t=Math.min(t,timing.scoutAt);
    if(s.phase==='scout')t=Math.min(t,s.raid.hornAt);
    if(s.raid&&!s.raid.resolved){
      t=Math.min(t,s.raid.impactAt);
      // Receipt remains legal exactly on the cutoff. Retire prompts on the next millisecond.
      for(const last of [s.raid.safeAt-r.firstCraftMs,s.raid.safeAt,s.raid.cutoffAt]){
        if(s.t<=last&&t>last)changed=true;
      }
    }
    for(const h of s.seats.values()){
      if(h.coldAt){
        t=Math.min(t,h.coldAt);
        const last=h.coldAt-r.mendMs;
        if(s.t<=last&&t>last)changed=true;
      }
      if(h.hostUntil>s.t&&h.hostUntil<=t)changed=true;
      if(h.pulseAt!==null&&s.t<h.pulseAt+6000&&t>=h.pulseAt+6000)changed=true;
      if(h.mendAt)t=Math.min(t,h.mendAt);
      if(h.dispatch?.dueAt>s.t)t=Math.min(t,h.dispatch.dueAt);
    }
    if(workUntil(s,t))changed=true;
    s.t=t;
    arrive(s,t);
    completeMends(s,t);
    resolveCold(s,t);
    if(t===timing?.scoutAt)scout(s,timing);
    if(t===s.raid?.hornAt){s.phase='watch';emit(s,'horn');}
    if(t===s.raid?.impactAt)resolveHit(s,t);
    const result=finishIfDue(s,t);
    if(result)return result;
  }
  return changed||lastEvent!==s.eventId||Math.floor(previous/1000)!==Math.floor(s.t/1000)?{}:null;
}
