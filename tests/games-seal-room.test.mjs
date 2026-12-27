import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';

function open(options={}){
  let now=160000;
  const posts=[];
  const room=createGameRoom({clock:()=>now,random:()=>.4,lineup:publishedGames,live:true,post:t=>posts.push(t)});
  room.control({action:'start',id:'seal',anonymous:true,bot:true,...options});
  const say=(n,text)=>room.receive({name:'real_'+n,provider:'twitch',text,at:now,authorId:'private-'+n});
  const read=()=>room.snapshot(true);
  const wait=t=>{now+=t*1000;room.tick()};
  const profile=n=>room.profile(room.current().round,String(n));
  return {room,say,read,wait,profile,posts};
}
test('the published lineup accepts the campaign, enforces cooldown and freezes real-time sieges on pause',()=>{
  assert.ok(publishedGames.includes('seal'));
  assert.throws(()=>open({campaign:'bogus'}),{status:422});
  const {room,say,read,wait}=open({campaign:'demacia'});
  say(1,'!guard');wait(.799);say(1,'!escort');
  const v=read().scene.seal;
  assert.equal(v.campaign,'demacia');
  assert.equal(v.units[0].job,'guard');
  room.control({action:'pause'});wait(200);
  assert.deepEqual(read().scene.seal,v);
  room.control({action:'resume'});wait(.001);
  say(1,'!escort');
  assert.equal(read().scene.seal.units[0].job,'escort');
  wait(24.2);
  assert.equal(read().crew[0].score,1);
});
test('an 18-captain rehearsal repays the rival who rescued #17, closes the final siege and crowns the winner',async()=>{
  const {say,read,wait,profile,posts}=open();
  const all=fn=>{for(let n=1;n<=18;n++)fn(n)};
  const v=()=>read().scene.seal;
  const suggested=n=>profile(n).personal.find(x=>x.label==='Next step').value;
  all(n=>say(n,'!join'));
  wait(4);all(n=>say(n,n===17?'!flank':'!escort'));
  wait(22);all(n=>{if(n!==17)say(n,'!guard')});
  wait(24);
  assert.deepEqual(v().units.filter(m=>m.status==='captive').map(m=>m.n),[17]);
  wait(2);say(18,'!ransom 17');wait(5);
  assert.equal(v().units[16].debt,18);
  assert.ok(profile(17).personal.some(x=>x.label==='Debt'&&x.value.includes('#18')));
  wait(4);all(n=>say(n,suggested(n)));
  wait(14);
  assert.deepEqual(v().points,[8,10]);
  assert.equal(v().units[16].debt,0);
  assert.match(v().event,/#17 repaid #18/);
  for(let pulse=4;pulse<=14;pulse++){
    wait(6);all(n=>say(n,suggested(n)));wait(19);
    if(pulse===12){
      assert.equal(v().closed,true);
      say(19,'!join');
      assert.equal(read().players,18);
    }
  }
  assert.equal(read().phase,'ended');
  assert.equal(v().champion,1);
  assert.deepEqual(v().seals,[4,3]);
  assert.equal(profile(1).note,'Victory');
  assert.equal(profile(2).note,'Defeat');
  assert.doesNotMatch(JSON.stringify(read()),/real_\d|private-|practiceSeats/);
  await Promise.resolve();
  assert.ok(posts.length>0&&posts.length<=15);
  assert.doesNotMatch(JSON.stringify(posts),/real_\d|private-/);
});
test('a player who leaves and returns cannot refill a pardon or switch court',()=>{
  const {say,read,wait}=open({campaign:'ironforge'});
  say(1,'!join');say(2,'!join');say(3,'!join');
  say(1,'!lift');wait(2);
  say(1,'!leave');say(4,'!join');say(1,'!join');
  const m=read().scene.seal.units.find(x=>x.n===5);
  assert.equal(m.team,0);
  assert.equal(m.pardon,false);
});

test('!court and !me answer through the room without entering a new captain or changing their order',()=>{
  const {say,wait,read,profile}=open();
  say(1,'!escort');
  say(2,'!court');
  assert.equal(read().players,1);
  assert.match(read().help,/Mainz/);
  wait(1);
  say(1,'!me');
  assert.ok(read().scene.seal.units[0].marked);
  assert.equal(read().scene.seal.units[0].job,'escort');
  assert.match(read().help,/#1 · Stag/);
  assert.ok(profile(1).choices.some(c=>c.cmd==='!court'));
  assert.ok(profile(1).choices.some(c=>c.cmd==='!me'));
});
