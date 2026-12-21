import {portPlan} from './port-layout.js';
// Party winds three roads through the same checkpoints. An overflow rider
// keeps its livery and stays by its gate, even at a 50-player mass start.
const cream='#fff3c5',gold='#f8ba39',steel='#484560',water='#67cfec',red='#ee5057';
const ink='#322c42',wood='#945645',jade='#4bc4aa';
const colors=['#16ccee','#eda63d','#fb6f95'];
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const tau=Math.PI*2;
const label=(a,s,x,y,msg,c=cream)=>a.label(x,y,msg,c,s.viewport.portrait?21:16);
function person(a,p,x,y,k,c,kit,z){
  if(!p.number){
    a.prop('flag',x,y,.8*k,red,z);
    return;
  }
  a.actor(p.number,x,y,k,c,kit,z);
}
function roster(s){
  const missing=(s.crew??[]).filter(p=>!s.seats.some(u=>u.number===p.number));
  return s.seats.concat(missing.map(p=>({number:p.number,zone:(p.number-1)%3,lane:(p.number-1)%3,deeds:[],block:0,distance:0})));
}
function bulb(a,x,y,z,c,k=1){
  a.cyl(x,y,2*k,20*k,steel,z);
  a.ball(x,y,6*k,c,z+22*k);
  a.glow(x,y,15*k,c,z+22*k);
}
function balloon(a,x,y,k,c,z){
  a.cyl(x,y,1.5*k,29*k,cream,z);
  a.ball(x,y,13*k,c,z+35*k,1.24);
  a.ball(x-5*k,y+7*k,3*k,cream,z+41*k);
}
function podium(a,x,y,z,k){
  a.cyl(x,y,25*k,12*k,ink,z);
  a.cyl(x,y,28*k,5*k,gold,z+12*k);
  a.cyl(x,y,6*k,28*k,gold,z+17*k);
  a.cyl(x,y,12*k,26*k,gold,z+39*k,12,31*k);
  a.cyl(x,y,29*k,3*k,'#fff09a',z+65*k);
  a.prop('crystal',x,y,.68*k,cream,z+68*k);
  for(const d of [-1,1])a.ball(x+d*26*k,y,10*k,gold,z+51*k);
}

