import {corkLayout} from './cork-layout.js';
import {paintCorkHud,corkLabel} from './cork-hud.js';
import {surface,workshop,furnishings,storeRoom,draw,shade,glow,oval,words,pearl,silver,num,gold,mint,cream,coral} from './cork-art.js';

function room(c,image){
  const {width:w,height:h}=c.canvas,tall=h>w;
  if(image?.naturalWidth)c.drawImage(image,0,0,w,h);
  else{
    c.fillStyle=shade(c,0,0,0,h,'#2c1318','#b96f42','#3a161b');c.fillRect(0,0,w,h);
    for(let y=h/4;y<h;y+=64){
      c.fillStyle='#270c1838';c.fillRect(0,y,w,3);
    }
  }
  c.fillStyle=shade(c,0,0,0,tall?574:305,'#170c17ef','#180b14d4','#1b0e18cf','#130c1700');
  c.fillRect(0,0,w,tall?574:305);
  c.fillStyle=shade(c,0,h*.74,0,h,'#11081300','#220d1488');c.fillRect(0,h*.74,w,h*.26);
}

function short(c,label,w){
  const chars=Array.from(label);
  if(c.measureText(label).width<=w)return label;
  do chars.pop();while(chars.length&&c.measureText(chars.join('')+'…').width>w);
  return chars.length?chars.join('')+'…':'';
}

// Riveted counter fascia. The number and silver survive even at 11 × 9.
function badge(rect,m,name,winner){
  const {width:w,height:h}=rect;
  const fs=Math.min(39,Math.max(17,Math.min(w*.129,h*.14)));
  const shown=name&&name!=='Player '+m.n&&name!==String(m.n);
  // Narrow portrait stalls have room beneath the balance for the public name.
  const stacked=shown&&w<116;
  const row=Math.ceil(fs*1.38)+5;
  const face=surface(w,row+(stacked?Math.ceil(fs):0)),c=face.getContext('2d');
  const y=face.height/2,r=fs*.44;
  c.font='bold '+fs+'px "Segoe UI",Arial,sans-serif';
  const code=num(m.n),amount=String(m.silver);
  const sw=c.measureText(amount).width+2.4*r;
  const nw=c.measureText(code).width;
  const available=w-sw-nw-fs*2;
  const label=shown?short(c,name,(stacked?w-14:available)*1.48):'';
  const span=label&&!stacked?Math.min(available,c.measureText(label).width):0;
  const size=stacked?w-4:Math.min(w-4,nw+sw+span+fs*(label?1.9:1.05));
  const left=(w-size)/2,right=w-left;
  const edge=winner?gold:m.warning?'#ff7650':m.status==='ready'?'#d59348':'#93765e';
  const faceColor=winner?'#79500e':m.warning?'#72251e':'#27151d';
  c.translate(w/2,y);
  c.beginPath();c.roundRect(-size/2,2-y,size,2*y-4,Math.min(9,fs*.24));
  c.fillStyle=shade(c,0,-y,0,y,faceColor,'#180f19');c.fill();
  c.strokeStyle=edge;c.lineWidth=2;c.stroke();
  c.translate(-w/2,-y);
  const line=row/2;
  words(c,code,left+fs*.31,line,fs,m.warning?'#ffbc91':gold,nw,'left');
  if(stacked)words(c,label,w/2,line+fs,fs-1,cream,w-14);
  else if(label)words(c,label,left+fs*.76+nw,line,fs,cream,span,'left');
  silver(c,right-sw-fs*.16+r,line,r);
  words(c,amount,right-fs*.29,line,fs,cream,sw-2*r,'right');
  return face;
}

