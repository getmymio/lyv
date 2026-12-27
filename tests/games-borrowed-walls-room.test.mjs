import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomTrace} from './helpers/borrowed-walls.mjs';

test('explicit entries reserve all 99 identities, even across departures',()=>{
  const {send,at,read,snapshot,entries}=roomTrace(0,{live:true,anonymous:true});
  for(const cmd of ['!me','!score','!help','!password','!link 123456','!ride ford','!back fox'])send(1,cmd,60000);
  assert.equal(read().started,false);
  assert.equal(entries.length,0);
  for(let n=1;n<=99;n++)send(n,'!join');
  assert.equal(read().t,0);
  send(17,'!leave');
  send(100,'!join');
  assert.equal(snapshot().players,98);
  send(17,'!join');
  assert.equal(entries.length,100);
  assert.equal(snapshot().crew.find(p=>p.number===17).label,'Player 17');
  send(17,'!me');
  assert.equal(read().locator.n,17);
  assert.doesNotMatch(JSON.stringify(snapshot()),/rider17|private-|receipt-|123456/i);
  at(67000);
  assert.equal(read().locator,null);
});

test('server clock enforces delivery order and independent cooldowns during a live pact',()=>{
  const {room,send,snapshot,read,at}=roomTrace(0,{live:true});
  for(const bad of [{replayed:true},{authorId:''},{channelId:''},{provider:'other'},{at:99999},{at:107001}])send(1,'!join',5000,bad);
  assert.equal(snapshot().players,0);
  send(1,'!join',5000);
  send(2,'!join');
  send(2,'!back hart',6000,{providerId:'same'});
  send(1,'!pact 2');
  send(2,'!pact 1',6799);
  send(2,'!pact 1',6800,{providerId:'same'});
  send(2,'!pact 1',6800,{at:105999});
  assert.equal(snapshot().turn,2);
  send(2,'!pact 1');
  assert.equal(read().seats[0].pact,2);
  room.control({action:'pause'});
  send(1,'!ride ford',20000);
  assert.equal(read().t,1800);
  room.control({action:'resume'});
  send(1,'!ride ford',20900,{at:119999});
  assert.equal(snapshot().turn,3);
  assert.equal(snapshot().votes,0);
  at(37000);
  assert.equal(read().t,18800);
});

test('a private panel follows renown, coin spend, changing orders and session resets',()=>{
  const {send,at,entries,room,read}=roomTrace(1,{live:true,anonymous:true});
  send(1,'!ride ford',5000);
  send(1,'!bribe',12000);
  at(42000);
  send(1,'!leave');
  send(1,'!join');
  const {key,round}=entries.at(-1),report=room.profile(round,key);
  assert.equal(report.number,1);
  assert.equal(report.score,3);
  assert.equal(report.label,'Player 1');
  assert.ok(report.personal.some(x=>x.label==='Coins'&&x.value==='1'));
  assert.ok(report.choices.some(x=>x.cmd==='!ride keep'));
  assert.doesNotMatch(JSON.stringify(report),/private-|receipt-|rider1/);
  room.control({action:'finish'});
  assert.equal(read().ending,'closed');
  room.control({action:'clear'});
  assert.equal(room.profile(round,key),null);
  room.control({action:'start',id:'borrowed-walls'});
  assert.equal(read().started,false);
  assert.equal(read().seats.length,0);
});

test('throttled bot sends the result after help and never posts private account details',async()=>{
  const {send,posts,at}=roomTrace(1,{live:true,bot:true,anonymous:true});
  const drain=()=>new Promise(resolve=>setImmediate(resolve));
  await drain();
  at(25000);
  await drain();
  at(199000);
  await drain();
  send(1,'!help',200000);
  at(210000);
  await drain();
  at(230000);
  await drain();
  assert.match(posts.at(-1).text,/saddle/i);
  assert.doesNotMatch(JSON.stringify(posts),/private-|receipt-|rider1|password/i);
  for(let i=1;i<posts.length;i++)assert.ok(posts[i].t-posts[i-1].t>=20000);
});
