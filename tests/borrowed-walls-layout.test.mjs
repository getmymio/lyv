import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutWalls,planWalls,locateWalls,journey,travelPriority} from '../public/games/borrowed-walls-layout.js';

const sizes=[[1920,1080],[1080,1920]];
const town=n=>({
  seats:Array.from({length:n},(_,i)=>({n:i+1,address:String(i+1).padStart(2,'0'),parked:i%5===1,eliminated:i===12,trade:'chain'})),
  fronts:[{id:'G2',need:8},{id:'M2',need:7},{id:'B2',need:6}].slice(0,n===0?0:n<12?1:n<45?2:3)
});
const overlap=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;

test('one town, two projections, including every street boundary',()=>{
  for(let n=0;n<=99;n++){
    const walls=town(n);
    for(const [width,height] of sizes){
      const m=layoutWalls(walls,width,height);
      assert.deepEqual(m.lots.map(p=>p.address),walls.seats.map(p=>p.address));
      assert.deepEqual(m.fronts.map(p=>[p.id,p.need]),walls.fronts.map(p=>[p.id,p.need]));
      const boxes=[...m.fronts.map(p=>p.labelBounds),...m.lots.map(p=>p.labelBounds)];
      for(const [i,b] of boxes.entries()){
        assert.ok(b.x>=0&&b.x+b.w<=width&&b.y>=m.hud.top.h&&b.y+b.h<=m.hud.bottom.y);
        assert.ok(boxes.slice(i+1).every(p=>!overlap(p,b)),JSON.stringify({n,width,i,b}));
      }
      for(const p of m.lots){
        assert.ok(p.font>=36&&p.labelBounds.w>=p.font*1.2);
        assert.ok(p.roofBounds.y>=m.wall&&p.roofBounds.y+p.roofBounds.h<=m.hud.bottom.y);
      }
      assert.deepEqual(layoutWalls({...walls,seats:[...walls.seats].reverse()},width,height).lots,m.lots);
      const actors=[];
      const portrait=width<height,w=portrait?900:1200,h=portrait?1600:675;
      planWalls({ground(){},actor:(...args)=>actors.push(args)},{walls,viewport:{portrait,w,h}});
      assert.deepEqual(actors.map(p=>p[0]),walls.seats.map(s=>s.n));
      assert.ok(actors.every(([,x,y])=>x>0&&x<w&&y>0&&y<h));
    }
  }
});

test('one safe locator links only announced targets and expires even without a snapshot',()=>{
  for(const label of ['Frost'.repeat(24),'Player 17']){
    const walls={...town(20),phase:'scout',locator:{n:17,label,until:86000,targets:['G2','B3'],stock:['chain','bread']}};
    assert.deepEqual(locateWalls(walls,80000),{n:17,label,targets:['G2']});
    assert.equal(locateWalls(walls,86000),null);
    walls.phase='rescue';
    assert.deepEqual(locateWalls(walls,80000).targets,[]);
  }
});

test('in a mass sortie, leave routine assignments on the roofs and prioritise the located guard',async()=>{
  const guard={dispatch:{kind:'watch'}};
  assert.equal(travelPriority(guard,12,6000),1);
  assert.equal(travelPriority(guard,13,6000),0);
  assert.equal(travelPriority({dispatch:{kind:'strip'}},99,6000),2);
  assert.equal(travelPriority({dispatch:{kind:'watch',favour:8}},99,6000),2);
  assert.equal(travelPriority({...guard,pulseAt:1},99,6000),3);
  assert.equal(travelPriority({...guard,pulseAt:0},99,6000),0);
  const {pennant}=await import('../public/games/borrowed-walls-layout.js');
  for(const size of sizes){
    const map=layoutWalls(town(99),...size);
    const tag=pennant(map,170,map.wall,43,22,10);
    assert.ok(tag);
    assert.equal(pennant(map,170,map.wall,43,22,10,[tag]),null);
  }
});

test('a cart follows its street in elapsed time and stops at the wall',()=>{
  for(const size of sizes){
    const map=layoutWalls(town(20),...size),leg=map.paths.find(p=>p.n===17&&p.id==='G2');
    const a=journey(leg,0),b=journey(leg,.5),c=journey(leg,1);
    assert.equal(a.x,map.lots[16].x);
    assert.notDeepEqual(b,a);assert.notDeepEqual(b,c);
    assert.equal(c.x,map.fronts[0].x);assert.equal(c.y,map.wall);
    assert.deepEqual(journey(leg,2),c);
  }
});

test('a guard leaving 12 never shows a partial number behind the roof address',async()=>{
  const {pennant}=await import('../public/games/borrowed-walls-layout.js');
  const map=layoutWalls(town(20),1920,1080);
  const leg=map.paths.find(p=>p.n===12&&p.id==='M2');
  for(let i=0;i<=80;i++){
    const {x,y}=journey(leg,i/80);
    const tag=pennant(map,x,y,48,32,44);
    assert.ok(tag);
    assert.ok(map.lots.every(p=>!overlap(p.labelBounds,tag)));
    assert.ok(map.fronts.every(p=>!overlap(p.labelBounds,tag)));
    assert.ok(tag.x>=0&&tag.x+tag.w<=map.width);
  }
});
