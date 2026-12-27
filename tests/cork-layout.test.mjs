import test from 'node:test';
import assert from 'node:assert/strict';
import {design} from '../public/games/atlas.js';
import {corkLayout,planCork} from '../public/games/cork-layout.js';
import {corkOrders,corkLabel} from '../public/games/cork-hud.js';

for(const portrait of [false,true]){
  const [w,h,left,top,right,bottom]=portrait?[1080,1920,14,307,1066,1714]:[1920,1080,18,164,1902,971];
  const viewport=portrait?{portrait,w:900,h:1600}:{portrait,w:1200,h:675};
  test('Cork '+w+' keeps every stall in bounds and in sync with the atlas, even at 99',()=>{
    for(let count=1;count<=99;count++){
      const slots=Array.from({length:count},(_,i)=>({n:i+1,status:['away','closed','ready'][i%3]}));
      const crew=slots.filter(s=>s.status!=='away').map(({n})=>({number:n,label:n%2?'Player '+n:'Hvězdná🌜夜'.repeat(8)}));
      const layout=corkLayout(w,h,slots);
      const {units}=design(planCork,{viewport,crew,cork:{slots}});
      assert.deepEqual(layout.map(m=>m.n),slots.map(m=>m.n));
      assert.deepEqual(units.map(m=>m.n),slots.map(m=>m.n));
      for(const [index,{x,y,width,height}] of layout.entries()){
        assert.ok(width>=78 && height>=78);
        assert.ok(x-width/2>=left+4 && y-height/2>=top+4);
        assert.ok(x+width/2<=right-4 && y+height/2<=bottom-4);
        assert.ok(Math.abs(units[index].x*w/viewport.w-x)<.001);
        assert.ok(Math.abs(units[index].y*h/viewport.h-y)<.001);
        for(const b of layout.slice(index+1)){
          assert.ok(Math.abs(x-b.x)>=(width+b.width)/2+8 || Math.abs(y-b.y)>=(height+b.height)/2+8);
        }
      }
    }
  });
  test('Cork '+w+' keeps numbers in place through departures, closures and reordered reconnects',()=>{
    const roster=Array.from({length:20},(_,i)=>({n:i+1,status:'ready'}));
    const before=corkLayout(w,h,roster);
    roster[15].status='closed';roster[4].status='away';
    assert.deepEqual(corkLayout(w,h,roster.reverse()),before);
    assert.deepEqual(corkLayout(w,h,[{n:20,status:'ready'}]),[before[19]]);
    assert.deepEqual(corkLayout(w,h,[]),[]);
    assert.equal(new Set(before.map(v=>v.row)).size,portrait?4:2);
    assert.ok(new Set(before.map(v=>v.y)).size>10,'benches follow the curve of the tower');
    assert.ok(before[0].height>210&&before[0].width>142,'room for detailed people');
    const few=corkLayout(w,h,roster.slice(-3).reverse());
    assert.equal(new Set(few.map(v=>v.row)).size,1);
    assert.ok(few[1].x-few[0].x<480,'three people share a workbench');
  });
}

test('Keep ticketed sales and available remedies together. Pause, closing and results never invite expired orders.',()=>{
  const s={ticket:43,service:3,phase:'orders',guest:'Fiddler',slots:[{n:17,warning:true,pearl:1,status:'ready'}],
    options:[{command:'!brew veil 43',price:4,risk:0},{command:'!brew veil back 43',price:7,risk:1}],
    warnings:[{n:17,canMend:true,canRecall:true},{n:22,canMend:false,canRecall:false}]};
  assert.deepEqual(corkOrders(s,'open'),['!brew veil 43','!brew veil back 43','!mend 17 43','!recall 43']);
  assert.match(corkLabel(s,'open'),/!mend 17 43/);
  assert.deepEqual(corkOrders(s,'paused'),[]);
  assert.deepEqual(corkOrders({...s,phase:'closing'},'open'),['!mend 17 43','!recall 43']);
  assert.deepEqual(corkOrders({...s,phase:'ended'},'ended'),[]);
  assert.deepEqual(corkOrders({...s,phase:'closing',warnings:s.warnings.slice(1)},'open'),[]);
});

test('The rail recommends a valid recipient with a funded helper and honours solo self-repair',()=>{
  const s={ticket:43,phase:'orders',options:[],slots:[{n:1,status:'ready',pearl:0}],
    warnings:[{n:1,canMend:true,canRecall:false}]};
  assert.deepEqual(corkOrders(s,'open'),[]);
  s.slots[0].pearl=1;
  assert.deepEqual(corkOrders(s,'open'),['!mend 1 43']);
  s.slots.push({n:2,status:'away',pearl:1});
  assert.deepEqual(corkOrders(s,'open'),[]);
  s.slots[1].status='ready';
  assert.deepEqual(corkOrders(s,'open'),['!mend 1 43']);
  s.warnings.push({n:2,canMend:true});
  s.lastEvent={n:2,kind:'warning'};
  assert.deepEqual(corkOrders(s,'open'),['!mend 2 43']);
});

test('Every merchant has a stable, unique hat, face and coat combination',async()=>{
  const {uniform}=await import('../public/games/cork-art.js');
  const styles=Array.from({length:99},(_,i)=>uniform(i+1));
  assert.equal(new Set(styles.map(m=>JSON.stringify(m))).size,99);
  assert.deepEqual(styles[96],uniform(97));
});

test('The public result names the winning stall, shows the net purse and handles shared warrants',async()=>{
  const {warrant}=await import('../public/games/cork-hud.js');
  const s={winners:[8],slots:[{n:1,silver:70},{n:8,silver:70}],ending:'Royal warrant'};
  const crew=[{number:8,label:'Mungo',name:'PrivateHandle'}];
  assert.match(warrant(s,crew),/Mungo.*70 silver/);
  assert.doesNotMatch(warrant(s,crew),/PrivateHandle/);
  s.winners=[1,8];
  assert.match(warrant(s,crew),/2.*70 silver/);
  s.winners=[];
  s.ending='No warrant';
  assert.match(warrant(s,crew),/No warrant/);
});
