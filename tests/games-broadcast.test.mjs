import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from '../src/games/room.mjs';
import {createGameRoom as classicRoom} from './classic-games.mjs';
import {broadcastScene} from '../public/games/stage.js';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';

function start(id,options={},create=createGameRoom){
  let time=1000;
  const room=create({clock:()=>time,random:()=>.42,...options});
  room.control({action:'start',id,pace:'manual'});
  const read=()=>room.snapshot(true);
  const act=action=>room.control({action,turn:read().turn,size:50});
  return {room,read,act,chat:(name,text)=>room.receive({at:time,name,text,provider:'local'}),
    advance:()=>{time+=1500;room.tick();}};
}

test('only rehearsal can fill seats, without sending whispers or replacing a local player',()=>{
  const live=start('aram',{live:true});
  assert.throws(()=>live.act('crowd'));
  assert.equal(live.read().players,0);
  const tickets=[];
  const {room,read,chat,act}=start('dungeon',{onAccess:x=>tickets.push(x)});
  chat('Ivy','!join');
  act('crowd');
  assert.equal(read().players,50);
  assert.equal(room.snapshot().simulated,49);
  assert.equal(tickets.length,1);
  assert.equal(room.profile(tickets[0].round,tickets[0].key).number,1);
  act('pause');
  assert.throws(()=>act('crowd'));
  act('resume');
  act('crowd');
  assert.equal(read().votes,49);
  chat('Ivy','!score');
  assert.equal(read().focus,1);
  assert.match(read().help,/#1 Ivy/);
  assert.doesNotMatch(JSON.stringify(read()),/rehearsal-crowd|authorId|simulated/);
});

test('default rehearsal crowd can use side actions and then submit independent orders',()=>{
  for(const id of Object.keys(games)){
    let now=1000;
    const room=createGameRoom({clock:()=>now,random:()=>.42,onAccess:()=>assert.fail('Crowd requested private access')});
    room.control({action:'start',id,pace:'manual'});
    room.control({action:'crowd',turn:0});
    const joined=room.snapshot();
    assert.equal(joined.players,20,id);
    room.control({action:'interact',turn:0});
    const ready=room.snapshot();
    assert.ok(ready.revision>joined.revision,id);
    assert.equal(ready.votes,0,id);
    now+=800;
    room.control({action:'crowd',turn:ready.turn});
    assert.equal(room.snapshot().votes,ready.realtime?0:20,id);
    if(!ready.realtime)room.control({action:'resolve',turn:0});
    const result=room.snapshot(true);
    assert.equal(result.turn,ready.realtime?ready.turn+20:1,id);
    assert.doesNotMatch(JSON.stringify(result),/rehearsal-crowd|authorId|simulated/,id);
  }
});

test('all 34 rooms fill and act, with stable seat numbers and both broadcast aspect ratios',()=>{
  for(const id of Object.keys(games)){
    const {act,read,advance}=start(id);
    act('crowd');
    assert.equal(read().players,50,id);
    act('crowd');
    if(read().seconds) {
      assert.equal(read().votes,50,id);
      act('resolve');
    }
    advance();
    const v=read();
    assert.ok(v.turn>0,id);
    for(const vertical of [false,true]) {
      const scene=broadcastScene(v,vertical);
      assert.deepEqual(scene.crew.map(p=>p.number),Array.from({length:50},(_,i)=>i+1),id);
      const plan=design(scenes[id],scene);
      assert.deepEqual([plan.w,plan.h],vertical?[900,1600]:[1200,675],id);
      assert.doesNotMatch(names(plan)+flat(plan,true),/undefined|NaN|Infinity/,id);
      const seats=new Set(plan.units.map(unit=>unit.n));
      assert.equal(seats.size,['aram','doom'].includes(id)?15:50,id);
    }
  }
});

test('large jump queues advance in flights, keeping every accepted move and the knockout line',()=>{
  const {act,advance,read,chat}=start('climber',{},classicRoom);
  act('crowd');act('crowd');
  assert.equal(read().queued,49);
  advance();
  assert.equal(read().turn,7);
  assert.equal(read().scene.flights.length,5);
  for(let i=0;i<16&&read().queued;i++) advance();
  assert.equal(read().turn,50);
  assert.equal(read().queued,0);
  assert.equal(read().scene.alive,50);
  advance();
  chat('Extra','!hop right');
  advance();
  const pad=read().scene.pads[2];
  chat('Extra','!'+pad.move+' '+pad.side);
  assert.ok(read().scene.closed);
  assert.ok(read().scene.alive<50);
  const {scene}=read();
  assert.ok(scene.players.filter(p=>!p.eliminated).every(p=>scene.pads[p.level].y+scene.scroll<440));
});

test('a large checkpoint party needs half of actual answers and does not expose pending rulings',()=>{
  for(const correct of [3,4]){
    const {act,chat,read}=start('checkpoint',{},classicRoom);
    const c=read().scene;
    const answer=c.kg!==c.actual?'!detain':c.valid<c.day||c.seal!==c.port?'!deny':'!approve';
    for(let i=0;i<8;i++)chat('Inspector '+i,i<correct?answer:answer==='!approve'?'!deny':'!approve');
    assert.equal(read().leading,null);
    assert.deepEqual(read().counts,[]);
    act('resolve');
    assert.equal(read().scene.good,correct>=4);
    assert.equal(read().crew.filter(p=>p.score>0).length,correct);
  }
});

test('a relay retains individual work, advances boards and saves one result',()=>{
  const {act,read,room,chat}=start('lift',{},classicRoom);
  for(let i=0;i<8;i++)chat('Keeper'+i,'!join');
  for(let i=0;i<4;i++)chat('Keeper'+i,'!light lift');
  assert.equal(read().phase,'open');
  assert.equal(read().scene.step,0);
  assert.equal(room.snapshot().plays,0);
  assert.ok(read().crew.find(p=>p.number===1).score>0);
  for(let i=4;i<8;i++)chat('Keeper'+i,'!light lift');
  assert.equal(read().phase,'ended');
  assert.equal(room.snapshot().plays,1);
  assert.throws(()=>act('crowd'));
});

test('matching a second adventure job earns a coordination point for paid work',()=>{
  for(const split of [false,true]){
    const {act,read,chat}=start('dungeon',{},classicRoom);
    for(let i=0;i<8;i++){
      chat('Ranger'+i,split&&i>=5?'!ward':'!pick');
      chat('Ranger'+i,'!left');
    }
    act('resolve');
    assert.equal(read().crew.find(p=>p.number===1).score,split?2:1);
  }
});
