import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {games} from '../src/games/conflicts.mjs';
import {combatBeats,contact,vitals} from '../public/games/rift-feedback.js';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';
import {broadcastScene} from '../public/games/stage.js';

test('Rift contact follows the cast and precedes a knockout or heal',()=>{
  const hit={hp:2,afterHp:0,ko:true},heal={hp:1,afterHp:3,ko:false};
  assert.equal(combatBeats(1.17,hit).windup,1);
  assert.equal(combatBeats(1.49,hit).release,1);
  assert.equal(combatBeats(contact-.01,hit).contact,false);
  assert.equal(combatBeats(contact,hit).contact,true);
  assert.equal(combatBeats(contact,hit).fall,0);
  assert.equal(combatBeats(1.945,hit).flinch,1);
  assert.equal(combatBeats(1.945,heal).flinch,0);
  assert.equal(combatBeats(2.27,hit).fall,1);
  assert.equal(combatBeats(Infinity,heal).fall,0);
  for(const order of [hit,heal]){
    const markup=vitals(20,50,42,{order,hp:order.hp,maxHp:3});
    assert.match(markup,/data-before-hit="" visibility="hidden"/);
    assert.match(markup,/data-after-hit=""/);
    assert.ok(markup.includes(order.ko?'>KO<':'>+2<'));
  }
});

function setUp(count){
  // Historical full-wave animation.
  const room=createGameRoom({registry:{rift:{...games.rift,realtime:false}},clock:()=>1000,random:()=>.35});
  room.control({action:'start',id:'rift',pace:'manual',anonymous:true});
  const say=(n,text)=>room.receive({provider:'local',name:'Player'+n,authorId:'user-'+n,at:1000,text});
  for(let i=1;i<=count;i++)say(i,'!join');
  const view=()=>room.snapshot(true);
  return {say,view,resolve(){
    room.control({action:'resolve'});
    return {...view(),animating:true};
  }};
}

test('both cameras give all six classes their own team frame and pack a full gank without losing idle seats',()=>{
  const {say,view,resolve}=setUp(20);
  for(let n=1;n<=20;n++){
    const role=['lancer','ranger','artificer','warden','medic','shade'][Math.floor((n-1)/2)%6];
    say(n,'!class '+role);
    if(n!==4)say(n,'!gank mid');
  }
  const before=view(),during=resolve();
  assert.equal(before.votes,19);
  assert.ok(during.scene.combat.orders.every(o=>o.action==='gank'&&o.lane===1));
  for(const portrait of [false,true]){
    const render=v=>design(scenes.rift,broadcastScene(v,portrait));
    const start=render(before),live=render(during);
    assert.equal(new Set(start.units.map(u=>u.kit)).size,12);
    assert.equal(start.units.length,15);
    assert.match(flat(start),/rift-specialists\.webp/);
    assert.ok(start.units.every(u=>u.motion.hp===u.motion.maxHp&&!u.motion.arrival));
    const spots=live.units.map(u=>u.motion.arrival);
    assert.equal(spots.length,15);
    for(const [i,spot] of spots.entries()){
      assert.ok(spot.u>0&&spot.u<live.w&&spot.v>0&&spot.v<live.h);
      for(const other of spots.slice(i+1))
        assert.ok(Math.hypot(spot.u-other.u,spot.v-other.v)>spot.height*.8);
    }
    const text=names(live);
    assert.equal(text.match(/data-support=/g).length,5);
    assert.ok(text.includes('data-reaction'));
    assert.doesNotMatch(text+flat(live),/NaN|undefined|Infinity/);
  }
});

test('solo opponent has a health strip and follows the same seat through the replay',()=>{
  const {say,view,resolve}=setUp(1);
  say(1,'!push');
  assert.equal(view().votes,1);
  for(const v of [view(),resolve()]){
    const scene=design(scenes.rift,broadcastScene(v));
    const opponent=scene.marks.find(m=>m.meta?.seat===0);
    assert.ok(opponent.meta.hp>=1&&opponent.meta.hp<=opponent.meta.maxHp);
    assert.match(names(scene),/data-support="0".*>CPU</);
  }
});