function shutter(c,k,away){
  c.save();c.scale(k,k);
  for(let i=0;i<6;i++){
    c.fillStyle=i%2?'#58333a':'#74403a';c.fillRect(-61,-35+i*16,122,15);
    c.fillStyle='#ae704d';c.fillRect(-61,-35+i*16,122,2);
  }
  for(const d of [-1,1]){
    c.fillStyle='#34212a';c.fillRect(d*61-6,-40,12,108);
    c.fillStyle='#975339';c.fillRect(d*61-3,-39,3,108);
  }
  c.rotate(-.15);c.fillStyle=away?'#2f3334':'#7e2128';c.fillRect(-55,-8,110,37);
  words(c,away?'AWAY':'CLOSED',0,11,27,cream,103);
  c.restore();
}

function marks(c,m,k,winner,t){
  const left=-Math.max(k*63,26),right=-left;
  const r=Math.max(8,Math.min(30,k*16)),top=-k*24;
  if(winner||m.warning||m.stamped||m.regular){
    c.save();c.translate(left,top);c.scale(r/16,r/16);
    if(winner){
      draw(c,'M-18 11L-22 -11L-9 -3L0 -17L10 -3L22 -11L18 11Z',gold,'#663621',2);
    }else if(m.warning){
      draw(c,'M0 -23L20 15H-20Z','#b52926','#ffd07c',2.5);
      words(c,'!',0,2,27,cream,19);
    }else if(m.stamped){
      draw(c,'M-11 7L-14 26L0 20L12 25L10 7Z','#bd3631');
      oval(c,0,0,17,17,gold,'#6e2f1e',2.3);words(c,'6',0,-1,24,'#542116',21);
    }else pearl(c,0,0,14);
    c.restore();
  }
  if(m.citations===1){
    const x=left,y=k*15;
    oval(c,x,y,r*.88,r*.88,'#ba3626','#ffe0a7',1.5);
    c.save();c.translate(x,y);c.scale(r/16,r/16);
    draw(c,'M1 -13L-5 -1H3L-3 13',null,'#ffefd3',3);c.restore();
  }
  if(m.saleQueued){
    oval(c,right,top,r,r,'#124946',mint,2);
    c.save();c.translate(right,top);c.scale(r/16,r/16);draw(c,'M-8 0L-2 6L9 -7',null,cream,4);c.restore();
  }
  if(m.interventionQueued)pearl(c,right,top+2.35*r,r);
  if(m.saleQueued||winner){
    for(let i=0;i<4;i++){
      const f=(t*.83+i*.236)%1;
      const x=(7*Math.sin(i*8+t*2)+17+35*f)*k,y=(54-34*f)*k;
      c.globalAlpha=Math.sin(Math.PI*f);
      oval(c,x,y,Math.max(1,k*2),Math.max(1,k*2),winner?gold:mint);
    }
    c.globalAlpha=1;
  }
}

function counter(c,paint,a,t,now,motion,final){
  const {m,rect,plate,winner,k}=a;
  const {x,y,width:w,height:h}=rect;
  const clock=t+m.n*.89;
  const lift=motion?Math.sin(clock*3):0;
  const marked=!final&&now<m.markedUntil;
  const height=k*161+plate.height;
  const top=y-height/2;
  const base=top+k*51;
  const glowOn=marked||m.warning||winner;
  if(glowOn){
    c.save();c.translate(x,base+k*35);c.scale(1,.74);
    glow(c,0,0,k*103,marked?'#a1ffffed':winner?'#ffd344ef':'#ff4327eb');c.restore();
    c.beginPath();c.roundRect(x-w/2+3,y-h/2+3,w-6,h-6,Math.min(24,h*.15));
    c.strokeStyle=marked?mint:winner?gold:coral;c.lineWidth=4+1.4*lift;c.stroke();
  }
  c.save();c.translate(x,base);
  oval(c,0,94*k,84*k,16*k,'#19091980');
  if(m.status==='ready'){
    c.save();c.rotate(lift*.029);
    paint(c,'brewer',m.n,0,k*lift*2.5,k);c.restore();
    const stir=motion?Math.sin(clock*4):0;
    c.save();c.scale(k,k);c.translate(-6,54);c.rotate(-1.1+.14*stir);
    draw(c,'M0 0V-41',null,'#331926',6);draw(c,'M0 -3V-41',null,'#da9154',3);
    oval(c,0,-43,6,8,'#da9154','#371a22',1.7);c.restore();
  }else shutter(c,k,m.status==='away');
  paint(c,'bench',m.n,0,12*k,k);
  marks(c,m,k,winner,clock);
  c.restore();
  c.drawImage(plate,Math.round(x-w/2),Math.round(top+161*k));
  if(final)return;
  const age=now-m.lastAt;
  const feedback=m.feedback&&m.feedbackUntil>now;
  if(feedback||(m.lastDelta&&age>=0&&age<1400)){
    const text=feedback?m.feedback:(m.lastDelta>0?'+':'')+m.lastDelta;
    const fs=Math.min(37,Math.max(18,h*.16)),fy=top+fs*.65;
    c.save();
    if(!feedback&&motion)c.globalAlpha=Math.min(1,(1400-age)/380);
    const span=feedback?w-6:fs*2.1;
    c.fillStyle='#271623ed';c.fillRect(x-span/2,fy-fs*.6,span,fs*1.2);
    words(c,text,x,fy,fs,feedback||m.lastDelta<0?coral:mint,span-5);
    c.restore();
  }
}

