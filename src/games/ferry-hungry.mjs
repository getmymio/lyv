import {RULES as r,RECIPES,schedule,recipe,travel,wantsGuest} from './ferry-hungry-rules.mjs';
import {open,claim,park,closed,advance,stop} from './ferry-hungry-time.mjs';
import {parseOrder,quote,issue} from './ferry-hungry-orders.mjs';

const intro='Breakfast is open. Type !join, then !cook egg.';
const help='!join claims a stove · !cook egg or rice · add hold for a lid · !garnish herb, chili or lime to match the guest for a tip · !pass 12 shares a dish · !pass safe allows a pantry fallback · !finish alone · !rush risks a burn · !cool discards a rush · !me · !score · !game leave';
const labels={join:'Claim a stove',cook:'Start a pan',rush:'Risk a double tip',cool:'Discard the rush',
  pass:'Share two bowls',finish:'One pantry bowl',garnish:'Season for the guest',me:'Find my stove',help:'Show commands'};
const choice=cmd=>({cmd,label:cmd==='!pass safe'?'Pair or use pantry':cmd.endsWith(' hold')?'Keep it covered':labels[cmd.slice(1).split(' ')[0]]});
const address=n=>String(n).padStart(2,'0');
const seconds=ms=>Math.max(0,Math.ceil(ms/1000))+'s';
const count=(n,unit,plural=unit+'s')=>n+' '+(n===1?unit:plural);
const credit=h=>count(h.tips,'tip')+' · '+count(h.rescues,'rescue');
const seat=(s,p)=>s.seats.get(s.people.get(p?.key));
const active=h=>!!h&&!h.parked&&!h.eliminated;
const ready=h=>active(h)&&['open','held'].includes(h.pan?.phase);
const ambiguous=(s,h)=>h.lastPublicEnd!==null&&s.t-h.lastPublicEnd<r.BUDGET;
const passTo=(s,h)=>'!pass '+address(h.n)+(ambiguous(s,h)?h.pan.serial:'');
const legal=(s,h,cmd)=>!quote(s,h.n,parseOrder(cmd)).error;
const heat=h=>h.pan?.burnAt??Infinity;
// Two full chat exchanges, seasoning and serving, plus a trip to the pantry.
const guestWindow=2*r.BUDGET+r.PANTRY;

// Advice includes a full round trip through the stream and chat. Actual
// commands are priced only once, at receipt, by the orders module.
function canSuggestPass(s,from,to){
  if(!ready(from)||!active(to)||to.pan?.phase!=='open'||from===to)return false;
  if(!recipe(from.pan.ingredient,to.pan.ingredient,s.t))return false;
  const cost=Math.max(travel(from.n,to.n,s.t),travel(from.n,to.n,s.t+r.BUDGET));
  return s.t+r.BUDGET+cost<=Math.min(heat(from),heat(to),s.sailing*r.LEG);
}

