import {test} from 'node:test';
import assert from 'node:assert/strict';
import {shopLayout,roles} from '../public/games/last-shop-layout.js';

for(const [w,h] of [[1920,1080],[1080,1920]]){
  test('shop floor fits every worker including a rush on one counter at '+w,()=>{
    for(const n of [0,1,4,8,20,21,24,25,44,48,49,60,61,63,64,65,80,99]){
      for(const skew of [true,false]){
        const crew=Array.from({length:n},(_,i)=>({id:i+1,job:roles[skew?0:i%4]}));
        const slots=shopLayout(w,h,crew);
        assert.equal(slots.length,n);
        assert.deepEqual(slots,shopLayout(w,h,crew.toReversed()));
        for(const a of slots){
          assert.ok(a.x>0&&a.x<w&&a.y>a.h+22&&a.y<h*.865);
          assert.ok(a.h<=46&&a.h>=22);
          if(h>w){
            assert.ok(a.x-a.w/2>217&&a.x+a.w/2<w-217,'Leave room for corner signs');
            assert.ok(a.y-a.h-24>h*.214+41,'Clear the gate formation');
            assert.ok(a.y<h*.475||a.y-a.h-24>h*.526+41,'Clear both sides of the sun seal');
          }
          for(const b of slots){
            if(a.id===b.id)continue;
            assert.ok(Math.abs(a.x-b.x)>=a.w-1||Math.abs(a.y-b.y)>=a.h+16,
              JSON.stringify({n,a,b}));
          }
        }
      }
    }
  });
}
