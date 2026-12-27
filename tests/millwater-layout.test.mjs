import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutMillwater} from '../public/games/millwater-layout.js';
import {paintHud,placeLabels} from '../public/games/millwater-hud.js';

const load = count=>({seats:Array.from({length:count},(_,i)=>({
  n:i+1,address:String.fromCharCode(65+(i<90?Math.floor(i/10):i-90))+(i<90?i%10+1:11)
}))});
const overlap = (a,b)=>a.x<b.x+b.w && b.x<a.x+a.w && a.y<b.y+b.h && b.y<a.y+a.h;

test('both native Millwater projections keep every roof and label on city land, clear of the HUD',()=>{
  for(const seed of [0,1,2])for(let i=1;i<=99;i++){
    const model={...load(i),seed};
    for(const [w,h] of [[1920,1080],[1080,1920]]){
      const map=layoutMillwater(model,w,h);
      assert.deepEqual(map.lots.map(p=>p.address),model.seats.map(p=>p.address));
      assert.equal(new Set(map.lots.map(p=>p.n)).size,i);
      for(const p of map.lots){
        assert.ok(p.x-p.cw*.45>map.bank(p.y),p.address+' too close to the river');
        for(const b of [p.roofBounds,p.labelBounds]){
          assert.ok(b.x>=0 && b.y>=0 && b.x+b.w<=w && b.y+b.h<=h,p.address);
          assert.ok(!overlap(b,map.hud.top) && !overlap(b,map.hud.bottom),p.address);
        }
        for(const q of map.lots){
          if(p!==q)assert.ok(!overlap(p.labelBounds,q.labelBounds) && !overlap(p.roofBounds,q.roofBounds),p.address+' and '+q.address);
        }
      }
    }
  }
});

test('shared streets follow the bank, vary by seed and stay fixed when a shop changes',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]])for(const n of [1,20,50,99]){
    const s={...load(n),seed:1},m=layoutMillwater(s,w,h);
    assert.equal(m.sites.length,m.wards.length*12);
    assert.equal(new Set(m.sites.map(p=>p.address)).size,m.sites.length);
    assert.ok(m.streets.some(r=>r.points.length>10 && Math.max(...r.points.map(v=>v.y))-Math.min(...r.points.map(v=>v.y))>12));
    assert.ok(m.lots.every(p=>p.x-p.cw*.4>m.bank(p.y)));
    const positions=map=>map.lots.map(p=>[p.address,p.x,p.y,p.slot]);
    s.seats[0].business='works';
    assert.deepEqual(positions(layoutMillwater(s,w,h)),positions(m));
    assert.notDeepEqual(positions(layoutMillwater({...s,seed:2},w,h)),positions(m));
  }
});

test('room reorder, parking and late infill preserve identity and in-ward position',()=>{
  for(const count of [1,10,11,20,21,90,91,99]){
    const s=load(count),before=layoutMillwater(s,1920,1080).lots;
    const reverse=layoutMillwater({seats:[...s.seats].reverse()},1920,1080);
    assert.deepEqual(reverse.lots.map(p=>[p.n,p.x,p.y]),before.map(p=>[p.n,p.x,p.y]));
    const tall=layoutMillwater(load(99),1080,1920);
    for(const b of before)assert.equal(tall.lots[b.n-1].slot,b.slot);
  }
  assert.equal(layoutMillwater(load(0),1920,1080).lots.length,0);
});

test('muted viewers can identify a fault, the current job, the forecast and gold in both projections',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const model=load(99),map=layoutMillwater(model,w,h);
    const texts=[],bolts=[],noop=()=>{};
    const d={c:{stroke:noop},local:(x,y,s,draw)=>draw(),text:v=>texts.push(v),bolt:()=>bolts.push(1),
      box:noop,shade:noop,wheel:noop,oval:noop,line:noop};
    const lots=new Map(model.seats.map(p=>[p.n,p])),names=new Map([[99,'Public name']]);
    const last=lots.get(99);
    Object.assign(last,{missing:'power',job:{cmd:'!upgrade',start:1100,end:16100}});
    const city={...model,started:true,lit:197,target:198,required:36,spans:35,commands:['!me','!upgrade']};
    placeLabels(d,map,lots,names,99,2100,true);
    paintHud(d,map,city,lots,names,99,'open',2100,false);
    assert.deepEqual(bolts,[1]);
    assert.ok(texts.includes('I11')&&texts.includes('Ward I · Power low'));
    assert.ok(texts.some(text=>text.includes('Public name')&&text.includes('!upgrade')));
    assert.ok(texts.includes('5:58'));
    texts.length=0;
    Object.assign(last,{missing:null,job:null,queued:'!floor 2',funded:false});
    paintHud(d,map,city,lots,names,99,'open',310000,false);
    assert.ok(texts.some(text=>text.includes('Check in 0:35')));
    assert.ok(texts.some(text=>text.includes('waiting for credits')));
    Object.assign(last,{queued:null,bond:true,paymentLate:true});
    paintHud(d,map,city,lots,names,99,'open',295000,false);
    assert.ok(texts.some(text=>text.includes('!settle')&&text.includes('0:20')));
    Object.assign(last,{bond:false,paymentLate:false,gold:true});
    Object.assign(city,{ending:'won',lit:200,spans:36,awards:[{n:99,title:'Track builder',value:8}]});
    placeLabels(d,map,lots,names,null,360000,true);
    paintHud(d,map,city,lots,names,null,'ended',360000,false);
    assert.ok(texts.some(text=>text.includes('Track builder')&&text.includes('8')));
    assert.ok(texts.some(text=>text.includes('Gold')));
  }
});
