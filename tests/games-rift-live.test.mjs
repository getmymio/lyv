import {test} from 'node:test';
import assert from 'node:assert/strict';
import {rift,orderIssue} from '../src/games/rift.mjs';
import {actionMs} from '../src/games/live-time.mjs';

function match(size=2,seed=.51){
  const game=rift.create({realtime:true,now:0,random:()=>seed});
  const players=Array.from({length:size},(_,i)=>({key:String(i+1)}));
  players.forEach(p=>rift.join(game,p));
  const scene=()=>rift.view(game).scene;
  const tick=now=>rift.tick(game,{now});
  const send=(seat,cmd,now=game.now)=>{
    tick(now);
    const ctx={player:players[seat-1],now};
    return rift.validPersonal(game,cmd)?rift.personal(game,cmd,ctx):rift.act(game,cmd,ctx);
  };
  const play=(...args)=>{
    const result=send(...args);
    assert.equal(result.error,undefined,args.join(' ')+' '+result.error);
    assert.equal(result.delay,undefined);
    return result;
  };
  const hero=n=>game.members[n-1];
  return {game,scene,tick,play,send,hero,players};
}

test('live actions land immediately, do not advance the match clock and retain independent effects',()=>{
  const {game,scene,tick,play,hero}=match();
  assert.ok(rift.realtime&&game.realtime&&scene().realtime);
  assert.equal(rift.view(game).seconds,0);
  assert.equal(tick(30000),null);
  assert.equal(scene().remainingMs,120000);
  const result=play(1,'!push');
  assert.equal(result.awards.length,1);
  assert.equal(result.awards[0].key,'1');
  assert.equal(result.awards[0].points,result.points);
  const before=structuredClone(scene());
  assert.equal(before.front[0],1);
  assert.equal(before.round,0);
  assert.equal(hero(2).hp,2);
  assert.equal(hero(1).mana,2);
  assert.deepEqual(before.recent[0].hits,[{target:2,damage:2}]);
  assert.equal(before.recent[0].reactions[0].afterHp,2);
  play(2,'!cut');
  assert.equal(scene().recent.length,2);
  assert.equal(hero(1).hp,2);
  assert.equal(scene().pressure[1][0],8);
  assert.equal(scene().combat.seq,2);
  assert.equal(scene().combat.at,30000);
  assert.equal(scene().combat.orders[0].number,2);
  assert.equal(scene().combat.orders[1].action,'hit');
  assert.equal(scene().recent[0].seq,1);
  assert.equal(scene().front[0],1);
  assert.equal(tick(30000+actionMs-1),null);
  assert.equal(scene().recent.length,2);
  assert.ok(tick(30000+actionMs));
  assert.equal(scene().recent.length,0);
  assert.equal(before.people[0].hp,4);
  assert.equal(scene().round,0);
  assert.ok(tick(31000));
  assert.equal(rift.view(game).stats[0],'Live · 1:59');
  assert.doesNotMatch(JSON.stringify(rift.stats(game,{key:'1'})),/wave/i);
});

test('a repeated push at 800ms still hits and recharges, but lane travel and sieges need 1600ms',()=>{
  const {game,scene,send,play,hero}=match();
  play(1,'!push top',0);
  play(1,'!push',800);
  assert.equal(hero(1).mana,3);
  assert.equal(scene().front[0],1);
  assert.equal(scene().recent[0].reactions[0].ko,true);
  assert.equal(scene().recent[0].reactions[0].afterHp,0);
  assert.ok(hero(2).recovering);
  assert.equal(hero(2).hp,4);
  assert.match(hero(1).last,/settling/i);
  play(1,'!push',1600);
  assert.equal(scene().front[0],2);
  assert.equal(scene().readyAt[0],3200);
  assert.ok(send(1,'!push',2400).error);
  assert.match(send(1,'!siege',2400).error,/ready/i);
  assert.equal(hero(1).mana,4);
  assert.equal(game.towers[1][0],3);
  play(1,'!siege',3200);
  assert.equal(game.towers[1][0],1);
  assert.equal(game.core[1],10);
  assert.equal(hero(1).mana,2);
  assert.ok(send(1,'!siege top',4000).error);
  play(1,'!siege',4800);
  assert.equal(game.towers[1][0],0);
  assert.equal(game.core[1],10);
  assert.equal(hero(1).mana,0);
});

