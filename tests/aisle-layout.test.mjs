import {test} from 'node:test';
import assert from 'node:assert/strict';
import {aisleLayout,planAisle} from '../public/games/aisle-layout.js';

const zones=['A','B','C','cold','1','3','4','5','gate','t1','t2','security','E'];
function roster(size){
  return Array.from({length:size},(_,i)=>({n:i+1,zone:zones[i%zones.length],
    resting:i%13===0,fired:i%17===0,connected:i%9!==1,label:'Markēt 夜'.repeat(20)}));
}
function verify(layout,size){
  const {workers,width,height}=layout;
  assert.equal(workers.length,size);
  const rects=Object.values(layout.zones).map(z=>z.sign);
  for(let i=0;i<size;i++){
    const {n,x,y,label:b}=workers[i];
    assert.equal(n,i+1);
    assert.ok(x>0&&x<width&&y>0&&y<height);
    assert.ok(b.x>=0&&b.y>=0&&b.x+b.w<=width&&b.y+b.h<=height);
    for(const a of rects){
      if(a.x<b.x+b.w&&b.x<a.x+a.w&&a.y<b.y+b.h&&b.y<a.y+a.h){
        assert.fail(JSON.stringify({width,size,n,a,b}));
      }
    }
    rects.push(b);
  }
}
for(const [w,h] of [[1920,1080],[1080,1920]]){
  test('allCrewSizes '+w+' keeps every badge and sign clear in both gate states',()=>{
    for(let size=1;size<=99;size++)for(const blocked of [true,false]){
      const board={workers:roster(size).reverse(),gate:{blocked}};
      verify(aisleLayout(w,h,board,0),size);
    }
  });
  test('handoffConvergence '+w+' never hides a badge when workers meet or clears a route early',()=>{
    const workers=roster(99).map(p=>({...p,zone:'4',from:'B',startMs:1000,dueMs:3000}));
    const board={workers,gate:{blocked:false}};
    for(const t of [0,1250,1500,1900,2000,2550,3000,3600])verify(aisleLayout(w,h,board,t),99);
    const layout=t=>aisleLayout(w,h,{workers:workers.slice(0,1),gate:{}},t);
    const first=t=>layout(t).workers[0].x;
    assert.equal(first(0),first(1000));
    assert.ok(first(1000)<first(1850)&&first(1850)<first(3000));
    assert.equal(first(3000),first(3600));
    const {routes}=layout(2000);
    assert.deepEqual(routes.short,['B','gate','4']);
    assert.ok(routes.till.includes('t2')&&routes.till.includes('gate'));
    assert.ok(!routes.long.includes('gate'));
  });
  test('the same porter follows the cage on the committed route '+w,()=>{
    const workers=[{n:7,zone:'gate',from:'B',carrying:true,lotId:3,startMs:30000,dueMs:43000}];
    const gate={dock:'B',dept:'4',lotId:3,route:'short',startMs:36000,dueMs:43000};
    const at=t=>aisleLayout(w,h,{workers,gate},t);
    const {zones}=at(36000);
    assert.deepEqual(at(35000).cargo,at(36000).cargo);
    assert.deepEqual(at(44000).cargo,at(43000).cargo);
    assert.equal(at(39500).cargo.x,zones.gate.x);
    for(const t of [36000,39500,42000]){
      const {workers:[worker],cargo}=at(t);
      assert.equal(worker.n,7);
      assert.ok(Math.abs(worker.x-cargo.x)<90);
      assert.ok(Math.abs(worker.y-cargo.y)<70);
    }
    const other=aisleLayout(w,h,{workers,gate:{...gate,route:'long',dueMs:53000}},44500);
    assert.ok(Math.abs(other.cargo.y-zones.gate.y)>70);
  });
  test('public handles fit locally at '+w+' without moving aprons, dense shifts reserve names for focus',()=>{
    for(const count of [20,25,99]){
      const workers=roster(count).map(p=>({...p,label:'Fox'+p.n,focused:p.n===count}));
      const board={gate:{},workers};
      const layout=aisleLayout(w,h,board);
      verify(layout,count);
      const bare=aisleLayout(w,h,{gate:{},workers:workers.map(p=>({...p,label:''}))});
      assert.deepEqual(layout.workers.map(p=>[p.x,p.y]),bare.workers.map(p=>[p.x,p.y]));
      const named=layout.workers.filter(p=>p.name);
      assert.equal(named.at(-1).name,'Fox'+count);
      if(count===99)assert.equal(named.length,1);
      else{
        assert.ok(named.length>=count*.8);
        for(const p of named)if(!p.worker.focused){
          assert.ok(!p.leader);
          assert.ok(p.label.x<=p.x&&p.label.x+p.label.w>=p.x);
        }
      }
    }
  });
  test('planAisle '+w+' maps all native positions to logical broadcast units',()=>{
    const board={workers:roster(99),elapsedMs:5200,gate:{}},units=[];
    const viewport=w>h?{w:1200,h:675,portrait:false}:{w:900,h:1600,portrait:true};
    planAisle({ground(){},actor(n,x,y){units.push([n,x,y])}},{viewport,aisle:board});
    assert.equal(units.length,99);
    for(const {n,x,y} of aisleLayout(w,h,board,5200).workers){
      const [id,l,t]=units[n-1];
      assert.equal(n,id);
      assert.ok(Math.abs(l*w/viewport.w-x)<.001&&Math.abs(t*w/viewport.w-y)<.001);
    }
  });
}
