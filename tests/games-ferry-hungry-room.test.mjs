import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as drain} from 'node:timers/promises';
import {games,publishedGames} from '../src/games/room.mjs';
import {roomTrace,rescueTrace} from './helpers/ferry-hungry.mjs';

test('Ferry Hungry adds one normal-pace game, with explicit opt-in even in rehearsal',()=>{
  assert.ok(publishedGames.includes('ferry-hungry'));
  assert.equal(Object.keys(games).length,44);
  assert.equal(publishedGames.length,16);
  const {send,snapshot,entries}=roomTrace(0,{pace:'manual'});
  for(const cmd of ['!password','!link 123456','!cook egg','!help','!me','!score'])send(1,cmd,50000);
  assert.equal(entries.length,0);
  assert.equal(snapshot().scene.ferry.started,false);
  send(1,'!join');
  assert.equal(snapshot().scene.ferry.t,0);
  assert.equal(snapshot().pace,'normal');
  send(1,'!cook egg');
  assert.equal(snapshot().scene.ferry.seats[0].pan.ingredient,'egg');
  assert.equal(snapshot().turn,1);
  assert.equal(snapshot().votes,0);
});

test('Only accepted orders use the 800 ms budget. A public rejection gives no private text or credit',()=>{
  const {send,snapshot,room,entries}=roomTrace(2,{live:true});
  send(1,'!cook egg',1000);
  send(2,'!cook rice');
  send(1,'!finish rice',1799);
  assert.equal(snapshot().turn,2);
  send(1,'!finish rice',1800);
  assert.equal(snapshot().turn,3);
  const baseline=snapshot().revision;
  send(1,'!cook secret-topping',2600);
  const rejected=snapshot();
  assert.ok(rejected.revision>baseline);
  assert.equal(rejected.turn,3);
  assert.equal(rejected.scene.ferry.seats[0].feedback.ok,false);
  assert.doesNotMatch(JSON.stringify(rejected),/secret-topping/i);
  send(1,'!cook secret-topping');
  assert.equal(snapshot().revision,rejected.revision);
  send(1,'!pass 2');
  assert.equal(snapshot().turn,4);
  const {key,round}=entries[0];
  const profile=room.profile(round,key);
  assert.equal(profile.personal.find(x=>x.label==='Queue').value,'!pass 02');
  assert.equal(snapshot().scene.ferry.seats[0].feedback.ok,true);
  assert.equal(snapshot().score,0);
  send(1,'!cook egg',9000);
  assert.equal(snapshot().scene.ferry.seats[0].feedback.ok,false);
  assert.equal(snapshot().turn,4);
});

test('Provider order, duplicate receipts and pre-resume input cannot replace pending prep',()=>{
  const {send,snapshot,room,at}=roomTrace(0,{live:true});
  for(const bad of [{replayed:true},{authorId:''},{channelId:''},{provider:'other'},{at:99999},{at:107001}]){
    send(1,'!join',5000,bad);
  }
  assert.equal(snapshot().players,0);
  send(1,'!join');
  send(1,'!cook egg',6000,{providerId:'transport'});
  send(1,'!finish',6800,{providerId:'transport'});
  send(1,'!finish',6800,{at:105999});
  assert.equal(snapshot().turn,1);
  room.control({action:'pause'});
  send(1,'!finish',20000);
  assert.equal(snapshot().scene.ferry.t,1800);
  room.control({action:'resume'});
  send(1,'!finish',21000,{at:119999});
  send(1,'!finish',35000,{at:122999});
  assert.equal(snapshot().turn,1);
  at(36000);
  assert.equal(snapshot().scene.ferry.seats[0].pan.phase,'open');
  assert.equal(snapshot().scene.ferry.t,17800);
});

test('A full roster keeps numbers and scorches after a new room key, even when admission closes',()=>{
  const {send,snapshot,room,entries}=roomTrace(99,{anonymous:true,live:true});
  send(12,'!rush rice');
  send(12,'!game leave',3000);
  const first=entries[11];
  assert.equal(room.profile(first.round,first.key),null);
  send(100,'!join',10000);
  assert.equal(snapshot().players,98);
  send(12,'!cook egg',280000);
  assert.equal(snapshot().players,98);
  send(12,'!join');
  const {key,round}=entries.at(-1);
  assert.notEqual(key,first.key);
  assert.equal(room.profile(round,key).number,12);
  const a=snapshot();
  assert.equal(a.scene.ferry.seats[11].scorches,1);
  assert.equal(a.crew.find(p=>p.number===12).label,'Player 12');
  assert.equal(a.scene.ferry.seats.length,99);
  assert.doesNotMatch(JSON.stringify(a),/Cook\d|private-|receipt-|authorId|providerId/i);
});

