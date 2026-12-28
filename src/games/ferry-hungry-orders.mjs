import {RULES as r,RECIPES,GUESTS,schedule,travel,recipe,emit,wantsGuest} from './ferry-hungry-rules.mjs';
import {markWork} from './ferry-hungry-service.mjs';

const ingredients=schedule(r.END).menu;
const garnishes=GUESTS.map(g=>g.garnish);
const address=n=>String(n).padStart(2,'0');
const error=message=>({error:message});

export function parseOrder(input){
  if(typeof input!=='string'||/[^\x20-\x7e\t]/.test(input))return null;
  const text=input.trim().toLowerCase().replace(/^!/,'').replace(/\s+/g,' ');
  const [kind,arg,option,rest]=text.split(' ');
  if(rest)return null;
  if(kind==='cook'||kind==='rush'){
    if(!ingredients.includes(arg))return null;
    if(garnishes.includes(option))return {kind,ingredient:arg,held:false,garnish:option,text:'!'+text};
    if(option&&(kind!=='cook'||option!=='hold'))return null;
    return {kind,ingredient:arg,held:!!option,text:'!'+text};
  }
  if(option)return null;
  if(kind==='garnish'&&garnishes.includes(arg))return {kind,garnish:arg,text:'!'+text};
  if(kind==='cool'&&!arg)return {kind,text:'!cool'};
  if(kind==='finish'&&(!arg||ingredients.includes(arg)))return {kind,ingredient:arg,text:'!'+text};
  if(kind!=='pass')return null;
  if(!arg||arg==='safe')return {kind,safe:!!arg,text:'!'+text};
  const match=/^([0-9]{1,2})([a-z]*)$/.exec(arg);
  if(!match||Number(match[1])===0)return null;
  const target=Number(match[1]),serial=match[2].toUpperCase();
  return {kind,target,serial:serial||undefined,text:'!pass '+address(target)+serial};
}

function batchName(index){
  let name='';
  while(index>0){
    index--;
    name=String.fromCharCode(65+index%26)+name;
    index=Math.floor(index/26);
  }
  return name;
}

function start(s,h,order){
  const readyAt=s.t+r.PREP;
  if(!schedule(s.t).menu.includes(order.ingredient))return error('Ingredient not on the menu yet');
  if(order.kind==='rush'){
    if(h.rushUsed)return error('Rush spent · try !cook');
    if(readyAt+r.FUSE>s.sailing*r.LEG)return error('Too late for a rush · try !cook');
  }
  if(s.sailing===r.SAILINGS){
    let fastest=r.PANTRY;
    for(const other of s.seats.values()){
      if(h!==other&&!other.eliminated&&!other.parked)fastest=Math.min(fastest,travel(h.n,other.n,readyAt));
    }
    if(readyAt+fastest>r.END)return error('Too late for prep and delivery');
  }
  return {readyAt};
}

function pantryDish(pan,ingredient,t,preferred){
  const available=RECIPES.filter(d=>d.at<=t&&(d.a===pan.ingredient||d.b===pan.ingredient));
  if(ingredient)return available.find(d=>d.a===pan.ingredient?d.b===ingredient:d.a===ingredient)?.dish;
  return available.find(d=>d.dish===preferred)?.dish??available.find(d=>d.dish===schedule(t).special)?.dish??available[0]?.dish;
}

function pantry(s,h,order){
  const dish=pantryDish(h.pan,order.ingredient,s.t,wantsGuest(s,h)?s.manifest.guest.dish:null);
  if(!dish)return error('No such dish · try !finish');
  const dueAt=s.t+r.PANTRY;
  if(dueAt>s.sailing*r.LEG)return error('Pantry misses departure');
  if(dueAt>(h.pan.burnAt??Infinity))return error('Too hot for pantry · !cool');
  return {cooks:[h.n],serials:[h.pan.serial],dish,committedAt:s.t,dueAt,boat:s.sailing};
}

function targetError(s,n,order){
  if(order.target===n)return 'Choose another cook';
  const target=s.seats.get(order.target),label=address(order.target);
  if(!target?.pan||target.parked||target.eliminated||target.pan.held)return label+' unavailable · try !finish';
  if(target.pan.reservationId!==null)return label+' taken · try !finish';
  if(order.serial&&order.serial!==target.pan.serial)return label+' changed · check batch';
  if(!order.serial&&target.lastPublicEnd!==null&&s.t-target.lastPublicEnd<r.BUDGET){
    return 'New batch · !pass '+label+target.pan.serial;
  }
  return null;
}

function pair(s,h,other){
  const dish=recipe(h.pan.ingredient,other.pan.ingredient,s.t);
  if(!dish)return error('No match · try !finish');
  const dueAt=s.t+travel(h.n,other.n,s.t);
  if(dueAt>s.sailing*r.LEG)return error('Pass misses departure');
  if(dueAt>Math.min(h.pan.burnAt??Infinity,other.pan.burnAt??Infinity))return error('Too late to catch');
  return {cooks:[h.n,other.n],serials:[h.pan.serial,other.pan.serial],dish,committedAt:s.t,dueAt,boat:s.sailing};
}

function compareOffers(a,b,cursor,preferred,current){
  const heatA=a.pan.burnAt??Infinity,heatB=b.pan.burnAt??Infinity;
  if(heatA!==heatB)return heatA-heatB;
  if(preferred!==current)return preferred?-1:1;
  const offset=n=>n>cursor?n:n+r.CAPACITY;
  return a.pan.readyAt-b.pan.readyAt||offset(a.n)-offset(b.n);
}

