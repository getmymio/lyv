import {clamp,contactPoint} from './boss-layout.js';
import {bloodSpray} from './boss-blood.js';
export {bloodFloor} from './boss-blood.js';

// Decoding is shared across the host desk and any subsequent rematch.
let courts;
export function prepareCourt(){
  if(courts)return courts;
  const sources={
    jinra:import('./boss-court.js').then(m=>m.courtArt),
    vertical:import('./boss-tall.js').then(m=>m.tallArt),
    vey:import('./boss-vey.js').then(m=>m.art),
    brann:import('./boss-brann.js').then(m=>m.art),
    sova:import('./boss-sova.js').then(m=>m.art),
    raze:import('./boss-raze.js').then(m=>m.art),
    varro:import('./boss-varro.js').then(m=>m.art),
    silt:import('./boss-silt.js').then(m=>m.art),
    morrow:import('./boss-morrow.js').then(m=>m.art),
    orrin:import('./boss-orrin.js').then(m=>m.art)
  };
  return courts??=Promise.all(Object.entries(sources).map(async([id,data])=>{
    const img=new Image();
    img.src=await data;
    await img.decode();
    return [id,img];
  })).then(Object.fromEntries);
}
function glow(c,x,y,r,color){
  const l=c.createRadialGradient(x,y,0,x,y,r);
  l.addColorStop(0,color);l.addColorStop(1,'rgba(0,0,0,0)');
  c.fillStyle=l;c.fillRect(x-r,y-r,2*r,2*r);
}
const rand=i=>{const v=Math.sin(i*231.418+832)*3824.37;return v-Math.floor(v);};
export function backdrop(f,img){
  const {w,h}=f,canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const c=canvas.getContext('2d',{alpha:false});
  c.imageSmoothingQuality='high';
  const scale=Math.max(w/img.width,h/img.height);
  const dw=img.width*scale,dh=img.height*scale;
  c.drawImage(img,(w-dw)*.5,(h-dh)*.5,dw,dh);
  const v=c.createRadialGradient(w*.5,h*.55,h*.1,w*.5,h*.55,Math.hypot(w,h)*.52);
  v.addColorStop(0,'#09111700');v.addColorStop(.68,'#080a0f30');v.addColorStop(1,'#06080ade');
  c.fillStyle=v;c.fillRect(0,0,w,h);
  const g=c.createLinearGradient(0,0,0,h);
  for(const [pos,color] of [[0,'#030608ed'],[.064,'#080a0db5'],[.18,'#07090c00'],[.8,'#100c0b14'],[.94,'#07060580'],[1,'#020302fa']])g.addColorStop(pos,color);
  c.fillStyle=g;c.fillRect(0,0,w,h);
  return canvas;
}

// Fire, rain and drifting cinders are tied to the match clock. A second
// browser source can reconstruct the scene without any particle history.
export function weather(c,f,t){
  const {w,h,tall}=f;
  c.save();c.globalCompositeOperation='lighter';
  for(const side of [1,-1]){
    const x=side>0?w*.055:w*.945,y=h*(tall?.557:.505);
    const heat=1+.12*Math.sin(t*.013)+.08*Math.sin(t*.035);
    glow(c,x,y,heat*175,f.champ.tint+'4c');
    for(let i=0;i<49;i++){
      const seed=i+side*81,u=(rand(seed)+t*(1+rand(i))/5200)%1;
      const px=x+side*((rand(i+3)-.5)*104+u*u*w*.38+Math.sin(t*.0017+seed)*u*71);
      const py=y-u*(h*.43+100*rand(seed-2));
      c.fillStyle=i%4?f.champ.tint:'#ffe4ae';
      c.globalAlpha=Math.sin(u*Math.PI)*.8;
      c.fillRect(px,py,1+rand(i)*2,1+rand(i)*3);
    }
    c.globalAlpha=1;
  }
  c.strokeStyle='#c8e8ff27';c.lineWidth=1;c.beginPath();
  for(let i=0;i<194;i++){
    const u=(rand(i+14)+t*(1+rand(i+176))/1500)%1;
    const y=h*u,x=rand(i-9)*(w+300)-u*300;
    c.moveTo(x,y);c.lineTo(x-3,y+11+rand(i-2)*11);
  }
  c.stroke();
  c.restore();
}

