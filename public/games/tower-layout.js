// Reflow the cutaway, never the apartment numbers or the radio channels.
// Work in logical units so the atlas and native broadcast use the same plan.
export function towerLayout(w,h,count){
  const tall=h>w;
  const capacity=count||6;
  const maxWidth=w*(tall?.905:capacity>30?.91:.819);
  const maxHeight=h*(tall?.779:capacity>30?.764:.728);
  let best=Infinity,cols,rows;
  for(let n=1;n<=(tall?7:11);n++){
    const m=Math.ceil(capacity/n);
    if(m>(tall?15:9))continue;
    const ratio=(maxWidth/n)/(maxHeight/m);
    const cost=Math.abs(Math.log(ratio/1.67))+.85*(n*m-capacity)/capacity;
    if(cost<best){best=cost;cols=n;rows=m;}
  }
  // Keep the skyline visible in small games. Single apartments get a close-up.
  const width=Math.floor(Math.min(maxWidth/cols,maxHeight/rows*2.14,w*(tall?.9:.536)));
  const height=Math.floor(Math.min(maxHeight/rows,width*.75,h*.54));
  const x=Math.round((w-cols*width)/2);
  const y=Math.round((h-rows*height)*(tall?.58:.6));
  const spare=cols*rows-capacity;
  const cells=Array.from({length:capacity},(_,i)=>({
    id:i+1,x:x+(i%cols)*width+(i>=(rows-1)*cols?Math.round(spare*width/2):0),
    y:y+(rows-1-Math.floor(i/cols))*height,width,height
  }));
  return {x,y,w:cols*width,h:rows*height,cols,rows,cells,tall};
}

export function planTower(a,scene){
  const {w,h}=scene.viewport;
  const rooms=scene.tower.rooms;
  const layout=towerLayout(w,h,Math.max(0,...rooms.map(room=>room.id)));
  a.ground('city','#102137','#172943');
  for(const room of rooms){
    const {x,y,width,height}=layout.cells[room.id-1];
    const tint=room.infected?'#ff694e':room.danger?'#ffba56':'#8cead8';
    a.box(x+width/2,y+height/2,width-2,height-2,1,room.infected?'#511e2a':'#163236');
    a.actor(room.n,x+width*.55,y+height*.8,height/68,tint);
  }
}
