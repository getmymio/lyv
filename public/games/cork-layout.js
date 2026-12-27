// Native broadcast pixels. Seat ownership survives shutters and departures.
export function corkLayout(w,h,slots){
  const [left,top,width,height]=w>h?[80,240,1760,720]:[45,492,990,1224];
  const count=slots.reduce((max,s)=>Math.max(max,s.n),0);
  const [cols,rows]=count<=1?[1,1]:count<=4?[2,2]:count<=20?[5,4]:count<=55?[11,5]:[11,9];
  const edge=(i,size,parts)=>Math.floor(i*size/parts);
  return [...slots].sort((a,b)=>a.n-b.n).map(({n})=>{
    const col=(n-1)%cols,row=Math.floor((n-1)/cols);
    const l=edge(col,width,cols),r=edge(col+1,width,cols);
    const t=edge(row,height,rows),b=edge(row+1,height,rows);
    return {n,x:left+(l+r)/2,y:top+(t+b)/2,width:r-l-8,height:b-t-8};
  });
}

export function planCork(a,scene){
  const {portrait,w}=scene.viewport;
  const width=portrait?1080:1920,k=w/width;
  a.ground('city','#915131','#351820');
  for(const cell of corkLayout(width,portrait?1920:1080,scene.cork.slots)){
    a.actor(cell.n,cell.x*k,cell.y*k,Math.min(1,cell.height/105)*k,'#f4bd58');
  }
}
