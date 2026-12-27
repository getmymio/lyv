// Road centrelines follow each painted board. The alleys inside the field
// move with the plots when the number of players changes.
const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));

export function farmRoads(plan){
  const {tall,cells,sites:{field:[cx,cy,,,width,height]}}=plan.encounter;
  const points=[],edges=[],keys=new Map();
  function vertex(x,y){
    const key=x+','+y;
    if(!keys.has(key)){
      keys.set(key,points.length);
      points.push({x,y,adjacent:[]});
    }
    return keys.get(key);
  }
  function line(...coords){
    let prior;
    for(const [x,y] of coords){
      const i=vertex(x,y);
      if(prior!=null&&i!==prior){
        const a=points[prior],b=points[i],d=distance(a,b);
        a.adjacent.push({i,d});b.adjacent.push({i:prior,d});
        edges.push({a,b,first:prior,last:i,length:d});
      }
      prior=i;
    }
  }
  const [left,top,right,bottom]=tall?[35,561,858,1014]:[314,173,878,491];
  const xs=[],ys=[];
  const cols=Math.round(width*.87/cells[0].width),rows=Math.round(height*.77/cells[0].height);
  for(let j=1;j<cols;j++)xs.push(cx+width*(j/cols-.5));
  for(let i=1;i<rows;i++)ys.push(cy+height*(i/rows-.5)+2);
  for(const y of ys)line(...[left,...xs,right].map(x=>[x,y]));
  for(const x of xs)line(...[top,...ys,bottom].map(y=>[x,y]));
  // Connect gates to the perimeter. An entrance is not necessarily an
  // alley on the far side, especially when the field has an odd column count.
  const sorted=values=>values.sort((a,b)=>a-b);
  for(const x of [left,right]){
    line(...sorted([top,...ys,bottom,...(tall?[]:[336])]).map(y=>[x,y]));
  }
  line(...sorted([left,...xs,right,...(tall?[435]:[])]).map(x=>[x,top]));
  line(...sorted([left,...xs,right,...(tall?[435]:[417,606])]).map(x=>[x,bottom]));
  if(tall){
    line([60,286],[250,286],[441,286],[613,286],[800,286]);
    line([147,336],[250,336],[441,336],[613,336],[704,336]);
    for(const x of [250,441,613])line([x,286],[x,336]);
    line([441,336],[428,376],[435,561]);
    line([35,1014],[43,1188],[79,1226],[248,1226],[435,1226],[634,1226],[800,1226],[840,1188],[858,1014]);
    line([435,1014],[435,1226],[418,1304],[430,1428]);
    line([248,1226],[251,1420]);
    line([634,1226],[628,1370],[650,1441],[697,1426]);
  }else{
    line([175,173],[314,173]);
    line([878,173],[1068,173]);
    line([163,336],[314,336]);
    line([878,336],[944,336]);
    line([185,481],[314,491]);
    line([878,491],[968,481]);
    line([417,491],[417,548],[409,607],[347,632],[224,620]);
    line([606,491],[610,512],[637,582],[698,583]);
    line([878,491],[920,550],[939,593],[975,590]);
  }
  return {points,edges,tall,speed:tall?175:125};
}

function nearest(roads,p){
  let best=Infinity,hit;
  for(const edge of roads.edges){
    const {a,b,length}=edge,dx=b.x-a.x,dy=b.y-a.y;
    const t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(length*length),0,1);
    const x=a.x+dx*t,y=a.y+dy*t,d=(x-p.x)**2+(y-p.y)**2;
    if(d<best){
      best=d;
      hit={x,y,edge,ends:[{i:edge.first,d:t*length},{i:edge.last,d:(1-t)*length}]};
    }
  }
  return hit;
}

// Connect two points on road segments, including a mid-walk diversion.
// Search only on a new destination, never per frame.
function waypoints(roads,from,to){
  if(distance(from,to)<(roads.tall?60:42))return [from,to];
  const start=nearest(roads,from),end=nearest(roads,to);
  if(start.edge===end.edge)return [from,start,end,to];
  const nodes=roads.points,weights=new Float64Array(nodes.length).fill(Infinity);
  const seen=new Uint8Array(nodes.length),prev=new Int16Array(nodes.length).fill(-1);
  for(const {i,d} of start.ends)weights[i]=d;
  while(true){
    let best=-1;
    for(let i=0;i<nodes.length;i++){
      if(!seen[i]&&(best<0||weights[i]<weights[best]))best=i;
    }
    if(best<0||!Number.isFinite(weights[best]))break;
    seen[best]=1;
    if(end.ends.every(p=>seen[p.i]))break;
    for(const {i,d} of nodes[best].adjacent){
      if(weights[best]+d<weights[i]){
        weights[i]=weights[best]+d;
        prev[i]=best;
      }
    }
  }
  const [a,b]=end.ends,path=[];
  for(let i=weights[a.i]+a.d<weights[b.i]+b.d?a.i:b.i;i>=0;i=prev[i])path.push(nodes[i]);
  return [from,start,...path.reverse(),end,to];
}

