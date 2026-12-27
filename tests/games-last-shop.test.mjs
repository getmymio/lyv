import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';

function play(count=1,options={}){
  let now=31000;
  const room=createGameRoom({clock:()=>now,random:()=>.25,lineup:publishedGames,...options});
  room.control({action:'start',id:'lastshop',bot:!!options.live,anonymous:!!options.live});
  const send=(n,text)=>room.receive({name:'worker_'+n,text,authorId:'account-'+n,at:now,
    provider:options.live?'twitch':'local'});
  const wait=ms=>{now+=ms;room.tick();};
  const read=()=>room.snapshot(true).scene.shop;
  const me=n=>read().crew.find(m=>m.id===n);
  const profile=n=>room.profile(room.current().round,String(n));
  const station=job=>read().stations.find(m=>m.job===job);
  for(let n=1;n<=count;n++)send(n,'!join');
  return {room,send,wait,read,me,station,profile};
}

test('shop waits for the first real order and pauses the pulse and the player cooldown',()=>{
  const {room,send,wait,read,me,station}=play(0);
  wait(100000);
  for(const cmd of ['!shop','!me','!forge 2','!rush','!ward extra'])send(1,cmd);
  assert.equal(read().crew.length,0);
  assert.equal(read().seconds,198);
  send(1,'!forge');
  send(2,'!ward');
  wait(799);
  send(1,'!brew');
  assert.equal(me(1).job,'forge');
  room.control({action:'pause'});
  wait(100000);
  room.control({action:'resume'});
  wait(1);
  send(1,'!brew');
  assert.equal(me(1).job,'brew');
  assert.equal(me(2).job,'ward');
  wait(5200);
  assert.equal(station('brew').stock,5);
  assert.equal(station('ward').stock,5);
  assert.equal(read().phaseIn,36);
  assert.equal(room.snapshot().votes,0);
  assert.equal(room.snapshot().turn,3);
});

test('an earned rush follows the worker for two deliveries, with no free refill on rejoin',()=>{
  const {room,send,wait,read,me,profile,station}=play(2);
  send(1,'!forge');
  send(2,'!ward');
  wait(17500);
  send(1,'!rush');
  assert.equal(me(1).rush,0);
  wait(500);
  assert.ok(profile(1).choices.some(c=>c.cmd==='!rush'));
  send(1,'!rush');
  assert.equal(me(1).sparks,0);
  send(1,'!leave');
  send(1,'!join');
  assert.equal(me(1).rush,2);
  assert.equal(me(1).sparks,0);
  assert.equal(profile(3).score,me(1).score);
  assert.ok(profile(3).shared.some(r=>r.label==='Shields'&&r.value==='15/30'));
  wait(5000);
  send(1,'!rune');
  wait(1000);
  assert.equal(station('rune').stock,10);
  assert.equal(me(1).rush,1);
  send(1,'!brew');
  wait(6000);
  assert.equal(station('brew').stock,10);
  assert.equal(me(1).rush,0);
  assert.equal(me(1).sparks,0);
  assert.equal(room.snapshot().score,read().crew.reduce((n,m)=>n+m.score,0));
});

test('99 makers keep unique work spots, find themselves and cannot clone gear by leaving',()=>{
  const {room,send,wait,read,me}=play(100);
  assert.equal(read().crew.length,99);
  assert.equal(new Set(read().crew.map(m=>m.id)).size,99);
  wait(6000);
  send(42,'!leave');
  send(100,'!join');
  send(100,'!me');
  assert.equal(me(42).n,100);
  assert.equal(me(42).name,'worker_100');
  assert.equal(me(42).marked,true);
  assert.equal(me(42).sparks,0);
  assert.equal(room.snapshot().focus,100);
  wait(8000);
  assert.equal(me(42).marked,false);
  send(32,'!leave');
  send(42,'!join');
  assert.equal(me(32).name,'worker_42');
  assert.equal(me(32).sparks,1);
  assert.equal(me(42).name,'worker_100');
});

