import test from 'node:test';
import assert from 'node:assert/strict';
import {open,claim,park,closed,advance} from '../src/games/ferry-hungry-time.mjs';
import {parseOrder,quote,issue} from '../src/games/ferry-hungry-orders.mjs';

const send=(s,text,n=1)=>assert.equal(issue(s,n,parseOrder(text)).error,undefined);

test('waiting costs no time and no 100th cook can displace a parked seat',()=>{
  const s=open({});
  advance(s,300000);
  assert.equal(s.t,0);
  for(let n=1;n<=99;n++)assert.equal(claim(s,'cook'+n,301000).n,n);
  assert.equal(s.origin,301000);
  assert.equal(s.t,0);
  assert.equal(claim(s,'cook12',303000).n,12);
  assert.equal(s.t,2000);
  park(s,'cook12');
  assert.equal(s.people.has('cook12'),false);
  assert.ok(closed(s));
  assert.equal(claim(s,'extra',303000),null);
  assert.equal(claim(s,'back',303000,12).bank,'east');
  assert.equal(claim(s,'other',303000,12),null);
  assert.equal(s.seats.size,99);
});

test('new entries close on the millisecond, surviving returnees keep their number',()=>{
  const s=open();
  claim(s,'a',0);
  park(s,'a');
  assert.equal(claim(s,'b',279999).n,2);
  assert.equal(claim(s,'c',280000),null);
  assert.equal(claim(s,'d',280001,1).n,1);
  assert.equal(claim(s,'e',280001,42),null);
});

test('single-message orders reject trailing text, malformed addresses, unknown food and quantities',()=>{
  for(const text of ['!cook','!cook noodles 2','!cook rice hold now','!cook 1','!cook fish',
    '!cook egɡ','!rush egg hold','!pass 008','!pass 0','!pass 100','!pass 00b','!pass safe 2',
    '!pass ３','!pass 5 b','!finish 08','!finish rice 8','!cool 12','!pass !finish','!join','!me',null]){
    assert.equal(parseOrder(text),null,text);
  }
  assert.deepEqual(parseOrder('  !COOK   Egg   HOLD  '),{kind:'cook',ingredient:'egg',held:true,text:'!cook egg hold'});
  assert.deepEqual(parseOrder('!pass 8'),parseOrder('!pass 08'));
  assert.equal(parseOrder('!pass 08b').serial,'B');
  assert.equal(parseOrder('!pass 9aa').target,9);
  assert.equal(parseOrder('!pass safe').safe,true);
  assert.equal(parseOrder('!rush noodles').kind,'rush');
});

test('two delayed solo orders land at 48 and 96 seconds and never recook',()=>{
  const s=open(),seat=claim(s,'a',0);
  advance(s,13000);
  const before=structuredClone(s);
  const order=parseOrder('!cook egg');
  assert.equal(quote(s,1,order).error,undefined);
  assert.deepEqual(s,before);
  send(s,'!cook egg');
  assert.equal(seat.pan.serial,'A');
  assert.equal(seat.pan.phase,'prep');
  advance(s,21000);
  assert.equal(seat.pan.phase,'open');
  advance(s,34000);
  send(s,'!finish rice');
  assert.equal(seat.pan.phase,'committed');
  assert.ok(issue(s,1,order).error);
  advance(s,48000);
  assert.equal(seat.pan,null);
  assert.equal(seat.lastPublicEnd,48000);
  advance(s,61000);
  send(s,'!cook egg');
  assert.equal(seat.pan.serial,'B');
  advance(s,82000);
  send(s,'!finish');
  advance(s,109999);
  assert.equal(seat.pan,null);
  assert.deepEqual(s.events.filter(e=>e.kind==='dish').map(e=>[e.at,e.dish]),[[48000,'fried rice'],[96000,'fried rice']]);
});

test('the last legal queued pantry order replaces an automatic pass without restarting prep',()=>{
  const s=open(),seat=claim(s,'a',0);
  assert.ok(issue(s,1,parseOrder('!cook prawn')).error);
  send(s,'!cook rice hold');
  advance(s,1000);
  send(s,'!pass');
  advance(s,2000);
  send(s,'!finish egg');
  assert.ok(issue(s,1,parseOrder('!finish prawn')).error);
  assert.ok(issue(s,1,parseOrder('!finish rice')).error);
  assert.equal(seat.pan.intent.text,'!finish egg');
  assert.equal(seat.pan.readyAt,8000);
  advance(s,8000);
  assert.equal(s.bookings.size,1);
  assert.equal(s.bookings.get(seat.pan.reservationId).dueAt,22000);
  advance(s,50000);
  assert.equal(s.events.filter(e=>e.kind==='dish').length,1);
  assert.equal(s.bookings.size,0);
});

test('resolve a queued recipe on the menu at readiness and prefer the current special by default',()=>{
  const s=open();
  claim(s,'a',0);
  advance(s,27000);
  send(s,'!cook egg hold');
  advance(s,28000);
  send(s,'!finish noodles');
  advance(s,110000);
  send(s,'!cook egg');
  advance(s,118000);
  send(s,'!finish');
  advance(s,220000);
  send(s,'!cook egg');
  advance(s,228000);
  send(s,'!finish');
  advance(s,242000);
  assert.deepEqual(s.events.filter(e=>e.kind==='dish').map(e=>e.dish),['egg noodles','egg noodles','fried rice']);
});

test('parking cancels queued orders, lids the batch and preserves the owner’s original choice',()=>{
  const s=open();
  for(const key of ['a','b'])claim(s,key,0);
  send(s,'!cook rice');
  send(s,'!cook egg hold',2);
  advance(s,1000);
  send(s,'!finish');
  for(const key of ['a','b'])park(s,key);
  advance(s,8000);
  assert.equal(s.bookings.size,0);
  assert.ok(issue(s,1,parseOrder('!finish')).error);
  assert.equal(s.seats.get(1).pan.phase,'held');
  assert.equal(claim(s,'a2',8100,1).pan.phase,'open');
  assert.equal(claim(s,'b2',8100,2).pan.phase,'held');
});

test('ordinary prep can cross a departure and a late pantry leaves a ready pan intact',()=>{
  const s=open(),seat=claim(s,'a',0);
  advance(s,96001);
  send(s,'!cook rice');
  advance(s,104001);
  assert.ok(issue(s,1,parseOrder('!finish')).error);
  assert.equal(seat.pan.phase,'open');
  advance(s,110000);
  send(s,'!finish');
  advance(s,217000);
  send(s,'!cook rice');
  advance(s,218000);
  send(s,'!finish');
  advance(s,239000);
  assert.deepEqual(s.events.filter(e=>e.kind==='dish').map(e=>[e.at,e.dish]),[[124000,'fried rice'],[239000,'prawn rice']]);
});

test('final prep reserves the fastest possible route for a solo, west and east cook',()=>{
  for(const [count,n,last] of [[1,1,308000],[2,1,316000],[12,12,310000]]){
    for(const delay of [0,1]){
      const s=open();
      for(let i=0;i<count;i++)claim(s,String(i),0);
      advance(s,last+delay);
      const result=issue(s,n,parseOrder('!cook egg'));
      assert.equal(Boolean(result.error),!!delay);
    }
  }
});
