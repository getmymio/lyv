import {roles,metal} from './last-shop-layout.js';
import {drawKeeper} from './last-shop-actors.js';
import {text,path} from './last-shop-hud.js';
const pi=Math.PI,tau=2*pi;
const fract=n=>n-Math.floor(n);
export const clamp=x=>Math.max(0,Math.min(1,x));
const lightmaps=new Map();
// Small prerendered additive sprites keep the repeated fire and dust passes
// independent of browser gradient rasterisation at stream resolution.
export function glow(c,x,y,r,color,power=1){
  if(power<=0)return;
  if(!lightmaps.has(color)){
    const sprite=document.createElement('canvas');sprite.width=sprite.height=128;
    const b=sprite.getContext('2d'),g=b.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,color);g.addColorStop(.28,color+'77');g.addColorStop(1,color+'00');
    b.fillStyle=g;b.fillRect(0,0,128,128);lightmaps.set(color,sprite);
  }
  const opacity=c.globalAlpha;
  c.globalAlpha=clamp(power)*opacity;
  c.drawImage(lightmaps.get(color),x-r,y-r,2*r,2*r);
  c.globalAlpha=opacity;
}
export function fireflies(c,x,y,r,t,col,n){
  for(let i=1;i<=n;i++){
    const p=fract(t*(.5+.08*(i%8))+i*.618);
    const dx=r*((i*37%73)/108-.32+.11*Math.sin(t*2+i));
    const dy=-p*r*(.45+i%5*.115);
    const size=Math.sin(p*pi)*(i%3+1);
    c.fillStyle=i%3?col:'#fff3ac';
    c.fillRect(x+dx,y+dy,size,size*1.8);
  }
}
export function atmosphere(c,w,h,tall,t,shop){
  const fire=1+.18*Math.sin(t*4)+.1*Math.cos(t*7);
  const king=shop.phase==='clash',eyeY=h*(tall?.116:.135);
  const fallen=shop.outcome==='victory';
  const stations=tall?[[.111,.346],[.907,.364],[.127,.74],[.924,.746]]:
    [[.13,.329],[.893,.348],[.12,.615],[.917,.62]];
  c.save();c.globalCompositeOperation='lighter';
  for(const [i,[a,b]] of stations.entries()){
    const x=a*w,y=b*h,col=metal[roles[i]];
    glow(c,x,y,tall?98:142,col,fire*(i===0?.32:i===1?.1:.23));
    fireflies(c,x,y,tall?107:132,t+i,col,i===0?28:i===1?4:18);
  }
  for(const d of [-1,1]){
    const x=w*(.5+d*(tall?.221:.143)),y=h*(tall?.15:.19);
    glow(c,x,y,52,'#ff7619',.46*fire);
    fireflies(c,x,y,65,t+d,'#ffa830',12);
    const ex=w*(.5+(tall?0:.009)+d*(tall?.029:.02));
    if(!fallen){
      glow(c,ex,eyeY,king?75:39,'#ff3e08',fire*(king?.88:.54));
      glow(c,ex,eyeY,king?26:13,'#ffd049',.64);
    }
  }
  fireflies(c,w*.5,h*(tall?.17:.24),w*.32,t*.26,'#ff862d',king?112:56);
  c.globalAlpha=.67;
  for(let i=1;i<=54;i++){
    const x=w*fract(i*.81492+.005*Math.sin(t+i)),y=h*fract(i*.51932-t*.008);
    const d=1.22+Math.sin(i+1.55*t);c.fillStyle='#ffdda7';c.fillRect(x,y,d,d);
  }
  c.restore();
  if(fallen){
    const x=w*(tall?.5:.509);
    glow(c,x,eyeY,230,'#071429',.93);
    for(const d of [-1,1])glow(c,x+d*34,eyeY,55,'#181426');
    fireflies(c,w*.5,h*.75,w*.75,t*.3,'#ffe78f',128);
  }
}

