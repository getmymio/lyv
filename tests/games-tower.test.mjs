import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';
import {tower} from '../src/games/tower.mjs';

function play(count=1,options={}){
  let now=30000;
  const room=createGameRoom({clock:()=>now,random:()=>0,lineup:publishedGames,...options});
  room.control({action:'start',id:'tower',bot:!!options.live,anonymous:!!options.live});
  const send=(n,text)=>room.receive({name:'chatter_'+n,text,provider:options.live?'twitch':'local',
    authorId:'account-'+n,at:now});
  const read=()=>room.snapshot(true).scene.tower;
  const flat=n=>read().rooms.find(r=>r.id===n);
  const wait=ms=>{now+=ms;room.tick();};
  const profile=n=>room.profile(room.current().round,String(n));
  for(let n=1;n<=count;n++)send(n,'!join');
  return {room,send,wait,read,flat,profile};
}

test('tower waits for the first tenant, then uses real-time individual orders and a pause-aware clock',()=>{
  const {room,read,wait,send,flat}=play(0);
  wait(61000);
  assert.equal(read().seconds,240);
  send(1,'!join');
  send(2,'!join');
  send(1,'!board');
  send(2,'!search');
  wait(799);
  send(1,'!power');
  assert.equal(flat(1).job,'board');
  wait(1);
  send(1,'!power');
  assert.equal(flat(1).job,'power');
  assert.equal(flat(2).job,'search');
  assert.equal(room.snapshot().turn,3);
  room.control({action:'pause'});
  wait(50000);
  room.control({action:'resume'});
  wait(5200);
  assert.equal(read().seconds,234);
  assert.equal(flat(2).supplies,4);
  assert.equal(flat(2).job,'power');
  assert.equal(room.snapshot().votes,0);
  assert.ok(read().power>0);
});

test('tower assigns 99 stable numbers, caps capacity and keeps !me separate from changing jobs',()=>{
  const {room,wait,send,flat,read,profile}=play(100);
  assert.equal(read().rooms.length,99);
  send(23,'!leave');
  send(101,'!join');
  assert.equal(flat(23).name,'chatter_101');
  assert.equal(flat(23).n,100);
  send(101,'!me');
  assert.equal(flat(23).marked,true);
  assert.equal(room.snapshot().focus,100);
  assert.ok(profile(100).personal.some(r=>r.label==='Room'&&r.value==='23'));
  wait(9000);
  assert.equal(flat(23).marked,false);
  assert.equal(read().rooms.filter(r=>r.id===23).length,1);
  assert.equal(flat(99).id,99);
});

test('tower rejects invalid or out-of-role orders before joining or overwriting a duty',()=>{
  const {room,send,flat}=play();
  for(const cmd of ['!claw 1','!jam 1','!howl','!cover 0','!board 1','!cover 99','!heal 99','!cover -1','!cover 1.5'])send(2,cmd);
  assert.equal(room.snapshot().players,1);
  send(2,'!cover #01');
  send(1,'!cover 1');
  send(1,'!heal 2');
  assert.equal(flat(2).target,1);
  assert.equal(flat(1).job,'power');
});

test('a neighbour can board an exposed door or heal a wound without spending redundant kits',()=>{
  const {wait,send,flat,profile}=play(3);
  send(2,'!cover 1');
  send(3,'!cover 1');
  wait(6000);
  assert.equal(flat(1).door,2);
  assert.equal(flat(2).delivery?.id,1);
  assert.equal(flat(2).delivery?.job,'cover');
  assert.equal(flat(3).delivery,undefined);
  assert.equal(flat(2).supplies+flat(3).supplies,5);
  wait(54000);
  assert.equal(flat(1).hp,1);
  send(2,'!heal 1');
  wait(6000);
  assert.equal(flat(1).hp,2);
  assert.equal(flat(2).job,'power');
  assert.ok(profile(2).personal.some(r=>r.label==='Rescues'&&Number(r.value)>0));
});

