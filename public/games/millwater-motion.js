import {Object3D,OrthographicCamera,Vector3} from '../vendor/three/three.core.min.js';
import {crossings} from './millwater-art.js';

const tau=2*Math.PI;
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

export function animateCity(d,map,city,plots,t,reduced,leaves){
  const {box,glow,c,oval,line,local}=d,{width:w,height:h,tall}=map;
  const s=reduced?0:t*.001;
  const night=city.started?smooth((t-242000)/104000):0;
  const dusk=smooth((t-166000)/97000);
  if(dusk>0){
    c.save();
    c.globalAlpha=.18*dusk*(1-night);box('#ed8a4a',0,0,w,h);
    c.globalAlpha=.62*night;box('#041d42',0,0,w,h);c.restore();
  }
  const spans=crossings(map);
  // The river never freezes when the public screen has a quiet moment.
  for(let i=0;i<95;i++){
    const x=(i*182.336+s*18)%w,y=(i*379.521+s*7)%h;
    if(y<map.wards[0].y-12||y>h-map.wards[0].y+10)box('#ffe4978d',x,y,6+3*Math.sin(i+s*3),1.5);
  }
  for(let i=0;i<spans.length;i++){
    const r=spans[i],vertical=Math.abs(r.y2-r.y1)>Math.abs(r.x2-r.x1);
    // Two banks disappear behind a barge in the upper reaches of each canal.
    const a=map.wards[map.roads[i]?.a??0];
    const p=travel(s*.26+i*1.7);
    const scale=Math.min(1.7,map.gap/54);
    if(map.wards.length>1){
      if(vertical)d.barge(a.x+a.cw*(.28+1.18*p),(r.y1+r.y2)/2,scale,false);
      else d.barge((r.x1+r.x2)/2,a.y+a.ch*(.3+1.05*p),scale,true);
    }
  }
  if(map.wards.length===1){
    const p=travel(s*.24);
    d.barge(map.wards[0].x*.53,h*(.15+.72*p),1.7,true);
    d.barge(w*(.84-.72*p),h-82,1.5,false);
  }
  for(const site of map.wards){
    const {x,y,w:W,h:H,cw,ch,rw,unit,cols,lines,i}=site;
    const ward=city.wards[i];
    const t1=s*.415+i*5;
    if(site.sites.some(l=>plots.get(l.n)?.business)){
      const localScale=Math.min(1.5,unit/135);
      cart(d,x+cw,y+H*(.09+.82*travel(t1)),localScale,true,Math.sin(t1)<0,s);
      cart(d,x+W*(.09+.82*travel(t1+1)),y+ch,localScale,false,Math.sin(t1+1)<0,s);
    }
    if(ward?.spans){
      const pos=travel(t1*.67);
      // Cross shore to shore at the station, with headlamps pointing into the turn.
      const ax=tall?x+cw*2:x+W*(.08+pos*.84);
      const ay=tall?y+H*(.08+pos*.84):y+2*ch;
      local(ax,ay,Math.max(.77,Math.min(1.9,unit/135)),()=>{
        c.rotate((tall?Math.PI*.5:0)+(Math.sin(t1*.67)<0?Math.PI:0));
        d.tram(0,0,1,false);
      });
    }
    if(night>.01){
      c.save();c.globalAlpha=night;
      for(let ix=1;ix<cols;ix++)for(let iy=1;iy<lines;iy++){
        const lx=x+cw*ix+rw*.79,ly=y+ch*iy-rw*.8;
        glow(lx,ly,unit*.27,'#ffc64f9c');d.lamp(lx,ly,unit*.008);
      }
      c.restore();
    }
  }
  for(const p of map.lots){
    const a=plots.get(p.n),k=p.s;
    local(p.x,p.y+13*k,k,()=>{
      if(a.business==='mill'){
        const power=a.mode==='power';
        d.wheel(-24,-10,13,power,s*.98+p.n);
        if(power){glow(-24,-10,19,'#70ecf6b5');d.bolt(-24,-10,1)}
        for(let i=0;i<4;i++)oval('#b3fcffb0',-33+3*i,3+Math.sin(s*4+i)*1.5,1.5,.7);
      }
      if(a.business==='works'||a.business==='kiln'){
        const x=a.business==='works'?15:23;
        for(let i=0;i<5;i++){
          const r=(s*.67+p.n*.28+i*.2)%1;
          c.save();c.globalAlpha=(1-r)*.46;
          oval('#f4ebd1',x+r*9+Math.sin(i+r*4)*2,-60-r*17,1.6+r*3.3);c.restore();
        }
        if(a.business==='kiln')glow(22,-7,13+Math.sin(s*6+p.n)*2,'#ffb93abd');
      }
      if(a.job)scaffold(d,t,a.job,s);
      if(night>0&&a.business){
        c.save();c.globalAlpha=night;
        const left=a.business==='mill'?-19:a.business==='works'?-24:a.business==='depot'?-23:-24;
        for(let i=0;i<a.lit;i++){
          const y=-14-i*14;
          for(const x of [left,left+11]){
            box('#ffcd72',x,y,6.5,8,1);
            line('#94542f',1,x+3,y,x+3,y+8);
            glow(x+3,y+4,12,'#ffc456b5');
          }
        }
        c.restore();
      }
    });
  }
  flow(d,map,plots,city,t,reduced);
  if(!reduced)leaves(c,t,city.ending==='won');
}
