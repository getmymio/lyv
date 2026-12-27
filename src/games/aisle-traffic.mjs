import {rules as r} from './aisle-rules.mjs';

export function updateGate(blocked,waiting){
  return blocked?waiting>r.open:waiting>=r.blocked;
}
export function pickBasket(lane,mode){
  const size=(lane.served+1)%r.protect===0||mode==='big'?3:mode==='express'?1:0;
  return lane.queue.find(b=>b.qty===size)??lane.queue[0];
}
// Scans due at precisely the deadline resolve before the gate. A committed
// path never changes when a late booking or new shopper arrives.
export function routeAt(cage,blocked,now){
  const deadline=cage.depart+r.wait;
  if(!cage.long&&blocked&&now<deadline)return null;
  const long=cage.long||blocked||now>deadline;
  const start=cage.long?cage.depart:Math.min(now,deadline);
  return {route:long?'long':'short',start,arrival:start+(long?r.long-(cage.wheels?r.wheels:0):r.short)};
}
export function scanDuration(basket,clerk,bagger,boost,restricted){
  const quick=basket.qty===1;
  const ms=clerk?(quick?r.single:r.trolley-(bagger?r.bag:0)-(clerk.perk==='scan'?r.scan:0)):
    quick?(boost?r.single:r.selfSingle):r.selfTrolley;
  return ms+(restricted?r.extra:0);
}
