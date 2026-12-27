import {houses,colors,cloth,clamp,riderAt} from './borrowed-walls-layout.js';
import {riderTag} from './borrowed-walls-hud.js';
let assets;
export function prepare(){
  if(assets)return assets;
  const decode=async mod=>{
    const image=new Image();
    image.src=(await mod).image;
    await image.decode();return image;
  };
  return assets=Promise.all([
    decode(import('./borrowed-walls-wide.js')),decode(import('./borrowed-walls-tall.js')),
    decode(import('./borrowed-walls-autumn.js')),decode(import('./borrowed-walls-highlands.js')),
    decode(import('./borrowed-walls-riders.js'))
  ]);
}
export function landscape(img,W,H){
  const layer=document.createElement('canvas');
  layer.width=W;layer.height=H;
  const c=layer.getContext('2d',{alpha:false});
  c.imageSmoothingQuality='high';
  c.drawImage(img,0,0,W,H);
  const shade=c.createLinearGradient(0,0,0,H);
  for(const [pos,a] of [[0,.87],[.06,.61],[.155,0],[.775,0],[.887,.48],[.965,.9],[1,.97]]){
    shade.addColorStop(pos,'rgba(12,10,8,'+a+')');
  }
  c.fillStyle=shade;c.fillRect(0,0,W,H);
  const vignette=c.createRadialGradient(W/2,H*.47,H*.25,W/2,H*.47,Math.hypot(W,H)*.53);
  vignette.addColorStop(0,'#100b0400');vignette.addColorStop(1,'#15100680');
  c.fillStyle=vignette;c.fillRect(0,0,W,H);
  return layer;
}
const noise=n=>{const x=Math.sin(n*88271)*762.11;return x-Math.floor(x)};
function pennon(c,x,y,hue,t){
  c.save();c.translate(x,y);
  c.strokeStyle='#271710';c.lineWidth=3;
  c.beginPath();c.moveTo(0,0);c.lineTo(0,-75);c.stroke();
  c.fillStyle='#e9c06f';c.beginPath();c.arc(0,-76,4,0,7);c.fill();
  for(let i=0;i<43;i++){
    const wave=Math.sin(t/226-i/8)*i*.11;
    const deep=23-i*.23;
    c.fillStyle=i<2?'#ffe0a5':hue;c.fillRect(i,-69+wave,1.2,deep);
    c.fillStyle='rgba(255,238,185,'+(.19+.17*Math.cos(i/7-t/230))+')';
    c.fillRect(i,-69+wave,1.2,deep);
    c.fillStyle='#edcd8f';c.fillRect(i,-69+wave+deep,1.2,1.6);
  }
  c.restore();
}

