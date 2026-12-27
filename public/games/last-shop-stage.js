import * as actors from './last-shop-actors.js';
import {shopLayout,metal,roles} from './last-shop-layout.js';
import {shopHud,text,path} from './last-shop-hud.js';
import {atmosphere,bench,clamp,delivery,glow,party} from './last-shop-effects.js';
import {identity,fitName} from './nameplates.js';

function layer(width,height){
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  return canvas;
}

// Rasterise each label only on a name or density change. The crew number
// persists even if the host hides Twitch names or a tag needs truncation.
function label(m,slot){
  const size=slot.h>=37?17:slot.w<68?13:14;
  const tag=identity(m.id,{label:m.name});
  // Let the canvas condense a short handle beside a two-digit apron.
  const {b,seat,text:short}=fitName(tag,size,slot.w<68?slot.w+9:slot.w-6);
  const badge=layer(Math.min(slot.w,b+7),size+7);
  const c=badge.getContext('2d');
  const col=metal[m.job],w=badge.width,h=badge.height;
  path(c,[0,3,3,0,w-3,0,w,3,w,h-3,w-3,h,3,h,0,h-3],'#100c16da');
  c.fillStyle=col;c.fillRect(0,h-2,w,2);
  c.textAlign='center';c.textBaseline='middle';
  c.font='bold '+(size-1)+'px "Segoe UI", sans-serif';
  c.fillText(String(m.id),short?seat/2+2:w/2,h/2-1);
  if(short){
    c.fillStyle='#fff6e2';c.textAlign='left';
    c.fillText(short,seat+3,h/2-1,w-seat-6);
  }
  return badge;
}
function travel(p,now){
  const t=clamp((now-p.start)/p.duration);
  const z=t*t*(3-2*t);
  return {x:p.x+(p.slot.x-p.x)*z,y:p.y+(p.slot.y-p.y)*z+p.arc*4*t*(1-t),walking:t<1};
}
function drawWorker(c,p,now,t,reduce,shop){
  const {slot,m,badge}=p;
  const {x,y,walking}=travel(p,now);
  const color=metal[m.job],h=slot.h;
  const age=now-m.at,phase=(t+p.m.id*.219)%2.15;
  const facing=walking?Math.sign(slot.x-p.x)||1:roles.indexOf(m.job)%2?1:-1;
  const rushed=m.rush>0||m.effect==='rush'&&age<1300;
  const active=shop.phase==='clash';
  const action=shop.outcome==='victory'?'celebrate':walking?'walk':
    active&&age<1260?'attack':phase<1.53?'work':'carry';
  if(m.marked||rushed){
    c.save();c.globalCompositeOperation='lighter';
    glow(c,x,y-h*.45,h*1.4,m.marked?'#ffda75':color,m.marked?.8:.42);c.restore();
    c.strokeStyle=m.marked?'#fff5b5':color;c.lineWidth=m.marked?3:1.8;
    c.beginPath();c.ellipse(x,y,h*.74,h*.24,0,0,Math.PI*2);c.stroke();
  }
  if(!walking&&!active)bench(c,x,y,h,m.job,facing,t);
  actors.drawKeeper(c,{id:m.id,job:m.job,x,y,h,time:t*(rushed?1.42:1),action,facing});
  if(!reduce&&!walking&&action==='work'&&phase<.43){
    const pct=phase/.43;
    c.fillStyle=color;
    for(let j=-1;j<=1;j++){
      const dy=y-h*(.55+Math.sin(pct*2.1)*(.4-.13*Math.abs(j)));
      c.fillRect(x+facing*h*.56+j*pct*h*.36,dy,2,3);
    }
  }
  const top=Math.round(y-h-badge.height);
  const left=Math.round(x-badge.width/2);
  c.drawImage(badge,left,top);
  if(m.sparks||rushed){
    for(let i=0;i<(rushed?2:m.sparks);i++){
      c.fillStyle=rushed?'#fffbe5':'#ffca58';
      c.fillRect(left+2+i*8,top+badge.height-2,6,3);
    }
  }
  // All !me requests retain their rings. Only the latest gets a full label.
  if(shop.callout===m.id){
    const name=m.name+'   /   '+m.score+' pts';
    const radius=Math.min(172,Math.max(105,name.length*5.65));
    const center=Math.max(radius+12,Math.min(c.canvas.width-radius-12,x));
    const y0=top-48;
    path(c,[center-radius,y0,center+radius,y0,center+radius,y0+34,center+9,y0+34,
      center,y0+45,center-9,y0+34,center-radius,y0+34],'#241719','#ffe385',2);
    text(c,center,y0+17,name,20,'#fff9d4',2*radius-12);
  }
}
function paintFloor(c,source,w,h){
  c.fillStyle='#201927';c.fillRect(0,0,w,h);
  c.imageSmoothingQuality='high';
  if(source.naturalWidth)c.drawImage(source,0,0,w,h);
  const vignette=c.createRadialGradient(w/2,h*.51,60,w/2,h*.51,Math.max(w,h)*.64);
  vignette.addColorStop(0,'#1b0b1a03');vignette.addColorStop(.64,'#1f0e2217');
  vignette.addColorStop(1,'#0c051662');c.fillStyle=vignette;c.fillRect(0,0,w,h);
}

