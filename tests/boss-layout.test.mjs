import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layoutBoss,planBoss} from '../public/games/boss-layout.js';

const sizes=[[1920,1080],[1080,1920]];
const crowd=n=>({t:0,bells:{high:0,mid:0,low:0},seats:Array.from({length:n},(_,i)=>({
  n:i+1,label:'Fighter'+(i+1),active:i%8!==7,eliminated:i%8===7,zone:'high',launcher:'cannon'
})),flights:[],events:[]});
test('cannons cross in 240ms and solo kills have a distinct fall, landing and return',()=>{
  for(const [w,h] of sizes){
    const b=crowd(1);
    const shot={id:1,n:1,at:1000,due:3000,contactAt:2500,zone:'mid',launcher:'cannon',
      resolved:true,contact:{x:0,y:0},value:0};
    b.flights=[shot];
    const marker=t=>layoutBoss(w,h,b,t).markers[0];
    assert.equal(marker(2259).progress,0);
    assert.equal(marker(2380).progress,.5);
    assert.equal(marker(2499).death,null);
    assert.equal(marker(2500).death,0);
    assert.ok(marker(2760).y<marker(2760).landing.y);
    b.flights=[];
    b.events=[{...shot,at:3000,fatal:true}];
    assert.equal(marker(3000).y,marker(3000).landing.y);
    assert.equal(marker(3650).x,marker(3650).homeX);
    b.events[0].fatal=false;
    assert.equal(marker(3050).death,null);
  }
});
function check(frame,count){
  const {w,h,markers}=frame;
  assert.equal(markers.length,count);
  assert.equal(new Set(markers.map(p=>p.n)).size,count);
  for(const [i,p] of markers.entries()){
    assert.ok(p.x>=p.r && p.x<=w-p.r && p.y>=frame.header+p.r && p.y<=h-frame.footer-p.r,'marker outside arena '+p.n);
    for(const tag of frame.keepouts){
      assert.ok(Math.abs(p.x-tag.x)>=tag.rx+p.r||Math.abs(p.y-tag.y)>=tag.ry+p.r,'marker '+p.n+' covered by '+tag.key);
    }
    for(let j=0;j<i;j++){
      const other=markers[j];
      if(Math.abs(other.x-p.x)<other.r+p.r && Math.abs(other.y-p.y)<other.r+p.r)
        assert.fail('markers overlap '+other.n+' and '+p.n);
    }
  }
}
test('Ground formations keep every seat visible as the crowd grows, including fallen seats',()=>{
  for(const [w,h] of sizes)for(let n=1;n<=99;n++){
    const b=crowd(n);
    check(layoutBoss(w,h,b),n);
    const anchors=[],ground=[];
    planBoss({ground:(tile,tint)=>ground.push(tint),actor:(number,x,y)=>anchors.push({number,x,y})},{boss:b,viewport:{portrait:h>w,w:w/2,h:h/2}});
    assert.match(ground[0],/^#[\da-f]{6}$/iu);
    assert.deepEqual(anchors.map(p=>p.number),b.seats.map(p=>p.n));
    assert.ok(anchors.every(p=>p.x>0&&p.x<w/2&&p.y>0&&p.y<h/2));
  }
});
test('Matching room times produce matching flight phases in portrait and landscape, including a restored snapshot',()=>{
  const b=crowd(20);
  b.flights=[{id:42,n:1,at:1000,due:3000,zone:'high',launcher:'sling',body:'hook',guard:'catch',reply:'cannon',reason:'hook',value:1.5}];
  for(const [w,h] of sizes){
    b.t=1750;
    assert.equal(layoutBoss(w,h,b).markers[0].progress,0);
    b.t=2330;
    const entry=layoutBoss(w,h,b);
    const f=entry.markers[0];
    assert.equal(f.progress,.5);
    assert.ok(f.x>entry.stations[0].gunX);
    assert.ok(f.y<Math.min(entry.stations[0].gunY,entry.targets.high.y));
    b.t=2750;
    const caught=layoutBoss(w,h,b).markers[0];
    assert.equal(caught.progress,1);
    assert.equal(caught.returning,.5);
    b.t=2330;
    assert.deepEqual(layoutBoss(w,h,structuredClone(b)).markers,entry.markers);
  }
});
test('Concurrent trajectories to a single target never hide another number or lose the loader',()=>{
  const b=crowd(99);
  b.flights=Array.from({length:17},(_,i)=>({id:i,n:i+1,loader:i===0?99:null,
    at:i*121,due:i*121+2000,zone:'high',launcher:i%3?'sling':'cannon',guard:'catch',reply:'drop',value:0}));
  for(const [w,h] of sizes)for(let t=0;t<3900;t+=55)check(layoutBoss(w,h,b,t),99);
});

// Animation contract: the room's hit frame is the extension key. Arms rotate
// about the shoulder and elbow, and targets travel with the fighter in both views.
test('Warden keeps a bent elbow and fixed bone lengths from wind-up through recovery',()=>{
  const b=crowd(20);
  b.fight={active:true,facing:1,x:0,y:0,vx:0};
  for(const name of ['jab','cross','kick','heavy','sweep','air','rush','launcher','flurry','grab','super','dash']){
    b.fight.move={name,started:10,hitAt:130,activeUntil:300,endsAt:540};
    for(let t=10;t<=540;t+=10){
      const pose=layoutBoss(1920,1080,b,t).boxer;
      if(t===130)assert.equal(pose.strike,1,name);
      if(t===540)assert.equal(pose.strike,0,name);
      for(const facing of [-1,1]){
        const edge=layoutBoss(1080,1920,{...b,fight:{...b.fight,x:facing,facing}},t).boxer;
        assert.ok(edge.arms.every(({hand})=>Math.abs(edge.x-540+hand.x*edge.face*edge.k)+edge.k*84<540),name+' glove clipped');
      }
      for(const {shoulder,elbow,hand,flex} of pose.arms){
        assert.ok(flex>=20&&flex<=148,name+' elbow '+flex);
        assert.ok(Math.abs(Math.hypot(elbow.x-shoulder.x,elbow.y-shoulder.y)-104)<.01);
        assert.ok(Math.abs(Math.hypot(elbow.x-hand.x,elbow.y-hand.y)-112)<.01);
      }
    }
  }
});
test('At the arena limits, leaps and crouches keep all three bells and 99 chat numbers in frame',()=>{
  const b=crowd(99);
  b.flights=Array.from({length:14},(_,i)=>({n:i+1,id:i,at:i*125,due:i*125+2000,contactAt:i*125+1500,
    zone:['high','mid','low'][i%3],side:i%2?1:-1,launcher:'cannon',resolved:false}));
  for(const [w,h] of sizes)for(const x of [-1,1])for(const facing of [-1,1])for(const y of [0,1]){
    b.fight={active:true,x,facing,y,vx:0,crouch:y===0};
    for(let t=0;t<3500;t+=67){
      const frame=layoutBoss(w,h,b,t);
      check(frame,99);
      for(const q of Object.values(frame.targets)){
        assert.ok(q.x>20&&q.x<w-20&&q.y>frame.header+20&&q.y<h-frame.footer-20);
      }
    }
  }
});