test('an empty shop freezes both clocks, leaving no farmable progress',()=>{
  const {send,wait,read,me}=play();
  wait(12300);
  send(1,'!leave');
  wait(300000);
  send(1,'!join');
  assert.equal(read().phaseIn,30);
  assert.equal(me(1).sparks,2);
  wait(5700);
  assert.equal(me(1).sparks,3);
});

test('a full bench banks an unused rush for a delayed change of work',()=>{
  const {send,wait,me,station}=play();
  send(1,'!forge');
  wait(18000);
  assert.equal(station('forge').stock,24);
  send(1,'!rush');
  const score=me(1).score;
  wait(11900);
  assert.equal(me(1).rush,2);
  assert.equal(me(1).score,score);
  send(1,'!ward');
  wait(100);
  assert.equal(station('ward').stock,20);
  assert.equal(me(1).rush,1);
});

test('an overdue clock applies all deliveries and attacks exactly once',()=>{
  const a=play(4),b=play(4);
  for(const game of [a,b]){
    game.send(1,'!ward');
    game.wait(18000);
    game.send(1,'!rush');
  }
  a.wait(180000);
  for(let i=0;i<180;i++)b.wait(1000);
  assert.deepEqual(a.read(),b.read());
  assert.equal(a.room.snapshot().score,b.room.snapshot().score);
  assert.equal(a.room.snapshot().plays,1);
  assert.equal(a.room.snapshot().score,a.read().crew.reduce((n,m)=>n+m.score,0));
});

test('combat orders change the next exchange even after five seconds of stream delay',()=>{
  function hit(cmd){
    const {send,wait,read}=play();
    // Cover the first forecast so live warding only blocks damage. On a
    // short order it also breaks resistance and can match the rune strike.
    send(1,'!ward');
    wait(18000);
    send(1,'!forge');
    wait(24000);
    assert.equal(read().phase,'clash');
    assert.equal(read().phaseIn,24);
    wait(5000);
    send(1,cmd);
    wait(1000);
    return read();
  }
  const ward=hit('!ward'),rune=hit('!rune'),brew=hit('!brew');
  assert.ok(ward.lastHit.blocked>0);
  assert.ok(ward.party>rune.party);
  assert.ok(brew.party>rune.party);
  assert.ok(rune.boss<ward.boss);
});

test('neglecting defense costs the raid, neglecting blades lets the boss escape, and restart clears both',()=>{
  for(const [cmd,expected] of [['!forge','fallen'],['!ward','escaped']]){
    const {room,send,wait,read}=play();
    send(1,cmd);
    wait(250000);
    assert.equal(read().outcome,expected);
    assert.equal(room.snapshot().end,'lost');
    assert.equal(read().phase,'ended');
    assert.equal(read().phaseIn,0);
    assert.ok(read().mvp);
    room.control({action:'clear'});
    room.control({action:'start',id:'lastshop'});
    assert.equal(read().outcome,null);
    assert.equal(read().crew.length,0);
    assert.equal(read().boss,100);
  }
});

test('a solo shop can kit the raid in all three rounds with time for the chat delay',()=>{
  const {room,send,wait,read,profile}=play();
  const orders=[
    ['ward','ward','ward','forge','forge','brew','rune'],
    ['rune','rune','rune','forge','forge','ward','brew'],
    ['forge','forge','forge','ward','brew','brew','rune']
  ];
  for(const [i,cycle] of orders.entries()){
    assert.equal(read().round,i+1);
    for(const job of [...cycle,'rune','forge','rune','forge']){
      wait(5000);
      send(1,'!'+job);
      wait(1000);
    }
  }
  assert.equal(read().boss,0);
  assert.equal(read().outcome,'victory');
  assert.equal(room.snapshot().end,'won');
  assert.ok(read().party>0);
  assert.equal(read().mvp.name,'worker_1');
  assert.equal(read().mvp.score,profile(1).score);
  assert.deepEqual(profile(1).choices,[]);
});

