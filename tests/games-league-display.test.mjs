import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {catalogue,broadcastScene} from '../public/games/stage.js';
import {mapOrder} from '../public/games/league-map.js';
import {scenes} from '../public/games/production.js';
import {design,names,flat} from '../public/games/atlas.js';

test('tapping a camp hunts that camp, while empty forest does not issue a gank',()=>{
  assert.equal(mapOrder(.51,.28,true),'!hunt top');
  assert.equal(mapOrder(.35,.52,false),'!hunt mid');
  assert.equal(mapOrder(.758,.523,false),'!hunt bot');
  assert.equal(mapOrder(.1,.45,false),'!gank top');
  assert.equal(mapOrder(.3,.34,false),null);
});
function play(bot){
  let now=64000;
  const sent=[];
  const room=createGameRoom({live:true,clock:()=>now,post:line=>sent.push(line)});
  room.control({action:'start',id:'rift',bot});
  const say=(i,text)=>room.receive({provider:'twitch',authorId:'uid-'+i,name:'Wisp'+i,at:now,text});
  const step=async t=>{now+=t;room.tick();await new Promise(r=>setImmediate(r))};
  return {say,step,sent,read:()=>room.snapshot(true)};
}
test('League shows all champions, six turrets and three independent lanes in both views',async()=>{
  assert.equal(catalogue.rift[0],'The League of Chatters');
  const {say,step,read}=play(false);
  for(let i=1;i<=50;i++)say(i,'!push');
  await step(4300);
  const v=read();
  assert.ok(v.realtime&&v.scene.league);
  assert.equal(v.turn,50);
  for(const tall of [false,true]){
    const plan=design(scenes.rift,broadcastScene(v,tall));
    assert.equal(plan.encounter.towers.length,6);
    assert.equal(plan.encounter.camps.length,3);
    assert.equal(plan.units.length,50);
    assert.equal(names(plan).match(/data-nameplate=/g).length,50);
    assert.match(flat(plan),/league-grove/);
    assert.doesNotMatch(flat(plan),/NaN|undefined|Infinity|uid-/);
    const coords=plan.units.map(p=>p.x+','+p.y);
    assert.equal(new Set(coords).size,50);
  }
});
test('League Twitch bulletins use the shared reply budget and avoid private information',async()=>{
  for(const enabled of [true,false]){
    const {say,step,sent}=play(enabled);
    for(let i=1;i<=20;i++)say(i,'!push');
    await step(1000);
    say(1,'!league');
    await step(6500);
    assert.equal(sent.length,+enabled);
    if(enabled)assert.match(sent[0],/!push/);
    await step(21500);
    say(4,'!league');
    await step(300);
    assert.equal(sent.length,enabled?2:0);
    assert.doesNotMatch(sent.join(' '),/Wisp|uid-|password|!link/);
  }
});
