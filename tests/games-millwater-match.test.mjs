import {test} from 'node:test';
import assert from 'node:assert/strict';
import {millwater as game} from '../src/games/millwater.mjs';
import {town} from './helpers/millwater.mjs';

test('Solo gold remains attainable in all seeds with delayed commands',()=>{
  for(let seed=0;seed<3;seed++)for(const delay of [0,5000,10000]){
    const {view,order,at}=town(1,seed);
    for(const [t,cmd] of [[0,'!build '+['mill','works','depot'][seed]],[60,'!floor 2'],[120,'!works tram'],[180,'!floor 3'],[240,'!upgrade'],[270,'!works clock']]){
      at(t*1000+delay);order(1,cmd);
    }
    const result=at(400000);
    assert.equal(result.end,'won');
    assert.equal(view().checks.length,2);
    assert.equal(view().seats[0].gold,true);
    assert.equal(view().wards[0].clockLit,true);
    assert.equal(at(450000),null);
  }
});

test('Late business cannot grow or game frozen demand, and an empty charter closes early',()=>{
  const x=town();assert.equal(x.at(240000).end,'lost');
  const {view,at,order,join,attempt}=town();
  order(1,'!build mill');at(230001);join(2);order(2,'!build depot');
  at(240000);assert.equal(view().target,2);
  at(240001);assert.equal(view().lit,1);
  assert.ok(attempt(2,'!floor 2').error);
  at(310000);order(2,'!works tram');
  at(330001);order(1,'!floor 2');
  assert.equal(at(360000).end,'lost');
  assert.deepEqual(view().checks.map(c=>c.lit),[1,2]);
});
test('A housing win without track is a loss',()=>{
  const {order,at,view}=town();order(1,'!build depot');at(60000);order(1,'!floor 2');
  assert.equal(at(360000).end,'lost');assert.equal(view().lit,2);
});

test('All 99 crew sizes can fund both objectives using only chat intents',()=>{
  for(let size=1;size<=99;size++){
    const {order,at,view,attempt}=town(size,size%3);
    const plots=view().seats;
    for(const seat of plots)order(seat.n,'!build '+['mill','works','depot'][(+seat.address.slice(1)-1)%3]);
    at(65000);for(const {n} of plots)order(n,'!floor 2');
    at(155000);for(const {n} of plots)order(n,'!upgrade');
    at(215000);
    const route=view().required;
    for(let n=1;n<=route;n++)order(n,'!works tram');
    assert.ok(attempt(size,'!works tram').error);
    const result=at(360000);
    assert.equal(result.end,'won','city size '+size);
    assert.equal(result.winners.length,size);
    assert.equal(view().lit,size*2);
  }
});

test('A 99-house all-mill settlement cannot substitute excess bread for electricity or access',()=>{
  const {order,at,view}=town(99);
  for(let i=1;i<=99;i++)order(i,'!build mill');
  at(60000);for(let i=1;i<=99;i++)order(i,'!floor 2');
  assert.equal(at(360000).end,'lost');
  assert.equal(view().lit,99);
  assert.equal(view().target,198);
});

test('Housing ties ignore unrelated marks for early track work',()=>{
  const {order,at,view}=town(2);
  order(1,'!build mill');order(2,'!build works');
  at(60000);order(1,'!floor 2');order(2,'!floor 2');
  at(120000);order(2,'!works tram');
  at(360000);
  const awards=view().awards;
  assert.equal(awards.find(x=>x.title==='Most homes').n,1);
  assert.equal(awards.find(x=>x.title==='Track builder').n,2);
});

test('Seeded Charter crews can execute every offered project without breaking supply or spending limits',()=>{
  let state=312342;
  function random(){
    state=(Math.imul(state,1664525)+1013904223)>>>0;
    return state/4294967296;
  }
  const pick=list=>list[Math.floor(random()*list.length)];
  for(let run=0;run<12;run++){
    const size=[1,5,20,99][run%4];
    const {s,order,view,at,player,join}=town(size,run%3,'charter');
    for(let i=1;i<=size;i++)order(i,'!build '+pick(['mill','depot','works','kiln']));
    for(let t=1;t<=360;t++){
      at(t*1000);
      if(s.ending)break;
      if(random()<0.1&&s.seats.size<99)join(s.seats.size+1);
      for(const [n,w] of s.seats){
        if(random()<0.08){
          const options=game.playerChoices(s,player(n)).map(x=>x.cmd).filter(cmd=>cmd!=='!me');
          if(options.length)order(n,pick(options));
        }
        assert.ok(w.lit>=1&&w.lit<=w.floors&&w.floors<=3);
        assert.ok(w.wallet>=0&&w.wallet<=8);
      }
      const a=view();
      assert.equal(a.lit,s.grid.assignments.size+a.target/2);
      assert.ok(a.wards.every(w=>w.spans<=w.required&&w.bricks>=0&&w.bricks<=3));
      assert.ok(a.events.length<=32);
    }
    assert.ok(s.ending);
  }
});
