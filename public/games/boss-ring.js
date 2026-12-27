import {Object3D,OrthographicCamera,Vector3} from '../vendor/three/three.core.min.js';
import {ink,shade,cream,paper,violet,mint,aqua,pink,gold,brass,danger,tau,tools,costume} from './boss-ink.js';
import {clamp} from './boss-layout.js';

// Paint the theatre once per orientation. Moving props and paper fighters are
// composited above it, so detail in the stands costs no extra paths per frame.
export function backdrop(f){
  const {w,h,center,tall,header,footer}=f;
  const surface=document.createElement('canvas');
  surface.width=w;surface.height=h;
  const ctx=surface.getContext('2d',{alpha:false});
  ctx.lineJoin=ctx.lineCap='round';
  const {c,begin,end,rect,path,oval,dot,curve,line,blend,star}=tools(ctx);
  const horizon=tall?1250:740,mat=tall?1365:883;
  rect(0,0,w,h,blend(0,h,'#64c4ed','#b9f7ef','#e9eaff'));
  const cy=h*.45;
  for(let i=0;i<23;i++){
    begin(center,cy,1,1,i*tau/23);
    path('M0 0L-150 -2050H134Z','#fffdf660');end();
  }
  const dots=document.createElement('canvas');dots.width=dots.height=12;
  const halftone=tools(dots.getContext('2d'));
  halftone.dot(3,3,1.5,'#4a267920');halftone.dot(9,9,1.5,'#4a267920');
  rect(0,0,w,h,c.createPattern(dots,'repeat'));
  const wash=c.createRadialGradient(center,cy,2,center,cy,w*.52);
  wash.addColorStop(0,'#fffde5d0');wash.addColorStop(.76,'#fff2da00');wash.addColorStop(1,'#375aaa2e');
  rect(0,0,w,h,wash);
  for(const side of [-1,1]){
    begin(side===1?0:w,header,side,1);
    path('M117 26L775 1230 200 1240Z','#ffffdf52');
    path('M0 0H145Q117 157 36 201Q78 309 31 652L0 833Z','#82285c',6);
    path('M0 0H102Q72 129 10 192Q66 317 0 802Z',blend(0,370,'#d31960',pink,'#91258d'),4);
    path('M0 104Q31 71 38 11M4 348L12 237',null,9,'#ff9bbb');
    path('M-5 177L45 190 31 213 -5 205Z',brass,4);
    end();
  }
  const count=tall?18:28,size=w/count;
  for(let i=0;i<count;i++){
    const dy=header+10+Math.sin(i*Math.PI/7)*12;
    begin(i*size,dy);
    const pennant=new Path2D();
    pennant.moveTo(-3,-30);pennant.lineTo(size+3,-30);pennant.lineTo(size+1,0);
    pennant.lineTo(size/2,37);pennant.lineTo(-2,-4);pennant.closePath();
    path(pennant,[pink,cream,violet,mint][i%4],4);
    if(i%2===0)star(size/2,8,10,cream,.15);
    end();
  }
  // Three rows of spectators with pennants, silhouettes and bouncing gloves.
  for(let row=0;row<3;row++){
    const color=['#849edf','#6661aa','#403682'][row],scale=.54+row*.23;
    const y=horizon+(row-2)*42;
    rect(0,y,w,mat-y+20,color);
    for(let i=0;i<w/(36*scale)+1;i++){
      const yy=y-7*Math.sin(7*i+row)-9*Math.sin(.51*i);
      begin(36*i*scale,yy,scale);
      oval(0,-7,20,22,color);oval(0,24,26,21,color);
      if(i%4===1){line(0,12,19,-42,color,10);dot(20,-47,8,color);}
      if(i%5===3){dot(-6,-7,3,cream);dot(5,-6,3,cream);}
      if(i%8===2&&row===0){line(12,4,24,-94,color,5);path('M22 -94L74 -59 19 -57Z',pink,4,color);}
      end();
    }
  }
  rect(0,mat,w,h-mat,blend(mat,h,'#6ee6dc','#46cddc','#49a2cd'));
  line(0,mat,w,mat,ink,8);
  oval(center,mat+76,center*.76,80,'#f8f9df67',6,cream);
  for(let j=0;j<3;j++){
    const y=mat-198+j*74;
    curve(0,y,center,y+94,w,y,[pink,cream,pink][j],14,5);
    curve(0,y-3,center,y+91,w,y-3,'#fff8',3);
  }
  rect(0,h-footer-10,w,18,ink);
  for(let i=0;i<w/32;i++)dot(i*32+16,h-footer-4,4,cream);
  return surface;
}