test('infection changes sides, preserves scores on rejoin and caps attacks at one extra hit per door',()=>{
  const {wait,send,flat,profile,read}=play(4);
  wait(60000);
  assert.equal(flat(1).infected,true);
  assert.equal(flat(3).infected,true);
  assert.equal(flat(2).hp,1);
  assert.ok(profile(1).choices.some(c=>c.cmd==='!claw 2'));
  send(1,'!claw 2');
  send(3,'!claw 2');
  send(2,'!board');
  wait(6000);
  assert.equal(read().attackIn,24);
  assert.equal(flat(2).danger,3);
  send(1,'!claw 4');
  wait(1000);
  send(1,'!power');
  assert.equal(flat(1).job,'claw');
  assert.equal(flat(4).danger,2);
  send(1,'!leave');
  send(1,'!join');
  assert.equal(flat(1).infected,true);
  assert.equal(flat(2).danger,3);
  assert.equal(profile(5).score,profile(3).score);
  wait(23000);
  assert.equal(flat(2).infected,true);
  assert.equal(read().outcome,'infected');
  assert.equal(flat(1).infectedPoints,3);
  assert.equal(profile(5).note,'Victory');
  assert.equal(profile(2).note,'Defeat','the final victim did not win as a hunter');
  assert.ok(profile(5).personal.some(r=>r.label==='Infected points'&&r.value==='3'));
});

test('a lone survivor who turns loses, even on the private results screen',()=>{
  const {wait,profile,read}=play();
  wait(90000);
  assert.equal(read().outcome,'infected');
  assert.equal(profile(1).note,'Defeat');
});

test('a temporarily empty building holds its clock and resumes on the same pulse',()=>{
  const {send,wait,read}=play();
  wait(5900);
  send(1,'!leave');
  wait(50000);
  assert.equal(read().outcome,null);
  send(1,'!join');
  wait(100);
  assert.equal(read().power,4);
  assert.equal(read().seconds,234);
});

test('jamming a channel delays only one repair for a pulse and never spends the blocked kit',()=>{
  const {wait,send,flat}=play(4);
  wait(60000);
  send(1,'!jam 1');
  send(3,'!jam 1');
  send(2,'!board');
  send(4,'!board');
  wait(6000);
  assert.equal(flat(2).door+flat(4).door,1);
  assert.equal(flat(2).supplies+flat(4).supplies,5);
  wait(6000);
  assert.equal(flat(2).door+flat(4).door,3);
});

test('a solo survivor can send the call with delayed chat, while unattended flats fall',()=>{
  const idle=play();
  idle.wait(240000);
  assert.equal(idle.read().outcome,'infected');
  assert.equal(idle.room.snapshot().end,'lost');
  const {wait,send,read,room}=play();
  for(const [at,cmd] of [[5,'!board'],[35,'!board'],[65,'!search'],[77,'!board'],[100,'!board'],
    [129,'!search'],[141,'!board'],[155,'!board'],[183,'!search'],[196,'!board']]){
    const elapsed=240-read().seconds;
    if(at>elapsed)wait((at-elapsed)*1000);
    send(1,cmd);
  }
  wait(240000);
  assert.equal(read().outcome,'sent');
  assert.equal(read().power,100);
  assert.equal(room.snapshot().end,'won');
  assert.ok(room.snapshot().crew[0].score>0);
});

test('the last survivor can run out the four-minute clock without reaching full power',()=>{
  const {wait,send,read,room}=play();
  for(let i=0;i<40;i++){
    const m=read().rooms[0];
    if(m.door<2&&m.supplies)send(1,'!board');
    else if(m.supplies<4)send(1,'!search');
    wait(6000);
  }
  assert.equal(read().outcome,'blackout');
  assert.equal(read().seconds,0);
  assert.equal(room.snapshot().end,'lost');
});

test('tower late joins get a full warning and the rehearsal crowd uses the real parser',()=>{
  const {room,send,wait,flat,read}=play();
  wait(10000);
  send(2,'!join');
  assert.equal(flat(2).danger,0);
  room.control({action:'crowd',turn:0,size:99});
  assert.equal(read().rooms.length,99);
  room.control({action:'interact',turn:0});
  assert.ok(room.snapshot().turn>=97);
  wait(20000);
  assert.equal(flat(2).hp,2);
  assert.ok(flat(3).danger>0);
  assert.equal(read().attackIn,30);
});

