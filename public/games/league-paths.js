// Shared by the simulation and the two camera layouts. Each painting has its
// own bends and jungle entrances. Coordinates are native board pixels.
// A named point is a junction; corridors meet only at shared names.
const wide={
  lanes:[
    [[113,558,'ruby'],[109,464],[111,342,'topWest'],[115,166],[126,123],[147,89],[181,72],[211,69],[563,68,'topEast'],[964,68],[1088,100,'azure']],
    [[113,558,'ruby'],[275,467],[327,441,'midWest'],[427,392,'midDen'],[516,350],[553,317],[583,302,'midTop'],[629,298],[854,200,'midEast'],[1088,100,'azure']],
    [[113,558,'ruby'],[248,603],[340,604,'botWest'],[966,604],[1017,587],[1061,565],[1086,538],[1099,510],[1098,355,'botEast'],[1095,218],[1088,100,'azure']]
  ],
  trails:[
    ['topWest',[147,375],[160,400],[198,423],[244,413],[283,427],'midWest'],
    ['topEast',[565,107],[578,140],[553,182,'topFork'],[547,211],[555,229],[574,250],[563,276],'midTop'],
    ['topFork',[517,176,'camp0']],
    ['midDen',[422,356,'camp1']],
    ['midWest',[304,484],[286,520],[308,555],[341,577],'botWest'],
    ['midEast',[886,234],[909,274],[920,309],[942,330,'botFork'],[980,343],[1005,342],[1039,322],[1066,336],'botEast'],
    ['botFork',[907,358,'camp2']]
  ]
};
const tall={
  lanes:[
    [[119,1426,'ruby'],[56,1213],[53,878,'topWest'],[51,308],[59,254],[86,210],[123,181],[156,175],[435,176,'topEast'],[642,176],[771,154,'azure']],
    [[119,1426,'ruby'],[173,1231],[211,1133,'midBot'],[310,893,'midWest'],[410,773],[448,716],[486,669],[569,512,'midEast'],[590,476,'midTop'],[731,243],[771,154,'azure']],
    [[119,1426,'ruby'],[235,1403],[589,1397,'botWest'],[711,1397],[786,1373],[817,1334],[836,1243],[831,556,'botEast'],[831,402],[810,290],[771,154,'azure']]
  ],
  trails:[
    ['topWest',[95,846],[135,835],[172,850],[187,874,'midFork'],[215,877],[251,902],[268,922],'midWest'],
    ['midFork',[187,912,'camp1']],
    ['topEast',[423,227],[367,276],[343,308],[338,339],[366,377],[403,407],[442,422,'topFork'],[500,445],[536,468],'midTop'],
    ['topFork',[457,453,'camp0']],
    ['midBot',[261,1116],[306,1110],[351,1091],[389,1126],[420,1151,'botFork'],[466,1160],[509,1185],[521,1216],[489,1277],[503,1309],[564,1339],'botWest'],
    ['botFork',[391,1194,'camp2']],
    ['midEast',[612,558],[627,588],[661,606],[690,586],[721,554],[770,535],'botEast']
  ]
};

function line(points) {
  const pts=[];
  let len=0;
  for(const {x,y,id} of points){
    const last=pts.at(-1);
    if(last){
      const distance=Math.hypot(x-last.x,y-last.y);
      if(distance<1e-7)continue;
      len+=distance;
    }
    pts.push({x,y,id,d:len});
  }
  return {pts,len};
}
function sample({pts,len},progress){
  const d=Math.max(0,Math.min(1,progress))*len;
  let i=1;
  while(i<pts.length-1&&pts[i].d<d)i++;
  const a=pts[i-1],b=pts[i]||a;
  const n=b.d-a.d||1,dx=(b.x-a.x)/n,dy=(b.y-a.y)/n;
  return {x:a.x+dx*(d-a.d),y:a.y+dy*(d-a.d),dx,dy};
}
function slice(route,start,end){
  const a=Math.min(start,end)*route.len,b=Math.max(start,end)*route.len;
  const middle=route.pts.filter(pt=>pt.d>a&&pt.d<b);
  return [sample(route,start),...(start<end?middle:middle.reverse()),sample(route,end)];
}

