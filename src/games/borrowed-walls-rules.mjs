// The Empty Saddle keeps its original catalogue key so existing OBS sources,
// music settings and personal links survive the change of game.
export const RULES=Object.freeze({maxSeats:99,days:5,dayMs:42000,rideMs:4000,lagMs:5000,sealMs:6000});
export const houses=['hart','fox','boar'];
export const estates=['keep','abbey','ford'];
export const tally=()=>({hart:0,fox:0,boar:0});
export const address=n=>String(n).padStart(2,'0');
export const title=id=>id[0].toUpperCase()+id.slice(1);
export const seat=(s,p)=>s.seats.get(s.people.get(p?.key));
export const dusk=s=>s.day*RULES.dayMs;
export const travel=(s,h)=>h.arriveAt>s.t;
export const lastDusk=RULES.days*RULES.dayMs;
export const closed=s=>!!s.ending||s.seats.size>=RULES.maxSeats||s.t>=lastDusk-RULES.rideMs-RULES.lagMs;

export function emit(s,type,details={}){
  s.events.push({id:++s.eventId,type,t:s.t,day:s.day,...details});
  if(s.events.length>128)s.events.shift();
}

// Draw the whole calendar once. Replays, extra snapshots and larger crowds
// never consume a draw or change tomorrow's political landscape.
const edicts=[
  ['fair','Market Fair','Envoys carry +1 influence'],
  ['sanctuary','Sanctuary','No bribes accepted'],
  ['purse','Open Purses','Bribes buy +5 instead of +3'],
  ['ransom','Royal Bounty','Holding this estate earns +1 renown'],
  ['court','Duke’s Guard','The local noble commands 3 influence'],
  ['pilgrims','Pilgrim Road','Split pacts gain an extra +1 influence'],
  ['riot','Peasant Revolt','The local noble has no vote'],
  ['writ','Broken Writ','Outside envoys carry only 1 base influence'],
  ['levy','Secret Levy','Bribes buy only +1 instead of +3']
];
export function calendar(seed){
  let x=seed;
  // A short deterministic shuffle without any browser or provider dependencies.
  function draw(n){
    const value=x/4294967296;
    x=(Math.imul(x,1664525)+1013904223)>>>0;
    return Math.floor(value*n);
  }
  const deck=edicts.slice(),days=[];
  let first=seed%3;
  for(let i=0;i<RULES.days;i++){
    const [id,t,rule]=deck.splice(draw(deck.length),1)[0];
    const site=estates[i===0?(first+2)%3:draw(3)];
    const nobles=Object.fromEntries(estates.map((k,j)=>[k,houses[(j+first)%3]]));
    days.push({card:{id,site,title:t,detail:title(site)+' · '+rule},nobles});
    first=(first+1+draw(2))%3;
  }
  return days;
}

export const edict=(s,id,site)=>s.card.id===id&&s.card.site===site;
export function split(s,h){
  const ally=s.seats.get(h.pact);
  return !!ally&&!ally.parked&&!h.parked&&!h.exposing&&!ally.exposing&&h.site!==ally.site&&
    !travel(s,h)&&!travel(s,ally);
}

export function weight(s,h){
  if(h.parked||travel(s,h)||h.exposing)return 0;
  return (edict(s,'writ',h.site)?1:2)+Number(edict(s,'fair',h.site))+
    (split(s,h)?(edict(s,'pilgrims',h.site)?2:1):0);
}

export function strongest(scores,eligible=houses){
  const max=Math.max(...eligible.map(k=>scores[k]));
  return eligible.filter(k=>scores[k]===max);
}
export function sole(scores){
  const tied=strongest(scores);
  return tied.length===1?tied[0]:null;
}

// The Privy Council takes the side with the fewest envoys at dawn. It
// files its bid once and cannot change it when a human defects or leaves.
export function courtBid(s){
  const counts=tally();
  for(const h of s.seats.values())if(!h.parked)counts[h.house]++;
  const index=(s.seed+s.day)%3;
  const ordered=[...houses.slice(index),...houses.slice(0,index)].sort((a,b)=>counts[a]-counts[b]);
  const house=ordered[0],target=ordered[2];
  const site=estates.find(id=>s.calendar[s.day-1].nobles[id]===target);
  return {site,house,strength:3};
}

// Evaluate the ledger in two passes so a whistleblower beats all purchases
// at their estate, including coins spent before the auditor arrived.
export function standings(s){
  const rows=estates.map(id=>{
    const noble=s.calendar[s.day-1].nobles[id],influence=tally();
    const local=edict(s,'court',id)?3:edict(s,'riot',id)?0:1;
    influence[noble]=local;
    if(s.bid?.site===id)influence[s.bid.house]+=s.bid.strength;
    return {id,noble,local,influence,leader:null,bribes:0,exposed:false};
  });
  const row=id=>rows[estates.indexOf(id)];
  for(const h of s.seats.values()){
    if(h.exposing)row(h.intrigueAt).exposed=true;
    row(h.site).influence[h.house]+=weight(s,h);
  }
  for(const h of s.seats.values()){
    if(!h.bribed)continue;
    const at=h.intrigueAt,f=row(at);
    f.bribes++;
    if(!f.exposed)f.influence[h.house]+=edict(s,'purse',at)?5:edict(s,'levy',at)?1:3;
  }
  for(const f of rows)f.leader=sole(f.influence);
  return rows;
}