function weather(c,map,a,t){
  const {width:W,height:H,tall}=map;
  const day=a.day,phase=clamp((t-42000*(day-1))/42000);
  const rain=(day+(a.seed%5))%4===2;
  c.save();
  if(rain){
    c.fillStyle='#122b4238';c.fillRect(0,0,W,H);
    c.strokeStyle='#e6f3ff50';c.lineWidth=1.1;c.beginPath();
    for(let i=0;i<330;i++){
      const drop=(noise(i+151)+t*(1+noise(i))/1750)%1;
      const x=noise(i)*(W+450)-450*drop,y=H*drop;
      c.moveTo(x,y);c.lineTo(x+4,y-15);
    }
    c.stroke();
  }else{
    // Passing cloud shadows cross the valley between the estates.
    const x=((t/36000+.32)%1*2-.5)*W,y=H*.49;
    const g=c.createRadialGradient(x,y,0,x,y,W*.4);
    g.addColorStop(0,'#231f3955');g.addColorStop(1,'#261e3c00');
    c.fillStyle=g;c.fillRect(0,0,W,H);
  }
  c.globalAlpha=Math.abs(phase-.43)*.49;
  c.fillStyle=phase<.43?'#5c799d':'#842e10';c.fillRect(0,0,W,H);
  c.globalAlpha=1;
  for(let i=0;i<8;i++){
    const u=((t/26700+noise(i))%1),x=W*(1.2-1.4*u),y=H*(.13+noise(i+16)*.08+.014*Math.sin(u*8));
    const d=6*Math.sin(t/180+i);
    c.beginPath();c.moveTo(x-9,y+d);c.quadraticCurveTo(x-3,y-4,x,y+1);c.quadraticCurveTo(x+3,y-4,x+9,y+d);
    c.strokeStyle='#0c1013c7';c.lineWidth=1.8;c.stroke();
  }
  for(const s of map.sites){
    if(s.leader)pennon(c,s.lx-(tall?163:132),s.ly-28,cloth[s.leader],t);
  }
  c.restore();
}
function horse(c,sheet,p,t,focus){
  const {n,x,y,scale:k,riding,dir,seat:s}=p;
  const stride=t/328+n*.47,cycle=stride%1;
  const step=riding?cycle<.5?1:2:0;
  const sx=[0,376,759][step],row=houses.indexOf(s.house),sy=[0,424,836][row];
  const sw=[376,383,495][step],sh=416;
  const h=step===2?54:64,w=h*sw/sh;
  c.save();c.translate(x,y);c.scale(k*dir,k);
  c.fillStyle='#1a130e88';c.beginPath();c.ellipse(0,0,w*.52,6,0,0,7);c.fill();
  if(focus||riding||s.bribed||s.exposing){
    c.strokeStyle=s.exposing?'#efefdf':s.bribed?'#ffe28a':colors[s.house];
    c.lineWidth=focus?4:2;
    c.beginPath();c.ellipse(0,0,focus?48+4*Math.sin(t*.006):34,12,0,0,7);c.stroke();
  }
  if(riding){
    for(let j=0;j<9;j++){
      const u=(t/420+noise(j+10))%1;
      c.fillStyle='rgba(246,213,162,'+(.42*(1-u))+')';
      c.beginPath();c.arc(-23-u*53,-u*(2+noise(j)*16),1+u*7,0,7);c.fill();
    }
  }
  const bob=riding?Math.sin(cycle*Math.PI)*8:Math.sin(t/612+n)*.65;
  c.drawImage(sheet,sx,sy,sw,sh,-w*.5,-h-bob+2,w,h);
  c.restore();
}
export function drawCourt(c,map,w,t,still,sheet){
  const time=still?0:t;
  weather(c,map,w,still?w.t:t);
  const focus=w.locator&&w.locator.until>t?w.locator.n:0;
  const riders=map.seats.map(p=>riderAt(map,p,t)).sort((a,b)=>a.y-b.y);
  for(const p of riders)horse(c,sheet,p,time,focus===p.n);
  // The located rider is drawn last, so their name wins any collision.
  riders.sort((a,b)=>Number(focus===a.n)-Number(focus===b.n));
  // Nudge number tags off one another at busy junctions. Clamp to an
  // expanding grid around the horse so a moving column stays identifiable.
  const taken=riders.filter(p=>!p.riding).map(p=>({
    x:p.x,y:p.y-60*p.scale-12,w:p.names?p.width*.5:14,h:12
  }));
  for(const s of map.sites)taken.push({x:s.lx,y:s.ly,w:map.tall?182:152,h:42});
  for(const p of riders){
    if(p.riding){
      const w=focus===p.n?96:15,h=14;
      outer:for(let r=0;r<9;r++)for(let j=0;j<1+8*r;j++){
        const theta=j*2.4;
        const x=p.x+Math.round(r*Math.cos(theta))*32;
        const y=p.y-60*p.scale-12+Math.round(r*Math.sin(theta))*29;
        if(x<w+3||x>map.width-w-3||y<155||y>map.height-(map.tall?199:140))continue;
        if(taken.some(q=>Math.abs(x-q.x)<q.w+w&&Math.abs(y-q.y)<q.h+h))continue;
        p.labelX=x;p.labelY=y;
        taken.push({x,y,w,h});
        if(r){
          c.strokeStyle=colors[p.seat.house]+'aa';c.beginPath();c.moveTo(x,y);
          c.lineTo(p.x,p.y-40*p.scale);c.stroke();
        }
        break outer;
      }
    }
    riderTag(c,{...p,max:map.width},p.n===focus);
  }
}