function chart({lanes,trails}){
  const graph=new Map(),nodes=new Map();
  function point(p){
    if(typeof p==='string')return nodes.get(p);
    const [x,y,id]=p;
    const q={x,y,id};
    if(id&&!nodes.has(id)){
      nodes.set(id,q);
      graph.set(id,new Map([[id,line([q])]]));
    }
    return q;
  }
  function add(pts){
    let previous=0;
    for(let i=1;i<pts.length;i++)if(pts[i].id){
      const a=pts[previous].id,b=pts[i].id;
      const segment=pts.slice(previous,i+1);
      graph.get(a).set(b,line(segment));
      graph.get(b).set(a,line(segment.reverse()));
      previous=i;
    }
    return line(pts);
  }
  const routes=lanes.map(l=>add(l.map(point)));
  for(const trail of trails)add(trail.map(point));
  const camps=lanes.map((_,i)=>nodes.get('camp'+i));
  // A tiny fixed graph. Resolve all junction-to-junction paths once, then
  // attach just the two live lane coordinates when a new order arrives.
  for(const [via,edges] of graph)for(const neighbors of graph.values()){
    const prefix=neighbors.get(via);
    if(!prefix)continue;
    for(const [to,suffix] of edges){
      if((neighbors.get(to)?.len??Infinity)<=prefix.len+suffix.len)continue;
      neighbors.set(to,line([...prefix.pts,...suffix.pts]));
    }
  }
  const at=(lane,p)=>sample(routes[lane],p);
  const gates=routes.map(({pts})=>pts.filter(pt=>pt.id));
  const cache=new Map();
  function route({lane,p,to,landingP},hunt){
    const key=[lane,p,to,landingP,hunt].join(':');
    if(cache.has(key))return cache.get(key);
    function toCamp(lane,p){
      const road=routes[lane];
      let best;
      for(const a of gates[lane]){
        const walk=graph.get(a.id).get(camps[to].id);
        const length=Math.abs(a.d-p*road.len)+walk.len;
        if(!best||length<best.length)best={length,a,walk};
      }
      return line([...slice(road,p,best.a.d/road.len),...best.walk.pts]);
    }
    function gank(){
      const from=routes[lane],dest=routes[to];
      if(lane===to)return line(slice(from,p,landingP));
      let best;
      for(const a of gates[lane])for(const b of gates[to]){
        const walk=graph.get(a.id).get(b.id);
        const length=Math.abs(a.d-p*from.len)+walk.len+Math.abs(b.d-landingP*dest.len);
        if(!best||length<best.length)best={length,a,b,walk};
      }
      return line([...slice(from,p,best.a.d/from.len),...best.walk.pts,...slice(dest,best.b.d/dest.len,landingP)]);
    }
    const result=hunt?{approach:toCamp(lane,p),exit:line(toCamp(to,landingP).pts.reverse())}:{approach:gank()};
    if(cache.size>=256)cache.delete(cache.keys().next().value);
    cache.set(key,result);
    return result;
  }
  return {routes,at,camps,route};
}
export const charts=[chart(wide),chart(tall)];

export function travelPoint(road,r,mode){
  const hunt=mode==='hunt';
  const path=road.route(r,hunt);
  if(!hunt)return path.approach.len?sample(path.approach,r.progress):road.at(r.lane,r.p);
  return r.progress<=.5?sample(path.approach,r.progress*2):sample(path.exit,r.progress*2-1);
}

export function travelTimes(r,mode){
  // Normalize distances to the portrait and landscape camera scales. Both
  // viewers must see arrival at the same simulation step and neither should
  // see an outer-lane rotation squeezed into a short hop.
  const hunt=mode==='hunt';
  const [a,b]=charts.map(road=>road.route(r,hunt));
  const duration=(leg,min)=>Math.max(min,Math.ceil(Math.max(a[leg].len/152,b[leg].len/210)*5)*200);
  return {approach:duration('approach',hunt?1800:3400),exit:hunt?duration('exit',1800):0};
}
