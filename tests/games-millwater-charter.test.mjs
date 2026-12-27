import {test} from 'node:test';
import assert from 'node:assert/strict';
import {millwater as game} from '../src/games/millwater.mjs';
import {town} from './helpers/millwater.mjs';

test('Borrowing is voluntary, Charter only, and settling is irreversible',()=>{
  for(const stakes of ['crew','charter']){
    const {attempt,order,view,at}=town(1,0,stakes);
    order(1,'!build mill');order(1,'!floor 2');at(90000);
    if(stakes==='crew'){assert.ok(attempt(1,'!bond').error);continue;}
    order(1,'!bond');at(105000);
    assert.equal(view().seats[0].floors,3);
    order(1,'!settle');assert.equal(view().seats[0].floors,2);
    assert.equal(view().seats[0].lit,2);
    assert.ok(attempt(1,'!bond').error);
    assert.ok(attempt(1,'!settle').error);
  }
});

test('Repayment checks precede grants, including when an indebted owner parks',()=>{
  for(const route of ['repay','recover','single','default','park']){
    const {s,order,view,at}=town(1,0,'charter');
    order(1,'!build mill');order(1,'!floor 2');at(90000);order(1,'!bond');
    at(120000);order(1,'!fit dynamo');
    at(180000);order(1,'!upgrade');
    at(240000);
    const first=view().seats[0];
    assert.equal(first.paymentLate,true);
    assert.ok(!('due' in first));
    assert.match(game.stats(s,{key:'1'}).personal.Bond,/Missed 1/);
    if(!['repay','single'].includes(route))order(1,'!works tram');
    at(270000);
    if(route==='single'){
      order(1,'!build depot');at(300000);order(1,'!build works');
    }
    if(route==='default'||route==='park')order(1,'!works clock');
    if(route==='park')game.leave(s,'1');
    at(315000);
    const w=view().seats[0];
    assert.equal(w.eliminated,['park','default'].includes(route),route);
    assert.equal(w.floors,['recover','repay'].includes(route)?3:2,route);
    assert.equal(w.bond,false);
    if(route==='park'){
      game.join(s,{key:'returning'},{now:s.now,returning:{n:1}});
      assert.equal(game.canMove(s,{key:'returning'}),false);
      assert.equal(view().seats[0].business,'mill');
    }
  }
});
