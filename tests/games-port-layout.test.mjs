import test from 'node:test';
import assert from 'node:assert/strict';
import {portLayout} from '../public/games/port-layout.js';

for(const portrait of [false,true])test('Coastal circuit and nameplates fit '+(portrait?'vertical':'wide'),()=>{
  for(let n=0;n<=120;n++)for(const spread of [1,13,24]){
    const seats=Array.from({length:n},(_,i)=>({number:i+1,home:i%6,pos:i%spread}));
    const {w,h,tiles,people,hubs,top,bottom}=portLayout({seats,viewport:{portrait}});
    assert.equal(people.length,n);
    assert.equal(tiles.length,24);
    for(const [i,t] of tiles.entries()){
      const next=tiles[(i+1)%24];
      const distance=Math.abs(t.x-next.x)/t.w+Math.abs(t.y-next.y)/t.h;
      assert.ok(Math.abs(distance-1)<.001);
    }
    for(const p of people.filter(u=>!u.scale))for(const hub of hubs){
      assert.ok(Math.abs(p.x-hub.x)>98+p.tag.w/2||Math.abs(p.y-hub.y-72)>56,'Name covers '+hub.i);
    }
    const boxes=people.map(p=>p.tag);
    for(const [k,a] of boxes.entries()){
      assert.ok(a.x>=a.w/2&&a.x<=w-a.w/2&&a.y>=top+a.h/2&&a.y<=h-bottom-a.h/2);
      for(const b of boxes.slice(k+1))
        assert.ok(Math.abs(a.x-b.x)>=(a.w+b.w)/2+1||Math.abs(a.y-b.y)>=(a.h+b.h)/2+1,
          JSON.stringify({portrait,n,a,b}));
    }
  }
});
