import {test} from 'node:test';
import assert from 'node:assert/strict';
import {address} from '../src/games/millwater-rules.mjs';
import {millwater as game} from '../src/games/millwater.mjs';
import {town} from './helpers/millwater.mjs';

test('Millwater retains every address during deployment and interrupted play',()=>{
  assert.deepEqual([1,11,90,91,99].map(address),['A1','B1','I10','A11','I11']);
  const {s,join,player,view,at,order}=town(0);
  at(90000);
  assert.equal(view().started,false);
  for(let i=1;i<=99;i++)join(i);
  assert.equal(new Set(view().seats.map(p=>p.address)).size,99);
  assert.ok(game.closed(s));
  order(7,'!build mill');
  const saved=game.checkout(s,player(7));
  game.leave(s,'7');
  at(100999);
  at(93000);
  assert.equal(s.t,10999);
  assert.equal(view().seats[6].parked,true);
  game.join(s,player(100),{now:s.now,returning:saved});
  assert.equal(game.publicNumber(s,player(100)),7);
  assert.equal(view().seats[6].business,'mill');
  assert.equal(view().seats[6].parked,false);
});

test('Only a basic build can claim a new seat by direct order',()=>{
  const {s}=town(0);
  assert.ok(game.entryError(s,'!floor 2'));
  assert.equal(game.entryError(s,'!build mill'),null);
  assert.equal(game.parse(s,' !BUILD    Works '),'!build works');
  for(const text of ['!floor 4','!build mill spam','!mode access','!works','!build __proto__'])assert.equal(game.parse(s,text),null);
});
