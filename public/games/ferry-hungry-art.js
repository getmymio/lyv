import {harbourModels} from './ferry-hungry-models.js';
import {centre} from './ferry-hungry-layout.js';
import {ink,cream,gold,mint,trim,tint,at,fill,oval,rect,line,path,label,shade,light,lantern,chef,food,wok} from './ferry-hungry-paint.js';

const dark='#40212a',oak='#763733';
function wave(i,n){
  const x=Math.sin(i*102.343+n*12.3)*13758.6297;
  return x-Math.floor(x);
}
const tau=Math.PI*2;
function boardwalk(c,bank,w,boat){
  const {y,h}=bank;
  c.save();c.beginPath();c.rect(0,y,w,h);c.clip();
  rect(c,0,y,w,h,0,'#50262a');
  for(let row=0;row<h/32;row++){
    const top=y+32*row;
    for(let k=-1;k<w/184;k++){
      const x=k*184+(row%3)*61;
      rect(c,x,top,182,30,2,shade(c,top,29,'#e48b4c',row%2?'#b65e39':'#a75635','#8c4336'));
      for(let j=0;j<4;j++){
        const length=15+68*wave(row+j,k),x0=x+8+wave(row*j,k+j)*(163-length);
        const v=top+6+j*6;
        line(c,j%2?'#68333677':'#ffca7760',1.6,x0,v,x0+length*.53,v-1.5,x0+length,v);
      }
      oval(c,x+8,top+9,2.8,2.4,oak);
    }
  }
  rect(c,0,y,w,h,0,shade(c,y,h,boat===1?'#fff6ac25':'#1716336f','#84294216','#30133270'));
  const trimColor=trim(bank.bank);
  for(const edge of [y+5,y+h-5]){
    rect(c,4,edge-5,w-8,10,3,dark);
    rect(c,4,edge-3,w-8,6,3,trimColor);
    for(let i=25;i<w;i+=119){
      oval(c,i,edge+1,11,7,dark);oval(c,i,edge-1,9,6,'#f9b858');
      oval(c,i-1,edge-1,5,3,'#924231');
    }
  }
  for(const x of [11,w-11]){
    rect(c,x-6,y+5,12,h-9,4,dark);
    rect(c,x-4,y+9,8,h-17,3,tint(bank.bank));
    for(let i=0;i<h-30;i+=27){
      if(bank.bank==='west')line(c,cream,3,x-4,y+i+24,x+4,y+i+15);
      else oval(c,x,y+i+21,3,3,cream);
    }
  }
  c.restore();
}

function produce(c,x,y,s,index){
  at(c,x,y,s,()=>{
    oval(c,4,35,87,34,'#21172955');
    rect(c,-76,-34,152,89,7,oak,dark,4);
    rect(c,-76,-41,152,75,7,'#4c2624','#f6b466',6);
    for(let i=0;i<21;i++){
      const u=(i%7-3)*19+wave(i,index)*7-4,v=Math.floor(i/7)*17-24;
      const col=index%3===0?'#fbaa2d':index%3===1?'#74ae43':'#f05436';
      oval(c,u,v,12,12,col,oak,1.7);
      oval(c,u-2,v-9,5,3,'#30834c');oval(c,u-4,v-4,3,2,'#ffffb080');
    }
    rect(c,-78,20,156,20,3,'#da7b37',dark,3);
    line(c,'#ffc76c',3,-75,23,75,23);
    for(const n of [-68,68])rect(c,n-5,15,10,39,2,'#f6b258',oak,2);
  },index%2?.077:-.11);
}

function parasol(c,x,y,s,red){
  at(c,x,y,s,()=>{
    oval(c,5,93,97,34,'#1b162949');
    rect(c,-6,-18,12,120,2,'#c47c40',dark,3);
    oval(c,0,10,130,72,shade(c,-70,155,red?'#f74626':'#0da395',red?'#cc3032':'#145967'),dark,3);
    for(let i=0;i<14;i++){
      const a=tau*i/14,b=tau*(i+1)/14;
      const px=Math.sin(a)*130,py=Math.cos(a)*72+10;
      path(c,i%2?'#ffebad66':'#ffad5133','#69232360',1,0,-33,px,py,Math.sin(b)*130,Math.cos(b)*72+10);
      line(c,'#ffdb8b',1.8,0,-34,px,py);
    }
    oval(c,0,-33,12,8,oak,dark,2);
    oval(c,0,-39,9,6,'#ffca64');
  });
}