function transfer(c,e,counters,now){
  if(e?.kind!=='mend'||e.n===e.helper)return;
  const start=counters.get(e.helper)?.rect,end=counters.get(e.n)?.rect;
  const age=(now-e.at)/1900;
  if(!start||!end||age<0||age>=1)return;
  for(let i=10;i>=0;i--){
    const f=Math.max(0,Math.min(1,(age*2)%1-i*.018));
    const p=age<.5?f:1-f;
    const x=start.x+(end.x-start.x)*p;
    const y=start.y+(end.y-start.y)*p-64*Math.sin(Math.PI*p);
    if(i)oval(c,x,y,11-i,11-i,age<.5?'#b6fff09c':'#ffcf679c');
    else (age<.5?pearl:silver)(c,x,y,21);
  }
}

function welcome(c,w,h){
  const y=h*.56,x=w/2;
  c.save();c.translate(x,y);
  glow(c,0,0,580,'#35141ce8');
  const sheet=shade(c,0,-150,0,160,'#58271a','#321520','#210e1b');
  draw(c,'M-373 -119H-118Q0 -195 118 -119H373L399 -91V94L375 120H107Q0 166 -107 120H-375L-399 94V-91Z',sheet,'#26101a',15);
  draw(c,'M-367 -110H-114Q0 -181 114 -110H367L389 -87V90L370 110H107Q0 157 -107 110H-370L-389 90V-87Z',null,gold,3);
  words(c,'The Crooked Cork',0,-49,72,gold,689,'center',true);
  words(c,'Type !brew hush in chat',0,27,49,cream,690);
  words(c,'Claim a stall and make your first sale',0,83,29,'#fbc893',688);
  c.restore();
}

