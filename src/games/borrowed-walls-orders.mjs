import {RULES as r,emit,slots} from './borrowed-walls-rules.mjs';
import {finishIfDue} from './borrowed-walls-resolution.mjs';

export function parseOrder(text){
  if(typeof text!=='string')return null;
  const match=/^!(make|watch|strip|host|mend)(?: (\w+))?$/.exec(text.trim().toLowerCase().replace(/\s+/g,' '));
  if(!match)return null;
  const [,verb,value]=match;
  let arg=value;
  if(verb==='mend'){
    if(value)return null;
  }else if(verb==='make'){
    if(!/^(chain|stakes|bread)$/.test(value))return null;
  }else if(verb==='host'){
    if(value!=='self'){
      if(!/^\d{1,2}$/.test(value)||!Number(value))return null;
      arg=Number(value);
    }
  }else{
    if(!/^[gmb][1-5]$/.test(value))return null;
    arg=value.toUpperCase();
  }
  return {verb,arg,canonical:'!'+verb+(arg?' '+arg:'')};
}

export function totals(s,id,exclude){
  let committed=0,arrived=0;
  const braces=[];
  for(const h of s.seats.values()){
    const d=h.dispatch;
    if(h.n===exclude||d?.frontId!==id)continue;
    committed+=d.strength;
    if(d.dueAt<=s.t)arrived+=d.strength;
    if(d.kind==='strip')braces.push(h.n);
  }
  return {committed,arrived,braces};
}

export function productive(h){
  const capacity=slots(h);
  return !h.parked&&h.roof==='intact'&&!h.dispatch&&
    (h.shelf.length<capacity||(h.shelf.length===capacity&&h.replace));
}

// Elapsed pauses overlap. Only eligible milliseconds move the recipe clock.
export function workUntil(s,t){
  let changed=false;
  for(const h of s.seats.values()){
    let ms=t-Math.max(s.t,h.hostUntil);
    while(ms>0&&productive(h)){
      const used=Math.min(ms,h.nextWorkMs-h.workMs);
      h.workMs+=used;
      ms-=used;
      if(h.workMs<h.nextWorkMs)break;
      if(h.shelf.length===slots(h))h.shelf.shift();
      h.shelf.push({good:h.trade});
      h.lastMadeWorkMs[h.trade]=h.workMs;
      h.nextWorkMs=h.workMs+r.cycleMs;
      h.replace=false;
      changed=true;
    }
  }
  return changed;
}

export function arrive(s,t){
  for(const h of s.seats.values()){
    const d=h.dispatch;
    if(d?.dueAt===t)emit(s,'arrive',{n:h.n,frontId:d.frontId,kind:d.kind});
  }
}

