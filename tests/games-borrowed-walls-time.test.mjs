import {test} from 'node:test';
import assert from 'node:assert/strict';
import {court} from './helpers/borrowed-walls.mjs';
import {walls} from '../src/games/borrowed-walls.mjs';

test('preview waits, clock stays monotonic and the last council closes to newcomers',()=>{
  const {at,player,s,read}=court(0);
  at(23000);
  assert.equal(read().t,0);
  walls.join(s,player(1));
  at(26000);
  at(24000);
  assert.equal(read().t,3000);
  at(223999);
  assert.equal(read().closed,false);
  at(224000);
  assert.equal(read().closed,true);
  assert.equal(walls.join(s,player(2)),null);
});

test('bribes close six seconds before dusk and arrivals at the bell count',()=>{
  const {s,player,move,at,read}=court(2);
  move(1,'!bribe',36000);
  at(36001);
  assert.ok(walls.act(s,'!bribe',{player:player(2)}).error);
  move(1,'!ride ford',38000);
  at(38001);
  assert.ok(walls.act(s,'!ride ford',{player:player(2)}).error);
  at(42000);
  assert.equal(read().chronicle[0].leaders.ford,'hart');
});

test('a suspended tab crossing several dusks yields exactly the same ledger',()=>{
  const fast=court(20),slow=court(20);
  for(const run of [fast,slow])run.move(1,'!ride abbey',36000);
  for(let t=36000;t<210000;t+=125)slow.at(t);
  const a=fast.at(210000),b=slow.at(210000);
  assert.deepEqual(a,b);
  assert.deepEqual(fast.read(),slow.read());
  assert.equal(fast.read().chronicle.length,5);
  assert.equal(fast.at(500000),null);
  assert.deepEqual(fast.read(),slow.read());
});
