// All painting and movement use native broadcast pixels. Only the common atlas
// needs a conversion to Lyv's logical viewport.
export const pad=n=>String(n).padStart(2,'0');
const box=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
const point=(x,y)=>({x,y});

export function layoutWalls(walls,width=1920,height=1080){
  const tall=height>width,top=tall?90:72,bottom=height-(tall?116:82),wall=tall?378:273;
  const hud={top:{x:0,y:0,w:width,h:top},bottom:{x:0,y:bottom,w:width,h:height-bottom}};
  const seats=walls?.seats||[],count=Math.max(1,...seats.map(s=>s.n)),solo=count===1;
  const total=Math.ceil(count/11),cols=tall?Math.ceil(total/3):Math.min(3,total),rows=Math.ceil(total/cols);
  const plots=[],lots=[],streets=[],paths=[],fronts=[];
  const band=width/Math.max(1,walls?.fronts?.length||0);
  for(const [i,f] of (walls?.fronts||[]).entries()){
    const mid=band*(i+.5),stack=tall&&band<900;
    const w=Math.min(stack?444:500,band-(stack?20:238)),h=112;
    const x=stack?mid:mid-w/2-12;
    const y=stack?top+68:(top+wall)/2;
    fronts.push({...f,x,y:wall,labelBounds:box(stack?mid:mid+102,y,w,h)});
  }
  const margin=tall?15:24,head=wall+24,foot=bottom-12;
  const sw=(width-2*margin)/cols,sh=(foot-head)/rows;
  const across=tall?3:4,down=12/across;
  const abbey=point(width*(tall?.5:.73),head+(foot-head)*(tall?.81:.56));
  for(let i=0;i<total;i++){
    const ox=margin+(i%cols)*sw,oy=head+Math.floor(i/cols)*sh;
    const street={x:ox,y:oy,w:sw,h:sh,across,down,i};
    streets.push(street);
    for(let j=0;j<(solo?1:12);j++){
      const n=i*11+j+1,sign=j===11;
      const w=solo?728:sw/across,h=solo?596:sh/down;
      const x=solo?width*(tall?.5:.31):ox+w*(j%across+.5);
      const y=solo?head+(foot-head)*(tall?.29:.49):oy+h*(Math.floor(j/across)+.5);
      const side=h<115&&w>132,names=h>=155&&w>=165;
      const font=solo?62:names?44:36;
      const hx=x-(side?w*.20:0),hy=y-(names?h*.055:0);
      const scale=Math.min((side?w*.51:w*.88)/170,h*(names?.80:.91)/154,solo?3.65:2.47);
      const nx=side?x+w*.227:x,ny=side?y-10:hy-scale*16;
      const lot={n,address:pad(n),x,y,hx,hy,w,h,names,side,font,scale,sign,
        roofBounds:box(hx,hy,scale*170,scale*154),labelBounds:box(nx,ny,font*1.76,font*1.19)};
      plots.push(lot);
      if(n>count||sign||!seats.some(s=>s.n===n))continue;
      lots.push(lot);
      for(const f of fronts){
        const lane=solo?x:x+(f.x<x?-1:1)*w*.5;
        const points=[point(x,y),point(lane,y),point(lane,wall+12),point(f.x,wall+12),point(f.x,wall)];
        const lengths=points.slice(1).map((p,k)=>Math.hypot(p.x-points[k].x,p.y-points[k].y));
        paths.push({n,id:f.id,points,lengths,distance:lengths.reduce((a,b)=>a+b,0)});
      }
    }
  }
  return {width,height,tall,wall,solo,abbey,hud,lots,streets,plots,fronts,paths};
}

export function journey(path,fraction){
  let left=path.distance*Math.max(0,Math.min(1,fraction));
  for(const [i,d] of path.lengths.entries()){
    const a=path.points[i],b=path.points[i+1];
    if(left<=d&&d)return {x:a.x+(b.x-a.x)*left/d,y:a.y+(b.y-a.y)*left/d};
    left-=d;
  }
  return path.points.at(-1);
}

export function locateWalls(walls,t){
  const loc=walls.locator;
  if(!loc||t>=loc.until)return null;
  const targets=['scout','watch'].includes(walls.phase)?walls.fronts.filter(f=>loc.targets?.includes(f.id)).map(f=>f.id):[];
  return {n:loc.n,label:loc.label,targets};
}

export function planWalls(atlas,scene){
  const {w,portrait}=scene.viewport;
  const width=portrait?1080:1920,scale=w/width;
  atlas.ground('city','#95b5c8','#142335');
  for(const lot of layoutWalls(scene.walls,width,portrait?1920:1080).lots){
    atlas.actor(lot.n,lot.x*scale,lot.y*scale,14*scale,'#ffd38a');
  }
}

// The roof always shows its assignment. Reserve scarce road space for
// someone finding their guard, a sacrificed beam or a returned favour.
export function travelPriority(seat,count,t){
  if(seat.pulseAt!=null&&t-seat.pulseAt<6000)return 3;
  if(seat.dispatch.kind==='strip'||seat.dispatch.favour)return 2;
  return count<=12?1:0;
}

// Keep a moving pennant whole as a guard leaves home. When the lane is
// completely full the assignment stays on the roof and the extra tag yields.
export function pennant(map,x,y,w,h,rise,reserved=[]){
  const b=box(Math.max(w/2+2,Math.min(map.width-w/2-2,x)),y-rise,w,h);
  const overlaps=a=>a.x<b.x+w+2&&a.x+a.w>b.x-2&&a.y<b.y+h+2&&a.y+a.h>b.y-2;
  const touches=entry=>overlaps(entry.labelBounds);
  const obstacle=map.lots.find(touches);
  if(obstacle){
    const a=obstacle.labelBounds;
    b.x=x<a.x+a.w/2?a.x-w-3:a.x+a.w+3;
  }
  for(const f of map.fronts)if(touches(f))b.y=f.labelBounds.y+f.labelBounds.h+3;
  if(b.x<1||b.x+w>map.width-1||map.lots.some(touches)||map.fronts.some(touches)||reserved.some(overlaps))return null;
  return b;
}