function suggestions(s,h,personal=false){
  const {menu,special,departAt}=schedule(s.t),pan=h.pan;
  const {guest,fans}=s.manifest;
  const requested=RECIPES.find(d=>d.dish===guest.dish);
  const timeLeft=Math.min(heat(h),departAt)-s.t;
  if(!pan){
    const {a,b}=RECIPES[s.sailing-1];
    const ingredients=[...new Set([a,b,...menu.slice().reverse()])];
    const cmds=ingredients.flatMap(i=>personal?['!cook '+i,'!cook '+i+' hold','!rush '+i]:['!cook '+i]);
    if(personal&&!fans.has(h.n)&&timeLeft>=guestWindow+r.PREP){
      cmds.splice(1,0,'!cook '+requested.a+' '+guest.garnish,'!cook '+requested.b+' '+guest.garnish);
    }
    const later={...s,t:s.t+r.BUDGET};
    return cmds.filter(cmd=>legal(s,h,cmd)&&legal(later,h,cmd));
  }
  if(pan.phase==='committed')return [];
  const preferred=wantsGuest(s,h)?guest.dish:special;
  const targets=[...s.seats.values()].filter(to=>canSuggestPass(s,h,to));
  const isPreferred=to=>recipe(pan.ingredient,to.pan.ingredient,s.t)===preferred;
  targets.sort((a,b)=>heat(a)-heat(b)||Number(isPreferred(b))-Number(isPreferred(a))||a.n-b.n);
  const pantry=s.t+r.BUDGET+r.PANTRY<=Math.min(heat(h),departAt);
  const finishes=pantry?menu.filter(i=>recipe(pan.ingredient,i,s.t))
    .sort((a,b)=>Number(recipe(pan.ingredient,b,s.t)===preferred)-Number(recipe(pan.ingredient,a,s.t)===preferred))
    .map(i=>'!finish '+i):[];
  const commands=targets.slice(0,personal?targets.length:2).map(to=>passTo(s,to));
  commands.push(...finishes);
  if(!pan.intent&&!fans.has(h.n)&&pan.garnish!==guest.garnish&&timeLeft>=guestWindow&&
    (pan.ingredient===requested.a||pan.ingredient===requested.b))commands.push('!garnish '+guest.garnish);
  if(personal){
    // The automatic search may prefer a hotter pan over our first safe
    // suggestion. Don't advertise the search if that route is already late.
    const partner=quote(s,h.n,parseOrder('!pass')).cooks?.[1];
    const safeMatch=partner&&targets.some(to=>to.n===partner);
    if(safeMatch)commands.push('!pass');
    if(pantry)commands.push('!finish');
    if(pantry&&(!partner||safeMatch))commands.push('!pass safe');
  }
  if(pan.rush&&s.t+r.BUDGET<heat(h))commands.push('!cool');
  return commands.filter(cmd=>legal(s,h,cmd));
}

function guidance(s,reason){
  const commands=[];
  let focus=null,hint=intro;
  if(s.ending)return {commands,focus,hint:reason};
  if(!s.seats.size)return {commands:['!join','!help'],focus,hint};
  const cooks=[...s.seats.values()].filter(active);
  const danger=cooks.filter(h=>h.pan?.rush&&ready(h)).sort((a,b)=>heat(a)-heat(b))[0];
  const sender=danger&&cooks.find(h=>canSuggestPass(s,h,danger));
  const actor=sender??danger??cooks.find(ready)??cooks.find(h=>!h.pan)??cooks.find(h=>h.pan?.phase==='prep');
  if(actor){
    focus=actor.n;
    commands.push(...suggestions(s,actor).slice(0,3));
  }
  if(danger)hint=address(danger.n)+' burns in '+seconds(heat(danger)-s.t);
  else if(s.history.length===2&&s.history.every(b=>!b.success))hint='Last chance for gold · Team win out of reach';
  else if(cooks.length===1&&s.manifest.real<r.MIN_REAL)hint='Serve two real meals on this boat. Boxes are extra.';
  else hint='Feed the last boat and one earlier ferry.';
  if(commands.length<3&&cooks.length)commands.push('!me');
  if(commands.length<3&&!closed(s))commands.push('!join');
  if(!commands.length)commands.push('!help');
  return {focus,hint,commands};
}

function locate(s,p){
  const h=seat(s,p);
  if(!h||s.ending)return;
  if(h.pulseAt==null||s.t-h.pulseAt>=r.COOLDOWN)h.pulseAt=s.t;
  s.locate=(s.locate??0)+1;
  s.locator={n:h.n,until:h.pulseAt+r.LOCATE};
}

function reject(s,p,text){
  const h=seat(s,p);
  if(!h||s.ending||s.t-h.lastReject<r.COOLDOWN)return false;
  h.feedback={at:s.t,text,ok:false};
  h.lastReject=s.t;
  return true;
}