export function createCork(root){
  const canvas=surface(1,1),paint=workshop();
  canvas.className='gm-cork-canvas';canvas.setAttribute('role','img');root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let floor,art,key,v,last=0,received=0,frame=0,dead=false,counters=new Map();
  const portraits=new Image();
  const ready=()=>{
    if(dead||!v)return;
    canvas.dataset.ready=String(Boolean(art?.naturalWidth&&portraits.naturalWidth));
    render(received);
  };
  portraits.onload=ready;
  portraits.src=new URL('./cork-guests.webp',import.meta.url).href;

  function resize(tall,next){
    key=next;canvas.dataset.ready='false';
    canvas.width=tall?1080:1920;canvas.height=tall?1920:1080;
    floor=surface(canvas.width,canvas.height);
    const brush=floor.getContext('2d');
    room(brush);
    const image=art=new Image();
    image.onload=()=>{if(!dead&&art===image){room(brush,image);ready()}};
    image.onerror=()=>{
      if(dead||art!==image)return;
      image.onerror=null;
      if(next.includes('-'))image.src=new URL('./cork-'+(tall?'tall':'wide')+'.webp',import.meta.url).href;
    };
    image.src=new URL('./cork-'+next+'.webp',import.meta.url).href;
  }
  function render(time){
    const {width:w,height:h}=canvas;
    const s=v.scene.cork,play=v.phase==='open'&&!motion.matches;
    const dt=play?Math.max(0,Math.min(time-received,1400)):0;
    const now=v.scene.now+dt,t=motion.matches?0:now*.001;
    c.drawImage(floor,0,0);
    if(play){
      c.fillStyle='#ffcf68';
      for(let i=0;i<67;i++){
        const p=(i*.318+t*.048)%1;
        c.globalAlpha=Math.sin(Math.PI*p)*.7;
        c.fillRect((i*248.7+21*Math.sin(t+i))%w,h*(.92-p*.77),i%3+1,i%3+2);
      }
      c.globalAlpha=1;
    }
    if(!counters.size&&!s.closed&&v.phase!=='ended')welcome(c,w,h);
    if(counters.size&&counters.size<=4){
      for(const a of counters.values())furnishings(c,a,t);
      if(counters.size===2||counters.size===3){
        for(const rect of stockRooms){
          if(!counters.has(rect.n))storeRoom(c,rect.x,rect.y+51,Math.min(1.7,rect.width/267),t);
        }
      }
    }
    for(const a of counters.values())counter(c,paint,a,t,now,play,v.phase==='ended');
    if(play)transfer(c,s.lastEvent,counters,now);
    paintCorkHud(c,s,v.phase,portraits,t,Math.ceil(Math.max(0,s.remainingMs-dt)/1000),v.scene.crew||v.crew||[]);
  }
  function tick(time){
    frame=0;
    if(dead||!v||document.hidden||motion.matches||v.phase!=='open')return;
    if(time-last>=32){render(time);last=time}
    frame=requestAnimationFrame(tick);
  }
  function resume(){
    if(!v||dead)return;
    if(!frame)frame=requestAnimationFrame(tick);
  }
  let stockRooms=[];
  function update(snapshot){
    if(dead)return;
    v=snapshot;received=performance.now();
    const {cork:s,viewport:{portrait:tall}}=v.scene;
    const next=(['undermine','zaun'].includes(s.campaign)?s.campaign+'-':'')+(tall?'tall':'wide');
    if(key!==next)resize(tall,next);
    if(s.slots.length===2||s.slots.length===3)stockRooms=corkLayout(canvas.width,canvas.height,[{n:3},{n:4}]);
    const names=new Map((v.scene.crew||v.crew||[]).map(p=>[p.number,p.label]));
    const seats=new Map(s.slots.map(m=>[m.n,m]));
    const nextCounters=new Map();
    for(const rect of corkLayout(canvas.width,canvas.height,s.slots)){
      const m=seats.get(rect.n),name=names.get(m.n),winner=s.winners.includes(m.n);
      const stamp=[rect.width,rect.height,m.status,m.warning,winner,m.silver,name].join('/');
      const old=counters.get(m.n);
      const plate=old?.stamp===stamp?old.plate:badge(rect,m,name,winner);
      const k=Math.min(rect.width/172,(rect.height-plate.height)/163,3.8);
      nextCounters.set(m.n,{rect,m,stamp,plate,k,winner});
    }
    counters=nextCounters;
    canvas.setAttribute('aria-label',corkLabel(s,v.phase));
    render(received);last=received;resume();
  }
  function destroy(){
    dead=true;cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',resume);motion.removeEventListener('change',resume);
    portraits.onload=null;
    if(art)art.onload=art.onerror=null;
    canvas.remove();counters.clear();
  }
  document.addEventListener('visibilitychange',resume);motion.addEventListener('change',resume);
  return {update,destroy};
}