// The server owns every delivery and health change. The presentation only
// interpolates walk cycles, couriers, the attack forecast and impact effects.
export function createLastShop(root){
  const canvas=layer(1,1);
  canvas.className='gm-lastshop';canvas.setAttribute('role','img');
  root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let floor,hud,source,v,frame=0,received=0,last=0,dead=false;
  let workers=new Map(),sorted=[],tall,layoutKey='',slots;
  function paint(time){
    const {width:w,height:h}=canvas;
    const {shop:s,now:stamp,started}=v.scene;
    const elapsed=!reduce.matches&&v.phase==='open'&&s.crew.length?Math.max(0,time-received):0;
    const now=stamp+elapsed;
    const t=reduce.matches?1:(started?now:time)/1000;
    c.drawImage(floor,0,0);
    atmosphere(c,w,h,tall,t,s);
    if(started&&!reduce.matches&&!s.outcome){
      // At most two visible delivery trails per trade per batch.
      const runs=[0,0,0,0];
      for(const p of sorted){
        const m=p.m,job=roles.indexOf(m.deliveredJob);
        if(job<0)continue;
        if(m.effect!=='work'&&m.effect!=='rush'&&m.effect!=='strike')continue;
        const progress=(now-m.at-85*(m.id%5))/1350;
        if(progress>0&&progress<1&&runs[job]++<2){
          const ty=h*(s.phase==='clash'?(tall?.214:.32):.51);
          const point=travel(p,now);
          delivery(c,point.x,point.y-12,progress,metal[m.deliveredJob],w/2+(job%2?44:-44),ty);
        }
      }
    }
    party(c,w,h,tall,v,now,t,reduce.matches);
    for(const p of sorted)drawWorker(c,p,now,t,reduce.matches,s);
    c.drawImage(hud,0,0);
  }
  function refresh(time){
    frame=0;
    if(dead||document.hidden||reduce.matches||v.phase!=='open')return;
    if(time-last>=32){paint(time);last=time}
    frame=requestAnimationFrame(refresh);
  }
  function resume(){
    if(!dead&&v&&!frame)frame=requestAnimationFrame(refresh);
  }
  function resize(portrait){
    tall=portrait;layoutKey='';workers.clear();
    const w=canvas.width=tall?1080:1920,h=canvas.height=tall?1920:1080;
    floor=layer(w,h);hud=layer(w,h);
    const img=source=new Image();
    const load=()=>{
      if(dead||source!==img)return;
      paintFloor(floor.getContext('2d'),img,w,h);
      if(v)paint(performance.now());
    };
    img.onload=load;
    img.onerror=()=>{
      if(!dead&&source===img)console.warn('Last Shop artwork unavailable',img.src);
    };
    img.src=new URL(tall?'./last-shop-spire.webp':'./last-shop-hall.webp',import.meta.url).href;
    paintFloor(floor.getContext('2d'),img,w,h);
  }
  function update(snapshot){
    const prev=v;
    v=snapshot;received=performance.now();
    const {shop:s,viewport,now}=v.scene;
    if(tall!==viewport.portrait)resize(viewport.portrait);
    if(!prev||prev.round!==v.round||prev.scene.now>now)workers.clear();
    const key=s.crew.map(m=>m.id+m.job).join(',');
    if(key!==layoutKey||!slots){
      slots=shopLayout(canvas.width,canvas.height,s.crew);layoutKey=key;
    }
    const next=new Map();
    const roster=new Map(s.crew.map(m=>[m.id,m]));
    sorted=slots.map(slot=>{
      const m=roster.get(slot.id),old=workers.get(slot.id);
      const badge=old&&old.m.name===m.name&&old.m.job===m.job&&old.slot.w===slot.w&&old.slot.h===slot.h?
        old.badge:label(m,slot);
      let p;
      if(old&&!reduce.matches&&v.phase==='open'){
        if(old.slot.x===slot.x&&old.slot.y===slot.y)p={...old,m,badge,slot};
        else{
          const {x,y}=travel(old,now);
          const distance=Math.hypot(slot.x-x,slot.y-y);
          const duration=Math.min(3200,420+distance*2.8);
          p={m,badge,slot,x,y,start:now,duration,arc:Math.sign(slot.x-x)*Math.min(distance/6,48)};
        }
      }else p={m,slot,badge,x:slot.x,y:slot.y,start:now-1,duration:1,arc:0};
      next.set(slot.id,p);
      return p;
    }).sort((a,b)=>Number(a.m.id===s.callout)-Number(b.m.id===s.callout)||
      Number(a.m.marked)-Number(b.m.marked)||a.slot.y-b.slot.y);
    workers=next;
    const guidance=s.outcome?({victory:'Raid victory.',fallen:'The party fell.',escaped:'The king escaped.'})[s.outcome]:
      s.solo?'Try '+s.solo.cmd+' to '+s.solo.label.toLowerCase()+'.':s.tip;
    canvas.setAttribute('aria-label','Last Shop Before the Boss. '+s.crew.length+' worker'+(s.crew.length===1?'':'s')+
      '. Round '+s.round+'. Party '+s.party+'%. Cinder King '+s.boss+'%. '+guidance);
    shopHud(hud.getContext('2d'),v);
    paint(received);last=received;resume();
  }
  const change=()=>{if(v)update(v)};
  document.addEventListener('visibilitychange',resume);
  reduce.addEventListener('change',change);
  function destroy(){
    dead=true;
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',resume);
    reduce.removeEventListener('change',change);
    if(source)source.onload=source.onerror=null;
    workers.clear();sorted=[];actors.clearKeepers();
    canvas.remove();
  }
  return {update,destroy};
}