function act(s,text,{player}){
  const h=seat(s,player),order=parseOrder(text);
  const result=issue(s,h?.n,order);
  if(!result.error){
    const text=order.garnish?'Added '+order.garnish:h.pan?.intent?'Queued':order.kind==='cool'?'Cooled':h.pan?.phase==='committed'?'On the way':'Cooking';
    h.feedback={at:s.t,text,ok:true};
  }
  return result;
}

function publicSeat(s,h){
  const {n,bank,parked,eliminated,rushUsed,scorches,tips,rescues,dishes}=h;
  let pan=null;
  if(h.pan){
    const {ingredient,serial,phase,held,rush,readyAt,burnAt,reservationId}=h.pan;
    pan={ingredient,serial,phase,held,rush,readyAt,burnAt,reservationId,garnish:h.pan.garnish,ambiguous:ambiguous(s,h)};
  }
  const pulseAt=h.pulseAt!=null&&h.pulseAt+r.LOCATE>s.t?h.pulseAt:null;
  const feedback=h.feedback&&h.feedback.at+r.RECEIPT>s.t?{...h.feedback}:null;
  return {n,address:address(n),bank,parked,eliminated,rushUsed,scorches,tips,rescues,dishes,pan,pulseAt,feedback,
    fan:s.manifest.fans.has(n)};
}

function resultText(s){
  if(!s.ending)return '';
  if(s.ending.reason==='stopped')return 'Shift stopped';
  if(s.ending.reason==='shuttered')return 'All stoves shuttered · Shift lost';
  if(!s.ending.win)return 'Missed the target · Shift lost';
  return s.ending.perfect?'Perfect shift · All three ferries fed':'Shift won · Last boat fed';
}

export function project(s){
  const {t,manifest:m}=s;
  const {boat,departAt,locked,solo,target,gold,stock,boxes,real,served,pairs,pantries}=m;
  const manifest={boat,departAt,locked,solo,target,gold,stock,boxes,real,served,pairs,pantries,full:m.full.size,late:m.late.size};
  const east=r.BANK_BLOCK+1;
  const route={west:travel(1,2,t),east:travel(east,east+1,t),cross:travel(1,east,t),pantry:r.PANTRY};
  const reason=resultText(s);
  const advice=guidance(s,reason);
  const locator=!s.ending&&s.locator?.until>t&&!s.seats.get(s.locator.n).parked?{...s.locator}:null;
  const first=s.events.findLastIndex(e=>e.at+r.RECEIPT<=t)+1;
  return {started:s.origin!==null,closed:closed(s),t,seed:s.seed,...schedule(t),route,manifest,
    guest:{...m.guest,fans:m.fans.size},
    seats:[...s.seats.values()].map(h=>publicSeat(s,h)),flights:[...s.bookings.values()],
    events:s.events.slice(first),history:s.history.map(b=>({...b})),ending:s.ending,reason,locator,
    showHelp:false,...advice,actions:advice.commands.map(choice)};
}

function view(s){
  const a=project(s),m=a.manifest;
  const choices=a.actions.filter(c=>a.started?c.cmd.startsWith('!cook '):c.cmd==='!join');
  return {scene:{now:s.now,started:a.started,realtime:true,elapsed:s.t,locate:s.locate??0,ferry:a},
    choices,actions:a.actions,seconds:0,prompt:a.ending?a.reason:'Feed the last boat and one earlier ferry',hint:a.hint,help,
    stats:['Boat '+a.boat+'/'+r.SAILINGS,m.served+'/'+m.target+' served',count(m.real,'plate')]};
}

function query(s,p,text){
  if(text==='!help')return help;
  if(text!=='!score'&&text!=='!me')return null;
  const h=seat(s,p);
  if(!h)return closed(s)?'New stoves closed. Type !join to reclaim yours.':intro;
  if(text==='!me')locate(s,p);
  return ['Stove '+address(h.n),h.bank,h.eliminated?'Shuttered':h.pan?.ingredient??'Empty',
    credit(h),count(h.scorches,'scorch','scorches')].join(' · ');
}