function market(c,x,y,s,side){
  at(c,x,y,s,()=>{
    parasol(c,side*42,-60,1.34,side>0);
    produce(c,-110,76,.96,1);produce(c,68,80,1.22,2);
    produce(c,-19,118,.93,3);
    lantern(c,-side*109,-15,2.4);
    lantern(c,-side*165,-3,1.5);
  });
}

function kiosk(c,models,bank,x,y,w,h){
  c.save();c.translate(x,y);c.scale(w/300,h/176);
  oval(c,0,71,143,18,'#1c0f2170');
  if(models)c.drawImage(models[bank],-150,-88,300,176);
  else{
    rect(c,-138,-66,276,147,5,oak,dark,4);
    rect(c,-120,-55,240,82,4,'#522623');
    rect(c,-141,12,282,34,5,'#e1803b',dark,2);
    for(let i=-6;i<=6;i++){
      const x=i*21.9-11;
      rect(c,x,-78,22,41,6,i%2?cream:trim(bank),dark,1.8);
      rect(c,x,-59,22,19,4,i%2?'#f6b46e':tint(bank));
    }
    rect(c,-139,36,278,46,3,tint(bank),dark,3);
  }
  for(const sign of [-1,1])lantern(c,sign*123,-20,1.08);
  c.restore();
}

function moorings(c,map,models,f){
  const {width:w,water,banks,stoves}=map;
  const ocean=f.boat===3?'#144164':f.boat===2?'#137180':'#198d94';
  c.fillStyle=shade(c,water.y,water.h,'#0a2737',ocean,'#0d616f','#082338');
  c.fillRect(0,0,map.width,map.height);
  for(let i=0;i<498;i++){
    const x=wave(i,1)*w,y=water.y+wave(i,2)*water.h;
    line(c,i%4?'#7ffde328':'#ffefa537',i%3+1,x,y,x+7+wave(i,4)*46,y);
  }
  for(const bank of banks){
    boardwalk(c,bank,w,f.boat);
    const row=stoves.filter(p=>p.bank===bank.bank);
    const emptyWidth=row.length?Math.min(...row.map(p=>p.bounds.x)):(w-800)/2;
    if(emptyWidth>175)for(const side of [-1,1]){
      const x=side===1?w-emptyWidth/2:emptyWidth/2;
      market(c,x,bank.y+bank.h/2,Math.min((emptyWidth-25)/400,(bank.h-24)/330),side);
    }
    // Stock the unclaimed part of a short final row.
    if(row.length&&bank.rows>1){
      const last=row.at(-1),gap=w-last.x-last.w/2-34;
      if(gap>66)for(const side of [-1,1]){
        const n=Math.ceil(gap/176),step=gap/n;
        for(let i=0;i<n;i++)produce(c,side<0?31+(i+.5)*step:w-31-(i+.5)*step,last.y,
          Math.min(.98,step/166,last.h/120),i+side+2);
      }
    }
  }
  for(const p of stoves){
    const {x,y,w,h,bank}=p;
    if(p.mode==='stall'){
      kiosk(c,models,bank,x,y,w,h);
    }else{
      rect(c,x-w/2+1,y-h/2+1,w-2,h-2,8,dark,'#572438',3);
      rect(c,x-w/2+2,y-h/2,w-4,h-6,7,shade(c,y-h/2,h,bank==='west'?'#245463':'#59363c','#112334'),trim(bank),2.5);
      for(const u of [-1,1])for(const v of [-1,1])oval(c,x+u*(w/2-9),y+v*(h/2-10),2,2,'#fec572');
    }
  }
  if(map.pantry!==map.hatch){
    const {x,y}=map.pantry;
    const pw=map.tall?928:900,ph=banks[1].h-22;
    kiosk(c,models,'east',x,y,pw,ph);
  }
  if(!stoves.length){
    const y=banks[0].y+banks[0].h/2;
    kiosk(c,models,'west',w/2,y,map.tall?940:950,banks[0].h-22);
  }
}

