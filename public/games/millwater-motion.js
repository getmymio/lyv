import {Object3D,OrthographicCamera,Vector3} from '../vendor/three/three.core.min.js';
import {along} from './millwater-valley.js';

const clamp=x=>Math.min(1,Math.max(0,x));
const travel=(s)=>.5-.5*Math.cos(s);
const smooth=s=>clamp(s)**2*(3-2*clamp(s));

// An orthographic foreground passes between the lamp light and HUD.
// All passes share a single canvas even in OBS software rendering.
export function leafFall(w,h){
  const cam=new OrthographicCamera(0,w,h,0,.1,2000);
  cam.position.z=800;cam.updateMatrixWorld();
  const blade=new Object3D(),vec=new Vector3();
  const tips=[[-5,0],[-2,2.6],[2,3],[5,0],[1,-2.5],[-2,-2.4]];
  return (ctx,time,confetti)=>{
    const count=confetti?120:32;
    for(let i=0;i<count;i++){
      const f=time*.001,theta=i*17+f*(1.2+i%3*.35);
      const x=(i*186.951+f*(24+i%3*10)+Math.sin(theta)*37+w)%w;
      const y=(i*485.8+f*(28+i%6*4)+Math.cos(theta)*11+h)%h;
      blade.position.set(x,h-y,45*Math.sin(theta));
      blade.rotation.set(theta*.7,theta*.43,theta*.8);
      blade.scale.setScalar(confetti?1.65:.88+.45*Math.sin(i));
      blade.updateMatrix();
      ctx.beginPath();
      for(const [u,v] of tips){
        vec.set(u,v,0).applyMatrix4(blade.matrix).project(cam);
        ctx.lineTo((vec.x+1)*w/2,(1-vec.y)*h/2);
      }
      ctx.closePath();
      ctx.fillStyle=confetti?['#ffdc71','#f7723a','#71ede0','#fff5c1'][i%4]:['#fbac55b9','#ffeca2a5','#bed775b7'][i%3];
      ctx.fill();
    }
  };
}

function scaffold(d,t,job,s){
  const k=clamp((t-job.start)/Math.max(1,job.end-job.start));
  const {box,line,poly}=d,h=32+19*k;
  for(const x of [-34,-7,25]){
    box('#523822',x,-h,3,h+3);box('#ffdc80',x,-h,1.3,h+3);
    if(x!==25)for(let y=3;y>-h+16;y-=18){
      line('#6d4b37',1.7,x,y,x+28,y-17);line('#c5a45a',1.7,x+1,y-16,x+28,y);
    }
  }
  for(let i=0;i<h;i+=18){
    box('#774024',-38,-i+2,69,3);
    box('#e4b961',-38,-i,69,2.4);
  }
  const x=17+7*Math.sin(s*3.2),y=-(h+12)+5*Math.cos(s*1.9);
  line('#472b21',2.9,33,3,33,-60,11,-60);
  line('#e9b654',1.4,33,-53,15,-60,33,-60,33,-3);
  line('#4e382a',1.2,16,-60,x,y);
  box('#71382c',x-6,y-1,12,8);box('#de9252',x-5,y,10,5);
}

function flow(d,map,plots,city,t,reduced){
  const recent=city.events?.findLast(ev=>ev.n && t-ev.t>=0 && t-ev.t<3500 && ['switch','supply','job'].includes(ev.kind));
  if(!recent)return;
  const elapsed=t-recent.t,lot=map.lots.find(p=>p.n===recent.n);
  if(!lot)return;
  const a=plots.get(lot.n);
  const routes=[];
  const hue={bread:'#ffe28e',power:'#72fffa',access:'#fda87a'};
  for(const other of map.lots){
    if(other===lot)continue;
    const b=plots.get(other.n);
    for(const k of Object.keys(hue)){
      if(b.sources?.[k]===lot.n)routes.push([lot,other,k]);
      else if(a.sources?.[k]===other.n)routes.push([other,lot,k]);
    }
  }
  const {c}=d;
  c.save();
  c.globalAlpha=clamp((3500-elapsed)/720)*.94;
  for(const [p,q,k] of routes.slice(0,3)){
    const x0=p.x,y0=p.y-p.unit*.12,x1=q.x,y1=q.y-q.unit*.12;
    const curve=Math.min(y0,y1)-Math.min(100,Math.hypot(x1-x0,y1-y0)*.17);
    c.beginPath();c.moveTo(x0,y0);c.quadraticCurveTo(.5*(x0+x1),curve,x1,y1);
    c.lineWidth=4.5;c.strokeStyle='#142b3caa';c.stroke();
    c.lineWidth=2.4;c.strokeStyle=hue[k];c.stroke();
    const u=reduced?1:clamp(elapsed/1000);
    const x=x0*(1-u)+u*x1,y=y0*(1-u)**2+2*(1-u)*u*curve+u*u*y1;
    d.glow(x,y,19,hue[k]);d.oval('#fff9ca',x,y,4);
  }
  c.restore();
}

function cart(d,x,y,scale,vertical,back,t){
  d.local(x,y,scale,()=>{
    if(vertical)d.c.rotate(Math.PI*.5);
    if(back)d.c.scale(-1,1);
    d.oval('#14292677',0,4,13,5);
    d.box('#513126',-10,-6,20,11,1);
    for(let i=-1;i<=1;i++){
      d.box('#aa7134',i*6-2,-5,5,7);
      d.box('#ffcf76',i*6-2,-6,5,6);
    }
    for(const i of [-6,6]){
      d.oval('#30211f',i,5,3);d.oval('#d79549',i+Math.sin(t*7),5+Math.cos(t*7),.9);
    }
  });
}

