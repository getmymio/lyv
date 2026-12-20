// Keep world units in the designer's ground plane. A plan is plain data so
// the GPU stage, low-power renderer and library all see the same positions.
import {vaultImage,heroHeight} from './dungeon-frames.js';
import {html} from '../ui.js';
import {riftImage,riftField} from './rift.js';
export const pitch=50*Math.PI/180, sin=Math.sin(pitch),cos=Math.cos(pitch);
export const color=n=>['#5ddace','#fa9072','#d69bfe','#ffbd45','#91de67','#6da9ff'][n%6];
export function design(draw,s){
 const marks=[],tags=[],units=[],{w,h,portrait}=s.viewport;
 const plan={marks,tags,units,w,h,portrait,focus:s.focus,sky:null,horizon:0};
 const a={
   encounter(data){plan.encounter=data},
   ground(tile,tint='#ffffff',sky=null,horizon=0){Object.assign(plan,{tile,tint,sky,horizon})},
   backdrop(name,columns=1,rows=1,index=0,mode='cover'){plan.backdrop={name,columns,rows,index,mode}},
   actor(n,x,y,k=1,c=color(n),kit='worker',z=0,motion=null){
     const p=s.crew.find(p=>p.number===+n);
     units.push({n:+n,x,y,k,c,kit,z,p,...(motion?{motion}:{})});
   },
   label(x,y,msg,c='#fff',size=15,width=0){tags.push({x,y,msg:String(msg),c,size,...(width?{width}:{})})},
   box(x,y,b,d,h,c,z=0,r=0){marks.push({kind:'box',x,y,b,d,h,c,z,r})},
   cyl(x,y,b,h,c,z=0,sides=12,top=b){marks.push({kind:'cyl',x,y,b,h,c,z,sides,top})},
   ball(x,y,b,c,z=b,k=1){marks.push({kind:'ball',x,y,b,c,z,k})},
   ring(x,y,b,c,z=2,k=2){marks.push({kind:'ring',x,y,b,c,z,k})},
   glow(x,y,b,c,z=5){marks.push({kind:'glow',x,y,b,c,z})},
   line(x,y,u,v,b,c,z=0,h=2){marks.push({kind:'line',x,y,u,v,b,c,z,h})},
   prop(type,x,y,k=1,c='#ee7150',z=0,r=0,meta=null){marks.push({kind:'prop',type,x,y,k,c,z,r,...(meta?{meta}:{})})}
 };
 draw(a,s);
 return plan;
}
const round=Math.round;
const plate=(x,y,str,c,size,seat=false,width=0)=>{
 const b=round(Math.max(width,size*1.65,Array.from(str).length*size*.57+size*.98)),d=round(size*1.55);
 return `<g transform="translate(${round(x)} ${round(y)})"><rect x="${-b/2}" y="${-d/2}" width="${b}" height="${d}" rx="${seat?9:5}" stroke="${c}" stroke-opacity="${seat?.93:.42}" stroke-width="1.2" fill="#07141eef"/><text y="${size*.34}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="750" fill="${seat?'#ffffff':c}">${html(str)}</text></g>`;
};
export function names(plan){
 const {w,h,portrait,tags,units,focus}=plan,cap=portrait?58:37;
 const used=[];
 const cl=(x,min,max)=>Math.min(max,Math.max(min,x));
 const intersects=(x,y,b,d)=>used.some(q=>Math.abs(q.x-x)<(q.b+b)/2&&Math.abs(q.y-y)<(q.d+d)/2);
 const items=tags.map(({x,y,msg,c,size,width=0})=>{
   const b=Math.max(width,24,msg.length*size*.57+size*1.1),d=1.6*size;
   x=cl(x,b/2+4,w-b/2-4);y=cl(y,cap+d/2,h-cap-d/2);
   used.push({x,y,b,d});return plate(x,y,msg,c,size,false,width);
 });
 const usualSize=units.length>32?(portrait?13:11.5):portrait?16:14;
 for(const {n,x,y,k,z,c,p,kit,motion} of units){
   // Crowded dungeon ranks reserve a horizontal gap for each seat badge.
   const soldier=kit.startsWith('rift:');
   const badge=motion?.badge||0,size=soldier?(portrait?18:14):badge?Math.min(usualSize,Math.abs(badge)*.68):usualSize;
   const active=n===focus,txt=active&&!badge&&!soldier&&p?.label?String(n)+' '+Array.from(p.label).slice(0,8).join(''):String(n);
   const b=Math.max(size*1.72,txt.length*size*.57+size),d=size*1.55;
   const y0=y-z*cos,base=soldier&&motion?.below?y0+size*1.42:soldier?y0-(badge?k*.5:k+size*.77):badge?y0-heroHeight*k*.5:y0-(kit.startsWith('dungeon:')?heroHeight*k+12:28*k+6);
   let px,py,drift=false;
   for(let j=0;j<49;j++){
     const a=j*2.39996,r=j===0?0:12*Math.sqrt(j);
     px=cl(x-badge+Math.cos(a)*r,b/2+3,w-b/2-3);
     py=cl(base+Math.sin(a)*r,cap+d/2,h-cap-d/2);
     if(!intersects(px,py,b,d)){drift=j>0;break;}
   }
   used.push({x:px,y:py,b,d});
   if(drift&&!(soldier&&motion?.route?.length))items.unshift(`<path d="M${x} ${y0-(soldier?.55:11)*k}L${px} ${py}" fill="none" stroke="${c}" stroke-opacity=".84" stroke-width="1.35"/>`);
   if(p?.ready&&!plan.encounter?.battle)items.push(`<circle cx="${px+b/2-2}" cy="${py-d/2+1}" r="4" fill="#85ffc5" stroke="#092320" stroke-width="1.5"/>`);
   items.push(`<g data-player="${n}"><title>${html(p?.label||txt)}</title>${plate(px,py,txt,active?'#ffe079':c,size,true)}</g>`);
 }
 return items.join('');
}
export const textureFile=name=>name.endsWith('.webp')?name:name+'.png';
export function flat(plan,thumbnail=false){
 const {marks,units,w,h,tint}=plan;
 const polygons=marks.map(({kind,x,y,b,d,h:ht,c,z,r,u,v,k,type})=>{
   y-=z*cos;
   if(kind==='line')return `<path d="M${x} ${y}L${u} ${v-z*cos}" stroke="${c}" stroke-width="${b}"/>`;
   if(kind==='box')return `<rect x="${x-b/2}" y="${y-d/2-ht*.3}" width="${Math.abs(b)}" height="${Math.abs(d)+ht*.32}" fill="${c}" stroke="#17253555" transform="rotate(${r*57.3} ${x} ${y})"/>`;
   if(type?.startsWith('rift:'))return riftImage(type,x,y,k);
   if(type?.startsWith('dungeon:'))return vaultImage(type,x,y,k);
   if(kind==='prop')return `<g transform="translate(${x} ${y}) scale(${k})"><ellipse cy="4" rx="22" ry="12" fill="#11252977"/><path d="M-18 3V-18L0-33L18-18V3L0 12Z" fill="${c}"/><path d="M0 12V-10L18-18V3Z" fill="#0b273854"/><path d="M-18-18L0-10L18-18" fill="none" stroke="#fff7" stroke-width="3"/></g>`;
   return `<ellipse cx="${x}" cy="${y-(ht||0)*.34}" rx="${b}" ry="${b*sin+(ht||0)*.32}" fill="${kind==='ring'?'none':c}" opacity="${kind==='glow'?.23:1}" stroke="${kind==='ring'?c:'#19233644'}" stroke-width="${kind==='ring'?k:1}"/>`;
 }).join('');
 const vault=plan.backdrop?.name.startsWith('four-vaults');
 const valley=plan.encounter?.id==='rift';
 const floor=valley?riftField(plan):vault?`<image href="/games/${textureFile(plan.backdrop.name)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/>`:`<rect width="${w}" height="${h}" fill="#33494b"/><rect width="${w}" height="${h}" fill="${tint}" opacity=".51"/>`;
 return floor+polygons+
 units.map(({x,y,k,c,z,kit})=>valley?riftImage(kit,x,y,k):vault?vaultImage(kit,x,y-z*cos,heroHeight*k):`<g transform="translate(${x} ${y-z*cos}) scale(${k})"><ellipse rx="14" ry="7" fill="#13243977"/><rect x="-9" y="-20" width="18" height="21" rx="6" fill="${c}" stroke="#102434" stroke-width="2"/><circle cy="-20" r="8" fill="#ffd6a4" stroke="#1a2731"/></g>`).join('')+(thumbnail?'':names(plan));
}
