import {randomStream} from './millwater-layout.js';

// Atlas rectangles are tight to the eaves, not equal-size cells. Keep all
// materials on the same origin so OBS and the standalone preview work offline.
const homes=[
  [29,8,281,295],[328,12,298,289],[649,11,279,290],[942,4,298,301],
  [60,312,218,315],[319,330,314,286],[671,311,234,312],[946,315,296,307],
  [35,628,254,316],[331,628,282,320],[654,626,266,327],[949,626,291,334],
  [25,944,275,305],[310,1000,319,245],[631,1009,310,238],[946,985,307,260]
];
const industry=[
  [4,48,307,270],[317,42,297,267],[625,12,303,315],[939,19,315,299],
  [4,336,306,277],[313,342,305,273],[629,366,311,240],[940,333,314,282],
  [7,638,301,287],[316,623,307,303],[625,624,311,301],[969,620,253,310],
  [4,949,304,283],[310,945,318,293],[652,943,262,298],[925,945,329,298]
];
const terraces=[
  [5,6,498,249],[515,5,501,249],[1026,7,503,246],
  [2,257,505,250],[516,257,502,245],[1027,254,506,253],
  [3,511,502,236],[514,507,502,237],[1033,508,496,230],
  [4,767,495,247],[508,764,513,249],[1028,739,505,276]
];
let materials;
export function loadValley(){
  return materials??=Promise.all(['land','homes','industry','terraces'].map(file=>new Promise(resolve=>{
    const img=new Image();
    img.onload=()=>resolve(img);
    // A local installation with missing artwork must still show working addresses.
    img.onerror=()=>resolve(null);
    img.src=new URL('./millwater-'+file+'.webp',import.meta.url).href;
  })));
}

const mix=(a,b,t)=>a+(b-a)*t;
// Parameterise by screen x. Buildings, vehicles and sleepers all follow the same curve.
export function along(street,f){
  const u=Math.max(0,Math.min(.999999,f))*(street.points.length-1),i=Math.floor(u);
  const a=street.points[i],b=street.points[i+1];
  return {x:mix(a.x,b.x,u-i),y:mix(a.y,b.y,u-i),angle:Math.atan2(b.y-a.y,b.x-a.x)};
}