// Project movement onto the street centreline, including the completed
// section of track. An unfinished line doesn't dispatch a passenger tram.
function traffic(d,map,city,s,night){
  const {c,glow,oval,line,local}=d;
  for(const road of map.streets){
    const {from,trackEnd,unit,row}=road,k=unit/150;
    const f=(s*.047+row*.621)%1;
    const p=along(road,from+(1-from)*(row%2?1-f:f));
    local(p.x,p.y,k*.88,()=>{
      c.rotate(p.angle);
      cart(d,0,0,1,false,row%2,s);
    });
    for(let j=0;j<8;j++){
      const v=(s*(.009+j%3*.003)+row*.131+j*.28572)%1;
      const a=along(road,from+(1-from)*(j%2?v:1-v)),x=a.x,y=a.y+(j%2?-1:1)*unit*.058;
      local(x,y,k,()=>{
        oval('#2a282489',2,1,3,1.1);
        line('#292729',1.4,-1,0,Math.sin(j*4+s*8),-3,1,0);
        oval(['#42372f','#854133','#1f353c','#b49667'][j%4],0,-4.5,1.8,2.2);
        oval('#eed3a2',0,-7,1.34);
      });
    }
    if(!trackEnd||city.spans<city.required||!city.required)continue;
    const time=s*.304,forward=Math.sin(time)>=0;
    const t=from+(trackEnd-from)*(.119+.76*travel(time));
    for(const coach of [-1,1]){
      const at=along(road,t+coach*24*k/map.width);
      local(at.x,at.y,k,()=>{
        c.rotate(at.angle);if(!forward)c.scale(-1,1);
        d.tram(0,0,1,false);
        if(night>.12)glow(7,0,33,'#ffb8526b');
      });
    }
  }
}

function activity(d,map,s,night){
  const {c,glow,oval,local}=d;
  for(const e of map.effects){
    const {kind,owner,art:a}=e;
    if(kind==='clock'){
      glow(e.x,e.y,e.s*12,'#ffe693ad');
      continue;
    }
    const {x,y,w,h,flip}=a,k=flip?-1:1;
    if(kind==='mill'){
      const power=owner?.mode==='power',cx=x+k*w*.255,cy=y-h*.244;
      local(cx,cy,h/100,()=>{
        c.scale(.89,1);
        d.wheel(0,0,20,power,s*1.17+x);
        if(power){glow(0,0,23,'#71deffc9');d.bolt(0,0,1.2)}
      });
    }
    if(kind==='kiln'||kind==='works'){
      const chimney=a.id===18 ? 0.334:a.id===21?-.247:0;
      const cy=y-h*(a.id===19 ? 0.85:.932);
      for(let i=0;i<7;i++){
        const r=(s*.42+x*.001+i/7)%1;
        c.save();c.globalAlpha=(1-r)*.35;
        oval('#e5dfd0',x+k*chimney*w+h*r*.19+Math.sin(r*8)*2,cy-r*h*.37,h*(.027+r*.061));c.restore();
      }
      if(kind==='kiln')glow(x+k*w*.15,y-h*.15,h*.145,'#ff8f3188');
    }
    if(night>.01&&owner?.lit){
      c.save();c.globalAlpha=night;
      glow(x,y-h*.24,h*.29,'#ffb25464');c.restore();
    }
  }
}

export function animateCity(d,map,city,plots,t,reduced,leaves,windows){
  const {box,glow,c,local}=d,{width:w,height:h}=map;
  const s=reduced?0:t*.001;
  const night=city.started?smooth((t-251000)/93000):0;
  const dusk=smooth((t-166000)/97000);
  if(dusk>0){
    c.save();
    c.globalAlpha=.154*dusk*(1-night);box('#ef8a39',0,0,w,h);
    c.globalAlpha=.59*night;box('#061b35',0,0,w,h);
    c.globalAlpha=night;c.globalCompositeOperation='lighter';c.drawImage(windows,0,0);c.restore();
    for(const l of map.lamps){
      c.save();c.globalAlpha=dusk;
      glow(l.x,l.y-16*l.s,38*l.s,'#ffc05f9c');d.lamp(l.x,l.y,l.s);c.restore();
    }
  }
  for(let i=0;i<97;i++){
    const y=(i*61.28+s*8)%h,x=map.river(y)+Math.sin(i*321.6)*map.riverWidth*.38;
    box('#efeddb77',x,y,6+3*Math.sin(i+s*3),1);
  }
  const by=(h+.16*h)*((s*.032+.28)%1)-.08*h;
  if(!map.streets.some(r=>r.bridge&&Math.abs(along(r,.09).y-by)<map.riverWidth*.53))
    local(map.river(by),by,Math.min(1.53,map.riverWidth/104),()=>{
      c.rotate(-Math.atan2(map.river(by+10)-map.river(by-10),20));d.barge(0,0,1,true);
    });
  traffic(d,map,city,s,night);
  activity(d,map,s,night);
  for(const p of map.lots){
    const a=plots.get(p.n);
    if(a.job)local(p.x,p.y+13*p.s,p.s,()=>scaffold(d,t,a.job,s));
  }
  flow(d,map,plots,city,t,reduced);
  if(!reduced)leaves(c,t,city.ending==='won');
}
