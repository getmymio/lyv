import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {league} from '../src/games/league.mjs';

function fixture(game=league) {
  let now=10_000;
  const room=createGameRoom({clock:()=>now,live:true,registry:{rift:game}});
  room.control({action:'start',id:'rift'});
  const say=(n,text,extra={})=>room.receive({
    provider:'twitch',channelId:'channel',authorId:'identity-'+n,name:'Viewer'+n,at:now,text,...extra,
  });
  const advance=ms=>{ now+=ms;room.tick(); };
  const read=()=>room.snapshot(true).scene;
  const hero=n=>read().heroes.find(h=>h.n===n);
  const inactive=n=>room.snapshot().crew.find(p=>p.number===n).inactive;
  return {room,say,advance,read,hero,inactive};
}

test('a personal status request or another !join signals presence without spending an order',()=>{
  const seen=[];
  const {room,say,advance}=fixture({...league,activity:(s,p)=>seen.push([s.now,p.key])});
  say(1,'!join');
  say(1,'!push');
  advance(799);
  say(1,'!league');
  say(1,'!join');
  advance(1);
  say(1,'!league',{providerId:'one'});
  say(1,'!league',{providerId:'one'});
  say(1,'!join');
  advance(2000);
  say(1,'!join',{id:'two'});
  say(1,'!join',{id:'two'});
  say(2,'!league');
  assert.deepEqual(seen,[[800,'1'],[2800,'1']]);
  assert.equal(room.snapshot().players,1);
  assert.equal(room.snapshot().turn,1);
  say(1,'!cut');
  assert.equal(room.snapshot().turn,2);
});

test('waiting and polling a pass do not keep a player active, and pausing freezes inactivity',()=>{
  const {room,say,advance,read,hero,inactive}=fixture();
  say(1,'!join');say(2,'!join');
  const {round}=room.current();
  const teams=[hero(1).team,hero(2).team];
  for(let i=0;i<3;i++){
    advance(15_000);
    say(2,'!league');
    assert.ok(room.profile(round,'1'));
  }
  room.control({action:'pause'});
  advance(90_000);
  assert.deepEqual(read().active,[1,1]);
  say(1,'!join');
  room.control({action:'resume'});
  advance(14_800);
  assert.equal(inactive(1),false);
  assert.ok(room.profile(round,'1'));
  advance(200);
  assert.equal(inactive(1),true);
  assert.equal(inactive(2),false);
  assert.equal(read().active[teams[0]],0);
  assert.equal(read().active[teams[1]],1);
  say(1,'!league');
  assert.ok(room.snapshot().help);
  assert.equal(inactive(1),false);
  assert.deepEqual(read().active,[1,1]);
  assert.deepEqual([hero(1).team,hero(2).team],teams);
  assert.equal(room.snapshot().turn,0);
});

test('idle seats ignore access, invalid commands, old receipts and paused messages',()=>{
  const {room,say,advance,hero,inactive}=fixture();
  say(1,'!join',{providerId:'joined'});
  say(2,'!join');
  const team=hero(1).team;
  advance(60_000);
  assert.equal(inactive(1),true);
  say(1,'!game');say(1,'!score');say(1,'!password');say(1,'!link invalid');
  say(1,'!gank sideways');say(1,'!league wrong');
  say(1,'!league',{replayed:true});say(1,'!join',{providerId:'joined'});
  room.control({action:'pause'});
  say(1,'!league');say(1,'!join');
  advance(20_000);
  room.control({action:'resume'});
  say(1,'!join',{at:71_000});
  assert.equal(inactive(1),true);
  say(1,'!join');
  assert.equal(inactive(1),false);
  assert.equal(hero(1).team,team);
  assert.equal(room.snapshot().players,2);
  assert.equal(room.snapshot().turn,0);
});

test('new arrivals fill the side short of active players, returning orders keep the original side',()=>{
  const {room,say,advance,read,hero,inactive}=fixture();
  for(let n=1;n<=4;n++)say(n,'!join');
  const teams=[1,2,3,4].map(n=>hero(n).team);
  advance(40_000);
  for(const n of [1,2,3,4])if(teams[n-1]===0)say(n,'!league');
  advance(20_000);
  assert.deepEqual(read().active,[2,0]);
  say(5,'!join');
  assert.equal(hero(5).team,1);
  const idle=teams.indexOf(1)+1;
  say(idle,hero(idle).hp?'!push':'!class ranger');
  assert.equal(room.snapshot().turn,1);
  assert.deepEqual(read().active,[2,2]);
  assert.equal(inactive(idle),false);
  assert.deepEqual([1,2,3,4].map(n=>hero(n).team),teams);
  assert.equal(read().heroes.some(h=>h.bot),false);
});

test('a returning chatter keeps their team and cooldown when a new seat would be placed opposite',()=>{
  const {room,say,advance,hero}=fixture();
  say(1,'!push');say(2,'!join');
  const original=hero(1);
  const {round}=room.current();
  say(1,'!leave');
  assert.equal(room.profile(round,'1'),null);
  say(3,'!join');say(4,'!join');say(5,'!join');
  say(1,'!join',{name:'ChangedDisplay'});
  assert.equal(hero(6).team,original.team);
  assert.equal(hero(6).hp/hero(6).maxHp,original.hp/original.maxHp);
  assert.equal(room.snapshot().players,5);
  advance(799);
  say(1,'!cut');
  assert.equal(room.snapshot().turn,1);
  advance(1);
  say(1,'!cut');
  assert.equal(room.snapshot().turn,2);
  assert.equal(hero(6).team,original.team);
  assert.doesNotMatch(JSON.stringify(room.snapshot(true)),/identity-/);
});
