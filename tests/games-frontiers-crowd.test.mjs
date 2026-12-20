import test from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/frontiers.mjs';
import {games as arcade} from '../src/games/arcade.mjs';
import {positions,battleLabels} from '../public/games/frontiers.js';
import {chessBoard,chessLabels} from '../public/games/arcade.js';

const players=Array.from({length:50},(_,i)=>({
  key:'local-'+i,label:'Viewer '+(i+1),number:i+1
}));
const viewports=[{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}];
const random=()=>.42;
function match(id) {
  const game=games[id],state=game.create({random});
  players.forEach(player=>game.join(state,player));
  function order(choose) {
    const responses=players.map((player,i)=>({player,cmd:choose(i)}));
    return game.act(state,null,{responses});
  }
  return {state,game,order};
}

test('one supporter per submitted voter, with room around the stream HUD in both formats',()=>{
  const g=arcade.battler,s=g.create({random});
  for(const pick of [1,3,2,2]) g.act(s,'!pick '+pick,{legacy:{}});
  const {scene}=g.view(s,{animating:false,legacy:{}});
  assert.equal(scene.foe.name,'Thorn king');
  assert.equal(new Set(scene.units.map(u=>u.column+','+u.row)).size,5);
  for(const viewport of viewports){
    const snapshot={...scene,viewport,crew:players,focus:5};
    const {seats}=chessBoard(snapshot);
    assert.equal((chessLabels(snapshot).match(/data-player=/g)||[]).length,50);
    for(const [x,y,k] of seats.slice(0,50)){
      assert.ok(x-13*k>0&&x+13*k<viewport.w);
      assert.ok(y-30*k>(viewport.portrait?55:36));
      assert.ok(y+5*k<viewport.h-(viewport.portrait?75:40));
    }
  }
});

test('every ID is visible for fifty simultaneous orders on both battlefield layouts',()=>{
  for(const id of Object.keys(games)){
    const {state,game,order}=match(id);
    const choices=game.view(state).choices;
    const result=order(i=>choices[i%choices.length].cmd);
    assert.equal(result.awards.length,50);
    const crew=players.map(p=>({number:p.number,name:p.label,...game.member(state,p)}));
    for(const viewport of viewports){
      const snapshot={...game.view(state).scene,crew,focus:3,viewport};
      const {fighters}=positions(snapshot);
      const ids=Array.from(battleLabels(snapshot).matchAll(/data-player="(\d+)"/g),m=>m[1]);
      assert.equal(ids.length,50,id);
      assert.equal(new Set(ids).size,50,id);
      for(const f of fighters.filter(f=>f.m)){
        assert.ok(f.x>15&&f.x<viewport.w-15,id);
        assert.ok(f.y-34*f.scale-17*Math.min(viewport.portrait?1.34:1,f.scale*1.82)>(viewport.portrait?55:36),id);
        assert.ok(f.y<viewport.h-(viewport.portrait?75:40),id);
      }
    }
  }
});

test('Doom counters and evasion each need thirteen of fifty orders',()=>{
  for(const [action,count,hp] of [['shield',12,9],['shield',13,12],['dodge',12,9],['dodge',13,11]]){
    const {state,order}=match('doom');
    order(i=>i<count?'!'+action:'!bolt');
    assert.equal(state.hp[0],hp);
    assert.equal(state.army.length,50);
  }
});

test('a single medic does not erase a large bridge advantage',()=>{
  const {state,order}=match('aram');
  order(i=>i===1?'!heal':i%2?'!bolt':'!shield');
  assert.equal(state.gates[1][0],0);
  assert.equal(state.gates[0][0],6);
  assert.equal(state.army.length,50);
});