function bolt(c,x1,y1,x2,y2,bend,p,col){
  const dx=x2-x1,dy=y2-y1;
  for(let i=0;i<15;i++){
    const z=clamp(p-i*.012),x=x1+z*dx+bend*Math.sin(z*pi),y=y1+z*dy;
    const d=1-i/15;
    glow(c,x,y,18*d,col,d*.64);
    if(!i)glow(c,x,y,29,col,.75);
  }
}
function burst(c,x,y,col,r,p){
  if(p<0||p>=1)return;
  glow(c,x,y,r*(.4+p),col,.66*(1-p));
  for(let i=1;i<38;i++){
    const a=2.4*i, dist=r*Math.sqrt(p)*(.5+i%11/15);
    const tx=x+dist*Math.cos(a),ty=y+dist*Math.sin(a)+p*p*31;
    const k=(1-p)*(i%3+1);
    path(c,[tx-k,ty,tx,ty+k,tx+k,ty,tx-k*5*Math.cos(a),ty-k*5*Math.sin(a)],i%2?col:'#ffefa3');
  }
}

// The three forecasts use different silhouettes, so the threat can also
// be identified without the hue or the text in the instruction ribbon.
function threat(c,round,x,eye,y,p,t){
  if(round===3){
    // A crown of five falling comets.
    for(let i=-2;i<=2;i++){
      const delay=Math.abs(i)*.105;
      const u=clamp((p-delay)/(1-delay));
      const origin=x+65*i;
      const ty=eye-20+12*Math.abs(i);
      glow(c,origin,ty,49,'#f95317',Math.min(1,p*4));
      const r=8+5*Math.sin(t*12+i);
      path(c,[origin-r,ty,origin,ty-r*2.4,origin+r,ty,origin,ty+r],'#ffa327');
      bolt(c,origin,ty,x+34*i,y-26,i*18,u*u,'#ff9219');
    }
    return;
  }
  for(const side of [-1,1]){
    const u=x+side*33;
    if(round===2){
      // Violet forks reach toward the party from the broken arch.
      glow(c,u,eye,87,'#aa55ff',p*.81);
      c.beginPath();c.moveTo(u,eye);
      for(let j=1;j<=14;j++){
        const z=p*j/14;
        const dx=side*(33+66*Math.sin(z*pi)+17*Math.sin(4*j+t*9));
        c.lineTo(x+dx,eye+z*(y-eye-32));
      }
      c.strokeStyle='#8b37f7a6';c.lineWidth=9;c.stroke();
      c.strokeStyle='#d2a3ff';c.lineWidth=2;c.stroke();
      bolt(c,u,eye,x+side*36,y-32,side*66,p,'#c383fa');
    }else{
      glow(c,u,eye,80,'#ff4521',p*.66);
      c.globalAlpha=.3*p;
      path(c,[u-2,eye,u+2,eye,x+side*115,y+10,x+side*24,y-10],'#fe5623');
      c.globalAlpha=1;
      bolt(c,u,eye,x,y-36,side*55,p,'#ff7436');
    }
  }
}

