import assert from 'node:assert/strict';
import test from 'node:test';
import {games} from '../src/games/settlements.mjs';
function plan(id,p,s,i){
  switch(id){
    case 'farm':return [p.crop<0?0:p.growth>=p.crop+2?3:1,i%2];
    case 'tavern':return [p[p.want?'pie':'tea']>=2?2:p.want,1];
    case 'aquarium':return [p.growth===2?(s.world.waste<=45?3:1):p.food?2:0,1];
    case 'trade':return [p.units?(p.cargo===0&&p.port===1||p.cargo===1&&p.port===2?2:1):p.port===2?1:0,Number(p.port===1)];
    case 'water':return [s.turn===0?1:p.homes<3?2:0,0];
    case 'village':return [p.food===0?1:p.rank<3&&p.wood>=3?3:p.wood<4?0:1,0];
    case 'metro':return [[3,1,0,3,1,0,3,1,0,3,2,2,3,2,2][s.turn],i%2];
    case 'temple':return [[0,1,2,3][s.turn%4],i%2];
    case 'air':return [p.bunks<2?3:p.heat>=3?1:0,0];
    case 'chaser':return [s.world.mile<12?(s.world.energy<3?p.hay?2:1:0):3,0];
  }
}
import {scenes} from '../public/games/settlements.js';
import {design,flat} from '../public/games/atlas.js';
const players=Array.from({length:75},(_,i)=>({label:'<Guest>'+i,key:'hidden-account-'+i}));
const crew=players.map((p,i)=>({number:i+1,label:p.label}));

for(const [id,g] of Object.entries(games)){
  test(id+' · full solo and multiplayer seasons across every opening forecast',()=>{
    for(const n of [1,2,20,50,75])for(let r=0;r<12;r++){
      const inv=players.slice(0,n),s=g.create({legacy:{},random:()=>r/12});
      inv.forEach(p=>g.join(s,p));
      let result;
      assert.equal(g.individual,true);
      assert.ok(s.rounds>=10&&s.rounds<=20);
      for(let turn=0;turn<s.rounds;turn++){
        const v=g.view(s);
        assert.ok(v.seconds>=20&&v.seconds<=35);
        const responses=inv.map((player,i)=>{
          const p=s.people.get(player.key);
          const [order,mode]=plan(id,p,s,i);
          assert.equal(g.personal(s,g.interactions[mode],{player}).points,0);
          return {player,cmd:v.choices[order].cmd};
        });
        if(turn%2===0)responses.reverse();
        result=g.act(s,responses[0].cmd,{player:responses[0].player,responses});
        assert.equal(result.awards.length,n);
        assert.ok(result.awards.every(a=>Number.isInteger(a.points)&&a.points>=0));
        assert.equal(s.turn,turn+1);
        if(turn<s.rounds-1)assert.equal(result.end,undefined);
      }
      assert.equal(result.end,'won',id+' '+n+' '+r+' '+result.note);
      assert.equal(result.legacy.expeditions,1);
      assert.equal(g.view(s).choices.length,0);
      assert.equal(g.validPersonal(s,g.interactions[0]),false);
    }
  });
  test(id+' · private assets, both viewport plans and no seat identifiers in public state',()=>{
    const s=g.create();
    const selected=players.slice(0,50);
    for(const p of selected){g.join(s,p);g.join(s,p);}
    assert.equal(s.people.size,50);
    assert.equal(g.validPersonal(s,'!not_an_order'),false);
    const pre=JSON.stringify(g.view(s));
    assert.ok(g.act(s,'!illegal',{player:players[0]}).error);
    assert.equal(JSON.stringify(g.view(s)),pre);
    const v=g.view(s);
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const world=design(scenes[id],{...v.scene,crew:crew.slice(0,50),viewport,focus:10});
      assert.equal(new Set(world.units.map(p=>p.n)).size,50);
      assert.equal(world.units.length,50);
      for(const op of [...world.units,...world.marks]){
        for(const arg of Object.values(op))if(typeof arg==='number')assert.ok(Number.isFinite(arg));
      }
      assert.doesNotMatch(flat(world),/NaN|undefined|Infinity|<Guest>/);
    }
    const stats=g.stats(s,selected[0]);
    assert.doesNotMatch(JSON.stringify([v,stats]),/hidden-account-|<Guest>/);
    g.leave(s,selected[1].key);
    assert.equal(g.view(s).scene.assets.length,49);
  });
}

test('ship markets settle at one quoted price regardless of message order',()=>{
  const g=games.trade,s=g.create({random:()=>.25});
  for(const p of players.slice(0,2))g.join(s,p);
  for(const p of s.people.values())Object.assign(p,{units:2,cargo:0,basis:4,port:1});
  const responses=players.slice(0,2).map(player=>({cmd:'!sell',player}));
  const r=g.act(s,'!sell',{responses:responses.reverse()});
  assert.equal(r.awards[0].points,r.awards[1].points);
  assert.equal(s.world.glut[2],2);
});
test('idle viewers and duplicate orders do not inflate community targets',()=>{
  const g=games.farm,s=g.create();
  players.forEach(p=>g.join(s,p));
  const responses=[{player:players[0],cmd:'!sow'},{player:players[0],cmd:'!mulch'}];
  g.act(s,'!sow',{responses});
  assert.equal(s.demand,1);
  assert.equal(s.people.get(players[0].key).quality,1);
  assert.equal(g.view(s).scene.target,9);
});
