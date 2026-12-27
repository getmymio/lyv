import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';

function start(anonymous=true) {
  let now=100000, serial=0;
  const entries=[],posts=[];
  const room=createGameRoom({live:true,lineup:publishedGames,clock:()=>now,random:()=>0.01,
    onAccess:a=>entries.push(a),post:msg=>posts.push(msg)});
  room.control({id:'millwater',action:'start',anonymous,bot:true});
  const send=(name,text,opts={})=>room.receive({provider:'twitch',authorId:'secret-'+name,channelId:'secret-tv',name,
    text,at:now,providerId:'mw'+(++serial),...opts});
  const read=()=>room.snapshot(true);
  const city=()=>read().scene.millwater;
  const advance=ms=>{now+=ms;room.tick();};
  return {room,entries,posts,send,read,city,advance,time:()=>now};
}

test('Millwater permits one direct opener, honours five seconds of delay and never charges for a replay',()=>{
  const {entries,send,read,city,advance,time,posts}=start();
  advance(15000);
  for(const cmd of ['!link 100123','!password','!build palace','!floor 3','!mode bread'])send('riverfox',cmd);
  send('riverfox','!build mill',{at:time()-13000});
  send('riverfox','!join',{at:time()+2001});
  assert.equal(read().players,0);
  send('riverfox','!build mill',{at:time()-5000,providerId:'first'});
  assert.equal(read().players,1);
  assert.equal(read().turn,1);
  assert.equal(entries.length,1);
  send('riverfox','!floor 2');
  assert.equal(read().turn,1);
  advance(800);
  send('riverfox','!floor 2',{at:time()-6000});
  send('riverfox','!build mill',{providerId:'first'});
  assert.equal(read().turn,1);
  send('riverfox','!floor 2');
  assert.equal(read().turn,2);
  advance(75000);
  assert.equal(city().seats[0].floors,2);
  assert.equal(city().seats[0].address,'A1');
  assert.doesNotMatch(JSON.stringify([read(),posts]),/secret-|riverfox|wallet|personal|authorId|practiceSeats|!password/i);
});

test('Millwater keeps elapsed time and a parked address across pause and late re-entry',()=>{
  const {room,send,city,read,advance,time}=start();
  send('otter','!join');
  send('otter','!build depot');
  advance(16000);
  const clock=city().t;
  room.control({action:'pause'});
  const stale=time();
  advance(7000);
  send('other','!join');
  assert.equal(city().t,clock);
  room.control({action:'resume'});
  send('other','!join',{at:stale});
  assert.equal(read().players,1);
  send('otter','!leave');
  advance(290000);
  send('other','!join');
  assert.equal(read().players,0);
  send('otter','!join');
  assert.equal(read().players,1);
  assert.equal(city().seats.length,1);
  assert.equal(city().seats[0].business,'depot');
  assert.equal(city().seats[0].address,'A1');
});

test('A hidden rehearsal accepts 20 simultaneous orders and one queue per player after 800 ms',()=>{
  let now=12000;
  const room=createGameRoom({clock:()=>now,random:()=>.01});
  room.control({action:'start',visible:false,id:'millwater'});
  const act=(action,args={})=>room.control({action,turn:room.snapshot().turn,...args});
  act('crowd',{size:20});
  act('interact');
  assert.equal(room.snapshot().turn,20);
  assert.equal(room.snapshot(true).phase,'idle');
  now+=799;
  act('crowd');
  assert.equal(room.snapshot().turn,20);
  now++;
  act('crowd');
  act('visibility',{visible:true});
  const air=room.snapshot(true);
  assert.equal(air.turn,40);
  assert.equal(air.scene.millwater.seats.filter(p=>p.queued==='!floor 2').length,20);
});

test('A late help reply delays the final bulletin without dropping it',async()=>{
  const {send,advance,posts}=start();
  send('trainTTV','!build mill');
  advance(350000);send('trainTTV','!help');
  advance(10000);
  await new Promise(resolve=>setImmediate(resolve));
  const losses=()=>posts.filter(text=>text.includes('First inspection short'));
  assert.equal(losses().length,0);
  advance(10000);
  advance(30000);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(losses().length,1);
});

test('A busy chat cannot swallow the tram result or send it twice',async()=>{
  const {send,advance,posts,read}=start();
  send('trainTTV','!build mill');
  advance(60000);send('trainTTV','!floor 2');
  advance(60000);send('trainTTV','!works tram');
  advance(225000);
  advance(15000);
  assert.equal(read().scene.millwater.ending,'won');
  advance(6000);
  advance(60000);
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(posts.filter(text=>text.includes('The night tram is running!')).length,1);
});

test('Millwater seats the broadcaster like a neighbour and keeps paired addresses for 99',()=>{
  const {send,read,city,entries}=start(false);
  send('mayor','!build works',{role:'broadcaster',authorId:'secret-tv'});
  for(let i=1;i<=99;i++)send('lot'+i,'!join');
  assert.equal(read().players,99);
  assert.equal(entries.length,99);
  assert.equal(city().seats[0].address,'A1');
  assert.equal(city().seats[90].address,'A11');
  assert.equal(city().seats[98].address,'I11');
  send('lot3','!me');
  assert.equal(read().focus,4);
  assert.ok(read().scene.locate);
});
