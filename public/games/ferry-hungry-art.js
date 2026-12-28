import {stream} from './ferry-hungry-layout.js';
import {sprite,skyline,counter} from './ferry-hungry-models.js';
import {ink,cream,gold,mint,hot,oval,rect,line,label,shade,light,food} from './ferry-hungry-paint.js';

const clamp=x=>Math.max(0,Math.min(1,x));
const pick=(a,n)=>a[n%a.length];
const tools={egg:'wok',rice:'steamer',noodles:'pot',prawn:'board'};

// The upper quay, waterline and near deck have different depths in each
// projection. Snap deck edges to whole pixels and crop the skyline in portrait.
function quay(c,map,boat){
  const {width:w,height:h,water,seed,tall}=map;
  const img=skyline(boat),rand=stream(seed+boat*1007);
  rect(c,0,0,w,h,0,shade(c,0,h,'#64273b','#16567a','#4f2431'));
  if(!img)return;
  const center=rand();
  function strip(a,b,y,height){
    const sy=Math.round(img.height*a),sh=Math.round(img.height*b)-sy;
    const sw=Math.min(img.width,Math.round(w*sh/height*(tall?1.22:1.08)));
    const sx=Math.round((img.width-sw)*center);
    c.drawImage(img,sx,sy,sw,sh,0,y,w,height);
  }
  strip(0,.469,0,water.y);
  strip(.469,.641,water.y,water.h);
  strip(.641,1,water.y+water.h,h-water.y-water.h);
  const haze=boat===1?'#34103124':boat===2?'#0d142c16':'#1411232e';
  rect(c,0,0,w,h,0,haze);
  // Hand-placed dry goods on the ends of the shared counters.
  for(const run of map.runs){
    const {x,y,w:span,h:depth}=run;
    // Keep the view through to the bay on single rows. Where the pier
    // climbs, use a timber gallery behind the row to carry the next counter.
    if(map.banks[+(run.bank==='east')].rows>1){
      const ledge=y+.334*depth;
      rect(c,x-3,ledge,span+6,depth*.181,0,'#2d1527');
      line(c,'#f0a35f',3,x,ledge,x+span,ledge);
      for(const end of [x,x+span])rect(c,end-5,ledge-3,9,depth*.29,0,'#552b2e');
    }
    for(const side of [-1,1]){
      const adjacent=map.runs.find(r=>r!==run&&r.bank===run.bank&&r.row===run.row);
      const interior=adjacent&&Math.sign(adjacent.x-x)===side;
      if(interior&&side<0)continue;
      const available=interior?adjacent.x-x-span:side<0?x:w-x-span;
      if(available<52)continue;
      const group=side<0?6:[5,4,7,6][Math.floor(rand()*4)];
      const wide=Math.min(available*1.19,depth*(map.solo ? .77:.81));
      const px=interior?x+span+available*.5:side===1?x+span+wide*.45:x-wide*.45;
      const foot=y+depth*.338;
      sprite(c,'kit',group,px,foot,wide,Math.min(depth*.53,wide*.57),rand()<.5);
      if(!interior&&available>wide*1.41){
        const nx=px+side*wide*.864;
        sprite(c,'kit',side<0?7:6,nx,foot+11,wide*.939,wide*.498);
      }
    }
  }
  if(!map.banks[1].rows)pantry(c,map);
}

function pantry(c,map){
  const {width:w,banks:[,pier],tall,pantry}=map;
  const h=pier.h,m=pantry.y;
  // The near pier is a staffed pantry in a one-bank game. It becomes an
  // additional player kitchen when the first east-bank cook arrives.
  const x=pantry.x,wide=Math.min(w*.54,h*2.4);
  const top=m+h*.018;
  const bh=Math.min(wide*.22,h*.433);
  const attendant=map.tall?Math.min(246,h*.47):Math.min(171,h*.55);
  sprite(c,'kit',7,w*.849,m+h*.29,w*.28,Math.min(w*.157,h*.65));
  const awning=Math.min(h*.27,w*.134);
  sprite(c,'kit',8,w*.845,m-.025*h,w*.259,awning);
  const catX=w*(tall ? .67:.677);
  const catY=top+bh*.66;
  oval(c,catX,catY,attendant*.404,attendant*.064,'#140f2780');
  sprite(c,'cook',15,catX,catY,attendant*.89,attendant);
  counter(c,2,x-wide/2,top-bh*.294,wide,bh);
  const items=['egg','rice','noodles','prawn'];
  for(let i=0;i<4;i++){
    const px=x+wide*(i-1.5)*.19;
    food(c,items[i],px,top,Math.min(wide*.00225,h/160));
  }
  const size=tall?34:28;
  rect(c,x-132,top+bh*.41-19,264,42,1,'#140f20ea');
  label(c,'Pantry   ·   14s',x,top+bh*.41+2,size,gold,245);
}