// The twelve stage arches are shared by three trails. The routes dissect a
// different island on each map. Riders stay on the branch they picked.
function gate(a,x,y,z,c,kind,k,angle){
  const rim='#323454';
  a.cyl(x,y,33*k,z,rim,0,10,31*k);
  a.cyl(x,y,32*k,5,gold,z,10);
  a.cyl(x,y,30*k,4,c,z+5,10);
  a.cyl(x,y,23*k,2,'#ffefc9',z+9,10);
  a.ring(x,y,21*k,c,z+11.1,2);
  if(kind==='boost'){
    for(const d of [0,1])for(const j of [-1,1]){
      const offset=(d-.5)*11*k;
      a.line(x+offset-3*k,y+j*10*k,x+offset+5*k,y,5*k,'#ff6342',z+12,3);
    }
  }else if(kind==='gem'){
    a.prop('crystal',x,y,.63*k,'#ab69e3',z+12);
  }else if(kind==='trap'){
    a.cyl(x,y,20*k,3,red,z+11);
    for(let i=0;i<3;i++)a.cyl(x+(i-1)*11*k,y+Math.sin(i*3)*8,6*k,15*k,cream,z+14,6,.1);
  }else{
    for(let i=0;i<5;i++){
      const t=i*tau/5+angle,r=14*k;
      a.line(x,y,x+Math.cos(t)*r,y+Math.sin(t)*r*.77,6*k,c,z+12);
    }
  }
}
function party(a,s){
  const {w,h,portrait:v}=s.viewport,x=w/2,y=h*.51;
  const crew=roster(s);
  a.ground(['water','earth','snow'][s.map],['#339ba8','#8d392a','#abd3e7'][s.map]);
  a.backdrop('districts',2,2,s.map+1);
  const paths=['Brook','Bluff','Comet'];
  // Irregular bends, with no sharp turn where the last bridge meets the first.
  const at=(lane,i)=>{
    const t=(i+.11)*tau/12+1.76;
    const r=lane-1;
    const q=Math.sin(t*3+s.map*.84),g=Math.cos(t*4+.7);
    const offset=(v?89:65)*r;
    const rx=(v?294:443)+offset+(v?18:26)*q;
    const ry=(v?529:187)+offset+(v?41:14)*g;
    return [x+Math.cos(t)*rx+Math.sin(2*t)*21,y+Math.sin(t)*ry+q*(v?28:8),13+Math.round((1+Math.sin(t*3))*9)+s.map*2];
  };
  const places=[];
  for(let j=0;j<12;j++){
    if(j%2===1){
      const [x1,y1]=at(0,j),[x2,y2]=at(2,j);
      a.line(x1,y1,x2,y2,16,ink,2,4);
      a.line(x1,y1,x2,y2,10,'#faf2bf',6,3);
    }
    for(let lane=0;lane<3;lane++){
      const c=colors[lane],k=(v?1.15:.9)*(lane===s.wind?1.08:.96);
      const [x1,y1,z1]=at(lane,j),[x2,y2,z2]=at(lane,j+1);
      const d=Math.hypot(x2-x1,y2-y1),count=Math.ceil(d/14);
      a.line(x1,y1,x2,y2,23,ink,2,6);
      a.line(x1,y1,x2,y2,18,wood,8,4);
      for(let m=0;m<count;m++){
        const t=(m+.5)/count,xx=x1+(x2-x1)*t,yy=y1+(y2-y1)*t;
        const nx=(y2-y1)/d,ny=-(x2-x1)/d;
        a.line(xx-nx*10,yy-ny*10,xx+nx*10,yy+ny*10,9,m%3?'#ce8e51':c,12,3);
        if(m%5===2)bulb(a,xx+nx*13,yy+ny*13,10,c,.5);
      }
      if(j%3===0)a.prop('flag',x1+24,y1-8,.84,c,z1);
      gate(a,x1,y1,z1,c,s.paths[lane][j],k,j*.7);
      // Before and after the waypoint, both edges are usable at a crowded start.
      for(let m=0;m<4;m++){
        const t=(m>>1)?.27:.02,edge=m%2?1:-1;
        const tx=x1+(x2-x1)*t+(y2-y1)/d*edge*20;
        const ty=y1+(y2-y1)*t-(x2-x1)/d*edge*18;
        places.push({x:tx,y:ty,z:t>.1?18:z1+14,lane,j});
      }
    }
  }
  if(s.event){
    const cy=y+(v?129:39);
    if(s.round===4)for(let j=0;j<3;j++)balloon(a,x+(j-1)*55,cy,1.98,[red,gold,water][j],5);
    else if(s.round===8){
      for(let j=0;j<=s.target;j++)a.prop('crate',x+(j-s.target/2)*39,cy,1.3,wood);
    }else if(s.round===12)for(let j=0;j<3;j++)a.prop('torch',x+(j-1)*61,cy,1.45,colors[j]);
    else podium(a,x,cy,5,1.64);
    label(a,s,x,v?y+204:62,s.clue,cream);
  }else{
    const leader=crew[0],top=leader?.score;
    if(top!=null)label(a,s,x,y+(v?191:56),(leader.number?'#'+leader.number:'CPU')+' · '+top+' medals',gold);
  }
  label(a,s,x,y+(v?235:85),paths[s.wind]+' tailwind  +1',colors[s.wind]);
  // Resolve all direct hits first. Extra riders fan out along the two spans
  // attached to the same gate. A trail of their own colour connects overflow.
  const used=[];
  const free=p=>p.x>19&&p.x<w-19&&p.y-.643*p.z>(v?119:90)&&p.y-.643*p.z<h-(v?102:57)&&
    used.every(q=>Math.hypot(q.x-p.x,q.y-p.y+(p.z-q.z)*.643)>(v?38:32));
  const order=crew.map((p,i)=>({p,i,t:p.distance%12}));
  order.sort((a,b)=>Number(b.p.number===s.focus)-Number(a.p.number===s.focus));
  for(const {p,i,t} of order){
    const [cx,cy]=at(p.lane,t),c=colors[p.lane];
    const score=o=>Math.hypot(o.x-cx,o.y-cy)+(o.lane===p.lane?0:57);
    const ranked=places.filter(free).sort((a,b)=>score(a)-score(b));
    const point=ranked[0]??places[used.length%places.length];
    used.push(point);
    const {x,y,z}=point;
    if(point.j!==t)a.line(cx,cy,x,y,2.4,c,18,2);
    const k=v?1.09:.88;
    a.cyl(x,y,k*15,5,ink,z,10);a.cyl(x,y,k*13,4,c,z+5,10);
    if(i===0||s.focus===p.number)a.ring(x,y,k*18,gold,z+9,3);
    person(a,p,x,y,k,c,['sailor','worker','mage'][p.lane],z+9);
  }
}
function tower(a,x,y,k,floors,c,style,z=9){
  const n=Math.min(6,1+floors);
  const walls=[cream,'#d9835a','#4a556b'];
  a.box(x,y,39*k,32*k,7*k,ink,z);
  for(let i=0;i<n;i++){
    const h=z+(7+12*i)*k;
    a.box(x,y,34*k,28*k,12*k,walls[style],h);
    a.box(x,y,36*k,30*k,2*k,steel,h+10*k);
    for(let j=0;j<3;j++)a.box(x+(j-1)*9*k,y+14*k,6*k,1.5*k,6*k,i%2?gold:water,h+2*k);
  }
  const top=z+(7+n*12)*k;
  a.box(x,y,39*k,33*k,5*k,c,top);
  if(style===0)a.cyl(x,y,18*k,15*k,c,top,4,3*k);
  if(style===1)a.ball(x,y,13*k,'#67a64c',top+8*k);
  if(style===2)a.cyl(x,y,3*k,20*k,steel,top);
}

