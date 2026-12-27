import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {aisle} from '../src/games/aisle.mjs';
function rehearsal(opts={},config={}){
  let t=1000;
  const room=createGameRoom({clock:()=>t,registry:{aisle},random:()=>.42,...config});
  room.control({action:'start',id:'aisle',...opts});
  const read=()=>room.snapshot();
  const say=(n,text,id)=>room.receive({name:'PrivateName'+n,authorId:'user'+n,provider:'twitch',at:t,text,id});
  return {room,read,say,wait:ms=>{t+=ms;return read();}};
}
test('Aisle refuses invalid jobs or requests for credentials before admission, honours the room cooldown and pause',()=>{
  const {room,say,read,wait}=rehearsal({anonymous:true});
  say(1,'!drop');say(2,'!password');say(3,'!deal 1');
  assert.equal(wait(10000).players,0);
  say(1,'!stock 4','a');
  say(2,'!till 2 express');
  wait(799);say(1,'!lift B');
  assert.equal(read().turn,2);
  wait(1);say(1,'!lift B');
  assert.equal(read().turn,3);
  room.control({action:'pause'});say(3,'!join');
  assert.equal(wait(90000).scene.aisle.elapsedMs,800);
  assert.equal(read().players,2);
  room.control({action:'resume'});wait(1000);say(1,'!stock 4','a');
  assert.equal(read().turn,3);
  assert.doesNotMatch(JSON.stringify(read()),/PrivateName|authorId|user1|ticketBase/);
  assert.equal(room.profile(read().round,'1').number,1);
});
test('99 reserved aprons survive reconnect and old panels expire',()=>{
  const {room,say,read}=rehearsal();
  for(let n=1;n<=99;n++)say(n,'!join');
  say(1,'!leave');say(100,'!join');
  assert.equal(read().players,98);
  say(1,'!join');
  assert.equal(read().players,99);
  assert.equal(room.profile(read().round,'1'),null);
  assert.equal(room.profile(read().round,'100').number,1);
});
test('repeat requests to locate the same apron each refresh the broadcast marker',()=>{
  const {say,read,wait}=rehearsal();
  say(1,'!join');
  wait(1000);say(1,'!me');
  assert.equal(read().scene.locate,1);
  wait(5100);say(1,'!me');
  assert.equal(read().scene.locate,2);
});
test('chat help and a risky commitment can be seen on stream without a bot or player pass',()=>{
  const {say,wait,read}=rehearsal({stakes:'high',bot:false});
  say(1,'!help');
  assert.equal(read().scene.aisle.showHelp,true);
  assert.equal(wait(6100).scene.aisle.showHelp,false);
  say(1,'!join');
  const id=wait(90000).scene.aisle.rush;
  assert.ok(id);
  say(1,'!rush '+id);
  assert.equal(read().scene.aisle.coverage.n,1);
  assert.equal(read().scene.aisle.coverage.id,id);
  assert.equal(wait(25000).scene.aisle.coverage,null);
});
test('solo shift with a 5s outbound and 5s inbound delay can finish',()=>{
  const {say,read,wait}=rehearsal();
  say(1,'!join');wait(15000);say(1,'!till 2 express');
  for(let i=0;i<11;i++){wait(30000);say(1,'!cover');}
  const final=wait(15000);
  assert.equal(final.phase,'ended');
  assert.equal(final.end,'won');
  assert.ok(final.scene.aisle.receipt.sold>=23);
  assert.deepEqual(wait(10000).scene.aisle,read().scene.aisle);
});
