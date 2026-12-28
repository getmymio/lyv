import {sprite} from './ferry-hungry-models.js';
export const ink='#15102a',cream='#fff3ce',gold='#ffd572',mint='#89f6da',hot='#ff8975';
export const trim=bank=>bank==='west'?'#50d9c1':'#ff9754';
export function at(c,x,y,s,draw,angle=0){
  c.save();c.translate(x,y);c.scale(s,s);if(angle)c.rotate(angle);draw();c.restore();
}
export function fill(c,color,edge,width=2){
  if(color){c.fillStyle=color;c.fill()}
  if(edge){c.strokeStyle=edge;c.lineWidth=width;c.stroke()}
}
export function rect(c,x,y,w,h,r,color,edge,lw){
  c.beginPath();c.roundRect(x,y,w,h,r);fill(c,color,edge,lw);
}
export function oval(c,x,y,rx,ry,color,edge,lw){
  c.beginPath();c.ellipse(x,y,rx,ry,0,0,Math.PI*2);fill(c,color,edge,lw);
}
export function path(c,color,edge,lw,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  if(color)c.closePath();fill(c,color,edge,lw);
}
export const line=(c,color,lw,...p)=>path(c,null,color,lw,...p);
export function shade(c,y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((col,i)=>g.addColorStop(i/(colors.length-1),col));return g;
}
export function light(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,2*r,2*r);
}
export function label(c,value,x,y,size,color,w,weight=900){
  if(value==null||value==='')return;
  c.fillStyle=color;c.font=weight+' '+Math.round(size)+'px "Segoe UI",Arial,sans-serif';
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(String(value),x,y,w);
}

const items=['egg','rice','noodles','prawn','fried rice','egg noodles','prawn rice','box','herb','chili','lime','coin','wok','board','pot','steamer'];
export function food(c,kind,x,y,s){
  const id=items.indexOf(kind);
  const w=55*s,h=w*(id===4||id===7 ? .78:.89);
  if(!sprite(c,'food',id,x,y+h*.5,w,h))label(c,kind,x,y,Math.max(14,16*s),cream,w*1.5);
}
