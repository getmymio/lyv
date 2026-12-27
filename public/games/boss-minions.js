import {boxerPose,drawRaider} from './boss-boxer.js';
import {clamp,contactPoint} from './boss-layout.js';

// One cache shared between the two stream orientations. The cache key is a
// gait frame, never a player ID or time. Even a full room needs only 48 poses.
const cache=new Map();
const tau=Math.PI*2;
const blades=typeof Path2D==='undefined'?null:{
  hook:[new Path2D('M24 8Q99 -4 98 -76Q89 -148 22 -116Q60 -98 35 -69L-83 -11L-66 18L34 -28Z'),'#c79452'],
  rubber:[new Path2D('M-106 -68L0 -101L111 -71Q118 57 0 143Q-104 57 -106 -68Z'),'#b4b6c0'],
  fuse:[new Path2D('M-24 -42L-18 -85H19L26 -44L61 -4L60 43L23 69L-35 58L-70 21L-55 -26Z'),'#f48145'],
  spring:[new Path2D('M-34 19L-33 -55L5 -213L37 -57L35 16L21 4L0 46L-22 4Z'),'#9daebd']
};
function weapon(c,body,hand,time,attacking){
  const [shape,edge]=blades[body]??blades.spring;
  c.save();
  c.translate(hand.x,hand.y);
  c.rotate(attacking?1.42:.54+Math.cos(time/356)*.1);
  if(body!=='rubber'&&body!=='fuse'){
    c.fillStyle='#321d16';c.fillRect(-10,-171,20,350);
    c.fillStyle='#c38956';c.fillRect(-10,-171,5,350);
    c.fillStyle='#901c16';c.fillRect(-11,-118,23,62);
    c.translate(0,-166);
  }
  const steel=c.createLinearGradient(-40,0,40,0);
  steel.addColorStop(0,'#141421');steel.addColorStop(.45,edge);
  steel.addColorStop(.53,'#343945');steel.addColorStop(1,'#1c1a1f');
  c.fillStyle=steel;c.strokeStyle=edge;c.lineWidth=6;
  c.fill(shape);c.stroke(shape);
  c.fillStyle=edge;
  if(body==='fuse'){
    c.beginPath();c.moveTo(-10,-90);c.lineTo(-48,-166);c.lineTo(27,-120);c.lineTo(0,-208);
    c.lineTo(52,-115);c.lineTo(10,-90);c.fill();
    c.fillStyle='#ffb752';c.fillRect(-42,-12,85,37);
  }else if(body==='rubber'){
    c.fillStyle='#811b13';c.fillRect(-78,-54,156,47);
    c.fillRect(-16,-77,32,155);
    c.beginPath();c.arc(0,-32,22,0,tau);c.fillStyle='#b58347';c.fill();
  }else c.fillRect(-5,-80,6,115);
  c.restore();
}
// Release the joints in waves. Wrists and boots trail the hip rotation, then
// fold against the floor. Keep all four chain lengths equal to the live rig.
function collapse(p,u){
  const flail=Math.sin(u*Math.PI),drop=clamp(u*4);
  const point=(origin,angle,len)=>({
    x:origin.x+Math.cos(angle)*len,y:origin.y+Math.sin(angle)*len
  });
  const rotate=(a,b,to)=>Math.atan2(b.y-a.y,b.x-a.x)*(1-drop)+to*drop;
  for(const [i,a] of p.arms.entries()){
    const j=rotate(a.shoulder,a.elbow,i?1.41-2.2*flail:1.56-1.32*flail);
    const k=rotate(a.elbow,a.hand,i?.47-1.5*flail:1.76-1.2*flail);
    a.elbow=point(a.shoulder,j,104);
    a.hand=point(a.elbow,k,112);
    a.angle=k;
  }
  for(const [i,l] of [p.frontLeg,p.backLeg].entries()){
    const j=rotate(l.hip,l.knee,i?1.52-.81*flail:.79-.67*flail);
    const k=rotate(l.knee,l.foot,i?1.76+flail:2.22+.59*flail);
    l.knee=point(l.hip,j,145);
    l.foot=point(l.knee,k,145);
    l.angle=k-1.57;
  }
  p.hurt=drop;
  p.strike=flail;
}

