// A painted surface at the same scale as the broadcast. Paint is cached
// between markets. Only changes to capacity and orientation replot the streets.
function surface(w,h,ratio=1){
  const el=document.createElement('canvas');
  el.width=Math.round(w*ratio);el.height=Math.round(h*ratio);
  const c=el.getContext('2d');c.scale(el.width/w,el.height/h);
  return c;
}
export function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
}
export function sea(l){
  const {w,h}=l,c=surface(w,h/.8),rng=random(641);
  const water=c.createLinearGradient(0,0,w,h);
  for(const [p,t] of [[0,'#19659f'],[.34,'#1bbfc5'],[.65,'#0a99b1'],[1,'#0c6c98']])water.addColorStop(p,t);
  c.fillStyle=water;c.fillRect(0,0,w,h/.8);
  for(let j=0;j<7900;j++){
    c.fillStyle=j%3?'#dcffff42':'#29799638';
    c.beginPath();c.ellipse(rng()*w,rng()*h/.8,2+rng()*13,.4+rng()*1.5,-.2,0,Math.PI*2);c.fill();
  }
  return c.canvas;
}
const trim='#ffeec4',bark='#9d5b36',leaf='#358956',mint='#75c946',teal='#259665',iron='#255370';
function parasol(k,x,z,color){
  k.cyl(x,15,z,1.5,2,30,bark,6);
  for(let j=0;j<10;j++){
    const a=j*Math.PI*.2,b=a+Math.PI*.2;
    k.tri([x,38,z],[x+22*Math.cos(a),27,z+22*Math.sin(a)],[x+22*Math.cos(b),27,z+22*Math.sin(b)],j%2?trim:color);
  }
  k.ball(x,38,z,2,2,2,'#ffde74');
}
function kiosk(k,x,z,col){
  k.box(x,10,z,49,21,30,trim);
  k.box(x,16,z+15,43,12,2,'#304d51');
  k.box(x,10,z+17,50,3,8,col);
  for(let j=-3;j<=3;j++)k.box(x+j*8,24,z+3,8,4,43,j%2?col:trim,.17);
  k.cyl(x,34,z,9,9,5,col,12,Math.PI/2);
  k.cyl(x,34,z+3,5,5,2,'#ffdf6d',12,Math.PI/2);
}
function tree(k,x,z,h,type){
  const d=h/3;
  k.cyl(x,2,z,d,d+2,4,'#518d56',10);
  k.cyl(x,h*.29,z,d*.14,d*.24,h*.58,bark,7);
  if(type===0){ // Staggered crowns of a date palm.
    for(let j=0;j<8;j++){
      const a=j*2.4,u=d*Math.cos(a),v=d*Math.sin(a),y=h*.57;
      const a1=[x,y,z],b=[x+u*.73,y+d*.65,z+v*.73],m=[x+u*.62-v*.36,y+d*.5,z+v*.62+u*.36];
      const n=[x+u*.62+v*.36,y+d*.5,z+v*.62-u*.36],end=[x+u*1.62,y+(j%2?.1:-.42)*d,z+v*1.62];
      for(const point of [a1,end]){
        k.tri(point,m,b,j%2?leaf:teal);k.tri(point,b,n,j%2?mint:'#48b960');
      }
    }
  }else if(type===1){
    k.ball(x,h*.65,z,d*.63,h*.54,d*.63,leaf);
    k.ball(x-1,h*.77,z,d*.61,h*.43,d*.62,'#459e5b');
  }else{
    k.ball(x,h*.61,z,d*1.12,d*1.18,d,teal);
    k.ball(x-d*.23,h*.8,z,d,d,d*.96,mint);
    k.ball(x+d*.63,h*.59,z+d*.4,d*.57,d*.57,d*.57,leaf);
    if(type===3)for(const j of [-1,1])k.ball(x+j*d*.46,h*.85,z+d*.78,3,3,3,'#ff9034');
  }
}

