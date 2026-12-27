import {test} from 'node:test';
import assert from 'node:assert/strict';
import {layoutBoss,planBoss} from '../public/games/boss-layout.js';

const sizes=[[1920,1080],[1080,1920]];
const crowd=n=>({t:0,bells:{high:0,mid:0,low:0},seats:Array.from({length:n},(_,i)=>({
  n:i+1,label:'Fighter'+(i+1),active:i%8!==7,eliminated:i%8===7,zone:'high',launcher:'cannon'
})),flights:[],events:[]});
function check(frame,count){
  const {w,h,markers}=frame;
  assert.equal(markers.length,count);
  assert.equal(new Set(markers.map(p=>p.n)).size,count);
  for(const [i,p] of markers.entries()){
    assert.ok(p.x>=p.r && p.x<=w-p.r && p.y>=frame.header+p.r && p.y<=h-frame.footer-p.r,'marker outside arena '+p.n);
    for(const tag of frame.badges){
      assert.ok(Math.abs(p.x-tag.x)>=tag.rx+p.r||Math.abs(p.y-tag.y)>=tag.ry+p.r,'marker '+p.n+' covered by '+tag.key);
    }
    for(let j=0;j<i;j++){
      const other=markers[j];
      if(Math.abs(other.x-p.x)<other.r+p.r && Math.abs(other.y-p.y)<other.r+p.r)
        assert.fail('markers overlap '+other.n+' and '+p.n);
    }
  }
}
test('Bays keep every paper number visible as the crowd grows, including fallen seats',()=>{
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
    const entry=layoutBoss(w,h,b);
    const f=entry.markers[0];
    assert.equal(f.progress,.5);
    assert.ok(f.x>entry.stations[0].gunX);
    assert.ok(f.y<Math.min(entry.stations[0].gunY,entry.targets.high.y));
    b.t=2750;
    const caught=layoutBoss(w,h,b).markers[0];
    assert.equal(caught.progress,1);
    assert.equal(caught.returning,.5);
    b.t=1750;
    assert.deepEqual(layoutBoss(w,h,structuredClone(b)).markers,entry.markers);
  }
});
test('Concurrent trajectories to a single target never hide another number or lose the loader',()=>{
  const b=crowd(99);
  b.flights=Array.from({length:17},(_,i)=>({id:i,n:i+1,loader:i===0?99:null,
    at:i*121,due:i*121+2000,zone:'high',launcher:i%3?'sling':'cannon',guard:'catch',reply:'drop',value:0}));
  for(const [w,h] of sizes)for(let t=0;t<3900;t+=55)check(layoutBoss(w,h,b,t),99);
});