export function trails(c,f){
  c.save();c.globalCompositeOperation='lighter';
  for(const p of f.markers){
    const shot=p.shot;
    if(!shot||!p.progress||p.land>0||p.returning)continue;
    const arc=shot.launcher==='sling',dir=p.side;
    const end=contactPoint(f,shot),start=f.stations[p.index];
    const dy=(end.y-start.gunY-(arc?Math.max(190,(start.gunY-end.y)*.54+55):34)*4*(1-2*p.progress))*.18;
    const dx=(end.x-start.gunX)*.18;
    const g=c.createLinearGradient(p.x,p.y,p.x-dx,p.y-dy);
    g.addColorStop(0,arc?'#92dcff99':'#ff78279c');g.addColorStop(1,'#160d0600');
    c.strokeStyle=g;
    for(let i=0;i<5;i++){
      const k=(i-2)*4;
      c.beginPath();c.moveTo(p.x+dir*k,p.y+k);c.quadraticCurveTo(p.x-dx*.5+dir*k,p.y-dy*.5+k,p.x-dx+dir*k*2,p.y-dy+k*1.4);
      c.lineWidth=i===2?9:2;c.stroke();
    }
  }
  c.restore();
}

// Draw in facing-local space. The room clock also drives the tell on
// the second impact, including when a viewer joins mid-attack.
function signatureFX(c,f,b){
  const {boxer:p,t,champ:{id,tint}}=f;
  const move=b.fight?.move,next=b.fight?.followUp;
  if(!['signature','alternate','breaker','wheel'].includes(p.name)&&!next)return;
  c.save();
  c.translate(p.x,p.y);
  c.scale(p.face*p.k,p.k);
  c.lineCap='round';
  const arc=(x,y,rx,ry,tilt,start,end,weight,alpha)=>{
    c.beginPath();c.ellipse(x,y,rx,ry,tilt,start,end);
    c.strokeStyle=tint;c.globalAlpha=alpha;c.lineWidth=weight;c.stroke();
  };
  // Curved taper at the leading edge, sparks only at actual collision.
  // Centre all effects on the fighter, including the turn during a reversal.
  const sweep=(x,y,radius,start,end,thickness,alpha,color=tint)=>{
    c.save();c.translate(x,y);c.beginPath();
    const point=(angle,r)=>c.lineTo(Math.cos(angle)*r,Math.sin(angle)*r);
    for(let i=0;i<=16;i++)point(start+(end-start)*i/16,radius);
    for(let i=16;i>=0;i--)point(start+(end-start)*i/16,radius-thickness*Math.sin(i*.19635));
    c.closePath();c.globalAlpha=alpha;c.fillStyle=color;c.fill();c.restore();
  };
  if(p.name==='alternate'||p.name==='wheel'||p.name==='breaker'){
    const u=clamp((t-move.hitAt+44)/(move.endsAt-move.hitAt+44));
    const r=Math.sqrt(u),power=Math.sin(Math.PI*r);
    if(p.name==='breaker'){
      for(let i=0;i<13;i++){
        const reach=160*r-95-58*rand(i);
        const y=-222-200*rand(i+17);
        c.globalAlpha=power*.36;c.fillStyle='#ffddb4';
        c.beginPath();c.moveTo(reach,y-2);c.lineTo(reach-178*rand(i+44),y+23);c.lineTo(reach+4,y+2);c.fill();
      }
    }else if(p.name==='wheel'||id==='varro'){
      const high=p.name==='alternate';
      c.save();c.translate(0,high?-376:-136);c.scale(1,high?.37:.21);
      for(let i=0;i<3;i++){
        const angle=r*6.1-i*.27;
        sweep(0,0,362+18*i,angle-3,angle,33-i*9,power*(.66-i*.14));
      }
      c.restore();
    }else if(id==='brann'){
      for(const side of [-1,1]){
        const extension=180+370*Math.sin(Math.PI*r);
        for(let j=1;j<21;j++){
          const v=j/21,x=side*(51+v*extension),y=-267+(135-85*power)*Math.sin(v*3.14);
          arc(x,y,extension/32,j%2?10:3,.19*Math.cos(v*3.14)*side,0,6.29,3,power*.78);
        }
      }
    }else if(id==='morrow'||id==='jinra'){
      for(let i=0;i<4;i++){
        const howl=id==='morrow',radius=58+460*clamp(r-.12*i);
        arc(0,howl?-374:-28,radius,radius*(howl?.72:.12),0,-3.12,3.12,2+i,power*.42);
      }
    }else if(id==='raze'){
      for(let i=0;i<76;i++){
        const x=(rand(i)-.5)*1040;
        const flame=(u*3+rand(i+60))%1;
        c.globalAlpha=power*(1-flame)*.86;
        c.fillStyle=i%2?tint:'#ffac3a';
        c.beginPath();c.moveTo(x-19,-10);c.quadraticCurveTo(x+18,-40,x-22+36*flame,-26-flame*140);c.lineTo(x+12,-10);c.fill();
      }
    }else if(id==='sova'){
      for(let i=0;i<6;i++){
        const x=230+350*r-i*25,y=-352+i*6;
        c.fillStyle=tint;c.globalAlpha=power*.62;
        c.beginPath();c.moveTo(x,y);c.lineTo(x-200,y-7);c.lineTo(x-161,y+6);c.fill();
      }
    }else if(id==='silt'){
      for(const side of [-1,1])for(let i=0;i<12;i++){
        const ray=(i/12)*Math.PI;
        c.globalAlpha=power*(move.charged?.74:.43);c.strokeStyle=tint;c.lineWidth=3;
        c.beginPath();c.moveTo(60*side,-290);c.quadraticCurveTo(side*(215+83*Math.sin(ray)),-580,side*(250+145*Math.cos(ray)),-490+108*Math.sin(3*ray+5*r));c.stroke();
      }
    }else{
      for(const side of [-1,1]){
        const angle=-2.3+3.8*r;
        c.save();c.scale(side,1);
        sweep(0,-286,328,angle-2.55,angle,id==='orrin'?34:18,power*.68);
        sweep(0,-286,340,angle-1.72,angle,5,power*.81,'#fff4db');c.restore();
      }
    }
  }
  if(p.name==='signature'){
    const u=clamp((t-move.hitAt)/(move.endsAt-move.hitAt));
    const power=Math.sin(Math.PI*Math.sqrt(u));
    const r=Math.sqrt(u);
    c.globalAlpha=.62*power;
    glow(c,156,-300,194,tint+'85');
    if(id==='jinra'||id==='raze'){
      for(let i=0;i<4;i++){
        const flame=id==='raze';
        arc(0,-310+i*24,125+r*(360+i*23),flame?135:58,flame?.38:-.07,
          -3.05+u*i,3.05+u*i,9-i*2,power*(.7-i*.12));
      }
    }else if(id==='brann'){
      for(const side of [-1,1])for(let i=0;i<22;i++){
        const x=side*(88+410*r*rand(i)),y=-14-power*(28+122*rand(i+90));
        c.globalAlpha=power*rand(i+21);c.fillStyle=tint;
        c.beginPath();c.moveTo(x-9,0);c.lineTo(x+side*40,y);c.lineTo(x+8,0);c.fill();
      }
    }else if(id==='morrow'||id==='vey'||id==='varro'){
      const facing=id==='varro'?-1:1;
      for(let i=0;i<3;i++){
        const x=150+180*(id==='varro'?1-r:r),y=-410+i*41;
        c.beginPath();c.moveTo(x+90,y-70*facing);
        c.quadraticCurveTo(x+20,y,x-(id==='vey'?500:205),y+126*facing);
        c.quadraticCurveTo(x,y+27*facing,x+90,y-70*facing);
        c.fillStyle=tint;c.globalAlpha=power*(.8-.14*i);c.fill();
      }
    }else{
      const low=id==='silt',ice=id==='sova';
      for(let i=0;i<5;i++){
        const a=low?-.3:ice?-1.36:-1.8;
        arc(48,low?-93:-259,252+r*165+i*10,low?88:275,low?-.15:0,a,a+1.8*r+1,8-i*1.6,power*(.8-i*.13));
      }
    }
  }
  if(next&&t>=next.started&&t<next.activeUntil){
    const u=clamp((t-next.started)/Math.max(1,next.hitAt-next.started));
    const fade=1-clamp((t-next.hitAt)/(next.activeUntil-next.hitAt));
    if(next.kind==='meteor'){
      const x=478-194*u,y=-775+624*u*u;
      c.globalAlpha=fade;glow(c,x,y,128,'#ff5615');glow(c,x,y,48,'#ffefa2');
      for(let i=0;i<12;i++){
        c.beginPath();c.moveTo(x+rand(i)*50-25,y);c.lineTo(x+70,y-100-140*rand(i+72));
        c.strokeStyle=tint;c.lineWidth=1+rand(i+35)*5;c.globalAlpha=rand(i)*fade;c.stroke();
      }
      arc(284,-35,117,21,0,0,6.29,4,fade);
    }else if(next.kind==='echo'){
      arc(0,-508,96+270*u,67,0,0,6.29,6,fade*.6);
    }else if(next.kind==='shard'){
      const x=590-540*u;
      for(let i=0;i<7;i++)sweep(x+i*17,-202,142,-1.89,-1.09,10,fade*.52);
    }else if(next.kind==='shade'||next.kind==='frost'){
      const side=next.side*p.face;
      for(let i=0;i<4;i++)arc(side*98,-265,157+9*i,239,0,side>0?-1.42:1.72,side>0?1.42:4.56,6-i,fade*.85);
    }else if(next.kind==='bite'){
      for(const side of [1,-1])arc(220,-149+side*(107-90*u),181,40,side*.23,0,6.29,6,fade*.8);
    }
  }
  c.restore();
}

