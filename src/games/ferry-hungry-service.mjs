import {RULES as r,RECIPES,emit,request,wantsGuest} from './ferry-hungry-rules.mjs';

function updateDemand(m){
  m.target=Math.max(r.MIN_REAL,r.FULL*m.full.size+r.LATE*m.late.size);
  m.gold=m.target+Math.ceil(m.target/r.GOLD_DIVISOR);
  if(!m.locked){
    m.stock=Math.ceil(Math.max(1,m.full.size)/r.BOX_DIVISOR);
    m.solo=m.full.size===1;
    // Lock with the breakfast roster. A fast pair can finish before lock,
    // so never move the goal or adjust the payout after it's already earned.
    if(!m.guest.bonus){
      m.guest.goal=Math.max(1,Math.ceil(m.full.size/r.GUEST_DIVISOR));
      m.guest.reward=Math.ceil(m.guest.goal/r.GUEST_REWARD_DIVISOR);
    }
  }
}

export function beginBoat(s,index){
  s.sailing=index;
  const m=s.manifest={boat:index,departAt:index*r.LEG,locked:false,full:new Set(),late:new Set(),
    guest:{...request(s.seed,index),bonus:false},fans:new Set(),
    worked:new Set(),candidate:null,boxes:0,real:0,served:0,pairs:0,pantries:0};
  for(const h of s.seats.values()){
    h.rushUsed=false;
    if(h.eliminated||h.parked)continue;
    if(h.pan||h.lastWork!==null&&s.t-h.lastWork<=r.RECENT)m.full.add(h.n);
  }
  updateDemand(m);
}

// Joining changes the opening cohort but never counts as work for midpoint relief.
export function markWork(s,n,kind){
  const m=s.manifest;
  if(kind!=='join'){
    s.seats.get(n).lastWork=s.t;
    m.worked.add(n);
    if(m.worked.size>1)m.solo=false;
  }
  if(m.full.has(n)||m.late.has(n))return;
  if(!m.locked)m.full.add(n);
  else if(kind!=='join'&&s.t<m.departAt-r.LEG+r.MIDPOINT)m.late.add(n);
  else return;
  updateDemand(m);
}

function awardBox(m){
  if(m.boxes>=m.stock)return false;
  m.boxes++;
  m.served+=r.BOX_MEALS;
  return true;
}

export function lockRoster(s){
  const m=s.manifest;
  if(m.locked)return;
  m.locked=true;
  const pending=m.candidate;
  if(pending&&m.solo&&m.worked.size===1){
    if(pending.rush)s.seats.get(pending.n).tips+=r.DOUBLE-r.TIP;
    if(awardBox(m))emit(s,'box',{n:pending.n,bookingId:pending.bookingId});
  }
  m.candidate=null;
  emit(s,'lock');
}

export function relieve(s){
  const m=s.manifest;
  for(const n of m.full){
    if(!m.worked.has(n)&&!s.seats.get(n).pan)m.full.delete(n);
  }
  updateDemand(m);
  emit(s,'relief');
}

// Credit both contributors while their original heat deadlines are still available.
export function settleDish(s,booking){
  const m=s.manifest,{cooks,dish,id}=booking;
  if(s.bookings.get(id)!==booking||booking.dueAt!==s.t||booking.boat!==s.sailing)return;
  s.bookings.delete(id);
  const pair=cooks.length===2,special=dish===RECIPES[m.boat-1].dish;
  for(const n of cooks)markWork(s,n,'delivery');
  if(pair)m.pairs++;
  else m.pantries++;
  const meals=pair?r.PAIR_MEALS:r.PANTRY_MEALS;
  m.real+=meals;
  m.served+=meals;
  const soloSpecial=special&&m.locked&&m.solo;
  const box=(pair&&special||soloSpecial)&&awardBox(m);
  const rescues=[],fans=[];
  let spare=null;
  for(const [i,n] of cooks.entries()){
    const h=s.seats.get(n);
    h.dishes++;
    h.tips+=h.pan.rush&&(pair||soloSpecial)?r.DOUBLE:r.TIP;
    if(dish===m.guest.dish&&wantsGuest(s,h)){
      h.tips+=r.TIP;
      m.fans.add(n);
      fans.push(n);
    }
    if(pair){
      const other=s.seats.get(cooks[1-i]);
      h.partners.add(other.n);
      if(other.pan.rush){
        const slack=other.pan.burnAt-s.t;
        spare=Math.min(spare??Infinity,slack);
        if(slack>=0&&slack<=r.RESCUE){
          h.rescues++;
          rescues.push(n);
        }
      }
    }else if(special&&!m.locked){
      m.candidate??={n,bookingId:id,rush:h.pan.rush};
    }
  }
  const guestBonus=!m.guest.bonus&&m.fans.size>=m.guest.goal;
  if(guestBonus){
    m.guest.bonus=true;
    m.served+=m.guest.reward; // Extra passengers never satisfy the two-plate minimum.
  }
  emit(s,'dish',{bookingId:id,cooks,dish,box,rescues,spare,fans,guestId:m.guest.id,guestBonus});
  for(const n of cooks){
    const h=s.seats.get(n);
    h.pan=null;
    h.lastPublicEnd=s.t;
  }
}

export function finish(s,reason){
  if(s.ending)return s.ending;
  // An oversized clock step must freeze at the same instant as a precise tick.
  if(s.origin!==null)s.now=s.origin+s.t;
  const successes=s.history.filter(m=>m.success).length;
  const win=reason==='departure'&&s.history.at(-1).success&&successes>=2;
  const honours={tips:[],rescues:[],partners:[]};
  if(reason!=='stopped'){
    const seats=[...s.seats.values()];
    for(const name of Object.keys(honours)){
      const score=h=>name==='partners'?h.partners.size:h[name];
      const best=Math.max(0,...seats.map(score));
      if(best)honours[name]=seats.filter(h=>score(h)===best).map(h=>h.n);
    }
  }
  s.ending={win,perfect:win&&successes===r.SAILINGS,gold:s.history.filter(m=>m.golden).length,reason,honours};
  emit(s,'end',{reason,win});
  return s.ending;
}

export function depart(s){
  const {boat,target,gold,boxes,real,served,pairs,pantries}=s.manifest;
  const success=served>=target&&real>=r.MIN_REAL;
  const {guest}=s.manifest;
  const guestReward=guest.bonus?guest.reward:0;
  const record={boat,target,gold,boxes,guestReward,real,served,pairs,pantries,success,golden:success&&served>=gold};
  s.history.push(record);
  emit(s,'depart',record);
  return boat===r.SAILINGS?finish(s,'departure'):null;
}
