import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fronts} from '../src/games/borrowed-walls-rules.mjs';
import {claim,park,closed,advance,activeSeats} from '../src/games/borrowed-walls-time.mjs';
import {village} from './helpers/borrowed-walls.mjs';

test('Address survives parking even in a full register, before any clock ticks',()=>{
  const s=village(99);
  assert.equal(s.origin,0);
  park(s,'17');
  assert.equal(claim(s,'100',0),null);
  assert.equal(claim(s,'101',0,17).n,17);
  assert.equal(s.people.has('17'),false);
  assert.equal(claim(s,'102',0,17),null);
  assert.equal(s.seats.size,99);
  assert.deepEqual([...s.seats.values()].slice(0,4).map(h=>h.trade),['chain','stakes','bread','chain']);
});

test('Empty previews wait and time never regresses. The final horn closes new seats',()=>{
  const s=village(0);
  assert.equal(advance(s,75000),null);
  assert.equal(s.t,0);
  claim(s,'first',75000);
  assert.equal(advance(s,75999),null);
  assert.deepEqual(advance(s,76000),{});
  assert.equal(advance(s,75600),null);
  assert.equal(s.now,76000);
  assert.equal(closed({...s,t:304999}),false);
  assert.equal(closed({...s,t:305000}),true);
});

test('Scout freezes pressure including recent departures. Only accepted work refreshes activity',()=>{
  const s=village(20);
  advance(s,5000);
  assert.equal(s.raid.hit,1);
  advance(s,74999);
  park(s,'17');
  advance(s,75000);
  assert.equal(s.raid.active.size,20);
  assert.ok(s.raid.active.has(17));
  claim(s,'return',75001,17);
  claim(s,'late',76000);
  assert.equal(activeSeats(s,90000).size,21);
  assert.equal(activeSeats(s,90001).size,1);
  advance(s,94999);
  assert.equal(s.phase,'scout');
  advance(s,95000);
  assert.equal(s.phase,'watch');
  assert.deepEqual(s.raid.fronts.map(f=>[f.id,f.good,f.need]),[['G2','chain',8],['M2','stakes',7]]);
});

test('All rotations and pressure bands give unique, feasible sites with the exact total',()=>{
  for(let seed=0;seed<9;seed++)for(let active=1;active<=99;active++)for(let hit=1;hit<=5;hit++){
    const row=fronts(seed,hit,active);
    assert.deepEqual(fronts(seed,hit,active),row);
    assert.equal(row.length,active<12?1:active<45?2:3);
    assert.equal(new Set(row.map(f=>f.id)).size,row.length);
    assert.equal(new Set(row.map(f=>f.good)).size,row.length);
    assert.ok(row.every(f=>f.need>0));
    assert.equal(row.reduce((n,f)=>n+f.need,0),active===1?[1,2,2,2,2][hit-1]:Math.ceil(active*[60,75,90,100,110][hit-1]/100));
    assert.ok(row.reduce((n,f)=>n+Math.ceil(f.need/2),0)<=active);
  }
  assert.deepEqual(fronts(4,1,1),[{id:'M1',good:'bread',need:1}]);
});