export function harbourSurface(c){
  const back=document.createElement('canvas');
  const ground=back.getContext('2d',{alpha:false});
  return {c,back,ground,key:null,destroy(){back.width=back.height=0}};
}

function waves(c,map,f,time){
  const {width:w,water:{y,h},hatch,tall}=map;
  const s=time*.001;
  // Scattered broken reflections and little sparks above the quays.
  for(let j=0;j<98;j++){
    const x=(j*363.17+Math.cos(s+j)*6)%w;
    const cy=y+h*((j*7.92%11)/11);
    const k=.5+.5*Math.sin(s*1.63+j*16.8);
    rect(c,x,cy,3+19*k,2,0,j%5?'#a8fff253':'#ffba50be');
  }
  for(let i=0;i<22;i++){
    const drift=(i*58.72+s*(6+i%7))%165;
    const x=(i*213.74+Math.sin(drift*.047+i)*23)%w;
    rect(c,x,163-drift,3,3,0,i%2?'#ffc96198':'#fff5cb66');
  }
  const shipH=Math.min(h*.95,tall?116:184),shipW=shipH*2.19;
  const x=hatch.x+(tall?13:27)*Math.sin(s*.285),foot=y+h*.5+shipH*.44+3*Math.sin(s*1.45);
  oval(c,x,foot-5,shipW*.484,11,'#0612267c');
  for(let i=0;i<14;i++){
    const u=(i*.193+s*.62)%1;
    const dy=foot+2+(i%4)*3;
    line(c,'#fff0c899',2,x+shipW*(.36+u*.25),dy,x+shipW*(.38+u*.34),dy);
  }
  sprite(c,'kit',9,x,foot,shipW,shipH);
  for(let i=0;i<5;i++){
    const p=(s*.42+i/5)%1;
    c.save();c.globalAlpha=(1-p)*.5;
    oval(c,x+shipW*(.074+.25*p),foot-shipH*(.94+p*.34),shipH*(.039+p*.04),shipH*(.047+p*.047),'#efe5e1');
    c.restore();
  }
  if(f.manifest.boxes>0)food(c,'box',x-shipW*.226,foot-shipH*.32,shipH/142);
  if(f.ending?.win)light(c,x,foot-shipH*.34,shipH,'#ffd67452');
}

function kitchen(c,run){
  const {x,y,w,h}=run;
  const ledge=y+h*.061,depth=Math.round(h*.477);
  counter(c,run.variant,x-4,ledge,w+8,depth);
}

function chef(c,p,seat,f,t,flight){
  const {x,y,n,w,h,pan}=p;

  const s=t*.001,ingredient=seat.pan?.ingredient;
  const phase=seat.pan?.phase;
  const prep=phase==='prep';
  const handoff=flight?clamp((t-flight.committedAt)/flight.duration):0;
  const served=f.events.findLast(e=>e.kind==='dish'&&e.cooks.includes(n)&&t-e.at<1850);
  const hop=served?Math.sin(clamp((t-served.at)/650)*Math.PI):0;
  const beat=s*(prep?8.5:2.7)+n*4.2;
  const look=flight&&handoff<.57&&flight.cooks[0]===n&&flight.to.x<x;
  const amount=Math.sin(Math.PI*handoff)*.088;
  const lean=(prep ? 0.039:.012)*Math.sin(beat)+(look?-1:1)*amount;
  const index=(n*7+Math.floor((n-1)/12)*2+mapSalt(f.seed))%12;
  const step=prep ? 0.053:.016;
  const bodyH=Math.min(h*(.932+(n*19%5)*.021),w*1.21);
  const bodyW=bodyH*[.73,.705,.84,.77,.84,.66,.84,.91,.76,.72,.79,.84][index];
  const cx=x-w*.109+w*lean;
  const foot=Math.max(p.bounds.y+bodyH-h*.034,y+h*.463-h*(hop*.118+step*Math.abs(Math.sin(beat))));
  if(seat.eliminated||seat.parked)c.globalAlpha=seat.eliminated ? 0.4:.58;
  // Clip boots and lower apron behind the bar, allowing people to work side by side.
  c.save();c.beginPath();c.rect(p.bounds.x-5,y-h*.72,w+10,h*.995);c.clip();
  if(!sprite(c,'cook',index,cx,foot,bodyW,bodyH,look)){
    oval(c,x,y-h*.115,h*.18,h*.218,trimFallback(seat));
  }
  c.restore();c.globalAlpha=1;
  if(ingredient&&prep){
    const v=(s*1.3+n*.124)%1;
    const py=pan.y-Math.sin(v*Math.PI)*h*.388;
    food(c,ingredient,pan.x-w*.12*v,py,Math.min(1.06,w*.005));
  }
}

