import {riftMap,jungleRoute} from './rift-map.js';
// One world in two orientations. The horizontal coordinate runs from
// Ruby to Azure. The vertical coordinate selects top, middle or bottom.
const colors=['#ff8778','#68d6ff'],team=['Ruby','Azure'],roads=['Top','Mid','Bot'];
const gold='#ffdb84',stone='#c5d2c8',mint='#9bf9d6';
export const frames=[
 [0,0,416,396],[418,0,817,394],[846,48,1245,392],
 [0,396,417,790],[417,396,826,789],[843,438,1246,783],
 [8,792,360,1245],[399,790,749,1245],[755,785,1254,1254],
 [19,0,498,506],[558,0,978,505],[1038,0,1517,505],
 [19,514,498,1019],[558,514,978,1019],[1038,514,1517,1019]
];
const file=name=>'/games/'+name;
export function riftField({w,h,backdrop,encounter}){
 const paths=encounter.trails.map(({path})=>'M'+path.map(q=>q.join(' ')).join('L')).join('');
 return `<image width="${w}" height="${h}" preserveAspectRatio="none" href="${file(backdrop.name)}"/><path d="${paths}" fill="none" stroke="#283b22" stroke-width="25" stroke-linejoin="round"/><path d="${paths}" fill="none" stroke="#ba9868" stroke-linejoin="round" stroke-width="12" stroke-dasharray="6 2"/>`;
}
export function riftImage(type,x,y,height){
 const [,i,flip]=type.split(':'),[u,v,r,b]=frames[i];
 const width=height*(r-u)/(b-v),site=Number(i)>=9;
 return `<g transform="translate(${x} ${y}) scale(${flip?-1:1} 1)"><ellipse rx="${width*.45}" ry="${height*.09}" fill="#05151799"/>
 <svg x="${-width/2}" y="${-height}" width="${width}" height="${height}" viewBox="${u} ${v} ${r-u} ${b-v}" overflow="hidden">
 <image width="${site?1536:1254}" height="${site?1024:1254}" href="${file(site?'rift-sites.webp':'rift-legion.webp')}"/></svg></g>`;
}
const body=(kind,side)=>'rift:'+(kind+side*3)+(side?':flip':'');
const unit=(p)=>body(p.kind??p.unit??0,p.team);
const hpLine=(a,x,y,w,h,n,cap,col)=>{
 a.box(x,y,w+3,h+3,1,'#071722',2);
 const dx=w/cap;
 for(let i=0;i<cap;i++)a.box(x+(i-(cap-1)/2)*dx,y,dx-1,h,1,i<n?col:'#2e4044',4);
};
// Draw each watchpost as a crenellated tower. The live renderer adds a
// levitating signal crystal, a capture burst and a beam on assisted attacks.
function watchtower(a,x,y,scale,c,selected){
 const tower=(z,r,d,color,top=r)=>a.cyl(x,y,r*scale,d*scale,color,z*scale,8,top*scale);
 a.ring(x,y,scale*22,selected?gold:c,1,selected?3:1.6);
 tower(0,17,4,'#403f43');
 tower(4,16,3,'#d0ad74',14);
 tower(7,13,14,'#777776',11);
 tower(21,14,5,'#48454a',16);
 tower(26,16,3,'#dbbe80');
 tower(29,12,2,c);
 for(let j=0;j<6;j++){
   const theta=j*Math.PI/3;
   a.cyl(x+12*scale*Math.cos(theta),y+7*scale*Math.sin(theta),3.6*scale,6*scale,'#e6d1a0',29*scale,5);
 }
 a.glow(x,y,37*scale,c,34*scale);
}
export function rift(a,s){
 const {w,h,portrait:p}=s.viewport;
 const battle=s.present&&s.combat?.round===s.round?s.combat:null;
 const board=battle||s,people=board.people,active=new Set(people.map(o=>o.number));
 const reserves=s.crew.filter(m=>!active.has(m.number)&&m.team!=null);
 const orders=new Map(battle?.orders.map(o=>[o.number,o]));
 const front=battle?battle.lanes.map(l=>l.from):s.front;
 const {cores,shrine,lanes,camp,wards:totems,forges,trails}=riftMap(s.viewport,front);
 const scale=p?4/3:1,posts=board.posts||[];
 const intent=!battle&&s.intent,choice=lanes[s.target];
 const destination=(o,l)=>o?.action==='hunt'?shrine:o?.action==='claim'?lanes[o.lane].post:lanes[o?.lane??l].point;
 const route=(o)=>!o||['hunt','claim'].includes(o.action)?[]:jungleRoute(trails,o.team,o.fromLane,o.lane);
 const focus=s.crew.find(m=>m.number===s.focus);
 const selected=focus&&intent?route({action:intent,fromLane:focus.lane,team:focus.team,lane:s.target}):[];
 const target=choice&&intent?(intent==='hunt'?shrine:intent==='claim'?choice.post:
   intent==='siege'?choice.gates[1]:intent==='guard'?choice.gates[0]:choice.point):null;
 a.ground('grass','#214039');
 a.backdrop(p?'rift-heights-tall.webp':'rift-heights.webp',1,1,0,'stretch');
 a.encounter({id:'rift',cores,shrine,lanes:lanes.map(({at,...lane})=>lane),battle,round:s.round,posts,target,trails,selected});
 // Carved steps, lit rune stones and torch sconces mark real traversal paths.
 for(const {team:t,gap,path} of trails){
   const highlighted=selected.includes(path[1]);
   if(highlighted)
   for(let j=1;j<path.length;j++){
     const [x,y]=path[j-1],[u,v]=path[j],d=Math.hypot(x-u,y-v);
     const n=Math.ceil(d/(scale*9));

     for(let k=0;k<n;k++){
       const pct=(k+.5)/n;
       const a1=x+(u-x)*pct,b1=y+(v-y)*pct;
       a.cyl(a1,b1,scale*2.6,1.6,gold,1,6);
     }
   }
   const [x,y]=path[3],tint=highlighted?gold:colors[t];
   a.cyl(x,y,scale*10,2,'#242b31',2,8);
   a.ring(x,y,scale*10,tint,5,1.7);
   a.glow(x,y,scale*(highlighted?37:23),tint,7);
   a.ball(x,y,4*scale,tint,6*scale,1.5);
   // Mark the jungle crossing without obscuring a passing player.
   for(const side of [-1,1]){
     const [u,v]=path[side===1?4:2],dx=(p?0:side)*16*scale,dy=(p?side:0)*16*scale;
     a.cyl(u+dx,v+dy,4*scale,8*scale,'#504334',0,7,3*scale);
     a.cyl(u+dx,v+dy,5*scale,2*scale,'#c99243',8*scale,7,4*scale);
     a.ball(u+dx,v+dy,2.4*scale,'#ffe689',12*scale,1.55);
     a.glow(u+dx,v+dy,19*scale,'#ff9f3f',12*scale);
   }
 }

 if(target){
   a.ring(...target,scale*29,gold,3,2.5);
   a.glow(...target,scale*55,gold,2);
 }
 for(let t=0;t<2;t++){
   const [x,y]=cores[t],hp=board.core[t],c=colors[t],r=p?50:42;
   a.ring(x,y,r+6,c,2,2);a.glow(x,y,r*1.6,c,3);
   a.prop('rift:'+(9+t*3),x,y+r*.68,r*2.14,c,0,0,{id:'core'+t,core:true,team:t,dead:!hp});
   const dx=p?(t?1:-1)*128:0;
   a.label(x+dx,y+(p?0:56),team[t]+'  '+hp,c,p?20:15);
   hpLine(a,x+dx,y+(p?24:39),p?96:78,6,hp,10,c);
   for(const forge of [0,1]){
     const [u,v]=(forge?forges:totems)[t];
     const used=forge?board.forged[t]:board.wards[t].reduce((n,v)=>n+v,0);
     const size=p?52:41;
     a.prop('rift:'+(10+t*3+forge),u,v+size*.38,size,c,0,0,{id:(forge?'forge':'ward')+t,team:t,used,forge});
     if(used)a.glow(u,v,42,forge?gold:mint,6);
     a.label(u,v+size*.64,(forge?'!temper':'!ward')+(used?' ×'+used:''),used?gold:stone,p?15:12);
   }
 }
 lanes.forEach(({point,front,gates,post,at},l)=>{
   const c=front?colors[Number(front<0)]:stone,beat=battle?.lanes[l];
   const [fx,fy]=point,side=Number(front<0);
   const result=beat?.core?'Heart −'+beat.core:beat?.gate?'Gate −'+beat.gate:
     beat?beat.power.join(' / '):Math.abs(front)===2?
       team[1-side]+(board.towers[1-side][l]?' gate':' heart'):front?team[side]+' +1':'Even';
   const accent=beat?(beat.winner<0?stone:colors[beat.winner]):c;
   const [lx,ly]=(p?[[110,307],[435,224],[791,198]]:[[122,126],[101,373],[1068,540]])[l];
   a.label(lx,ly,roads[l]+'  ·  '+result,accent,p?17:14,p?162:122);
   const owner=posts[l]?.team??-1,crest=colors[owner]||gold;
   watchtower(a,...post,scale,crest,target===post);
   const calls=beat?.claim;
   const state=calls?.some(Boolean)?calls.join(' / '):owner<0?'!claim':team[owner]+' ×'+posts[l].turns;
   a.label(post[0],post[1]+scale*24,roads[l]+' · '+state,crest,p?15:12);
   // Ground pips follow the lane even where it bends at the bridge.
   for(let i=-2;i<=2;i++){
     const [u,v]=at(i*.151),x=u+(p?51:0),y=v+(p?0:33);
     a.cyl(x,y,front===i?5:2.8,1.8,front===i?c:'#252e34',1,8);
     if(front===i)a.ring(x,y,7,gold,3,1.6);
   }
   a.ring(fx,fy,p?25:19,c,1.5,2);
   for(let t=0;t<2;t++){
     const [x,y]=gates[t],color=colors[t],hp=board.towers[t][l];
     const wards=board.wards?.[t]?.[l]||0,size=p?75:59;
     if(hp){
       if(front===(t?2:-2)){
         const [endX,endY]=at(t?.3:-.3);
         const status=beat?.turret?.team===t?beat.turret.status:null;
         const tone=status==='jammed'?mint:color;
         // Marks the threatened end of a lane before an order is locked.
         for(let j=0;j<8;j++){
           const f=j/8,F=f+.056;
           a.line(x+(endX-x)*f,y+(endY-y)*f,x+(endX-x)*F,y+(endY-y)*F,3,tone,2,2);
         }
         const nearForge=!p&&l===2&&!t;
         const caption=status?status.toUpperCase():'IN RANGE';
         a.label(nearForge?x-93:x,nearForge?y-23:y-size*.88,caption,tone,p?14:11);
       }
       a.ring(x,y,size*.43,wards?mint:color,2,2);
       a.prop('rift:'+(6+t),x,y+size*.33,size,color,0,0,{id:'gate'+t+l,team:t,lane:l,wards});
       hpLine(a,x,y+size*.48,size*.82,6,hp,3,color);
     }else{
       a.ring(x,y,size*.32,'#d2bca3',1,2);
       for(let i=0;i<6;i++)a.cyl(x+Math.cos(i)*15,y+Math.sin(i)*10,7+i%4,5+i%3*3,'#6c6764',1,5,4);
     }
     const blocks=beat?.blocked[1-t]||0;
     if(wards)a.label(x+(p?(t?-46:46):t?46:-46),y,blocks?'−'+blocks+'◆':'◆'+wards,mint,p?15:12);
     const cpu=battle?orders.get(0):s.cpu;
     const squad=people.filter(o=>o.team===t&&o.lane===l);
     if(cpu?.team===t&&(cpu.fromLane??cpu.lane)===l)squad.push({bot:true,kind:cpu.kind??1});
     const dir=t?1:-1;
     const count=Math.max(1,squad.length);
     for(let i=0;i<count;i++){
       const m=squad[i],twoRows=count>5,slots=twoRows?Math.ceil(count/2):Math.max(3,count);
       const rear=twoRows&&i>=slots;
       const height=(p?60:45)*(twoRows?.66:count===5?.69:count===4?.82:1)*(m?1:.84);
       const along=front*.151+dir*(.121+(i%slots)*.36/(slots-1));
       const shift=twoRows?(rear?1:-1)*(p?24:17):0;
       const [ax,ay]=at(along);
       const u=ax+(p?shift:0),v=ay+(p?0:shift)+height*.28;
       if(!m||m.bot){
         const order=m&&orders.get(0);
         a.prop(body(m?.kind??l%3,t),u,v,height,color,0,0,{id:'escort'+l+t,team:t,lane:l,
           order,route:route(order),target:destination(order,l)});
         if(m)a.label(p?u-48:u,p?v-height*.48:v-height-10,'CPU',color,p?15:12);
         continue;
       }
       const action=orders.get(m.number);
       a.actor(m.number,u,v,height,color,unit(m),0,{team:t,lane:l,order:action,route:route(action),target:destination(action,l),
         badge:p?(twoRows?(rear?-38:38):43):0,below:!p&&rear});
       if(action&&route(action).length)continue;
       a.ring(u,v,height*.39,m.number===s.focus?gold:color,2,m.number===s.focus?3:1.6);
       if(m.job>=0)a.glow(u,v,height*.68,m.job===0?mint:gold,1);
       hpLine(a,u,v+height*.17,height*.61,3,m.mana,5,'#53eeff');
     }
   }
 });
 const [gx,gy]=shrine,owner=board.guardian,crest=colors[owner]||gold;
 const caption=owner<0?'Wild · !hunt':team[owner]+' · '+roads[board.dragon];
 a.ring(gx,gy,scale*30,crest,2,2);
 a.glow(gx,gy,scale*51,crest,1);
 a.prop('rift:8',gx,gy+scale*20,scale*59,crest,0,0,{id:'guardian',team:owner});
 a.label(gx,gy+scale*36,caption,crest,p?16:13);
 if(reserves.length){
   const queue=reserves.slice(0,5),[cx,cy]=camp;
   const personal=reserves.find(m=>m.number===s.focus);
   if(personal&&!queue.includes(personal))queue[queue.length-1]=personal;
   queue.forEach((m,i)=>{
     const d=(i-(queue.length-1)/2)*scale*39;
     const x=cx+(p?.22*d:d),y=cy+(p?d:-.23*d);
     const size=scale*29,order=orders.get(m.number);
     a.prop(unit(m),x,y+size*.45,size,colors[m.team],0,0,{id:'reserve'+m.number,team:m.team,order,
       target:destination(order,m.lane??1)});
     a.label(x+(p?37:0),y+(p?0:23),'#'+m.number,colors[m.team],p?15:11);
   });
   a.label(cx,cy-(p?queue.length*26+4:29),'Reserve · '+reserves.length,gold,p?15:12);
 }
}
