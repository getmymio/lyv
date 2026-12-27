// Fixed local lot indices. Even the first cottage stays next to town hall as the valley fills.
const slots=[6,1,2,3,4,0,7,8,9,10,11];
const widths=[[],[1],[2],[3],[2,2],[3,2],[3,3],[3,2,2],[3,3,2],[3,3,3]];
const at=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});

// Treat both stream directions as projections of the same logical street graph.
export function layoutMillwater(model,width=1920,height=1080){
  const tall=height>width, scale=Math.min(width/(tall?1080:1920),height/(tall?1920:1080));
  const W=tall?height:width,H=tall?width:height;
  const seats=model.seats||[], count=Math.max(1,...seats.map(p=>p.address.charCodeAt(0)-64));
  const rows=widths[count],byId=new Map(seats.map(p=>[p.address,p.n]));
  const gap=(count>=7?50:count>=3?69:105)*scale;
  const X=(tall?123:count===1?84:count===2?55:28)*scale;
  const Y=(tall?count===1?75:count===2?54:28:103)*scale;
  const band=(H-Y*2-gap*(rows.length-1))/rows.length;
  const point=(x,y)=>tall?{x:y,y:x}:{x,y};
  const sites=[],wards=[],lots=[],roads=[];
  for(let row=0;row<rows.length;row++){
    const span=(W-X*2-gap*(rows[row]-1))/rows[row];
    for(let col=0;col<rows[row];col++){
      const i=wards.length,letter=String.fromCharCode(65+i);
      const p=point(X+col*(span+gap),Y+row*(band+gap));
      const w=tall?band:span,h=tall?span:band;
      const cols=tall?3:4,lines=tall?4:3;
      const cw=w/cols,ch=h/lines,unit=Math.min(cw,ch);
      const s=Math.min(cw/105,ch/106),rw=Math.max(scale*10,unit*.112);
      const ward={...p,w,h,i,letter,col,row,cw,ch,unit,rw,cols,lines,sites:[]};
      wards.push(ward);
      if(col>0)roads.push({a:i-1,b:i,vertical:tall});
      if(row>0){
        const previous=wards.filter(q=>q.row===row-1);
        const a=previous[Math.round((col+.5)*previous.length/rows[row]-.5)].i;
        roads.push({a,b:i,vertical:!tall});
      }
      for(let slot=0;slot<12;slot++){
        const lot=slots.indexOf(slot)+1;
        const address=letter+lot,n=byId.get(address);
        const {x,y}=point(span/4*(slot%4+.5),band/3*(Math.floor(slot/4)+.5));
        const cx=x+p.x,cy=y+p.y;
        const tagY=cy+.298*ch;
        const site={n,address,slot,ward:i,x:cx,y:cy,cw,ch,s,unit,tagY,
          roofBounds:at(cx,cy-.12*ch,cw*.93,ch*.72),
          labelBounds:at(cx,tagY,cw*.94,ch*.30)};
        sites.push(site);
        ward.sites.push(site);
        if(n!=null)lots.push(site);
      }
    }
  }
  lots.sort((a,b)=>a.n-b.n);
  const top=tall?90:66,bottom=tall?105:72;
  return {width,height,tall,scale,gap,sites,wards,lots,roads,hud:{
    top:{x:0,y:0,w:width,h:top*scale},
    bottom:{x:0,y:height-bottom*scale,w:width,h:bottom*scale}
  }};
}
