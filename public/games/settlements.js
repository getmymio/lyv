import {farmBoard} from './farm-map.js';
import {winterBoard} from './village-map.js';
// Each board has a distinct painted landscape with a corresponding region
// of buildable terrain. World units remain stable when viewers change jobs.
const tau=Math.PI*2,gold='#ffdb80',ice='#8af4ff',butter='#ffeecb',red='#fc7660',oak='#a26338',ink='#1a2034',green='#a5ed7b';
const paint=['#ef7145','#72dcff','#ffc246','#aa87fd','#8edc56','#ff90bc'];
const rep=(n,f)=>{for(let j=0;j<n;j++)f(j)};
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const profile=(a,s,atlas,tile,tint,wide=false)=>{
 const {w,h,portrait:v}=s.viewport;
 a.ground(tile,tint);
 a.backdrop('towns'+Math.floor(atlas/2),1,atlas===6?2.18:2,atlas%2,v?([2,3,5,6].includes(atlas)?'cover':wide?'portrait-wide':'portrait'):'stretch');
 return {w,h,v,n:s.assets.length,p:s.assets};
};
function pawn(a,s,i,x,y,k,job,colour,z=2){
 const seat=s.crew[i],p=s.assets[i];
 if(!seat)return;
 if(seat.number===s.focus)a.ring(x,y,18*k,gold,z+1,2);
 a.actor(seat.number,x,y,k,colour||paint[(i+p.mode+Math.max(0,p.last))%6],job,z);
}
function marker(a,s,caption=s.weather,c=gold){
 a.label(s.viewport.w*.5,s.viewport.portrait?108:63,caption,c,s.viewport.portrait?18:15);
}
function progress(a,x,y,k,f,c,z=5){
 const n=clamp(f,0,1);
 a.box(x,y,30*k,5*k,1.5,ink,z);
 if(n>0)a.box(x+(n-1)*14*k,y,28*k*n,3*k,2,c,z+1.4);
}
// Deterministic progressive blue noise. A new settler takes the roomiest
// remaining parcel without shifting earlier seats. Narrow routes stay open.
const sites=new Map();
function allot(name,s,n,inside,ratio=.83){
 const {w,h,portrait}=s.viewport,id=name+(portrait?'P':'L');
 if(!sites.has(id)){
   const options=[];
   rep(4096,i=>{
     const u=.055+.89*((i*.75487767+.5)%1),v=.159+.73*((i*.5698403+.5)%1);
     if(inside(u,v))options.push({x:u*w,y:v*h,d:Infinity});
   });
   sites.set(id,{options,slots:[]});
 }
 const {options,slots}=sites.get(id);
 while(slots.length<n){
   let best;
   for(const q of options)if(!best||q.d>best.d)best=q;
   const {x,y,d}=best;slots.push([x,y,Math.sqrt(d)]);
   for(const q of options)q.d=Math.min(q.d,(q.x-x)**2+((q.y-y)/ratio)**2);
 }
 return {slots,k:Math.min(portrait?1.65:1.41,(slots[n-1]?.[2]||130)/95)};
}
function spiral(w,h,cx,cy,rx,ry,index,n,twist=0){
 const t=tau*(index+.29)/n+twist;
 return [w*(cx+Math.cos(t)*rx),h*(cy+Math.sin(t)*ry),t];
}
function farm(a,s){
 if(s.realtime)return farmBoard(a,s);
 const {w,h,v,n,p}=profile(a,s,0,'grass','#63834a');
 const {slots,k}=allot('farm',s,n,(u,t)=>v?t>.185&&t<.857&&u>.107&&u<.89:
   t>.29&&t<.865&&u>.252-.028*Math.sin(t*5)&&u<.861-t*.03&&(u<.64||t<.79)&&(u>.29||t<.76));
 for(const [u,t,b] of [[.19,.32,1],[.31,.18,.84],[.81,.17,.76],[.72,.81,.6]]){
   if(v)continue;
   a.prop('crate',u*w,t*h,b,oak,0,.61);
   a.prop('barrel',u*w-20,t*h+12,b*.76,'#efd27c');
 }
 p.forEach((q,i)=>{
   const [x,y]=slots[i],turn=Math.sin(i*2.83)*.43,ripe=q.crop>=0&&q.growth===q.crop+2;
   for(const side of [-1,1]){
     a.cyl(x+side*11*k,y,26*k,1.8,q.quality?'#67341c':'#824529',.2,9);
     a.prop('rock',x+side*28*k,y+side*12*k,.22*k,'#aa8062');
   }
   for(let j=-1;j<=1;j++){
     const shift=j*11*k;
     a.line(x-27*k,y+shift-turn*16,x+27*k,y+shift+turn*16,8*k,'#572d1d',1.7,2.6);
     for(let m=-1;m<=1;m++){
       const u=x+17*k*m,t=y+shift+turn*10*m,z=(8+q.growth*6)*k;
       if(q.crop<0){a.ball(u,t,1.6*k,q.mode?'#c56257':'#e5af4c',4.4);continue}
       a.cyl(u,t,1.5*k,z,'#4c862f',4,5);
       for(const side of [-1,1])a.ball(u+side*3.6*k,t+side*2,4.1*k,side===1?'#66a227':'#b3d85d',z,.75);
       if(q.crop===1)a.ball(u,t+1,(3.2+q.growth)*k,ripe?'#ef3521':q.growth>1?'#f68022':'#b6da57',z+4);
       else a.ball(u,t,3.2*k,ripe?'#ffcf42':'#c0ca50',z+5,1.67);
     }
   }
   if(q.last===1){
     a.prop('barrel',x+29*k,y-8,.53*k,ice);
     rep(6,j=>a.ball(x+(j-2)*5*k,y-(j%3)*6,1.85*k,ice,18+Math.sin(j)*9));
   }
   if(q.cycles)a.prop('crate',x+29*k,y+7,.58*k,ripe?gold:oak,1,turn);
   if(ripe)a.glow(x,y,29*k,'#ffc43a',30);
   pawn(a,s,i,x+(q.last===1?24:-26)*k,y+15*k,k,'farmer');
   progress(a,x,y+21*k,k,q.crop<0?0:q.growth/(q.crop+2),q.crop===1?red:gold);
 });
 marker(a,s,s.weather+'   ·   '+s.report[0]);
}
function village(a,s){
 if(s.realtime)return winterBoard(a,s);
 const {w,h,v,n,p}=profile(a,s,1,'snow','#53729b');
 const cx=.508,cy=v?.442:.453;
 const shells=n<=23?[8,15]:n<=54?[10,19,25]:[12,20,27,Math.max(32,n-59)];
 const k=Math.min(v?1.52:1.28,Math.sqrt(39/Math.max(1,n)));
 let index=0;
 shells.forEach((count,j)=>{
   const q=(j+.7)/(shells.length-.2);
   rep(count,r=>{
     const i=index++,u=p[i];
     if(!u)return;
     const [x,y,t]=spiral(w,h,cx,cy,(.103+.282*q)*.99,(.101+.234*q)*.96,r,count,j*.6);
     const hue=u.ice?'#91a9c8':u.mode?'#985238':'#ad4429';
     a.prop('house',x,y,k*(.68+u.rank*.1),hue,1,t+.8);
     a.prop('pine',x+20*k,y-5*k,k*.55,'#305770');
     if(u.wood)rep(Math.min(4,u.wood),b=>a.box(x-13*k,y+14*k,17*k,5*k,4*k,'#ac7440',2+4*k*b,.18));
     if(u.food)a.prop('barrel',x+18*k,y+12*k,.44*k,oak);
     if(u.ice)a.prop('crystal',x-16*k,y,.5*k,ice);
     else{
       a.glow(x,y+7,34*k,'#ff9a3d',22);
       rep(3,b=>a.ball(x+8*k+b*3,y-8*k,(2+b)*k,'#99b6c3',(36+9*b)*k));
     }
     pawn(a,s,i,x+(u.last===0?25:-23)*k,y+11*k,k,'miner',u.ice?ice:'#ff9b68');
   });
 });
 const lit=s.world.boiler>0;
 a.glow(w*cx,h*cy,lit?140:62,'#ff8529',21);
 if(lit)rep(15,j=>a.ball(w*cx+Math.sin(4*j)*21,h*cy,2.1,gold,16+((17*j+s.turn*13)%76)));
 a.label(w*cx,h*cy+(v?96:51),s.report[0],gold,v?19:14);
 marker(a,s,s.weather,ice);
}
function water(a,s){
 const {w,h,v,n,p}=profile(a,s,2,'paving','#aa875e');
 const {slots,k}=allot('water',s,n,(x,y)=>y>.316&&y<.839&&(v||x+y<1.43)&&x>.09&&x<.91);
 const feed=[w*.863,h*.432];
 p.forEach((u,i)=>{
   const [x,y]=slots[i];
   const temp=slots.slice(0,i).filter(q=>q[1]<y+35);
   const [to,ty]=temp.reduce((best,q)=>Math.hypot(q[0]-x,q[1]-y)<Math.hypot(best[0]-x,best[1]-y)?q:best,feed);
   if(Math.hypot(to-x,ty-y)<w*.253){
     a.line(x,y,to,ty,8*k,'#c7a777',1,3);
     a.line(x,y,to,ty,4*k,u.last===3?gold:'#69d5e4',4,1.6);
   }
   const height=6+u.rank*3;
   a.cyl(x,y,20*k,height,'#be8c61',3,12);
   a.cyl(x,y,17*k,3,u.tank?'#55c7ea':'#70584b',height+3,12);
   a.ring(x,y,21*k,butter,height+6,3*k);
   rep(u.homes,b=>a.prop('house',x+(b%2*13+10)*k,y+(b<2?-16:8)*k,.427*k,u.drought?'#8d5360':'#bc4824',6,.5+b*.14));
   if(u.last===0)a.glow(x,y,29*k,ice,height+11);
   if(u.mode)a.prop('well',x-21*k,y-8*k,.42*k,'#da983f',1);
   pawn(a,s,i,x+(u.last===2?19:-21)*k,y+14*k,k,'worker');
   progress(a,x,y+22*k,k,u.tank/(u.rank*2+3),ice);
 });
 marker(a,s,s.weather+'   ·   '+s.report[1]);
}
function metro(a,s){
 const {w,h,v,n,p}=profile(a,s,3,'paving','#28344e');
 // Staggered elevated blocks aligned to the diagonal tram cuttings.
 const rows=Math.max(v?6:4,Math.ceil(Math.sqrt(n*(v?1.6:.68))));
 const cols=Math.max(2,Math.ceil(n/rows)),dy=h*(v?.728:.607)/rows,dx=w*.812/cols;
 const k=Math.min(v?1.56:1.29,dx/119,dy/82),hot=s.world.grid>=65;
 const stops=[];
 p.forEach((u,i)=>{
   const line=Math.floor(i/cols),z=i%cols;
   const x=w/2+(z-(cols-1)/2+(line%2?.245:-.245))*dx;
   const y=h*(v?.166:.225)+dy*(line+.49)+(z%2?.085:-.085)*dy;
   const color=hot?(u.mode?'#d492ff':ice):'#556188';
   function rise(xx,yy,layers,tone,angle){
     const high=(12+clamp(layers,1,8)*7)*k;
     a.box(xx,yy,23*k,22*k,high,'#283657',3,angle);
     rep(Math.min(7,layers),j=>a.box(xx,yy,24*k,23*k,1.8*k,tone,6+j*6*k,angle));
     a.box(xx,yy,26*k,24*k,4*k,tone,high+3,angle);
     a.box(xx,yy,19*k,17*k,3*k,'#425277',high+5*k,angle);
     if(layers>2){a.cyl(xx,yy,1.4*k,13*k,tone,high+7*k,6);a.glow(xx,yy,19*k,tone,high+14*k);}
   }
   rise(x-7*k,y,u.homes,color,.56);
   if(u.jobs)rise(x+17*k,y+5*k,u.jobs,hot?gold:'#827a91',-.79);
   if(u.power>2)a.prop('crystal',x+15*k,y-14*k,.48*k,'#7dffea',2);
   if(u.rail){
     stops.push([x,y+18*k]);
     a.box(x,y+18*k,29*k,8*k,5*k,color,2,.31);
   }
   pawn(a,s,i,x+(u.last===1?26:-22)*k,y+15*k,k,'worker',hot?paint[i%6]:red);
 });
 stops.forEach(([x,y],i)=>{
   if(!i)return;
   const [to,ty]=stops.slice(0,i).sort((a,b)=>Math.hypot(a[0]-x,a[1]-y)-Math.hypot(b[0]-x,b[1]-y))[0];
   if(Math.hypot(to-x,ty-y)>w*.35)return;
   a.line(x,y,to,ty,5*k,'#627598',5,2);
   const t=(s.turn*.17+i*.35)%1;
   a.box(x+(to-x)*t,y+(ty-y)*t,19*k,7*k,7*k,i%2?gold:ice,9,Math.atan2(ty-y,to-x));
 });
 marker(a,s,s.report.join('    ·    '),ice);
}

