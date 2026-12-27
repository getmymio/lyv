export const orders=['guard','escort','flank'];
export const courts=[
  {name:'Stag',light:'#ffda85',bright:'#ffb645',cloth:'#b13924',shade:'#601d23',plate:'#421d17'},
  {name:'Raven',light:'#a9eaff',bright:'#6ccdff',cloth:'#2465a2',shade:'#152d58',plate:'#0d263e'}
];
export const fronts=[.321,.550,.778];

// Each front has two wings and a clear centre for the clash. Reserve enough
// rows for every company, including the case where the whole room defends.
export function sealLayout(w,h,units){
  const tall=h>w,slots=[];
  for(const [index,job] of orders.entries()){
    const companies=[0,1].map(team=>units.filter(u=>u.job===job&&u.team===team).sort((a,b)=>a.n-b.n));
    const most=Math.max(...companies.map(group=>group.length));
    if(!most)continue;
    const span=w*(tall?.37:.369);
    const budget=h*(tall?.201:.207);
    const minCols=Math.ceil(most/Math.floor(budget/38));
    const columns=Math.min(most,Math.min(Math.floor(span/53),Math.max(minCols,Math.round(Math.sqrt(most*span/(budget*1.5))))));
    const rows=Math.ceil(most/columns);
    const dx=Math.min(span/columns,tall?162:182);
    const dy=Math.min(budget/rows,tall?152:119);
    for(const [team,group] of companies.entries()){
      const sign=team?1:-1;
      const rowCount=Math.ceil(group.length/columns);
      for(let i=0;i<group.length;i++){
        const col=i%columns,row=Math.floor(i/columns);
        const pos=col+.5;
        const z=pos*dx+(w*.5-span-w*.029);
        const x=w*.5+sign*(z+Math.min(45,Math.max(0,span-columns*dx)/3));
        const y=h*fronts[index]+dy*(row+1-rowCount/2);
        slots.push({n:group[i].n,x:Math.round(x),y:Math.round(y),width:Math.floor(dx)-3,height:Math.floor(dy)-3});
      }
    }
  }
  return slots;
}

export function planSeal(a,scene){
  const {w,h,portrait}=scene.viewport,scale=w/(portrait?1080:1920);
  const roster=scene.seal.units;
  const index=new Map(roster.map(u=>[u.n,u]));
  a.ground('city','#765b3c','#372b25');
  for(const slot of sealLayout(w/scale,h/scale,roster)){
    const m=index.get(slot.n);
    a.actor(m.n,slot.x*scale,slot.y*scale,Math.min(1,slot.height/88)*scale,courts[m.team].bright);
  }
}
