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
export function riftField({w,h,portrait}){
 const transform=portrait?'translate(0 '+h+') rotate(-90)':'';
 return `<image transform="${transform}" width="${portrait?h:w}" height="${portrait?w:h}" preserveAspectRatio="none" href="${file('rift-valley.webp')}"/>`;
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
export function rift(a,s){
 const {w,h,portrait:p}=s.viewport;
 const map=(x,y)=>p?[w*y,h*(1-x)]:[w*x,h*y];
 const battle=s.present&&s.combat?.round===s.round?s.combat:null;
 const board=battle||s,people=board.people,active=new Set(people.map(o=>o.number));
 const reserves=s.crew.filter(m=>!active.has(m.number)&&m.team!=null);
 const orders=new Map(battle?.orders.map(o=>[o.number,o]));
 const cores=[map(.077,.5),map(.923,.5)],shrine=map(.5,.338);
 const lanes=[.176,.497,.822].map((y,lane)=>{
   const front=battle?battle.lanes[lane].from:s.front[lane];
   return {front,point:map(.5+front*.05,y),gates:[map(.214,y),map(.786,y)]};
 });
 a.ground('grass','#214039');
 a.backdrop('rift-valley.webp',1,1,0,'quarter');
 a.encounter({id:'rift',cores,shrine,lanes,battle,round:s.round});
 for(let t=0;t<2;t++){
   const [x,y]=cores[t],hp=board.core[t],c=colors[t],r=p?47:42;
   a.ring(x,y,r+6,c,2,2);a.glow(x,y,r*1.6,c,3);
   a.prop('rift:'+(9+t*3),x,y+r*.78+(p?(t?5:-14):0),r*2.15,c,0,0,{id:'core'+t,core:true,team:t,dead:!hp});
   if(p){
     const dir=t?-1:1,cy=y+(t?7:-22);
     a.label(x+dir*142,cy,team[t]+'  '+hp,c,21);
     hpLine(a,x+dir*142,cy+24,102,7,hp,10,c);
   }else{
     a.label(x,y+61,team[t]+'  '+hp,c,16);
     hpLine(a,x,y+43,82,5,hp,10,c);
   }
   for(const forge of [0,1]){
     const [u,v]=map(t?.741:.259,forge?.66:.336);
     const used=forge?board.forged[t]:board.wards[t].reduce((n,v)=>n+v,0);
     const size=p?64:54;
     a.prop('rift:'+(10+t*3+forge),u,v+size*.35,size,c,0,0,{id:(forge?'forge':'ward')+t,team:t,used,forge});
     if(used)a.glow(u,v,42,forge?gold:mint,6);
     a.label(u,v+size*.59,(forge?'!temper':'!ward')+(used?' ×'+used:''),used?gold:stone,p?15:12);
   }
 }
 lanes.forEach(({point,front,gates},l)=>{
   const c=front?colors[Number(front<0)]:stone,beat=battle?.lanes[l];
   const [fx,fy]=point;
   const side=Number(front<0);
   const result=beat?.core?'Heart −'+beat.core:beat?.gate?'Gate −'+beat.gate:
     beat?beat.power.map(n=>Math.round(n*10)/10).join(' / '):Math.abs(front)===2?
       team[1-side]+(board.towers[1-side][l]?' gate':' heart'):front?team[side]+' +1':'Even';
   const accent=beat?(beat.winner<0?stone:colors[beat.winner]):c;
   a.label(p?fx:w*.142,p?gates[1][1]-89:fy-63,roads[l]+'  ·  '+result,accent,p?19:14,p?218:148);
   // Five capture positions. The current clash is indicated on the ground.
   for(let i=-2;i<=2;i++){
     const d=(i-front)*.05;
     const x=fx+(p?49:w*d),y=fy+(p?-h*d:43);
     a.cyl(x,y,front===i?6:3,1.8,front===i?c:'#172a36',1,8);
     if(front===i)a.ring(x,y,8,gold,3,1.6);
   }
   a.ring(fx,fy,p?27:19,c,1.5,2);
   for(let t=0;t<2;t++){
     const [x,y]=gates[t],color=colors[t],hp=board.towers[t][l];
     const wards=board.wards?.[t]?.[l]||0;
     const size=p?82:66;
     if(hp){
       a.ring(x,y,size*.41,wards?mint:color,2,2);
       a.prop('rift:'+(6+t),x,y+size*.36,size,color,0,0,{id:'gate'+t+l,team:t,lane:l,wards});
       hpLine(a,x,y+size*.55,size*.82,6,hp,3,color);
     }else{
       a.ring(x,y,size*.32,'#d2bca3',1,2);
       for(let i=0;i<6;i++)a.cyl(x+Math.cos(i)*15,y+Math.sin(i)*10,7+i%4,5+i%3*3,'#6c6764',1,5,4);
     }
     const blocks=beat?.blocked[1-t]||0;
     if(wards)a.label(x+(p?62:55),y,blocks?'−'+blocks+'◆':'◆'+wards,mint,p?16:13);
     const cpu=battle?orders.get(0):s.cpu;
     const squad=people.filter(o=>o.team===t&&o.lane===l);
     if(cpu?.team===t&&cpu.lane===l)squad.push({bot:true,kind:cpu.kind??1});
     const dir=t?1:-1;
     const count=Math.max(1,squad.length);
     // Leave the objective itself clear. A short second rank fits a
     // temporarily unbalanced party when players join or leave.
     for(let i=0;i<count;i++){
       const m=squad[i],rear=i>=3;
       const height=(p?69:49)*(count>3?.78:1)*(m?1:.84);
       const dist=(p?79:46)+(i%3)*(p?87:60);
       const shift=count>3?(rear?1:-1)*(p?27:20):0;
       const u=fx+(p?shift:dir*dist),v=fy+(p?-dir*dist:shift)+height*.39;
       if(!m||m.bot){
         const order=m&&orders.get(0);
         a.prop(body(m?.kind??l%3,t),u,v,height,color,0,0,{id:'escort'+l+t,team:t,lane:l,
           order,target:order?.action==='hunt'?shrine:point});
         if(m)a.label(p?u-51:u,p?v-height*.48:v-height-10,'CPU',color,p?15:12);
         continue;
       }
       const action=orders.get(m.number);
       const target=action?.action==='hunt'?shrine:lanes[action?.lane??l].point;
       const job=m.job;
       a.actor(m.number,u,v,height,color,unit(m),0,{team:t,lane:l,order:action,target,badge:p?(count>3?(rear?-51:51):52):0});
       a.ring(u,v,height*.39,m.number===s.focus?gold:color,2,m.number===s.focus?3:1.6);
       if(job>=0)a.glow(u,v,height*.68,job===0?mint:gold,1);
       hpLine(a,u,v+height*.19,height*.61,3,m.mana,5,'#53eeff');
     }
   }
 });
 const [gx,gy]=shrine,owner=board.guardian,crest=colors[owner]||gold;
 const caption=owner<0?'Wild · !hunt':team[owner]+' · '+roads[board.dragon];
 a.ring(gx,gy,p?43:35,crest,2,2);
 a.glow(gx,gy,p?73:61,crest,1);
 a.prop('rift:8',gx,gy+(p?29:24),p?82:70,crest,0,0,{id:'guardian',team:owner});
 a.label(gx,gy+(p?58:43),caption,crest,p?16:13);
 if(reserves.length){
   const camp=reserves.slice(0,5),[cx,cy]=map(.5,.659);
   camp.forEach((m,i)=>{
     const d=(i-(camp.length-1)/2)*(p?82:52);
     const x=cx+(p?0:d),y=cy+(p?d:0);
     const size=p?45:32,order=orders.get(m.number);
     a.prop(unit(m),x,y+size*.45,size,colors[m.team],0,0,{id:'reserve'+m.number,team:m.team,order,
       target:order?.action==='hunt'?shrine:lanes[order?.lane??m.lane??1].point});
     a.label(x+(p?42:0),y+(p?0:26),'#'+m.number,colors[m.team],p?16:12);
   });
   a.label(cx,cy-(p?camp.length*41+8:31),'Reserve · '+reserves.length,gold,p?16:13);
 }
}
