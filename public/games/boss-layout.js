import {boxerPose} from './boss-boxer.js';

// Screen coordinates are in the native broadcast frame. Decisions and event
// times stay in the room, so switching output never changes a flight.
export const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,x)=>a+(b-a)*x;
const smooth=x=>x*x*(3-2*x);
export const zones=['high','mid','low'];

// Attacks launch from the front of two formations on one continuous floor.
function station(layout,index,count){
  const {w,tall,boxer}=layout,right=index%2===1;
  return {index,right,gunX:right?w-(tall?153:468):tall?153:468,
    gunY:boxer.ground-(tall?65:48),count};
}

function path(frame,shot,s,t){
  const {targets,center,tall,boxer}=frame,aim=targets[shot.zone]??targets.mid;
  // The read starts with the alert. The launch is the very last part of
  // that window, leaving room for a guard without making arrows float.
  const impact=shot.contactAt??shot.at+1500;
  const travel=shot.launcher==='sling'?340:240;
  const launchAt=impact-travel;
  const progress=clamp((t-launchAt)/travel),returning=clamp((t-impact)/500);
  const side=s.right?1:-1;
  const intercepted=shot.result&&shot.result!=='miss';
  const {x:dx,y:dy}=contactPoint(frame,shot);
  const arc=shot.launcher==='sling'?Math.max(190,(s.gunY-dy)*.54+55):34;
  const run=clamp((t-shot.at)/Math.max(1,launchAt-shot.at));
  const spring=clamp((run-.84)/.16);
  const draw=progress?0:Math.sin(Math.PI*spring);
  const speed=progress*(1.17-.17*progress);
  const recoil=draw*32+(1-run)*Math.min(184,s.gunX*.67);
  let x=mix(s.gunX+side*recoil,dx,speed);
  let y=mix(s.gunY+draw*18+(1-run)*(tall?195:75),dy,speed)-4*speed*(1-speed)*arc;
  if(returning>0){
    const u=1-(1-returning)**2;
    const drop=shot.guard==='catch'&&shot.reply==='drop'&&shot.value===0;
    const back=shot.guard==='catch'&&shot.reply!=='drop'||shot.guard==='bat';
    const shift=intercepted?side*(tall?424:506):drop?side*(tall?220:354):back?-side*(tall?286:382):side*(tall?185:254);
    x=mix(dx,center+shift,u);
    const height=boxer?dy:aim.y;
    y=mix(dy,drop?targets.low.y+25:height+(shot.value?112:163),u)
      -Math.sin(u*Math.PI)*(shot.reason==='launcher'?226:drop?0:shot.reply==='sling'?170:68);
  }
  return {x,y,progress,returning,shot,side,launchAt,running:t<launchAt};
}

// The approach terminates at the ring around a bell, so a parry doesn't
// teleport a fighter. Freeze that point at contact for sparks and ricochets.
export function contactPoint(frame,shot){
  const {boxer,center,tall,targets}=frame;
  const side=shot.side??(shot.n%2?-1:1);
  if(!shot.contactAt){
    const grab=shot.guard==='catch'||shot.guard==='bat',aim=targets[shot.zone]??targets.mid;
    return {x:aim.x+(grab?side*88:0),y:aim.y+(grab?26:0)};
  }
  const locked=shot.contact;
  const x=locked?center+locked.x*(tall?94:142):boxer.x;
  const y=locked?boxer.ground-locked.y*(tall?158:162):boxer.y;
  const height={high:513,mid:351,low:97}[shot.zone];
  const reach={high:165,mid:221,low:189}[shot.zone];
  return {x:x+boxer.k*side*reach,y:y-boxer.k*height};
}

// Keep seat numbers intact at convergence. Offset only the picture of a
// fighter, never the aim point or its locked impact. Home rows have priority.
function separate(p,occupied,frame){
  const {header,footer,h,w}=frame;
  const edge=p.r+18,ox=clamp(p.x,edge,w-edge),oy=clamp(p.y,header+edge,h-footer-edge-10);
  const place=(x,y)=>{
    if(x<edge||x>w-edge||y<header+edge||y>h-footer-edge-10)return false;
    for(const tag of frame.keepouts)if(Math.abs(x-tag.x)<tag.rx+p.r+5&&Math.abs(y-tag.y)<tag.ry+p.r+6)return false;
    for(const q of occupied)if(Math.abs(x-q.x)<q.r+p.r+3&&Math.abs(y-q.y)<q.r+p.r+3)return false;
    p.x=x;p.y=y;return true;
  };
  if(place(ox,oy))return;
  for(let ring=1;ring<=15;ring++)for(let i=0;i<8*ring;i++){
    const angle=i*Math.PI/(4*ring),d=ring*(p.r+9);
    if(place(ox+d*Math.cos(angle),oy+d*Math.sin(angle)))return;
  }
}


