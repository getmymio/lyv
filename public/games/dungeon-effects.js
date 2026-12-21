import * as T from '../vendor/three/three.core.min.js';
import {sin,cos,pitch} from './atlas.js';

const gold='#ffb540',mint='#51ffc3',frost='#55caff',fire='#ff5a16';
const palette=[gold,mint,'#f296ff',frost];
const enemies={Arachnid:'#e45dce',Golem:'#ff8631',Wyrm:fire,Wraith:'#51faff',Dragon:fire};
const {PI,cos:C,sin:S}=Math;
const between=(f,lo,hi)=>f>=lo&&f<=hi;
const ease=T.MathUtils.smoothstep;
const runeTint=kind=>kind==='moon'?'#65dfff':'#ffab21';
function sunburst(){
 const s=new T.Shape();
 for(let i=0;i<16;i++){
   const a=i*PI/8,r=i%2?.43:i%4?.79:1;
   if(i)s.lineTo(C(a)*r,S(a)*r);else s.moveTo(r,0);
 }
 s.closePath();
 return new T.ShapeGeometry(s);
}
function crescent(){
 const s=new T.Shape();
 s.moveTo(.39,.94);
 s.bezierCurveTo(-1.48,1.06,-1.05,-1.69,.86,-.6);
 s.bezierCurveTo(-.14,-.8,-.44,.52,.39,.94);
 return new T.ShapeGeometry(s);
}