test('opt-in Twitch bulletins give tower instructions and reveal no viewer identity',async()=>{
  const messages=[];
  const {wait,send,room}=play(2,{live:true,post:text=>messages.push(text)});
  wait(1000);
  await Promise.resolve();
  assert.match(messages[0],/!board/);
  send(1,'!me');
  assert.doesNotMatch(JSON.stringify(room.snapshot(true)),/chatter_|account-/);
  wait(21000);
  send(1,'!radio');
  await Promise.resolve();
  assert.equal(messages.length,2);
  assert.doesNotMatch(messages.join(' '),/chatter_|account-/);
});

test('quiet flats rotate out of the street attacks and wave four gives everyone a supply break',()=>{
  const {read,wait,send}=play(20);
  wait(30000);
  const quiet=read().rooms.filter(r=>!r.danger);
  assert.ok(quiet.length>=4);
  for(let n=1;n<=20;n++)send(n,'!board');
  wait(30000);
  assert.ok(quiet.some(q=>read().rooms.find(r=>r.id===q.id).danger>0));
  for(let n=1;n<=20;n++)send(n,'!board');
  wait(30000);
  assert.equal(read().wave,4);
  assert.ok(read().rooms.every(r=>!r.danger&&r.supplies>0));
});

test('repeated claws give a wounded survivor a wave to recover',()=>{
  const {send,wait,flat}=play(2);
  send(2,'!board');
  wait(60000);
  send(1,'!claw 2');
  send(2,'!board');
  wait(30000);
  assert.equal(flat(2).hp,1);
  wait(6000);
  assert.equal(flat(2).danger,0);
  send(2,'!heal');
  wait(6000);
  assert.equal(flat(2).hp,2);
});

test('a howl singles out the weakest door and a late claw is reserved for the next wave',()=>{
  const {send,wait,flat}=play(4);
  for(const n of [2,3,4])send(n,'!board');
  wait(60000);
  assert.equal(flat(3).hp,1);
  send(1,'!howl');
  for(const n of [2,3,4])send(n,'!board');
  wait(7000);
  assert.equal(flat(3).danger,2);
  send(1,'!claw 4');
  assert.equal(flat(4).danger,2);
  wait(23000);
  assert.equal(flat(1).infectedPoints,1);
  assert.equal(flat(4).danger,0);
  wait(6000);
  assert.equal(flat(4).danger,1);
});

test('leaving across a wave boundary cannot grant immunity after the lock',()=>{
  const {send,wait,flat}=play(2);
  wait(29900);
  send(1,'!leave');
  wait(6200);
  send(1,'!join');
  assert.equal(flat(1).danger,2);
  wait(23800);
  send(1,'!leave');
  wait(6200);
  send(1,'!join');
  assert.equal(flat(1).infected,true);
});

test('a returning tenant never pays to deliver supplies to a replacement occupant',()=>{
  const {send,wait,flat}=play(3);
  send(1,'!cover 2');
  send(1,'!leave');
  send(2,'!leave');
  for(const n of [4,5,1])send(n,'!join');
  wait(6000);
  assert.equal(flat(2).door,1);
  assert.equal(flat(4).supplies,3);
  assert.equal(flat(4).job,'power');
});

test('leaving just before impact cannot undo a warned fatal blow',()=>{
  const {send,wait,flat}=play(2);
  wait(59000);
  send(1,'!leave');
  wait(2000);
  send(1,'!join');
  assert.equal(flat(1).infected,true);
});

test('delayed duplicate repairs and full packs fall back to charging instead of losing a pulse',()=>{
  const {send,wait,read}=play(2);
  send(1,'!board');
  send(2,'!search');
  wait(10000);
  send(1,'!board');
  send(2,'!search');
  wait(2000);
  assert.equal(read().power,4);
});

test('a solo player can follow the forecast across ten seconds of command and stream delay',()=>{
  for(const direction of [0,1]){
    const {send,wait,read}=play(1,{random:()=>direction});
    for(let i=0;i<8&&!read().outcome;i++){
      const m=read().rooms[0];
      wait(10000);
      if(m.supplies<2)send(1,'!search');
      wait(10000);
      if(m.danger>m.door)send(1,'!board');
      wait(10000);
    }
    assert.equal(read().outcome,'sent');
  }
});

