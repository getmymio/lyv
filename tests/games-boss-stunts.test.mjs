import test from 'node:test';
import assert from 'node:assert/strict';
import {open,arrive,park,order,direct,advance,project,entryError} from '../src/games/boss-show.mjs';
import {pair,offer,cancel,land} from '../src/games/boss-stunts.mjs';

function crew(n=2){
  const s=open();
  for(let i=1;i<=n;i++)arrive(s,{key:String(i),label:'User '+i});
  advance(s,2000);
  return s;
}
const to=(s,t)=>advance(s,t+2000);
test('a chat-controlled boss also kills a stopped solo fighter and the next shot stays loaded',()=>{
  const s=open();
  direct(s,'!catch mid');
  arrive(s,{key:'1',label:'os0'});
  order(s,1,'!cannon mid rubber');
  // The first fighter departs before the three-second guard windup ends.
  to(s,18000);
  assert.equal(s.events[0].fatal,false);
  assert.equal(s.events[1].fatal,true);
  assert.equal(s.events[1].out,false);
  assert.equal(project(s).seats[0].respawnAt,18650);
  assert.equal(s.kos,1);
  to(s,31000);
  assert.equal(s.flights[0].n,1);
});
test('volunteers can load others, only first loader claims a flyer, paired credit splits',()=>{
  const s=crew(3);
  for(const n of [1,2,3])offer(s,n);
  assert.ok(pair(s,1,1).error);
  assert.equal(pair(s,2,1).error,undefined);
  assert.ok(pair(s,3,1).error);
  assert.ok(!s.offers.has(2));
  assert.ok(s.offers.has(3));
  to(s,15000);
  assert.equal(s.events.length,3);
  to(s,16000);
  assert.equal(s.flights[0].loader,2);
  assert.equal(s.flights[0].value,2.25);
  assert.ok(order(s,2,'!cancel').error);
  to(s,29999);
  assert.equal(s.events.length,5);
  assert.equal(s.seats.get(2).assists,1);
  assert.equal(s.seats.get(1).credit,s.seats.get(2).credit);
  assert.equal(s.seats.get(2).remaining,2);
});
test('offer expires at 20s and cannot be extended by repeating',()=>{
  const s=crew();
  offer(s,1);
  to(s,19999);
  assert.ok(offer(s,1).error);
  to(s,20000);
  assert.ok(pair(s,2,1).error);
  assert.ok(!offer(s,1).error);
  assert.ok(!pair(s,2,1).error);
});
test('withdrawal restores only unspent slots and an exit breaks the reservation',()=>{
  for(const leave of [true,false]){
    const s=crew();
    order(s,2,'!offer');
    order(s,1,'!fire 2');
    to(s,15999);
    assert.equal(project(s).seats[1].nextAt,16000);
    if(leave)park(s,'1');
    else assert.ok(!cancel(s,1).error);
    assert.equal(project(s).seats[1].nextAt,22000);
    to(s,24000);
    assert.equal(s.seats.get(1).shots,leave?1:2);
    assert.equal(s.seats.get(2).shots,2);
    assert.equal(s.seats.get(2).assists,0);
  }
});
test('spring protects the next solo shot and credits the maker, no self-save award',()=>{
  const s=crew();
  order(s,1,'!spawn spring');
  direct(s,'!catch mid');
  to(s,3000);
  assert.equal(s.seats.get(2).net,1);
  to(s,9000);
  assert.equal(s.events.at(-1).save,1);
  assert.equal(s.seats.get(2).net,null);
  assert.deepEqual(project(s).awards.rescue,{n:1,saves:1});
  const solo=crew(1);
  order(solo,1,'!spawn spring');
  to(solo,3000);
  assert.equal(solo.seats.get(1).net,1);
  direct(solo,'!catch mid');
  to(solo,18000);
  assert.equal(solo.events.at(-1).save,1);
  assert.equal(solo.seats.get(1).net,null);
  assert.equal(project(solo).awards.rescue,null);
});
test('a blocked final pair survives, spends both charges, and keeps the safety net',()=>{
  const s=crew();
  to(s,146000);
  assert.equal(s.bells.mid,3);
  assert.ok(!direct(s,'!catch low').error);
  for(const n of [1,2])order(s,n,'!again');
  s.seats.get(1).net=1;
  order(s,1,'!offer');
  order(s,2,'!fire 1');
  to(s,164999);
  assert.equal(s.seats.get(1).net,1);
  assert.equal(s.events.at(-1).applied,0);
  for(const p of s.seats.values()){
    assert.equal(p.eliminated,false);
    assert.equal(p.remaining,3);
  }
});
test('permanent fall uses release time and never takes a life on a closed target',()=>{
  for(const [at,closed,out] of [[149999,false,false],[150000,false,true],[150000,true,false]]){
    const s=crew(1);
    if(closed)s.bells.low=3;
    s.t=at+2000;
    land(s,{n:1,zone:'low',at,final:at>=150000,guard:'stomp',value:0,N:1});
    assert.equal(s.seats.get(1).eliminated,out);
  }
});
test('reconnect in flight keeps the elimination, no free replacement seat',()=>{
  const s=crew();
  to(s,146000);
  assert.equal(s.bells.mid,3);
  assert.ok(!direct(s,'!catch low').error);
  order(s,1,'!again');
  to(s,151000);
  park(s,'1');
  arrive(s,{key:'new',label:'Same user'},{returning:{n:1}});
  to(s,153000);
  assert.equal(s.seats.get(1).eliminated,true);
  assert.ok(order(s,1,'!again').error);
  park(s,'new');
  assert.ok(entryError(s,'!join',{n:1}));
  assert.equal(s.ending,null);
});
test('a solo elimination ends the match right after landing',()=>{
  const s=crew(1);
  to(s,146000);
  assert.equal(s.bells.mid,3);
  assert.ok(!direct(s,'!catch low').error);
  order(s,1,'!again');
  assert.equal(to(s,153000).end,'lost');
  assert.equal(s.t,153000);
  assert.equal(s.awards.decisive.n,1);
});
test('a fighter must have enough orders to reach the joint departure',()=>{
  const s=crew();
  to(s,45000);
  assert.equal(s.seats.get(1).remaining,1);
  assert.ok(order(s,1,'!offer').error);
  order(s,1,'!again');
  assert.ok(!order(s,1,'!offer').error);
  assert.ok(order(s,2,'!fire 1').error);
  order(s,2,'!again');
  assert.ok(!order(s,2,'!fire 1').error);
});
test('last roster closes unclaimed offers before they can mislead a delayed loader',()=>{
  const s=crew();
  to(s,164000);
  order(s,1,'!again');
  order(s,2,'!again');
  assert.ok(!order(s,1,'!offer').error);
  to(s,165000);
  assert.equal(project(s).seats[0].offerUntil,null);
  assert.ok(order(s,2,'!fire 1').error);
  assert.ok(order(s,2,'!offer').error);
});
test('split only the damage that fits, and preserve the earliest equal reversal',()=>{
  const s=crew();
  s.bells.high=2.875;
  const shot={n:1,loader:2,zone:'high',N:2,body:'hook',value:2.5,reason:'hook'};
  land(s,shot);
  assert.equal(s.seats.get(1).credit,.0625);
  assert.equal(s.seats.get(2).credit,.0625);
  assert.equal(s.bells.mid,0);
  s.bells.low=2.875;
  land(s,{...shot,zone:'low'});
  assert.equal(s.awards.reversal.zone,'high');
});
