import {sealLayout,courts} from './seal-layout.js';
import {createArmy} from './seal-actors.js';
import {paintHud,words,plaque} from './seal-hud.js';

const ta=Math.PI*2;
function surface(w,h){
  const tile=document.createElement('canvas');tile.width=w;tile.height=h;
  return tile;
}

function valley(c,image){
  const {width:w,height:h}=c.canvas;
  if(image?.naturalWidth)c.drawImage(image,0,0,w,h);
  else{
    c.fillStyle='#62573e';c.fillRect(0,0,w,h);
    c.fillStyle='#27555a';c.fillRect(0,h*.49,w,h*.105);
    c.fillStyle='#94754f';c.fillRect(w*.45,0,w*.1,h);
  }
  const light=c.createLinearGradient(0,0,0,h);
  for(const [k,tint] of [[0,'#100d17c9'],[.21,'#10142518'],[.69,'#120d1c10'],[.84,'#180f182e'],[.93,'#070612ce'],[1,'#110e14']])light.addColorStop(k,tint);
  c.fillStyle=light;c.fillRect(0,0,w,h);
  const edge=c.createRadialGradient(w/2,h/2,110,w/2,h/2,1120);
  edge.addColorStop(.48,'#0a071000');edge.addColorStop(.91,'#130d1945');edge.addColorStop(1,'#100a1ac2');
  c.fillStyle=edge;c.fillRect(0,0,w,h);
}

function badge(m,slot,name,tall){
  const w=slot.width,fs=w<80?14:Math.min(tall?25:21,Math.max(16,slot.height*.275));
  const h=Math.ceil(fs)+(slot.height<58?2:9);
  const d=courts[m.team],captive=m.status==='captive',out=m.status==='out';
  const alert=m.marked||captive,code=m.n,sign=out?'✕ ':captive?'⌛ ':m.idle?'ᴢ ':m.status==='wounded'?'✚ ':m.offer?'⚑ ':m.debt?'◆ ':'';
  const tint=captive?'#ffb898':m.marked?'#ffee9b':out?'#c5bbac':d.light;
  const plate=surface(w,h+(slot.height<58?1:6)),c=plate.getContext('2d');
  c.font='bold '+fs+'px "Segoe UI",Arial,sans-serif';
  // Allow a slightly narrower typeface before shortening a long Twitch name.
  const available=w<80?(w-14)*1.5:(w-21)*1.22;
  let text=name&&name!=='Player '+code?Array.from(name):[];
  function build(short){
    return sign+code+(text.length?' '+text.join('')+(short?'…':''):'');
  }
  let line=build(false);
  while(text.length>2&&c.measureText(line).width>available){
    text.pop();line=build(true);
  }
  const len=Math.min(w-1,Math.max(44,c.measureText(line).width+22));
  plaque(c,w/2,h/2+1,len,h-1,captive?'#721f20f7':out?'#211e22da':d.plate+'ea',tint,7);
  words(c,line,w/2,h/2+1,fs,alert||out?tint:'#fff6df',len-13);
  c.fillStyle=tint;c.beginPath();c.moveTo(w/2-5,h);c.lineTo(w/2+5,h);c.lineTo(w/2,h+6);c.fill();
  return plate;
}

// Keep location and movement a presentation detail. All jobs and points
// come from the same public snapshot in either aspect ratio.
function travel(u,now){
  const p=Math.max(0,Math.min(1,(now-u.begin)/u.duration));
  const f=p*p*(3-2*p);
  return {x:u.from.x+(u.slot.x-u.from.x)*f,y:u.from.y+(u.slot.y-u.from.y)*f,walking:p<1};
}

