import test from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/outposts.mjs';
import {scenes} from '../public/games/outposts.js';

const player={label:'Ora',key:'hidden-identity'};
function play(id,legacy={}){
  const game=games[id],s=game.create({legacy});
  const move=cmd=>{
    const view=game.view(s);
    assert.ok(view.choices.some(c=>c.cmd===cmd),cmd);
    const result=game.act(s,cmd,{player,legacy});
    assert.equal(result.error,undefined);
    return result;
  };
  return {game,s,move};
}

test('all three air diagrams can be solved alone using visible heat and exhaust',()=>{
  let legacy={};
  for(let replay=0;replay<6;replay++){
    const {game,s,move}=play('air',legacy);
    let result;
    for(let i=0;i<16&&!result?.end;i++){
      const first=game.view(s).choices[0];
      result=move(first.label==='Overheat'?'!bypass':first.cmd);
      assert.ok(s.heat.every(h=>h<=3));
    }
    assert.equal(result.end,'won');
    assert.equal(s.trips,0);
    assert.equal(result.legacy.diagrams,replay+1);
    legacy=result.legacy;
  }
});
test('heat trips rewind the failed vent and end play on the third trip',()=>{
  const {s,move}=play('air');
  for(const room of ['bunks','bunks','greenhouse','greenhouse','bunks','bunks'])move('!vent '+room);
  const before=[...s.air];
  let r;
  for(let i=0;i<3;i++){
    r=move('!vent bunks');
    assert.deepEqual(s.air,before);
  }
  assert.equal(r.end,'lost');
});
test('one keeper fills both cisterns and unlocks a spring by feeding twice',()=>{
  const {s,move}=play('chaser');
  let r;
  for(const cmd of ['walk','walk','feed','walk','walk','feed','walk','rest','walk','walk','walk'])r=move('!'+cmd);
  assert.equal(s.water,2);
  assert.equal(r.end,'won');
  assert.equal(play('chaser',r.legacy).s.spring,true);
});
test('nets pin the next cloud once, and unprotected rests let it drift',()=>{
  const {s,game,move}=play('chaser');
  game.personal(s,'!net',{player});game.personal(s,'!net',{player});
  move('!rest');assert.equal(s.cloud,2);
  move('!walk');move('!rest');assert.equal(s.cloud,3);
  let r;
  while(!r?.end)r=move(s.stamina===5?'!walk':'!rest');
  assert.equal(r.end,'lost');
});

for(const [id,game] of Object.entries(games)){
  test(id+' gives 50 named operators independent jobs without moving the expedition clock',()=>{
    const s=game.create({legacy:{}});
    assert.doesNotMatch(scenes[id](game.view(s).scene),/NaN|undefined|Infinity/);
    const crew=Array.from({length:50},(_,i)=>({key:'hidden-'+i,label:'<Ora>'+i}));
    crew.forEach(p=>game.join(s,p));
    const charge=()=>crew.map((p,i)=>game.personal(s,game.interactions[i%2],{player:p}));
    assert.ok(charge().every(r=>r.points===0));
    assert.ok(charge().every(r=>r.points===2));
    assert.ok(charge().every(r=>r.error));
    assert.deepEqual(s.pool,[12,12]);
    if(id==='air')assert.deepEqual([s.cycle,s.coolant,s.boost],[0,3,1]);
    else assert.deepEqual([s.step,s.rations,s.nets],[0,3,1]);
    assert.ok(game.stats(s,crew[0]).personal);
    const scene=game.view(s).scene;
    assert.doesNotMatch(JSON.stringify(scene),/hidden-/);
    for(const viewport of [{portrait:false,w:1200,h:675},{portrait:true,w:900,h:1600}]){
      const svg=scenes[id]({...scene,viewport,focus:1,crew:crew.map((p,i)=>({number:i+1,name:p.label}))});
      assert.doesNotMatch(svg,/NaN|Infinity|undefined|<Ora>|hidden-/);
      assert.equal(new Set([...svg.matchAll(/data-player="(\d+)"/g)].map(m=>m[1])).size,50);
      assert.match(svg,/data-depth="1"/);
    }
    game.leave(s,crew[0].key);
    assert.equal(game.view(s).scene.seats.length,49);
  });
}