function lunchBox(c,x,y){
  at(c,x,y,1,()=>{
    light(c,0,0,46,'#ffbf4299');
    rect(c,-27,-5,54,26,4,'#be3927',ink,2.5);
    rect(c,-26,-2,52,7,2,gold);
    rect(c,-27,-17,54,23,5,'#fa6b32',ink,2.5);
    rect(c,-23,-14,46,15,3,cream);
    for(const x of [-14,1,14]){
      oval(c,x,-8,6,5,x===-14?'#6ba545':x===1?'#fbbb23':'#f54d31');
    }
    rect(c,-5,6,10,14,1,gold);
    line(c,gold,3.5,-20,11,20,11);
    oval(c,-5,10,5,3,gold,ink,1.3);
    oval(c,5,10,5,3,gold,ink,1.3);
  });
}

function drawBoat(c,map,models,f,t){
  const {x,y}=map.hatch;
  at(c,x,y+(t?Math.sin(t/775)*3:0),map.tall?1.11:1,()=>{
    oval(c,2,52,159,15,'#0a293864');
    for(let i=0;i<28;i++){
      const px=wave(i,8)*324-171-((t/80+i*17)%28),py=wave(i,9)*16+49;
      line(c,i%3?'#ffefa771':'#ccfffcad',i%3+2,px,py,px+wave(i,0)*47,py);
    }
    for(let i=0;i<4;i++){
      const u=(t/1860+i*.25)%1;
      oval(c,-68-92*u,-47-u*16,6+13*u,5+9*u,'rgba(255,237,200,'+(.65*(1-u))+')');
    }
    if(models)c.drawImage(models.boats[f.boat-1],-178,-78,356,156);
    else{
      rect(c,-78,-54,29,31,4,ink);rect(c,-78,-52,29,8,2,'#f56034');
      rect(c,-119,-24,221,60,6,cream,ink,4);
      rect(c,-126,-33,233,10,3,'#ff8139',ink,3);
      for(let i=-3;i<=3;i++)rect(c,i*29-20,-16,23,26,4,'#125070',ink,2);
      path(c,'#f25728',ink,4,-146,11,160,11,121,56,-106,56);
      line(c,cream,5,-133,23,147,23);line(c,ink,4,114,16,114,-57);
      for(let i=-2;i<=2;i++)oval(c,i*44,38,8,8,ink,cream,3);
    }
    if(f.manifest.stock>f.manifest.boxes)lunchBox(c,f.boat===2?-8:-21,-39);
    path(c,'#ff7942',dark,1.6,112,-57,147,-46+Math.sin(t/260)*3,112,-35);
    light(c,112,-58,20,'#ffdc60a0');oval(c,112,-58,4,4,cream);
  });
}

function pantry(c,map,f,t){
  if(map.pantry===map.hatch)return;
  const {x,y}=map.pantry;
  const h=map.banks[1].h-22;
  const menu=f.menu||['egg','rice'];
  const spread=Math.min(206,641/menu.length);
  const size=Math.min(1.85,h/190,spread/96);
  label(c,'PANTRY',x,y-h*.126,Math.min(56,h*.13),cream,380);
  for(const [i,kind] of menu.entries()){
    const px=x+spread*(i-(menu.length-1)*.5),py=y+.081*h;
    oval(c,px,py+3,41*size,25*size,'#311d29');
    oval(c,px,py,39*size,24*size,ink,gold,3);
    food(c,kind,px,py-7+Math.sin(t/450+i)*2,size);
    label(c,kind,px,y+.33*h,Math.min(37,h*.094),cream,spread-9);
  }
}

