// Normalized world coordinates for the three valley causeways. Roads follow
// the art's bridge decks. Both cameras and the practice picker use this data.
const base=[[.083,.707],[.917,.293]];
const roads=[
 [ [.161,.287],[.441,.18],[.72,.134] ],
 [ [.217,.642],[.5,.5],[.783,.358] ],
 [ [.28,.866],[.559,.82],[.839,.713] ]
];
const watch=[[.332,.374],[.602,.295],[.665,.62]];
export const riftPitch=Math.atan(1/Math.sqrt(2));
const midpoint=([x,y],[u,v],a)=>[x+(u-x)*a,y+(v-y)*a];
// Two wins carry the front off the bridge and onto the enemy approach.
export const lineOffset=front=>front*.33;
export function riftMap({w,h,portrait},front=[0,0,0]){
 const xy=([x,y])=>portrait?[w*y,h*(1-x)]:[w*x,h*y];
 const cores=base.map(xy);
 const lanes=roads.map(([left,center,right],i)=>{
   const gates=[xy(left),xy(right)],post=xy(watch[i]);
   const at=d=>xy(midpoint(center,d<0?left:right,Math.abs(d)));
   const path=[cores[0],gates[0],at(0),gates[1],cores[1]];
   if(i===0){path.splice(1,0,xy([.055,.51]),xy([.073,.355]));path.splice(-1,0,xy([.815,.15]));}
   if(i===2){path.splice(1,0,xy([.185,.85]));path.splice(-1,0,xy([.927,.645]),xy([.945,.49]));}
   return {front:front[i],point:at(lineOffset(front[i])),post,gates,path,at};
 });
 // Each side has a sheltered path on its own bank, with two entrances
 // on Mid. The orthographic projection and the hit boxes share every turn.
 const trails=[];
 const forest=[
  [[.263,.321],[.272,.388],[.298,.462],[.29,.51]],
  [[.358,.618],[.346,.683],[.364,.751],[.382,.8]]
 ];
 for(let team=0;team<2;team++)for(let gap=0;gap<2;gap++){
   const t=team?1:-1;
   const localGap=team?1-gap:gap;
   const nodes=team?forest[localGap].map(([x,y])=>[1-x,1-y]).reverse():forest[localGap];
   const path=[lanes[gap].at(t*.57),...nodes.map(xy),lanes[gap+1].at(t*.57)];
   trails.push({team,gap,path});
 }
 return {cores,lanes,trails,shrine:xy([.47,.341]),camp:xy([.53,.659]),
  wards:[[.2,.47],[.73,.24]].map(xy),forges:[[.27,.76],[.8,.53]].map(xy)};
}

export function jungleRoute(trails,team,from,to){
 const route=[];
 if(!Number.isInteger(from)||!Number.isInteger(to))return route;
 const step=Math.sign(to-from);
 for(let i=from;i!==to;i+=step){
   const leg=trails.find(t=>t.team===team&&t.gap===Math.min(i,i+step));
   if(!leg)return [];
   const points=step>0?leg.path:[...leg.path].reverse();
   route.push(...points.slice(route.length?1:0));
 }
 return route;
}

function distance(x,y,points){
 let best=Infinity;
 for(let i=1;i<points.length;i++){
   const [a,b]=points[i-1],[u,v]=points[i],dx=u-a,dy=v-b;
   const t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
   best=Math.min(best,Math.hypot(x-a-t*dx,y-b-t*dy));
 }
 return best;
}

// Match taps to the actual projected roads. Give visible structures priority
// over underlying terrain, including the upper halves of the tower silhouettes.
export function pickRift(fx,fy,portrait,front,origin=1){
 const w=portrait?675:1200,h=portrait?1200:675;
 const {lanes,cores,wards,forges,shrine,camp,trails}=riftMap({w,h,portrait},front);
 const x=fx*w,y=fy*h;
 const nearest=lanes.map(({path})=>distance(x,y,path));
 const lane=nearest.indexOf(Math.min(...nearest));
 let pick={kind:'lane',lane,team:-1},best=1;
 function test(kind,[u,v],radius,team=-1,l=lane,offset=0){
   const d=Math.hypot(x-u,(y-v+offset)*.9)/radius;
   if(d<best){best=d;pick={kind,lane:l,team};}
 }
 // The path exits into the adjacent lane on the far side of the grove.
 for(const {path,team,gap} of trails){
   const d=distance(x,y,path)/24;
   if(d<best&&nearest[lane]>24){
     pick={kind:'jungle',team,lane:origin<=gap?gap+1:gap};
     best=d;
   }
 }
 test('shrine',shrine,40,-1,lane,4);
 test('camp',camp,32);
 for(let t=0;t<2;t++){
   test('core',cores[t],52,t);
   test('ward',wards[t],29,t);
   test('forge',forges[t],29,t);
   lanes.forEach(({gates},l)=>test('gate',gates[t],34,t,l,7));
 }
 lanes.forEach(({post},l)=>test('post',post,31,-1,l,4));
 return pick;
}
// Heights are relative to the causeways. Cut the water below the stonework
// without displacing the painted bridge decks in the orthographic projection.
export function carveRift(geometry,plan){
 const {w,h,portrait,encounter:{lanes,shrine,trails}}=plan;
 const {position,uv}=geometry.attributes;
 const scale=portrait?4/3:1;
 for(let i=0;i<uv.count;i++){
   const u=uv.getX(i),v=1-uv.getY(i),x=u*w,y=v*h;
   const a=portrait?1-v:u,b=portrait?u:v;
   const bank=Math.abs(a-.5-.184*(b-.5))*1200;
   const bridge=Math.min(...lanes.map(l=>distance(x,y,l.path)))/scale;
   const trail=Math.min(...trails.map(t=>distance(x,y,t.path)))/scale;
   const island=Math.hypot(x-shrine[0],y-shrine[1])/scale;
   const ramp=d=>Math.max(0,Math.min(1,d));
   const shore=ramp((94-bank)/42)*ramp((island-27)/29);
   const valley=ramp((bridge-34)/34)*ramp((trail-9)/24);
   const depth=scale*valley*(shore*21+(1-shore)*(5+3*Math.cos(42*u)*Math.sin(33*v)));
   position.setXYZ(i,(u-.5)*(w+2),(.5-v)*(h+2)/Math.sin(riftPitch)+depth/Math.tan(riftPitch),-depth);
 }
 position.needsUpdate=true;
 geometry.computeVertexNormals();
 geometry.computeBoundingSphere();
}