function stats(s,p){
  const h=seat(s,p),pan=h.pan,m=s.manifest;
  const booking=s.bookings.get(pan?.reservationId);
  const receipt=s.events.findLast(e=>e.kind==='dish'&&e.cooks.includes(h.n));
  const incoming=booking?.cooks.find(n=>n!==h.n);
  return {personal:{Stove:address(h.n),Pier:h.bank,Pan:h.eliminated?'Shuttered':pan?pan.ingredient+' '+pan.serial+' · '+pan.phase:'Empty',
    Ready:pan?.phase==='prep'?seconds(pan.readyAt-s.t):'—',Heat:pan?.burnAt?seconds(pan.burnAt-s.t):'Safe',
    Garnish:pan?.garnish??'None','Guest tip':m.fans.has(h.n)?'Earned':'Available',
    Queue:pan?.intent?.text??'None',Incoming:incoming?'Stove '+address(incoming):booking?'Pantry':'None',
    Arrival:booking?booking.dish+' · '+seconds(booking.dueAt-s.t):'—',Rush:h.rushUsed?'Spent':'Available',
    Scorches:h.scorches,Dishes:h.dishes,Tips:h.tips,Rescues:h.rescues,Partners:h.partners.size,'Last dish':receipt?.dish??'—'},
    shared:{Boat:m.boat+'/'+r.SAILINGS,Departure:seconds(m.departAt-s.t),Special:schedule(s.t).special,
      Guest:m.guest.name+' · '+m.guest.dish+' · !garnish '+m.guest.garnish,
      'Guest goal':m.fans.size+'/'+m.guest.goal+' cooks · '+(m.guest.bonus?'Earned ':'Win ')+count(m.guest.reward,'passenger'),
      Passengers:m.served+'/'+m.target,Plates:m.real,Boxes:m.boxes,Gold:m.gold,Fed:s.history.filter(b=>b.success).length}};
}

function playerChoices(s,p){
  const h=seat(s,p);
  if(!active(h)||s.ending)return [];
  return [...suggestions(s,h,true),'!me'].map(choice);
}

function next(s,p){
  const h=seat(s,p);
  if(!active(h)||s.ending)return null;
  if(!h.pan){
    const {a,b}=RECIPES[s.sailing-1];
    const cmd='!cook '+(h.n%2?a:b);
    return legal(s,h,cmd)?choice(cmd):null;
  }
  if(h.pan.phase==='committed'||h.pan.intent)return null;
  const cmd=h.pan.held?'!finish':'!pass safe';
  return legal(s,h,cmd)?choice(cmd):null;
}

function visibleChange(s,before){
  if(Math.floor(before/1000)!==Math.floor(s.t/1000))return true;
  const crossed=at=>before<at&&at<=s.t;
  const countdown=at=>at>s.t&&Math.ceil((at-before)/1000)!==Math.ceil((at-s.t)/1000);
  const expires=deadline=>[r.LOCAL,r.FAR,r.PANTRY].some(ms=>crossed(deadline-r.BUDGET-ms+1));
  if(crossed(s.manifest.departAt-guestWindow+1)||crossed(s.manifest.departAt-guestWindow-r.PREP+1))return true;
  if(expires(s.sailing*r.LEG)||expires(r.END-r.PREP))return true;
  for(const b of s.bookings.values())if(countdown(b.dueAt))return true;
  for(const h of s.seats.values()){
    if(h.pulseAt!=null&&crossed(h.pulseAt+r.LOCATE)||h.feedback&&crossed(h.feedback.at+r.RECEIPT))return true;
    if(h.pan&&h.lastPublicEnd!=null&&crossed(h.lastPublicEnd+r.BUDGET))return true;
    if(h.pan&&(countdown(h.pan.readyAt)||countdown(h.pan.burnAt)||expires(h.pan.burnAt)))return true;
  }
  return false;
}

