// Coordinates are native broadcast pixels. Room for the patron's petition
// above, the ticketed recipes below, and written names in the oak fascia.
const tiers=(tall,n)=>tall?
  [4,9,15,22,32,45,61,80,99].findIndex(limit=>n<=limit)+1:
  [8,21,35,54,76,99].findIndex(limit=>n<=limit)+1;

export function bow(bench,x){
  const u=(x-bench.cx)/bench.curve;
  return bench.rise*(1-u*u)+bench.slope*u;
}

export function benches(w,h,count){
  if(!count)return [];
  const tall=h>w,rows=tiers(tall,count),unit=(tall?1407:807)/rows;
  const step=Math.min(unit,rows===1?650:475);
  const end=tall?1714:971;
  const maxWidth=w-(tall?50:62);
  let first=1;
  return Array.from({length:rows},(_,row)=>{
    // The lower tiers are closer to the viewer. Break a straight line of
    // shoulders and give a slightly larger party the foreground.
    const extra=count%rows;
    let n=Math.floor(count/rows)+Number(row>=rows-extra);
    if(rows>1&&extra===0&&count/rows<(tall?11:17))n+=(row===0?-1:row===rows-1?1:0);
    const bias=rows===1?1:row/(rows-1);
    const pitch=Math.min(448,maxWidth*(.94+.06*bias)/n);
    const gap=maxWidth-pitch*n;
    const cx=w/2+(rows===1?0:Math.min(62,gap*.38)*(row%2?1:-1));
    const rise=step*(rows===1?.125:rows>4?.043:.084);
    const slope=rows===1?0:(row%2?1:-1)*.022*step;
    const bench={row,first,n,cx,radius:n*pitch/2,curve:w*.5,pitch,rise,slope,step,
      height:Math.floor(step-2*(rise+Math.abs(slope))-10),
      mid:end-(rows-row-.5)*step-(rows===1&&tall?114:0)};
    first+=n;
    return bench;
  });
}

export function corkLayout(w,h,slots){
  const numbers=new Set(slots.map(m=>m.n));
  const out=[];
  for(const b of benches(w,h,Math.max(0,...numbers))){
    for(let j=0;j<b.n;j++){
      const n=b.first+j;
      if(!numbers.has(n))continue;
      const x=b.cx+(j-(b.n-1)/2)*b.pitch;
      out.push({n,row:b.row,x,y:b.mid+bow(b,x),width:Math.floor(b.pitch)-9,height:b.height});
    }
  }
  return out;
}

export function planCork(a,scene){
  const {portrait,w}=scene.viewport;
  const width=portrait?1080:1920,k=w/width;
  a.ground('city','#915131','#351820');
  for(const cell of corkLayout(width,portrait?1920:1080,scene.cork.slots)){
    a.actor(cell.n,cell.x*k,cell.y*k,Math.min(1,cell.height/105)*k,'#f4bd58');
  }
}
