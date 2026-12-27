// Bench order matches the four corners of both paintings. Keep the middle
// aisle free for the party, even when the entire guild chooses one job.
export const roles=['forge','ward','brew','rune'];
export const metal={forge:'#ffb15c',ward:'#8bd6ff',brew:'#8af1b2',rune:'#dbacff'};

export function shopLayout(w,h,crew){
  const tall=h>w, n=crew.length;
  const [cols,rows]=tall?
    (n<=24?[2,3]:n<=60?[3,5]:[4,7]):
    (n<=24?[3,2]:n<=48?[4,3]:n<=64?[4,4]:[5,5]);
  const height=n<=24?42:n<=48?37:n<=64?34:tall?32:29;
  const dx=w*(tall?.171:.158)/(cols-1);
  const dy=h*(tall?.179:rows===2?.105:.184)/(rows-1);
  const blocks=roles.map((job,k)=>{
    const edge=(tall?.264:.266)*w;
    const top=h*(tall?(k<2?.285:.608):(k<2?.350:.623));
    return Array.from({length:rows*cols},(_,i)=>{
      const col=i%cols,row=Math.floor(i/cols);
      const x=edge+dx*col;
      return {x:Math.round(k%2?w-x:x),y:Math.round(top+row*dy),
        h:height,w:Math.min(tall?120:155,Math.floor(dx)-4),cost:col*1.35+Math.abs(row-(rows-1)*.5)};
    }).sort((a,b)=>a.cost-b.cost||a.y-b.y);
  });
  // Each trade reserves its own places first. Only surplus workers use the
  // nearest adjacent bench. Neither roster order nor score moves a worker.
  const workers=[...crew].sort((a,b)=>a.id-b.id);
  const seats=new Map();
  for(const m of workers){
    const seat=blocks[roles.indexOf(m.job)].shift();
    if(seat)seats.set(m.id,seat);
  }
  for(const m of workers){
    if(seats.has(m.id))continue;
    const k=roles.indexOf(m.job);
    for(const i of [k^2,k^1,k^3]){
      if(blocks[i].length){seats.set(m.id,blocks[i].shift());break;}
    }
  }
  return workers.map(m=>({id:m.id,...seats.get(m.id)}));
}

export function planShop(a,scene){
  const {w,h,portrait}=scene.viewport;
  const {crew}=scene.shop;
  const scale=w/(portrait?1080:1920);
  const slots=shopLayout(w/scale,h/scale,crew);
  const workers=new Map(crew.map(m=>[m.id,m]));
  a.ground('city','#2c2122','#130f19');
  for(const slot of slots){
    const m=workers.get(slot.id);
    a.actor(m.n,slot.x*scale,slot.y*scale,slot.h*scale/55,metal[m.job]);
  }
}
