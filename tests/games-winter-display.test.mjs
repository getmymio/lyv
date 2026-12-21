import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {scenes} from '../public/games/production.js';
import {design,names,flat} from '../public/games/atlas.js';
import {broadcastScene} from '../public/games/stage.js';
function start(bot=true){
  let now=5300;
  const sent=[],room=createGameRoom({clock:()=>now,live:true,post:line=>sent.push(line)});
  room.control({action:'start',id:'village',bot});
  const say=(n,text)=>room.receive({provider:'twitch',authorId:'agent'+n,name:'Walker'+n,at:now,text});
  const wait=async ms=>{now+=ms;room.tick();await new Promise(r=>setImmediate(r))};
  return {room,say,wait,sent};
}
test('a crowded worksite has distinct visible workers and safe names in both layouts',async()=>{
  const {room,say,wait}=start(false);
  for(let n=1;n<=80;n++)say(n,'!fell');
  await wait(800);
  for(const tall of [false,true]){
    const v=room.snapshot(true);
    const map=design(scenes.village,broadcastScene(v,tall));
    assert.equal(map.encounter.id,'village');
    assert.equal(map.units.length,80);
    assert.equal(new Set(map.units.map(u=>[u.x,u.y].join())).size,80);
    assert.ok(map.units.every(u=>u.motion.place==='forest'&&u.x>0&&u.x<map.w&&u.y<map.h));
    assert.equal(names(map).match(/data-player=/g)?.length,80);
    assert.match(flat(map,true),/winter-pass/);
    map.units[0].p.label='<svg onload="abc">';
    assert.doesNotMatch(names(map),/onload="abc"/);
  }
});
test('the stream shows available construction and marks jobs blocked by missing supplies',async()=>{
  const {room,say,wait}=start(false);
  say(1,'!fell');say(2,'!cook');
  await wait(12000);
  const v=room.snapshot(true);
  assert.equal(v.scene.assets.find(p=>p.action==='cook').held,true);
  assert.match(names(design(scenes.village,broadcastScene(v,false))),/!build walls/);
  say(1,'!hunt');
  await wait(6000);
  assert.equal(room.snapshot(true).scene.assets.find(p=>p.action==='cook').held,false);
});
test('the furnace and pier remain clear during a mass rescue',async()=>{
  const {room,say,wait}=start(false);
  for(let i=1;i<=50;i++)say(i,i%2?'!mine':'!hunt');
  await wait(32000);
  for(let i=1;i<=20;i++)say(i,'!rescue');
  for(const tall of [false,true]){
    const {units,w,h}=design(scenes.village,broadcastScene(room.snapshot(true),tall));
    assert.equal(units.length,50);
    for(const {x,y} of units){
      const u=x/w,t=y/h;
      assert.ok(tall?!(u>.46&&u<.57&&t>.31&&t<.52):!(Math.abs(.5-u)<.05&&t>.30&&t<.56));
      if(!tall)assert.ok(t<.64||u>.35);
    }
  }
});
test('opt-in village chat guides a whole group once and warns when a rescue opens',async()=>{
  for(const on of [true,false]){
    const {say,wait,sent,room}=start(on);
    for(let n=1;n<=20;n++)say(n,'!hunt');
    await wait(1000);
    assert.equal(sent.length,on?1:0);
    if(on)assert.match(sent[0],/!stoke/);
    await wait(31000);
    if(on)assert.match(sent.at(-1),/!rescue/);
    assert.equal(sent.length,on?2:0);
    assert.doesNotMatch(sent.join(' '),/agent|Walker|password|link/);
    room.control({action:'pause'});await wait(90000);
    assert.equal(sent.length,on?2:0);
  }
});
