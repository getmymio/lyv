import {npcs} from './farm-data.js';

// The empty board is a static preview of the available crops. Only player
// plots have growth timers, water, harvests and rewards.
const samples=['grain','tomato','cabbage','carrot','corn','berry','grain','cabbage','pumpkin','tomato','corn','carrot'];
export function villageBeds(site){
  const [cx,cy,,,w,h]=site,dx=w/4,dy=h/3;
  return samples.map((item,i)=>({
    x:cx+(i%4-1.5)*dx,y:cy+(Math.floor(i/4)-1)*dy+2,
    width:dx*.9,height:dy*.84,community:true,item,stage:1
  }));
}

// Each civilian has a permanent home. Steps are small offsets from that
// home, never cumulative movement or a path to a neighbouring building.
// Name, costume, site, coat, side step, depth step (in landscape units).
const locals=[
  ['Nell','rancher','dairy','#ed5235',-16,-4],
  ['Fern','grower','sty','#ffc458',15,-3],
  ['Kit','courier','coop','#f05963',-15,-5],
  ['Rue','shepherd','pasture','#ab88e7',16,-2],
  ['Hazel','orchard','orchard','#88c546',14,3],
  ['Clover','beekeeper','apiary','#f8c86d',-13,-3],
  ['Finn','angler','pond','#53c6cd',9,4],
  ['Tobin','miller','mill','#599fdd',11,3]
];
const shops=Object.entries(npcs).map(([id,p])=>[p.name,id,p.place,'#ffc351',8,2]);

export function villagers(ms,tall,sites,players){
  const k=tall?1.48:1,occupied=new Set(players.map(p=>p.place));
  const crew=[];
  for(const [i,[name,trade,place,c,dx,dy]] of [...locals,...shops].entries()){
    const town=i>=locals.length;
    // Let viewers use occupied gates. Shopkeepers remain available for quests.
    if(!town&&occupied.has(place))continue;
    const [signX,signY,gateX,gateY,w,h,cx=signX,cy=signY]=sites[place];
    const x=town?(place==='market'&&!tall?390:signX):gateX;
    const y=town?(tall?272:163):gateY;
    // Leave room at shop doors for customers. Stagger the short walks on
    // the shared clock so neither pausing nor rotating changes anyone's area.
    const phase=Math.floor((ms/1000+27-i*2)/30)%4;
    const step=phase===1?1:phase===3?-1:0;
    const side=town?Math.sign(x-gateX)*Math.abs(step):step;
    // Some gate coordinates sit just outside their pens on the tall map.
    // Keep the full stroll inside the same hit area as the building.
    const insetX=w/2-(12+Math.abs(dx))*k,insetY=h/2-(5+Math.abs(dy))*k;
    const homeX=Math.max(cx-insetX,Math.min(cx+insetX,x));
    const homeY=Math.max(cy-insetY,Math.min(cy+insetY,y));
    crew.push({name,trade,c,n:i+1,x:homeX+side*dx*k,y:homeY+step*dy*k,
      k:k*(town?1.13:players.length?1.05:1.32),z:0,
      kit:town?'farm:'+trade:'farm:farmer',motion:{place,action:'idle'}});
  }
  return crew;
}
