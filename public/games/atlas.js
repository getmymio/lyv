import {portLabels,portFlat} from './port-ink.js';
import {farmFlat,farmHud,farmReceipt} from './farm-map.js';
import {leagueFlat,leagueLabels} from './league-map.js';
import {winterFlat,winterLabels} from './village-map.js';
import {climbArt,climbLabels} from './climb-map.js';
import {identity,locatePlate,plateArt,fitName} from './nameplates.js';
import {vitals} from './rift-feedback.js';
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
 const seats=new Map(s.crew.map(p=>[p.number,p]));
 const a={
   encounter(data){plan.encounter=data},
   waiting(list,x,y){plan.waiting={list,x,y}},
   ground(tile,tint='#ffffff',sky=null,horizon=0){Object.assign(plan,{tile,tint,sky,horizon})},
   backdrop(name,columns=1,rows=1,index=0,mode='cover'){plan.backdrop={name,columns,rows,index,mode}},
   actor(n,x,y,k=1,c=color(n),kit='worker',z=0,motion=null){
     const p=seats.get(+n);
     units.push({n:+n,x,y,k,c,kit,z,p,...(motion?{motion}:{})});
   },
   label(x,y,msg,c='#fff',size=15,width=0){tags.push({x,y,msg:String(msg),c,size,...(width?{width}:{})})},
   box(x,y,b,d,h,c,z=0,r=0){marks.push({kind:'box',x,y,b,d,h,c,z,r})},
   cyl(x,y,b,h,c,z=0,sides=12,top=b){marks.push({kind:'cyl',x,y,b,h,c,z,sides,top})},
   ball(x,y,b,c,z=b,k=1){marks.push({kind:'ball',x,y,b,c,z,k})},
   ring(x,y,b,c,z=2,k=2){marks.push({kind:'ring',x,y,b,c,z,k})},
   glow(x,y,b,c,z=5){marks.push({kind:'glow',x,y,b,c,z})},
   line(x,y,u,v,b,c,z=0,h=2){marks.push({kind:'line',x,y,u,v,b,c,z,h})},
   prop(type,x,y,k=1,c='#ee7150',z=0,r=0,meta=null){
     if(meta?.seat)meta={...meta,player:seats.get(meta.seat)};
     marks.push({kind:'prop',type,x,y,k,c,z,r,...(meta?{meta}:{})})}
 };
 draw(a,s);
 return plan;
}
const round=Math.round;
const plate=(x,y,str,c,size,width=0)=>{
 const b=round(Math.max(width,size*1.65,Array.from(str).length*size*.57+size*.98)),d=round(size*1.55);
 return `<g transform="translate(${round(x)} ${round(y)})"><rect x="${-b/2}" y="${-d/2}" width="${b}" height="${d}" rx="5" stroke="${c}" stroke-opacity=".42" stroke-width="1.2" fill="#07141eef"/><text y="${size*.34}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="750" fill="${c}">${html(str)}</text></g>`;
};
export function names(plan){
 if(plan.encounter?.id==='port'){
   const {k,layout,scene}=plan.encounter;
   return `<g transform="scale(${k})">${portLabels(layout,scene)}</g>`;
 }
 if(plan.encounter?.league)return leagueLabels(plan);
 if(plan.encounter?.id==='village')return winterLabels(plan);
 if(plan.encounter?.id==='climber')return climbLabels(plan);
 const {w,h,portrait,tags,units,focus}=plan;
 const dungeon=units[0]?.kit.startsWith('dungeon:');
 // Dungeon has a second row of orders in the vertical layout.
 const cap=portrait?(dungeon?78:58):37;
 const farm=plan.encounter?.id==='farm';
 const used=farm?[...plan.encounter.barriers]:[];
 const cl=(x,min,max)=>Math.min(max,Math.max(min,x));
 const items=tags.map(({x,y,msg,c,size,width=0})=>{
   const b=Math.max(width,24,msg.length*size*.57+size*1.1),d=1.6*size;
   x=cl(x,b/2+4,w-b/2-4);y=cl(y,cap+d/2,h-cap-d/2);
   used.push({x,y,b,d});return plate(x,y,msg,c,size,width);
 });
 const crowd=(farm||dungeon)&&units.length>120;
 const size=crowd?(portrait?11:9):units.length>32?(portrait?14:11):portrait?16:12.5;
 const sprites=units.map(u=>({...u,soldier:u.kit.startsWith('rift:')}));
 if(plan.encounter?.id==='rift')for(const {x,y,k,meta,c} of plan.marks){
   if(meta?.seat==null)continue;
   if(meta.seat===0){
     const px=portrait?x-48:x,py=portrait?y-k*.48:y-k-10;
     used.push({x:px,y:py,b:50,d:24});
     items.push(`<g data-support="0">${plate(px,py,'CPU',c,portrait?15:12)}${vitals(x,y,k,meta)}</g>`);
   }else sprites.push({x,y,k,c,n:meta.seat,z:0,p:meta.player,motion:meta,soldier:true,reserve:true});
 }
 const bodies=sprites.map(({x,y,z,k,kit,soldier})=>{
   const top=farm?31*k:soldier?k:kit.startsWith('dungeon:')?heroHeight*k:27*k;
   const foot=soldier?k*.12+6:kit.startsWith('dungeon:')?8*k+6:4;
   return {x,y:y-z*cos+(foot-top)/2,b:soldier?k*.81:23*k,d:top+foot};
 });
 const surface={w,h,cap,used,bodies};
 if(plan.waiting){
   const {list,x,y}=plan.waiting;
   const badges=list.map(p=>fitName(identity(p.number,p),size*.92,portrait?126:94));
   const width=badges.reduce((a,t)=>a+t.b+5,0);
   let left=cl(x-width/2,6,w-width-6);
   for(const box of badges){
     const px=left+box.b/2,py=y+size*1.76;
     used.push({...box,x:px,y:py});
     items.push(plateArt(box,px,py,'#aac5d8',focus===box.id.n));
     left+=box.b+5;
   }
 }
 const lines=[];
 for(const [i,{n,x,y,k,z,c,p,soldier,reserve,motion}] of sprites.entries()){
   const active=n===focus,body=bodies[i],base=y-z*cos;
   const id=identity(n,p);
   const style={side:reserve?Number(portrait):motion?.badge?-Math.sign(motion.badge):0,
     below:reserve||motion?.below};
   const box=locatePlate(id,reserve?size*.92:size,body,style,surface);
   if(!box)continue;
   const {x:px,y:py,b,d}=box;
   used.push(box);
   const ax=cl(px,body.x-body.b*.32,body.x+body.b*.32);
   const ay=cl(py,body.y-body.d*.38,body.y+body.d*.38);
   const ex=cl(ax,px-b*.5+3,px+b*.5-3),ey=cl(ay,py-d*.5+2,py+d*.5-2);
   let line=Math.hypot(ex-ax,ey-ay)>size*1.25?
     `<path d="M${ax} ${ay}L${ex} ${ey}" fill="none" stroke="${c}" stroke-opacity=".88" stroke-width="1.5"/><circle cx="${ax}" cy="${ay}" r="2.3" fill="${c}"/>`:'';
   if(farm&&units[i].walk){
     units[i].walk.plate={x:px,y:py,b,d,baseX:px,baseY:py};
     line=`<g data-farm-line="${n}"><g data-at-rest="">${line}</g><path data-walk-link="" stroke="${c}" stroke-width="1.5" fill="none"/></g>`;
   }
   const follows=soldier&&!reserve;
   if(!follows)lines.push(line);
   const dot=p?.ready&&!plan.encounter?.battle?`<circle cx="${px+b/2-2}" cy="${py-d/2+1}" r="4" fill="#85ffc5" stroke="#092320" stroke-width="1.5"/>`:'';
   const number=plateArt(box,px,py,c,active)+dot;
   items.push(`<g data-${reserve?'support':'player'}="${n}">${soldier?'<g data-badge="">'+(follows?line:'')+number+'</g>':farm?number+farmReceipt(sprites[i],plan.encounter.now):number}${soldier&&motion?vitals(x,base,k,motion):''}</g>`);
 }
 return lines.join('')+(farm?farmHud(plan):'')+items.join('');
}
export const textureFile=name=>name.endsWith('.webp')?name:name+'.png';
export function flat(plan,thumbnail=false){
 if(plan.encounter?.id==='port'){
   const {k,layout,scene}=plan.encounter;
   return `<g transform="scale(${k})">${portFlat(layout,scene)}</g>`+(thumbnail?'':names(plan));
 }
 if(plan.encounter?.league)return leagueFlat(plan)+(thumbnail?'':names(plan));
 if(plan.encounter?.id==='village')return winterFlat(plan)+(thumbnail?'':names(plan));
 if(plan.encounter?.id==='farm')return farmFlat(plan)+(thumbnail?'':names(plan));
 if(plan.encounter?.id==='climber')return climbArt(plan)+(thumbnail?'':climbLabels(plan));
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