export function sparks(c,f,b){
  const {t,boxer:p}=f;
  c.save();c.globalCompositeOperation='lighter';
  signatureFX(c,f,b);
  for(const shot of [...f.active,...b.events]){
    if(shot.resolved===false)continue;
    const age=t-(shot.contactAt??(shot.due??shot.at)-500);
    if(age<0||age>490)continue;
    const {x,y}=contactPoint(f,shot),u=age/490;
    const parry=['guard','parry'].includes(shot.result);
    const stopped=!!shot.contact&&shot.value===0;
    const power=stopped?(parry?.7:.44):shot.result==='miss'?.62:1;
    c.globalAlpha=power*(1-u)**2;
    glow(c,x,y,(170+100*u)*power,parry?'#6ebeffcc':'#ff772acc');
    glow(c,x,y,92*(1-u)*power,'#ffecbd');
    for(let i=0;i<(stopped?12:39);i++){
      const seed=shot.id+i*17,a=rand(seed)*Math.PI*2,dx=Math.cos(a),dy=Math.sin(a);
      const dist=(28+rand(seed+8)*230)*Math.sqrt(u)*power;
      const px=x+dx*dist,py=y+dy*dist+120*u*u;
      c.strokeStyle=i%3===1?'#ffedbd':parry?'#85deff':'#e98943';
      c.lineWidth=rand(i)*3+.7;
      c.beginPath();c.moveTo(px,py);c.lineTo(px+dx*21*(1-u),py+dy*21*(1-u));c.stroke();
    }
  }
  c.globalAlpha=1;
  if(p.name==='super'){
    const u=clamp((t-b.fight.move.hitAt)/1000);
    c.globalAlpha=Math.sin(Math.PI*Math.sqrt(u));
    glow(c,p.x,p.y-275,540,'#ffc66c70');
    for(let i=0;i<5;i++){
      c.beginPath();c.ellipse(p.x,p.y-8,150+u*(800+i*30),36+u*(80+i*12),0,0,Math.PI*2);
      c.lineWidth=i?2:9;c.strokeStyle='#ffb4619e';c.stroke();
    }
  }
  c.restore();
  bloodSpray(c,f,b);
}