function roads(d,map,city,rand){
  const {c,box,line,local}=d;
  const paths=[],lamps=[];
  const route=(points,size,path=false)=>{
    const p=new Path2D();
    p.moveTo(points[0].x,points[0].y);
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      if(path)p.bezierCurveTo(a.x,mix(a.y,b.y,.54),b.x,mix(a.y,b.y,.46),b.x,b.y);
      else p.lineTo(b.x,b.y);
    }
    paths.push({p,size});
  };
  const {streets,width:W,height:H,bank}=map;
  const scale=Math.min(streets[0].unit/150,1.6);
  route(Array.from({length:42},(_,i)=>({x:bank(H*i/41)+13*scale,y:H*i/41})),15*scale);
  for(const lane of map.alleys)if(lane.length>1){
    const head=lane[0],tail=lane.at(-1);
    route([{x:head.x-104,y:0},...lane,{x:tail.x+102,y:H}],18*scale,true);
  }
  for(const street of streets){
    const {bridge,points,unit,rail}=street;
    const size=unit*(rail ? 0.185:.133);
    const road=bridge?points:points.filter(a=>a.x>bank(a.y)+scale*14);
    if(!bridge){
      const {y}=road[0];
      road.unshift({x:bank(y)+13*scale,y});
    }
    if(bridge){
      const bridgePath=points.filter(a=>a.x<bank(a.y)+scale*10);
      for(const [color,weight] of [['#162529a8',24],['#443f36',15],['#bcb59d',10],['#524939',7]]){
        line(color,size+weight*scale,...bridgePath.flatMap(a=>[a.x,a.y]));
      }
    }
    route(road,size);
    street.from=(road[0].x-points[0].x)/(points.at(-1).x-points[0].x);
  }
  // Draw all curbs before the asphalt so the junctions join smoothly.
  for(const [ink,r] of [['#43352355',1.52],['#aca086',1.36],['#625a4c',1.05],['#857b69',.93],['#948975',.64]]){
    c.strokeStyle=ink;
    for(const {p,size} of paths){c.lineWidth=size*r;c.stroke(p)}
  }
  for(const street of streets){
    const {rail,unit,from}=street;
    const joints=new Path2D();
    for(const v of [-.31,.31]){
      for(let i=0;i<=120;i++){
        const p=along(street,from+(1-from)*i/120);
        const y=p.y+v*unit*(rail ? 0.185:.133);
        if(i===0)joints.moveTo(p.x,y);
        else joints.lineTo(p.x,y);
      }
    }
    c.strokeStyle='#4a423437';c.lineWidth=scale*1.45;c.stroke(joints);
    const step=.82*unit/W;
    for(let f=from+step*.36;f<.98;f+=step){
      const {x,y}=along(street,f);
      lamps.push({x,y:y-unit*(rail ? 0.124:.092),s:unit/160});
    }
    for(let i=0;i<1370;i++){
      const {x,y}=along(street,mix(from,1,rand()));
      box(i%3?'#322c2324':'#fff5dd38',x,y+(rand()-.5)*unit*.114,1+rand()*4*scale,scale);
      if(i%9===0)box('#efe0b32f',x,y+(i%2?-1:1)*unit*.061,4*scale,scale);
    }
    if(!rail||!city.spans)continue;
    const progress=Math.min(1,city.spans/Math.max(1,city.required));
    street.trackEnd=mix(from,1,progress);
    const length=street.trackEnd-from;
    for(let f=from;f<street.trackEnd;f+=6*scale/W){
      const p=along(street,f);
      local(p.x,p.y,scale,()=>{c.rotate(p.angle);box('#44382ed6',-1,-8,2,16)});
    }
    const path=new Path2D();
    for(let j=0;j<=140;j++){
      const p=along(street,from+length*j/140);
      path.lineTo(p.x,p.y);
    }
    for(const sign of [-1,1]){
      c.save();c.translate(0,5*sign*scale);
      c.strokeStyle='#302927';c.lineWidth=3.4*scale;c.stroke(path);
      c.strokeStyle='#e3d9bb';c.lineWidth=1.1*scale;c.stroke(path);c.restore();
    }
  }
  return lamps;
}

function water(d,map,rand){
  const {c,line,box}=d,{height:H,width:W,river,riverWidth:rw}=map;
  const shore=new Path2D();
  for(let y=-10;y<H+18;y+=6)shore.lineTo(river(y),y);
  const blue=d.shade(0,H,'#838777','#556f66','#2a5557','#21444a','#386463');
  for(const [edge,size] of [['#3d4929',1.15],['#b5a87d',1.09],['#686852',1.04],[blue,1]]){
    c.strokeStyle=edge;c.lineWidth=rw*size;c.stroke(shore);
  }
  for(let i=0;i<2600;i++){
    const y=rand()*H,x=river(y)+(rand()-.5)*rw*.93;
    box(i%4?'#1e30332b':'#f8edc747',x,y,rand()*rw*.096,.55+rand()*.85);
    if(i%4===0)for(const k of [-1,1]){
      const bx=river(y)+rw*k*(.508+.036*rand());
      line(i%3?'#3f462db0':'#e4d8b467',1+rand()*2,bx,y,bx+2,y+3);
    }
  }
  for(let i=0;i<12;i++){
    const y=H*rand(),x=river(y)+rw*.5;
    for(let j=0;j<6;j++)box('#655342',x-rw*.18,y+j*2.3,rw*.2,2);
    for(const j of [0,12])line('#dac399',1.4,x-rw*.18,y+j,x+2,y+j);
  }
}