// Real 3D rotations give the paper shower a different silhouette on every
// tumble. Project faces into the same canvas so headless and OBS frames agree.
export function paperShower(w,h){
  const camera=new OrthographicCamera(0,w,h,0,.1,2000);
  camera.position.z=1000;camera.updateMatrixWorld();
  const piece=new Object3D(),point=new Vector3();
  const colors=[mint,paper,'#ff568b',violet,'#3673cb',brass];
  const corners=[[-4,-9],[4,-9],[4,9],[-4,9]];
  return (d,time,boost)=>{
    const c=d.c;
    for(let i=0;i<(boost?98:40);i++){
      const t=time*.001;
      const a=i*12.1+t*(1.8+i%4);
      const x=(i*283+Math.cos(a/4)*42+w)%w;
      const y=(i*127+t*(45+(i%6)*23))%h;
      piece.position.set(x,h-y,75*Math.sin(a*.31));
      piece.rotation.set(a,a*.62,a*.22);
      piece.updateMatrix();
      c.beginPath();
      for(const [u,v] of corners){
        point.set(u,v,0).applyMatrix4(piece.matrix).project(camera);
        c.lineTo((point.x+1)*w/2,(1-point.y)*h/2);
      }
      c.closePath();
      c.fillStyle=colors[i%colors.length];c.fill();
    }
  };
}

export function dangerStripe(d,f,b){
  const sweep=b.guard?.sweep;
  if(!sweep||sweep.until<=f.t)return;
  const {line,rect,c}=d,{w,t}=f;
  const y=f.targets[sweep.zone].y,h=f.tall?142:110;
  const active=t>=sweep.at;
  rect(0,y-h/2,w,h,active?'#ee274687':'#ef43533b');
  c.save();c.beginPath();c.rect(0,y-h/2,w,h);c.clip();
  for(let x=-h;x<=w;x+=54)line(x,y+h/2,x+h,y-h/2,active?'#fc153987':'#ffe7d77c',22);
  c.restore();
  for(const side of [-1,1])line(0,y+side*h/2,w,y+side*h/2,danger,5);
}

export function motionTrails(d,f,b,time){
  const {line,curve,dot,flare,oval,star}=d;
  for(const p of f.markers){
    const a=p.shot;
    if(!a||p.land>0)continue;
    const s=f.stations[p.index],hue=costume[a.body]??paper;
    const u=p.progress;
    const from=f.targets[a.zone];
    const dx=p.x-(p.returning?from.x:s.gunX),dy=p.y-(p.returning?from.y:s.gunY);
    const m=Math.max(1,Math.hypot(dx,dy));
    const X=dx/m,Y=dy/m;
    if(u>0&&u<1&&a.launcher==='sling'){
      const target=f.targets[a.zone];
      const rise=f.tall?310:182;
      const apex=(s.gunY+target.y)/2-rise*2;
      const cX=s.gunX+(target.x-s.gunX)*u*.5,cY=s.gunY+(apex-s.gunY)*u;
      curve(s.gunX,s.gunY,cX,cY,p.x,p.y,'#fffefa91',6);
    }
    for(let j=-1;j<=1;j++){
      const z=15*j,dist=Math.min(m*.82,90+22*Math.sin(j+time*.08));
      line(p.x-Y*z,p.y+X*z,p.x-X*dist-Y*z,p.y-Y*dist+X*z,j===0?hue:paper,j===0?14:4);
    }
    if(a.body==='fuse')for(let j=1;j<4;j++)flare(p.x-X*24*j,p.y-Y*23*j,12,1.7*j,gold);
    if(a.body==='hook'&&a.reply==='drop'&&p.returning){
      curve(p.x-5,p.y,p.x-101,p.y+90,p.x-95,p.y+7,mint,6,3);
    }
    if(a.loader){
      const loader=f.markers.find(m=>m.n===a.loader);
      if(loader)curve(loader.x,loader.y,(loader.x+s.gunX)/2,loader.y+37,s.gunX,s.gunY,mint,4,2);
    }
  }
  const seen=new Set();
  for(const a of (b.events??[]).slice().reverse()){
    if(seen.has(a.zone))continue;
    const age=f.t-a.at;
    if(age<0||age>580)continue;
    seen.add(a.zone);
    const q=f.targets[a.zone],u=age/580;
    const r=55+98*u;
    d.c.save();d.c.globalAlpha=1-u;
    if(a.applied){
      star(q.x,q.y,r,a.ring?gold:paper,u*.21,13,5);
      oval(q.x,q.y,r*.81,r*.81,null,4,paper);
      for(let i=0;i<9;i++)flare(q.x+Math.cos(i*tau/9)*r,q.y+Math.sin(i*tau/9)*r,16+.1*r,u);
    }else{
      for(let j=0;j<7;j++)dot(q.x+Math.sin(j)*r,q.y+Math.cos(j)*r,18,cream,3);
    }
    d.c.restore();
  }
}
