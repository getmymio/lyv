import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fighter,input,step,fightView} from '../src/games/boss-fight.mjs';
import {boxerPose} from '../public/games/boss-boxer.js';
import {playbackTime} from '../public/games/boss-stage.js';
import {layoutBoss} from '../public/games/boss-layout.js';
import {bloodFloor} from '../public/games/boss-blood.js';

test('between room updates the fighter tracks actual ground travel and both halves of a jump',()=>{
  for(const tall of [false,true])for(const sign of [-1,1]){
    const f=fighter(),key=sign===1?'right':'left';
    input(f,{held:[key],press:key});
    step(f,20);
    for(const at of [20,80,420,799]){
      if(at===80)input(f,{held:[key,'up'],press:'up'});
      step(f,at);
      const b={t:at,fight:fightView(f)};
      const predicted=boxerPose(b,at+19,tall);
      step(f,at+19);
      const actual=boxerPose({t:at+19,fight:fightView(f)},at+19,tall);
      assert.ok(Math.abs(predicted.x-actual.x)<1e-6);
      assert.ok(Math.abs(predicted.y-actual.y)<1e-6);
    }
  }
});

test('prediction stops at the arena edge, on rollback and after one missing snapshot',()=>{
  const b={t:200,fight:{x:.2,vx:2,y:.75,jumpAt:10,jumpMs:760}};
  const pick=(t,still=false)=>boxerPose(b,t,false,still);
  const anchor=pick(200);
  assert.equal(pick(60).x,anchor.x);
  assert.equal(pick(60).jump,anchor.jump);
  assert.equal(pick(240,true).x,anchor.x);
  assert.equal(pick(4950).x,pick(245).x);
  assert.equal(pick(4950).jump,pick(245).jump);
  b.fight.x=.999;
  assert.equal(pick(245).x,960+142);
  Object.assign(b.fight,{x:-.999,vx:-2,jumpMs:0});
  assert.equal(pick(245).x,960-142);
  assert.equal(pick(245).jump,.75);
  Object.assign(b.fight,{vx:Infinity,x:NaN,y:NaN});
  assert.ok(Number.isFinite(pick(245).x)&&Number.isFinite(pick(245).y));
});

test('live render time never rewinds on jitter and the final landing outlasts the buzzer',()=>{
  const b={t:179950,started:true};
  assert.equal(playbackTime(b,'open',18,179972),179972);
  assert.equal(playbackTime(b,'open',75),180000);
  assert.equal(playbackTime(b,'open',-15),b.t);
  assert.equal(playbackTime(b,'paused',30),b.t);
  assert.equal(playbackTime(b,'ended',30),b.t);
  Object.assign(b,{t:180000,ending:'lost',fight:{active:true,vx:2,x:.1,y:1,jumpAt:179620,jumpMs:760,guard:true},
    seats:[{n:1,eliminated:true}],events:[{id:2,n:1,at:180000,value:0,fatal:true,out:true,contactAt:179500,
      body:'hook',launcher:'cannon',zone:'mid',side:-1,contact:{x:0,y:0}}]});
  assert.equal(playbackTime(b,'ended',85),180085);
  const end=playbackTime(b,'ended',30000);
  assert.equal(end,180900);
  assert.equal(b.t,180000);
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const landing=layoutBoss(w,h,b,180085),finish=layoutBoss(w,h,b,end);
    assert.equal(landing.markers[0].death,585);
    const settled=layoutBoss(w,h,b,180300).markers[0];
    assert.equal(finish.markers[0].x,settled.x);
    assert.equal(finish.markers[0].y,settled.y);
    assert.equal(finish.markers[0].size,settled.size);
    assert.equal(finish.boxer.x,landing.boxer.x);
    assert.equal(finish.boxer.jump,0);
    assert.ok(finish.boxer.win&&!finish.boxer.block&&!finish.boxer.stride);
    let marks=0;
    const ctx=new Proxy({ellipse(){marks++;}},{get:(c,k)=>c[k]??(()=>{})});
    bloodFloor(ctx,finish,b);
    assert.ok(marks>0,'final floor marks vanished');
    marks=0;
    bloodFloor(ctx,finish,{...b,events:[]});
    assert.ok(marks>0,'final landing stain vanished');
  }
});