test('ward and recovery windows expire on their clocks, unaffected by other players or a rotation',()=>{
  const {play,send,hero,scene,tick}=match(4);
  play(2,'!push',0);
  assert.ok(send(2,'!class medic',900).error);
  play(2,'!ward top',1500);
  play(1,'!push',4000);
  play(1,'!push',4800);
  assert.ok(hero(2).recovering);
  play(2,'!class medic',4900);
  assert.equal(hero(2).hp,3);
  for(const n of [3,4])play(n,'!cut bot',4900);
  assert.ok(hero(2).recovering);
  tick(6000);
  assert.equal(scene().wave,2);
  assert.equal(scene().wards[1][0],1);
  assert.ok(send(2,'!ward',7000).error);
  tick(7199);
  assert.ok(hero(2).recovering);
  tick(7200);
  assert.equal(hero(2).recovering,false);
  assert.ok(send(2,'!class shade',7200).error);
  tick(7500);
  assert.equal(scene().wards[1][0],0);
  play(2,'!ward bot',7500);
  assert.equal(scene().wards[1][2],1);
});

test('guard and ambush windows can cover a teammate at a gate, while a ward spots and blunts',()=>{
  for(const [support,ward,status,damage] of [
    ['!guard top',false,'guarded',2],['!gank top',false,'jammed',2],['!gank top',true,'fired',1]
  ]){
    const {game,play,scene,hero}=match(4);
    game.front[0]=2;hero(1).mana=3;
    if(ward)play(2,'!ward top');
    play(3,support,0);
    assert.equal(game.towers[1][0],3);
    assert.equal(scene().recent[0].spotted,ward);
    play(1,'!siege',800);
    assert.equal(scene().combat.lanes[0].turret.status,status);
    assert.equal(scene().combat.lanes[0].gate,damage);
    assert.equal(hero(1).hp,ward?3:4);
    assert.equal(hero(1).mana,1);
  }
});

test('live Barrage only breaches on a deployed home lane and extra commands never rotate seats',()=>{
  const {game,scene,hero,play,tick}=match(20);
  game.front[0]=2;
  const initial=scene().active;
  for(const seat of [3,19,1]){
    play(seat,'!class artificer',0);
    hero(seat).mana=2;
    play(seat,'!skill top',800);
    assert.equal(game.towers[1][0],seat===1?1:3);
  }
  for(let i=2;i<=20;i++)if(i!==3&&i!==19)play(i,'!guard bot',800);
  assert.equal(scene().recent.length,20);
  assert.deepEqual(scene().active,initial);
  assert.equal(scene().wave,1);
  assert.equal(scene().round,0);
  assert.equal(scene().remainingMs,120000);
  tick(6799);
  assert.deepEqual(scene().active,initial);
  tick(6800);
  assert.equal(scene().wave,2);
  assert.notDeepEqual(scene().active,initial);
});

test('claims and hunts take effect immediately with one contribution retained across combat and rotation',()=>{
  const {game,play,scene,tick}=match(4);
  play(1,'!claim top');
  assert.equal(game.posts[0].team,0);
  assert.equal(game.posts[0].until,6000);
  play(1,'!claim top',800);
  play(1,'!claim top',1600);
  assert.equal(scene().claims[0][0],4);
  assert.equal(game.posts[0].until,7600);
  play(2,'!claim top',1600);
  assert.equal(game.posts[0].team,-1);
  play(3,'!claim mid',1600);
  assert.equal(game.posts[1].team,0);
  play(4,'!hunt bot',1600);
  assert.equal(game.guardian,1);
  assert.equal(game.dragon,2);
  assert.equal(game.front[2],-1);
  play(3,'!push mid',2400);
  assert.equal(scene().combat.lanes[1].postBonus,4);
  play(4,'!hunt bot',4000);
  assert.equal(game.front[2],-1);
  tick(6000);
  assert.deepEqual(game.posts[0],{team:-1,turns:0});
  assert.deepEqual(game.posts[1],{team:0,turns:1,until:7600});
  assert.equal(game.guardian,1);
  assert.equal(game.dragon,2);
  assert.equal(game.front[2],-1);
  tick(7600);
  assert.equal(game.posts[1].team,-1);
  assert.equal(game.guardian,1);
  tick(10000);
  assert.equal(game.guardian,-1);
  tick(12000);
  assert.equal(scene().spark,1);
  assert.equal(game.front[2],-1);
});

