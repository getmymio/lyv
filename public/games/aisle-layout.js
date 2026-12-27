// Native stream pixels. A department is a diamond in the same connected
// floor in both orientations. Only the outer ring folds in portrait.
const core={B:[-1,-1],1:[1,-1],gate:[0,0],t2:[-1,1],4:[1,1]};
const wide={A:[-2,-2],cold:[0,-2],C:[2,-2],3:[-2,0],5:[2,0],security:[-2,2],t1:[0,2],E:[2,2]};
const tall={cold:[0,-4],A:[-1,-3],C:[1,-3],3:[0,-2],5:[0,2],security:[-1,3],E:[1,3],t1:[0,4]};
const routes={short:['B','gate','4'],long:['B','3','1','5','4'],till:['t2','gate','1']};
const layouts=new Map();
const conflict=(a,b)=>a.x<b.x+b.w+2&&b.x<a.x+a.w+2&&a.y<b.y+b.h+2&&b.y<a.y+a.h+2;
const bounds=(x,y,w=40)=>({x:x-w/2,y:y-4,w,h:28});

function floor(width,height){
  const portrait=width<height,rx=portrait?251:300,ry=portrait?172:151;
  const zones={},homes=[];
  for(const [id,[i,j]] of Object.entries({...core,...(portrait?tall:wide)})){
    const x=width/2+i*rx,y=height/2+j*ry+(portrait?4:10),w=id==='gate'?166:137;
    const sign={x:x-w/2,y:y-108,w,h:30};
    zones[id]={id,x,y,i,j,sign,hull:[[x-rx,y],[x,y-ry],[x+rx,y],[x,y+ry]]};
  }
  // Eight numbered aprons per department, three by the crossing.
  const offsets=[[-.445,.24],[.445,.24],[-.18,.57],[.18,.57],[-.68,-.08],[.68,-.08],[-.39,-.31],[.39,-.31]];
  for(const [id,{x,y}] of Object.entries(zones)){
    const spots=id==='gate'?[[-.72,.04],[.72,.04],[0,.58]]:offsets;
    for(const [u,v] of spots){
      const side=(id==='A'||id==='C')&&v===-.31?Math.sign(u)*.53:u;
      homes.push({id,x:Math.round(x+rx*side),y:Math.round(y+ry*v)});
    }
  }
  const order={};
  for(const [id,z] of Object.entries(zones)){
    const distance=p=>(p.id===id?0:1e6)+(p.x-z.x)**2+(p.y-z.y)**2;
    order[id]=homes.slice().sort((a,b)=>distance(a)-distance(b));
  }
  return {width,height,portrait,rx,ry,zones,routes,homes,order};
}
function assign(crew,order,origin){
  const taken=new Set();
  return crew.map(p=>{
    const id=(origin?p.from:null)||p.zone;
    const home=(order[id]||order.gate).find(p=>!taken.has(p));
    taken.add(home);
    return home;
  });
}
const clamp=x=>Math.max(0,Math.min(1,x));

// The gate flash, delivery cage, porter and lane all use the same crossing.
function shipment(l,b,t){
  const {gate:g}=b,{zones,rx,ry}=l,{x,y}=zones.gate;
  const dock=zones[g.dock]||zones.B,shelf=zones[g.dept]||zones['4'];
  const entry=[dock.x+Math.sign(x-dock.x)*rx*.4,dock.y+ry*.4];
  const exit=[shelf.x-Math.sign(shelf.x-x)*rx*.44,shelf.y+Math.sign(y-shelf.y)*ry*.44];
  const left=entry[0]<x?-1:1;
  const path=g.route==='long'?[entry,[x+left*rx*.99,y+ry*.02],
    [x+left*rx*.34,y+ry*.76],[x-left*rx*.38,y+ry*.76],exit]:[entry,[x,y+4],exit];
  const u=g.dueMs>g.startMs?clamp((t-g.startMs)/(g.dueMs-g.startMs)):clamp(g.progress||0);
  const v=u*(path.length-1),i=Math.min(path.length-2,Math.floor(v)),f=v-i;
  const [ax,ay]=path[i],[bx,by]=path[i+1];
  return {path,x:ax+f*(bx-ax),y:ay+f*(by-ay),direction:Math.sign(bx-ax)||1};
}

// Expand each badge into the space remaining after every number and sign
// is accounted for. Crowded pairs can share the row by growing outwards.
function fitNames(workers,used,bodies,width){
  const obstacles=used.concat(bodies);
  for(const p of workers){
    const {label,x,worker}=p;
    if(p.name||p.leader||!worker.label)continue;
    let left=6,right=width-6;
    for(const box of obstacles){
      if(box.y+box.h+3<=label.y||box.y>=label.y+label.h+3)continue;
      if(box.x+box.w<=label.x)left=Math.max(left,box.x+box.w+4);
      if(box.x>=label.x+label.w)right=Math.min(right,box.x-4);
    }
    const chars=Array.from(worker.label);
    const space=Math.min(10,Math.floor((right-left-48)/11));
    if(space<Math.min(4,chars.length))continue;
    p.name=chars.length>space?chars.slice(0,space-1).join('')+'…':worker.label;
    label.w=48+Math.min(space,chars.length)*11;
    label.x=Math.max(left,Math.min(x-label.w/2,right-label.w));
  }
}

