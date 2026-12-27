// All coordinates in native broadcast pixels until the atlas boundary.
export const pad=n=>String(n).padStart(2,'0');
const box=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
export const centre=b=>({x:b.x+b.w/2,y:b.y+b.h/2});

function grid(count,tall){
  if(!count)return {rows:1,cols:1};
  const limit=count<=11?(tall?3:6):count<=22?(tall?5:8):11;
  const rows=Math.ceil(count/limit);
  return {rows,cols:Math.ceil(count/rows)};
}

function station(seat,x,y,w,h){
  const s={n:seat.n,bank:seat.bank,ingredient:seat.pan?.ingredient,x,y,w,h,bounds:box(x,y,w,h)};
  const part=(dx,dy,dw,dh)=>box(x+dx*w,y+dy*h,dw*w,dh*h);
  if(w>=195&&h>=131){
    Object.assign(s,{mode:'stall',font:Math.min(77,Math.max(38,h*.24)),
      chefBounds:part(-.204,-.093,.393,.588),foodBounds:part(.18,-.06,.352,.524),
      labelBounds:part(-.301,.346,.333,.286),heatBounds:part(.155,.346,.566,.286)});
  }else if(w>=h){
    Object.assign(s,{mode:'wide',font:39,
      labelBounds:part(-.302,0,.36,.76),foodBounds:part(.04,0,.31,.69),
      chefBounds:part(.325,-.16,.239,.575),heatBounds:part(.34,.292,.284,.29)});
  }else{
    Object.assign(s,{mode:'tower',font:40,
      labelBounds:part(0,-.327,.89,.284),foodBounds:part(0,-.014,.77,.32),
      chefBounds:part(0,.254,.52,.21),heatBounds:part(0,.421,.913,.115)});
  }
  s.pan=centre(s.foodBounds);
  return s;
}

export function layoutFerry(ferry,width=1920,height=1080){
  const tall=height>width,top={x:0,y:0,w:width,h:tall?118:83};
  const foot=tall?116:84,bottom={x:0,y:height-foot,w:width,h:foot};
  const commands=(ferry?.commands||[]).slice(0,3),slot=width/(commands.length||1);
  bottom.orders=commands.map((cmd,i)=>({cmd,x:i*slot+4,y:bottom.y+4,w:slot-8,h:foot-8}));
  const seats=ferry?.seats||[],stoves=[],banks=[];
  const groups=['west','east'].map(bank=>{
    const members=seats.filter(s=>s.bank===bank);
    return {bank,members,...grid(members.length,tall)};
  });
  const wh=tall?243:164,span=bottom.y-top.h-wh;
  const ratio=groups[0].rows/(groups[0].rows+groups[1].rows);
  const west=Math.round(span*(!groups[1].members.length?.5:Math.max(.46,Math.min(.61,ratio))));
  const water={x:0,y:top.h+west,w:width,h:wh};
  for(const [i,{bank,rows,cols,members}] of groups.entries()){
    const y=i?water.y+wh:top.h,h=i?span-west:west;
    const margin=tall?(cols>8?15:27):39;
    const cw=Math.min((width-2*margin)/cols,tall?896:768);
    const ch=(h-22)/rows;
    banks.push({bank,x:0,y,w:width,h,rows,cols});
    for(const [k,seat] of members.entries()){
      const row=Math.floor(k/cols),remaining=Math.min(cols,members.length-row*cols);
      const cx=width/2+(k%cols-(remaining-1)/2)*cw;
      const cy=y+11+(row+.5)*ch;
      stoves.push(station(seat,cx,cy,cw-6,ch-4));
    }
  }
  stoves.sort((a,b)=>a.n-b.n);
  const middle=water.y+wh/2;
  const hatch={x:tall?199:318,y:middle-(tall?22:0)};
  const pantry=groups[1].members.length?hatch:{x:width/2,y:banks[1].y+banks[1].h/2};
  const byNumber=new Map(stoves.map(s=>[s.n,s]));
  const paths=(ferry?.flights||[]).map(f=>({
    ...f,duration:f.dueAt-f.committedAt,from:byNumber.get(f.cooks[0]),
    to:f.cooks.length===1?pantry:byNumber.get(f.cooks[1])
  }));
  return {width,height,top,bottom,banks,water,stoves,paths,hatch,pantry,tall,solo:seats.length<=1};
}

export function planFerry(atlas,scene){
  const {portrait,w}=scene.viewport;
  const width=portrait?1080:1920,scale=w/width;
  atlas.ground('harbour','#2a918c','#092b40');
  for(const s of layoutFerry(scene.ferry,width,portrait?1920:1080).stoves){
    atlas.actor(s.n,s.x*scale,s.y*scale,15*scale,s.bank==='west'?'#7bf2d6':'#ffb571');
  }
}
