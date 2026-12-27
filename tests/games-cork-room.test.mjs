import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';

function setup(options={}){
  let now=1000;
  const posts=[];
  const room=createGameRoom({clock:()=>now,random:()=>0,live:true,post:text=>posts.push(text)});
  const start=()=>room.control({action:'start',id:'cork',anonymous:true,...options});
  start();
  const say=(n,text,extra={})=>room.receive({at:now,name:'SECRET'+n,authorId:'private-'+n,provider:'twitch',text,...extra});
  const read=()=>room.snapshot(true);
  const at=t=>{now=1000+t;room.tick()};
  const profile=key=>room.profile(room.current().round,String(key));
  return {room,posts,start,say,at,read,profile};
}

test('the broadcast counts down to a safe send time and settles late deliveries once',()=>{
  const {say,read,at}=setup();
  say(1,'!join');
  at(24200);
  assert.equal(read().scene.cork.transitMs,5000);
  at(29400);
  assert.equal(read().scene.cork.phase,'depart');
  say(1,'!brew hush back 41');
  at(30000);
  assert.equal(read().scene.cork.slots[0].silver,7);
  at(31000);say(1,'!brew hush back 41');
  assert.equal(read().scene.cork.slots[0].saleQueued,false);
  at(60000);
  assert.equal(read().scene.cork.warnings.length,1);
  at(89000);say(1,'!recall 43');
  at(240000);
  assert.deepEqual(read().scene.cork.leader,{number:1,silver:2,tied:1,pending:0});
  at(300000);
  assert.deepEqual(read().scene.cork.tally,{sold:1,mended:0,recalled:1,closed:0});
  assert.equal(read().scene.cork.leader,null);
});

test('a recall reduces every score including the final record',()=>{
  const {say,read,at,profile,room}=setup({pace:'manual'});
  say(1,'!brew hush back 41');
  at(30000);assert.equal(read().score,7);
  at(60000);say(1,'!recall 43');
  at(90000);say(1,'!score');
  assert.equal(read().score,2);
  assert.equal(read().crew[0].score,2);
  assert.equal(profile(1).score,2);
  assert.match(read().help,/2 silver/);
  at(300000);
  assert.equal(room.snapshot().best,2);
  assert.equal(profile(1).note,'Defeat');
});

test('rehearsal keeps playing out of sight, with no messages or live access',async()=>{
  let now=0;
  const posts=[];
  const room=createGameRoom({clock:()=>now,random:()=>0,post:text=>posts.push(text)});
  room.control({action:'start',id:'cork',pace:'relaxed',visible:false});
  room.control({action:'crowd',turn:0,size:99});
  room.control({action:'crowd',turn:0});
  assert.equal(room.snapshot().turn,99);
  now=39999;assert.equal(room.snapshot().score,0);
  now=40000;assert.equal(room.snapshot(true).phase,'idle');
  const v=room.snapshot();
  assert.equal(v.scene.cork.ticket,42);
  assert.equal(v.scene.cork.slots.length,99);
  assert.equal(v.score,9);
  await Promise.resolve();
  assert.deepEqual(posts,[]);
});

test('no repeated start post or stale rescue advice after quiet services',async()=>{
  const {say,at,posts}=setup({bot:true});
  say(1,'!brew hush back 41');
  for(const t of [30000,60000,90000,120000,150000])at(t);
  await Promise.resolve();
  assert.equal(posts.filter(t=>t.includes('fined')).length,1);
  assert.equal(posts.filter(t=>t.includes('!recall')).length,1);
});

test('an accepted solo offer survives a second arrival, an offer to a departed player does not',()=>{
  const {say,at,read}=setup();
  say(1,'!brew hush back 41');
  at(60000);say(1,'!mend 1 43');say(2,'!brew veil back 43');
  at(90000);assert.equal(read().scene.cork.slots[0].silver,5);
  at(120000);say(3,'!join');say(3,'!mend 2 45');
  assert.equal(read().scene.cork.slots[2].interventionQueued,true);
  say(2,'!leave');assert.equal(read().scene.cork.slots[2].interventionQueued,false);
  at(150000);assert.equal(read().scene.cork.slots[2].pearl,1);
  assert.equal(read().scene.cork.slots[1].citations,1);
});