function drawCook(c,p,seat,flight,t){
  const {chefBounds:b,foodBounds:f,pan,n,bank,mode}=p;
  const centreCook=centre(b),inPan=seat.pan;
  const launch=flight?.cooks[0]===n;
  const hold=flight?(launch?t-flight.committedAt:Math.abs(t-flight.committedAt-flight.duration*.60)):Infinity;
  const reach=Math.max(0,1-Math.abs(hold)/620);
  const scale=Math.min(b.w/86,b.h/105);
  if(!seat.eliminated&&!seat.parked)chef(c,centreCook.x,centreCook.y,scale,n,bank,t,inPan?.phase==='prep',reach);
  const s=Math.min(f.w/72,f.h/61);
  const urgent=inPan?.burnAt!=null;
  if(mode==='stall')wok(c,pan.x,pan.y,s,!!inPan,urgent);
  else if(!inPan)wok(c,pan.x,pan.y,s*.69,false,false);
  if(!inPan)return;
  const hop=inPan.phase==='prep'&&t?Math.max(0,Math.sin(t/230+n))*s*5:0;
  food(c,inPan.ingredient,pan.x,pan.y-hop,s);
  if((inPan.held||seat.parked)&&!flight){
    at(c,pan.x,pan.y,s,()=>{
      oval(c,0,-17,6,5,'#ebad47',ink,2);
      c.beginPath();c.ellipse(0,-2,29,16,0,Math.PI,tau);c.closePath();
      fill(c,shade(c,-18,17,'#effffd','#53989b'),ink,2.5);
      line(c,cream,3,-29,-1,29,-1);
    });
  }else if(t&&mode==='stall'&&!flight){
    for(let i=0;i<3;i++){
      const u=((t/1350)+i/3+n*.11)%1;
      const x=pan.x+(Math.sin(u*7+n)*4-11+i*11)*s,y=pan.y-(19+25*u)*s;
      oval(c,x,y,2+u*4,4+u*6,'rgba(255,245,191,'+(.65-u*.65)+')');
    }
  }
}

export function harbourSurface(c){
  let kit=null;
  try{kit=harbourModels()}catch{/* A disabled or interrupted GL context uses the painted kit. */}
  const deck=document.createElement('canvas');
  return {c,kit,deck,destroy(){
    deck.width=deck.height=1;
    if(kit)for(const sprite of [kit.west,kit.east,...kit.boats])sprite.width=sprite.height=1;
  }};
}

export function drawHarbour(surface,map,f,t,still){
  const {c,deck,kit}=surface;
  const key=[map.width,map.stoves.length,f.boat].join('-');
  if(key!==surface.key){
    deck.width=map.width;deck.height=map.height;
    const ctx=deck.getContext('2d',{alpha:false});
    ctx.lineJoin=ctx.lineCap='round';
    moorings(ctx,map,kit,f);surface.key=key;
  }
  c.drawImage(deck,0,0);c.lineCap=c.lineJoin='round';
  const clock=still?0:t;
  for(let i=0;i<49;i++){
    const x=(map.width*wave(i,28)+clock*.022)%map.width;
    const y=map.water.y+11+wave(i,27)*(map.water.h-22);
    const size=3+Math.sin(i+clock/560)*2;
    line(c,'#d4ffe596',1.6,x-size*2,y,x+size*2,y);
    line(c,'#fff2c575',1.9,x,y-size,x,y+size);
  }
  drawBoat(c,map,kit,f,clock);pantry(c,map,f,clock);
  if(!f.seats.length){
    const y=map.banks[0].y+map.banks[0].h*.5;
    for(const i of [-1,1])chef(c,map.width/2+285*i,y,1.68,i+2,'west',clock,true);
    label(c,'Ferry Hungry',map.width/2,y-21,61,cream,390);
    label(c,'Feed the last ferry and one earlier boat',map.width/2,y+map.banks[0].h*.308,36,cream,694);
  }
  const seats=new Map(f.seats.map(s=>[s.n,s]));
  const flights=new Map(map.paths.flatMap(path=>path.cooks.map(n=>[n,path])));
  for(const p of map.stoves)drawCook(c,p,seats.get(p.n),flights.get(p.n),clock);
}
