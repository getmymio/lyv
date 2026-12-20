import test from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/mysteries.mjs';
import {scenes} from '../public/games/mysteries.js';
import {design} from '../public/games/atlas.js';

// Reconstruct solutions exclusively from public hints. No access to the server stencil.
const linePool=Array.from({length:1024},(_,n)=>{
  const bits=n.toString(2).padStart(10,'0');
  return {bits:[...bits].map(Number),run:bits.split('0').filter(Boolean).map(t=>t.length).join(' ')||'0'};
});
function decode(v){
  if(!v.rows)return v.desks.map(d=>Number(d.seal!==v.seal||d.expires<v.day||Math.abs(d.claim-d.weight)>v.tolerance));
  const board=v.rows.flatMap((run,j)=>{
    const options=linePool.filter(q=>q.run===run&&q.bits.every((b,i)=>v.marks[10*j+i]<0||v.marks[10*j+i]===b));
    assert.equal(options.length,1);
    return options[0].bits;
  });
  assert.equal(new Set(v.desks.map(d=>d.cell)).size,v.desks.length);
  return v.desks.map(d=>{
    assert.equal(v.marks[d.cell],-1);
    return 1-board[d.cell];
  });
}
for(const [id,g] of Object.entries(games)){
  test(id+' · every ruling can be made from broadcast clues at 1, 20 and 50 seats',()=>{
    for(const size of [1,20,50])for(const solve of [true,false]){
      const s=g.create({random:()=>.125});
      const players=Array.from({length:size},(_,i)=>({key:'internal-'+i,label:'G'+i}));
      players.forEach(p=>g.join(s,p));
      let result;
      for(let step=0;step<14;step++){
        const v=g.view(s);
        assert.doesNotMatch(JSON.stringify(v),/internal-|answer|seed|solution/);
        const answers=decode(v.scene);
        const responses=players.map((player,i)=>{
          const cmd=v.choices[solve?answers[i]:1-answers[i]].cmd;
          assert.ok(g.personal(s,g.interactions[step%2],{player}).note);
          return {player,cmd};
        });
        result=g.act(s,responses[0].cmd,{player:players[0],responses:responses.reverse()});
        assert.equal(result.awards.length,size);
        assert.ok(result.awards.every(a=>solve?a.points>0:a.points===0));
      }
      assert.equal(result.end,solve?'won':'lost');
      assert.equal(g.view(s).choices.length,0);
    }
  });
  test(id+' · no duplicate awards and all active desks in frame',()=>{
    const s=g.create();
    const crew=Array.from({length:50},(_,i)=>({key:String(i+1),label:'Guest',number:i+1}));
    crew.forEach(p=>g.join(s,p));
    const v=g.view(s);
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const world=design(scenes[id],{...v.scene,crew,viewport,focus:32});
      assert.equal(new Set(world.units.map(u=>u.n)).size,50);
      for(const op of [...world.units,...world.tags]){
        assert.ok(op.x>=0&&op.x<=viewport.w&&op.y>34&&op.y<viewport.h-40);
      }
    }
    const entry={player:crew[0],cmd:v.choices[0].cmd};
    const result=g.act(s,entry.cmd,{...entry,responses:[entry,entry]});
    assert.equal(result.awards.length,1);
  });
}