test('a hunter whose victim turns resumes hunting and receives the same points on both scoreboards',()=>{
  const {send,wait,flat,profile,room}=play(4);
  wait(60000);
  const before=profile(1).score;
  send(1,'!claw 2');
  send(4,'!heal');
  wait(6000);
  send(4,'!board');
  wait(24000);
  assert.equal(flat(2).infected,true);
  assert.equal(flat(4).infected,false);
  assert.equal(flat(1).job,'howl');
  assert.equal(flat(1).target,null);
  assert.equal(flat(1).infectedPoints,3);
  assert.equal(profile(1).score,before+3);
  assert.equal(room.snapshot().crew.find(m=>m.number===1).score,before+3);
  // Room four was hit by the other hunter and is protected for wave four.
  assert.ok(!profile(1).choices.some(c=>c.cmd==='!claw 4'));
  send(1,'!claw 4');
  assert.equal(flat(1).job,'howl');
  assert.ok(profile(1).choices.some(c=>c.cmd==='!jam 1'));
});

test('a successful jam earns exactly one hunt point even after a hunter leaves and returns',()=>{
  const {send,wait,flat,profile}=play(4);
  wait(60000);
  const before=profile(1).score;
  send(1,'!jam 1');
  wait(6000);
  send(1,'!leave');
  send(2,'!board');
  wait(6000);
  send(1,'!join');
  assert.equal(flat(1).infectedPoints,1);
  assert.equal(profile(5).score,before+1);
  wait(6000);
  assert.equal(profile(5).score,before+1);
});

test('small towers announce real rooms and channels, including on the supply drop',async()=>{
  const posts=[];
  const {send,wait}=play(2,{live:true,post:text=>posts.push(text)});
  wait(1000);
  wait(59000);
  await Promise.resolve();
  assert.match(posts.at(-1),/!claw 2\b/);
  assert.match(posts.at(-1),/!jam 1\b/);
  send(2,'!heal');
  wait(6000);
  send(2,'!board');
  wait(24000);
  await Promise.resolve();
  assert.match(posts.at(-1),/Supply drop/);
  assert.doesNotMatch(posts.at(-1),/!cover 17|!heal 17/);
});

test('orders after the lock show the next wave and stop at the last lock',()=>{
  const {send,wait,flat,profile,read,room}=play(2);
  for(let pulse=0;pulse<36;pulse++){
    const m=flat(2);
    if(m.hp<2&&m.supplies)send(2,'!heal');
    else if(m.door<2&&m.supplies)send(2,'!board');
    else if(m.supplies<4)send(2,'!search');
    wait(6000);
    if(pulse===10)assert.equal(read().huntWave,4);
  }
  assert.equal(read().wave,8);
  assert.equal(read().attackIn,24);
  assert.equal(read().huntWave,null);
  assert.equal(profile(1).choices.length,0);
  assert.ok(profile(1).personal.some(r=>r.value==='Final wave locked'));
  const before=room.snapshot().turn;
  send(1,'!jam 1');
  assert.equal(room.snapshot().turn,before);
  assert.ok(!room.snapshot().actions.some(a=>/^!(claw|jam|howl)/.test(a.cmd)));
  wait(24000);
  assert.ok(read().outcome);
});

test('a five-second chat delay allows the suggested survivor orders to win at table and crowd sizes',()=>{
  for(const count of [1,2,5,20,99])for(const direction of [0,1]){
    const s=tower.create({random:()=>direction});
    const players=Array.from({length:count},(_,i)=>({key:String(i+1),label:'chatter'+i}));
    for(const player of players)tower.join(s,player);
    for(let at=0;at<240000&&!s.outcome;at+=6000){
      const orders=players.map(player=>tower.next(s,player).cmd);
      tower.tick(s,{now:at+5000});
      players.forEach((player,i)=>{
        const cmd=tower.parse(s,orders[i],{player});
        assert.equal(cmd,orders[i]);
        assert.ok(!tower.act(s,cmd,{player}).error);
      });
      tower.tick(s,{now:at+6000});
    }
    assert.equal(s.outcome,'sent',count+' players, attack pattern '+direction);
  }
});
