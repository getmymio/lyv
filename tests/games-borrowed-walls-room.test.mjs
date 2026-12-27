import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomTrace,secondBell} from './helpers/borrowed-walls.mjs';

test('Only an explicit join claims a house. Issued places stay reserved across leave',()=>{
  const {send,at,snapshot,entries}=roomTrace(0,{live:true,anonymous:true});
  for(const cmd of ['!me','!score','!help','!password','!link 123456','!strip G2','!make bread'])send(1,cmd,60000);
  assert.equal(snapshot().scene.walls.started,false);
  assert.equal(entries.length,0);
  for(let n=1;n<=99;n++)send(n,'!join');
  assert.equal(snapshot().scene.walls.t,0);
  send(17,'!leave');
  send(100,'!join');
  send(17,'!make bread');
  assert.equal(snapshot().players,98);
  send(17,'!join');
  assert.equal(entries.length,100);
  assert.equal(snapshot().crew.find(p=>p.number===17).label,'Player 17');
  send(17,'!me');
  assert.equal(snapshot().scene.walls.locator.n,17);
  assert.doesNotMatch(JSON.stringify(snapshot()),/Cottager|private-|receipt-|shelf|123456/i);
  at(67000);
  assert.equal(snapshot().scene.walls.locator,null);
});

test('Server clock wins over chat stamps and per-owner cooldowns do not block neighbours',()=>{
  const {room,send,snapshot,at}=roomTrace(0,{live:true,pace:'manual'});
  for(const bad of [{replayed:true},{authorId:''},{channelId:''},{provider:'other'},{at:99999},{at:107001}])send(1,'!join',5000,bad);
  assert.equal(snapshot().players,0);
  send(1,'!join',5000);
  send(2,'!join');
  send(1,'!make bread',6000,{providerId:'same'});
  send(2,'!make bread');
  send(1,'!make stakes',6799);
  assert.equal(snapshot().turn,2);
  send(1,'!make stakes',6800,{providerId:'same'});
  send(1,'!make stakes',6800,{at:105999});
  assert.equal(snapshot().turn,2);
  send(1,'!make stakes');
  assert.equal(snapshot().turn,3);
  assert.equal(snapshot().pace,'normal');
  room.control({action:'pause'});
  send(1,'!make chain',20000);
  assert.equal(snapshot().scene.walls.t,1800);
  room.control({action:'resume'});
  send(1,'!make chain',20900,{at:119999});
  send(1,'!make chain',35000,{at:122999});
  assert.equal(snapshot().turn,3);
  assert.equal(snapshot().votes,0);
  assert.equal(snapshot().animating,false);
  at(37000);
  assert.equal(snapshot().scene.walls.t,18800);
});

test('One visible identity. Two five-second delays still allow the rescue and a fresh key',()=>{
  const {send,at,snapshot,room,entries}=secondBell({live:true,anonymous:true,delay:5000});
  const view=()=>snapshot().scene.walls;
  assert.deepEqual(view().fronts.map(f=>[f.id,f.arrived,f.need]),[['G2',5,8],['M2',7,7]]);
  send(17,'!strip G2',110000);
  send(19,'!strip G2');
  assert.equal(view().fronts[0].committed,8);
  assert.equal(view().seats[18].roof,'intact');
  at(118000);
  assert.equal(view().fronts[0].arrived,8);
  at(125000);
  send(8,'!host 17',137000);
  assert.equal(view().seats[7].guest,17);
  assert.equal(view().seats[16].host,8);
  assert.equal(snapshot().score,4);
  send(17,'!leave');
  send(17,'!join');
  const {key,round}=entries.at(-1),report=room.profile(round,key);
  assert.equal(report.number,17);
  assert.equal(report.score,3);
  assert.equal(report.label,'Player 17');
  assert.ok(report.personal.some(x=>x.label==='Shelf'));
  assert.doesNotMatch(JSON.stringify([snapshot(),report.shared]),/Cottager|private-|receipt-|shelf|lastMade|authorId|inventory|seed/i);
  room.control({action:'finish'});
  room.control({action:'clear'});
  assert.equal(room.profile(round,key),null);
  room.control({action:'start',id:'borrowed-walls'});
  assert.equal(view().started,false);
  assert.equal(view().seats.length,0);
});

test('A late cart cannot backdate. An eliminated owner cannot claim a fresh life',()=>{
  const a=secondBell({live:true,delay:5000});
  a.send(17,'!strip G2',117001);
  assert.equal(a.snapshot().scene.walls.seats[16].roof,'intact');
  const b=secondBell();
  b.send(17,'!strip G2',117000);
  b.send(17,'!leave');
  b.send(17,'!join',180000);
  assert.equal(b.snapshot().players,19);
  assert.equal(b.snapshot().scene.walls.seats[16].eliminated,true);
});

