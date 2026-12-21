import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {createLiveClock} from '../src/games/live-time.mjs';
import {design,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';
import {broadcastScene} from '../public/games/stage.js';

function start(id,pace='normal',live=true){
  let now=1000;
  const room=createGameRoom({clock:()=>now,live,random:()=>.33});
  const control=action=>room.control({action});
  room.control({action:'start',id,pace});
  const say=(n,text,at=now)=>room.receive({text,provider:'twitch',channelId:'c',authorId:'a'+n,name:'P'+n,at});
  const view=()=>room.snapshot(true);
  const profile=n=>room.profile(room.current().round,String(n));
  const pass=ms=>{now+=ms;room.tick()};
  return {say,view,control,pass,profile};
}
test('practice clock pauses precisely and ignores repeated pause or resume',()=>{
  let t=250;
  const clock=createLiveClock(()=>t);
  clock.commit('a');t+=400;
  clock.pause();t+=5000;clock.pause();
  assert.equal(clock.remaining('a'),400);
  clock.resume();t+=399;clock.resume();
  assert.equal(clock.remaining('a'),1);
  t++;assert.equal(clock.remaining('a'),0);
});
for(const id of ['rift','climber']){
  const move=id==='rift'?'!push':'!hop',gear=id==='rift'?'!guard':'!spikes';
  for(const pace of ['normal','relaxed','manual'])test(id+' accepts commands immediately at 800 ms with '+pace+' host settings',()=>{
    const {say,pass,view,profile}=start(id,pace,pace!=='manual');
    say(1,'!join');say(2,'!join');
    say(1,'!not-an-action');say(1,move);
    const v=view();
    assert.equal(v.realtime,true);assert.equal(v.cooldownMs,800);
    assert.equal(v.seconds,0);assert.equal(v.votes,0);assert.equal(v.remaining,null);
    assert.equal(v.queued,0);assert.equal(v.animating,false);
    assert.equal(v.turn,1);
    if(id==='rift')assert.equal(v.scene.heroes.find(h=>h.n===1).mode,'push');
    else assert.ok(v.crew.find(p=>p.number===1).score>0);
    assert.equal(v.score,profile(1).score);
    assert.equal(profile(1).cooldownMs,800);
    say(2,move);assert.equal(view().turn,2);
    pass(799);say(1,gear,50000);say(2,move);
    assert.equal(view().turn,2);
    say(1,'!score');say(1,'!join');
    pass(1);
    assert.equal(view().turn,2,'early commands must not be queued');
    say(1,gear);say(2,move);assert.equal(view().turn,4);
    pass(799);say(1,move);assert.equal(view().turn,4);
    pass(1);say(1,id==='rift'?'!siege':'!push 1');
    say(1,move);assert.equal(view().turn,5,'invalid action spent the cooldown');
    assert.doesNotMatch(JSON.stringify(profile(1)),/Locked in/);
  });

  test(id+' freezes gameplay and personal cooldowns on pause and preserves cooldown across rejoin',()=>{
    const {say,pass,view,control}=start(id);
    say(1,move);pass(350);
    say(1,'!leave');say(1,'!join');say(1,move);
    assert.equal(view().turn,1);
    control('pause');const paused=view();pass(130000);say(1,move);
    assert.deepEqual(view().scene,paused.scene);
    control('resume');pass(449);say(1,move);assert.equal(view().turn,1);
    pass(1);say(1,move);assert.equal(view().turn,2);
    assert.equal(view().phase,'open');
  });

  test(id+' publishes independent overlapping actions to both cameras',()=>{
    const {say,pass,view}=start(id);
    for(let i=1;i<=20;i++)say(i,'!join');
    say(1,id==='rift'?'!guard':'!vault');pass(200);say(2,id==='rift'?'!guard':move);
    const v=view();
    const events=id==='rift'?v.scene.events.filter(e=>e.kind==='guard'&&e.from.id===e.to.id):v.scene.replay.events;
    assert.deepEqual(events.map(e=>e.at),[0,200]);
    for(const portrait of [false,true]){
      const plan=design(scenes[id],broadcastScene(v,portrait));
      assert.equal(plan.units.length,20);
      assert.doesNotMatch(names(plan),/NaN|undefined/);
      if(id==='rift')assert.deepEqual(plan.encounter.events.filter(e=>e.kind==='guard'&&e.from.id===e.to.id).map(e=>e.at),[0,200]);
      else assert.equal(plan.encounter.replay.events.length,2);
    }
    pass(800);
    const s=view().scene;
    assert.ok(id==='rift'?!s.events.some(e=>e.kind==='guard'):!s.replay);
  });
}

test('shoves, brace, dodge and protection use the clock even with a busy chat',()=>{
  const {say,pass,view}=start('climber');
  for(let n=1;n<=20;n++)say(n,'!join');
  const unit=n=>view().scene.units.find(m=>m.n===n);
  say(1,'!vault left');say(3,'!vault left');pass(800);
  say(3,'!brace');say(1,'!push 3');
  assert.equal(unit(1).level,1);assert.ok(unit(1).protected);
  assert.equal(unit(3).level,2);assert.ok(unit(3).braced);
  for(let i=4;i<=20;i++)say(i,'!hop');
  assert.ok(unit(1).protected);assert.ok(unit(3).braced);
  pass(800);say(1,'!rest');pass(799);assert.ok(unit(1).protected);pass(1);
  assert.ok(!unit(1).protected&&!unit(3).braced);
  say(1,'!push 3');assert.equal(unit(3).level,1);
  say(2,'!turn');assert.ok(unit(2).dodging);
  say(5,'!push 2');assert.equal(view().scene.replay.events.find(e=>e.n===5).pushResult,'dodged');
  pass(800);assert.ok(!unit(2).dodging);
});

test('the climb has no global move limit and the first summit ends it immediately',()=>{
  const {say,pass,view}=start('climber');
  for(let i=1;i<=50;i++)say(i,'!rest');
  assert.equal(view().turn,50);
  assert.equal(view().phase,'open');
  pass(800);say(1,'!spikes');
  for(let i=0;i<28&&!view().end;i++){pass(800);say(1,'!hop');}
  assert.equal(view().end,'won');assert.equal(view().scene.high,28);
  assert.equal(view().scene.units.length,1);
});
