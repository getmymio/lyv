// All terrain is in stream pixels. Paint and pathfinding share the same shoreline,
// including the small ripples in the sand and the vertical offset of the water.
export function shore(y,count){
  return (count===1?.691:.5)+Math.sin(y*8.6-.8)*(count>40?.024:.063);
}
export function riverWidth(count){return count===1?.19:count>65?.061:count>32?.095:.147}
export function waterEdge(w,u,stop,count,side){
  const x=stop===3?.887+.039*Math.sin(u*10)+(side>0?.28:0):shore(u,count)+side*riverWidth(count)/2;
  return x*w+Math.sin(u*47+side)*3;
}
export const waterLift=5;
const clamp=(v,min,max)=>Math.min(max,Math.max(min,v));
export function roadY(road,x){
  return road.y+road.sway*Math.sin(road.phase+x*road.freq);
}
// Reserve dry ground for both feet, the companion and the boards at the pier.
// Solve once per street whenever the roster, stop or projection changes.
function landing(road,w,h,stop,count,side,size){
  const clear=size*.14+10;
  let dry=side<0?0:w,wet=side<0?w:0;
  for(let i=0;i<15;i++){
    const x=(dry+wet)*.5,y=roadY(road,x)+waterLift;
    let gap=Infinity;
    for(const d of [-.05,0,.05]){
      gap=Math.min(gap,side*(x-waterEdge(w,(y+size*d)/h,stop,count,side)));
    }
    if(gap>=clear)dry=x;else wet=x;
  }
  return dry;
}
export function wagonLayout(width,height,seats,stop=1){
  const count=seats.length,tall=height>width;
  if(!count)return [];
  const dense=count>32,river=stop===1;
  let cols=Math.min(tall?9:11,Math.ceil(Math.sqrt(count*(tall?.61:1.23))),count);
  if(river&&count>2&&cols%2===1&&cols<(tall?9:11))cols++;
  if(count===3||count===4)cols=2;
  const rows=Math.ceil(count/cols);
  const band=height*.696/rows;
  const h=Math.floor(band*Math.max(.76,Math.min(.965,80/band)));
  const label=dense?21:Math.min(42,Math.floor(h*.235));
  const out=[];
  let idx=0;
  for(let lane=0;lane<rows;lane++){
    const len=Math.ceil((count-idx)/(rows-lane));
    const sy=height*.192+(lane+.5)*band;
    const high=Math.min((h-label-3)/.78,count===1?596:430);
    const foot=sy-label*.48+.33*Math.min(high,width*.78/len);
    const mid=shore(foot/height,count);
    const split=len===1?1:clamp(Math.round(len*mid),1,len-1);
    const row=[];
    for(let slot=0;slot<len;slot++){
      let start=.016,finish=.984,j=slot,total=len,side=0;
      if(river){
        const half=riverWidth(count)/2;
        if(slot<split){total=split;finish=mid-half;side=-1}
        else {total=len-split;j-=split;start=mid+half;side=1}
      }else if(stop===3){finish=waterEdge(width,foot/height,3,count,-1)/width;side=-1}
      else if(stop===2){
        start+=lane%2?.072:0;finish-=lane%2?0:.072;
      }
      const pitch=(finish-start)*width/total,n=seats[idx++].n;
      const w=Math.floor(pitch*(dense?.966:.90));
      const x=start*width+(j+.5)*pitch+(pitch-w)*(side===-1&&total===1?-.39:.37*Math.cos(n*4.3+stop));
      const pier=side===-1?j===total-1:side===1&&j===0;
      row.push({n,x,w,h,label,dense,road:lane,lane,side,pier});
    }
    // Keep the wheel line behind the road, even between adjoining plots.
    const body=Math.floor(Math.min(high,...row.map(p=>p.w*(dense?.79:.81))));
    const road={y:sy-label*.48+body*57/194,sway:Math.min((band-h)*.42,body*.085),
      phase:lane*2.85+stop*1.35,freq:Math.min(8/width,.36/body)};
    const margin=Math.max(22,body*.16);
    const west=river||stop===3?landing(road,width,height,stop,count,-1,body):width-margin;
    const east=river?landing(road,width,height,stop,count,1,body):margin;
    for(const p of row){
      p.body=body;
      p.street=road;
      p.y=roadY(road,p.x+body*54/194)-body*57/194+label*.48;
      p.left=p.side===1?east:margin;
      p.right=p.side===-1?west:width-margin;
      out.push(p);
    }
  }
  return out;
}

// Reconstruct every position from the room clock. A dropped frame or a late OBS
// join follows the same path. Never interpolate between points on different banks.
export function footstep(p,x){
  const fx=clamp(x,p.left,p.right);
  return {x:fx-p.x-54*p.body/194,y:roadY(p.street,fx)-p.y+p.label*.48-57*p.body/194};
}
export function journey(w,h,p,b,kind,ms,duration){
  const home=clamp(p.x+54*p.body/194,p.left,p.right);
  const u=clamp(ms/duration,0,1),f=Math.min(1,u/.36,(1-u)/.36);
  const progress=f*f*(3-2*f);
  const reach=Math.min(p.w*1.45,Math.max(p.body*1.35,w*.18));
  let target=p.x-p.body*.57;
  if((kind==='row'||kind==='fish')&&p.side){
    // The front plot works the pier. Neighbours spread down the towpath
    // and fish their own pools instead of stacking up in one place.
    const bank=p.side===1?p.left:p.right;
    target=p.pier?bank:home+clamp((bank-home)*.52,-reach,reach);
  }else if(kind==='trail'){
    target=home+(p.n%2?1:-1)*reach;
  }else if(kind==='plant'||kind==='fish'){
    target=home+p.w*.52;
  }else if(kind==='forage'){
    target=home-p.w*.85;
  }
  // Non-water jobs can use the opposite verge if a plot abuts the shore.
  if(kind!=='row'&&kind!=='fish'&&Math.abs(home-clamp(target,p.left,p.right))<p.body*.3){
    target=home+(home-target);
  }
  const tx=clamp(target,p.left,p.right),dx=tx-home;
  const step=footstep(p,home+dx*progress);
  return {...step,walk:f<1&&Math.abs(dx)>1,heading:(dx>=0?1:-1)*(u>.64?-1:1),
    distance:Math.abs(dx)*(u>.64?2-progress:progress),tx,ty:roadY(p.street,tx),progress};
}

export function planWagons(a,scene){
  const {portrait,w}=scene.viewport,width=portrait?1080:1920,k=w/width;
  a.ground('city','#c6ce88','#24382b');
  for(const p of wagonLayout(width,portrait?1920:1080,scene.wagons.seats,scene.wagons.ending?4:scene.wagons.stop)){
    a.actor(p.n,p.x*k,p.y*k,.65*k,'#477457');
  }
}