function droppedWeapon(c,p,f,body,face,age){
  const origin=contactPoint(f,p.shot),landing=p.landing??p;
  const u=clamp(age/418),bounce=clamp((age-418)/138);
  const hand=poseSprite('leap',11).hand;
  const s=landing.size*.1167;
  const startX=origin.x+face*s*(hand.x*Math.cos(.19)-(300+hand.y)*Math.sin(.19));
  const startY=origin.y+s*(hand.x*Math.sin(.19)+(300+hand.y)*Math.cos(.19));
  const endX=landing.x-face*76;
  const endY=landing.y+23*landing.size;
  const x=startX+(endX-startX)*u-face*18*bounce;
  const y=startY+(endY-startY)*u*u-610*u*(1-u)-20*Math.sin(bounce*Math.PI);
  c.save();
  c.translate(x,y);c.scale(face*s,s);
  c.rotate(u*tau*2+.14*bounce);
  weapon(c,body,{x:0,y:0},0,true);
  c.restore();
}

function poseSprite(mode,n){
  const key=mode+n;
  const saved=cache.get(key);
  if(saved)return saved;
  const surface=document.createElement('canvas');
  surface.width=168;surface.height=144;
  const c=surface.getContext('2d');
  c.translate(84,132);c.scale(.2,.2);
  const frame=mode==='fall'?11:n;
  const phase=frame/12,clock=frame*90;
  const fight={facing:1,x:0,y:0,vx:0};
  if(mode==='run'){
    fight.x=phase*158*.97/142;
    fight.vx=2;
  }else if(mode==='leap'||mode==='fall'){
    fight.y=.32+.4*Math.sin(phase*Math.PI);
    fight.move={name:'jab',started:-200,hitAt:-100,activeUntil:1100,endsAt:1320};
  }
  const pose=boxerPose({fight},clock,false);
  if(mode==='fall')collapse(pose,n/11);
  // Bake a cold backlight into the 48 poses once. Per-player filters
  // would cost too much when both displays show a full crowd.
  c.shadowColor='#ffe4b2';c.shadowBlur=4;c.shadowOffsetX=1;c.shadowOffsetY=-2;
  c.filter='brightness(143%) saturate(126%)';
  if(!drawRaider(c,pose,clock))return;
  c.filter='none';c.shadowColor='transparent';
  // Cool the steel on the raiders, keeping the fiery shoulder silhouette.
  c.globalCompositeOperation='source-atop';
  c.fillStyle='#688bad19';
  c.fillRect(-420,-680,840,760);
  const sprite={surface,hand:pose.arms[1].hand};
  cache.set(key,sprite);
  return sprite;
}

export function fighter(d,p,a,f,time,focus){
  const c=d.c;
  const {x,y,size,n,shot}=p,body=shot?.body??a.body;
  const face=-(p.side??(n%2?-1:1));
  const still=time===0;
  const returns=p.death!=null&&p.death>=1150&&!a.eliminated;
  const dying=p.death!=null&&!returns;
  const down=dying||a.eliminated;
  const age=still||!dying?1340:p.death;
  const turn=p.returning||0,settle=clamp((p.land??0)/.7);
  const flying=!returns&&!!shot&&p.progress>0&&settle<1;
  const mode=down?'fall':flying?'leap':p.running||p.loading?'run':'idle';
  const seed=time/(mode==='run'?43:132)+n*3.18;
  const frame=mode==='fall'?Math.round(11*clamp(age/560)):
    mode==='leap'?Math.round(11*p.progress):Math.floor(seed%12);
  const sprite=poseSprite(mode,frame);
  if(!sprite)return;
  const roll=clamp(age/500);
  const bounce=Math.sin(clamp((age-500)/160)*Math.PI);
  const angle=down?.19-(tau*1.25+.19)*roll*(1.23-.23*roll)+bounce*.35:
    flying&&!still?(.19+.56*Math.sin(Math.PI*p.progress)-turn*2.27)*(1-settle):0;
  const {surface,hand}=sprite;
  c.save();
  if(!still&&dying&&!a.eliminated)c.globalAlpha=clamp((1150-age)/202);
  else if(!still&&returns)c.globalAlpha=clamp((p.death-1150)/148);
  else if(down&&a.eliminated)c.globalAlpha=1-.54*clamp((age-695)/350);
  else if(!a.active&&!shot&&!focus)c.globalAlpha=.65;
  if(!still&&dying)droppedWeapon(c,p,f,body,face,age);
  c.translate(x,y);
  c.scale(face*size,size);
  if(down?age>=500:!flying){
    c.beginPath();
    c.ellipse(0,34,down?41:28,6,0,0,tau);
    c.fillStyle='#07060694';c.fill();
  }
  if(down)c.translate(0,23*clamp((age-390)/110)-6*bounce);
  c.rotate(angle);
  c.scale(.1167,.1167);
  c.translate(0,300);
  c.drawImage(surface,-420,-660,840,720);
  if(!down)weapon(c,body,hand,time+n*70,flying&&!turn);
  c.restore();
}