// Short trestles keep the escort's reserve on timber when both banks fill.
function trestle(c,x,y,r,forge){
  const left=x-r,right=x+r,d=Math.min(17,r*.42);
  c.save();
  c.fillStyle=forge?'#391414a3':'#08161da3';
  c.beginPath();c.ellipse(x+4,y+d+7,r+4,d,0,0,ta);c.fill();
  c.fillStyle=forge?'#282233':'#382320';
  c.fillRect(left,y+d-3,r*2,8);
  for(const side of [-1,1]){
    c.fillStyle=forge?'#2e2123':'#342325';
    c.fillRect(x+side*(r-6)-4,y+d,8,11);
    c.fillStyle=forge?'#c17840':'#856344';
    c.fillRect(x+side*(r-6)-3,y+d,2,9);
  }
  for(let i=0;i<5;i++){
    c.fillStyle=forge?(i%2?'#7a5547':'#937269'):(i%2?'#a17444':'#be935d');
    const t=y-d+i*d*.4;
    c.fillRect(left,t,r*2,d*.4);
    c.fillStyle=forge?'#4f3230':'#57392a';
    c.fillRect(left,t,r*2,1.5);
  }
  c.fillStyle='#2d2530';
  for(const tx of [left,right-6]){
    c.fillRect(tx,y-d,6,d*2+5);
    c.fillStyle='#c0a379';c.fillRect(tx+1,y-d,3,d*2);
    c.fillStyle='#2d2530';c.fillRect(tx+1,y+d-4,3,3);
  }
  c.restore();
}
function formation(c,draw,a,now,t){
  const {x,y,walking}=a.point,{m,slot,plate}=a;
  const colors=courts[m.team],left=m.team===0,dir=left?1:-1;
  const size=Math.max(14,Math.min(slot.height-plate.height-3,slot.width*.6,91));
  const wounded=m.status==='wounded',captive=m.status==='captive',out=m.status==='out';
  const tick=t+m.n*.63;
  const r=Math.max(15,size*.46);
  c.save();c.translate(x,y-5);
  c.beginPath();c.ellipse(0,0,r,r*.3,0,0,ta);
  c.fillStyle=colors.shade+'a7';c.fill();
  c.strokeStyle=wounded?'#ff8965':colors.bright;c.lineWidth=2.2;c.stroke();
  if(m.marked||captive){
    const ring=r+5+(t*28%17);
    c.beginPath();c.ellipse(0,0,ring,ring*.57,0,0,ta);
    c.strokeStyle=captive?'#ff9b73':'#fff2a1';c.lineWidth=3;c.stroke();
  }
  if(out){
    c.strokeStyle='#1a1221';c.lineWidth=5;c.beginPath();c.moveTo(-9,-size*.6);c.lineTo(9,0);c.moveTo(9,-size*.6);c.lineTo(-9,0);c.stroke();
  }else if(captive){
    draw(c,0,0,size*.7,m.team,'guard',tick*.35,dir);
    c.fillStyle='#2a1523e3';
    for(let i=-2;i<=2;i++)c.fillRect(i*size*.14,-size*.9,3,size*.87);
    words(c,Math.ceil(m.captiveIn)+'s',0,-size*.45,Math.min(size*.53,25),'#ffddbb',slot.width-4);
  }else{
    const horse=m.job==='flank',fight=walking||m.job==='escort'?false:(tick%4>2.72);
    // A large formation has an officer and two shield bearers. At high
    // density each miniature represents one player to preserve legibility.
    if(slot.width>128&&size>52){
      for(const i of [-1,1])draw(c,i*size*.52,-size*.12,size*.62,m.team,'guard',tick*.45+i*.24,dir);
    }
    const style=horse?(fight?'charge':'horse'):fight?'fight':'guard';
    draw(c,0,0,size,m.team,style,tick*(walking?1.5:fight?1:.36),dir);
  }
  if(m.debt)words(c,'◆'+m.debt,0,-size*.15,Math.min(size*.55,18),'#ffe07f',slot.width);
  c.drawImage(plate,-plate.width/2,-size-plate.height);
  const elapsed=(now-m.at)/1000;
  const cue={score:'+1',repay:'Debt paid',ransom:'Pardon',rescue:'Free',wound:'Wounded',lift:'Lift',magic:'Arcana'}[m.effect];
  if(cue&&elapsed>=0&&elapsed<1.8){
    c.globalAlpha=Math.min(1,(1.8-elapsed)*2);
    words(c,cue,0,-size*.58-elapsed*9,Math.min(26,slot.width*.4),m.effect==='wound'?'#ffb69e':'#ffe483',slot.width);
  }
  c.restore();
}