export function layoutBoss(w,h,b,t=b.t??b.elapsedMs??0,still=false){
  const tall=h>w,center=w*.5;
  const last=b.flights?.find(s=>t>=s.at+1170&&t<s.due);
  const fallback={active:false,facing:last?.side??-1,x:0,y:0,vx:0,guard:b.guard?.mode==='catch',crouch:b.guard?.zone==='low'};
  if(last&&last.guard!=='open'&&!b.fight?.active){
    fallback.move={name:last.guard==='catch'?'grab':last.zone==='low'?'sweep':'heavy',
      started:last.at+1250,hitAt:last.at+1500,activeUntil:last.at+1690,endsAt:last.due};
  }
  const boxer=boxerPose(b.fight?.active?b:{...b,fight:fallback},t,tall,still);
  const frame={w,h,tall,center,boxer,targets:boxer.targets,keepouts:[],header:tall?182:95,footer:tall?128:72,t};
  const seats=b.seats??[],active=(b.flights??[]).filter(s=>t>=s.at&&t<=s.due+350);
  const lastEvent=b.ending?b.events?.at(-1):null;
  const finalKO=lastEvent?.out&&lastEvent.at===b.t?lastEvent:null;
  const counts=[0,0],ordinal=[0,0];
  for(const a of seats)counts[(a.n-1)%2]++;
  const stations=counts.map((n,i)=>station(frame,i,n));
  const markers=seats.map(a=>{
    const index=(a.n-1)%2,s=stations[index],side=index?1:-1;
    const rank=ordinal[index]++,total=Math.max(...counts);
    const cols=Math.min(total,tall?(total>26?7:4):(total>26?11:6));
    const rows=Math.ceil(total/cols),row=Math.floor(rank/cols),col=rank%cols;
    const inRow=Math.min(cols,counts[index]-row*cols);
    const pitch=Math.min(tall?121:152,(tall?(total>26?351:322):579)/cols);
    const gap=Math.min(tall?144:111,(tall?555:271)/Math.max(1,rows-1));
    const size=Math.min(tall?1.26:1.1,pitch/62,gap/95)*(.89+row*.11/Math.max(1,rows-1));
    const walk=still||!a.active?0:Math.sin(t*.0015+a.n*31)*Math.min(pitch*.13,11);
    const d=(tall?(total>26?298:321):638)+(col-(inRow-1)/2)*pitch+(row%2?1:-1)*pitch*.06+walk;
    const homeX=center+side*d;
    const homeY=(tall?1475:811)+(row-(rows-1)/2)*gap+Math.sin(a.n*17)*5;
    const p={n:a.n,index,side,homeX,homeY,x:homeX,y:homeY,r:17*size,size};
    const shot=active.find(f=>f.n===a.n);
    // The finishing blow stays where it landed on the result screen.
    p.finalKO=finalKO?.n===a.n&&t>=finalKO.at;
    const recent=p.finalKO?finalKO:(b.events??[]).findLast(e=>e.n===a.n&&t>=e.at&&t-e.at<840);
    p.death=null;
    if(shot||recent){
      const f=shot??{...recent,at:recent.at-2000};
      const fly=path(frame,f,s,t),u=shot?0:clamp((t-recent.at)/840);
      const elapsed=t-(f.contactAt??f.at+1500);
      // The last airborne frame can precede a rescue. No corpse is
      // committed until the server has adjudicated nets and paired shots.
      const lethal=recent?.fatal||(!recent&&f.resolved&&f.contact&&f.value===0&&!f.loader&&!a.net);
      if(lethal&&elapsed>=0)p.death=elapsed;
      const zoom=seats.length>40?1.09:tall?1.86:1.51;
      const grow=smooth(clamp(fly.progress*4))*(p.finalKO?1:1-u);
      Object.assign(p,fly,{size:mix(size,zoom,grow),land:recent?u:null});
      if(p.death!==null){
        const origin=contactPoint(frame,f);
        const fall=clamp(elapsed/500);
        const hard=f.reason==='launcher'||f.reason==='super';
        const height=hard?238:112;
        const endX=center+side*(tall?372:686);
        const endY=boxer.ground+28+(p.n%4)*14;
        p.landing={x:endX,y:endY,size:zoom};
        const lift=4*fall*(1-fall)*height;
        p.x=mix(origin.x,endX,1-(1-fall)**2);
        p.y=mix(origin.y,endY,fall*fall)-lift;
        if(elapsed>500){
          const bounce=clamp((elapsed-500)/160);
          p.y-=Math.sin(Math.PI*bounce)*18;
          p.x+=side*30*bounce;
        }
        if(elapsed>=1150&&!a.eliminated){
          p.x=homeX;p.y=homeY;p.size=size;
        }
      }else{
        const back=smooth(u);
        p.x=mix(p.x,homeX,back);p.y=mix(p.y,homeY,back)-Math.sin(back*Math.PI)*60;
      }
      p.r=16*p.size;
    }else if(a.active&&a.nextAt!=null&&a.nextAt>t&&a.nextAt-t<900){
      const u=smooth(1-(a.nextAt-t)/900);
      p.x=mix(homeX,s.gunX+side*Math.min(184,s.gunX*.67),u);
      p.y=mix(homeY,s.gunY+(tall?195:75),u);
      p.loading=u;p.running=true;
    }
    return p;
  });
  const fixed=markers.filter(p=>!p.shot&&!p.loading);
  for(const p of markers)if(p.shot||p.loading){separate(p,fixed,frame);fixed.push(p);}
  return {...frame,stations,markers,active};
}
export function planBoss(a,scene){
  const {portrait,w}=scene.viewport,width=portrait?1080:1920,k=w/width;
  a.ground('city','#435560','#181716');
  for(const p of layoutBoss(width,portrait?1920:1080,scene.boss).markers){
    a.actor(p.n,p.x*k,p.y*k,p.size*.62*k,'#af8b59');
  }
}