export function aisleLayout(width,height,board,elapsedMs=board.elapsedMs||0,previous){
  const key=width+'x'+height;
  if(!layouts.has(key))layouts.set(key,floor(width,height));
  const base=layouts.get(key);
  const crew=[...(board.workers||[])].sort((a,b)=>a.n-b.n);
  const targets=assign(crew,base.order,false),origins=assign(crew,base.order,true);
  const cargo=shipment(base,board,elapsedMs);
  const used=Object.values(base.zones).map(z=>z.sign);
  // Reserve the real cage footprint before allocating aprons. Other workers
  // can stand either side of the porter even when the gate holds them up.
  const bodies=used.slice();
  if(board.gate.lotId&&board.gate.route!=='idle'){
    bodies.push({x:cargo.x-30,y:cargo.y-63,w:60,h:77});
  }
  const occupied=new Set();
  const workers=crew.map((p,i)=>{
    const start=p.startMs??0,duration=Math.min(2000,Math.max(0,p.dueMs-start));
    const u=p.from&&p.from!==p.zone&&duration?clamp((elapsedMs-start)/duration):1;
    const t=u*u*(3-2*u),from=origins[i],to=targets[i];
    let x=Math.round(from.x+(to.x-from.x)*t),y=Math.round(from.y+(to.y-from.y)*t);
    const porter=p.zone==='gate'&&p.carrying&&p.lotId===board.gate.lotId;
    if(porter){
      x=cargo.x-cargo.direction*56;
      y=cargo.y+15;
    }
    // A job change may also move a neighbour's free standing place.
    // Ease that reassignment between consecutive timestamps, never across seeks.
    const prior=previous?.get(p.n);
    const delta=elapsedMs-prior?.time;
    if(prior&&delta>=0&&delta<240){
      const gain=1-Math.exp(-delta/74);
      x=prior.x+(x-prior.x)*gain;
      y=prior.y+(y-prior.y)*gain;
    }
    const smoothed={x,y,time:elapsedMs};
    const personHeight=crew.length>55?48:60;
    const place=(x,y)=>({x:x-19,y:y-personHeight,w:38,h:personHeight+22});
    const room=(x,y)=>x>52&&x<base.width-52&&y>148&&y<height-110&&!bodies.some(a=>conflict(a,place(x,y)));
    if(!room(x,y)){
      search:for(const radius of [24,48,72,96,120,144,168]){
        for(const [dx,dy] of [[1,0],[-1,0],[0,1],[0,-1],[1,1],[-1,1],[1,-1],[-1,-1]]){
          if(room(x+dx*radius,y+dy*radius)){
            x+=dx*radius;y+=dy*radius;
            break search;
          }
        }
      }
    }
    bodies.push(place(x,y));
    // Reserve a collision-free number at every frame, even during a handoff.
    // A detached leader is only necessary if two paths actually converge.
    const name=p.label&&(crew.length<=6||p.focused)?p.label:'';
    const width=name?Math.min(224,49+Array.from(name).length*12):40;
    let label=bounds(x,y,width);
    let leader=false;
    if(label.x<5||label.x+width>base.width-5||used.some(box=>conflict(label,box))){
      let best=Infinity;
      const last=prior?.leader;
      for(const home of base.homes){
        if(occupied.has(home))continue;
        const cost=(home.x-x)**2+(home.y-y)**2-(last===home?1600:0);
        if(cost>=best)continue;
        const candidate=bounds(home.x,home.y,width);
        if(candidate.x<4||candidate.x+width>base.width-4||used.some(box=>conflict(candidate,box)))continue;
        best=cost;label=candidate;leader=home;
      }
      // A highlighted name may be wider than the last free space at capacity.
      if(!leader){
        outer:for(let d=1;d<40;d++)for(let dx=-d;dx<=d;dx++)for(let dy=-d;dy<=d;dy++){
          if(Math.max(Math.abs(dx),Math.abs(dy))!==d)continue;
          const b=bounds(x+dx*48,y+dy*36);
          if(b.x<5||b.x+b.w>base.width-5||b.y<(base.portrait?210:108)||b.y+b.h>height-(base.portrait?182:102))continue;
          if(!used.some(box=>conflict(b,box))){label=b;leader=true;break outer}
        }
      }
    }
    if(leader)occupied.add(leader);
    if(previous)previous.set(p.n,{...smoothed,leader});
    used.push(label);
    const moving=porter?['short','long'].includes(board.gate.route):u<1;
    return {n:p.n,x,y,label,leader:!!leader,moving,porter,direction:porter?cargo.direction:Math.sign(to.x-from.x),name,worker:p};
  });
  if(crew.length>6&&crew.length<=25)fitNames(workers,used,bodies,width);
  return {...base,workers,cargo};
}

export function planAisle(a,scene){
  const {portrait,w}=scene.viewport;
  const width=portrait?1080:1920,k=w/width;
  a.ground('city','#eddeb7','#123e39');
  for(const p of aisleLayout(width,portrait?1920:1080,scene.aisle).workers){
    a.actor(p.n,p.x*k,p.y*k,.62*k,'#169263');
  }
}