function shimmer(c,s,w,h,t){
  const tall=h>w,forge=s.campaign==='ironforge';
  for(let i=0;i<130;i++){
    const a=i*17.51+t*.93,part=i*43.83;
    const u=(part+t*.045)%1,x=u*w;
    if(Math.abs(u-.5)<(tall?.075:.05))continue;
    const y=h*((tall?.504:.537)+Math.sin(part*1.63)*.022+.008*Math.cos(a));
    c.fillStyle=forge?'#ffcd69':'#d2ffff';
    c.globalAlpha=Math.max(0,Math.sin(2*a))*.59;
    c.fillRect(x,y,3+Math.cos(part)*3+(forge?1:7),forge?4:2);
  }
  c.globalAlpha=1;
  // Point-light flutter and angled embers by the fort lamps.
  for(const side of [-1,1]){
    const x=w*(.5+side*(tall?.051:.029)),y=h*.239;
    const halo=c.createRadialGradient(x,y,1,x,y,42+Math.cos(t*10+side)*6);
    halo.addColorStop(0,'#fffbd7');halo.addColorStop(.1,'#ffbc4ccc');halo.addColorStop(1,'#ff922000');
    c.fillStyle=halo;c.fillRect(x-50,y-50,100,100);
  }
  c.fillStyle=forge?'#ffbb54':'#ffe2a5';
  for(let i=0;i<62;i++){
    const p=(i*.3253+t*(.12+.01*Math.sin(i)))%1;
    c.globalAlpha=Math.sin(p*Math.PI)*.75;
    c.fillRect((i*179+t*5)%w+11*Math.sin(p*7+i),h*(.95-.29*p)-i%5*118,2+i%3,2);
  }
  c.globalAlpha=1;
}

function front(c,draw,s,t){
  const {width:w,height:h}=c.canvas,tall=h>w,x=w/2;
  const advance=1-Math.min(1,s.impactIn/25);
  const span=tall?66:128;
  // Patrols on the approach, the timber convoy and the enemy vanguard.
  for(const side of [-1,1]){
    const team=side<0?0:1;
    for(let i=0;i<5;i++){
      const px=x+side*(span+(i%3)*19);
      const py=h*(tall?.311:.36)+Math.floor(i/3)*18;
      draw(c,px,py,32,team,'guard',t*.64+i,-side);
    }
  }
  const convoy=s.phase==='convoy';
  const y=h*(convoy?.739-.352*advance:.375-.105*advance);
  if(convoy||advance<.87){
    for(let i=0;i<2;i++){
      const py=y+i*55;
      draw(c,x-7,py,tall?49:39,0,'cart',t*1.5,1);
      for(const side of [-1,1])draw(c,x+side*(tall?64:46),py+18,37,side<0?0:1,'guard',t+side,-side);
    }
  }
  const base=h*(convoy?.887-.084*advance:.723-.328*advance);
  for(let i=0;i<18;i++){
    const px=x+(i%6-2.5)*(tall?26:36)+Math.sin(t*2+i)*4;
    const py=base+Math.floor(i/6)*22+Math.sin(t+i)*3;
    draw(c,px,py,i%4?36:49,2,i%4?'fight':'horse',t+i*.43,i%6>2?-1:1);
  }
  // High parabolic arrows rain on the invading force near an impact.
  if(s.impactIn<15||!convoy){
    for(let i=0;i<11;i++){
      const f=(t*.84+i*.162)%1,dir=i%2?1:-1;
      const tx=x+Math.cos(i*4)*96;
      const ax=tx+dir*(1-f)*w*.19;
      const ay=base+12+(1-f)*(h*.38-base)-Math.sin(Math.PI*f)*h*.136;
      if(f<.86){
        c.strokeStyle='#fff0cfbd';c.lineWidth=2;c.beginPath();c.moveTo(ax,ay);
        c.lineTo(ax+dir*18,ay-(base-h*.38-Math.cos(f*Math.PI)*h*.4)*.043);c.stroke();
      }else{
        c.fillStyle='#ffc673';c.globalAlpha=(1-f)*5;
        for(let n=0;n<6;n++)c.fillRect(ax+Math.cos(n)*(f-.85)*140,ay+Math.sin(n)*(f-.85)*140,4,3);
        c.globalAlpha=1;
      }
    }
  }
}

const maps={
  europe:['valley','pass'],ironforge:['forge-wide','forge-tall'],demacia:['keep-wide','keep-tall']
};