export function match(s,n,order){
  const h=s.seats.get(n);
  if(s.ending||!h?.pan||h.parked||h.eliminated||!['open','held'].includes(h.pan.phase))return error('Pan not ready');
  if(order.target){
    const reason=targetError(s,n,order);
    if(reason)return error(reason);
    const target=s.seats.get(order.target);
    if(target.pan.phase!=='open')return error(address(order.target)+' still prepping');
    return pair(s,h,target);
  }
  let best=null,decision=null,guestMatch=false;
  for(const other of s.seats.values()){
    if(h===other||other.pan?.phase!=='open'||other.parked||other.eliminated)continue;
    const offer=pair(s,h,other);
    if(offer.error)continue;
    // Save the hottest pan first. At equal heat, pair a guest order before
    // the standard ready-time and rotating-seat tiebreakers.
    const preferred=offer.dish===s.manifest.guest.dish&&(wantsGuest(s,h)||wantsGuest(s,other));
    if(best&&compareOffers(other,best,s.cursor,preferred,guestMatch)>=0)continue;
    guestMatch=preferred;
    best=other;
    decision=offer;
  }
  return decision??(order.safe?pantry(s,h,order):error('No open match · try !finish'));
}

export function quote(s,n,order){
  const h=s.seats.get(n);
  if(s.ending)return error('Service closed');
  if(!h||h.parked)return error('Join first · !join');
  if(h.eliminated)return error('Stove shuttered');
  if(!order)return error('Unknown order · !help');
  const {pan}=h;
  if(order.kind==='cook'||order.kind==='rush')return pan?error('Stove busy'):start(s,h,order);
  if(!pan)return error('Start a batch · !cook egg');
  if(pan.reservationId!==null)return error('Already in flight');
  if(order.kind==='garnish')return order.garnish===pan.garnish?
    error('Already seasoned · '+pan.garnish):{garnish:order.garnish};
  if(order.kind==='cool')return pan.rush?{cool:true}:error('Only a rush can cool');
  if(pan.phase==='prep'){
    if(order.target){
      const reason=targetError(s,n,order);
      if(reason)return error(reason);
      return {queue:true,serial:s.seats.get(order.target).pan.serial};
    }
    if(order.kind==='finish'&&!pantryDish(pan,order.ingredient,pan.readyAt))return error('No such dish · try !finish');
    return {queue:true};
  }
  return order.kind==='pass'?match(s,n,order):pantry(s,h,order);
}

export function commit(s,decision){
  // A preview can outlive either offer. Check the complete pair before touching the first pan.
  if(s.ending||decision.committedAt!==s.t||decision.boat!==s.sailing)return null;
  for(const [i,n] of decision.cooks.entries()){
    const h=s.seats.get(n);
    if(!h?.pan||h.parked||h.eliminated||h.pan.serial!==decision.serials[i])return null;
    if(h.pan.phase!=='open'&&(i!==0||h.pan.phase!=='held'))return null;
  }
  const booking=Object.freeze({...decision,id:++s.sequence,cooks:Object.freeze([...decision.cooks]),
    serials:Object.freeze([...decision.serials])});
  s.bookings.set(booking.id,booking);
  for(const n of booking.cooks){
    const pan=s.seats.get(n).pan;
    markWork(s,n,'commit');
    pan.phase='committed';
    pan.reservationId=booking.id;
    pan.intent=null;
  }
  if(booking.cooks.length===2)s.cursor=booking.cooks[1];
  emit(s,'flight',{bookingId:booking.id,cooks:booking.cooks,dish:booking.dish});
  return booking;
}

export function issue(s,n,order){
  const decision=quote(s,n,order);
  if(decision.error)return decision;
  const h=s.seats.get(n);
  if(decision.readyAt!==undefined){
    const {ingredient,held,kind}=order;
    h.pan={ingredient,held,garnish:order.garnish??null,rush:kind==='rush',serial:batchName(++h.batchSerial),phase:'prep',
      readyAt:decision.readyAt,burnAt:kind==='rush'?decision.readyAt+r.FUSE:null,intent:null,reservationId:null};
    if(h.pan.rush)h.rushUsed=true;
    markWork(s,n,'prep');
    emit(s,kind,{n});
  }else if(decision.garnish){
    // Season the current batch without replacing its queued pass or finish.
    h.pan.garnish=decision.garnish;
  }else if(decision.cool){
    h.pan=null;
    h.lastPublicEnd=s.t;
    emit(s,'cool',{n});
  }else if(decision.queue){
    h.pan.intent={...order,serial:decision.serial,sequence:++s.sequence};
    emit(s,'queue',{n});
  }else if(!commit(s,decision))return error('Offer changed · check batch');
  return {};
}

export function resolveReady(s,t){
  const queue=[];
  for(const h of s.seats.values()){
    const pan=h.pan;
    if(pan?.phase!=='prep'||pan.readyAt!==t)continue;
    pan.phase=h.parked||pan.held?'held':'open';
    emit(s,'ready',{n:h.n});
    if(pan.intent)queue.push(h);
  }
  // Every pan due now is visible before its owner's single queued decision is resolved.
  const priority=intent=>intent.kind==='finish'?0:1;
  queue.sort((a,b)=>priority(a.pan.intent)-priority(b.pan.intent)||a.pan.intent.sequence-b.pan.intent.sequence);
  for(const h of queue){
    const order=h.pan.intent;
    if(!order)continue; // An earlier pass has already taken this offer.
    h.pan.intent=null;
    const decision=quote(s,h.n,order);
    if(decision.error)emit(s,'reject',{n:h.n,error:decision.error});
    else commit(s,decision);
  }
}