// Ground is independent of company state. Keep it cached while lit windows change.
export function paintGround(d,map,city,assets){
  const [land]=assets,{width:W,height:H,tall,seed}=map,{c,box}=d;
  const rand=randomStream(574+seed*127);
  box('#696741',0,0,W,H);
  c.save();
  if(seed%2){c.translate(W,0);c.scale(-1,1)}
  if(land){
    const w=tall?land.width*(.47+.04*(seed%2)):land.width;
    c.drawImage(land,(land.width-w)*(.15+.35*(seed%3)),0,w,land.height*.881,0,0,W,H);
  }
  c.restore();
  if(seed%3===2)box('#6c94bb21',0,0,W,H);
  water(d,map,rand);
  map.lamps=roads(d,map,city,rand);
  for(const lamp of map.lamps)d.lamp(lamp.x,lamp.y,lamp.s);
}

// Extract the warm glazing once. Night light follows each facade instead of
// floating squares over its roof. This layer is composited by the live clock.
function glazing(sheet){
  if(!sheet)return null;
  const canvas=document.createElement('canvas');
  canvas.width=sheet.width;canvas.height=sheet.height;
  const c=canvas.getContext('2d');
  c.drawImage(sheet,0,0);
  const pixels=c.getImageData(0,0,canvas.width,canvas.height),rgba=pixels.data;
  for(let i=0;i<rgba.length;i+=4){
    const r=rgba[i],g=rgba[i+1],b=rgba[i+2];
    rgba[i+3]*=Math.max(0,Math.min(1,(r-183)/50,(g-b-19)/32,(r-g-6)/24));
    rgba[i]=255;rgba[i+1]=196;rgba[i+2]=106;
  }
  c.putImageData(pixels,0,0);
  return canvas;
}

const crops=[homes,industry,terraces];
function stamp(c,sheet,art,fraction=1){
  if(!sheet||fraction<=0)return;
  const {id,x,y,w,h,flip}=art,[sx,sy,sw,sh]=crops[id>>4][id%16];
  c.save();c.translate(x,y);
  if(flip)c.scale(-1,1);
  c.drawImage(sheet,sx,sy+(1-fraction)*sh,sw,sh*fraction,-w/2,-h*fraction,w,h*fraction);
  c.restore();
}

const trades={mill:16,works:18,kiln:20,depot:22};
const civic={power:'works',bread:'mill',access:'depot'};