const lerp=(a,b,t)=>a+(b-a)*t;
function between(a,b,t){
  return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t)};
}

// Round bends without cutting through a fence or a crop bed.
export function farmRoute(roads,from,to){
  const route=waypoints(roads,from,to);
  const corners=route.filter((p,i)=>!i||distance(p,route[i-1])>.01);
  const points=[];
  let length=0;
  function add(p){
    if(points.length)length+=distance(p,points.at(-1));
    points.push({x:p.x,y:p.y,at:length});
  }
  add(from);
  for(let i=1;i<corners.length-1;i++){
    const a=corners[i-1],b=corners[i],c=corners[i+1];
    const before=distance(a,b),after=distance(b,c);
    if(Math.abs(distance(a,c)-before-after)<.01)continue;
    const r=Math.min(roads.tall?20:14,before*.45,after*.45);
    const p=between(b,a,r/before),q=between(b,c,r/after);
    for(let j=0;j<=4;j++){
      const u=j/4;
      add(between(between(p,b,u),between(b,q,u),u));
    }
  }
  add(to);
  const pace=roads.speed*(1+.055*Math.sin((to.n||1)*1.63));
  const ramp=Math.min(.16,length/pace);
  return {points,distance:length,ramp,pace,duration:length/pace+ramp};
}

function move(w,dt){
  const route=w.route;
  let heading=w.rest;
  if(route){
    const {points,ramp,pace,duration}=route;
    w.elapsed=Math.min(duration,w.elapsed+dt);
    const t=w.elapsed,left=duration-t;
    const at=t<ramp?pace*t*t/(2*ramp):left<ramp?route.distance-pace*left*left/(2*ramp):pace*(t-ramp/2);
    while(w.index<points.length-1&&points[w.index].at<at)w.index++;
    const start=points[w.index-1],end=points[w.index];
    const f=clamp((at-start.at)/Math.max(.00001,end.at-start.at),0,1);
    w.x=lerp(start.x,end.x,f);
    w.y=lerp(start.y,end.y,f);
    w.z=lerp(w.fromZ,w.goal.z,clamp(at/route.distance,0,1));
    w.weight=Math.min(1,t/ramp,left/ramp);
    w.stride+=(at-w.at)*2*Math.PI/(46*w.goal.k);
    w.at=at;
    heading=Math.atan2(end.x-start.x,(end.y-start.y)/.766);
    if(!left){
      w.route=null;
      w.x=w.goal.x;w.y=w.goal.y;w.z=w.goal.z;
    }
  }
  const turn=heading-w.yaw;
  w.yaw+=clamp(Math.atan2(Math.sin(turn),Math.cos(turn)),-dt*10,dt*10);
  w.step=Math.sin(w.stride)*w.weight*w.goal.k;
  w.bob=Math.abs(w.step)*1.65;
}

function start(n,home){
  const rest=-Math.sin(n*1.77)*.49;
  return {x:home.x,y:home.y,z:home.z,goal:home,rest,yaw:rest,weight:0,step:0,bob:0,stride:n*1.4};
}

