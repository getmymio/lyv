import {test} from 'node:test';
import assert from 'node:assert/strict';
import {issue,parseOrder,totals} from '../src/games/borrowed-walls-orders.mjs';
import {park} from '../src/games/borrowed-walls-time.mjs';
import {trace,secondAssault} from './helpers/borrowed-walls.mjs';

function rescue(){
  const run=trace(20);
  secondAssault(run.send);
  run.at(105000);
  assert.equal(totals(run.s,'G2').arrived,5);
  assert.equal(totals(run.s,'M2').arrived,7);
  run.send(17,'!strip G2',110000);
  run.at(125000);
  assert.equal(run.s.held,4);
  assert.equal(run.house(17).coldAt,180000);
  return run;
}

test('Second bell. One bed pays once and the next watch carries a neighbour',()=>{
  const {s,house,send,at}=rescue();
  assert.ok(issue(s,17,parseOrder('!host self')).error);
  send(8,'!host 17',137000);
  assert.ok(issue(s,9,parseOrder('!host 17')).error);
  assert.equal(house(8).hostUntil,161000);
  assert.equal(house(8).rescues,1);
  assert.equal(house(9).bedUsed,false);
  assert.equal(house(8).shelf.length,2);
  assert.equal(s.chronicle.join(' '),'17 braced the gate. 08 gave them shelter.');
  send(8,'!watch M3',150000);
  assert.equal(house(8).dispatch.strength,3);
  assert.equal(house(8).dispatch.favour,17);
  send(17,'!watch M3');
  at(165000);
  assert.ok(issue(s,8,parseOrder('!strip M3')).error);
  at(195000);
  assert.equal(house(8).shelf.length,1);
  assert.equal(house(8).favour,null);
});

test('Safe at the deadline including parked repairs, missed rescues and early shelter',()=>{
  for(const t of [179999,180000]){
    const {s,at,house}=rescue();
    park(s,'17');
    at(t);
    const r=issue(s,8,parseOrder('!host 17'));
    assert.equal(!!r.error,t===180000);
    at(180000);
    assert.equal(house(17).eliminated,t===180000);
    assert.equal(house(8).bedUsed,t!==180000);
  }
  const a=rescue();
  a.send(17,'!mend',150000);
  park(a.s,'17');
  a.at(180000);
  assert.equal(a.house(17).roof,'intact');
  assert.equal(a.house(17).roofUsed,true);
  const b=rescue();
  b.at(150001);
  assert.ok(issue(b.s,17,parseOrder('!mend')).error);
  assert.ok(issue(b.s,17,parseOrder('!watch M3')).error);
  const c=rescue();
  c.send(17,'!mend',125000);
  c.send(8,'!host 17',130000);
  assert.equal(c.house(17).mendAt,148000);
  c.at(148000);
  assert.equal(c.house(8).guest,null);
  assert.equal(c.house(8).favour,17);
});

test('One point once. Beams pre-empt surplus guards and unused goods remain',()=>{
  const {s,send,at,house}=trace(5);
  send(2,'!watch G1',21000);
  send(2,'!strip G1',25000);
  at(55000);
  assert.equal(house(2).points,3);
  assert.equal(house(2).shelf.length,1);
  assert.equal(s.held,1);
  const b=trace(2);
  b.send(2,'!watch G1',20000);
  b.send(1,'!watch G1');
  b.at(55000);
  assert.deepEqual([b.house(2).points,b.house(1).points],[1,1]);
  assert.equal(b.house(2).shelf.length,1);
});

function solo(step){
  const run=trace(1,step);
  run.send(1,'!watch G1',19000);
  run.send(1,'!watch G2',80000);
  run.send(1,'!make bread',145000);
  run.send(1,'!watch M3',158000);
  run.send(1,'!make chain',215000);
  run.send(1,'!watch B4',230000);
  return run;
}

