import {riverWidth,shore,waterEdge,waterLift,footstep,journey,roadY} from './wagons-layout.js';
import {sprite} from './wagon-models.js';
const {sin,cos,PI,abs,min,max}=Math, tau=PI*2;
const shadow='#30263947',dark='#563424',wood='#b36d3e',sun='#ffdb8b',leaf='#397040',foam='#e0ffefaa';
function oval(c,x,y,w,h,paint,rot=0){
  c.fillStyle=paint;c.beginPath();c.ellipse(x,y,w,h,rot,0,tau);c.fill();
}
function path(c,stroke,width,...xy){
  c.strokeStyle=stroke;c.lineWidth=width;c.lineJoin=c.lineCap='round';
  c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.stroke();
}
function shape(c,fill,...xy){
  c.fillStyle=fill;c.beginPath();c.moveTo(xy[0],xy[1]);for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);c.closePath();c.fill();
}
function boat(c,x,y,size,time,pet,direction=1){
  c.save();c.translate(x,y);c.scale(size/104*direction,size/104);
  const z=sin(time*3.7);
  c.rotate(z*.037);oval(c,0,13,48,10,shadow);oval(c,0,13,53,12,'#d1ffeb44');
  shape(c,'#8b482c',-49,-6,49,-6,35,13,12,19,-31,14);
  path(c,dark,3,-49,-7,-32,14,13,19,35,14,49,-6);
  oval(c,0,-5,50,9,'#e8a34f');oval(c,1,-5,44,6,dark);
  if(pet)sprite(c,pet,0,-3,.93);
  else {path(c,wood,4,-8,-6,-8,-67);shape(c,'#fff1ba',-5,-63,30,-12,-5,-12);shape(c,'#ed7241',-14,-53,-38,-14,-14,-14)}
  path(c,sun,4,-46,-3,0,4,46,-3);
  path(c,'#71412c',4,0,-5,29+z*13,24+z*3);
  path(c,'#f8cf74',7,26+z*13,21+z*3,37+z*13,28+z*3);
  path(c,foam,2,-58,10,-46,14,-30,17);
  c.restore();
}
function dock(c,x,y,k,dir){
  c.save();c.translate(x,y);c.scale(dir*k,k);
  c.fillStyle=shadow;c.fillRect(-5,-6,45,26);
  for(let j=0;j<6;j++){
    c.fillStyle=j%2?'#bb7242':'#d08b52';
    c.fillRect(j*7-4,-11,6.8,24);path(c,'#f8c275',1,j*7-3,-11,j*7-3,12);
  }
  for(const dy of [-11,11])for(const dx of [2,33]){
    path(c,dark,6,dx,dy+4,dx,dy-10);oval(c,dx,dy-10,3,2,sun);
  }
  c.restore();
}
function water(c,w,h,b,plots,t,coast){
  const drift=b.phase==='gift'?max(0,t*1000-b.elapsedMs):0;
  const count=plots.length,depth=riverWidth(count)*w;
  const xAt=u=>w*(coast?.887+.039*sin(u*10):shore(u,count));
  const span=coast?w*.28:depth;
  const edge=(u,s)=>waterEdge(w,u,b.stop,count,s);
  const top=h*(coast?.11:.154);
  function ribbon(col,offset,dy){
    c.beginPath();
    for(let i=0;i<=100;i++){const u=i/100,y=top+(h-top)*u;c.lineTo(edge(y/h,-1)-offset,y+dy)}
    for(let i=100;i>=0;i--){const u=i/100,y=top+(h-top)*u;c.lineTo(edge(y/h,1)+offset,y+dy)}
    c.fillStyle=col;c.fill();
  }
  const grad=c.createLinearGradient(0,0,0,h);
  grad.addColorStop(0,coast?'#bc8584':'#54928b');grad.addColorStop(.55,coast?'#537a91':'#388893');grad.addColorStop(1,coast?'#344d67':'#67b8a4');
  ribbon('#67533c6e',14,7);ribbon(coast?'#774b41':'#855334',11,0);
  ribbon('#ffcf85',9,-4);ribbon('#a6d2a2',3,3);ribbon(grad,0,-waterLift);
  if(!coast){
    const j=xAt(top/h);
    // A raised timber crossing connects the two sections of the old bank.
    const len=span+32,boards=Math.ceil(len/13),unit=len/boards;
    for(let i=0;i<boards;i++){
      const x=j-len/2+unit*i,y=top+7-11*sin(PI*i/boards);
      c.fillStyle='#70462b';c.fillRect(x,y-6,unit+1,22);
      c.fillStyle=i%3?'#df9e54':'#c58347';c.fillRect(x,y-8,unit-1,17);
      path(c,'#ffda86',2,x,y-6,x,y+6);
      if(i%4===0){path(c,dark,6,x,y+10,x,y-17);oval(c,x,y-17,4,2,sun)}
    }
    for(const d of [-1,1]){
      const x=j+d*len*.47;
      oval(c,x,top+12,10,6,'#50422c');oval(c,x-3,top+2,10,8,leaf);oval(c,x,top,7,6,'#9dae4a');
    }
  }
  for(let i=0;i<112;i++){
    const f=(i*.619+t*(coast?.007:.022))%1,u=.135+f*.87;
    const x=edge(u,-1)+(.08+.81*((i*.353)%1))*span;
    const l=(5+6*(i%4))*sin(PI*f);
    path(c,i%4===0?'#16495f4d':'#d9ffe07d',1+i%2,x-l*.5,u*h,x+l*.12,u*h+1,x+l*.6,u*h-1);
  }
  for(let i=0;i<42;i++){
    const u=.152+i*.02,dir=coast||i%2?-1:1,x=edge(u,dir)+dir*9;
    if(coast){
      oval(c,x+10,u*h,13,7,'#795568');oval(c,x+9,u*h-4,11,6,'#cb9079');
      path(c,foam,2,x+12,u*h+6,x+20+sin(t+i)*7,u*h+3);
    }else{
      oval(c,x,u*h,8,4,'#305d42');
      for(let d=-1;d<=1;d++)path(c,d===1?'#a1b843':leaf,3,x,u*h,x+d*8+sin(t+i)*3,u*h-15-5*d);
      if(i%3===1){oval(c,x-dir*18,u*h+4,10,5,'#5b995a');oval(c,x-dir*17,u*h,4,3,'#ffcfb2')}
    }
  }
  const lanes=new Map();
  for(const p of plots)if(p.side===-1&&!lanes.has(p.lane))lanes.set(p.lane,roadY(p.street,p.right));
  lanes.forEach(y=>dock(c,edge(y/h,-1)-9,y,min(1.6,span/128),1));
  if(!coast){
    const y=(.19+((t*.031)%1)*.85)*h;
    boat(c,xAt(y/h),y,min(depth*.6,90),t);
    for(let j=0;j<4;j++){
      const u=.96-((t*.024+.059*j)% .76);
      sprite(c,'duck',xAt(u)+depth*.24+sin(t+j)*5,h*u,min(.87,depth/170));
    }
  }
  const crossings=b.seats.filter(a=>a.task==='rowing'||a.rescued&&b.elapsedMs-a.rescueAt<3200&&a.taskAt===null);
  for(const a of crossings.slice(-10)){
    const p=plots[a.n-1];if(!p)continue;
    const q=a.task==='rowing'?min(1,1-(a.taskMs-drift)/7000):min(1,(b.elapsedMs+drift-a.rescueAt)/3200);
    const side=p.x<xAt(p.y/h)?1:-1,u=(p.y+sin(q*PI)*p.h*.16)/h;
    boat(c,xAt(u)+side*(q-.5)*depth*.73,h*u,min(110,p.h*.58,depth*.75),t+a.n,a.guest,side);
  }
}
function appleTree(c,x,y,k,t,q){
  c.save();c.translate(x,y);c.scale(k,k);
  oval(c,0,3,41,10,shadow);
  path(c,dark,12,0,0,-3,-26,5,-54);path(c,wood,5,3,-3,1,-25,8,-51);
  path(c,dark,5,0,-24,-25,-49);path(c,wood,6,1,-18,22,-40);
  c.rotate(sin(t*1.7+x)*.033);
  for(let j=0;j<7;j++){
    const a=j*.92,xx=cos(a)*24,yy=-55+sin(a)*17;
    oval(c,xx,yy,21,22,leaf);oval(c,xx,yy-6,21,18,j%3?'#659543':'#7cab3f');
    oval(c,xx-5,yy-14,12,6,'#a7c850',-.22);
    const f=max(.08,q);
    oval(c,xx-3,yy+3,7*f,8*f,'#992d2b');
    oval(c,xx-4,yy+1,6*f,6*f,'#f45c33');
    oval(c,xx-6,yy-1,2*f,2*f,'#fff2a3');
  }
  c.restore();
}
function patch(c,x,y,k,type,t,pet){
  c.save();c.translate(x,y);c.scale(k,k);
  oval(c,0,2,41,12,shadow);
  if(type==='pond'){
    oval(c,0,0,42,14,'#f4c673');oval(c,0,-2,39,13,'#378d95');oval(c,-3,-3,31,8,'#77dbcd');
    for(let i=0;i<3;i++)path(c,leaf,4,27,1,20+9*i,-19-i*4);
    path(c,foam,2,-24,0,-6,0);
  }else if(type==='nest'){
    path(c,dark,6,0,0,0,-30);oval(c,0,-24,27,12,wood);
    for(let i=0;i<5;i++)oval(c,i*9-18,-28,8,3,sun,i*.2);
  }else{
    for(let j=0;j<7;j++){
      const dx=(j-3)*10,dy=-10-(j%3)*6;
      path(c,leaf,4,dx,1,dx+sin(t+j)*3,dy);
      oval(c,dx+sin(t+j)*3,dy,6,5,j%2?'#fff0c7':'#ea635c');
      oval(c,dx+sin(t+j)*3,dy,3,3,sun);
    }
  }
  if(pet)sprite(c,pet,cos(t*1.25)*15,(type==='pond'?0:type==='nest'?-26:-39)+sin(t*3)*3,.80);
  c.restore();
}
export function landscape(c,w,h,b,plots,time){
  const t=time/1000;
  if(b.stop!==2)water(c,w,h,b,plots,t,b.stop===3);
  else{
    for(let i=0;i<16;i++){
      const y=(.22+((i*.216+t*.038)% .68))*h,x=((i*.147+t*.033)%1)*w;
      oval(c,x,y,4,2,'#fff2b8cc',sin(i+t));oval(c,x+8,y+8,3,1.5,'#ffd8e0cc',t);
    }
  }
  // Small silhouettes migrate between landmarks even while chat is quiet.
  for(let i=0;i<4;i++){
    const x=((t*.031+i*.026)%1)*w,y=h*(.113+.025*sin(t*.62+i*.4));
    path(c,'#352d3caa',2,x-10,y+4*sin(t*5+i),x,y+3,x+10,y+4*sin(t*5+i));
  }
}
const smooth=p=>p*p*(3-2*p);
export function outing(c,p,a,b,time,actual,dt){
  const k=p.body/194,t=time*.001,phase=t+a.n*2.39;
  const y=p.y-p.label*.48,x=p.x;
  const n=a.nature,doing=n?.action;
  const frozen=!time||a.parked;
  const step=b.phase==='travel';
  const period=8+(a.n%4)*1.2;
  const cycle=((t+a.n*3.43)%period)/period;
  const walk=cycle<.32||cycle>.61&&cycle<.93;
  const q=cycle<.32?cycle/.32:cycle<=.61?1:cycle<.93?(1-(cycle-.61)/.32):0;
  const elapsed=doing?max(0,(actual-n.start)/1000):0;
  const trip=doing?doing:a.task==='rowing'?'row':a.task==='beaming'?'beam':
    ['growing','queued'].includes(a.task)?'water':a.foundAt!=null&&actual-a.foundAt<5600?'trail':null;
  const age=doing?actual-n.start:trip==='trail'?actual-a.foundAt:actual-a.taskAt;
  const duration=doing?6000:trip==='row'?7000:trip==='trail'?5600:trip==='beam'?4000:6000;
  const dest=!frozen&&trip?journey(c.canvas.width,c.canvas.height,p,b,trip,age,duration):null;
  const idle=frozen?0:step?sin(t*1.5)*.12:.034*sin(phase*.7)-.25*smooth(q);
  const offset=dest||{...footstep(p,x+54*k+idle*p.body),
    walk:!frozen&&(step||walk),heading:step?cos(t*1.5):cycle<.4?-1:1,distance:t*p.body*.21};
  const bank=p.side===1?p.left:p.right;
  const cast=doing==='fish'&&p.side&&dest&&abs(dest.tx-bank)<1;
  const targetX=dest?.tx??x+54*k;
  const toolX=cast?waterEdge(c.canvas.width,(dest.ty+waterLift)/c.canvas.height,b.stop,b.seats.length,p.side)-p.side*min(48*k,c.canvas.width*.032):
    max(p.left,min(p.right,targetX+(targetX>x?1:-1)*k*32));
  const toolY=cast?dest.ty+min(33,k*25):roadY(p.street,toolX)-k*31;
  if(!a.parked){
    if(b.stop===2){
      const growth=a.task==='growing'||a.task==='queued'?1-max(0,a.taskMs-dt)/6000:a.task==='ripe'?1:a.gift ? .1 : .48;
      appleTree(c,x-min(.43*p.w,.61*p.body),y+21*k,k*(.69+growth*.35),t,growth);
      for(let j=0;j<3;j++){
        const theta=phase*1.65+j*2;
        oval(c,x-(94+cos(theta)*33)*k,y-(40+sin(theta)*29)*k,4*k,3*k,sun);
      }
    }
    if(b.stop===3){
      const bx=x-min(.39*p.w,.55*p.body);
      const by=y+13*k;
      c.fillStyle=wood;c.fillRect(bx-5*k,by-45*k,10*k,45*k);
      const firing=a.task==='beaming';
      const target=b.sites.findIndex(site=>site.place===a.signal);
      if(firing&&target>=0){
        const w=c.canvas.width;
        const dest=w*(.18+target*.32),top=c.canvas.height*.135;
        shape(c,'#fff19677',bx,by-44*k,dest-28,top,dest+28,top);
        path(c,'#fffacada',3,bx,by-44*k,dest,top);
      }
      oval(c,bx,by-47*k,15*k,15*k,dark);
      oval(c,bx,by-47*k,(10+sin(phase*4))*k,10*k,firing?'#fffbbe':sun);
    }
    const homes=n?.homes||[];
    homes.forEach((type,j)=>{
      const pos=.51-j*.43;
      const hx=max(p.left,min(p.right,x+pos*p.body));
      patch(c,hx,roadY(p.street,hx)-(.17+.14*j)*p.body,min(k*1.06,p.w/215),type,phase+j,n.visitors?.[j]);
    });
    if(doing&&(!dest||dest.progress>.24)){
      const ax=x+54*k+offset.x,ay=y+offset.y;
      if(doing==='fish'){
        if(!cast)patch(c,toolX,toolY,k*.76,'pond',t);
        else {oval(c,toolX,toolY,21*k,5*k,'#71bfc7');oval(c,toolX,toolY,14*k,2*k,foam)}
        path(c,dark,max(1,2.3*k),ax,ay+24*k,toolX+14*k,toolY-68*k);
        path(c,foam,max(1,k),toolX+14*k,toolY-68*k,toolX+10*k,toolY);
        oval(c,toolX+10*k,toolY+sin(t*7)*3*k,4*k,4*k,'#ff5a3a');
      }else if(doing==='forage'){
        for(let j=0;j<6;j++){
          const xx=toolX+sin(j*1.4)*20*k,yy=toolY-(14+cos(j*1.1)*9)*k;
          oval(c,xx,yy,13*k,13*k,leaf);
          oval(c,xx,yy-2*k,5*k,5*k,'#f94b45');
        }
      }else patch(c,toolX,toolY,k*min(.9,.4+elapsed*.09),'garden',t);
    }
    if(doing==='plant'||a.task==='growing'||a.task==='queued'){
      for(let j=0;j<9;j++){
        const portion=(t*1.45+.41*j)%1;
        const end=a.task?x-.48*p.body:toolX;
        oval(c,toolX+(end-toolX)*portion+k*j,toolY-sin(portion*PI)*44*k,3*k,4*k,'#c5f8ff');
      }
    }
    if(a.rescueAt!=null&&actual-a.rescueAt<2200&&time){
      const v=(actual-a.rescueAt)/2200;
      for(let j=0;j<7;j++){
        const a1=j*.9+phase;
        oval(c,x+cos(a1)*v*p.body*.52,y+sin(a1)*v*p.body*.34,5*k*(1-v),4*k*(1-v),sun);
      }
    }
  }
  return offset;
}