test('The 280 second cutoff excludes new cooks at equality but keeps a survivor’s parked seat',()=>{
  const {send,snapshot}=roomTrace(1);
  send(1,'!game leave',200000);
  send(2,'!join',279999);
  send(3,'!join',280000);
  send(1,'!join',281000);
  assert.deepEqual(snapshot().crew.map(x=>x.number).sort(),[1,2]);
  assert.equal(snapshot().scene.ferry.closed,true);
});

test('Bot-off score, help and overlapping locators do not disturb heat or reveal private input',()=>{
  const {send,snapshot,posts}=roomTrace(2,{live:true,anonymous:true});
  send(1,'!rush rice');
  send(2,'!cook egg');
  send(1,'!me',13000);
  send(2,'!me');
  const f=snapshot().scene.ferry;
  assert.deepEqual(f.seats.map(x=>x.pulseAt),[13000,13000]);
  assert.equal(f.locator.n,2);
  send(1,'!score');
  assert.equal(snapshot().scene.ferry.scoreFor,1);
  assert.match(snapshot().help,/tips/i);
  send(2,'!help');
  assert.equal(snapshot().scene.ferry.showHelp,true);
  assert.equal(snapshot().scene.ferry.seats[0].pan.burnAt,40000);
  assert.deepEqual(snapshot().scene.ferry.manifest,f.manifest);
  assert.equal(posts.length,0);
});

test('Another cook acting does not move the score request onto their stove',()=>{
  const {send,snapshot}=roomTrace(2,{anonymous:true});
  send(1,'!score');
  send(2,'!cook rice',1000);
  assert.equal(snapshot().scene.ferry.scoreFor,1);
  assert.match(snapshot().help,/Stove 01/);
});

test('The public strip teaches the new ingredient and both sides of each special',()=>{
  const {snapshot,at}=roomTrace(1);
  const commands=()=>snapshot().scene.ferry.commands;
  assert.deepEqual(commands().slice(0,2),['!cook egg','!cook rice']);
  at(35000);
  assert.ok(commands().includes('!cook noodles'));
  at(165000);
  assert.ok(commands().includes('!cook prawn'));
  at(220000);
  assert.deepEqual(new Set(commands().slice(0,2)),new Set(['!cook prawn','!cook rice']));
  at(295000);
  assert.ok(commands().includes('!cook rice'));
  const before=snapshot().revision;
  at(295001);
  assert.ok(snapshot().revision>before);
  assert.ok(!commands().some(cmd=>cmd.startsWith('!cook')));
});

test('The room publishes heat seconds relative to the actual off-second order',()=>{
  const {send,snapshot,at}=roomTrace(1);
  send(1,'!rush rice',333);
  at(11332);
  const before=snapshot().revision;
  at(11333);
  assert.ok(snapshot().revision>before);
});

test('Pause and hiding OBS preserve the manifest, then return one landing and a clean restart',()=>{
  const {room,send,at,snapshot}=roomTrace(2);
  send(1,'!cook egg');
  send(2,'!cook rice');
  send(1,'!pass 2',8000);
  at(10000);
  room.control({action:'pause'});
  const before=snapshot().scene.ferry;
  room.control({action:'visibility',visible:false});
  at(50000);
  assert.equal(snapshot().phase,'idle');
  assert.deepEqual(room.snapshot().scene.ferry,before);
  room.control({action:'resume'});
  room.control({action:'visibility',visible:true});
  at(53999);
  assert.equal(snapshot().scene.ferry.flights[0].dueAt,14000);
  at(54000);
  assert.equal(snapshot().scene.ferry.manifest.real,2);
  assert.equal(snapshot().scene.ferry.events.filter(e=>e.kind==='dish').length,1);
  room.control({action:'finish'});
  const stopped=snapshot();
  assert.equal(stopped.scene.ferry.ending.reason,'stopped');
  assert.equal(stopped.end,null);
  assert.deepEqual(stopped.scene.ferry.commands,[]);
  assert.equal(room.snapshot().wins,0);
  room.control({action:'clear'});
  room.control({action:'start',id:'ferry-hungry'});
  assert.equal(snapshot().scene.ferry.started,false);
  assert.deepEqual(snapshot().scene.ferry.events,[]);
});