export function paintTown(d,light,map,city,plots,assets){
  const {width:W,height:H,seed,sites,bank,riverWidth}=map;
  const {c,line,box,oval}=d,scene=[];
  const green=randomStream(2339+seed*127);
  const sheets=assets.slice(1);
  const windows=assets.glass??=sheets.map(glazing);
  light.clearRect(0,0,W,H);
  const add=(id,x,y,w,h,flip=false,lit=0)=>{
    const a={id,x,y,w,h,flip,lit};
    scene.push(a);
    return a;
  };
  const tree=(x,y,w,rand=green,shrub=false)=>{
    const index=shrub?28:[24,24,25,27,26,29,30,31][Math.floor(rand()*8)];
    add(index,x,y,w*(index===27 ? 0.68:1),w*(shrub ? 0.64:.88+rand()*.41),rand()<.5);
  };
  const unit=map.streets[0].unit;
  // Windbreaks, back lanes and kitchen gardens occupy deeper lots at low density.
  // Keep this scenery detached from the building census and its credit system.
  if(map.wards.length<=3)for(const p of sites){
    const r=randomStream(431+p.ward*179+p.slot*7369+seed*3279);
    const u=p.unit;
    if(p.row>0&&r()<.82){
      const margin=along(map.streets[p.row-1],(p.x/W+.025)*76/80).y;
      const room=p.y-margin;
      const off=room*.34,rw=p.cw*(.45+.41*r());
      if(room>u*.49){
        const ix=p.x+(p.cw-rw)*(r()-.5),iy=margin+off+.098*u;
        if(p.ch>u*1.11||r()<.4)
          add(38+Math.floor(r()*3),ix,iy,rw,Math.min(off,.31*u),r()>.5);
        for(let j=0;j<6;j++){
          const x=ix+(j-2.5)*rw*.154;
          tree(x,iy+(r()-.5)*u*.07,u*(.10+.15*r()),r,j%4!==1);
        }
      }
    }
    if(p.row===0)for(let j=0;j<4;j++)tree(p.x+(r()-.5)*p.cw,p.y-u*(.36+r()*.24),u*(.15+.18*r()),r);
  }
  // Irregular groups on the banks leave open views of the bridge decks.
  for(let i=0;i<112;i++){
    const y=green()*H;
    if(map.streets.some(r=>r.bridge&&Math.abs(along(r,.085).y-y)<unit*.18))continue;
    const x=bank(y)+(i%3?-(riverWidth+green()*32):green()*10);
    tree(x,y,unit*(.055+green()**2*.275));
  }
  // The town continues beyond the players' addresses. Smaller terraces, sheds
  // and gardens share walls and yards with the businesses on the main streets.
  for(let i=0;i<100;i++){
    const x=green()*W,y=H*(.047+green()*.101);
    if(x<bank(y)+14)continue;
    const size=unit*(.12+green()*.23);
    if(i%4===1)add(Math.floor(green()*6),x,y,size,size*.79);
    else tree(x,y,size);
  }
  for(let i=0;i<68;i++){
    const y=green()*H;
    tree(W-green()*W*.03,y,unit*(.15+green()*.38));
    if(i%2===0)tree(green()*W,H+green()*65,unit*(.19+green()*.34));
  }
  // Fill the old high street along the ridge. Leave the crossing lanes clear.
  const high=map.streets[0],hSize=sites[0].ch;
  let church=false;
  for(let x=bank(.13*H)+unit*.32;x<W-unit*.18;){
    const size=unit*(.49+green()*.55);
    const y=along(high,(x/W+.025)*76/80).y-hSize*.731;
    const gap=map.alleys.some(lane=>lane.length&&Math.abs(lane[0].x-x)<size*.52);
    if(y>size*.33&&!gap){
      const spire=!church&&x>W*.32;
      if(spire)church=true;
      add(spire?43:32+Math.floor(green()*6),x,y,size,Math.min(size*(spire ? 0.61:.48),y*.62),green()>.5,1);
      if(green()<.72)tree(x+size*.35,y+5,size*.338);
    }
    x+=size*(.85+.22*green());
  }
  map.effects=[];
  for(const p of sites){
    const {x,y,unit:u,cw,ch,slot,ward,n}=p;
    const rand=randomStream(67+seed*2981+ward*50629+slot*1407);
    const owner=plots.get(n),district=city.wards[ward];
    const annex=district?.annexes?.[slot===4?0:slot===7?1:-1];
    const business=owner?owner.business:civic[annex],floors=owner?.floors||1;
    const lighting=owner?(owner.lit||0)/floors:1;
    const hall=slot===5;
    const base=y+(.206+.035*rand())*ch;
    // A worn footpath links each doorway to its actual street, with room
    // for overgrown boundaries and set-back yards.
    const edge=map.streets[p.row],t=(x/W+.025)*76/80;
    const entry=along(edge,t);
    const side=p.side*(rand()<.22?-1:1);
    const turn=x+side*u*.085;
    const stop=entry.y-u*(edge.rail ? 0.095:.069);
    line('#63483542',u*.075,x,base-u*.13,turn,stop);
    line('#ae9e7a9b',u*.059,x,base-u*.13,turn,stop);
    for(let j=0;j<18;j++){
      const px=x+(rand()-.5)*cw*.76,py=base+(rand()-.69)*u*.21;
      oval(j%2?'#47382545':'#b0a78862',px,py,u*(.02+.096*rand()),u*.033);
    }
    const gap=cw*(rand()*.125+.335);
    // Short front garden walls and shaded pedestrian paths break up the verges.
    if(u>124){
      const px=x-side*cw*.32;
      const py=base+u*.027,l=cw*.19;
      line('#30311d81',u*.026,px,py,px+side*l,py+side*l*.1);
      line('#ad9970',u*.011,px,py-u*.012,px+side*l,py+side*l*.1-u*.012);
      tree(px,py,u*.158,green,true);
    }
    const blocks=randomStream(8937+seed*2737+slot*10609+ward*6581);
    const infill=blocks(),flip=blocks()<.5;
    if(!owner&&!business&&!hall){
      const market=slot===4||slot===7;
      const art=market?41:infill<.42?38+Math.floor(blocks()*3):32+Math.floor(blocks()*6);
      add(art,x,base,Math.min(cw*.97,u*1.14),u*(.429+blocks()*.112),flip,1);
      if(cw>1.12*u)tree(x+cw*.398,base-u*.17,u*.33,blocks);
      if(map.wards.length<3){
        const bx=x-side*cw*.05;
        add(32+Math.floor(blocks()*3),bx,base-u*.293,cw*.744,u*.339,flip,1);
      }
      tree(x-gap,base-u*.23,u*.32,blocks);
      continue;
    }
    if(!hall){
      // Enclose back yards with occasional terraces, orchards and drying greens.
      const back=infill<.43?32+Math.floor(blocks()*3):38+Math.floor(blocks()*3);
      const w=cw*(.58+blocks()*.315);
      const rear=y-u*(.089+blocks()*.084);
      add(back,x+side*(cw-w)*.36,rear,w,u*(.198+blocks()*.147),flip,1);
    }
    tree(x-gap,y-u*(.055+rand()*.19),u*(.22+.37*rand()),rand);
    tree(x+gap,y-u*(.08+rand()*.12),u*(.19+.34*rand()),rand);
    if(rand()<.67)tree(x+gap*.94,base,u*(.116+rand()*.15),rand,true);
    const level=rand(),turnHouse=side===-1;
    const roll=Math.floor(rand()*4);
    const home=roll+(floors===1?0:floors===2?4:8);
    const ww=Math.min(cw*1.055,ch*1.17);
    // Every additional storey raises the dwelling above the attached workshop.
    // An owner keeps their texture and orientation throughout a build.
    if(hall){
      const clock=district?.clock;
      if(ward&&!clock)add(ward%2?13:41,x,base,ww*.964,u*.463,turnHouse,1);
      else add(12,x,base,ww*.71,u*.65,turnHouse,clock&&!district.clockLit?0:1);
      if(clock)map.effects.push({kind:'clock',x,y:base-u*.412,s:u/150});
    }else if(business){
      const w=ww*(.62+.092*level),h=u*(.48+rand()*.085);
      const hy=base-u*(.038+.068*rand()),hx=x+side*ww*.158;
      add(home,x-side*ww*.223,hy,ww*(.47+rand()*.112),
        u*(.416+.088*floors+level*.068),turnHouse,lighting);
      const variant=business==='mill'?0:+(rand()>.49);
      const front=add(trades[business]+variant,hx,base,w,h,business==='mill'?side<0:turnHouse,lighting);
      map.effects.push({kind:business,art:front,owner});
      if(owner?.upgraded)add(business==='depot'?14:15,x-side*cw*.368,base+.022*u,ww*.25,u*.182,turnHouse,lighting);
    }else add(home,x,base,ww*.55,u*.49,turnHouse,lighting);
  }
  scene.sort((a,b)=>a.y-b.y);
  // Tapered cast shadows, then tight contact at the foundations.
  for(const {x,y,w,h,id} of scene){
    const canopy=id>=24&&id<32;
    c.save();c.translate(x,y-h*.076);c.rotate(.19);
    oval('#15201d3a',h*.157,0,w*.54+h*.12,h*.162);
    if(!canopy)oval('#241e1a69',0,0,w*.498,h*.105);
    c.restore();
  }
  for(const a of scene){
    const k=a.id>>4;
    stamp(c,sheets[k],a);
    if(a.lit>0)stamp(light,windows[k],a,a.lit);
    if(!sheets[k]&&a.id<24)box('#865f44',a.x-a.w*.4,a.y-a.h*.64,a.w*.8,a.h*.64);
  }
  box(d.shade(0,H*.26,'#ded1b06e','#fce0b218','#ffda7900'),0,0,W,H*.26);
  const vign=c.createRadialGradient(W*.5,H*.5,280,W*.5,H*.5,1150);
  vign.addColorStop(0,'#151d2300');vign.addColorStop(.7,'#151d2310');vign.addColorStop(1,'#07152075');
  box(vign,0,0,W,H);
}
