import test from 'node:test';
import assert from 'node:assert/strict';
import {activeSettlements} from '../src/games/settlements.mjs';
import {createGameRoom} from '../src/games/room.mjs';

const g=activeSettlements.village;
function camp(n=1){
  assert.ok(g.realtime,'The active village must run on the live clock.');
  const state=g.create();
  const players=Array.from({length:n},(_,i)=>({key:String(i+1)}));
  for(const player of players)g.join(state,player);
  const say=(cmd,i=0)=>{
    const player=players[i];
    assert.ok(g.parse(state,cmd,{player}),cmd+' at '+state.now);
    const result=g.act(state,cmd,{player});
    assert.ok(!result.error,result.error);
    return result;
  };
  return {state,players,say,to:now=>g.tick(state,{now}),scene:()=>g.view(state).scene};
}

test('the first duty starts the clock, a six-second batch pays once and changing jobs redirects labor',()=>{
  const {say,to,scene,state}=camp(2);
  const first=scene();
  to(50000);
  assert.equal(scene().started,false);
  assert.equal(scene().heat,first.heat);
  assert.equal(scene().elapsed,0);
  say('!fell');say('!hunt',1);
  to(55999);
  assert.equal(scene().wood,first.wood);
  const pay=to(56000);
  assert.equal(pay.awards.length,2);
  assert.equal(scene().wood,first.wood+4);
  assert.equal(scene().meat,first.meat+2);
  assert.equal(to(56000),null);
  say('!mine');
  to(62000);
  assert.equal(scene().wood,first.wood+4);
  assert.equal(scene().coal,first.coal+2);
  assert.equal(scene().meat,first.meat+4);
  assert.equal(state.now,62000);
});

test('wind, supply loss and worker production agree across different rendering cadences',()=>{
  function run(step){
    const {say,to,scene}=camp(6);
    ['!mine','!stoke','!hunt','!cook','!fell','!tend'].forEach((cmd,i)=>say(cmd,i));
    let points=0;
    for(let t=step;t<140000;t+=step)points+=to(t)?.points||0;
    points+=to(140000)?.points||0;
    return {scene:scene(),points};
  }
  const a=run(130);
  assert.deepEqual(a,run(150000));
  assert.equal(a.scene.night,2);
  assert.equal(a.scene.storm,true);
  assert.ok(a.points>0);
});

test('timber is spent atomically and all three building paths are reachable',()=>{
  for(const building of ['walls','sled','beacon']){
    const {state,players,say,to,scene}=camp();
    const player=players[0];
    const cmd=building==='walls'?'!insulate':'!build '+building;
    assert.ok(g.act(state,cmd,{player}).error);
    for(let level=1;level<=3;level++){
      say('!fell');
      to(state.now+12000);
      if(building==='beacon'&&level===1){say('!mine');to(state.now+6000);}
      const stock=scene().wood;
      say(cmd);
      assert.equal(scene().buildings[building],level);
      assert.ok(scene().wood<stock);
    }
    const full=scene();
    assert.ok(g.act(state,cmd,{player}).error);
    assert.deepEqual(scene(),full);
  }
});

test('only a real crew can save a flare party, and a medic can keep a logger outside',()=>{
  const {say,to,state,players,scene}=camp(2);
  say('!fell');say('!tend',1);
  assert.equal(g.parse(state,'!rescue',{player:players[0]}),null);
  to(32000);
  assert.equal(scene().rescueReady,true);
  const endangered=scene().stranded;
  assert.ok(endangered>0);
  assert.ok(scene().assets[0].cold<25);
  say('!rescue',1);
  to(38000);
  assert.equal(scene().rescued,1);
  assert.equal(scene().stranded,endangered-1);
  to(50000);
  assert.equal(scene().temperature,-27);
  assert.equal(scene().storm,true);
  to(80000);
  assert.equal(scene().night,2);
  assert.equal(scene().rescueIn,32000);
});

test('exhaustion is recoverable and leaving cannot speed a batch or leave a ghost worker',()=>{
  const {say,to,state,players,scene}=camp();
  say('!mine');to(60000);
  assert.equal(scene().assets[0].action,'rest');
  assert.ok(g.orderError(state,'!hunt',players[0]));
  const returning=g.checkout(state,players[0]);
  g.leave(state,'1');
  const stock=scene().coal;
  to(64000);
  assert.equal(scene().coal,stock);
  assert.equal(scene().assets.length,0);
  const player={key:'2'};
  g.join(state,player,{returning});
  assert.equal(scene().assets[0].n,2);
  assert.ok(g.orderError(state,'!hunt',player));
  to(77000);
  assert.equal(g.orderError(state,'!hunt',player),'');
});