const mapSalt=seed=>(seed??0)%12;
const trimFallback=seat=>seat.bank==='west'?mint:gold;

function stove(c,p,seat,f,t,flight){
  const pan=seat.pan,kind=pan?.ingredient,{x,y,w,h,n}=p;
  const size=Math.min(w*.51,h*.60);
  const px=x+w*.212,py=p.pan.y-h*.05;
  const s=t*.001;
  if(seat.eliminated||seat.parked){
    line(c,'#381827',6,px-size*.25,py-size*.24,px+size*.21,py+size*.18);
    line(c,hot,3,px-size*.25,py-size*.24,px+size*.21,py+size*.18);
    return;
  }
  const urgent=pan?.burnAt!=null&&!flight;
  const tool=tools[kind]||pick(['wok','board','steamer','pot'],n);
  if(!kind||flight)food(c,tool,px,py+h*.057,Math.min(1.68,size*.0144));
  else{
    if(urgent||pan.phase==='prep'){
      const fire=urgent?hot:gold;
      light(c,px,py,size*.983,urgent?'#ff3521b0':'#ffaf416d');
      for(let i=0;i<7;i++){
        const u=(s*1.43+i/7+n*.114)%1;
        const sx=px+size*(Math.sin(i*8)*.344+u*.12);
        rect(c,sx,py-size*(u-.21),3,5,0,fire);
      }
    }
    const front=Math.min(size*.97,115);
    oval(c,px,py+front*.21,front*.54,front*.163,'#161021ba');
    if(p.mode==='counter')food(c,tool,px,py+front*.214,front*.017);
    food(c,kind,px,py-front*.121,front*.016);
    if(pan.garnish)food(c,pan.garnish,px+front*.266,py+front*.116,front*.0089);
    if(!pan.held){
      for(let i=0;i<3;i++){
        const u=(i/3+n*.17+s*.84)%1;
        const dx=px+Math.sin(i*4.2+s*3+u*3)*front*.16;
        const dy=py-front*(.42+.32*u);
        c.save();c.globalAlpha=(1-u)*.55;
        oval(c,dx,dy,front*(.045+u*.042),front*(.06+u*.08),'#ffefc5');c.restore();
      }
    }
  }
  const event=f.events.findLast(e=>e.kind==='dish'&&e.cooks.includes(n)&&t-e.at<1800);
  if(event||seat.fan){
    const fade=event?clamp((t-event.at)/1700):1;
    const cy=event?y-h*.14-h*.316*fade:y-h*.285;
    const icon=event&&!event.fans?.includes(n)?event.dish:'coin';
    food(c,icon,x+.28*w,cy,Math.min(1.6,(event ? .92:.67)*size/55));
  }
}

export function drawHarbour(surface,map,f,t,still){
  const {back,c,ground}=surface;
  const key=[map.tall,f.boat,f.seed,map.stoves.length].join('/');
  if(surface.key!==key){
    back.width=map.width;back.height=map.height;
    ground.imageSmoothingEnabled=true;
    ground.imageSmoothingQuality='high';
    quay(ground,map,f.boat);
    surface.key=key;
  }
  c.drawImage(back,0,0);
  const time=still?f.t:t;
  waves(c,map,f,time);
  const seats=new Map(f.seats.map(p=>[p.n,p]));
  const flights=new Map();
  for(const path of map.paths)for(const id of path.cooks)flights.set(id,path);
  for(const run of map.runs){
    for(const p of run.members)chef(c,p,seats.get(p.n),f,time,flights.get(p.n));
    kitchen(c,run);
    for(const p of run.members)stove(c,p,seats.get(p.n),f,time,flights.get(p.n));
  }
  if(!map.stoves.length){
    const w=map.width,y=map.water.y*.82;
    const n=map.tall?4:6,step=Math.min(194,w*.176);
    for(let i=0;i<n;i++){
      const jitter=Math.sin(time*.003+i*3)*4;
      sprite(c,'cook',i+1,w*.5+(i-(n-1)*.5)*step,y+jitter,step*.87,step*1.15,i>=n*.5);
    }
    counter(c,1,w*.5-step*n*.53,y-step*.317,step*n*1.06,step*.572);
  }
}
