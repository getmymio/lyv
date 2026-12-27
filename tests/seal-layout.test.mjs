import test from 'node:test';
import assert from 'node:assert/strict';
import {sealLayout} from '../public/games/seal-layout.js';

for(const [w,h] of [[1920,1080],[1080,1920]])test('Every seal captain fits '+w+'x'+h+' even on one front',()=>{
  for(let count=1;count<=99;count++)for(const clustered of [true,false]){
    const units=Array.from({length:count},(_,i)=>({n:i+1,team:i%2,job:clustered?'guard':['guard','escort','flank'][i%3]}));
    const slots=sealLayout(w,h,units);
    assert.equal(new Set(slots.map(s=>s.n)).size,count);
    assert.deepEqual(slots,sealLayout(w,h,[...units].reverse()));
    for(const a of slots){
      assert(a.x-a.width/2>0&&a.x+a.width/2<w&&a.y-a.height>h*.1&&a.y<h*.9);
      assert(a.width>=50&&a.height>=35);
      for(const b of slots)if(b.n>a.n){
        assert(Math.abs(a.x-b.x)>=(a.width+b.width)/2||a.y-a.height>=b.y||b.y-b.height>=a.y,'Overlap '+JSON.stringify([a,b]));
      }
    }
  }
});
