import {actionMs} from './live-time.mjs';

const SAILINGS=3,LEG=110000,VIDEO=5000,TYPE=3000,CHAT=5000;
export const RULES=Object.freeze({
  CAPACITY:99,BANK_BLOCK:11,SAILINGS,LEG,END:SAILINGS*LEG,OPENING:20000,MIDPOINT:55000,RECENT:55000,
  LAST_ENTRY:280000,NOODLES_AT:35000,PRAWN_AT:165000,SWING:55000,FORECAST:24000,
  COOLDOWN:actionMs,PREP:8000,LOCAL:6000,FAR:12000,PANTRY:14000,
  VIDEO,TYPE,CHAT,BUDGET:VIDEO+TYPE+CHAT,FUSE:32000,RESCUE:5000,RUSHES:1,SCORCH_LIMIT:2,
  FULL:2,LATE:1,MIN_REAL:2,PAIR_MEALS:2,PANTRY_MEALS:1,BOX_MEALS:1,
  BOX_DIVISOR:2,GOLD_DIVISOR:8,TIP:1,DOUBLE:2,LOCATE:6000,RECEIPT:6000,BOT_GAP:20000,
  GUEST_DIVISOR:4,GUEST_REWARD_DIVISOR:2
});

export const RECIPES=Object.freeze([
  {dish:'fried rice',a:'egg',b:'rice',at:0},
  {dish:'egg noodles',a:'egg',b:'noodles',at:RULES.NOODLES_AT},
  {dish:'prawn rice',a:'rice',b:'prawn',at:RULES.PRAWN_AT}
].map(Object.freeze));

// Each boat has one regular. Breakfast teaches seasoning on the special,
// then the regular asks for yesterday's special and the crew must choose.
export const GUESTS=Object.freeze([
  {id:0,name:'Gen',garnish:'herb'},
  {id:1,name:'Kai',garnish:'chili'},
  {id:2,name:'Hana',garnish:'lime'}
].map(Object.freeze));

export function request(seed,boat){
  const guest=GUESTS[(seed+boat-1)%GUESTS.length];
  const {dish}=RECIPES[Math.max(0,boat-2)];
  return {...guest,dish,until:boat*LEG};
}

export function wantsGuest(s,h){
  return !s.manifest.fans.has(h.n)&&h.pan?.garnish===s.manifest.guest.garnish;
}

const menus=RECIPES.map((_,i)=>Object.freeze([...new Set(RECIPES.slice(0,i+1).flatMap(r=>[r.a,r.b]))]));
const changes=[{at:LEG,kind:'bridge'},{at:2*LEG,kind:'east'},{at:2*LEG+RULES.SWING,kind:'west'}].map(Object.freeze);
const galley=t=>t<2*LEG?null:t<2*LEG+RULES.SWING?'east':'west';

export function schedule(t){
  const boat=Math.min(SAILINGS,1+Math.floor(t/LEG));
  const forecast=changes.find(c=>t>=c.at-RULES.FORECAST&&t<c.at)??null;
  const menu=menus[RECIPES.findLastIndex(r=>r.at<=t)];
  return {boat,departAt:boat*LEG,bank:galley(t),special:RECIPES[boat-1].dish,forecast,menu};
}

export function recipe(a,b,t){
  return RECIPES.find(r=>t>=r.at&&((r.a===a&&r.b===b)||(r.a===b&&r.b===a)))?.dish??null;
}

export function bankOf(n){
  return Math.floor((n-1)/RULES.BANK_BLOCK)%2?'east':'west';
}

export function travel(a,b,t){
  if(t<LEG)return RULES.LOCAL;
  const bank=bankOf(a),dock=galley(t);
  return bank===bankOf(b)&&(!dock||bank===dock)?RULES.LOCAL:RULES.FAR;
}

export function emit(s,kind,details={}){
  s.events.push({id:++s.eventId,at:s.t,boat:s.sailing,kind,...details});
}
