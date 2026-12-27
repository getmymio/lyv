import {test} from 'node:test';
import assert from 'node:assert/strict';
import {town} from './helpers/millwater.mjs';

test('Orders pay only on commitment, survive invalid replacements and never duplicate',()=>{
  const {s,order,attempt,at,view}=town();
  const block=s.seats.get(1);
  order(1,'!build mill');
  assert.equal(block.wallet,0);
  at(800);order(1,'!floor 2');
  assert.ok(attempt(1,'!fit oven').error);
  assert.equal(view().seats[0].queued,'!floor 2');
  at(10000);
  assert.equal(view().seats[0].business,'mill');
  at(59999);assert.equal(block.wallet,1);
  at(60000);assert.equal(block.wallet,0);
  assert.ok(attempt(1,'!floor 2').error);
  at(75000);
  assert.equal(view().lit,2);
  assert.ok(attempt(1,'!floor 2').error);
  order(1,'!fit dynamo');order(1,'!cancel');
  assert.equal(view().seats[0].queued,null);
  at(120000);order(1,'!fit dynamo');
  at(135000);order(1,'!mode power');
  at(136000);assert.equal(view().seats[0].mode,'power');
  at(180000);order(1,'!build kiln');
  at(194999);assert.equal(view().seats[0].business,'mill');
  at(195000);
  const house=view().seats[0];
  assert.equal(house.business,'kiln');assert.equal(house.fit,null);
  assert.equal(house.floors,2);
});

test('A stalled tick is equivalent to a second-by-second trace',()=>{
  const a=town(),b=town();
  for(const x of [a,b]){x.order(1,'!build mill');x.order(1,'!floor 2');}
  for(let i=1;i<=90;i++)a.at(i*1000);
  b.at(90000);
  assert.deepEqual(a.view(),b.view());
  assert.equal(a.s.seats.get(1).wallet,2);
  assert.doesNotMatch(JSON.stringify(a.view()),/wallet|provider|authorId|undefined|NaN/);
});

test('Warnings identify occupied service at risk and distinguish unfunded work from reservations',()=>{
  const {order,at,view}=town();
  order(1,'!build mill');at(800);order(1,'!floor 2');
  assert.equal(view().seats[0].funded,false);
  at(90000);const r=order(1,'!build works');
  assert.match(r.note,/bread/);
  assert.equal(view().seats[0].mode,'bread');
  at(105000);assert.equal(view().seats[0].mode,'power');
});

test('A pending tram becomes redundant at no cost to its owner',()=>{
  const {s,order,at,view}=town(2);
  order(1,'!build mill');order(2,'!build works');at(60000);order(1,'!floor 2');
  at(120000);order(1,'!upgrade');order(1,'!works tram');
  assert.equal(view().seats[0].queued,'!works tram');
  order(2,'!works tram');at(150000);
  assert.equal(view().seats[0].queued,null);
  assert.equal(view().spans,1);
  assert.equal(s.seats.get(1).wallet,1);
});

test('Commands offer valid next steps, then help for a fully developed gold plot',()=>{
  const {order,at,view}=town();
  order(1,'!build mill');at(800);
  assert.ok(view().commands.includes('!floor 2'));
  at(60000);order(1,'!floor 2');
  at(120000);assert.ok(view().commands.includes('!works tram'));order(1,'!works tram');
  at(180000);order(1,'!floor 3');
  at(240000);order(1,'!upgrade');
  at(270000);assert.ok(view().commands.includes('!works clock'));order(1,'!works clock');
  at(301000);assert.deepEqual(view().commands,['!me','!help']);
});