// The four carriers travel up the reserved aisle when their orders equip.
// Attack timing runs from server events, independent of local frame count.
export function party(c,w,h,tall,v,now,t,reduce){
  const {shop:s,elapsed,started}=v.scene,clash=s.phase==='clash';
  const relay=clamp((elapsed%66000-42000)/2100);
  const retreat=s.round>1&&s.phase==='craft'?1-clamp((elapsed%66000)/2100):0;
  const travel=reduce?(clash?1:0):clash?relay:retreat;
  const z=travel*travel*(3-2*travel);
  const x=w/2, base=h*(!started?(tall?.607:.68):tall?.526:.515);
  const y=base+(h*(tall?.214:.33)-base)*z;
  const eye=h*(tall?.116:.135);
  const age=s.lastHit?(now-s.lastHit.at)/1000:20;
  const clock=(elapsed+now-v.scene.now)%6000/1000;
  const incoming=clash&&clock>4.3?clamp((clock-4.3)/1.7):0;
  const impact=age>=0&&age<1.8&&clash;
  if(!reduce&&clash){
    c.save();c.globalCompositeOperation='lighter';
    if(incoming)threat(c,s.round,x,eye,y,incoming,t);
    if(impact){
      burst(c,x,y-35,s.round===2?'#c383fa':'#ff7841',130,age*.95);
      const p=clamp(age/.67);
      for(const sign of [-1,1])bolt(c,x+sign*41,y-30,x,eye,sign*93,p,sign===1?'#ad79ff':'#ffbe63');
      burst(c,x,eye,'#ffb14a',112,(age-.58)*1.27);
    }
    const aegis=Math.max(incoming,impact?1-age*.9:0);
    if(aegis>0&&s.stations[1].stock>0){
      c.globalAlpha=clamp(aegis*.8);
      const grad=c.createRadialGradient(x,y,65,x,y,133);
      grad.addColorStop(0,'#3588ff04');grad.addColorStop(.93,'#50bdff46');grad.addColorStop(1,'#91efffbb');
      c.beginPath();c.ellipse(x,y,134,104,0,pi,tau);
      c.fillStyle=grad;c.fill();c.strokeStyle='#a6edff';c.lineWidth=3;c.stroke();
    }
    c.restore();
  }
  for(const [i,job] of roles.entries()){
    const dir=i%2?1:-1,front=i<2;
    const hx=x+dir*(front?42:61),hy=y+(front?-18:38);
    const moving=travel>0&&travel<1;
    const action=s.outcome==='fallen'?'down':s.outcome==='victory'?'celebrate':
      moving?'walk':impact?'attack':clash?'carry':'idle';
    drawKeeper(c,{id:116+i,job,x:hx,y:hy,h:front?56:62,hero:true,facing:-dir,action,time:t,
      phase:action==='attack'?Math.min(.98,age*.92):undefined});
    if(!reduce&&impact&&s.lastHit.healed&&age<1){
      c.save();c.globalCompositeOperation='lighter';
      glow(c,hx,hy-20,51,'#47ff97',.42*(1-age));c.restore();
    }
  }
  if(impact&&age>.45&&!reduce){
    c.save();c.globalAlpha=clamp((1.8-age)*2);
    text(c,x+110,eye+48-age*24,'−'+s.lastHit.damage,37,'#ffdf88');
    text(c,x,y+(tall?76:95)-age*14,'−'+s.lastHit.taken+' HP',22,'#ff9c88');
    c.restore();
  }
}

// Each trade has a distinct work surface and tool at the worker's feet.
export function bench(c,x,y,h,job,dir,t){
  c.save();c.translate(x+dir*h*.56,y-1);c.scale(h/40,h/40);
  const col=metal[job];
  c.fillStyle='#120b11a6';c.beginPath();c.ellipse(0,0,15,4,0,0,tau);c.fill();
  path(c,[-9,-11,8,-11,9,-1,4,1,-8,0],'#613523','#21101b',1);
  path(c,[-10,-10,6,-9,6,0,-10,-2],'#97603a');
  path(c,[-14,-15,10,-15,13,-9,-12,-10],'#492636','#261d22');
  path(c,[-14,-15,-7,-19,14,-18,10,-14],'#d5955e','#42252b');
  path(c,[-8,-8,-5,-8,-5,-2,-8,-3],'#cf9452');
  if(job==='forge'){
    path(c,[-12,-23,12,-23,6,-20,3,-20,6,-15,-6,-15,-3,-20,-9,-20],'#73839f','#221c2e',1.3);
    c.fillStyle='#ffd493';c.fillRect(-8,-24,15,2);
  }else if(job==='brew'){
    path(c,[-7,-23,7,-23,5,-15,-3,-14],'#42695c','#191c27',1.5);
    c.fillStyle=col;c.fillRect(-5,-23,10,2);
  }else if(job==='ward'){
    path(c,[-6,-25,0,-28,7,-25,6,-19,0,-14,-6,-19],'#2f609a',col,1.4);
  }else{
    path(c,[-5,-21,0,-32,5,-21,0,-16],'#9a44ce',col,1.5);
  }
  glow(c,0,-21,17,col,.27+.13*Math.sin(t*4));
  c.restore();
}

export function delivery(c,x,y,progress,color,tx,ty){
  if(progress<=0||progress>=1)return;
  const p=progress*progress*(3-2*progress);
  const dx=tx-x,dy=ty-y;
  c.save();c.globalCompositeOperation='lighter';
  for(let i=0;i<10;i++){
    const u=clamp(p-i*.012);
    const ax=x+u*dx,ay=y+u*dy-75*Math.sin(u*pi);
    glow(c,ax,ay,14-i,color,.7-i*.059);
    if(i===0){
      path(c,[ax-5,ay,ax,ay-9,ax+5,ay,ax,ay+9],metal.forge,ivoryLight);
    }
  }
  c.restore();
}
const ivoryLight='#fffacd';
