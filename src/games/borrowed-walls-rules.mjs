import {actionMs} from './live-time.mjs';

export const RULES=Object.freeze({
  maxSeats:99,streetSize:11,activeMs:90000,firstHitMs:55000,intervalMs:70000,scoutMs:50000,hornMs:30000,
  travelMs:8000,videoMs:5000,chatMs:5000,actionMs,maxAgeMs:12000,futureMs:2000,bulletinMs:20000,
  frontBreaks:Object.freeze([12,45]),pressurePct:Object.freeze([60,75,90,100,110]),
  soloNeeds:Object.freeze([1,2,2,2,2]),bolts:3,firstCraftMs:12000,cycleMs:24000,capacity:2,guestSlots:1,
  guard:1,supply:1,brace:3,favour:1,hostPauseMs:24000,coldMs:55000,mendMs:30000,housedMendMs:18000
});
export const goods=Object.freeze(['chain','stakes','bread']);
export const sites=Object.freeze({G:'gate',M:'mill',B:'bridge'});
// Each entry indexes the independent site and supply rotations.
export const CARDS=Object.freeze([
  [[0,1],[2,0],[1,2]],[[0,0],[1,1],[2,2]],[[1,2],[2,1],[0,0]],
  [[2,0],[0,2],[1,1]],[[2,1],[1,0],[0,2]]
].map(row=>Object.freeze(row.map(Object.freeze))));

export function fronts(seed,hit,active){
  const count=Math.max(1,active);
  const k=1+RULES.frontBreaks.filter(min=>count>=min).length;
  const demand=count===1?RULES.soloNeeds[hit-1]:Math.ceil(count*RULES.pressurePct[hit-1]/100);
  return CARDS[hit-1].slice(0,k).map(([site,good],i)=>({
    id:'GMB'[(site+seed)%3]+hit,good:goods[(good+Math.floor(seed/3))%3],
    need:Math.floor(demand/k)+Number(i<demand%k)
  }));
}

export function deadlines(hit){
  const impactAt=RULES.firstHitMs+(hit-1)*RULES.intervalMs;
  const cutoffAt=impactAt-RULES.travelMs;
  return {hit,scoutAt:impactAt-RULES.scoutMs,hornAt:impactAt-RULES.hornMs,
    safeAt:cutoffAt-RULES.videoMs-RULES.chatMs,cutoffAt,impactAt};
}
export const finalHorn=deadlines(CARDS.length).hornAt;
export const address=n=>String(n).padStart(2,'0');
export const seat=(s,p)=>s.seats.get(s.people.get(p?.key));
export const slots=h=>RULES.capacity-(h.guest?RULES.guestSlots:0);

export function emit(s,type,details={}){
  s.events.push({id:++s.eventId,type,t:s.t,hit:s.raid?.hit??1,...details});
  if(s.events.length>128)s.events.shift();
}
