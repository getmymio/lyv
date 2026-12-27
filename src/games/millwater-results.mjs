import {rules as r,credit,event} from './millwater-rules.mjs';

export function freeze(s){
  s.census=new Set([...s.seats.values()].filter(w=>w.business).map(w=>w.n));
  s.dirty=true;
  event(s,0,'forecast','Census · '+(s.census.size*2)+' floors needed. Night load in 60s.');
}

export function inspect(s,t){
  const {lit,target,spans,required,assignments}=s.grid;
  const reading={t,lit,target,missingSpans:required-spans};
  if(s.checks.some(c=>c.t===t))return;
  s.checks.push(reading);
  for(const {n,sources} of assignments.values()){
    credit(s.seats.get(n),'home',r.marksHome,t);
    for(const src of Object.values(sources))credit(s.seats.get(src.n),'supply',r.marksSupply,t);
  }
  for(const w of s.seats.values())if(w.lit===3)w.fullChecks++;
  event(s,0,'inspection','Inspection '+s.checks.length+' · '+lit+'/'+target+' floors lit');
  return reading;
}

function awards(s){
  const eligible=[...s.seats.values()].filter(w=>!w.eliminated&&w.business);
  const results=[];
  for(const [title,group] of [['Most homes','home'],['Best supplier','supply'],['Track builder','track']]){
    const first=eligible.filter(w=>w.honours[group]).sort((a,b)=>
      b.honours[group]-a.honours[group]||a.firstMark[group]-b.firstMark[group]||a.n-b.n)[0];
    if(first)results.push({title,n:first.n,value:first.honours[group]});
  }
  return results;
}

export function settle(s){
  const failed=s.checks.findIndex(c=>c.lit<c.target);
  const reasons=[];
  if(!s.census.size)reasons.push('No charter signed');
  if(failed>=0){
    const check=s.checks[failed];
    reasons.push((failed?'Last':'First')+' inspection short by '+(check.target-check.lit));
    if(!failed&&s.grid.lit>=s.grid.target)reasons.push('Recovered at departure');
  }
  const missing=s.grid.required-s.grid.spans;
  if(missing)reasons.push(missing+' unfinished track span'+(missing===1?'':'s'));
  s.ending=reasons.length?'lost':'won';
  s.reason=reasons.join(' · ')||'The night tram is running!';
  for(const [i,ward] of s.wards.entries()){
    if(s.grid.wards[i].clockLit)credit(s.seats.get(ward.clockOwner),'clock',r.clockHonour,s.t);
  }
  const winners=[];
  for(const w of s.seats.values()){
    if(s.ending==='won'&&!w.eliminated&&w.business){
      w.gold=w.fullChecks===r.inspections.length&&w.upgraded&&s.grid.wards[w.index].clockLit;
      if(!w.parked)winners.push(w.key);
    }
  }
  s.awards=awards(s);
  event(s,0,'result',s.reason);
  return {end:s.ending,note:s.reason,winners};
}