export function createSeal(root){
  const canvas=surface(1,1);
  canvas.className='gm-seal-canvas';canvas.setAttribute('role','img');
  root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false}),army=createArmy();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let v,atlas,floor,hud,key,frame=0,received=0,last=0,dead=false,slots=new Map();
  function paint(time){
    const {width:w,height:h}=canvas;
    const s=v.scene.seal;
    const now=v.scene.now+(!motion.matches&&v.phase==='open'?Math.min(1200,Math.max(0,time-received)):0);
    const t=motion.matches?1:now/1000;
    c.drawImage(floor,0,0);
    shimmer(c,s,w,h,t);
    front(c,army.draw,s,t);
    const list=[...slots.values()];
    for(const a of list)a.point=travel(a,now);
    for(const a of list){
      const {x,y}=a.slot;
      if(a.m.job==='escort'&&y/h>.444&&y/h<.609){
        trestle(c,x,y-4,Math.min(73,a.slot.width*.495),s.campaign==='ironforge');
      }
    }
    for(const a of list){
      const b=slots.get(a.m.debt);
      if(!b)continue;
      const start=a.point,end=b.point;
      c.save();c.lineWidth=6;c.strokeStyle='#27110eda';
      c.beginPath();c.moveTo(start.x,start.y);
      c.quadraticCurveTo((start.x+end.x)/2,(start.y+end.y)/2+108,end.x,end.y);
      c.stroke();c.setLineDash([8,5]);c.lineDashOffset=-t*18;
      c.lineWidth=4;c.strokeStyle='#ffde70';c.stroke();c.restore();
    }
    list.sort((a,b)=>Number(a.m.marked)-Number(b.m.marked)||a.point.y-b.point.y);
    for(const a of list)formation(c,army.draw,a,now,t);
    c.drawImage(hud,0,0);
  }
  function refresh(time){
    frame=0;
    if(dead||document.hidden||motion.matches||v.phase!=='open')return;
    if(time-last>=32){paint(time);last=time}
    frame=requestAnimationFrame(refresh);
  }
  function resume(){if(!dead&&v&&!frame)frame=requestAnimationFrame(refresh)}
  function resize(tall,art){
    key=art;slots.clear();
    const w=canvas.width=tall?1080:1920,h=canvas.height=tall?1920:1080;
    floor=surface(w,h);hud=surface(w,h);
    canvas.dataset.ready='false';
    const image=atlas=new Image();
    image.onload=()=>{
      if(!dead&&atlas===image){
        valley(floor.getContext('2d'),image);
        canvas.dataset.ready='true';
        paint(received);
      }
    };
    image.onerror=()=>{
      if(!dead&&atlas===image&&art!==maps.europe[Number(tall)])
        image.src=new URL('./seal-'+maps.europe[Number(tall)]+'.webp',import.meta.url).href;
    };
    image.src=new URL('./seal-'+art+'.webp',import.meta.url).href;
    valley(floor.getContext('2d'));
  }
  function update(snapshot){
    if(dead)return;
    const old=v;v=snapshot;received=performance.now();
    const {seal:s,now,viewport:{portrait:tall}}=v.scene;
    const art=(maps[s.campaign]||maps.europe)[Number(tall)];
    if(key!==art)resize(tall,art);
    if(!old||old.round!==v.round||now<old.scene.now)slots.clear();
    const names=new Map((v.scene.crew||v.crew||[]).map(p=>[p.number,p.label||p.name]));
    const units=new Map(s.units.map(m=>[m.n,m])),next=new Map();
    for(const slot of sealLayout(canvas.width,canvas.height,s.units)){
      const n=slot.n,m=units.get(n),name=names.get(n);
      const prior=slots.get(n),pkey=[slot.width,slot.height,name,m.status,m.team,m.marked,m.debt,m.offer,m.idle].join('/');
      const plate=prior?.pkey===pkey?prior.plate:badge(m,slot,name,tall);
      const el={slot,m,plate,pkey};
      if(prior&&!motion.matches&&v.phase==='open'){
        if(prior.slot.x===slot.x&&prior.slot.y===slot.y)next.set(n,{...prior,...el});
        else{
          const from=travel(prior,now),duration=Math.min(3200,500+Math.hypot(from.x-slot.x,from.y-slot.y)*2.7);
          next.set(n,{...el,from,duration,begin:now});
        }
      }else next.set(n,{...el,from:slot,duration:1,begin:now-1});
    }
    slots=next;
    paintHud(hud.getContext('2d'),s,v,names);
    canvas.setAttribute('aria-label','The Fourth Seal. '+s.city+'. Stag '+s.seals[0]+', Raven '+s.seals[1]+'. '+s.units.length+' captains. '+(s.event||s.tip||''));
    paint(received);last=received;resume();
  }
  function change(){if(v)update(v)}
  document.addEventListener('visibilitychange',resume);
  motion.addEventListener('change',change);
  function destroy(){
    dead=true;cancelAnimationFrame(frame);
    if(atlas)atlas.onload=atlas.onerror=null;
    document.removeEventListener('visibilitychange',resume);
    motion.removeEventListener('change',change);
    slots.clear();army.clear();canvas.remove();
  }
  return {update,destroy};
}
