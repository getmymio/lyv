// Normalized world coordinates for the three valley causeways. Roads follow
// the art's bridge decks. Both cameras and the practice picker use this data.
const base=[[.083,.707],[.917,.293]];
const roads=[
 [ [.161,.287],[.441,.18],[.72,.134] ],
 [ [.217,.642],[.5,.5],[.783,.358] ],
 [ [.28,.866],[.559,.82],[.839,.713] ]
];
const watch=[[.335,.379],[.602,.295],[.665,.621]];
const midpoint=([x,y],[u,v],a)=>[x+(u-x)*a,y+(v-y)*a];
export function riftMap({w,h,portrait},front=[0,0,0]){
 const xy=([x,y])=>portrait?[w*y,h*(1-x)]:[w*x,h*y];
 const cores=base.map(xy);
 const lanes=roads.map(([left,center,right],i)=>{
   const gates=[xy(left),xy(right)],post=xy(watch[i]);
   const at=d=>xy(midpoint(center,d<0?left:right,Math.abs(d)));
   const path=[cores[0],...[gates[0],at(0),gates[1]],cores[1]];
   return {front:front[i],point:at(front[i]*.151),post,gates,path,at};
 });
 return {cores,lanes,shrine:xy([.47,.341]),camp:xy([.53,.659]),
  wards:[[.2,.47],[.73,.24]].map(xy),forges:[[.27,.76],[.8,.53]].map(xy)};
}
