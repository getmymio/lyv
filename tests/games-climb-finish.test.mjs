import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {climber} from '../src/games/legends.mjs';
import {actorBeat,cameraBeat,climber as draw} from '../public/games/climb-map.js';
import {design,names} from '../public/games/atlas.js';
import {broadcastScene} from '../public/games/stage.js';

function start(){
  const access=[];
  let now=1500;
  const room=createGameRoom({clock:()=>now,live:true,random:()=>.33,onAccess:v=>access.push(v)});
  room.control({action:'start',id:'climber'});
  const say=(id,text,at=now)=>room.receive({text,provider:'twitch',authorId:String(id),name:'Test '+id,at});
  const pass=(ms=800)=>{now+=ms;room.tick()};
  const profile=n=>room.profile(room.current().round,String(n));
  const facts=n=>Object.fromEntries(profile(n).personal.map(r=>[r.label,r.value]));
  return {room,say,pass,access,profile,facts,view:()=>room.snapshot(true)};
}

test('invalid first shoves never assign seats or open a player panel',()=>{
  const {say,access,view}=start();
  say(1,'!push');say(1,'!push 1');say(2,'!push 23');
  assert.equal(view().players,0);
  assert.equal(access.length,0);
  say(1,'!join');say(2,'!push 1');
  assert.equal(view().players,1);
  say(2,'!join');say(3,'!push nearest');
  assert.equal(view().players,3);
  assert.equal(access.length,3);
  assert.equal(view().scene.replay.events.find(e=>e.n===3).target,1);
});

test('rejoining restores progress and uses a fresh panel seat, with no stale commands or animation',()=>{
  const {say,pass,profile,view,facts}=start();
  say(1,'!vault left');pass(100);say(1,'!leave');
  assert.equal(profile(1),null);
  assert.equal(view().scene.replay,null);
  pass(100);say(1,'!join');
  assert.equal(profile(2).score,2);
  assert.equal(facts(2)['My actions'],1);
  assert.equal(facts(2).Best,'2');
  pass(600);say(1,'!hop',1550);
  assert.equal(view().turn,1);
  say(1,'!spikes');
  assert.equal(view().turn,2);
  assert.match(facts(2)['Last action'],/spikes/);
  assert.ok(!profile(2).choices.some(c=>c.cmd==='!dash'));
  assert.equal(profile(2).score,view().score);
});

test('a rejoin below the red line records exactly one fall, even after repeat joins',()=>{
  const {say,pass,view,facts}=start();
  say(1,'!join');say(2,'!join');say(2,'!leave');
  say(1,'!spikes');
  for(let i=0;i<8;i++){pass();say(1,'!hop')}
  pass(8400); // The first rise is 14 seconds after the first hop.
  say(2,'!join');
  assert.equal(view().scene.units.length,1);
  assert.equal(view().stats.at(-1),'Out 1');
  assert.match(facts(3)['Last action'],/red line/);
  say(2,'!leave');say(2,'!join');
  assert.equal(view().stats.at(-1),'Out 1');
});

test('overlapping events expire independently and do not remove another player’s action',()=>{
  const {say,pass,view}=start();
  say(1,'!hop');pass(725);say(2,'!hop');pass(75);
  assert.deepEqual(view().scene.replay.events.map(e=>e.n),[2]);
  assert.deepEqual(view().scene.replay.before.map(u=>u.n).sort(),[1,2]);
  pass(725);
  assert.equal(view().scene.replay,null);
});

test('a live counter and a successful shove credit the actual participants',()=>{
  const {say,pass,view,facts}=start();
  say(1,'!vault left');say(2,'!vault left');pass();
  say(1,'!brace');say(2,'!push 1');
  assert.equal(facts(1).Counters,'1');
  assert.equal(facts(2).Shoves,'0');
  assert.equal(view().scene.replay.events.find(e=>e.n===2).result,'countered');
  pass();say(2,'!rest');pass();say(2,'!push 1');
  assert.equal(facts(2).Shoves,'1');
  assert.equal(facts(1).Best,'2');
  assert.equal(facts(1).Ledge,'1');
});

test('both cameras show the winning jump and crown the first climber by seat',()=>{
  const {say,pass,view,facts,profile}=start();
  say(2,'!join');say(1,'!spikes');
  let moves=0;
  do{
    pass();say(1,view().scene.storm.side?'!hop left':'!hop right');moves++;
    assert.ok(moves<=190);
  }while(!view().end);
  const v=view();
  assert.deepEqual(v.scene.finish,{n:2,elapsedMs:(moves-1)*800});
  assert.equal(facts(2).Place,'1 / 2');
  assert.equal(facts(2).Best,'28');
  assert.ok(!Object.hasOwn(facts(2),'Push'));
  assert.ok(!Object.hasOwn(facts(2),'Protection'));
  assert.deepEqual(profile(2).choices,[]);
  for(const tall of [false,true]){
    const plan=design(draw,broadcastScene(v,tall)),map=plan.encounter;
    const motion=plan.units.find(u=>u.n===2).motion;
    assert.equal((names(plan).match(/data-champion=/g)||[]).length,1);
    const pose=t=>actorBeat(motion,map,cameraBeat(map,t),t);
    assert.ok(pose(.71).fly>.8);
    assert.equal(pose(1.8).y,motion.m.y);
    assert.equal(pose(1.8).visible,true);
  }
  assert.equal(climber.standings({members:{1:{out:true,level:18,fellAt:7},
    2:{out:false,level:28},3:{out:false,level:27},4:{out:false,level:27}}})[2].rank,2);
});