test('stall 17 returns after the last admission on a fresh key and pays its debt',()=>{
  const {say,read,at,profile}=setup();
  for(let i=1;i<=99;i++)say(i,'!join');
  say(17,'!brew hush back 41');at(30000);
  say(17,'!game leave');say(100,'!join');
  assert.equal(read().players,98);
  assert.equal(profile(17),null);
  at(240000);
  say(17,'!join');
  assert.equal(profile(100).number,17);
  assert.equal(profile(100).score,5);
  assert.equal(read().focus,17);
  assert.equal(read().scene.cork.slots[16].citations,1);
  assert.ok(read().crew.every(m=>m.number<=99));
  assert.equal(profile(100).label,'Player 17');
  assert.equal(profile(17),null);
});

test('delayed packets, cooldown, duplicate delivery, paused clock and restart tickets',()=>{
  const {say,read,at,room,start}=setup();
  assert.throws(()=>setup({campaign:'other'}),{status:422});
  say(1,'!join',{authorId:''});say(2,'!join',{at:999});
  assert.equal(read().players,0);
  say(1,'!brew hush back 41',{providerId:'abc'});
  at(799);say(1,'!pass 41');
  assert.equal(read().turn,1);
  at(800);say(1,'!pass 41',{providerId:'abc'});
  assert.equal(read().turn,1);
  say(1,'!pass 41');
  assert.equal(read().turn,2);
  at(26000);say(1,'!brew hush back 41',{at:22000});
  at(30000);assert.equal(read().score,7);
  at(31000);say(1,'!brew veil back 41');
  assert.equal(read().turn,3);
  room.control({action:'pause'});at(91000);
  assert.equal(read().scene.cork.remainingMs,29000);
  room.control({action:'resume'});say(1,'!brew ember 42',{at:60000});
  assert.equal(read().turn,3);
  room.control({action:'finish'});room.control({action:'clear'});start();
  say(1,'!brew hush back 41');assert.equal(read().players,0);
  assert.ok(read().scene.cork.ticket>52);
});

test('courier replay protects queued information and pays one winning helper',async()=>{
  const {say,read,at,profile,posts}=setup({bot:true});
  for(let i=1;i<=99;i++)say(i,'!join');
  at(1000);say(17,'!brew hush back 41');
  const before=read();
  assert.ok(profile(17).personal.some(x=>String(x.value).includes('hush back')));
  at(2000);say(17,'!brew veil back 41');
  assert.deepEqual(read().scene.cork.slots,before.scene.cork.slots);
  at(3000);say(17,'!brew hush back 41');
  say(3,'!brew hush');
  at(30000);
  assert.equal(read().scene.cork.lastEvent.n,17);
  assert.equal(read().scene.cork.lastEvent.delta,7);
  at(60000);say(17,'!me');
  const c=read().scene.cork;
  assert.equal(c.lastEvent.job,'Ring the bell');
  assert.equal(c.slots[16].markedUntil,72000);
  assert.equal(c.slots[16].warning,true);
  assert.ok(profile(17).choices.some(x=>x.cmd==='!recall 43'));
  assert.ok(profile(8).choices.some(x=>x.cmd==='!mend 17 43'));
  at(61000);say(17,'!recall 43');say(8,'!mend 17 43');
  at(90000);
  assert.equal(profile(17).score,5);
  assert.equal(profile(8).score,2);
  assert.equal(read().scene.cork.lastEvent.helper,8);
  await Promise.resolve();
  assert.ok(posts.length>0&&posts.length<=4);
  assert.ok(posts.every(p=>p.length<=450));
  assert.doesNotMatch(JSON.stringify([read(),posts]),/private-|SECRET|practiceSeats|authorId|assignment|receiptId/);
});