function tick(s,{now}){
  const before=s.t,id=s.eventId;
  const result=advance(s,now);
  for(let i=id;i<s.events.length;i++){
    const e=s.events[i];
    if(e.kind==='reject')s.seats.get(e.n).feedback={at:e.at,text:e.error,ok:false};
  }
  if(result)return {end:result.win?'won':'lost',winners:result.win?[...s.people.keys()]:[],note:resultText(s)};
  if(s.t!==before&&(s.eventId!==id||visibleChange(s,before)))return {};
  return null;
}

export function ferryBulletin(scene,end,seen){
  const a=scene.ferry;
  if(!a.started||a.ending?.reason==='stopped')return null;
  const entry=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return entry('end',a.reason+' · '+a.history.filter(b=>b.success).length+' of 3 ferries fed');
  if(a.forecast&&!seen.has('warning'+a.forecast.at)){
    const {kind,at}=a.forecast;
    return entry('warning'+at,kind==='bridge'?'Bridge lifting soon. Crossings take 12 seconds. Try !pass safe.':
      'Galley moving to '+kind+'. Local passes there take 6 seconds.');
  }
  const rescue=a.events.findLast(e=>e.boat===a.boat&&e.kind==='dish'&&e.rescues?.length);
  if(rescue&&!seen.has('rescue'))return entry('rescue',rescue.cooks.map(address).join(' + ')+' saved '+rescue.dish+' with '+seconds(rescue.spare)+' left.');
  if(a.t<r.OPENING)return entry('open',intro);
  if(a.t>=r.NOODLES_AT&&a.t<r.NOODLES_AT+r.BOT_GAP)return entry('noodles','Noodles are in. Pair them with eggs.');
  if(a.t>=r.PRAWN_AT&&a.t<r.PRAWN_AT+r.BOT_GAP)return entry('prawn','Prawns are in. Pair them with rice.');
  const g=a.guest;
  if(g&&!g.bonus&&a.t>=(a.boat-1)*r.LEG+r.OPENING&&g.until-a.t>=guestWindow+r.PREP)
    return entry('guest'+a.boat,g.name+' wants '+g.dish+'. Add !garnish '+g.garnish+' before serving for an extra tip.');
  return null;
}

export const ferry={
  realtime:true,individual:true,keepProgress:true,capacity:r.CAPACITY,
  verbs:['cook','rush','cool','pass','finish','garnish','me','help'],interactions:['!cook','!pass','!finish'],
  create:open,closed,leave:park,stop,view,stats,query,locate,playerChoices,next,tick,act,reject,
  join(s,p,{returning}={}){
    const h=claim(s,p.key,s.now,returning?.n);
    if(h)locate(s,p);
    return h;
  },
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  canMove:(s,p)=>active(seat(s,p))&&!s.ending,
  entryError(s,cmd,p,returning){
    if(cmd!=='!join')return 'Type !join before cooking.';
    if(returning)return s.seats.get(returning.n)?.eliminated?'Your stove is shuttered.':null;
    return closed(s)?'No new stoves. Type !join to reclaim yours.':null;
  },
  parse:(_s,text)=>parseOrder(text)?.text??null,
  scoreView(s){
    const best=s.history.filter(b=>b.boat!==s.sailing).reduce((sum,b)=>sum+b.served,s.manifest.served);
    return {best,byKey:new Map([...s.people].map(([key,n])=>[key,s.seats.get(n).tips]))};
  },
  member(s,p){
    const h=seat(s,p);
    return {role:'Stove '+address(h.n)+' · '+h.bank,level:1,
      detail:(h.eliminated?'Shuttered':h.pan?.ingredient??'Empty')+' · '+credit(h)};
  }
};
