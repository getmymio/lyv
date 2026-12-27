import {RULES as r,CARDS,slots,sites,address,emit} from './borrowed-walls-rules.mjs';

function resolveSite(s,f,t){
  const arrivals=[...s.seats.values()].filter(h=>h.dispatch?.frontId===f.id&&h.dispatch.dueAt<=t)
    .sort((a,b)=>a.dispatch.sentAt-b.dispatch.sentAt||a.dispatch.seq-b.dispatch.seq);
  const arrived=arrivals.reduce((sum,h)=>sum+h.dispatch.strength,0);
  const braces=arrivals.filter(h=>h.dispatch.kind==='strip').map(h=>h.n);
  const allocations=[];
  let left=f.need;
  function allocate(h,kind,value,helper){
    if(!left)return;
    const points=Math.min(value,left);
    left-=points;
    h.points+=points;
    allocations.push({n:h.n,kind,points,...(helper?{helper}:{})});
  }
  // Layer order is global across the site. A late guard precedes every supply.
  const guards=arrivals.filter(h=>h.dispatch.kind==='watch');
  for(const n of braces)allocate(s.seats.get(n),'brace',r.brace);
  for(const h of guards)allocate(h,'guard',r.guard);
  for(const h of guards)if(h.dispatch.favour)allocate(h,'favour',r.favour,h.dispatch.favour);
  for(const h of guards){
    const d=h.dispatch;
    if(!d.item||!left)continue;
    allocate(h,'supply',r.supply);
    h.shelf.splice(h.shelf.indexOf(d.item),1);
    if(d.early&&h.shelf.length<slots(h))h.shelf.push({good:d.good});
  }
  const held=!left;
  const decisive=braces.filter(n=>held&&arrived-s.seats.get(n).dispatch.strength<f.need).sort((a,b)=>a-b);
  for(const n of decisive)s.chronicle.push(address(n)+' braced the '+sites[f.id[0]]+'.');
  Object.assign(f,{committed:arrived,arrived,braces,held,decisive});
  s.ledger.push({type:'site',t,id:f.id,need:f.need,held,arrived,decisive:[...decisive],allocations});
  s.attempted++;
  if(held)s.held++;
  return f.need-left;
}

export function resolveHit(s,t){
  const raid=s.raid;
  if(raid.resolved)return;
  raid.resolved=true;
  let defence=0;
  for(const f of raid.fronts)defence+=resolveSite(s,f,t);
  const breaches=raid.fronts.filter(f=>!f.held).length;
  s.bolts=Math.max(0,s.bolts-breaches);
  s.ledger.push({type:'hit',t,bolts:s.bolts,breaches,defence});
  for(const h of s.seats.values()){
    if(h.dispatch?.kind==='strip'){
      h.roof='exposed';
      h.coldAt=t+r.coldMs;
      h.abbeyEligible=raid.active.size===1&&raid.active.has(h.n);
    }
    h.dispatch=null;
  }
  s.phase=raid.hit===CARDS.length?'rescue':'prep';
  raid.answered=defence>0;
  emit(s,'impact',{breaches,bolts:s.bolts});
}

export function completeMends(s,t){
  for(const h of s.seats.values())if(h.mendAt===t){
    if(h.host&&h.host!=='abbey')s.seats.get(h.host).guest=null;
    h.host=null;
    h.mendAt=null;
    h.coldAt=null;
    h.roof='intact';
    emit(s,'repair',{n:h.n});
  }
}
export function resolveCold(s,t){
  for(const h of s.seats.values())if(h.coldAt===t){
    h.coldAt=null;
    h.eliminated=true;
    h.roof='lost';
    h.shelf=[];
    emit(s,'cold',{n:h.n});
  }
}
export function finishIfDue(s,t){
  if(s.ending||s.origin===null)return null;
  const living=[...s.seats.values()].filter(h=>!h.eliminated);
  if(!s.bolts)s.reason='The last bolt broke.';
  else if(!living.length)s.reason='No family survived the cold.';
  else if(s.phase!=='rescue')return null;
  else if(!s.raid.answered)s.reason='The final bell went unanswered.';
  else if(living.some(h=>h.coldAt!==null))return null;
  else{
    s.perfect=s.bolts===r.bolts&&living.length===s.seats.size;
    s.mastery=s.perfect&&living.length===1&&!living[0].roofUsed;
    s.reason=s.mastery?'Dawn · Solo mastery':s.perfect?'Dawn · A perfect night':'Dawn · Relief arrived';
    s.ending='won';
  }
  s.ending??='lost';
  s.phase='ended';
  s.ledger.push({type:'end',t,end:s.ending,alive:living.length});
  emit(s,'end',{end:s.ending});
  const winners=[...s.people].filter(([,n])=>s.ending==='won'&&!s.seats.get(n).eliminated).map(([key])=>key);
  return {note:s.reason,end:s.ending,winners};
}
