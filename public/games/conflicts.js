import {rift as classicRift} from './rift.js';
import {leagueBoard} from './league-map.js';
const rift=(a,s)=>s.league?leagueBoard(a,s):classicRift(a,s);
// A plan is rebuilt at the horn or when a viewer acts. Only the current
// deployment gets actor meshes. Reserve orders still affect the simulation.
const banners=['#ff7569','#58c9ff','#69efaf','#cb92ff'];
const gem=['#6cdef6','#f89762','#ffe378','#d197fb'];
const kits=['war:pike','war:hawk','war:sage','war:spark'],squads=['Fox','Owl','Elk'];
const gold='#ffdf89',ivory='#f6efe0',slate='#334467',basalt='#2b2546';
const tau=Math.PI*2;
const cycle=(n,f)=>{for(let i=0;i<n;i++)f(i,i*tau/n);};
const polar=(x,y,r,t)=>[x+Math.cos(t)*r,y+Math.sin(t)*r*.766];
const mix=(v,w,t)=>v+(w-v)*t;
const blend=([a,b],[c,d],t)=>[mix(a,c,t),mix(b,d,t)];
function layout(a,s){
 const {w,h,portrait:p}=s.viewport;
 const seats=new Set(s.crew.map(m=>m.number));
 const people=s.people.filter(m=>seats.has(m.number));
 function actor(m,x,y,k=.95,c=banners[m.team],z=0,kit=kits[m.kind]){
   if(m.job>=0){
     a.ring(x,y,15*k,m.job?gold:c,z+2,2);
     a.glow(x,y,24*k,m.job?gold:c,z+3);
   }
   a.actor(m.number,x,y,k,c,kit,z);
 }
 function banner(l,x,y,caption='',c=ivory){
   const n=people.filter(m=>m.lane===l).length;
   a.label(x,y,squads[l]+' '+n+'/5'+caption,c,p?18:14);
 }
 const reserve=(x=w*.5,y=h*(p?.067:.092),caption='Next wave · '+s.reserve+' in reserve',tint=gold)=>{
   a.label(x,y,caption,tint,p?18:14);
   if(s.reserve){
     const deployed=new Set(people.map(m=>m.number));
     const rest=s.crew.filter(m=>!deployed.has(m.number));
     const first=rest.slice(0,5),recent=rest.find(m=>m.number===s.focus);
     if(recent&&!first.includes(recent))first[first.length-1]=recent;
     a.waiting(first,x,y);
   }
 };
 return {w,h,p,people,actor,banner,reserve};
}
// Centre partially filled rows so that a small party stays on the objective.
function formation(list,x,y,b,d,fn){
 if(!list.length)return;
 const cols=Math.min(list.length,Math.ceil(Math.sqrt(list.length*b/d)));
 const rows=Math.ceil(list.length/cols);
 const dx=Math.min(53,b/cols),dy=Math.min(56,d/rows);
 list.forEach((m,i)=>{
   const r=Math.floor(i/cols),width=Math.min(cols,list.length-cols*r);
   const k=Math.min(1.23,dx/30,dy/32);
   fn(m,x+(i%cols-(width-1)/2)*dx,y+(r-(rows-1)/2)*dy,k,i);
 });
}
function citadel(a,x,y,c,hp,z=0){
 a.ring(x,y,48,c,z+1,2);
 if(hp>0)a.prop('war:heart',x,y,1.12,c,z);
 else cycle(5,(j,t)=>a.prop('rock',...polar(x,y,33,t),.85,'#5a5563',z));
}
// A projectile's taper, sparks and impact ring all follow the same segment.
function shot(a,start,end,c,t=.7,z=13,scale=1){
 const q=blend(start,end,t),tail=blend(start,end,t*.48);
 a.line(...tail,...q,2*scale,c,z);
 a.ball(...q,4*scale,ivory,z+2);a.glow(...q,22*scale,c,z+2);
 for(let i=0;i<3;i++){
   const [x,y]=blend(tail,q,.32+i*.22);
   a.ball(x+Math.sin(i+2)*5,y+(i-1)*4,(i+1)*.68*scale,c,z+3);
 }
}
function marker(a,q,r,c,z=2){
 a.ring(...q,r,c,z,2);a.ring(...q,r*.91,c,z,1.25);
 cycle(6,(i,t)=>{
   const u=polar(...q,r,t);
   a.cyl(...u,5,2,c,z,4);
   a.glow(...u,12,c,z+2);
 });
}
function aram(a,s){
 const {w,h,p,people,actor,banner,reserve}=layout(a,s);
 a.ground('snow','#516593');
 a.backdrop('campaigns-bosses',2,2,3,'transpose');
 const map=(x,y)=>p?[(1-y)*w,(1-x)*h]:[x*w,y*h];
 const at=(t,d=0)=>map(.083+t*.834,.675-t*.534+d);
 for(const sign of [-1,1]){
   a.line(...at(0,sign*.029),...at(1,sign*.029),3,'#384661',1);
   a.line(...at(0,sign*.029),...at(1,sign*.029),1.3,gold,3);
   const t=sign>0?1:0,c=banners[t];
   citadel(a,...at(t),c,1);
   const [x,y]=at(t);a.label(x,y+45,'Relics '+s.relics[t],c);
   for(const side of [-1,1])a.prop('war:spire',...at(t-sign*.084,side*.082),.73,c);
 }
 const pos=.5+s.cart*.021;
 const hue=s.cart===0?gold:banners[Number(s.cart<0)];
 a.prop('cannon',...at(pos),1.42,hue,6,-.3);
 a.glow(...at(pos),51,'#ff9940',38);
 a.ring(...at(pos),30,hue,4,2);
 cycle(3,l=>{
   const t=.207+l*.295;
   const c=s.station===l?gold:ivory;
   banner(l,...at(t,-.173),'',c);
   if(s.station===l){
     a.prop('chest',...at(t,.094),.94,c,3);
     a.glow(...at(t,.094),32,c,19);
   }
   const g=people.filter(m=>m.lane===l);
   g.forEach((m,i)=>{
     const sign=m.team?1:-1;
     const q=at(t+(i-(g.length-1)/2)*.052,sign*(i%3===0?.068:.049));
     a.line(...q,...at(pos,sign*.016),1.58,banners[m.team],8);
     actor(m,...q,p?1.47:1.32,banners[m.team],4,kits[m.kind]);
     if(m.job>=0)shot(a,q,at(pos),m.job?gold:gem[0],.65,16);
   });
 });
 reserve();
}
function doom(a,s){
 const {w,h,p,people,actor,banner,reserve}=layout(a,s);
 a.ground('stone','#411739');
 if(p)a.backdrop('campaigns-tall',2,2,0,'cover');
 else a.backdrop('campaigns-bosses',2,2,0,'stretch');
 const base=[.5*w,.827*h],boss=[.5*w,.246*h];
 const hazard=['#ff6d43','#ca86fc','#f2b24f','#52d7ff'][s.curse];
 cycle(3,l=>{
   const x=(.25+.25*l)*w,y=(l===1?.395:.319)*h;
   const hot=l===s.gate,c=hot?hazard:gem[0];
   marker(a,[x,y],hot?58:41,c,3);
   for(const d of [-1,1])a.prop('war:spire',x+d*32,y,.67,c);
   a.glow(x,y,hot?74:32,c,21);
   if(hot)shot(a,boss,[x,y],hazard,.8,46,2);
   const tx=l===1?[x+106,y-41]:[x,y-64];
   banner(l,...tx,' · '+s.blight[l],c);
   const rows=people.filter(m=>m.lane===l);
   rows.forEach((m,i)=>{
     const [u,v]=blend([x,y],base,.174+i*.135);
     const q=[u+(i%2?23:-23),v];
     actor(m,...q,p?1.42:1.19,m.hurt?banners[0]:gem[m.kind],0,kits[m.kind]);
     if(!i||m.job===0)shot(a,q,[x,y],m.job===0?gold:c,.74,15);
   });
   // Clockwork guards approach down each cursed channel.
   cycle(3+s.blight[l],j=>{
     const t=Math.floor(j/3)*.15+.08;
     const [u,v]=blend([x,y],base,t);
     a.prop('war:ogre',u+25*(j%3-1),v,.73,hazard);
   });
   if(hot)shot(a,[x,y],base,hazard,.83,8,1.85);
 });
 a.prop('war:machine',...boss,p?1.73:1.29,hazard);
 a.glow(...boss,82,hazard,61);
 citadel(a,...base,gem[0],s.beacon);
 a.label(base[0],base[1]+37,'Beacon '+s.beacon,gem[0]);
 reserve();
}
function corners(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('grass','#527940');
 a.backdrop('campaigns',2,2,2,'transpose');
 const gates=[[.25,.202],[.744,.20],[.745,.696],[.235,.696]];
 const centre=[w*.501,h*.453],c=gem[s.type];
 a.prop('war:hydra',...centre,.96,c);
 marker(a,centre,84,c);
 a.label(centre[0],centre[1]+65,['Frost','Mortar','Sun'][s.type]+' counters',c);
 gates.forEach(([fx,fy],i)=>{
   const tint=banners[i],x=fx*w,y=fy*h,side=x>w/2?-1:1;
   const g=people.filter(m=>m.team===i);
   // Ownership, tower type and upgrade rank remain readable on the map.
   for(const d of [-1,1]){
     a.prop('war:spire',x+49*d,y,.86,tint);
     a.prop('flag',x+78*d,y,.85,tint);
   }
   a.prop('house',x,y,1.51,tint);
   a.prop('flag',x,y,.92,tint,57);
   const mills=Math.min(3,g.reduce((n,m)=>n+m.mills,0));
   cycle(mills,j=>a.prop('mill',x-side*w*.104,y+j*34,.79,gold));
   const labels=['Ruby','Azure','Jade','Violet'];
   a.label(x,y-64,labels[i]+' '+s.hp[i]+' · '+s.coins[i]+' ore',tint,p?19:15);
   const count=Math.min(13,s.waves[i]||5);
   cycle(count,j=>{
     const [u,v]=blend([x,y],centre,.46+Math.floor(j/2)*.057);
     const offset=j%2===1?1:-1;
     a.prop(['war:rat','war:ogre','war:bat'][s.type],u+offset*14,v+Math.sin(j)*10,
       .85,c,s.type===2?12:0,side>0?1:-1);
   });
   const aim=blend([x,y],centre,.485);
   formation(g,x-side*w*.026,y+h*.117,w*.26,h*.175,(m,u,v,k,j)=>{
     const gun=gem[m.kind],pt=[u+13*side*k,v+3];
     const kit=['war:spire','cannon','crystal'][m.kind];
     a.prop(kit,...pt,k*(.28+m.level*.028),gun);
     if(m.kind===s.type&&j%2===0)shot(a,pt,aim,gun,.67+(j%5)*.064,14,.94);
     actor(m,u,v,k*.89,tint,1,['war:sage','war:hawk','war:pike'][m.kind]);
   });
 });
}
function regiment(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('grass','#927846');
 if(p)a.backdrop('campaigns-tall',2,2,2,'cover');
 else a.backdrop('campaigns',2,2,1,'stretch');
 // Red and blue armies oppose each other across the valley. A full rank
 // of pikes and a mobile reserve form up behind each group of commanders.
 const xs=[w*.212,w*.512,w*.804];
 cycle(3,l=>{
   const x=xs[l],hue=s.hills[l]>=2?banners[0]:s.hills[l]<=-2?banners[1]:ivory;
   const prize=l===s.prize,base=h*(.51+s.hills[l]*.018);
   marker(a,[x,base],prize?51:36,prize?gold:hue);
   a.prop('flag',x,base,1.4,hue);
   a.label(x,base+24,['Pass','Mill','Ford'][l]+' '+s.hills[l]+(prize?' ×2':''),prize?gold:hue,p?20:15);
   for(const team of [0,1]){
     const side=team?1:-1,c=banners[team];
     const g=people.filter(m=>m.team===team&&m.lane===l);
     const front=base+side*h*.091;
     const dir=team?Math.PI:.02;
     const types=['war:pike','war:hawk','war:lancer'];
     const defaultTroop=g.length?g[0].kind:l;
     const dx=Math.min(20,w*.017);
     // Cavalry flank a compact shield wall. Missile ranks stay behind it.
     for(const d of [-1,1]){
       a.prop('flag',x+d*dx*6.24,front+side*25,.96,c);
       a.prop('cannon',x+d*dx*6.28,front+side*50,.64,c,1,dir);
       cycle(4,j=>a.prop('war:lancer',x+d*dx*(5.3-.75*(j%2)),front+side*23*Math.floor(j/2),.75,c,0,dir));
     }
     cycle(9,j=>{
       const u=x+(j-4)*dx;
       a.prop('war:pike',u,front,.68,c,0,dir);
       a.prop(types[defaultTroop],u+4,front+side*21,.7,c,0,dir);
       if(j%3===1){
         const q=[u+9,front],end=[u+dx*.9,base-side*16];
         shot(a,q,end,c,.75-(j%4)*.09,21,.68);
       }
     });
     formation(g,x,base+side*h*.228,w*.268,h*.166,(m,u,v,k)=>{
       actor(m,u,v,k,m.fatigue?'#c8c8b7':c,0,types[m.kind]);
       if(!m.fatigue&&m.kind===1)shot(a,[u,v],[u+8,front],ivory,.65,23,.6);
     });
     cycle(4,j=>{
       const u=x+(j-1.5)*w*.056,v=h*(.516+side*.378);
       a.prop(j%3?'tent':'flag',u,v+(j%2)*9,j%3?.78:1.1,c,0,dir);
       if(j===1)a.prop('torch',u+21,v,.59,gold);
     });
   }
 });
}
function raid(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('marble','#318a9e');
 if(p)a.backdrop('campaigns-tall',2,2,1,'cover');
 else a.backdrop('campaigns-bosses',2,2,1,'stretch');
 const boss=[w*.50,h*.282];
 const hue=['#ff6843','#43d4e9','#ffbc44','#af72ff'][s.attack];
 const wings=[[w*.276,h*.502],[w*.50,h*.734],[w*.724,h*.502]];
 const scale=p?2.16:1.61;
 a.prop('war:hydra',...boss,scale,hue);
 a.glow(...boss,107,hue,41);
 cycle(s.shield,(i,t)=>{
   const pos=polar(...boss,129,t);
   a.prop('crystal',...pos,.69,gem[0],10);
   a.glow(...pos,31,gem[0],27);
 });
 a.label(w*.262,h*.174,'Hydra '+s.hp+' · '+s.shield+' scales',ivory,p?21:16);
 wings.forEach(([x,y],l)=>{
   const marked=s.zone===l,c=marked?hue:'#3c8077';
   const g=people.filter(m=>m.lane===l);
   const r=Math.min(w*.118,Math.sqrt(g.length+5)*30);
   marker(a,[x,y],r,c);
   if(marked){
     a.glow(x,y,r*.92,hue,12);
     const head=[boss[0]+(l-1)*55*scale,boss[1]+8*scale];
     for(const d of [-1,1])a.line(...head,x+r*.86*d,y,3,hue,5);
     cycle(6,j=>{
       const [u,v]=blend(head,[x,y],.226+.105*j);
       const z=scale*80*(1-j*.166);
       a.glow(u,v,42,hue,z);
       a.ball(u,v,10-j,hue,z);
     });
   }
   const title=marked?['Claw','Converge','Shatter','Hex'][s.attack]:'Wing '+(l+1);
   a.label(x,y+Math.min(h*.13,r*.79),title+' · '+g.length,marked?hue:ivory,16);
   const cols=g.length>22?w*.221:w*.195;
   formation(g,x,y,cols,Math.max(h*.203,r*1.26),(m,u,v,k,j)=>{
     actor(m,u,v,k,m.life<4?banners[0]:gem[m.kind],0,['war:pike','war:sage','war:hawk'][m.kind]);
     if(m.heat)a.glow(u,v,32,'#ff653b',17);
     if(j%5===2)shot(a,[u,v],boss,gem[m.kind],.58,26,.93);
   });
 });
}
function horde(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('stone','#223a51');
 a.backdrop('campaigns',2,2,3,'transpose');
 const centre=p?[w*.573,h*.5]:[w*.5,h*.435];
 const docks=p?[[.57,.244],[.822,.50],[.57,.75],[.303,.50]]:[[.50,.22],[.75,.435],[.50,.707],[.25,.435]];
 const weapons=['Saw','Tesla','Comet'];
 docks.forEach(([fx,fy],l)=>{
   const x=w*fx,y=h*fy,c=gem[s.threats[l]],v=[x-centre[0],y-centre[1]];
   const g=people.filter(m=>m.lane===l);
   if(!g.length)a.prop('cannon',x,y,1,c);
   const count=21+s.packs[l]*3;
   cycle(count,i=>{
     const offset=(i%9-4)*21;
     const step=(p&&l%2?37:l%2?65:46)+Math.floor(i/9)*17;
     const u=x+Math.sign(v[0])*step*(l%2)+((l%2)?Math.sin(i)*11:offset);
     const vv=y+Math.sign(v[1])*step*(1-l%2)+((l%2)?offset:Math.sin(i)*11);
     const k=s.elite&&i===4?1.45:.65+(i%4)*.06;
     const avatar=['war:rat','war:bat','war:ogre'][s.threats[l]];
     a.prop(avatar,u,vv,k,c,avatar==='war:bat'?13:1,l*Math.PI/2);
     if(i%7===0&&i<21)shot(a,[x,y],[u,vv],c,.77,11,.88);
   });
   formation(g,x,y,l%2?w*.124:w*.178,l%2?h*.202:h*.137,(m,u,vv,k)=>{
     const hue=gem[m.weapon];
     actor(m,u,vv,k,hue,1,kits[m.weapon]);
     if(m.evolved)marker(a,[u,vv],21,hue);
     if(m.job===1)a.prop('crystal',u+17,vv,.33,hue,20);
   });
   a.label(x+(l%2?0:p?-119:108),y+(l%2?h*.131:h*.092),(l+1)+' · '+weapons[s.threats[l]]+' · '+s.packs[l],c,p?17:14);
 });
 a.prop('war:heart',...centre,1.18,gem[0]);
 marker(a,centre,72,gem[0]);
 a.label(centre[0],centre[1]+54,'Core '+s.hp,gem[0]);
}
function arena(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('earth','#c49468');
 if(p)a.backdrop('campaigns-tall',2,2,3,'cover');
 else a.backdrop('campaigns-bosses',2,2,2,'stretch');
 const docks=[[.485,.216],[.698,.36],[.728,.606],[.50,.748],[.276,.623],[.28,.366]].map(([u,v])=>[u*w,v*h]);
 const points=new Map();
 docks.forEach(([x,y],l)=>{
   const hot=l===s.storm,c=hot?banners[0]:gold;
   const g=people.concat(s.bots).filter(m=>m.lane===l);
   const tx=x+(l===0||l===3?96:l>3?-113:113),ty=y+(l===3?22:-8);
   a.prop('chest',tx,ty+.06*h,.89,c,1);
   if(hot){
     marker(a,[x,y],112,c);
     cycle(16,(i,t)=>{
       const [u,v]=polar(x,y,108,t);
       a.prop('crystal',u,v,.35+(i%3)*.056,c);
       a.glow(u,v,37,c,18);
     });
   }
   formation(g,x,y,w*.194,h*.184,(m,u,v,k)=>{
     points.set(m.number,[u,v]);
     const tint=m.streak>0?gold:m.life<7?banners[0]:gem[m.kind];
     if(m.bot)a.prop('war:lancer',u,v,k,tint);
     else actor(m,u,v,k,tint,1,['war:lancer','war:hawk','war:pike'][m.kind]);
     if(m.streak)a.ring(u,v,16*k,gold,2);
   });
   a.label(tx,ty,'D'+(l+1)+(hot?' · Storm':' · '+g.length),c);
 });
 for(const [source,victim] of s.blows.slice(-13)){
   const x=points.get(source),y=points.get(victim);
   if(!x||!y)continue;
   shot(a,x,y,source%2?banners[0]:gem[0],.73,18,.88);
 }
 const centre=[w*.5,h*.468];
 a.prop('war:spire',...centre,.88,gold);
 a.label(centre[0],centre[1]+32,'Bounty ×'+Math.max(0,...people.concat(s.bots).map(m=>m.streak)),gold);
}
// The checker is painted into the glade. Align ranks to the actual 64 stones
// and rotate the whole glade with the viewport to keep all eight files.
function battler(a,s){
 const {w,h,p,actor,people}=layout(a,s);
 a.ground('grass','#526333');
 a.backdrop('campaigns-glade',1,1,0,'transpose');
 const dx=w*(p?.874:.492)/8,dy=h*(p?.492:.874)/8,x=w*(p?.506:.5),y=h*(p?.50:.493);
 const unit=(i,enemy)=>[x+(i%8-3.5)*dx,y+(enemy?-1:1)*(.5+Math.floor(i/8))*dy];
 const armies=[s.roster,s.foes];
 const byType=['war:pike','war:hawk','war:sage','war:spark'];
 const fronts=[];
 for(const [side,army] of armies.entries()){
   const enemy=side===1;
   // Melee in the vanguard, marksmen and healers behind. Each figure
   // displays its actual star count, team ring and strength bar.
   let front=0,rear=0;
   const order=[3,4,2,5,1,6,0,7];
   army.forEach(({kind,stars,hp},i)=>{
     const row=kind===0||kind===3?0:1;
     const rank=row?rear++:front++;
     const [u,v]=unit(order[rank%8]+8*(row+2*Math.floor(rank/8)),enemy);
     const c=enemy?'#ed6659':gem[kind];
     const k=(1.56+.22*stars)*(p?1.18:1);
     if(!i)fronts.push([u,v]);
     a.ring(u,v,dx*.32,enemy?banners[0]:gem[0],1,2);
     a.prop(byType[kind],u,v,k,c,1,enemy?-.66:.68);
     const health=Math.min(.91,.24+hp*.04),d=dx*.61;
     a.box(u,v+dy*.249,d,5,3,basalt,2);
     a.box(u-d*(1-health)*.5,v+dy*.249,d*health,4,2,enemy?banners[0]:banners[2],5);
     cycle(stars,n=>a.ball(u+(n-(stars-1)/2)*11,v+dy*.357,4,gold,4));
     if(!enemy&&s.forge[kind])a.glow(u,v,dx*.54,c,46);
   });
 }
 if(fronts.length===2){
   shot(a,...fronts,gem[0],.61,26,1.38);
   shot(a,fronts[1],fronts[0],banners[0],.59,39,1.26);
 }
 const pos=p?[[.275,.148],[.725,.148],[.275,.842],[.725,.842]]:[[.12,.29],[.88,.29],[.12,.73],[.88,.73]];
 pos.forEach(([fx,fy],i)=>{
   const u=fx*w,v=fy*h,c=gem[i];
   const g=people.filter(m=>m.kind===i);
   a.prop('forge',u,v-48,1.04,c);
   a.prop('chest',u-44,v-53,.70,gold);
   a.prop('barrel',u+46,v-48,.65,gold);
   a.label(u,v-92,['Bastion','Hawk','Sage','Spark'][i]+' '+s.army[i]+' · +'+s.forge[i],c,p?19:15);
   formation(g,u,v+39,p?w*.375:w*.209,p?h*.123:h*.251,(m,q,r,k)=>actor(m,q,r,k*.86,c,0,'miner'));
 });
 const note=s.last?(s.last.won?'Victory ':'Defeat ')+s.last.left+' : '+s.last.right:'Draft together';
 a.label(x,y-3.42*dy,note,gold,18);
 a.label(x,y+3.31*dy,'Guild '+s.wins+'/8',gem[0],18);
}
export const scenes={aram,rift,doom,corners,regiment,raid,horde,arena,battler};
