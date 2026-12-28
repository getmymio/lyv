import {RULES as r,bankOf,emit} from './ferry-hungry-rules.mjs';
import {resolveReady} from './ferry-hungry-orders.mjs';
import {beginBoat,markWork,lockRoster,relieve,settleDish,depart,finish} from './ferry-hungry-service.mjs';

export function open({now=0,seed,random}={}){
  const sceneSeed=(seed??Math.floor((random?.()??0)*65536))>>>0;
  const state={seed:sceneSeed,now:Math.floor(now),origin:null,t:0,seats:new Map(),people:new Map(),sailing:1,
    bookings:new Map(),events:[],eventId:0,sequence:0,cursor:0,history:[],ending:null};
  beginBoat(state,1);
  return state;
}

export function closed(s){
  return !!s.ending||s.t>=r.LAST_ENTRY||s.seats.size>=r.CAPACITY;
}

export function claim(s,key,now,returningN){
  advance(s,now);
  if(s.ending)return null;
  if(s.people.has(key)){
    const h=s.seats.get(s.people.get(key));
    return h.eliminated?null:h;
  }
  let h;
  if(returningN!=null){
    h=s.seats.get(returningN);
    if(!h?.parked||h.eliminated)return null;
    h.parked=false;
    if(h.pan?.phase==='held'&&!h.pan.held)h.pan.phase='open';
  }else{
    if(closed(s))return null;
    if(s.origin===null)s.origin=s.now;
    const n=s.seats.size+1;
    h={n,bank:bankOf(n),parked:false,eliminated:false,batchSerial:0,pan:null,lastPublicEnd:null,
      rushUsed:false,scorches:0,tips:0,dishes:0,rescues:0,partners:new Set(),lastWork:null};
    s.seats.set(n,h);
  }
  s.people.set(key,h.n);
  markWork(s,h.n,'join');
  emit(s,'join',{n:h.n});
  return h;
}

export function park(s,key){
  const h=s.seats.get(s.people.get(key));
  if(!h||s.ending)return;
  h.parked=true;
  s.people.delete(key);
  if(h.pan){
    h.pan.intent=null;
    if(h.pan.phase==='open')h.pan.phase='held';
  }
  emit(s,'park',{n:h.n});
}

function nextDue(s,target){
  let at=Math.min(target,s.manifest.departAt);
  const start=s.manifest.departAt-r.LEG;
  if(s.t<start+r.OPENING)at=Math.min(at,start+r.OPENING);
  if(s.t<start+r.MIDPOINT)at=Math.min(at,start+r.MIDPOINT);
  for(const b of s.bookings.values())at=Math.min(at,b.dueAt);
  for(const {pan} of s.seats.values()){
    if(pan?.phase==='prep')at=Math.min(at,pan.readyAt);
    if(pan?.burnAt&&pan.reservationId===null){
      const warning=pan.burnAt-r.BUDGET-r.PANTRY;
      at=Math.min(at,warning>s.t?warning:pan.burnAt);
    }
  }
  return at;
}

function applyHeat(s){
  let shuttered=false;
  for(const h of s.seats.values()){
    const pan=h.pan;
    if(!pan?.rush||pan.reservationId!==null)continue;
    if(s.t===pan.burnAt-r.BUDGET-r.PANTRY)emit(s,'heat',{n:h.n});
    if(pan.burnAt!==s.t)continue;
    h.pan=null;
    h.lastPublicEnd=s.t;
    h.scorches++;
    markWork(s,h.n,'burn');
    emit(s,'burn',{n:h.n});
    if(h.scorches>=r.SCORCH_LIMIT){
      h.eliminated=true;
      shuttered=true;
      emit(s,'shutter',{n:h.n});
    }
  }
  if(shuttered&&[...s.seats.values()].every(h=>h.eliminated)){
    finish(s,'shuttered');
  }
}

export function advance(s,now){
  if(s.ending)return null;
  s.now=Math.max(s.now,Math.floor(now));
  if(s.origin===null)return null;
  const target=Math.min(s.now-s.origin,r.END);
  while(s.t<target){
    s.t=nextDue(s,target);
    // Map iteration preserves reservation order for a tie on the last box.
    for(const b of s.bookings.values())if(b.dueAt===s.t)settleDish(s,b);
    applyHeat(s);
    if(s.ending)return s.ending;
    if(s.t===s.manifest.departAt){
      const result=depart(s);
      if(result)return result;
      beginBoat(s,s.sailing+1);
    }
    const elapsed=s.t-(s.sailing-1)*r.LEG;
    if(elapsed===r.OPENING)lockRoster(s);
    if(elapsed===r.MIDPOINT)relieve(s);
    resolveReady(s,s.t);
  }
  return null;
}

export function stop(s){
  if(s.ending)return s.ending;
  s.bookings.clear();
  for(const h of s.seats.values())h.pan=null;
  return finish(s,'stopped');
}
