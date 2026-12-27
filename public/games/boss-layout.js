// Screen coordinates are in the native broadcast frame. Decisions and event
// times stay in the room, so switching output never changes a flight.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,x)=>a+(b-a)*x;
const smooth=x=>x*x*(3-2*x);
export const zones=['high','mid','low'];

function station(layout,index,count){
  const {w,tall}=layout,right=index%2===1,row=index>>1,slim=tall&&row===1;
  const width=tall?(slim?186:472):510;
  const x=right?w-14-width:14,y=(tall?[356,1172,1722]:[304,608,919])[row];
  const gunX=slim?x+width/2:right?x+66:x+width-66;
  const cols=slim?4:9;
  const bank=width-(slim?0:124);
  const start=x+(right&&!slim?124:0);
  const base=y-(slim?118:8);
  return {index,right,x,y,width,gunX,gunY:y-65,base,cols,bank,start,count,slim};
}

function path(frame,shot,s,t){
  const {targets,center,tall}=frame,aim=targets[shot.zone]??targets.mid;
  const age=t-shot.at,progress=clamp(age/1500),returning=clamp((age-1500)/500);
  const side=s.right?1:-1;
  const grab=shot.guard==='catch'||shot.guard==='bat';
  const dx=aim.x+(grab?side*88:0),dy=aim.y+(grab?26:0);
  const arc=shot.launcher==='sling'?(tall?310:182):34;
  let x=mix(s.gunX,dx,progress),y=mix(s.gunY,dy,progress)-4*progress*(1-progress)*arc;
  if(returning>0){
    const u=smooth(returning);
    const drop=shot.guard==='catch'&&shot.reply==='drop'&&shot.value===0;
    const back=shot.guard==='catch'&&shot.reply!=='drop'||shot.guard==='bat';
    const shift=drop?side*(tall?220:354):back?-side*(tall?286:382):side*(tall?185:254);
    x=mix(dx,center+shift,u);
    y=mix(dy,drop?targets.low.y+25:aim.y+(shot.value?112:163),u)
      -Math.sin(u*Math.PI)*(drop?0:shot.reply==='sling'?170:68);
  }
  return {x,y,progress,returning,shot,side};
}

// Keep paper numbers intact at convergence. Offset only the picture of a
// fighter, never the aim point or its locked impact. Home rows have priority.
function separate(p,occupied,frame){
  const {header,footer,h,w}=frame;
  const edge=p.r+18,ox=clamp(p.x,edge,w-edge),oy=clamp(p.y,header+edge,h-footer-edge-10);
  const place=(x,y)=>{
    if(x<edge||x>w-edge||y<header+edge||y>h-footer-edge-10)return false;
    for(const tag of frame.badges)if(Math.abs(x-tag.x)<tag.rx+p.r+5&&Math.abs(y-tag.y)<tag.ry+p.r+6)return false;
    for(const q of occupied)if(Math.abs(x-q.x)<q.r+p.r+3&&Math.abs(y-q.y)<q.r+p.r+3)return false;
    p.x=x;p.y=y;return true;
  };
  if(place(ox,oy))return;
  for(let ring=1;ring<=15;ring++)for(let i=0;i<8*ring;i++){
    const angle=i*Math.PI/(4*ring),d=ring*(p.r+9);
    if(place(ox+d*Math.cos(angle),oy+d*Math.sin(angle)))return;
  }
}

export function layoutBoss(w,h,b,t=b.t??b.elapsedMs??0){
  const tall=h>w,center=w/2,top=tall?558:212,k=tall?1.17:1.045;
  const targets={high:{x:center,y:top},mid:{x:center,y:top+390*k},low:{x:center-157*k,y:top+640*k}};
  const badges=zones.map(key=>{
    const sweep=b.guard?.sweep?.zone===key;
    const guard=b.guard?.zone===key&&b.guard?.mode!=='open';
    const x=targets[key].x+(key==='high'?-185:key==='mid'?154:158);
    const y=targets[key].y+(key==='low'?-21:key==='high'?64:1);
    const extension=sweep?21:guard?16:0;
    return {key,x,y:y+extension,rx:sweep?98:77,ry:32+extension,anchor:y};
  });
  const frame={w,h,tall,center,top,k,targets,badges,header:tall?92:74,footer:tall?122:79,t};
  const seats=b.seats??[],active=(b.flights??[]).filter(f=>t>=f.at&&t<=f.due+350);
  const bays=Array.from({length:6},()=>[]);
  for(const p of seats)bays[(p.n-1)%6].push(p.n);
  for(const list of bays)list.sort((a,b)=>a-b);
  const stations=bays.map((list,i)=>station(frame,i,list.length));
  const markers=seats.map(a=>{
    const index=(a.n-1)%6,s=stations[index],pos=bays[index].indexOf(a.n);
    const row=Math.floor(pos/s.cols),column=pos%s.cols,cols=Math.min(s.cols,s.count-row*s.cols);
    const pitch=s.bank/cols;
    const size=s.slim?Math.min(1.08,pitch/43):Math.min(1.76,pitch/41,s.count>9?1.1:1.76);
    const homeX=s.start+(column+.5)*pitch,homeY=s.base-row*64-25*size;
    const p={n:a.n,index,homeX,homeY,x:homeX,y:homeY,r:15*size,size};
    const shot=active.find(f=>f.n===a.n);
    const recent=(b.events??[]).find(e=>e.n===a.n&&t>=e.at&&t-e.at<860);
    if(shot||recent){
      const f=shot??{...recent,at:recent.at-2000};
      const fly=path(frame,f,s,t),u=shot?0:smooth(clamp((t-recent.at)/860));
      const zoom=seats.length>40?1.4:seats.length>8?2.05:2.6;
      Object.assign(p,fly,{size:mix(zoom,size,u),land:recent?u:null});
      p.x=mix(p.x,homeX,u);p.y=mix(p.y,homeY,u)-Math.sin(u*Math.PI)*94;
      p.r=15*p.size;
    }else if(a.active&&a.nextAt!=null&&a.nextAt>t&&a.nextAt-t<850){
      const u=smooth(1-(a.nextAt-t)/850);
      p.x=mix(homeX,s.gunX,u);p.y=mix(homeY,s.gunY,u)-Math.sin(u*Math.PI)*57;
      p.loading=u;
    }
    return p;
  });
  const fixed=markers.filter(p=>!p.shot&&!p.loading);
  for(const p of markers)if(p.shot||p.loading){separate(p,fixed,frame);fixed.push(p);}
  return {...frame,stations,markers,active};
}

export function planBoss(a,scene){
  const {portrait,w}=scene.viewport,width=portrait?1080:1920,k=w/width;
  a.ground('city','#a8e7f6','#211841');
  for(const p of layoutBoss(width,portrait?1920:1080,scene.boss).markers){
    a.actor(p.n,p.x*k,p.y*k,p.size*.62*k,'#29194e');
  }
}