test('One late help reply defers the final result, without replaying stale kitchen news',async()=>{
  const {send,posts,at,snapshot}=roomTrace(1,{bot:true,live:true,anonymous:true});
  await drain();
  for(const t of [35000,86000,165000]){at(t);await drain();}
  send(1,'!help',324000);
  await drain();
  const count=posts.length;
  at(330000);
  await drain();
  assert.equal(snapshot().end,'lost');
  assert.equal(posts.length,count);
  at(343999);
  await drain();
  assert.equal(posts.length,count);
  at(344000);
  await drain();
  at(380000);
  await drain();
  assert.equal(posts.length,count+1);
  assert.match(posts[0].text,/!join/);
  assert.match(posts.at(-1).text,/lost|missed|hungry/i);
  assert.doesNotMatch(JSON.stringify(posts),/private-|receipt-|password|Cook\d/);
  for(let i=1;i<posts.length;i++)assert.ok(posts[i].t-posts[i-1].t>=20000);
});

test('A reported crossing warning does not swallow a fresh rescue once the bot is free',async()=>{
  const {send,posts,at}=roomTrace(2,{bot:true,live:true,anonymous:true});
  await drain();
  send(1,'!rush rice',67000);
  send(2,'!cook egg',68000);
  at(86000);
  await drain();
  assert.match(posts.at(-1).text,/Bridge/);
  send(2,'!pass 01',100000);
  at(106000);
  await drain();
  assert.match(posts.at(-1).text,/02 \+ 01.*1s/);
  at(110000);
  await drain();
  assert.equal(posts.filter(p=>p.text.includes('02 + 01')).length,1);
});

test('An expired queued pass gives the right stove a reason and leaves the pan available',()=>{
  const {send,at,snapshot}=roomTrace(2);
  send(1,'!cook rice');
  send(2,'!cook egg');
  send(2,'!pass 1',800);
  send(1,'!game leave',2000);
  at(8000);
  const second=snapshot().scene.ferry.seats[1];
  assert.equal(second.pan.phase,'open');
  assert.equal(second.feedback.ok,false);
  assert.match(second.feedback.text,/01/);
  assert.equal(snapshot().turn,3);
  send(2,'!finish');
  assert.equal(snapshot().turn,4);
  assert.equal(snapshot().scene.ferry.flights[0].dueAt,22000);
});

test('The sample rescue earns its own manifest, three legal choices and one shared receipt',()=>{
  const f=at=>rescueTrace(20,{at,live:true,anonymous:true,delay:5000}).scene.ferry;
  const ready=f(68000);
  assert.equal(ready.focus,17);
  assert.deepEqual(ready.commands,['!pass 12','!pass 08','!finish rice']);
  assert.deepEqual([ready.manifest.served,ready.manifest.target,ready.manifest.boxes],[35,40,9]);
  assert.equal(ready.seats[11].pan.burnAt,92000);
  assert.deepEqual(f(84000).flights[0].cooks,[17,12]);
  const landed=f(87000);
  const receipt=landed.events.find(e=>e.kind==='dish');
  assert.deepEqual(receipt.cooks,[17,12]);
  assert.equal(receipt.spare,5000);
  assert.equal(landed.manifest.served,37);
  assert.equal(landed.seats[16].rescues,1);
});

test('Rehearsal can queue once during prep. Repeated clicks wait on the queue and flights',()=>{
  const {room,snapshot,at}=roomTrace(0);
  const run=()=>room.control({action:'crowd',turn:snapshot().turn,size:99});
  run();
  assert.equal(snapshot().players,99);
  run();
  assert.equal(snapshot().turn,99);
  at(800);
  run();
  assert.equal(snapshot().turn,198);
  assert.equal(snapshot().scene.ferry.events.filter(e=>e.kind==='queue').length,99);
  at(1600);
  run();
  assert.equal(snapshot().turn,198);
  at(8000);
  assert.equal(snapshot().scene.ferry.flights.length,50);
  const turn=snapshot().turn;
  at(9000);
  run();
  assert.equal(snapshot().turn,turn);
  at(22000);
  assert.equal(snapshot().scene.ferry.manifest.real,99);
});

test('Side orders keep a held pan private through an automatic pantry decision',()=>{
  const {room,snapshot,at}=roomTrace(0);
  const run=action=>room.control({action,turn:snapshot().turn,size:20});
  run('crowd');
  run('interact');
  const lidded=snapshot().scene.ferry.seats.filter(h=>h.pan?.held);
  assert.ok(lidded.length);
  at(800);
  run('crowd');
  assert.equal(snapshot().turn,40);
  at(8000);
  const {flights}=snapshot().scene.ferry;
  for(const h of lidded)assert.ok(flights.some(b=>b.cooks.length===1&&b.cooks[0]===h.n));
  at(22000);
  assert.equal(snapshot().scene.ferry.manifest.real,20);
});
