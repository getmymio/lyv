import test from 'node:test';
import assert from 'node:assert/strict';
import {open,claim,park,advance} from '../src/games/ferry-hungry-time.mjs';
import {parseOrder,quote,commit,issue,match} from '../src/games/ferry-hungry-orders.mjs';

function crew(count){
  const s=open();
  for(let n=1;n<=count;n++)claim(s,'c'+n,0);
  return s;
}
const send=(s,n,text)=>assert.equal(issue(s,n,parseOrder(text)).error,undefined,text);
const refuse=(s,n,text)=>assert.ok(issue(s,n,parseOrder(text)).error,text);
const flight=s=>[...s.bookings.values()][0];

function rescue(){
  const s=crew(20);
  advance(s,52000);
  send(s,12,'!rush noodles');
  advance(s,60000);
  send(s,17,'!cook egg');
  send(s,8,'!cook rice');
  advance(s,68000);
  return s;
}

test('stove 17 saves 12 at 87 seconds while 08 stays available',()=>{
  const s=rescue(),a=s.seats.get(17),b=s.seats.get(12);
  assert.equal(b.pan.burnAt,92000);
  assert.equal(a.pan.phase,'open');
  advance(s,81000);
  send(s,17,'!pass 12');
  const booking=flight(s);
  assert.equal(booking.dueAt,87000);
  assert.equal(booking.id,b.pan.reservationId);
  assert.equal(booking.id,a.pan.reservationId);
  assert.ok(Object.isFrozen(booking)&&Object.isFrozen(booking.serials)&&Object.isFrozen(booking.cooks));
  assert.deepEqual(booking.cooks,[17,12]);
  refuse(s,17,'!pass 08');
  refuse(s,12,'!cool');
  refuse(s,12,'!finish');
  assert.equal(s.seats.get(8).pan.phase,'open');
  advance(s,87000);
  assert.equal(a.pan,null);
  assert.equal(b.pan,null);
  advance(s,93000);
  assert.equal(b.scorches,0);
  assert.deepEqual(s.events.filter(e=>e.kind==='dish').map(e=>[e.cooks,e.at]),[[[17,12],87000]]);
});

test('an arrival at burn is legal but 1 ms late binds neither pan',()=>{
  const s=rescue();
  advance(s,86000);
  send(s,17,'!pass 12');
  advance(s,92000);
  assert.equal(s.seats.get(12).scorches,0);
  const late=rescue();
  advance(late,86001);
  refuse(late,17,'!pass 12');
  assert.equal(late.bookings.size,0);
  assert.equal(late.seats.get(17).pan.phase,'open');
  assert.equal(late.seats.get(12).pan.phase,'open');
  refuse(late,12,'!pass safe');
  advance(late,92000);
  assert.equal(late.seats.get(12).scorches,1);
  assert.equal(late.seats.get(12).lastPublicEnd,92000);
  assert.deepEqual(late.events.filter(e=>e.kind==='heat').map(e=>e.at),[65000]);
});

test('98 offers for a single pan give one booking, every losing batch stays intact',()=>{
  const s=crew(99);
  for(let i=1;i<=99;i++)send(s,i,i===8?'!cook rice':'!cook egg');
  advance(s,8000);
  const stale=quote(s,2,parseOrder('!pass 08'));
  send(s,1,'!pass 8');
  assert.equal(commit(s,stale),null);
  for(let i=2;i<=99;i++)if(i!==8)refuse(s,i,'!pass 08');
  assert.equal(s.bookings.size,1);
  assert.equal([...s.seats.values()].filter(h=>h.pan.phase==='open').length,97);
  advance(s,14000);
  assert.equal(s.events.filter(e=>e.kind==='dish').length,1);
  assert.deepEqual([...s.seats.values()].filter(h=>h.tips).map(h=>[h.n,h.tips]),[[1,1],[8,1]]);
  send(s,2,'!pass safe');
  assert.deepEqual(flight(s).cooks,[2]);
  assert.equal(flight(s).dueAt,28000);
});

test('same-time pantry choices are protected before queued passes in receipt order',()=>{
  const s=crew(5);
  for(const n of [1,2,3])send(s,n,'!cook egg');
  for(const n of [4,5])send(s,n,'!cook rice');
  advance(s,1000);
  send(s,3,'!pass');
  send(s,2,'!pass');
  send(s,1,'!pass 4');
  send(s,4,'!finish');
  send(s,5,'!pass 3');
  advance(s,8000);
  assert.deepEqual([...s.bookings.values()].map(b=>b.cooks),[[4],[3,5]]);
  assert.equal(s.seats.get(1).pan.phase,'open');
  assert.equal(s.seats.get(2).pan.phase,'open');
  assert.deepEqual(s.events.filter(e=>e.kind==='reject').map(e=>e.n),[2,1]);
});

test('a held batch controls its own choice, failed queued and directed passes do not expose it',()=>{
  const s=crew(3);
  send(s,1,'!cook rice hold');
  send(s,2,'!cook rice');
  send(s,3,'!cook egg');
  advance(s,1000);
  refuse(s,1,'!pass 01');
  send(s,1,'!pass 02');
  advance(s,8000);
  assert.equal(s.seats.get(1).pan.phase,'held');
  refuse(s,3,'!pass 1');
  refuse(s,1,'!pass 02');
  send(s,1,'!pass 3');
  assert.deepEqual(flight(s).cooks,[1,3]);
});

