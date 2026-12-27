import assert from 'node:assert/strict';
import {test} from 'node:test';
import {court} from './helpers/borrowed-walls.mjs';
import {walls} from '../src/games/borrowed-walls.mjs';

test('an envoy leaves a house undefended for four seconds while riding',()=>{
  const {move,seat,site,at}=court();
  assert.equal(seat(1).house,'hart');
  assert.equal(site('keep').influence.hart,3);
  move(1,'!ride ford',1000);
  assert.equal(seat(1).from,'keep');
  assert.equal(seat(1).arriveAt,5000);
  assert.equal(site('keep').influence.hart,1);
  at(4999);
  assert.equal(site('ford').leader,'boar');
  at(5000);
  assert.equal(site('ford').influence.hart,3);
  assert.equal(site('ford').leader,'hart');
});

test('a public audit sacrifices one vote and voids all coins, even after a rider leaves',()=>{
  const {s,move,seat,site,at,player}=court(3);
  move(1,'!bribe');
  assert.equal(site('keep').influence.hart,6);
  move(1,'!ride abbey',5000);
  move(2,'!ride keep');
  move(2,'!expose',6000);
  assert.equal(site('keep').exposed,true);
  assert.equal(site('keep').bribes,1);
  assert.equal(site('keep').influence.hart,1);
  assert.equal(seat(1).coins,1);
  at(11000);
  assert.equal(site('keep').influence.fox,0);
  assert.ok(walls.act(s,'!bribe',{player:player(2)}).error);
  at(42000);
  assert.equal(seat(2).points,1);
  assert.equal(seat(2).exposing,false);
  assert.equal(seat(1).bribed,false);
  assert.equal(site('keep').exposed,false);
});

test('an invitation is public but a pact requires mutual assent and a split deployment',()=>{
  const {s,move,read,seat,site,player,at}=court(4);
  assert.ok(walls.act(s,'!pact 2',{player:player(1)}).error);
  move(2,'!back hart');
  move(1,'!pact 02',900);
  assert.equal(seat(1).pact,null);
  move(2,'!pact 1',1800);
  assert.equal(seat(1).pact,2);
  assert.equal(seat(2).pact,1);
  assert.equal(site('abbey').influence.hart,3);
  move(2,'!ride keep',3200);
  at(7200);
  assert.equal(site('abbey').influence.hart,0);
  assert.equal(read().seats[1].pact,1);
  move(1,'!pact off');
  assert.equal(seat(1).pact,null);
  assert.equal(seat(2).pact,null);
});

test('coins run out, old orders and forged identifiers cannot bypass limits',()=>{
  const {s,move,seat,player,at}=court();
  for(const cmd of ['!watch G1','!ride castle','!ride ford 1','!back toString','!pact -1','!pact 100','!pact 0','!pact 3.2','!bribe 4']){
    assert.equal(walls.parse(s,cmd),null,cmd);
  }
  move(1,'!bribe');
  assert.ok(walls.act(s,'!back fox',{player:player(1)}).error);
  move(1,'!ride ford',7000);
  assert.ok(walls.act(s,'!ride keep',{player:player(1)}).error);
  at(42000);
  const legal=walls.playerChoices(s,player(1));
  if(!legal.some(c=>c.cmd==='!bribe'))move(1,'!ride keep');
  move(1,'!bribe',48000);
  assert.equal(seat(1).coins,0);
  at(84000);
  assert.ok(walls.act(s,'!bribe',{player:player(1)}).error);
  assert.ok(!walls.playerChoices(s,player(1)).some(c=>c.cmd==='!bribe'));
});
