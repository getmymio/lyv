// An independent timing rehearsal. Only commands drive the families, with a
// video leg, typing time and a chat leg before the next authoritative change.
import test from 'node:test';
import assert from 'node:assert/strict';
import {open,claim,advance} from '../src/games/borrowed-walls-time.mjs';
import {issue,parseOrder,totals} from '../src/games/borrowed-walls-orders.mjs';

test('all room sizes can answer every bell with five seconds of delay each way',()=>{
  for(let count=1;count<=99;count++){
    for(let seed=0;seed<9;seed++){
      const s=open({random:()=>seed/9+.001});
      const players=Array.from({length:count},(_,i)=>claim(s,String(i+1),0));
      const info='room '+count+', rotation '+seed;
      let savedPoints=0;
      for(let i=0;i<5;i++){
        const scout=5000+i*70000;
        advance(s,scout);
        assert.equal(s.raid.hit,i+1,info);
        const fronts=s.raid.fronts;
        // The scout shows counter and destination. Work on that assignment
        // until the actual demand is known. Rotate relief with each attack.
        const owners=players.slice(i).concat(players.slice(0,i));
        const dest=j=>fronts[j%fronts.length];
        advance(s,scout+5000+2000+5000);
        for(const [j,h] of owners.entries()){
          if(h.trade!==dest(j).good)
            assert.ok(!issue(s,h.n,parseOrder('!make '+dest(j).good)).error,info);
        }
        // 12s craft, then see it and respond after another round trip.
        advance(s,scout+12000+12000+5000+3000+5000);
        for(const [j,h] of owners.entries()){
          const {id,need}=dest(j);
          if(totals(s,id).committed>=need)continue;
          const sent=issue(s,h.n,parseOrder('!watch '+id));
          assert.ok(!sent.error,info+' '+sent.error);
        }
        advance(s,scout+50000);
        assert.equal(s.bolts,3,info+' bell '+(i+1));
        savedPoints+=fronts.reduce((sum,f)=>sum+f.need,0);
      }
      assert.equal(s.ending,'won',info);
      assert.equal(s.perfect,true,info);
      assert.equal(players.reduce((sum,h)=>sum+h.points,0),savedPoints,info);
      assert.ok(players.every(h=>!h.roofUsed&&h.shelf.length<=2),info);
    }
  }
});