test('a neglected settlement signals danger before it falls, then stops time',()=>{
  const {say,to,scene}=camp();
  say('!fell');to(49000);
  assert.ok(scene().alert);
  assert.ok(scene().hope>0);
  const result=to(240000);
  assert.equal(result.end,'lost');
  const frozen=scene();
  assert.ok(frozen.elapsed<240000);
  assert.equal(frozen.hope,0);
  assert.equal(to(300000),null);
  assert.deepEqual(scene(),frozen);
});

test('a full fuel store holds production without scoring and resumes after a withdrawal',()=>{
  const {say,to,scene}=camp(2);
  say('!mine');to(18000);
  const full=scene();
  assert.equal(full.coal,full.capacity.coal);
  const waiting=to(24000);
  assert.equal(waiting.points,0);
  assert.equal(scene().coal,full.coal);
  say('!stoke',1);to(30000);
  assert.equal(scene().coal,full.coal-1);
  assert.ok(to(36000).awards.some(a=>a.key==='1'));
});

test('a cabin upgrade cannot consume the last furnace load in a cold snap',()=>{
  const {state,players,say,to,scene}=camp();
  say('!stoke');to(12000);
  say('!fell');to(18000);
  say('!rest');to(70000);
  assert.equal(scene().wood,4);
  assert.equal(scene().coal,0);
  const before=scene();
  assert.match(g.orderError(state,'!insulate',players[0]),/fuel/);
  assert.ok(g.act(state,'!insulate',{player:players[0]}).error);
  assert.deepEqual(scene(),before);
});

test('a quiet guest never raises demand and a late arrival cannot move the flare deadline',()=>{
  assert.equal(g.capacity,80);
  const {state,say,to,scene}=camp(20);
  say('!fell');to(32000);
  assert.equal(scene().stranded,1);
  const before=scene();
  say('!rescue',11);
  say('!rescue',12);
  assert.equal(scene().rescueLeft,before.rescueLeft);
  to(38000);
  assert.equal(scene().rescued,1);
  assert.equal(scene().stranded,0);
  assert.equal(scene().rescueReady,false);
  assert.equal(scene().rescueIn,74000);
});

for(const size of [1,2,5,20,50])test('everyone can cooperate through three fronts with '+size+' workers',()=>{
  const {say,to,scene,state,players}=camp(size);
  const paid=new Set();
  let result;
  for(let t=0;t<=240000;t+=6000){
    result=to(t);
    for(const a of result?.awards||[])paid.add(a.key);
    if(result?.end)break;
    for(const [i,p] of players.entries()){
      const pick=g.next(state,p);
      if(pick){
        assert.ok(g.playerChoices(state,p).some(c=>c.cmd===pick.cmd));
        say(pick.cmd,i);
      }
    }
  }
  assert.equal(result?.end,'won',JSON.stringify(g.view(state).stats));
  assert.equal(scene().elapsed,240000);
  assert.equal(paid.size,size);
  assert.ok(scene().rescued>0);
});

test('Twitch-sized bursts have personal cooldowns, a paused game keeps the same forecast and the query is read-only',()=>{
  let now=10000;
  const room=createGameRoom({clock:()=>now,live:true});
  room.control({action:'start',id:'village'});
  const say=(text,n=1)=>room.receive({provider:'twitch',name:'Volunteer'+n,authorId:'user-'+n,text,at:now});
  const read=()=>room.snapshot(true);
  assert.ok(say('!winter'));
  assert.equal(read().players,0);
  assert.match(read().help,/!fell/);
  for(let n=1;n<=50;n++)assert.ok(say('!fell',n));
  now+=799;say('!hunt');
  assert.equal(read().turn,50);
  now++;say('!hunt');
  assert.equal(read().turn,51);
  assert.equal(read().votes,0);
  room.control({action:'pause'});
  const before=read().scene;
  now+=100000;
  assert.deepEqual(read().scene,before);
  room.control({action:'resume'});
  now+=6000;
  assert.ok(read().crew.every(m=>m.score>0));
  const profile=room.profile(room.current().round,'1');
  assert.ok(profile.personal.some(x=>x.label==='Cold'));
  assert.ok(profile.shared.some(x=>x.label==='Heat'));
  assert.doesNotMatch(JSON.stringify(read()),/authorId|user-|feedback/);
});