const lemon='#ffd24b',snow='#fff9df',gold='#e78e23',seaBlue='#11748c',cherry='#ee5338';
export function promenade(k,tall,hubs){
  const r=random(711);
  // An elevated causeway runs between the six landmark plinths.
  for(let i=0;i<6;i++){
    const [x,z]=hubs[i],[u,v]=hubs[(i+1)%6],angle=Math.atan2(u-x,v-z);
    const d=Math.hypot(x-u,z-v);
    for(const [width,y,h,c] of [[78,-11,10,seaBlue],[72,-6,7,snow],[60,-3,4,'#dd974a']])
      k.box((x+u)/2,y,(z+v)/2,width,h,d,c,0,angle);
    for(let n=0;n<d;n+=12){
      k.box(x+(u-x)*n/d,0,z+(v-z)*n/d,62,2,10,n%5?'#ffce83':'#f9b85e',0,angle);
    }
  }
  for(const [i,[x,z,color]] of hubs.entries()){
    for(const [radius,y,h,c] of [[130,-17,9,'#5decde'],[123,-8,18,seaBlue],[121,0,9,'#f7b354'],[118,5,6,snow],[110,9,3,'#9bdd67'],[85,11,3,color],[78,13,3,trim]])
      k.cyl(x,y,z,radius,radius,h,c,32);
    for(const side of [-1,1]){
      for(let j=0;j<4;j++){
        const a=j*.38-1;
        tree(k,x+side*Math.cos(a)*101,z+Math.sin(a)*100,37+32*r(),[0,3,1,1,0,2][i]);
      }
      const px=x+side*92,pz=z+40;
      if(i===0||i===5)parasol(k,px,pz,color);
      else if(i===4||i===2)kiosk(k,px,pz,color);
      else tree(k,px,pz,53,3);
      for(let j=0;j<5;j++){
        const a=j*.16-.23;
        k.ball(x+Math.cos(a)*side*107,13,z+Math.sin(a)*110,8,7,9,teal);
        k.ball(x+Math.cos(a)*side*107,20,z+Math.sin(a)*110,5,4,6,j%2?'#fa693f':lemon);
      }
    }
  }
  // A circular clockwork die tray. Raised brass edge, recessed green felt.
  for(const [rad,y,h,c] of [[227,-9,12,seaBlue],[219,0,12,gold],[214,7,7,lemon],[206,10,4,'#914730'],[199,12,5,'#18796f'],[184,15,4,'#20b496']])
    k.cyl(0,y,0,rad,rad,h,c,72);
  for(let n=0;n<60;n++){
    const a=n*Math.PI/30;
    k.box(Math.sin(a)*192,16,Math.cos(a)*192,n%5?2:5,2,n%5?6:13,snow,0,a);
    if(!(n%5))k.cyl(Math.sin(a)*211,12,Math.cos(a)*211,4,5,4,snow,8);
  }
}
function cash(k,x,y,z,count){
  for(let j=0;j<count;j++){
    k.cyl(x,y+j*5+2,z,15,15,5,gold,14);
    k.cyl(x,y+j*5+4,z,14,15,2,lemon,14);
  }
  k.ring(x,y+count*5+1,z,11,1.3,'#fff6a3',Math.PI/2,0,0,16);
  k.box(x,y+count*5+2,z,4,2,12,'#fff9cd');
}
export function prize(k,kind){
  if(kind==='coin'){
    cash(k,8,0,-8,6);cash(k,-14,0,5,3);cash(k,13,0,13,1);
  }else if(kind==='boost'){
    for(const a of [-1,1]){
      k.box(9*a,12,4,27,10,9,seaBlue,0,0,-a*.72);
      k.box(9*a,18,4,27,10,9,'#66dcbe',0,0,-a*.72);
      k.box(9*a,32,-6,27,12,10,seaBlue,0,0,-a*.72);
      k.box(9*a,39,-6,27,12,10,'#58e187',0,0,-a*.72);
    }
  }else if(kind==='start'){
    k.cyl(0,3,0,22,24,6,seaBlue,18);k.cyl(0,7,0,19,22,3,lemon,18);
    k.cyl(-12,35,0,2,3,59,snow,9);
    k.ball(-12,66,0,4,4,4,lemon);
    for(let i=0;i<5;i++)for(let j=0;j<3;j++)
      k.box(-7+i*8,57-j*9,Math.sin(i*1.25)*2,8.1,9,2,(i+j)%2?iron:snow);
  }else if(kind==='deed'){
    k.box(0,13,0,37,26,29,snow);
    for(const a of [-1,1]){
      k.box(a*11,30,0,29,6,37,cherry,0,0,-a*.6);
      k.tri([-16,26,a*14],[16,26,a*14],[0,37,a*14],trim);
      k.box(10*a,16,15,7,9,2,seaBlue);
    }
    k.box(0,8,16,9,16,3,bark);
    k.box(12,32,-6,6,13,6,gold);
  }else{
    const wrapping=kind==='jackpot'?gold:'#bf3e9b';
    k.box(0,14,0,42,28,38,wrapping);k.box(0,29,0,46,7,42,kind==='jackpot'?lemon:'#ff658e');
    k.box(0,18,0,8,36,44,lemon);k.box(0,18,0,47,36,8,lemon);
    for(const a of [-1,1])k.ring(a*9,43,0,9,3,lemon,.3,.1,a*.5,12);
    if(kind==='jackpot')cash(k,20,0,20,3);
  }
}
export function sail(k,c){
  k.cyl(0,3,0,19,12,7,bark,8);k.cyl(0,7,0,20,19,3,snow,8);
  k.cyl(0,32,0,1,2,53,iron,7);
  k.tri([-2,54,0],[-2,15,0],[-21,15,0],snow);
  k.tri([2,48,0],[2,14,0],[22,14,0],c);
  k.tri([0,61,0],[0,52,0],[14,56,0],cherry);
}