test('the 13-second guard starts on delivery and only the current suffix overrides it',()=>{
  const s=crew(8);
  send(s,8,'!cook rice');
  send(s,1,'!cook egg');
  send(s,2,'!cook egg');
  advance(s,8000);
  send(s,1,'!pass 08');
  advance(s,14000);
  send(s,8,'!cook rice');
  advance(s,22000);
  refuse(s,2,'!pass 08');
  refuse(s,2,'!pass 08A');
  assert.equal(s.bookings.size,0);
  const late=structuredClone(s);
  send(s,2,'!pass 08b');
  assert.deepEqual(flight(s).serials,['A','B']);
  advance(late,27000);
  send(late,2,'!pass 08');
});

test('a numbered queue remembers its observed batch even if the owner cools and replaces it',()=>{
  const s=crew(2);
  send(s,1,'!cook egg');
  send(s,2,'!rush rice');
  advance(s,1000);
  refuse(s,1,'!pass 3');
  send(s,1,'!pass 2');
  send(s,2,'!cool');
  advance(s,2000);
  send(s,2,'!cook rice');
  advance(s,10000);
  assert.equal(s.bookings.size,0);
  assert.equal(s.seats.get(1).pan.phase,'open');
  refuse(s,1,'!pass 2');
  send(s,1,'!pass 2B');
});

test('automatic selection prefers heat then age then rotates to the next tied recipient',()=>{
  const s=crew(6);
  for(const n of [1,2])send(s,n,'!cook rice');
  advance(s,1000);
  send(s,3,'!rush rice');
  send(s,6,'!cook egg');
  advance(s,9000);
  send(s,6,'!pass');
  assert.deepEqual(flight(s).cooks,[6,3]);
  advance(s,15000);
  send(s,4,'!cook rice');
  send(s,6,'!cook egg');
  advance(s,23000);
  send(s,6,'!pass');
  assert.deepEqual(flight(s).cooks,[6,1]);
  advance(s,29000);
  send(s,6,'!cook egg');
  advance(s,37000);
  send(s,6,'!pass');
  assert.deepEqual(flight(s).cooks,[6,2]);

  const tie=crew(4);
  send(tie,1,'!cook egg');
  send(tie,3,'!cook rice');
  advance(tie,8000);
  send(tie,1,'!pass 3');
  advance(tie,14000);
  send(tie,1,'!cook egg');
  send(tie,2,'!cook rice');
  send(tie,4,'!cook rice');
  advance(tie,22000);
  send(tie,1,'!pass');
  assert.deepEqual(flight(tie).cooks,[1,4]);
});

test('the galley swing cannot change an in-flight price or bind a tray to the next boat',()=>{
  const s=crew(13);
  advance(s,96001);
  send(s,12,'!cook egg');
  send(s,13,'!cook rice');
  advance(s,104001);
  refuse(s,12,'!pass 13');
  advance(s,274999);
  send(s,12,'!pass 13');
  advance(s,275000);
  assert.equal(flight(s).dueAt,280999);
  advance(s,280999);
  assert.equal(s.bookings.size,0);
});

test('cooling during prep and after readiness cancels the queue and spends the one rush',()=>{
  const s=crew(1),h=s.seats.get(1);
  send(s,1,'!rush egg');
  advance(s,1000);
  send(s,1,'!finish');
  advance(s,2000);
  send(s,1,'!cool');
  refuse(s,1,'!rush egg');
  advance(s,110000);
  assert.equal(h.scorches,0);
  assert.equal(s.events.filter(e=>e.kind==='dish').length,0);
  send(s,1,'!rush egg');
  advance(s,118000);
  send(s,1,'!cool');
  assert.equal(h.pan,null);
  assert.equal(h.scorches,0);
  assert.equal(h.rushUsed,true);
});

test('a parked pan still burns and two scorches shutter the last cook immediately',()=>{
  const s=crew(1);
  send(s,1,'!rush egg');
  park(s,'c1');
  advance(s,40000);
  const h=claim(s,'back',41000,1);
  assert.equal(h.scorches,1);
  advance(s,110000);
  send(s,1,'!rush rice');
  const step=structuredClone(s);
  for(let t=110100;t<=150000;t+=100)advance(step,t);
  const result=advance(s,330000);
  assert.equal(h.eliminated,true);
  assert.equal(result.reason,'shuttered');
  assert.equal(result.win,false);
  refuse(s,1,'!cook rice');
  assert.deepEqual(step,s);
});

test('fuse must fit before departure, one shutter leaves the rest of the kitchen open',()=>{
  const s=crew(2);
  advance(s,70000);
  send(s,1,'!rush egg');
  advance(s,70001);
  refuse(s,2,'!rush egg');
  advance(s,110000);
  assert.equal(s.seats.get(1).scorches,1);
  send(s,1,'!rush egg');
  advance(s,150000);
  assert.equal(s.ending,null);
  park(s,'c1');
  assert.equal(claim(s,'new',150001,1),null);
  send(s,2,'!cook rice');
});

test('only a ready owner can request a match, and reciprocal queues produce a single flight',()=>{
  const s=crew(2);
  const order=parseOrder('!pass 2');
  send(s,2,'!cook rice');
  const pending=structuredClone(s);
  advance(s,8000);
  assert.ok(match(s,1,order).error);
  assert.ok(match(s,3,order).error);
  send(pending,1,'!cook egg');
  advance(pending,1000);
  send(pending,2,'!pass 1');
  send(pending,1,'!pass 2');
  advance(pending,8000);
  assert.deepEqual([...pending.bookings.values()].map(b=>b.cooks),[[2,1]]);
  assert.ok(match(pending,1,parseOrder('!pass safe')).error);
  advance(pending,14000);
  assert.equal(pending.manifest.real,2);
});