const deny=reason=>({ok:false,reason});
export function quote(s,n,order){
  const h=s.seats.get(n);
  if(!h||h.parked)return deny('Type !join to claim or reclaim a cottage.');
  if(s.ending||h.eliminated)return deny('This family cannot act again this night.');
  if(!order)return deny('Use an announced order.');
  const {verb,arg}=order,d=h.dispatch;
  if(verb==='host'){
    const abbey=arg==='self',guest=abbey?h:s.seats.get(arg);
    if(guest?.roof!=='exposed')return deny('Only exposed families need a bed.');
    if(abbey){
      if(!h.abbeyEligible||s.abbeyUsed)return deny('The abbey is reserved for a lone defender.');
    }else if(guest===h||h.roof!=='intact'||h.bedUsed)return deny('You need your own roof and an unused bed.');
    return {ok:true};
  }
  if(verb==='mend'){
    if(d||h.mendAt||!['exposed','hosted'].includes(h.roof))return deny('No repair available.');
    const due=s.t+(h.host?r.housedMendMs:r.mendMs);
    if(h.coldAt&&due>h.coldAt)return deny('Too late to repair alone. Ask for !host '+h.address+'.');
    return {ok:true,due};
  }
  if(s.phase==='rescue')return deny('Only shelter and repair remain.');
  if(verb==='make'){
    if(h.roof!=='intact'||d)return deny('Work needs an intact home and a free family.');
    if(h.trade===arg)return deny('This trade is already selected.');
    return {ok:true};
  }
  if(!['watch','strip'].includes(verb))return deny('No such order.');
  const f=s.raid?.fronts.find(f=>f.id===arg);
  const strip=verb==='strip';
  if(!f||s.raid.resolved||s.t>s.raid.cutoffAt)return deny(arg+' closed.'+(strip?' Roof kept.':''));
  if(h.mendAt||d?.kind==='strip')return deny('Finish the current task first.');
  const gap=f.need-totals(s,arg,n).committed;
  if(strip){
    if(s.t<s.raid.hornAt)return deny('Wait for the horn. Roof kept.');
    if(h.roof!=='intact'||h.guest||h.roofUsed)return deny('You need your own unoccupied, unused roof.');
    if(d&&d.frontId!==arg)return deny('Your watch is elsewhere. Roof kept.');
    const strength=Math.min(r.brace,f.need);
    if(gap<strength||d?.strength>=strength)return deny('No need for beams. Roof kept.');
    return {ok:true,frontId:arg,strength};
  }
  if(h.roof==='exposed')return deny('Find shelter or !mend before watching.');
  if(d?.frontId===arg)return deny('Already watching '+arg+'.');
  if(s.t>=s.raid.hornAt&&gap<=0)return deny(arg+' is covered.');
  const item=h.shelf.find(x=>x.good===f.good);
  const favour=d?d.favour:h.favour;
  return {ok:true,frontId:arg,item,good:item?.good,favour,
    strength:r.guard+(item?r.supply:0)+(favour?r.favour:0)};
}

export function issue(s,n,order){
  const q=quote(s,n,order);
  if(!q.ok)return {error:q.reason};
  const h=s.seats.get(n),{verb,arg}=order;
  h.lastActive=s.t;
  if(verb==='mend'){
    h.mendAt=q.due;
    emit(s,'mend',{n});
    return {note:h.address+' started repairs.'};
  }
  if(verb==='host'){
    const abbey=arg==='self',guest=abbey?h:s.seats.get(arg);
    guest.roof='hosted';
    guest.host=abbey?'abbey':n;
    guest.coldAt=null;
    if(guest.mendAt)guest.mendAt=Math.min(guest.mendAt,s.t+r.housedMendMs);
    if(abbey)s.abbeyUsed=true;
    else{
      h.guest=arg;
      h.favour=arg;
      h.bedUsed=true;
      h.hostUntil=s.t+r.hostPauseMs;
      h.rescues++;
    }
    const host=abbey?'The abbey':h.address;
    const last=s.chronicle.at(-1);
    s.chronicle.push(host+' gave '+(last?.startsWith(guest.address+' braced')?'them':guest.address)+' shelter.');
    s.ledger.push({type:'rescue',t:s.t,host:guest.host,guest:guest.n});
    emit(s,'host',{n,guest:guest.n,abbey});
    return finishIfDue(s,s.t)??{note:host+' sheltered '+guest.address+'.'};
  }
  if(verb==='make'){
    h.trade=arg;
    h.nextWorkMs=Math.max(h.workMs+r.firstCraftMs,(h.lastMadeWorkMs[arg]??-r.cycleMs)+r.cycleMs);
    h.replace=h.shelf.length>=slots(h);
    return {note:h.address+' now makes '+arg+'.'};
  }
  const old=h.dispatch;
  h.dispatch={kind:verb,frontId:arg,watchStart:old?.watchStart??s.t,sentAt:s.t,dueAt:s.t+r.travelMs,
    seq:++s.seq,strength:q.strength,item:q.item,good:q.good,favour:q.favour??null,
    early:verb==='watch'&&!old&&s.t<s.raid.hornAt};
  if(verb==='strip'){
    h.roofUsed=true;
    h.roof='away';
  }else if(!old)h.favour=null;
  emit(s,verb,{n,frontId:arg});
  return {note:h.address+(verb==='strip'?' sent their roof to ':' watches ')+arg+'.'};
}
