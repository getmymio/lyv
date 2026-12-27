import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openShift, employ, assign, advance, project} from '../src/games/aisle-shift.mjs';
import {parseOrder} from '../src/games/aisle-rules.mjs';
const act=(s,n,t)=>assign(s,n,parseOrder(t));
function play(n,stakes='crew'){
  const s=openShift({seed:18,stakes});
  for(let i=1;i<=n;i++)employ(s,i);
  return s;
}
test('solo can staff the opening crossing remotely, or book a binding detour',()=>{
  for(const [order,ms] of [['!till 2 express',43000],['!stock 4 long',47000],['!stock 4',53000]]){
    const s=play(1);
    assert.ok(act(s,1,order).ok);
    advance(s,30000);
    assert.equal(project(s).gate.waiting,5);
    advance(s,ms);
    assert.equal(s.lots[1].trip.arrival,ms);
    advance(s,59000);
    assert.equal(s.lots[1].state,ms>47000?'held':'stocked');
  }
});
test('a worker cannot duplicate a transfer or exceed the current and next work slots',()=>{
  const s=play(20);
  for(let n=1;n<=20;n++)assert.ok(act(s,n,'!lift B cold').ok);
  advance(s,22000);
  assert.equal(s.lots[1].state,'ready');
  assert.equal(s.lots[1].owners.lift>0,true);
  assert.deepEqual(new Set(s.lots[1].units.map(u=>u.where)),new Set(['dock']));
  assert.ok(project(s).workers.filter(w=>w.marks).length>2);
});
test('polling speed does not change the final receipt',()=>{
  function replay(poll){
    const s=play(20);
    for(let i=0;i<360000;i+=1000){
      if(i%40000===0)for(let n=1;n<=20;n++)act(s,n,'!cover');
      if(poll)for(let j=1;j<=4;j++)advance(s,i+j*200);
      advance(s,i+1000);
    }
    assert.equal(project(s).receipt.requested,246);
    return project(s);
  }
  assert.deepEqual(replay(true),replay(false));
});
test('dropping a stale risk ticket never fires another worker',()=>{
  const s=play(2,'high');
  for(const t of [90000,180000]){
    advance(s,t);
    const id=s.ticket.id;
    assert.ok(act(s,1,'!rush '+id).ok);
    assert.ok(!act(s,1,'!drop R999').ok);
    assert.ok(act(s,1,'!drop '+id).ok);
    assert.ok(!act(s,1,'!drop '+id).ok);
  }
  assert.ok(s.workers.get(1).fired);
  assert.equal(s.ending,'');
});
test('the floor shows the problem shelf and withholds the cause until the audit',()=>{
  const s=play(8);
  for(const t of [40000,80000]){
    advance(s,t);
    for(let n=1;n<=8;n++)act(s,n,'!cover');
  }
  advance(s,120000);
  const d=s.case.lot.dept;
  const pending=project(s).audit;
  assert.deepEqual(pending,{dept:d,end:s.case.end});
  assert.ok(act(s,7,'!count '+d).ok);
  advance(s,140000);
  assert.equal(project(s).audit.cause,'misplaced');
  assert.ok(act(s,1,'!stock '+d).ok);
  advance(s,155000);
  assert.equal(project(s).audit,null);
});