test('changing objectives withdraws the old contribution, and passive recounts never move a front or hit a gate',()=>{
  const {play,game,scene,tick}=match(4);
  play(1,'!hunt top');
  assert.equal(game.front[0],1);
  play(2,'!hunt bot',800);
  assert.equal(game.guardian,-1);
  assert.deepEqual(scene().roost,[4,4]);
  tick(6000);
  assert.equal(game.guardian,1);
  assert.equal(game.front[2],0);
  play(2,'!claim mid',6100);
  assert.equal(game.guardian,-1);
  assert.deepEqual(scene().roost,[0,0]);
  assert.equal(game.posts[1].team,1);
  game.front[2]=-2;
  play(2,'!hunt bot',7000);
  assert.equal(game.posts[1].team,-1);
  assert.equal(game.guardian,1);
  assert.equal(game.towers[0][2],3);
  play(2,'!hunt mid',9000);
  assert.equal(game.dragon,1);
  assert.equal(game.front[1],0);
});

test('solo actions follow the clock, remain legal and cannot multiply when snapshots are polled',()=>{
  const {game,scene,play,tick}=match(1,.01);
  assert.equal(tick(5000),null);
  assert.ok(scene().cpu);
  play(1,'!guard mid',5000);
  play(1,'!claim bot',5800);
  assert.equal(game.seq,2);
  tick(6599);
  assert.equal(game.seq,2);
  for(let n=1;n<=12;n++){
    const now=5000+n*1600;
    const forecast=scene().cpu;
    assert.equal(orderIssue(game,{...forecast,active:true,lane:forecast.fromLane},forecast.action,forecast.lane),'');
    tick(now);
    assert.equal(scene().combat.orders[0].number,0);
    assert.equal(game.seq,n+2);
    assert.equal(tick(now),null);
    assert.equal(tick(now-1),null);
    assert.equal(game.seq,n+2);
  }
});

test('the match clock ends after two minutes, and large time steps match incremental polling',()=>{
  const a=match(),b=match();
  for(const f of [a,b]){
    f.play(1,'!push',7000);
    f.play(2,'!guard bot',7000);
  }
  for(let t=7000;t<127000;t+=137)assert.ok(!a.tick(t)?.end);
  const end=a.tick(127000),caughtUp=b.tick(127000);
  assert.equal(end.end,'won');
  assert.deepEqual(end.winners,['1']);
  assert.deepEqual(end,caughtUp);
  assert.deepEqual(a.scene(),b.scene());
  assert.equal(a.scene().remainingMs,0);
  assert.equal(a.tick(180000),null);
  assert.ok(a.send(1,'!guard',180000).error);
});

test('historical batch simulations keep their original simultaneous results',()=>{
  const s=rift.create({random:()=>.42});
  const players=[{key:'1'},{key:'2'}];
  players.forEach(p=>rift.join(s,p));
  const responses=players.map(player=>({player,cmd:'!push'}));
  const r=rift.act(s,'!push',{responses});
  assert.equal(rift.view(s).seconds,18);
  assert.equal(r.delay,2.7);
  assert.equal(s.round,1);
  assert.deepEqual(s.front,[0,0,0]);
  assert.deepEqual(s.members.map(m=>m.hp),[2,2]);
  assert.equal(rift.tick(s,{now:150000}),null);
});
