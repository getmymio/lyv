// All three render paths share the same projected address book. Clockwise
// neighbours and seat order survive a rotation between broadcast formats.
export const paint=['#ff6750','#54d89b','#ffb93f','#52bef2','#ff83ad','#b79bff'];
export const roofs=['#ed5b41','#2b95af','#ffc346','#3dc5a4','#9665bd','#ec789e'];
export const compact=(text,n)=>Array.from(text??'').length>n?Array.from(text).slice(0,n-1).join('')+'…':text;
export function portLayout(s){
  const tall=!!s.viewport?.portrait,cols=tall?5:9,rows=tall?9:5;
  const [w,h,top,bottom]=tall?[1080,1920,78,112]:[1920,1080,62,69];
  const margin=19,cw=(w-2*margin)/cols,ch=(h-top-bottom-2*margin)/rows;
  const positions=[];
  for(let x=0;x<cols-1;x++)positions.push([x,0]);
  for(let y=0;y<rows-1;y++)positions.push([cols-1,y]);
  for(let x=cols-1;x>0;x--)positions.push([x,rows-1]);
  for(let y=rows-1;y>0;y--)positions.push([0,y]);
  const field={x:w/2,y:(h+top-bottom)/2,w:(cols-2)*cw,h:(rows-2)*ch};
  const hubs=(tall?[[.5,.111],[.784,.283],[.784,.704],[.5,.889],[.216,.704],[.216,.283]]:
    [[.278,.25],[.722,.25],[.89,.477],[.722,.715],[.278,.715],[.11,.477]]).map(([a,b],i)=>({
      x:field.x+(a-.5)*field.w,y:field.y+(b-.5)*field.h,i,color:paint[i]
    }));
  const people=[],extra=[];
  const tiles=positions.map(([col,row],j)=>{
    const x=margin+cw*(col+.5),y=top+margin+ch*(row+.5),i=Math.floor(j/4);
    const residents=s.seats.filter(t=>t.pos===j).sort((a,b)=>a.number-b.number);
    const n=residents.length,visible=Math.min(n,8),lines=visible>2?2:1;
    const per=Math.ceil(visible/lines),step=(cw-16)/per;
    const scale=n<=1?1.85:n<=2?1.58:n<=6?.96:.86;
    for(const [k,seat] of residents.entries()){
      if(k>=visible){extra.push({seat,j});continue}
      const line=Math.floor(k/per),span=Math.min(per,visible-line*per);
      const px=x+(k%per-(span-1)/2)*step+((n===1)?26:0);
      const py=lines===1?y+ch*.2:y+ch*(line? .263:-.082);
      const tag={x:n===1?x:px,y:py+(lines===1?31:18),w:step-3,h:lines===1?26:19};
      people.push({seat,x:px,y:py,scale,tag,j});
    }
    return {x,y,w:cw,h:ch,j,i,n,color:paint[i],side:col===0&&row?'up':row===0&&col!==cols-1?'right':row===rows-1?'left':'down'};
  });
  // In a pile-up every extra arrival gets a numbered place beside the track.
  // Never hide a seat or draw one username on top of another.
  if(extra.length){
    const across=tall?6:14,span=(field.w-24)/across;
    const slots=[];
    for(let dy=field.h/2-22;dy> -field.h/2+18;dy-=29){
      for(let col=0;col<across;col++){
        const dx=(col-(across-1)/2)*span,x=field.x+dx,y=field.y+dy;
        if(Math.abs(dx)<197+span/2&&Math.abs(dy)<166)continue;
        if(hubs.some(t=>Math.abs(t.x-x)<101+span/2&&Math.abs(t.y+72-y)<=58))continue;
        const overBuilding=hubs.some(t=>Math.abs(t.x-x)<98+span/2&&Math.abs(t.y-y)<109);
        slots.push({x,y,cost:(overBuilding?3000:0)-dy+Math.abs(dx)*.01});
      }
    }
    slots.sort((a,b)=>a.cost-b.cost);
    for(const [k,{seat,j}] of extra.entries()){
      const {x,y}=slots[k];
      people.push({seat,x,y,tag:{x,y,w:span-4,h:25},j,scale:0});
    }
  }
  const rolls=s.seats.filter(u=>u.roll>0);
  const star=rolls.find(t=>t.landed==='Jackpot')??rolls.find(t=>t.number===s.practiceSeat)??rolls[(s.round-1)%Math.max(1,rolls.length)];
  return {w,h,top,bottom,tall,tiles,people,hubs,field,cw,ch,star};
}
export function portPlan(a,s){
  const layout=portLayout(s),k=s.viewport.w/layout.w;
  a.encounter({id:'port',layout,scene:s,k});
  a.ground('water','#15b6bf');
  for(const p of layout.people)if(p.seat.number)
    a.actor(p.seat.number,p.x*k,p.y*k,p.scale*k,paint[p.seat.home],'property');
}
