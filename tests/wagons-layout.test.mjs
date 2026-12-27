import {test} from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {wagonLayout,journey,footstep,shore,riverWidth} from '../public/games/wagons-layout.js';

test('A keeper stays on the original bank for the entire trip, including at river bends and the headland',()=>{
  for(const [w,h] of [[1920,1080],[1080,1920]])for(let count=1;count<=99;count++){
    const seats=Array.from({length:count},(_,i)=>({n:i+1}));
    for(const stop of [1,3]){
      const scene={seats,stop};
      for(const p of wagonLayout(w,h,seats,stop)){
        const side=stop===3||p.x<w*shore(p.y/h,count)?-1:1;
        for(const kind of ['fish','plant','forage','trail',stop===1?'row':'beam','idle','companion']){
          for(let ms=0;ms<=6000;ms+=200){
            const step=kind==='idle'?footstep(p,p.x+p.body*(.278+.31*Math.sin(ms/700))):
              kind==='companion'?footstep(p,-w+3*w*ms/6000):journey(w,h,p,scene,kind,ms,6000);
            const x=p.x+p.body*54/194+step.x,y=p.y-p.label*.48+p.body*57/194+step.y;
            if(!(x>=p.left-.01&&x<=p.right+.01&&y>h*.19&&y<h*.9))assert.fail('off road '+JSON.stringify({w,count,stop,p,x,y}));
            for(const dy of [-.04,0,.04]){
              // The painted water ribbon is shifted five pixels above the rim.
              const u=(y+dy*p.body+5)/h;
              const edge=w*(stop===3?.887+.039*Math.sin(u*10):shore(u,count)+side*riverWidth(count)/2)+3*Math.sin(u*47+side);
              if((x-edge)*side < p.body*.11) assert.fail(JSON.stringify({w,count,stop,keeper:p.n,kind,ms,x,y,edge}));
            }
          }
        }
      }
    }
  }
});
test('A fishing trip reaches a bank and turns back, including when chat pauses mid-cast',async()=>{
  assert.equal(typeof journey,'function');
  for(const [w,h] of [[1920,1080],[1080,1920]]){
    const p=wagonLayout(w,h,[{n:1},{n:2},{n:3},{n:4}],1)[0];
    const at=time=>journey(w,h,p,{stop:1,seats:Array(4)},'fish',time,6000);
    const mid=at(3200);
    assert.ok(Math.abs(mid.x)>w*.09);
    assert.equal(mid.walk,false);
    assert.equal(at(900).walk,true);
    assert.deepEqual(mid,at(3200));
    assert.ok(Math.hypot(at(6000).x,at(6000).y)<1);
  }
});
test('All wagons keep unique, on-board plot and label space in both layouts',async()=>{
  assert.ok(existsSync(new URL('../public/games/wagons-layout.js',import.meta.url)),'Wagon plot allocator installed');
  for(let count=1;count<=99;count++){
    const seats=Array.from({length:count},(_,i)=>({n:i+1,parked:i%9===8}));
    for(const [width,height] of [[1080,1920],[1920,1080]])for(const stop of [1,2,3,4]){
      const plots=wagonLayout(width,height,seats,stop);
      assert.deepEqual(plots.map(p=>p.n),seats.map(p=>p.n));
      if(stop===1)assert.notDeepEqual(plots,wagonLayout(width,height,seats,3),'Ferry and lighthouse have different terrain');
      for(const [i,p] of plots.entries()){
        assert.ok(p.x-p.w/2>=0&&p.x+p.w/2<=width);
        assert.ok(p.y-p.h/2>=height*.19&&p.y+p.h/2<=height*.91);
        assert.ok(p.w>=86&&p.h>=78,count+' '+p.w+' '+p.h);
        assert.ok(p.body*.78+p.label<=p.h);
        assert.ok(!plots.slice(i+1).some(b=>Math.abs(b.x-p.x)<(p.w+b.w)/2-.01&&Math.abs(b.y-p.y)<(p.h+b.h)/2-.01));
      }
    }
  }
});