// Keep the stationary labels fixed. A traveller slides into the nearest
// free space above the road or uses a short leader when passing a crowd.
function placeTag(w,used,width,height){
  const {plate,goal}=w;
  const {b,d}=plate;
  const x=w.x,y=w.y-goal.k*31-d/2-6;
  const edge=b/2+4,cap=(width===900?60:38)+d/2;
  let best=Infinity;
  function tryAt(u,v){
    u=clamp(u,edge,width-edge);
    v=clamp(v,cap,height-cap);
    const cost=Math.hypot(x-u,y-v)+.42*Math.hypot(x-u+(w.offsetX||0),y-v+(w.offsetY||0));
    if(cost>=best)return;
    for(const other of used){
      if(2*Math.abs(other.x-u)<b+other.b+4&&2*Math.abs(other.y-v)<d+other.d+4)return;
    }
    plate.x=u;plate.y=v;best=cost;
  }
  tryAt(x,y);
  for(let row=1;row<=5&&best>(row-1)*(d+4);row++){
    const step=(d+4)*row;
    for(const sign of [-1,1]){
      tryAt(x+step*sign,y);
      tryAt(x+step*sign,y-step);
      tryAt(x,y-step);
      tryAt(x+step*sign,y+step);
      tryAt(x,w.y+step);
    }
  }
  // When a whole crowd heads to one shop, even the side lanes can fill.
  // Expand around the traveller until a gap opens between the other tags.
  const step=d+4;
  for(let ring=1;!Number.isFinite(best)&&ring*step<Math.max(width,height);ring++){
    for(let i=-ring;i<ring;i++){
      for(const sign of [-1,1]){
        tryAt(x+sign*ring*step,y+sign*i*step);
        tryAt(x-sign*i*step,y+sign*ring*step);
      }
    }
  }
  if(!Number.isFinite(best)){
    plate.x=clamp(x,edge,width-edge);plate.y=clamp(y,cap,height-cap);
  }
  w.offsetX=plate.x-x;w.offsetY=plate.y-y;
  used.push(plate);
}

function paintTag(w){
  const {dom,plate,goal}=w;
  if(!dom||!plate||!w.route&&dom.settled)return;
  const dx=w.x-goal.x,dy=w.y-goal.y;
  dom.group.setAttribute('transform',`translate(${dx.toFixed(2)} ${dy.toFixed(2)})`);
  const x=plate.x-dx,y=plate.y-dy;
  dom.name.setAttribute('transform',`translate(${x.toFixed(1)} ${y.toFixed(1)})`);
  dom.rest.setAttribute('visibility',w.route?'hidden':'visible');
  // Leaders are painted under the HUD, outside the translated player group.
  const top=w.y-goal.k*24;
  const leader=w.route&&Math.hypot(plate.x-w.x,plate.y-top)>plate.d*1.6;
  dom.link.setAttribute('d',leader?`M${w.x} ${top}L${plate.x} ${plate.y}`:'');
  dom.settled=!w.route;
}

export function createFarmWalks(){
  let roster=new Map(),width=0,height=0,round,now,barriers,onRest;
  return {
    update(plan,instant=false,current,settled){
      onRest=settled;
      const reset=instant||width!==plan.w||round!==current||now>plan.encounter.now;
      round=current;
      now=plan.encounter.now;
      barriers=plan.encounter.barriers;
      const next=new Map();
      let roads;
      for(const p of plan.units){
        const goal={x:p.x,y:p.y,z:p.z,k:p.k,n:p.n};
        let w=!reset&&roster.get(p.n);
        if(!w)w=start(p.n,reset?goal:p.motion.home||goal);
        if(w.goal.x!==p.x||w.goal.y!==p.y){
          const route=farmRoute(roads??=farmRoads(plan),w,goal);
          if(route.distance>0)Object.assign(w,{route,fromZ:w.z,index:1,elapsed:0,at:0});
          else w=start(p.n,goal);
        }
        w.goal=goal;
        next.set(p.n,w);
        p.walk=w;
      }
      width=plan.w;
      height=plan.h;
      roster=next;
    },
    mount(labels){
      for(const w of roster.values()){
        const group=labels.querySelector(`[data-player="${w.goal.n}"]`);
        const line=labels.querySelector(`[data-farm-line="${w.goal.n}"]`);
        w.dom=group&&{group,name:group.querySelector('[data-nameplate]'),
          link:line.querySelector('[data-walk-link]'),rest:line.querySelector('[data-at-rest]')};
      }
      this.advance(0);
    },
    advance(dt){
      let moving=false;
      for(const walk of roster.values()){
        move(walk,dt);
        if(walk.route)moving=true;
      }
      const used=moving?[...barriers]:[];
      for(const w of roster.values()){
        if(w.plate&&!w.route){
          w.plate.x=w.plate.baseX;w.plate.y=w.plate.baseY;
          if(moving)used.push(w.plate);
        }
        if(moving)used.push({x:w.x,y:w.y-14*w.goal.k,b:23*w.goal.k,d:29*w.goal.k});
      }
      for(const w of roster.values()){
        if(w.plate&&w.route)placeTag(w,used,width,height);
        paintTag(w);
      }
      if(!moving&&onRest){
        const done=onRest;
        onRest=null;
        done();
      }
      return moving;
    }
  };
}