test('Answer the final bell. Exact dawn repair survives even with a dropped frame',()=>{
  function night(step){
    const {s,at,send}=solo(step);
    send(1,'!strip B5',327000);
    send(1,'!mend',360000);
    assert.equal(at(400000).end,'won');
    assert.equal(s.t,390000);
    assert.equal(s.held,5);
    assert.equal(at(410000),null);
    return s.ledger;
  }
  assert.deepEqual(night(Infinity),night(100));
  const a=solo();
  a.send(1,'!make stakes',285000);
  a.send(1,'!watch B5',300000);
  assert.equal(a.at(335000).end,'won');
  assert.equal(a.s.held,5);
  assert.deepEqual(a.s.events.filter(e=>e.type==='scout').map(e=>e.t),[5000,75000,145000,215000,285000]);
  const b=solo();
  assert.equal(b.at(335000).end,'lost');
  assert.equal(b.s.bolts,2);
});

test('Abbey is solo only. Cold, three simultaneous failures and no final reply settle once',()=>{
  const a=trace();
  a.send(1,'!strip G1',25000);
  a.send(1,'!host self',55000);
  assert.equal(a.house(1).host,'abbey');
  assert.equal(a.house(1).rescues,0);
  const b=trace();
  b.send(1,'!strip G1',25000);
  assert.equal(b.at(110000).end,'lost');
  const c=trace(99);
  assert.equal(c.at(400000).end,'lost');
  assert.equal(c.s.t,55000);
  assert.equal(c.s.attempted,3);
  assert.equal(c.s.bolts,0);
});

test('A solo brace is capped and cannot replace a guard already covering the site',()=>{
  const {s,at,send,house}=trace();
  send(1,'!watch G1',9000);
  at(25000);
  assert.ok(issue(s,1,parseOrder('!strip G1')).error);
  assert.equal(house(1).dispatch.kind,'watch');
  send(1,'!strip G2',95000);
  assert.equal(house(1).dispatch.strength,2);
});

test('Receipt order allocates beams, address order records decisive rescues',()=>{
  const {s,at,send}=trace(20);
  send(17,'!strip G1',25000);
  send(4,'!strip G1');
  at(55000);
  assert.deepEqual(s.ledger[0].allocations.map(a=>a.n),[17,4]);
  assert.deepEqual(s.raid.fronts[0].decisive,[4,17]);
});

test('A final rescue settles once immediately and the same family left in the cold is lost',()=>{
  const a=solo();
  a.send(1,'!strip B5',305000);
  const result=a.send(1,'!host self',355000);
  assert.equal(result.end,'won');
  assert.equal(a.s.t,355000);
  assert.equal(a.at(390000),null);
  assert.equal(a.s.events.filter(e=>e.type==='end').length,1);
  const b=solo();
  b.send(1,'!strip B5',305000);
  assert.equal(b.at(390000).end,'lost');
});

test('Hosting during a watch benefits only the next fresh watch, even if redirected',()=>{
  const {s,at,send,house}=rescue();
  send(8,'!watch B3',145000);
  send(8,'!host 17',146000);
  assert.equal(house(8).dispatch.favour,null);
  send(8,'!watch M3',147000);
  assert.equal(house(8).dispatch.favour,null);
  assert.equal(house(8).favour,17);
  send(17,'!mend',148000);
  at(166000);
  assert.equal(house(8).guest,null);
  assert.equal(house(8).bedUsed,true);
  assert.equal(house(8).favour,17);
  send(8,'!watch B4',215000);
  assert.equal(house(8).dispatch.favour,17);
  assert.equal(house(8).favour,null);
  at(265000);
  const allocation=s.ledger.find(row=>row.id==='B4').allocations.find(a=>a.kind==='favour');
  assert.equal(allocation.helper,17);
  assert.equal(allocation.n,8);
});

test('Early supply returns only after useful service. A horn-time order spends its item',()=>{
  for(const t of [94999,95000]){
    const {send,house,at}=trace();
    at(75000);
    const first=house(1).shelf[0];
    send(1,'!watch G2',t);
    assert.equal(house(1).dispatch.item,first);
    assert.equal(house(1).shelf[0],first);
    at(125000);
    assert.equal(house(1).shelf.length,t===94999?2:1);
    assert.ok(!house(1).shelf.includes(first));
  }
});

test('Completing an armed replacement uses an empty slot first',()=>{
  const {send,house,at}=trace();
  at(90000);
  const kept=house(1).shelf[1];
  send(1,'!make bread');
  send(1,'!watch G2',95000);
  at(131999);
  assert.equal(house(1).shelf.length,1);
  at(132000);
  assert.equal(house(1).shelf[0],kept);
  assert.equal(house(1).shelf[1].good,'bread');
});
