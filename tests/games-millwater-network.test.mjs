import {test} from 'node:test';
import assert from 'node:assert/strict';
import {town} from './helpers/millwater.mjs';

test('A mill changes the shortage, then a kiln restores the three remaining lofts',()=>{
  const {order,at,view}=town(20);
  const types={B:'mill',P:'works',A:'depot',K:'kiln'};
  [...'BPABPABKAKBPABPABPAK'].forEach((c,i)=>order(i+1,'!build '+types[c]));
  at(60000);
  for(let i=1;i<=20;i++)if(![3,6,10].includes(i))order(i,'!floor 2');
  at(62000);for(const n of [3,6,10])order(n,'!floor 2');
  at(120000);order(4,'!fit dynamo');order(8,'!fit oven');
  at(130000);
  for(const n of [1,2,11,12])order(n,'!works tram');
  at(270000);
  function check(lit,missing){
    const a=view();assert.equal(a.lit,lit);assert.equal(a.target,40);
    assert.deepEqual(a.seats.filter(b=>b.missing).map(b=>[b.n,b.missing]),missing?[3,6,10].map(n=>[n,missing]):[]);
  }
  check(37,'power');
  assert.equal(view().commands[0],'!mode power');
  assert.ok(!view().commands.includes('!build works'));
  order(4,'!mode power');at(271000);check(37,'bread');
  assert.equal(view().commands[0],'!mode bread');
  order(8,'!mode bread');at(277000);check(40,null);
  assert.equal(view().spans,8);
  at(280000);
  order(1,'!upgrade');order(12,'!upgrade');
  assert.equal(at(360000).end,'won');
  assert.deepEqual(view().checks.map(c=>c.lit),[40,40]);
});

test('The last span can only be reserved once',()=>{
  const {order,at,view,attempt}=town(2);
  order(1,'!build mill');order(2,'!build depot');
  at(120000);order(1,'!works tram');
  assert.ok(attempt(2,'!works tram').error);
  at(135000);assert.equal(view().spans,1);
});

test('Civic annex retirement protects existing homes for 45s, never new lofts',()=>{
  const {order,at,view,join}=town();
  order(1,'!build mill');order(1,'!floor 2');at(84000);
  assert.deepEqual(view().wards[0].annexes,['power','access']);
  join(2);order(2,'!build mill');order(2,'!floor 2');
  at(138999);assert.deepEqual(view().wards[0].annexes,['power']);
  assert.equal(view().lit,3);
  at(139000);assert.equal(view().lit,2);
  order(2,'!build depot');at(195000);assert.equal(view().lit,4);
});

test('A ferry can fill two shortages without raising the frozen census',()=>{
  const {order,at,view,join,attempt}=town(10);
  for(const n of [1,2,3]){
    order(n,n===3?'!build depot':'!build mill');
    order(n,'!floor 2');
  }
  at(120000);order(1,'!works tram');at(240000);
  assert.equal(view().lit,3);
  join(11);order(11,'!build works');at(250000);
  assert.ok(attempt(11,'!floor 2').error);
  assert.equal(view().lit,5);
  assert.equal(view().target,6);
  assert.equal(view().seats.filter(w=>w.sources?.power===11).length,2);
  assert.equal(view().required,1);
});

test('Both wards need track to exchange local surpluses',()=>{
  const {order,at,view}=town(13);
  for(const n of [1,2,3,11,12,13]){
    order(n,n===3?'!build depot':n<10?'!build mill':'!build works');
    order(n,'!floor 2');
  }
  at(120000);order(1,'!works tram');at(135000);
  assert.equal(view().lit,6);
  order(11,'!works tram');at(150000);
  assert.equal(view().lit,10);
  assert.equal(view().wards[0].power,-1);
  assert.equal(view().wards[1].bread,-1);
});
