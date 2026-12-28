// All coordinates in native broadcast pixels until the atlas boundary.
export const pad=n=>String(n).padStart(2,'0');
const box=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
export const centre=b=>({x:b.x+b.w/2,y:b.y+b.h/2});

// One seeded street plan per shift, independent of cooking/feedback events.
// The cameras reflow counter runs while keeping the same cooks on each shore.
export function stream(seed){
  let k=seed|0;
  return ()=>((k=(Math.imul(k,1664525)+1013904223)>>>0)/4294967296);
}

function station(seat,x,y,w,h,run){
  const s={n:seat.n,bank:seat.bank,ingredient:seat.pan?.ingredient,x,y,w,h,bounds:box(x,y,w,h),run};
  const part=(dx,dy,dw,dh)=>box(x+dx*w,y+dy*h,dw*w,dh*h);
  const compact=h<119||w<116;
  const strip=Math.min(48,Math.max(23,Math.round(h*.195)));
  const bottom=y+h*.5-strip*.5;
  const address=Math.min(w*.43,Math.max(39,strip*1.46));
  s.mode=compact?'line':'counter';
  s.font=Math.max(38,Math.min(46,strip));
  s.labelBounds=box(x-(w-address)*.5+2,bottom,address-4,strip);
  s.heatBounds=box(x+address*.5,bottom,w-address-3,strip);
  const visible=h-strip;
  s.chefBounds=part(-.174,-strip/(2*h),.628,visible/h*.99);
  s.foodBounds=box(x+w*.317,y+h*.5-strip-visible*.231,w*.338,visible*.448);
  s.pan=centre(s.foodBounds);
  return s;
}

function lineCount(n,tall){
  if(!n)return 0;
  return tall?Math.ceil(n/(n<=8?4:n<=20?5:n<=33?7:9)):Math.ceil(n/(n<=22?11:14));
}

// Leave room for a stair or a market stall between groups, not between cooks.
function seatBank(bank,crew,plan,rand){
  const {tall,runs,stoves}=plan;
  const {w,h,rows}=bank;
  const depth=h/rows;
  const loose=crew.length<=4;
  const margin=w*(loose ? 0.093:rows>=4 ? 0.022:.047);
  let rest=crew.length;
  for(let row=0;row<rows;row++){
    const n=Math.ceil(rest/(rows-row));
    const gap=n>6?1:n>=4&&rand()>.47 ? 0.68:0;
    const cut=gap?Math.min(n-2,Math.max(2,Math.round(n*(.35+rand()*.3)))):n;
    const size=Math.min((w-margin*2)/(n+gap*.56),depth*(loose?1.23:1.03),tall?435:450);
    const room=w-(n+gap*.56)*size;
    const shift=(rand()-.5)*room*(loose ? 0.65:.58);
    const height=Math.min(depth*(rows>3 ? 0.92:rows>1 ? 0.832:.793),size*(tall?1.49:1.75),tall?474:402);
    const available=depth-height;
    let x=room*.5+shift;
    for(const length of [cut,n-cut]){
      if(!length)continue;
      const k=rand();
      const y=bank.y+depth*(row+.5)+available*(.76*k-.28);
      const run={bank:bank.bank,row,x,y,w:size*length,h:height,variant:Math.floor(rand()*3),members:[]};
      const index=runs.length;
      runs.push(run);
      for(let j=0;j<length;j++){
        const chef=crew[crew.length-rest--];
        const p=station(chef,x+size*.5,y,size-2,height,index);
        run.members.push(p);stoves.push(p);
        x+=size;
      }
      x+=gap*.56*size;
    }
  }
}

export function layoutFerry(ferry,width=1920,height=1080){
  const tall=height>width,top={x:0,y:0,w:width,h:tall?106:73};
  const foot=tall?96:69,bottom={x:0,y:height-foot,w:width,h:foot};
  const commands=(ferry?.commands||[]).slice(0,3),slot=width/(commands.length||1);
  bottom.orders=commands.map((cmd,i)=>({cmd,x:i*slot+4,y:bottom.y+4,w:slot-8,h:foot-8}));
  const seed=ferry?.seed??0,rand=stream(982+Math.imul(seed,11839));
  const seats=ferry?.seats||[],stoves=[],banks=[],runs=[];
  const groups=['west','east'].map(bank=>{
    const members=seats.filter(s=>s.bank===bank).sort((a,b)=>a.n-b.n);
    const rows=lineCount(members.length,tall);
    return {bank,members,rows,cols:rows?Math.ceil(members.length/rows):0};
  });
  const wh=tall?235:seats.length>54?154:190,span=bottom.y-top.h-wh;
  const ratio=groups[0].rows/(groups[0].rows+groups[1].rows||1);
  const west=Math.round(span*(!groups[1].rows ? 0.596:Math.max(.46,Math.min(.632,ratio+.015))));
  const water={x:0,y:top.h+west,w:width,h:wh};
  for(const [i,{bank,rows,cols,members}] of groups.entries()){
    const y=i?water.y+wh:top.h,h=i?span-west:west;
    const pier={bank,x:0,y,w:width,h,rows,cols};
    banks.push(pier);
    seatBank(pier,members,{tall,runs,stoves},rand);
  }
  stoves.sort((a,b)=>a.n-b.n);
  const middle=water.y+wh/2;
  const hatch={x:tall?151:239,y:middle-(tall?11:0)};
  const pantry=groups[1].members.length?hatch:{x:width*.35,y:banks[1].y+banks[1].h*.45};
  const byNumber=new Map(stoves.map(s=>[s.n,s]));
  const paths=(ferry?.flights||[]).map(f=>({
    ...f,duration:f.dueAt-f.committedAt,from:byNumber.get(f.cooks[0]),
    to:f.cooks.length===1?pantry:byNumber.get(f.cooks[1])
  }));
  return {width,height,top,bottom,banks,water,seed,runs,stoves,paths,hatch,pantry,tall,solo:seats.length<=1};
}

export function planFerry(atlas,scene){
  const {portrait,w}=scene.viewport;
  const width=portrait?1080:1920,scale=w/width;
  atlas.ground('harbour','#2a918c','#092b40');
  for(const s of layoutFerry(scene.ferry,width,portrait?1920:1080).stoves){
    atlas.actor(s.n,s.x*scale,s.y*scale,15*scale,s.bank==='west'?'#7bf2d6':'#ffb571');
  }
}
