import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';
import {mkdtempSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

function trip(options={},config={}){
  let t=1000;
  const room=createGameRoom({clock:()=>t,random:()=>0,...config});
  const start=()=>room.control({action:'start',id:'wagons',...options});
  start();
  const say=(n,text,id)=>room.receive({at:t,provider:'twitch',channelId:'private-channel',authorId:'hidden-'+n,name:'Private'+n,text,id});
  const read=()=>room.snapshot(true).scene.wagons;
  return {room,say,start,read,wait:ms=>{t+=ms;return read()}};
}

test('wagons · only valid entries start the clock, preserve anonymity and obey pause and cooldown',()=>{
  assert.ok(publishedGames.includes('wagons'));
  const {say,wait,read,room}=trip({anonymous:true});
  for(const msg of ['!echo 1','!password','!link aa','!gift 2 bell','!gift 1 scope','!gift 1 pack lamp','!lend 1 2','!help'])say(1,msg);
  assert.equal(wait(30000).started,false);
  say(1,'!Gift  1 Bell','f');
  assert.equal(read().seats[0].pack,'lamp');
  wait(799);say(1,'!echo 1');
  assert.equal(read().seats[0].echoMs,null);
  wait(1);say(1,'!echo 1','f');
  assert.equal(read().seats[0].echoMs,null);
  say(1,'!echo 1');
  room.control({action:'pause'});say(2,'!join');
  assert.equal(wait(60000).elapsedMs,800);
  room.control({action:'resume'});
  assert.equal(wait(11999).chairs,0);
  assert.equal(wait(1).chairs,1);
  say(1,'!me');assert.equal(room.snapshot().scene.locate,1);
  say(1,'!help');assert.ok(read().showHelp);
  assert.equal(read().seats.length,1);
  assert.doesNotMatch(JSON.stringify(room.snapshot(true)),/hidden-|Private|private-channel|authorId/);
});

test('wagons · a loan beats two echoes once, a third helper keeps the offer',()=>{
  const {say,wait,read,room}=trip();
  say(1,'!gift 1 new');say(2,'!gift 1 pack');say(3,'!gift 1 lamp');
  wait(800);say(1,'!echo 1');say(2,'!echo 1');
  wait(800);say(2,'!lend 1 1');say(3,'!lend 1 1');
  assert.deepEqual(read().seats.map(p=>[p.guest,p.partner,p.pack]),[['dog',2,'lamp'],['duck',1,'bell'],['duck',null,'bell']]);
  assert.equal(wait(12000).chairs,2);
  assert.equal(room.snapshot().turn,6);
  say(4,'!gift 1 bell');say(3,'!lend 1');
  assert.equal(read().chairs,4);
  assert.deepEqual(read().seats.map(p=>p.stamps.length),[1,1,1,1]);
});

test('wagons · an echoed player can lend once without getting a second rescue',()=>{
  const {say,wait,read}=trip();
  say(1,'!gift 1 lamp');wait(800);say(1,'!echo 1');wait(12000);
  say(2,'!gift 1 new');say(3,'!gift 1 new');
  say(1,'!lend 1');wait(800);say(1,'!lend 1');
  assert.equal(read().chairs,2);
  assert.equal(read().seats[1].partner,1);
  assert.equal(read().seats[0].stamps.length,1);
});

test('wagons · a long tick preserves echo at departure and rejects stale tickets across stops and rounds',()=>{
  const {say,wait,room,read,start}=trip();
  say(1,'!join');wait(99999);say(1,'!gift 1 lamp');
  wait(1);say(2,'!gift 1 new');
  assert.equal(read().seats.length,1);
  wait(799);say(1,'!echo 1');assert.equal(read().seats[0].echoMs,9201);
  const a=wait(14000);
  assert.equal(a.stops[0].won,true);
  assert.equal(a.seats[0].pack,'bell');
  say(1,'!gift 1 pack');say(1,'!gift 2 pack');
  assert.equal(read().seats[0].guest,'bee');
  assert.equal(wait(250000).phase,'ended');
  room.control({action:'clear'});start();
  say(1,'!gift 1 lamp');
  assert.equal(read().started,false);
  assert.equal(read().ticket,4);
});

test('wagons · reserve 99 homes including a parked one and restore a new private profile',()=>{
  const {say,room,read,wait}=trip({anonymous:true});
  for(let n=1;n<=99;n++)say(n,'!join');
  say(1,'!gift 1 lamp');
  say(1,'!game leave');say(100,'!join');
  assert.equal(room.snapshot().players,98);
  assert.equal(read().seats[0].parked,true);
  say(1,'!join');
  const round=room.current().round;
  assert.equal(room.profile(round,'1'),null);
  assert.equal(room.profile(round,'100').number,1);
  assert.equal(room.profile(round,'100').label,'Player 1');
  assert.equal(read().seats[0].pack,'bell');
  assert.equal(wait(25000).target,66);
});

test('wagons · census locks, trims prior-only idle people once, and counts a fresh arrival',()=>{
  const {say,read,wait}=trip();
  for(let i=1;i<=5;i++)say(i,'!gift 1 lamp');
  assert.equal(wait(25000).target,4);
  say(6,'!join');assert.equal(read().target,4);
  wait(85000);say(6,'!join');say(1,'!gift 2 new');
  say(7,'!join');assert.equal(wait(25000).target,4);
  say(2,'!gift 2 pack');say(8,'!join');
  assert.equal(wait(50000).target,2);
  assert.equal(read().census,3);
  assert.equal(read().sitesNeeded,3);
});

test('wagons · rejoining and a wrong clue cannot duplicate chairs, crew retries after eight seconds',()=>{
  const {say,read,wait}=trip();
  say(1,'!gift 1 new');wait(800);say(1,'!echo 1');wait(12000);
  say(1,'!trail 1 boat');say(1,'!leave');say(1,'!join');
  wait(7999);say(1,'!trail 1 mill');
  assert.equal(read().seats[0].found,null);
  wait(1);say(1,'!trail 1 mill');
  assert.equal(read().seats[0].found,'mill');
  assert.equal(read().chairs,1);
  wait(90000);
  assert.equal(read().dishes,1);
});

test('wagons · hunt misses at different stops retire only the side prize',()=>{
  const {say,wait,read}=trip({stakes:'high'});
  for(let j=1;j<=3;j++){
    say(1,'!gift '+j+' new');wait(800);say(1,'!echo '+j);wait(12000);
    if(j===3)break;
    const miss=j===1?'boat':'well';
    say(1,'!trail '+j+' '+miss);wait(8000);say(1,'!trail '+j+' '+miss);
    assert.equal(read().seats[0].misses,j);
    assert.equal(read().seats[0].out,j===2);
    wait(89200);
  }
  assert.equal(read().seats[0].stamps.length,3);
  assert.equal(read().chairs,1);
  say(1,'!trail 3 post');
  assert.equal(read().seats[0].misses,2);
  wait(8000);say(1,'!trail 3 star');
  assert.equal(read().seats[0].found,'star');
  assert.equal(wait(89200).dishes,1);
  assert.deepEqual(read().huntWinners,[]);
});

test('wagons · the journal gives a clue, only successful hunt ties use public numbers',()=>{
  const {say,wait,read,room}=trip({stakes:'high'});
  say(1,'!gift 1 bell');say(2,'!gift 1 lamp');say(3,'!gift 1 lamp');
  wait(800);say(2,'!lend 1 1');say(3,'!echo 1');wait(12000);
  say(1,'!me');
  assert.doesNotMatch(room.snapshot().help,/!trail 1 mill/);
  const profile=room.profile(room.current().round,'2');
  assert.doesNotMatch(profile.personal.find(row=>row.label==='Next step').value,/!trail 1 mill/);
  say(1,'!trail 1 mill');say(2,'!trail 1 oak');say(3,'!trail 1 mill');
  assert.equal(read().seats[2].missed,true);
  assert.deepEqual(read().huntWinners,[]);
  say(2,'!game leave');say(2,'!join');
  wait(317200);
  assert.deepEqual(read().huntWinners,[1,2]);
  assert.equal(read().wins,1);
  assert.equal(read().ending,'Small supper');
  wait(30000);
  assert.equal(room.snapshot().end,'lost');
});

test('wagons · no guest wins a hunt by abstaining and no idle room earns a free win',()=>{
  const {say,wait,read}=trip({stakes:'high'});
  say(1,'!join');
  wait(360000);
  assert.deepEqual(read().huntWinners,[]);
  assert.equal(read().wins,0);
  assert.equal(read().dishes,0);
  assert.equal(read().stops.length,3);
});

test('wagons · solo success unlocks supper then preserves only the shared print',t=>{
  const root=mkdtempSync(join(tmpdir(),'wagon-book-'));
  t.after(()=>rmSync(root,{force:true,recursive:true}));
  const file=join(root,'records.json');
  const {say,wait,room,read}=trip({},{file});
  for(const [j,place] of [[1,'mill'],[2,'hive'],[3,'star']]){
    say(1,'!gift '+j+' new');wait(800);say(1,'!echo '+j);wait(12000);
    say(1,'!trail '+j+' '+place);
    wait(97200);
  }
  assert.equal(read().phase,'supper');
  assert.equal(read().wins,3);
  assert.equal(read().dishes,3);
  wait(30000);
  assert.equal(room.snapshot().end,'won');
  assert.doesNotMatch(readFileSync(file,'utf8'),/Private|hidden-|guest|stamps|!gift/);
  const next=trip({},{file}).read();
  assert.deepEqual(next.legacy.landmarks,[true,true,true]);
  assert.equal(next.legacy.endings.length,1);
});

test('wagons · ninety-nine identical choices still seat everyone and reveal all three sites',()=>{
  const {say,wait,read}=trip();
  for(let n=1;n<=99;n++)say(n,'!gift 1 new');
  wait(800);
  for(let n=1;n<=99;n++)say(n,'!echo 1');
  assert.equal(wait(12000).chairs,99);
  for(let n=1;n<=99;n++)say(n,'!trail 1 '+['mill','oak','boat'][(n-1)%3]);
  assert.ok(read().seats.every(p=>p.found&&p.stamps.length===1));
  assert.equal(wait(97200).stops[0].target,66);
  assert.equal(read().dishes,1);
  assert.equal(read().wins,1);
});

test('wagons · a stale favour cannot steal the next passenger or change the pack',()=>{
  const {say,wait,read}=trip();
  say(1,'!gift 1 new');say(2,'!gift 1 pack');wait(110000);
  say(1,'!gift 2 pack');say(2,'!gift 2 new');wait(5000);
  say(1,'!lend 1 2');say(2,'!echo 1');
  assert.equal(read().chairs,0);
  assert.equal(read().seats[1].echoMs,null);
  say(1,'!lend 2 2');
  assert.equal(read().chairs,2);
  assert.deepEqual(read().seats.map(w=>w.pack),['kite','bell']);
  assert.deepEqual(read().seats.map(w=>w.guest),['moth','pigeon']);
});

test('wagons · row starts after a ferry gift, crosses in seven seconds and records game-time markers',()=>{
  const {say,wait,read,room}=trip();
  say(1,'!row 1');assert.equal(read().started,false);
  say(1,'!gift 1 bell');
  const profile=()=>room.profile(room.current().round,'1');
  assert.ok(profile().choices.some(c=>c.cmd==='!row 1'));
  assert.equal(read().seats[0].giftAt,0);
  assert.equal(read().seats[0].rescueAt,null);
  wait(800);say(1,'!row 2');say(1,'!water 1');say(1,'!row 1');
  assert.equal(read().seats[0].task,'rowing');
  assert.equal(read().seats[0].taskMs,7000);
  wait(800);say(1,'!row 1');
  assert.equal(wait(6199).chairs,0);
  const p=wait(1).seats[0];
  assert.equal(p.rescueAt,7800);
  assert.equal(p.task,null);
  assert.equal(p.taskMs,null);
  say(1,'!trail 1 mill');
  assert.equal(read().seats[0].foundAt,7800);
  assert.equal(read().seats[0].stamps[0].foundAt,7800);
});

test('wagons · a loan cancels rowing and pending echoes without double credit',()=>{
  const {say,wait,read}=trip();
  say(1,'!gift 1 new');say(2,'!gift 1 pack');
  wait(800);say(1,'!row 1');say(2,'!echo 1');
  wait(800);say(1,'!lend 1 2');
  assert.equal(read().chairs,2);
  assert.equal(read().seats[0].rescueAt,1600);
  assert.equal(read().seats[0].task,null);
  assert.equal(wait(12000).chairs,2);
});

test('wagons · a ripe orchard persists, one early pick can queue, and a ripe tree can still lend',()=>{
  const {say,wait,read,room}=trip();
  say(1,'!join');wait(110000);
  for(const n of [1,2,3,4])say(n,'!gift 2 '+(n===4?'pack':'new'));
  wait(800);
  say(1,'!pick 2');say(1,'!row 2');
  for(const n of [1,2,3,4])say(n,'!water 2');
  assert.equal(read().seats[0].task,'growing');
  assert.equal(read().seats[0].taskMs,6000);
  wait(800);say(2,'!pick 2');
  assert.equal(read().seats[1].task,'queued');
  assert.equal(wait(5199).chairs,0);
  assert.equal(wait(1).chairs,1);
  assert.equal(read().seats[1].rescueAt,116800);
  assert.equal(wait(30000).seats[0].task,'ripe');
  assert.equal(read().seats[0].taskMs,0);
  assert.ok(room.profile(room.current().round,'1').choices.some(c=>c.cmd==='!pick 2'));
  say(1,'!pick 2');say(3,'!lend 2 4');
  assert.equal(read().chairs,4);
  assert.ok(read().seats.every(p=>p.task===null));
});

test('wagons · a wrong beam reveals the target without a hunt strike, then lands after four seconds',()=>{
  const {say,wait,read,room}=trip({stakes:'high'});
  say(1,'!join');wait(220000);say(1,'!gift 3 new');
  assert.equal(read().seats[0].signal,'star');
  wait(800);say(1,'!beam 3 cave');
  assert.equal(read().seats[0].task,null);
  assert.equal(read().seats[0].misses,0);
  assert.match(read().lastEvent.text,/star/);
  say(1,'!me');assert.match(room.snapshot().help,/star/);
  wait(800);say(1,'!beam 3 star');
  assert.equal(read().seats[0].task,'beaming');
  assert.equal(wait(3999).chairs,0);
  assert.equal(wait(1).chairs,1);
  assert.equal(read().seats[0].signal,null);
  assert.equal(read().seats[0].rescueAt,225600);
});

test('wagons · tasks resolve through a long tick at departure and reject stale place names',()=>{
  const {say,wait,read}=trip();
  say(1,'!gift 1 new');wait(109000);say(1,'!row 1');
  assert.equal(read().seats[0].taskMs,1000);
  wait(115000);
  assert.equal(read().stops[0].chairs,1);
  assert.equal(read().seats[0].stamps[0].rescueAt,110000);
  assert.equal(read().seats[0].giftAt,null);
  say(1,'!gift 3 pack');wait(800);
  say(1,'!beam 3 hive');say(1,'!beam 2 star');say(1,'!beam 3 star');
  assert.equal(read().seats[0].task,'beaming');
});

test('wagons · collecting runs alongside a rescue, rejects duplicate material and spends it on a visitor',()=>{
  const {room,say,wait,read}=trip();
  say(1,'!fish 1');
  assert.equal(read().started,false);
  say(1,'!join');say(1,'!game leave');say(1,'!fish 1');
  assert.equal(room.snapshot().players,0);
  say(1,'!join');say(1,'!fish 1');
  let nature=()=>read().seats[0].nature;
  assert.equal(nature().start,0);
  assert.equal(nature().due,6000);
  wait(800);say(1,'!plant 1');say(1,'!gift 1 lamp');
  wait(800);say(1,'!row 1');
  assert.equal(nature().action,'fish');
  assert.match(room.profile(room.current().round,'2').personal.find(row=>row.label==='Next step').value,/Rowing/);
  wait(4399);
  assert.deepEqual(nature().items,[]);
  wait(1);
  assert.deepEqual(nature().items,['reed']);
  say(1,'!fish 1');say(1,'!build 1 pond');say(1,'!plant 1');
  assert.equal(nature().action,'plant');
  wait(6000);
  assert.equal(read().chairs,1);
  assert.deepEqual(nature().items,['reed','bloom']);
  assert.ok(room.profile(room.current().round,'2').choices.some(c=>c.cmd==='!build 1 pond'));
  say(1,'!build 1 pond');
  assert.equal(nature().builtAt,12000);
  assert.equal(read().habitats,1);
  assert.deepEqual(nature().items,[]);
  assert.deepEqual(nature().visitors,['duck']);
  assert.equal(read().seats[0].marks,2);
  assert.match(room.profile(room.current().round,'2').personal.find(row=>row.label==='Homes').value,/pond/);
  say(1,'!me');assert.match(room.snapshot().help,/pond/);
});

test('wagons · all habitats survive parking and travel, refill materials and reward only unique builds',()=>{
  const {say,wait,read}=trip();
  say(1,'!join');
  const act=(action,ms)=>{say(1,action);wait(ms)};
  act('!fish 1',6000);act('!forage 1',6000);act('!build 1 nest',800);
  act('!fish 1',6000);act('!forage 1',6000);act('!build 1 nest',800);
  assert.deepEqual(read().seats[0].nature.items,['reed','berry']);
  say(1,'!game leave');say(1,'!join');
  wait(74400);
  say(1,'!plant 1');
  assert.equal(read().seats[0].nature.action,null);
  wait(10000);
  say(1,'!plant 1');act('!plant 2',6000);act('!build 2 garden',800);
  act('!plant 2',6000);act('!build 2 pond',800);
  assert.equal(read().seats[0].marks,3);
  assert.deepEqual(read().seats[0].nature.homes,['nest','garden','pond']);
  assert.deepEqual(wait(220000).seats[0].nature.visitors,['pigeon','bee','duck']);
  assert.equal(read().habitats,3);
});

test('wagons · chatbot only posts the first tip until the twenty-second room window',async()=>{
  const sent=[];
  const {say,wait}=trip({bot:true},{live:true,post:text=>sent.push(text)});
  say(1,'!gift 1 bell');say(2,'!gift 1 lamp');wait(800);say(2,'!lend 1');
  await Promise.resolve();
  assert.equal(sent.length,1);
  assert.match(sent[0],/!gift 1 bell/);
  wait(19200);
  await Promise.resolve();
  assert.equal(sent.length,2);
  assert.match(sent[1],/!trail 1/);
  assert.doesNotMatch(sent.join(' '),/hidden-|Private|private-channel/);
});
