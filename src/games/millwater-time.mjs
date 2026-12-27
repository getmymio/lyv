import {rules as r,address,position,event,services} from './millwater-rules.mjs';
import {collect,dividend,finishDue,grant,runModes,startPending} from './millwater-projects.mjs';
import {allocate} from './millwater-network.mjs';
import {freeze,inspect,settle} from './millwater-results.mjs';

export function open({seed,stakes,random,now=0}={}){
  return {
    now,t:0,origin:null,seed:seed??Math.floor((random?.()??0)*services.length),
    stakes:stakes==='charter'?'charter':'crew',seats:new Map(),people:new Map(),
    wards:[],events:[],checks:[],awards:[],census:null,grace:new Map(),tie:0,
    ending:null,reason:'',kiln:false,dirty:false,signedChange:false,locate:0,
    grid:{wards:[],assignments:new Map(),lit:0,target:0,spans:0,required:0}
  };
}

export const closed=s=>!!s.ending||s.t>=r.peak||s.seats.size>=r.maxOwners;
export function claim(s,key,nowMs=s.now,returningN){
  if(s.people.has(key))return s.seats.get(s.people.get(key));
  if(s.ending)return null;
  if(returningN){
    const w=s.seats.get(returningN);
    if(!w?.parked)return null;
    w.parked=false;
    w.key=key;
    s.people.set(key,w.n);
    return w;
  }
  if(closed(s))return null;
  if(s.origin===null){
    s.now=Math.max(s.now,nowMs);
    s.origin=s.now;
  }
  const n=s.seats.size+1;
  const {index,lot}=position(n);
  const w={
    key,n,index,address:address(n),affinity:services[(lot-1+s.seed)%3],
    business:null,floors:1,built:{},mode:null,switchTo:null,fit:null,upgraded:false,
    job:null,pending:null,wallet:r.openCredits,brickUsed:false,bond:null,borrowed:false,
    marks:0,firstMark:{},honours:{home:0,supply:0,brick:0,track:0,clock:0},fullChecks:0,gold:false,
    parked:false,eliminated:false,lit:1,missing:null,sources:null
  };
  s.people.set(key,n);s.seats.set(n,w);
  if(!s.wards[index]){
    s.wards.push({index,letter:w.address[0],peak:services[(index+s.seed)%3],plots:[],
      stock:[],spans:0,reserved:0,clockOwner:0,clock:false});
  }
  s.wards[index].plots.push(w);
  s.grid=allocate(s);
  event(s,n,'job',w.address+' · Choose a business');
  return w;
}
export function park(s,key){
  const w=s.seats.get(s.people.get(key));
  if(!w)return;
  w.parked=true; w.key=null;
  s.people.delete(key);
}

// Deadlines can occur between service ticks. Fast-forward must use exactly
// the same sequence of decisions as a stream with a prompt browser callback.
function boundary(s,t){
  s.t=t;
  const service=t%r.service===0;
  finishDue(s,t);
  if(service)runModes(s);
  for(const [id,due] of s.grace)if(due<=t){s.grace.delete(id);s.dirty=true;}
  if(t<r.duration){
    collect(s);
    if(t%r.grantEvery===0)grant(s);
  }
  if(t===r.preview)event(s,0,'forecast','Survey in 90s · Build a loft with !floor 2');
  if(t===r.survey)event(s,0,'forecast','Survey complete · !works tram');
  if(t===r.freeze)freeze(s);
  if(t===r.peak){
    s.dirty=true;
    event(s,0,'forecast','Night load · check the dark windows');
  }
  if(s.dirty){s.grid=allocate(s);s.dirty=false;}
  if(t<r.duration&&t%r.dividendEvery===0)dividend(s);
  if(r.inspections.includes(t))inspect(s,t);
  if(t===r.duration||(t===r.freeze&&!s.census.size))return settle(s);
  startPending(s);
  if(s.dirty){s.grid=allocate(s);s.dirty=false;}
}

export function advance(s,nowMs=s.now){
  s.now=Math.max(s.now,nowMs);
  if(s.origin===null||s.ending)return null;
  const until=Math.min(r.duration,s.now-s.origin);
  let changed=false;
  while(s.t<until){
    let next=(Math.floor(s.t/r.service)+1)*r.service;
    for(const w of s.seats.values())if(w.job)next=Math.min(next,w.job.end);
    for(const due of s.grace.values())next=Math.min(next,due);
    if(next>until)break;
    const result=boundary(s,next);
    if(result)return result;
    changed=true;
  }
  s.t=until;
  return changed?{}:null;
}
