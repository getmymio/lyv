import {test} from 'node:test';
import assert from 'node:assert/strict';
import {climber} from '../src/games/legends.mjs';
import {climber as draw,actorBeat,cameraBeat} from '../public/games/climb-map.js';
import {design,flat,names} from '../public/games/atlas.js';

const views=[{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}];
const seat=n=>({key:String(n)});
function race(count){
  const s=climber.create({random:()=>.3});
  for(let i=1;i<=count;i++)climber.join(s,seat(i));
  return s;
}
const layout=(s,viewport,more={})=>design(draw,{...climber.view(s).scene,crew:[],viewport,focus:1,...more});

test('both cameras fit all 50 number plates and keep the starting camp below the first ledge',()=>{
  const s=race(50);
  for(const viewport of views){
    const board=layout(s,viewport),v=board.encounter;
    const fallback=flat(board);
    assert.equal(board.units.length,50);
    assert.equal((fallback.match(/data-player="/g)||[]).length,50);
    assert.match(fallback,/climb-guardians.webp/);
    assert.doesNotMatch(fallback,/NaN|Infinity/);
    for(const {motion:{m}} of board.units){
      assert.ok(m.x>m.k/2&&m.x<viewport.w-m.k/2);
      assert.ok(m.y-m.k>v.foot-v.step);
      assert.ok(m.y<v.bottom);
      for(const other of board.units){
        const b=other.motion.m;
        if(m.side!==b.side||m.rank<=b.rank)continue;
        const plateHeight=viewport.portrait?19:15;
        assert.ok(m.y+plateHeight<=b.y-b.k,'Number touches the next row of climbers');
      }
    }
  }
});

test('private landing predictions never appear on the shared stream or during resolution',()=>{
  const s=race(2);
  const landing=climber.preview(s,'!vault right',seat(1));
  climber.act(s,'!vault right',{player:seat(1)});
  for(const viewport of views){
    assert.match(names(layout(s,viewport,{landing})),/stroke-dasharray="3 5"/);
    assert.doesNotMatch(names(layout(s,viewport)),/stroke-dasharray="3 5"/);
    assert.doesNotMatch(names(layout(s,viewport,{landing,present:true})),/stroke-dasharray="3 5"/);
  }
});

test('a simultaneous dash and knockout replay starts on the old ledges and follows the leader',()=>{
  const s=race(3);
  s.high=10;s.cut=3;
  s.members[1].level=5;s.members[2].level=10;s.members[3].level=5;
  s.members[3].gear=1;
  climber.act(s,null,{responses:['!push 3','!dash','!hop'].map((cmd,i)=>({cmd,player:seat(i+1)}))});
  assert.ok(s.members[3].out);
  const snapshot=structuredClone(s);
  for(const viewport of views){
    const board=layout(s,viewport,{present:true}),v=board.encounter;
    const pose=(n,t)=>actorBeat(board.units.find(u=>u.n===n).motion,v,cameraBeat(v,t),t);
    assert.equal(pose(3,0).y,v.foot-2*v.step);
    assert.ok(pose(3,.94).tumble>.8);
    assert.equal(pose(3,2.35).visible,false);
    for(let t=0;t<=2.35;t+=.025){
      const leader=pose(2,t);
      assert.ok(leader.y>leader.k&&leader.y<v.bottom);
    }
    assert.ok(Math.abs(cameraBeat(v,2.35).shift)<1e-6);
  }
  assert.deepEqual(s,snapshot);
});
