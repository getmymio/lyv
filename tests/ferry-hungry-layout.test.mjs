import test from 'node:test';
import assert from 'node:assert/strict';
import {layoutFerry, planFerry} from '../public/games/ferry-hungry-layout.js';

import {honourCards} from '../public/games/ferry-hungry-hud.js';

test('final tickets rotate every co-leader for all three awards without losing a tie',()=>{
  const tips=Array.from({length:99},(_,i)=>i+1);
  const cards=honourCards({reason:'departure',honours:{rescues:[17],tips,partners:[2,80]}});
  assert.match(cards[0],/Rescues.*17/);
  assert.match(cards.at(-1),/partners.*02.*80/);
  const rows=cards.filter(line=>line.startsWith('Top tips'));
  assert.deepEqual(rows.flatMap(line=>line.match(/\d+/g).map(Number)),tips);
  assert.ok(rows.every(line=>line.match(/\d+/g).length<=7));
  assert.deepEqual(honourCards({reason:'stopped'}),[]);
});

const commands=['!pass 12','!pass 08B','!finish rice'];
const seats=Array.from({length:99},(_,i)=>({
  n:i+1,bank:Math.floor(i/11)%2?'east':'west',
  parked:i===3,eliminated:i===5,pan:{ingredient:'egg',burnAt:92000}
}));
const sizes=[[1920,1080],[1080,1920]];
const within=(a,b)=>a.x>=b.x-.01&&a.y>=b.y-.01&&a.x+a.w<=b.x+b.w+.01&&a.y+a.h<=b.y+b.h+.01;
const overlaps=(a,b)=>a.x<b.x+b.w&&a.x+a.w>b.x&&a.y<b.y+b.h&&a.y+a.h>b.y;

test('08.1 Both cameras retain all claims, separated heat, food and address, and the whole action strip',()=>{
  for(let n=0;n<=99;n++)for(const [w,h] of sizes){
    const ferry={seats:seats.slice(0,n),commands};
    const {stoves,banks,water,top,bottom}=layoutFerry(ferry,w,h);
    const screen={x:0,y:0,w,h};
    const zones=[top,...banks,water,bottom];
    for(const [i,zone] of zones.entries()){
      assert.ok(within(zone,screen));
      assert.ok(!zones.slice(i+1).some(other=>overlaps(zone,other)));
    }
    assert.deepEqual(stoves.map(s=>s.n),ferry.seats.map(s=>s.n));
    for(const [i,s] of stoves.entries()){
      assert.ok(within(s.bounds,banks[+(s.bank==='east')]));
      assert.equal(s.bank,ferry.seats[i].bank);
      assert.equal(s.y<water.y,s.bank==='west');
      assert.ok(s.font>=38);
      const parts=[s.labelBounds,s.heatBounds,s.foodBounds,s.chefBounds];
      for(const [j,part] of parts.entries()){
        assert.ok(within(part,s.bounds),JSON.stringify({part,s}));
        assert.ok(!parts.slice(j+1).some(other=>overlaps(part,other)),JSON.stringify({part,s}));
      }
      assert.ok(!stoves.slice(i+1).some(other=>overlaps(s.bounds,other.bounds)));
    }
    assert.deepEqual(bottom.orders.map(o=>o.cmd),commands);
    for(const [i,order] of bottom.orders.entries()){
      assert.ok(within(order,bottom)&&order.w>330);
      assert.ok(!bottom.orders.slice(i+1).some(other=>overlaps(order,other)));
    }
  }
});

test('Shared counters seat neighbours together, preserve identity and vary between evenings',()=>{
  for(const [w,h] of sizes)for(const count of [1,9,12,20,52,99]){
    const roster=seats.slice(0,count);
    const layout=(seed,crew=roster)=>layoutFerry({seats:crew,seed,commands},w,h);
    const clean=m=>m.stoves.map(s=>[s.n,s.x,s.y]);
    const initial=layout(1);
    assert.deepEqual(clean(initial),clean(layout(1,[...roster].reverse())));
    assert.notDeepEqual(clean(initial),clean(layout(773)));
    assert.equal(initial.runs.flatMap(r=>r.members).length,count);
    if(count>1)assert.ok(initial.runs.some(r=>r.members.length>1));
    assert.ok(initial.stoves.every(s=>s.pan.x>=s.bounds.x&&s.pan.x<=s.bounds.x+s.w));
  }
});

test('08.3 Harbour and atlas keep every original ID, even behind a shutter or after a leave',()=>{
  for(const [width,height] of sizes){
    const actors=[];
    const scene={viewport:{w:width/2,portrait:height>width},ferry:{seats}};
    planFerry({ground(){},actor:(...args)=>actors.push(args)},scene);
    assert.deepEqual(actors.map(a=>a[0]),seats.map(s=>s.n));
    assert.ok(actors.every(([,x,y])=>x>0&&x<width/2&&y>0&&y<height/2));
  }
});

test('a chef who sends the rice flies rice even when the recipe lists egg first',()=>{
  const seats=[{n:1,bank:'west',pan:{ingredient:'rice'}},{n:2,bank:'west',pan:{ingredient:'egg'}}];
  const flights=[{id:1,cooks:[1,2],dish:'fried rice',committedAt:9000,dueAt:15000}];
  for(const [w,h] of sizes)assert.equal(layoutFerry({seats,flights},w,h).paths[0].from.ingredient,'rice');
});

test('Every carrier uses the original booking clock even when its pier now has a slower route',()=>{
  for(const [w,h] of sizes){
    const flights=[
      {id:1,cooks:[17,8],committedAt:109999,dueAt:115999},
      {id:2,cooks:[12],committedAt:110000,dueAt:124000}
    ];
    const map=layoutFerry({seats,flights,route:{cross:12000,pantry:14000}},w,h);
    const [cross,pantry]=map.paths;
    assert.equal(cross.duration,6000);
    assert.equal(pantry.duration,14000);
    assert.equal(cross.from.n,17);
    assert.equal(cross.to.n,8);
    assert.equal(pantry.from.n,12);
    assert.equal(pantry.to,map.pantry);
  }
});