test('a favourable default bench split cannot beat the boss without an order',()=>{
  for(const size of [1,4,5,6,10,20,99]){
    const {wait,read}=play(size);
    wait(198000);
    assert.ok(['escaped','fallen'].includes(read().outcome),'idle win at '+size);
  }
});

test('the next forecast clears the last exchange and a switch keeps the previous delivery on its original bench',()=>{
  const {send,wait,read}=play(4);
  wait(6000);
  send(1,'!ward');
  const first=read().crew[0];
  assert.equal(first.job,'ward');
  assert.equal(first.deliveredJob,'forge');
  wait(42000);
  assert.ok(read().lastHit);
  wait(18000);
  assert.equal(read().round,2);
  assert.equal(read().lastHit,null);
  wait(42000);
  assert.equal(read().phase,'clash');
  assert.equal(read().lastHit,null);
});

test('the rehearsal crew can win, but even perfect gearing must face the final threat',()=>{
  for(const size of [1,2,3,5,20,99]){
    const {room,wait,read,profile,send}=play(size<20?size:0);
    function crowd(){
      if(size>=20)return room.control({action:'crowd',size,turn:room.snapshot().turn});
      for(let i=1;i<=size;i++)send(i,profile(i).personal.find(x=>x.label==='Next step').value);
    }
    if(size>=20)crowd();
    assert.equal(read().crew.length,size);
    for(let i=0;i<33&&!read().outcome;i++){
      wait(5000);
      crowd();
      wait(1000);
    }
    assert.equal(read().outcome,'victory','active crew of '+size);
    assert.equal(read().round,3,'missed final clash for '+size);
    assert.ok(read().crew.every(m=>m.score>0));
    assert.equal(read().mvp.score,Math.max(...read().crew.map(m=>m.score)));
  }
});

test('anonymous Twitch shop briefings and !me show no account keys or raw display names',async()=>{
  const posts=[];
  const {room,send,wait,me,profile}=play(2,{live:true,post:tip=>posts.push(tip)});
  for(const cmd of ['!me','!shop'])assert.ok(profile(1).choices.some(choice=>choice.cmd===cmd),cmd);
  wait(1000);
  await Promise.resolve();
  assert.match(posts[0],/!join/);
  send(1,'!me');
  assert.ok(me(1).marked);
  wait(21000);
  send(2,'!shop');
  await Promise.resolve();
  assert.equal(posts.length,2);
  assert.doesNotMatch(JSON.stringify([posts,room.snapshot(true)]),/account-|worker_/);
});

test('solo advice leaves room for five seconds of stream lag and time to type',()=>{
  for(const cadence of [6000,7000,8000,10000,12000]){
    const {send,wait,read,profile}=play();
    for(let t=0;t<198000&&!read().outcome;t+=cadence){
      const tip=profile(1).personal.find(x=>x.label==='Next step');
      assert.ok(tip?.value,'a playable command is available');
      wait(5000);
      send(1,tip.value);
      wait(cadence-5000);
    }
    assert.equal(read().outcome,'victory','orders every '+cadence+'ms');
  }
});

test('simultaneous !me requests highlight each maker with one legible callout',()=>{
  const {read,send,wait}=play(99);
  for(let i=1;i<=99;i++)send(i,'!me');
  assert.equal(read().crew.filter(m=>m.marked).length,99);
  assert.equal(read().callout,99);
  wait(8000);
  assert.equal(read().callout,null);
});


test('solo hints forecast a pending delivery without giving away a free order',()=>{
  const {send,wait,read,profile}=play();
  wait(12000);
  send(1,'!ward');
  wait(7000);
  const before=read();
  assert.equal(before.solo.cmd,'!rune');
  assert.equal(profile(1).personal.find(x=>x.label==='Next step').value,before.solo.cmd);
  assert.deepEqual(read(),before);
  assert.equal(before.stations[1].stock,10);
  wait(5000);
  assert.equal(read().stations[1].stock,20);
  send(2,'!join');
  assert.equal(read().solo,null);
});
