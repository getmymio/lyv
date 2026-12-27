import {RULES as r,courtBid,tally,standings,split,weight,sole,strongest,emit,edict,title} from './borrowed-walls-rules.mjs';

// Take a single snapshot for the entire dusk. Pact partners see exactly the
// same results regardless of chat arrival order or insertion order.
export function settleDay(s){
  const sites=standings(s),won=tally();
  const leaders=Object.fromEntries(sites.map(a=>[a.id,a.leader]));
  for(const f of sites)if(f.leader){
    won[f.leader]++;
    s.totals[f.leader]++;
  }
  const winner=sole(won);
  if(winner)s.crowns[winner]++;
  for(const h of s.seats.values()){
    h.reward=0;
    if(h.parked)continue;
    const controls=leaders[h.site]===h.house&&weight(s,h)>0;
    const ally=s.seats.get(h.pact);
    const pact=controls&&split(s,h)&&leaders[ally.site]===h.house;
    const caught=h.exposing&&sites.some(f=>f.id===h.intrigueAt&&f.bribes>0);
    h.reward=Number(h.house===winner)+Number(caught)+Number(pact)+
      (controls?2+Number(edict(s,'ransom',h.site)):0);
    h.points+=h.reward;
  }
  const entry={day:s.day,leaders,winner,won,card:s.card.title};
  s.chronicle.push(entry);
  emit(s,'dusk',{house:winner});
  if(s.day===r.days)return finish(s);
  for(const h of s.seats.values()){
    h.changed=h.exposing=h.bribed=false;
    h.intrigueAt=h.offer=null;
  }
  s.day++;
  s.card=s.calendar[s.day-1].card;
  s.bid=courtBid(s);
  emit(s,'day',{site:s.card.site});
}

function finish(s){
  const tied=strongest(s.crowns),finalists=strongest(s.totals,tied);
  s.winner=finalists.length===1?finalists[0]:null;
  const active=[...s.seats.values()].filter(h=>!h.parked);
  const high=Math.max(0,...active.map(h=>h.points));
  s.honours=active.filter(h=>h.points===high&&high>0).map(h=>h.n);
  s.mvp=s.honours.length===1?s.honours[0]:null;
  const winners=[...s.people].filter(([,n])=>s.seats.get(n).house===s.winner).map(([key])=>key);
  s.ending=!s.winner?'draw':winners.length?'won':'lost';
  s.reason=s.winner?title(s.winner)+' takes the saddle'+(tied.length>1?' on estates':''):'The saddle stays empty · a deadlock';
  s.phase='ended';
  s.locator=null;
  emit(s,'end',{house:s.winner,end:s.ending});
  return {note:s.reason,end:s.ending,winners};
}
