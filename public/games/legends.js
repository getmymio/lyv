import {climber} from './climb-map.js';

function monster(a,x,y,kind,tint,size,meta){
 const radius=size*.48;
 a.glow(x,y,radius*1.5,tint,7);
 a.ring(x,y,radius,tint,3,1.5);
 a.prop('dungeon:'+kind,x,y+size*.28,size,'#cf794f',3,0,meta);
}
const classes=['Warden','Seeker','Mender','Ranger'];
const abilities=['Shield bash','Snare','Bloom','Volley'];
const tones=['#ffb85e','#7affde','#df9bff','#99d5ff'];
const gold='#ffce72',aqua='#92efd2',red='#ff825b';
const runes={sun:{name:'Sun',color:'#ffe27b'},moon:{name:'Moon',color:'#9feaff'}};
// Leave an open centre for the monster. Seats retain their place as long
// as the same party holds a room, even when their orders change.
function formation(x,y,tall,party){
 const count=party.length;
 if(count<=5){
   const side=tall?111:139,front=tall?111:104;
   const poses=[];
   if(count%2)poses.push([0,tall?158:90]);
   if(count>=3)poses.push([-side,6],[side,6]);
   if(count===2||count>=4)poses.push([-front,tall?158:89],[front,tall?158:89]);
   return party.map((m,i)=>[m,x+poses[i][0],y+poses[i][1],tall?2.25:1.58]);
 }
 // Keep the last rank centred. Distribute surplus seats among the ranks
 // so a 13th adventurer never ends up alone over an entrance.
 const rows=tall?Math.ceil(Math.sqrt(count-2)):Math.ceil(count/Math.ceil(Math.sqrt(count*1.95)));
 const cols=Math.ceil(count/rows);
 const dx=Math.min(tall?106:78,(tall?352:438)/cols),dy=Math.min(tall?128:76,(tall?296:136)/rows);
 const sideTag=dy<(tall?98:72);
 const scale=Math.min(tall?1.75:1.31,dx/(sideTag?56:38),dy/(sideTag?52:65));
 return party.map((m,j)=>{
   const row=Math.floor(j*rows/count);
   const first=Math.ceil(row*count/rows),width=Math.ceil((row+1)*count/rows)-first;
   const u=x+dx*(j-first-(width-1)/2);
   return [m,u,y+(tall?108:68)+dy*(row-(rows-1)/2),scale,sideTag?dx*(u>x?-.4:.4):0];
 });
}
function adventurer(a,m,u,v,k,focus,target,threat,turn,badge){
 const {n,action,job,hp,stance,path}=m,c=tones[job],skill=action==='skill';
 const flare=runes[m.flare],carried=runes[m.rune];
 const ink=stance==='bold'?red:stance==='safe'?'#8cddff':'#f2deac';
 if(n===focus||stance!=='steady')a.ring(u,v,17*k,n===focus?gold:ink,2,n===focus?2.6:1.3);
 if(action==='break'){
   a.ring(u,v,20*k,'#e199ff',4,3);
   a.glow(u,v,39,'#e199ff',14);
 }
 if((action==='guard'||skill&&job===0)&&!m.casting){
   a.ring(u,v,20*k,'#73caff',3,2.5);a.glow(u,v,35,'#57aaff',14);
 }
 if(action==='dodge')for(const d of [-1,1])a.line(u-12*k,v+d*5,u-23*k,v+7+d*5,2,'#caeeff',8);
 if(threat&&(action==='cast'||skill&&job!==2||action==='revenge'||action==='break')){
   a.line(u,v,...target,1.6,action==='cast'?gold:c,19);
 }
 if(flare&&threat)a.line(u,v,...target,3,flare.color,19);
 if(action==='heal'||action==='revive'||skill&&job===2){
   a.glow(u+14*k,v,23,'#6ff6b9',32);
   for(const [b,d] of [[3,13],[17,3]])a.box(u+15*k,v,b,d,2,'#83ffc9',27*k);
 }
 if(action==='search'||action==='give'||action==='forge'){
   a.prop('dungeon:crystal',u+15*k,v,11*k,gold,18*k);a.glow(u+15*k,v,12,gold,26*k);
 }
 const kit='dungeon:'+classes[job].toLowerCase()+':'+path+(u<target[0]?':right':'');
 a.actor(n,u,v,hp?k:k*.82,hp?c:'#697278',kit,0,{turn,slot:m.slot,job,
   action,badge,ally:m.ally,down:!hp,hurt:m.hurt||0,blocked:m.blocked||0,healed:m.healed||0,
   revived:!!m.revived,dealt:m.dealt||0,threat,target,rune:m.rune,flare:m.flare,foundRune:m.foundRune});
 if(!hp){
   a.ring(u,v,14*k,'#ff3548',2,3);
   a.label(u,v+13,'Down',red,12);return;
 }
 const w=22*k,bar=v+8*k;
 if(carried){
   a.box(u-w/2-5,bar+1,6,6,1,carried.color,4,Math.PI/4);
   a.glow(u-w/2-5,bar+1,8,carried.color,5);
 }
 a.box(u,bar,w+2,5,1,'#291e31',3);
 a.box(u-(10-hp)*w/20,bar,w*hp/10,3.5,1,hp<=3?red:'#90f384',5);
 for(let i=0;i<3;i++)a.box(u+(i-1)*w/3,bar+4,w*.29,2.6,1,i<m.focus?'#79dbff':'#32334a',4);
}
// Each landing has its own pair of maps. A floor change is committed
// visually only after the last strike and portal animation have played.
const landings=['','ivy','frost','archive','ember','star'];
function dungeon(a,state){
 const {w,h,portrait:tall}=state.viewport;
 // Keep the struck guardian on stage through impact, even when a third
 // seal already opened the next floor on the server.
 const replay=state.present&&state.combat?.turn===state.t?state.combat:null;
 const outcomes=new Map(replay?.units.map(u=>[u.n,u]));
 const s=replay?{...state,floor:replay.floor,boss:replay.boss,dragon:replay.dragon,enraged:replay.enraged,
    rooms:state.rooms.map((r,i)=>({...r,...replay.rooms[i]})),
    units:state.units.map(m=>({...m,...outcomes.get(m.n),casting:true}))}:state;
 const victory=state.outcome==='won'&&!replay;
 const places=[];
 a.encounter({floor:s.floor,turn:s.t,combat:replay,rooms:places,boss:s.boss,won:state.outcome==='won',victory,
    portal:replay&&!replay.boss&&(state.floor!==replay.floor||state.boss)});
 a.ground('stone','#182331');
 const map=landings[s.floor-1],suffix=tall?'-tall':'';
 a.backdrop(map||tall?'four-vaults-'+(map||'torch')+suffix+'.webp':'four-vaults');
 const cx=w/2,cy=h*(tall?.5:.49);
 for(let i=0;i<4;i++){
   const r=s.rooms[i],left=i%2===0,upper=i<2;
   // In portrait the portal is the origin of an equal 2 × 2 grid.
   const x=tall?cx+(left?-1:1)*w/4:w*(left?.263:.733);
   const y=tall?cy+(upper?-1:1)*h/4:h*(upper?.251:.738);
   const party=s.units.filter(m=>m.slot===i).sort((a,b)=>a.n-b.n);
   const threat=r.hp&&!s.boss,hit=r.intent,sign=left?-1:1;
   const danger=replay?r.attack>=4:hit.hit>=4,tint=victory?aqua:danger?red:hit.hit?gold:aqua;
   const bx=x,by=y-(tall?103:party.length>5?46:9),head=y-(tall?264:114);
   const name=(i+1)+'  '+r.name+'  ·  '+(threat?r.enemy+' '+r.hp+' HP':victory?'Clear':s.boss?'Dragon':'Clear');
   const forecast=hit.name+(hit.hit?' '+hit.hit:'')+(hit.drain?'  −1 focus':hit.armor?'  −3 strike':'');
   const result=r.cleared?'Seal broken':r.blocked?'Interrupted':r.attack?'Return hit '+r.attack:r.searched?'Cache opened':'Safe';
   const hint=replay?(r.hit?'−'+Math.round(r.hit*10)/10+' HP  /  ':'')+result:victory?'Safe':(s.boss?'':r.prize+(threat?'  /  ':''))+(s.boss||threat?forecast:'')+(r.mark&&(threat||s.boss)?'  +2 mark':'');
   // Allow long status combinations such as a marked, draining Wraith.
   const titleWidth=15*(name.length*.57+1.1);
   const hintSize=Math.min(tall?17:13,(tall?362:538-titleWidth)/(hint.length*.57+1.1));
   const hintWidth=hintSize*(hint.length*.57+1.1);
   const centre=tall?x:left?w*.252:w*.748;
   a.label(tall?x:centre-(hintWidth+8)/2,head,name,threat||s.boss?gold:aqua,tall?Math.min(20,370/(name.length*.57+1.1)):15,tall?374:0);
   a.label(tall?x:centre+(titleWidth+8)/2,tall?head+37:head,hint,tint,hintSize,tall?364:0);
   if(threat){
     monster(a,bx,by,r.enemy,tint,tall?102:party.length>5?56:77,{index:i,danger,dead:!!r.cleared,hit:r.hit??0,attack:r.attack??0,blocked:!!r.blocked});
     if(danger){
       a.ring(bx,by,52,'#e94e24',7,1.5);
       for(let j=0;j<8;j++){
         const f=j*Math.PI*.25+.25;
         a.glow(bx+51*Math.cos(f),by+41*Math.sin(f),14,'#ff5325',10);
       }
     }
   }else{
     a.ring(bx,by,32,tint,3,2);
     a.prop('dungeon:crystal',bx,by+13,tall?75:52,tint,3,0,{index:i});a.glow(bx,by,53,tint,23);
   }
   const chestX=x-sign*(tall?118:77),chestY=y-(tall?123:45);
   places.push({x:bx,y:by,chestX,chestY});
   if(r.cache&&!s.boss){
     const rune=runes[r.rune];
     a.prop(r.cache===2?'dungeon:chest':'dungeon:loot',chestX,chestY,tall?55:38,gold,2,0,{index:i,open:!!r.searched,rune:r.rune});
     a.glow(chestX,chestY,24,rune?.color??'#ffb848',12);
     if(rune)a.label(chestX,chestY-(tall?64:41),rune.name,rune.color,tall?18:13);
   }
   const lineup=formation(x,y,tall,party);
   for(const [m,u,v,k,badge] of lineup){
     const receiver=m.ally&&lineup.find(([p])=>p.n===m.ally);
     if(receiver)a.line(u,v,receiver[1],receiver[2],1.6,m.action==='give'?gold:aqua,14);
     adventurer(a,m,u,v,k,s.focus,s.boss?[cx,cy]:[bx,by],threat||s.boss,s.t,badge);
   }
 }
 const active=s.rooms.filter(r=>!r.hp).length;
 if(s.boss&&!victory){
   monster(a,cx,cy,'Dragon',red,tall?186:144,{index:4,danger:true,enraged:s.enraged,dead:state.outcome==='won',
     hit:s.rooms.reduce((n,r)=>n+(r.hit||0),0),attack:Math.max(...s.rooms.map(r=>r.attack||0)),blocked:s.rooms.some(r=>r.blocked)});
   a.label(cx,cy+(tall?68:55),(s.enraged?'Fury · ':'')+s.dragon+' HP',red,18);
 }
 else {
   a.prop('dungeon:portal',cx,cy+31,tall?121:91,gold,1);
   for(let j=0;j<3;j++){
     const angle=Math.PI*(j*.66667-1/2);
     const u=cx+42*Math.cos(angle),v=cy+35*Math.sin(angle);
     if(j<active)a.prop('dungeon:crystal',u,v,26,aqua,4);
     if(j<active)a.glow(u,v,31,'#3df7d3',24);
   }
   a.ring(cx,cy,41,active>1?gold:'#975e34',4,2);
   a.glow(cx,cy,33+active*19,'#df8936',16);
   a.label(cx,cy+(tall?50:37),victory?'Victory':active+'/3',gold,15);
 }
 const m=s.units.find(m=>m.n===s.focus);
 if(m){
   const status='#'+m.n+'  '+classes[m.job]+'  L'+m.level+'  ·  '+m.hp+' HP  ·  '+m.focus+' focus  ·  '+m.loot+' relic'+(m.loot===1?'':'s');
   const ready=m.hp&&runes[m.rune],art=m.hp?(ready?ready.name+' !flare':abilities[m.job]):'!rally or !revenge';
   const build=[art,m.stance,m.gear||'no gear',m.path!=='base'?m.path:'',m.effect].filter(Boolean).join('  ·  ');
   if(tall){
     // Keep the central gate free even with the dragon's wings extended.
     const left=['#'+m.n+'  '+classes[m.job]+'  L'+m.level,m.hp+' HP · '+m.focus+' focus · '+m.loot+' relic'+(m.loot===1?'':'s')];
     const right=[art+' · '+m.stance,
       [m.gear||'No gear',m.path!=='base'?m.path:'',m.effect].filter(Boolean).join(' · ')];
     for(let i=0;i<2;i++){
       const size=Math.min(i?18:20,314/(Math.max(left[i].length,right[i].length)*.57+1.1));
       a.label(w*.2,cy-19+38*i,left[i],tones[m.job],size,316);
       a.label(w*.8,cy-19+38*i,right[i],i?gold:ready?.color??gold,size,316);
     }
   }else{
     a.label(w*.24,cy,status,tones[m.job],14);
     a.label(w*.76,cy,build,ready?.color??gold,14);
   }
 }
}
export const scenes={climber,dungeon};