// A few shared buffers bound the cost of even a very crowded fight.
export function spellEffects(scene,disk){
 const transform=new T.Object3D(),color=new T.Color();
 const pools=[];
 function batch(shape,limit,options={}){
   const mat=new T.MeshBasicMaterial({transparent:true,depthWrite:false,blending:T.AdditiveBlending,
     toneMapped:false,...options});
   const mesh=new T.InstancedMesh(shape,mat,limit);
   mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=10;
   mesh.setColorAt(0,color);
   mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
   scene.add(mesh);pools.push(mesh);
   return mesh;
 }
 const sparks=batch(new T.OctahedronGeometry(1),850);
 const lights=batch(new T.PlaneGeometry(),190,{map:disk,opacity:.82});
 const loops=batch(new T.RingGeometry(.953,1,64),110,{opacity:.79,side:T.DoubleSide});
 const guards=batch(new T.SphereGeometry(1,24,10,0,2*PI,0,PI*.51),80,{opacity:.16});
 const sun=batch(sunburst(),64),moon=batch(crescent(),64);
 const grip=new T.Vector3(),impacts=new Uint8Array(5);
 let halfW,halfH,info,t;
 // A location in board space plus elevation. Preserve the on-screen
 // anchor when lifting sparks above a creature's head or out of a chest.
 function place(pool,x,y,z,r,c,spin=0,brightness=1,stretch=1){
   if(pool.count>=pool.instanceMatrix.count||!(r>.03))return;
   transform.position.set(x-halfW,z,(y-halfH+cos*z)/sin);
   if(pool===loops)transform.rotation.set(-Math.PI/2,0,spin);
   else if(pool===guards)transform.rotation.set(0,spin,0);
   else if(pool===sparks)transform.rotation.set(spin,spin*.42,spin*.36);
   else transform.rotation.set(-pitch,0,spin);
   transform.scale.set(r,r*stretch,r);
   transform.updateMatrix();
   const j=pool.count++;
   pool.setMatrixAt(j,transform.matrix);
   pool.setColorAt(j,color.set(c).multiplyScalar(brightness));
 }
 function sigil(kind,x,y,r,phase){
   const solar=kind==='sun',tint=runeTint(kind);
   place(lights,x,y,95,r*4,tint,0,.48);
   place(solar?sun:moon,x,y,96,r,tint,phase);
   place(sparks,x+(solar?0:r*.41),y-(solar?0:r*.14),97,r*.3,'#fffbe6',phase);
 }
 function burst(x,y,r,c,phase,count=10){
   if(!between(phase,0,1))return;
   const f=1-phase,dist=r*(1-f*f);
   place(lights,x,y,75,r*2*f,c);
   for(let j=0;j<count;j++){
     const a=j*2.39996,s=dist*(.6+.4*S(j*37)**2);
     const rise=r*phase*(1.6-phase*1.8);
     place(sparks,x+C(a)*s,y+S(a)*s*.87-rise,58+rise,(1+(j%3))*f,j%3?c:'#fff3ab',a+phase*4);
   }
 }
 function missile(ax,ay,bx,by,f,c,r=3,arc=16){
   if(!between(f,0,1.33))return;
   for(let j=0;j<10;j++){
     const u=f-j*.034;
     if(!between(u,0,1))continue;
     const rise=S(u*PI)*arc;
     const x=ax+(bx-ax)*u,y=ay+(by-ay)*u-rise;
     if(j%3===0)place(lights,x,y,68+rise,r*(7-j*.59),c,0,.65);
     place(sparks,x,y,70+rise,r*(1-j*.084),j===0?'#fffbe1':c,u*5+j);
   }
 }
 function prop({kind,x,y,size,ctx,index},time){
   const center=y-size*.44,wave=time*2.65+index;
   if(kind==='portal'){
     const gate=info.portal&&t<=1.6?ease(t,.84,1.39):0;
     const c=info.victory?mint:gold;
     for(let j=0;j<25;j++){
       const f=(time*.43+j/25)%1,a=wave+j*2.39996,d=(.1+.18*f+gate*.29)*size;
       place(sparks,x+C(a)*d*.78,center+S(a)*d,86,1.8*S(PI*f),c,a);
     }
     place(lights,x,center,82,size*(.52+.09*S(wave)+gate*1.46),c);
     if(gate)place(loops,x,y-15,9,size*gate*.87,c,0,1-gate*.52);
     return;
   }
   if(kind==='crystal'||kind==='loot'||kind==='chest'){
     const c=ctx.rune?runeTint(ctx.rune):kind==='crystal'?mint:gold;
     const pulse=.5+.5*S(wave);
     place(lights,x,center,54,size*(.4+pulse*.51),c,0,.34+pulse*.25);
     const glint=time*.9+index;
     place(sparks,x+C(glint)*size*.23,center-size*.16*S(glint),52,pulse*1.6,c,glint);
     if(ctx.rune){
       const facing=index%2?1:-1; // Keep the glyph on the monster side of the lid, away from nameplates.
       sigil(ctx.rune,x+facing*size*.37,center-size*(.07+pulse*.06),size*.27,.18*S(wave));
     }
     if(ctx.open)burst(x,center,size*.85,c,(t-.46)/.72,16);
     return;
   }
   const c=enemies[kind];
   const beat=.5+.5*S(wave);
   if(ctx.enraged&&!ctx.dead){
     // Rising cinders on both wings warn of the paired Infernos.
     for(let j=0;j<16;j++){
       const f=(time*.85+j*.43)%1,dx=(j%2?1:-1)*(.18+.21*S(1.31*j)**2);
       place(sparks,x+dx*size,center-size*(.36*f-.09),112,2.8*S(PI*f),j%3?fire:gold,f*4);
     }
     place(lights,x,center,106,size*(.48+.22*beat),fire,0,.59);
   }
   if(ctx.danger||kind==='Wraith'){
     const eye=kind==='Dragon'?.19:kind==='Wyrm'?-.25:0;
     place(lights,x+size*eye,center-size*.038,104,size*(.1+beat*.16),c);
   }
   if(ctx.hit)burst(x,center,size*(ctx.dead?.82:.49),ctx.dead?gold:c,(t-.65)/(ctx.dead?.93:.46),ctx.dead?26:11);
   if(ctx.attack&&between(t,.89,1.55)){
     const f=(t-.89)/.66;
     place(loops,x,y-size*.21,5,size*(.2+f*.95),c,0,1-f);
     place(lights,x,center,107,size*.89*S(PI*f),c,0,.65);
   }
 }
 // Use the same turn clock as the rig. Each caster emits a shot, but a
 // guardian receives at most one impact of each shape, even with 50 players.
 function flare(p,kind,u,v){
   const solar=kind==='sun',tint=runeTint(kind);
   const index=info.boss?4:p.ctx.slot,bit=solar?1:2;
   if(between(t,.13,.72)){
     p.mesh.skeleton.bones[6].getWorldPosition(grip);
     const x=grip.x+halfW,y=grip.z*sin-grip.y*cos+halfH;
     const charge=ease(t,.13,.38)*(1-ease(t,.39,.47));
     const r=Math.min(15,p.size*.25);
     if(charge)sigil(kind,x,y,r*charge,t*1.83);
     const f=(t-.39)/.29;
     if(f>0){
       missile(x,y,u,v,f,tint,r*.36,solar?37:11);
       if(f<1){
         const bend=S(PI*f);
         sigil(kind,x+(u-x)*f,y+(v-y)*f-bend*(solar?37:11),r*(1-.65*ease(f,.7,1)),f*(solar?2:-1));
       }
     }
   }
   if(!solar&&between(t,.56,1.5)){
     const shield=ease(t,.56,.82)*(1-ease(t,1.18,1.5));
     place(guards,p.px,p.py-p.size*.46,74,p.size*.61,tint,t,shield);
   }
   if(!between(t,.68,1.35)||impacts[index]&bit)return;
   impacts[index]|=bit;
   const f=(t-.68)/.67,size=info.boss?47:halfW===450?36:28;
   const impact=ease(f,0,.06)*(1-ease(f,.08,.54));
   if(impact)sigil(kind,u,v,size*impact,solar?.38:-.28);
   burst(u,v,size*1.74,tint,f,16);
   // Sunfire erupts in a crown of lances. Moonlight sweeps two cold
   // sickles around its target before the shield absorbs the counter.
   if(solar){
     for(let j=-3;j<=3;j++){
       const h=1-Math.abs(j)*.13;
       place(sparks,u+size*j*.38,v-size*f*1.84*h,96,4*S(PI*f),j%2?fire:gold,j*.17,1,5*h);
     }
   }else{
     for(let i=-1;i<=1;i+=2)place(moon,u+i*size*(.6+f*.84),v-size*f*.84,94,size*.8*(1-f),tint,i*.5+(i===1?PI:0));
   }
 }
 function hero(p,all){
   const {action,job,slot,target,dealt,revived,blocked,hurt}=p.ctx;
   const x=p.px,y=p.py-p.size*.46,[u,v]=target;
   const skill=action==='skill',ally=all.get(p.ctx.ally);
   const hit=info.combat.rooms[slot],room=info.rooms[slot];
   const c=action==='break'?'#df8ffe':action==='cast'?gold:palette[job];
   if(action==='flare'&&p.ctx.flare)flare(p,p.ctx.flare,u,v-12);
   else if(dealt||action==='break'){
     const spread=skill&&job===3?1:0;
     for(let i=-spread;i<=spread;i++)missile(x,y,u+i*11,v-12,(t-.43)/.25,c,skill?3.2:2.7,11+i*14);
   }
   if((action==='guard'||action==='rally'||blocked||skill&&job===0)&&between(t,.25,1.52)){
     const fade=ease(t,.25,.5)*(1-ease(t,1.24,1.52)),r=p.size*.52;
     place(guards,x,y,57,r,frost,t,fade);
     place(loops,x,p.py-3,8,r,frost,0,fade*.58);
     if(blocked)burst(x,y,26,frost,(t-1.06)/.42);
   }
   if(action==='give'||action==='revive'||action==='heal'){
     const destX=ally?.px??x,destY=ally?ally.py-ally.size*.46:y;
     if(ally)missile(x,y,destX,destY,(t-.26)/.4,action==='give'?gold:mint,4);
     burst(destX,destY,25,action==='give'?gold:mint,(t-.63)/.66);
   }
   if(skill&&job===2&&between(t,.36,1.09)){
     const f=(t-.36)/.73;
     place(loops,x,p.py,5,15+79*f,mint,0,1-f);
     burst(x,y,46,mint,f);
   }
   if(action==='search'){
     const f=(t-.48)/.55,found=p.ctx.foundRune;
     missile(room.chestX,room.chestY-17,x,y,f,found?runeTint(found):gold,4,34);
     if(found&&between(f,.92,1.78))sigil(found,x,y,15*S(PI*(f-.92)/.86),0);
   }
   if(action==='forge')burst(x,y,31,gold,(t-.48)/.53,15);
   if(revived)burst(x,y,35,mint,(t-.27)/.65);
   if(action&&hit.attack){
     const enemyColor=enemies[info.boss?'Dragon':hit.enemy];
     missile(u,v-13,p.x,p.y-p.size*.42,(t-.95)/.23,enemyColor,hit.attack>=4?4:2.5,7);
   }
   if(hurt)burst(x,y,18,fire,(t-1.14)/.4,7);
 }
 return {
   begin(plan,phase){
     halfW=plan.w/2;halfH=plan.h/2;info=plan.encounter;t=phase;
     impacts.fill(0);
     for(const mesh of pools)mesh.count=0;
   },
   prop,hero,
   end(){
     for(const m of pools)if(m.count){m.instanceMatrix.needsUpdate=true;m.instanceColor.needsUpdate=true;}
   },
   dispose(){
     for(const m of pools){m.removeFromParent();m.dispose();m.geometry.dispose();m.material.dispose();}
   }
 };
}