function trade(a,s){
 const {w,h,v,n,p}=profile(a,s,4,'water','#207a83');
 if(v)a.backdrop('expedition-tall',2,1,0);
 const ports=v?[[.272,.435],[.535,.227],[.802,.47]]:[[.237,.429],[.544,.266],[.788,.467]],tones=['#ffb470',green,'#8feaff'];
 ports.forEach(([x,y],j)=>{
   a.label(x*w,(y-.04)*h,s.report[j],tones[j],v?18:15);
   a.prop('flag',x*w+11,y*h+7,.74,tones[j],3);
 });
 const {slots,k}=allot('trade',s,Math.max(n+8,31),(x,y)=>!(v&&y<.57&&(x<.31||x>.735))&&y>(v?.27:.35)&&y<.849&&Math.abs(.5-x)<Math.min(.34,.106+y*.33)&&
   ports.every(([u,t])=>Math.hypot((x-u)*1.45,y-t)>.094));
 const open=new Set(slots.slice(0,Math.max(n+8,31)));
 p.forEach((q,i)=>{
   const [dx,dy]=ports[q.port],c=tones[q.port];
   let best,d=Infinity;
   for(const pos of open){
     const dist=Math.hypot(pos[0]-dx*w,pos[1]-dy*h);
     if(dist<d){best=pos;d=dist}
   }
   open.delete(best);
   const [x,y]=best,turn=(q.port-1)*.43+.18*Math.sin(i*2.23);
   const f=k*(1+q.rank*.047);
   if(q.last===1)for(const side of [-1,1]){
     a.line(x-16*f,y+side*7*f,x-47*f,y+side*15*f,1.8,'#b9feff',1,1.7);
     rep(5,j=>a.ball(x-(21+5*j)*f,y+side*(6+j*2),1.4,ice,1.8));
   }
   a.prop('ship',x,y,f,c,2,turn);
   rep(q.units,b=>a.prop('crate',x+5*f+(b%3)*8*f,y+6*f,.36*f,q.cargo?ice:'#ff8c35',15+Math.floor(b/3)*8));
   if(q.rank>1)a.prop('flag',x+12*f,y,.5*f,c,20);
   pawn(a,s,i,x-18*f,y+11*f,.98*f,'sailor',c,10);
   progress(a,x,y+24*f,f,q.units/(q.rank+1),q.cargo?ice:gold);
 });
 marker(a,s,s.weather+'   ·   Spice / Iron');
}
function temple(a,s){
 const {w,h,v,n,p}=profile(a,s,5,'marble','#ddbb99');
 const tones=['#4fccf4','#ff803e','#69b652'];
 const tone=tones[(Math.floor(s.turn/4)+s.phase)%3],cx=w*.498,cy=h*.716;
 a.prop('fountain',cx,cy,v?1.67:1.34,tone);
 a.glow(cx,cy,63,tone,25);
 const {slots,k}=allot('shrine',s,n,(x,y)=>y>.36&&y<.883&&x>.094&&x<.902&&Math.hypot((x-.5)*1.65,y-.71)>.145&&Math.abs(x-.5)>.068);
 p.forEach((q,i)=>{
   const [x,y]=slots[i],c=q.mode?'#bb7645':butter;
   if(!q.shrines)a.prop('rock',x+7*k,y,.95*k,'#dab893');
   rep(q.shrines,j=>{
     const px=x+(j%2===0?-2:16)*k,py=y+(j>1?7:-8)*k;
     a.cyl(px,py,9*k,4*k,'#c99b6b',2,8);
     a.cyl(px,py,5*k,22*k,c,5*k,10,4*k);
     a.cyl(px,py,8*k,3*k,c,26*k,8);
     a.cyl(px,py,7*k,7*k,q.patron>=0?tones[q.patron%3]:tone,30*k,8,1);
   });
   if(q.favour>=3||q.last===2){
     a.prop('torch',x+18*k,y,.59*k,gold);
     a.glow(x+18*k,y,24*k,gold,24);
   }
   rep(Math.min(5,q.queue),j=>a.ball(x+(j*6-4)*k,y+13*k,3*k,paint[j],8,1.6));
   pawn(a,s,i,x-20*k,y+8*k,k,'mage',q.mode?'#eb663b':'#5096cc');
 });
 rep(Math.min(9,s.world.visits),j=>{
   a.ball(cx+(j%2?6:-6),cy-55-j*10,4,paint[j%6],5,1.5);
   a.ball(cx+(j%2?6:-6),cy-55-j*10,3,'#db8754',11);
 });
 marker(a,s,s.weather+'    ·    '+s.report[1]);
}
function air(a,s){
 const {w,h,v,n,p}=profile(a,s,6,'metal','#282a4c',true);
 const rows=Math.max(v?6:3,Math.ceil(Math.sqrt(n*(v?1.45:.5))));
 const cols=Math.max(2,Math.ceil(n/rows)),top=h*(v?.172:.242),dy=h*(v?.658:.539)/rows,dx=w*.706/cols;
 const k=Math.min(v?1.48:1.19,dx/96,dy/67);
 const shelf=r=>[w*(.5+.076*Math.sin(r*2.69+1.32)),top+dy*(r+.77)];
 rep(rows,r=>{
   const [cx,y]=shelf(r),active=Math.min(cols,n-r*cols);
   if(active<=0)return;
   const width=dx*active;
   a.box(cx,y,width,17,7,'#403649',3);
   a.box(cx,y,width,5,6,'#bea258',10);
   a.line(cx-width/2,y-19,cx+width/2,y-19,4*k,r%2?ice:'#e88243',9,4);
   if(r>0){
     const xx=w*.5+(r%2?1:-1)*.203*w;
     for(const d of [-1,1])a.line(xx+7*d,y,xx+7*d,y-dy,3,gold,17,3);
     rep(Math.floor(dy/12),q=>a.box(xx,y-6-q*12,14,3,2,oak,19));
   }
   rep(active,j=>{
     const i=r*cols+j,q=p[i],x=cx+dx*(j-(active-1)*.5),c=q.heat>6?red:ice;
     const height=10+(q.oxygen*3)*k;
     a.cyl(x+11*k,y-7,13*k,8*k,'#24344a',10,10);
     a.cyl(x+11*k,y-7,10*k,height,c,12,10);
     for(const z of [16,12+height])a.cyl(x+11*k,y-7,11*k,2.5,oak,z,10);
     a.cyl(x+11*k,y-7,8*k,3,c,height+15,10);
     a.glow(x+11*k,y-7,27*k,c,height+20);
     rep(q.bunks,b=>a.box(x-9*k,y-8,16*k,12,3,q.oxygen>b?green:gold,13+b*7));
     if(q.mode)a.prop('crystal',x-9*k,y-13,.49*k,ice,16);
     if(q.last===2)rep(4,b=>a.ball(x+9*k+b*3,y-7,2.1*k,c,height+23+b*6));
     pawn(a,s,i,x+(q.last===1?26:-22)*k,y+2,k,'miner',q.heat>6?red:gold,13);
     progress(a,x,y+7*k,.74*k,q.heat/7,c,11);
   });
 });
 marker(a,s,s.weather+'    ·    '+s.report[1],ice);
}
function aquarium(a,s){
 const {w,h,v,n,p}=profile(a,s,7,'water','#187386');
 const {slots,k}=allot('reefs',s,n,(x,y)=>Math.abs(x-.5)<(v?.39:.34-.035*Math.cos(y*6))&&y>.2&&y<.837);
 p.forEach((q,i)=>{
   const [x,y]=slots[i],c=q.mode?'#ff904e':'#6367da';
   const coral=s.world.waste>60?'#994f80':'#1a8b9e';
   a.cyl(x,y,26*k,3,'#317a87',.2,10,22*k);
   a.ring(x,y,29*k,q.rank>1?gold:ice,5,2);
   rep(6,j=>{
     const tx=x+Math.cos(j*2.4)*18*k,ty=y+Math.sin(j*2.4)*14*k;
     a.ball(tx,ty,4*k,j%3?coral:'#db6680',7,1.32+j*.21);
   });
   rep(q.growth+1,j=>{
     const t=(s.turn*.42+i+j*2.1),u=x+Math.sin(t)*17*k,b=y+Math.cos(t)*12*k;
     a.ball(u,b,7*k,c,19*k,.73);
     a.ball(u-7*k,b,4*k,c,18*k,1.4);
     a.ball(u+4*k,b+4*k,1.6*k,ink,22*k);
     a.ball(u-2*k,b+3*k,2.2*k,butter,22*k);
   });
   if(q.last===1||q.growth>1)rep(5,j=>a.ball(x+18*k+Math.sin(j)*3,y-5*k,1.8+k*.5,ice,10+j*9));
   a.cyl(x-22*k,y+12*k,13*k,4,oak,5,10);
   pawn(a,s,i,x-22*k,y+12*k,k,'sailor',c,9);
   progress(a,x+6*k,y+19*k,.8*k,q.growth/2,green);
 });
 marker(a,s,s.weather+'   ·   '+s.report[0],ice);
}
function tavern(a,s){
 const {w,h,v,n,p}=profile(a,s,8,'wood','#643b31');
 const {slots,k}=allot('tavern',s,n,(x,y)=>y>.347&&y<.86&&x>.15&&x<.861&&Math.abs(x-.48+.09*(y-.5))>.052);
 p.forEach((q,i)=>{
   const [x,y]=slots[i],f=q.mode?1.08*k:.87*k,served=q.last===2&&q.pulse;
   a.cyl(x,y,6*f,18,oak,1,8);
   a.cyl(x,y,25*f,7,'#c08b52',18,14);
   a.cyl(x,y,21*f,1,'#844329',25,14);
   a.cyl(x+4,y+5,12*k,2,butter,27,12);
   if(q.pie||served&&q.want===0)a.cyl(x+5,y+6,9*k,6,'#ffa945',29,10);
   if(q.tea||served&&q.want===1)a.cyl(x-10,y-8,6*k,12,'#58bd88',28,9);
   const side=x>w*.5?1:-1,guest=x+26*f*side;
   a.cyl(guest,y-6,8*k,11,oak,3,8);
   a.ball(guest,y-7,8*k,q.want?gold:green,18,1.2);
   a.ball(guest,y-7,7*k,'#f6c294',27);
   a.ball(guest,y-8,8*k,'#75352c',32,.58);
   a.ball(guest,y-6,4*k,q.want?gold:green,44);
   pawn(a,s,i,x-26*k*side,y+(q.last===2?5:14)*k,k,'chef');
   progress(a,x,y+18*k,k,q.time/4,q.time<2?red:gold);
   if(served||i%3===1)a.glow(x,y,33*k,'#ffa139',36);
 });
 marker(a,s,s.weather+'   ·   '+s.report[1]);
}
function chaser(a,s){
 const {w,h,v,n,p}=profile(a,s,9,'grass','#8dac61',true);
 if(v)a.backdrop('expedition-tall',2,1,1);
 const {slots,k}=allot('grazer',s,n,(x,y)=>v?Math.hypot((x-.43)/.315,(y-.349)/.075)<1:x>.19&&x<.718&&y>.226&&y<.58-.24*(x-.36)&&Math.abs(x-.456+(y-.43)*.31)<.24,.74);
 p.forEach((q,i)=>{
   const [x,y]=slots[i],c=q.mode?'#e17e33':'#20778a',turn=Math.sin(i*3.91)*.55;
   a.prop(q.mode?'tent':'house',x,y,.76*k,c,1,turn);
   if(q.mode)a.prop('crop',x+21*k,y+7*k,.66*k,'#edaa33',2,turn);
   else{
     a.prop('barrel',x+24*k,y+8*k,.61*k,q.water?ice:oak);
     rep(q.sails,j=>a.box(x+17*k,y-4+j*3,17*k,3,3,butter,(33-j*3)*k,.17));
   }
   if(q.last===2)a.glow(x,y,30*k,'#8ffd98',25);
   pawn(a,s,i,x-19*k,y+14*k,k,'farmer',q.mode?gold:ice);
   progress(a,x+4*k,y+20*k,.87*k,(q.mode?q.hay:q.sails)/4,q.mode?gold:ice);
 });
 const progressX=w*(.17+.66*Math.min(1,s.world.mile/12));
 a.line(w*.17,h*.839,w*.83,h*.839,3,'#685435',2);
 a.line(w*.17,h*.839,progressX,h*.839,3,ice,4);
 a.prop('flag',progressX,h*.84,.88,gold,6);
 a.label(w*.5,h*.9,s.report.join('   ·   '),ice,v?19:15);
 marker(a,s,s.weather);
}
export const scenes={farm,village,water,metro,trade,temple,air,aquarium,tavern,chaser};
