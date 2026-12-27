import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomTrace,rescueTrace,serviceTrace} from './helpers/ferry-hungry.mjs';

test('Every crew size can feed all three boats with 5 s video, 3 s to decide and 5 s chat',()=>{
  for(const strategy of ['pantry','paired','mixed']){
    for(let count=1;count<=99;count++){
      const result=serviceTrace(count,{strategy,anonymous:true});
      const f=result.scene.ferry;
      assert.equal(result.end,'won',strategy+' · '+count);
      assert.equal(f.ending.perfect,true);
      assert.equal(f.history.length,3);
      assert.equal(f.seats.length,count);
      assert.ok(f.seats.every(h=>h.dishes===6));
      assert.ok(f.history.every(b=>b.target===count*2&&b.real===count*2&&b.real===b.pantries+2*b.pairs));
      assert.equal(f.events.filter(e=>e.kind==='end').length,1);
      assert.doesNotMatch(JSON.stringify(result),/private-|Cook\d|receipt-|authorId|providerId/);
    }
  }
});

test('One cycle per boat loses for each strategy. Tick cadence cannot change the outcome',()=>{
  for(const strategy of ['pantry','paired','mixed']){
    const fast=serviceTrace(20,{strategy,cycles:1});
    const stepped=serviceTrace(20,{strategy,cycles:1,step:100});
    assert.equal(fast.end,'lost');
    assert.equal(fast.scene.ferry.history.filter(b=>b.success).length,0);
    assert.deepEqual(stepped.scene.ferry,fast.scene.ferry);
  }
  const idle=roomTrace(1);
  idle.at(330000);
  assert.equal(idle.snapshot().end,'lost');
  assert.equal(idle.snapshot().score,0);
});

test('A delayed 99-cook pileup cannot silently redirect a pass or double-credit a plate',()=>{
  const {send,at,snapshot,posts}=roomTrace(99,{live:true,delay:5000,anonymous:true});
  for(let n=1;n<=99;n++)send(n,n===1?'!cook rice':'!cook egg',13000);
  at(21000);
  assert.equal(snapshot().scene.ferry.seats[0].pan.phase,'open');
  for(let n=2;n<=99;n++)send(n,'!pass 01',34000);
  const rush=snapshot();
  assert.equal(rush.turn,100);
  assert.deepEqual(rush.scene.ferry.flights.map(f=>f.cooks),[[2,1]]);
  assert.equal(rush.scene.ferry.seats.filter(h=>h.feedback?.ok===false).length,97);
  assert.deepEqual(snapshot().scene.ferry,rush.scene.ferry);
  at(40000);
  const landed=snapshot().scene.ferry;
  assert.equal(landed.manifest.real,2);
  assert.equal(landed.seats.filter(h=>h.pan?.phase==='open').length,97);
  assert.deepEqual(posts,[]);
});

test('A miss leaves both offers available. An ordinary pan survives the departure',()=>{
  const failed=rescueTrace(20,{at:87000,miss:true}).scene.ferry;
  assert.equal(failed.flights.length,0);
  assert.equal(failed.seats[16].pan.phase,'open');
  assert.equal(failed.seats[16].feedback.ok,false);
  assert.equal(failed.seats[11].pan.burnAt,92000);
  const {send,at,snapshot}=roomTrace(1,{live:true,delay:5000});
  send(1,'!cook egg',100000);
  send(1,'!finish',109999);
  assert.equal(snapshot().scene.ferry.seats[0].feedback.ok,false);
  send(1,'!finish',110000);
  assert.equal(snapshot().scene.ferry.flights[0].boat,2);
  at(124000);
  assert.equal(snapshot().scene.ferry.history[0].real,0);
  assert.equal(snapshot().scene.ferry.manifest.real,1);
});

test('Two scorches shut one stove. Leaving cannot reclaim a fresh apron or reset the shift',()=>{
  const {send,at,snapshot,room}=roomTrace(2);
  for(const t of [0,110000]){
    send(1,'!rush rice',t);
    send(2,'!rush egg',t+5000);
    at(t+40000);
  }
  const closed=snapshot();
  assert.equal(closed.scene.ferry.seats[0].eliminated,true);
  assert.equal(closed.phase,'open');
  send(1,'!cook rice');
  assert.equal(snapshot().turn,4);
  send(1,'!leave');
  send(1,'!join');
  assert.equal(snapshot().players,1);
  at(155000);
  assert.equal(snapshot().end,'lost');
  assert.equal(snapshot().scene.ferry.ending.reason,'shuttered');
  at(330000);
  assert.equal(room.snapshot().plays,1);
});