const deedColors=['#12baca','#78b645','#c376dd'];
const borough=['Quay','Gardens','Heights'];
function currency(a,x,y,z,k,color){
  for(let i=0;i<5;i++)a.box(x+(i%2?2:0),y,56*k,27*k,2*k,i%2?cream:color,z+2*i*k,.24);
  a.box(x,y,9*k,29*k,3*k,gold,z+10*k,.24);
  a.cyl(x,y,7*k,3*k,'#97542d',z+13*k);
  a.cyl(x,y,4*k,3*k,cream,z+16*k);
}
function coin(a,x,y,z,count,k){
  for(let i=0;i<count;i++)a.cyl(x,y,k*12,3.8*k,i%2?gold:'#c07123',z+i*3.8*k,16);
  a.cyl(x,y,k*9,k*2,cream,z+count*3.8*k,16);
}
function die(a,x,y,z,k,n){
  a.box(x,y,39*k,39*k,39*k,cream,z);
  for(const d of [-1,1])for(let j=-1;j<=1;j++){
    if(j===0&&n<6)continue;
    if(n<4&&d!==j)continue;
    a.cyl(x+d*11*k,y+j*11*k,3.8*k,1.7,ink,z+39*k,10);
  }
  if(n%2)a.cyl(x,y,4*k,1.6,red,z+39*k,10);
  for(let j=-1;j<=1;j++)a.ball(x+j*11*k,y+19*k,3.4*k,ink,z+(19+j*10)*k);
}
function tract(a,x,y,b,d,c,active){
  a.box(x,y,b,d,12,ink,3);
  a.box(x,y,b-4,d-4,4,active?gold:c,15);
  a.box(x,y,b-11,d-11,3,active?'#fff0bf':'#f6eed8',19);
  a.box(x,y-d*.37,b-12,d*.16,2,c,22);
  if(active)for(const m of [-1,1]){
    a.cyl(x+m*(b*.5-10),y+d*.5-10,4,4,gold,22);
    a.glow(x+m*(b*.5-10),y+d*.5-10,18,gold,25);
  }
}
function estate(a,s){
  if(s.port)return portPlan(a,s);
  const {w,h,portrait:v}=s.viewport,crew=roster(s);
  const dx=v?34:47,dy=v?132:83,X=w-dx,Y=h-dy;
  const cardW=v?152:139,cardH=v?154:101,lane=v?61:49;
  a.ground('paving','#58aa89');
  if(!s.map)a.backdrop('districts',2,2,0);
  else a.backdrop('districts3',2,2,s.map===1?2:1,s.map===1?'stretch':'cover');
  const ax=dx+cardW+lane*.5,ay=dy+cardH+lane*.5,bx=w-ax,by=h-ay;
  // A continuous road bounds the city park. Raised curb, dashed lane markers,
  // pedestrian crossings and four corner banks occupy the actual track.
  const road=[[ax,ay],[bx,ay],[bx,by],[ax,by]];
  for(let i=0;i<4;i++){
    const [x,y]=road[i],[u,b]=road[(i+1)%4];
    for(const [width,c,z] of [[lane+18,ink,1],[lane+13,cream,4],[lane,'#344352',8]]){
      a.line(x,y,u,b,width,c,z,3);a.cyl(x,y,width*.64,3,c,z,14);
    }
    const steps=Math.max(6,Math.round(Math.hypot(x-u,y-b)/26));
    for(let j=0;j<steps;j++){
      const t=(j+.5)/steps;
      const px=x+(u-x)*t,py=y+(b-y)*t;
      if(j===0||j===steps-1)
        for(let m=-2;m<=2;m++)a.box(px+(i%2?m*8:0),py+(i%2?0:m*8),i%2?5:15,i%2?15:5,2,cream,11);
      else a.box(px,py,i%2?2:13,i%2?13:2,1,gold,11);
    }
    const px=i===0||i===3?dx+cardW/2:X-cardW/2;
    const py=i<2?dy+cardH/2:Y-cardH/2;
    tract(a,px,py,cardW,cardH,[jade,gold,red,'#8267c5'][i],false);
    if(i===0){
      currency(a,px,py+7,23,1.34,jade);
      coin(a,px+32,py+25,23,6,.87);coin(a,px+12,py+29,23,4,.78);
    }else if(i===1){
      a.prop('chest',px,py+10,1.62,gold,24);
      coin(a,px-24,py+27,22,3,.85);
    }else if(i===2){
      die(a,px-20,py+15,22,.98,5);
      die(a,px+24,py+4,22,.99,3);
    }else{
      a.prop('ship',px,py+8,1.29,water,23);
      coin(a,px+27,py+26,22,3,.85);
    }
    bulb(a,x,y,13,i===s.block?gold:cream,1.43);
  }
  const slots=[];
  let tile=0;
  for(let side=0;side<4;side++){
    const horizontal=side%2===0,count=horizontal!==Boolean(v)?4:2;
    const stepX=(X-dx-2*cardW)/count,stepY=(Y-dy-2*cardH)/count;
    for(let j=0;j<count;j++,tile++){
      const zone=Math.floor(tile/4),block=tile%4,active=block===s.block;
      const c=deedColors[zone],b=horizontal?stepX:cardW,d=horizontal?cardH:stepY;
      const x=horizontal?dx+cardW+stepX*((side===0?j:count-1-j)+.5):side===1?X-b/2:dx+b/2;
      const y=horizontal?(side===0?dy+d/2:Y-d/2):dy+cardH+stepY*((side===1?j:count-1-j)+.5);
      const px=horizontal?x:side===1?bx:ax,py=horizontal?side===0?ay:by:y;
      tract(a,x,y,b,d,c,active);
      const owners=crew.filter(p=>p.deeds.some(u=>u.zone===zone&&u.block===block));
      const level=owners.reduce((n,p)=>n+p.deeds.find(u=>u.zone===zone&&u.block===block).level,0);
      const k=v?.95:.76;
      const base=y+d*.23;
      if(level){
        const n=Math.min(level,v?3:Math.floor(b/47));
        for(let m=0;m<n;m++)tower(a,x+(m-(n-1)*.5)*(v?40:36),base,k,Math.min(3,Math.floor((level-m)/n)),c,zone,23);
        if(owners.some(u=>u.number===s.focus))a.prop('flag',x-b*.33,base,.72,red,23);
      }else{
        a.prop(['ship','tree','house'][zone],x,base,k*.93,c,23);
        for(const m of [-1,1])a.cyl(x+b*.31*m,base-9,5,2,c,23,8);
      }
      a.label(x,y-d*.365-13,borough[zone]+' '+(block+1)+(active?' · $'+s.rents[zone]:''),active?gold:cream,v?16:12.5);
      if(level>0)coin(a,x+b*.33,base+3,23,Math.min(level,6),.57);
      const capacity=Math.max(3,Math.floor((horizontal?b:d)/33));
      for(let q=0;q<capacity;q++){
        const offset=(q-(capacity-1)/2)*33;
        const ux=px+(horizontal?offset:0),uy=py+(horizontal?0:offset);
        if(slots.every(p=>Math.hypot(p.x-ux,p.y-uy)>30))slots.push({zone,block,x:ux,y:uy});
      }
    }
  }
  label(a,s,w/2,h/2-(v?142:53),'Auction  '+(s.block+1)+' / 4',cream);
  label(a,s,w/2,h/2+(v?144:54),borough[s.rush]+' rush · $'+s.rents[s.rush],deedColors[s.rush]);
  // The auction house marks the current host map.
  const k=v?1.45:1;
  a.cyl(w/2,h/2+8,49*k,8,'#5f493f',3,14);
  a.cyl(w/2,h/2+8,47*k,6,cream,11,14);
  if(!s.map)a.prop('fountain',w/2,h/2+12,1.75*k,water,17);
  else if(s.map===1)a.prop('tree',w/2,h/2+12,1.55*k,'#599046',17);
  else tower(a,w/2,h/2+19,k,4,'#7e76ab',2,17);
  for(const d of [-1,1]){
    currency(a,w/2+d*103*k,h/2+4,3,k,d<0?jade:red);
    coin(a,w/2+d*127*k,h/2+8,2,7,.89*k);
    coin(a,w/2+d*91*k,h/2+19,2,4,.75*k);
  }
  // Bidders occupy the local curb and adjacent streets. The current block
  // has priority, so changing borough visibly moves the pawn after each bid.
  const original=slots.length;
  if(crew.length>original){
    for(let j=0;j<original;j++){
      const p=slots[j];
      const side=p.x===ax||p.x===bx;
      const x=p.x+(side?Math.sign(w/2-p.x)*48:0),y=p.y+(side?0:Math.sign(h/2-p.y)*46);
      if(slots.every(p=>Math.hypot(p.x-x,p.y-y)>30))slots.push({...p,x,y});
    }
  }
  for(let i=0;i<crew.length;i++){
    const p=crew[i],zone=p.zone,block=s.block;
    const rank=q=>Math.abs(q.block-block)+Number(q.zone!==zone)*6;
    slots.sort((a,b)=>rank(a)-rank(b));
    const pos=slots.shift()??{x:w*.5+Math.sin(i)*196,y:h*.5+Math.cos(i)*33};
    const c=deedColors[zone],xx=pos.x,yy=pos.y+8;
    const k=v?1.05:.92;
    a.cyl(xx,yy,15*k,3,ink,12,10);
    a.cyl(xx,yy,13*k,4,c,15,10);
    if(i===0||p.number===s.focus)a.ring(xx,yy,17*k,gold,19,3);
    person(a,p,xx,yy,k,c,['sailor','farmer','worker'][zone],19);
  }
}
export const scenes={party,estate};