test('Scouts hide the need. Locator reveals matching announced codes for one owner only',()=>{
  const {send,snapshot,at}=roomTrace();
  at(75000);
  send(1,'!me');
  const v=snapshot();
  assert.deepEqual(v.scene.walls.locator.targets,['G2']);
  assert.ok(v.scene.walls.fronts.every(f=>!('need' in f)));
  assert.doesNotMatch(JSON.stringify(v),/seed|shelf|itemId|lastMade|inventory/);
  send(2,'!watch M2');
  assert.equal(snapshot().scene.walls.locator,null);
  send(2,'!help');
  assert.equal(snapshot().scene.walls.showHelp,true);
});

test('A full village reserves a departing household through the final horn',()=>{
  const {room,send,at,snapshot}=roomTrace(99,{anonymous:true});
  const v=()=>snapshot().scene.walls;
  for(let i=1;i<=4;i++){
    const scout=5000+70000*(i-1);
    at(scout);
    const fronts=v().fronts;
    for(let n=1;n<=99;n++){
      const f=fronts[(n-1)%fronts.length];
      send(n,'!make '+f.good);
    }
    at(scout+21000);
    for(let n=1;n<=99;n++)send(n,'!watch '+fronts[(n-1)%fronts.length].id);
    at(scout+50000);
    assert.equal(v().bolts,3);
  }
  const before=snapshot().crew.find(p=>p.number===17);
  send(17,'!leave',304999);
  send(100,'!join',305000);
  assert.equal(snapshot().players,98);
  send(17,'!join');
  const after=snapshot().crew.find(p=>p.number===17);
  assert.equal(after.score,before.score);
  assert.equal(after.role,before.role);
  assert.equal(after.label,'Player 17');
  assert.equal(v().seats.length,99);
  assert.equal(room.snapshot().players,99);
});

test('Throttled help cannot swallow the result or reveal account details',async()=>{
  const {send,posts,at,snapshot}=roomTrace(1,{live:true,bot:true,anonymous:true});
  const drain=()=>new Promise(resolve=>setImmediate(resolve));
  await drain();
  at(25000);
  await drain();
  send(1,'!help',26000);
  send(1,'!password',27000);
  send(1,'!help',190000);
  await drain();
  at(195000);
  await drain();
  assert.equal(snapshot().end,'lost');
  assert.equal(posts.length,3);
  at(209999);
  await drain();
  assert.equal(posts.length,3);
  at(210000);
  await drain();
  at(250000);
  await drain();
  assert.equal(posts.length,4);
  assert.match(posts[3].text,/last bolt/i);
  assert.doesNotMatch(JSON.stringify(posts),/private-|receipt-|cottager|password|inventory|shelf/i);
  for(let i=1;i<posts.length;i++)assert.ok(posts[i].t-posts[i-1].t>=20000);
});

test('The safe-send change publishes immediately even within one clock second',()=>{
  const {send,at,snapshot}=secondBell();
  at(107000);
  const safe=snapshot();
  assert.ok(safe.scene.walls.commands.includes('!strip G2'));
  at(107001);
  const late=snapshot();
  assert.ok(late.revision>safe.revision);
  assert.ok(!late.scene.walls.commands.some(c=>c.startsWith('!strip')));
  send(17,'!strip G2',117000);
  assert.equal(snapshot().scene.walls.seats[16].roof,'away');
});

test('Repeated lookups leave pressure unchanged and expired houses grant no abbey entitlement',()=>{
  const {send,snapshot,at}=roomTrace(1);
  for(const t of [100000,120000,140000])for(const cmd of ['!me','!help','!join','!password','!score'])send(1,cmd,t);
  send(1,'!strip M3',165000);
  at(195000);
  send(1,'!host self',196000);
  assert.equal(snapshot().scene.walls.seats[0].roof,'exposed');
  assert.equal(snapshot().turn,1);
});

test('Automated rehearsal never commits a roof, including when guards have no alternatives',()=>{
  const {room,at,snapshot}=roomTrace(0);
  function run(action){room.control({action,turn:snapshot().turn,size:20});}
  run('crowd');
  at(20000);
  run('crowd');
  at(26000);
  run('crowd');
  at(29000);
  run('interact');
  assert.ok(snapshot().scene.walls.seats.every(h=>h.roof==='intact'));
});

test('Three open sites leave room for a prepared counter or a timely roof offer',()=>{
  const {snapshot,send,at,room,entries}=roomTrace(99);
  const {key,round}=entries[0];
  const privateCommands=()=>room.profile(round,key).choices.map(c=>c.cmd);
  const commands=()=>snapshot().scene.walls.commands;
  at(5000);
  assert.deepEqual(commands(),['!watch G1','!make stakes','!watch B1']);
  at(25000);
  assert.deepEqual(commands(),['!watch G1','!strip G1','!watch B1']);
  assert.ok(privateCommands().includes('!strip G1'));
  at(37001);
  assert.ok(!commands().some(c=>c.startsWith('!strip')));
  assert.ok(!privateCommands().some(c=>c.startsWith('!strip')));
  send(1,'!strip G1',47000);
  assert.equal(snapshot().scene.walls.seats[0].roof,'away');
});
