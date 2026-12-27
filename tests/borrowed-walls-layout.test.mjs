import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutWalls,planWalls,riderAt} from '../public/games/borrowed-walls-layout.js';
import {riderTag} from '../public/games/borrowed-walls-hud.js';
import {court} from './helpers/borrowed-walls.mjs';

const sizes=[[1920,1080],[1080,1920]];

test('all native stream sizes keep each seated horse and its number below the estate placard',()=>{
  const all=court(99).read();
  for(let count=0;count<=99;count++)for(const [width,height] of sizes){
    const w={...all,seats:all.seats.slice(0,count)};
    const map=layoutWalls(w,width,height);
    assert.deepEqual(map.seats.map(p=>p.n),w.seats.map(s=>s.n));
    for(const site of map.sites){
      const boxes=[];
      for(const p of map.seats.filter(a=>a.seat.site===site.id)){
        assert.ok(p.x>30&&p.x<width-30&&p.y<height-(map.tall?205:148));
        const c={fillText(){},fillRect(x,y,m,h){
          if(h>3)boxes.push({x,y,w:m,h});
        }};
        riderTag(c,{...p,max:width},false);
      }
      for(const [i,a] of boxes.entries()){
        assert.ok(a.x>=0&&a.x+a.w<=width);
        assert.ok(a.y>site.ly+(map.tall?38.5:32.5),[count,width,site.id,a.y]);
        for(const b of boxes.slice(i+1))assert.ok(a.x+a.w<=b.x||b.x+b.w<=a.x||a.y+a.h<=b.y||b.y+b.h<=a.y);
      }
    }
  }
});

test('a crowd can gather at one estate without losing a number or pushing past the command strip',()=>{
  for(const estate of ['keep','abbey','ford']){
    const r=court(99);
    for(const h of r.read().seats)if(h.site!==estate)r.move(h.n,'!ride '+estate);
    r.at(4000);
    for(const [w,h] of sizes){
      const m=layoutWalls(r.read(),w,h);
      assert.equal(new Set(m.seats.map(p=>p.x+','+p.y)).size,99);
      assert.ok(m.seats.every(p=>p.x>=30&&p.x<w-30&&p.y<h-(m.tall?205:148)));
    }
  }
});

test('a change of allegiance does not move the horse, and a parked rider disappears from both projections',()=>{
  const r=court(20),before=r.read();
  r.move(1,'!back fox');
  const after=r.read();
  for(const [w,h] of sizes){
    const where=s=>layoutWalls(s,w,h).seats.map(p=>[p.n,p.x,p.y]);
    assert.deepEqual(where(before),where(after));
    const actors=[],portrait=w<h;
    const viewport=portrait?{portrait,w:900,h:1600}:{portrait,w:1200,h:675};
    const walls={...after,seats:after.seats.map(s=>({...s,parked:s.n===12}))};
    planWalls({ground(){},actor:(...args)=>actors.push(args)},{walls,viewport});
    assert.deepEqual(actors.map(a=>a[0]),walls.seats.filter(p=>p.n!==12).map(p=>p.n));
    assert.ok(actors.every(([,x,y])=>x>0&&x<viewport.w&&y>0&&y<viewport.h));
  }
});

test('a four second ride crosses the valley before stopping at the new estate',()=>{
  const r=court(1);
  r.move(1,'!ride ford',3000);
  for(const size of sizes){
    const m=layoutWalls(r.read(),...size),p=m.seats[0];
    const at=t=>riderAt(m,p,t),point=t=>[at(t).x,at(t).y];
    assert.deepEqual(point(3000),m.anchors.keep.slice(2));
    assert.notDeepEqual(point(5000),point(3000));
    assert.notDeepEqual(point(5000),point(7000));
    assert.ok(at(6999).riding);
    assert.deepEqual(point(7000),[p.x,p.y]);
    assert.deepEqual(at(7000),at(12000));
    assert.equal(at(7000).riding,false);
  }
});
