import * as T from '../vendor/three/three.core.min.js';
import {sin,cos,pitch} from './atlas.js';

const gold='#ffb540',mint='#51ffc3',frost='#55caff',fire='#ff5a16';
const palette=[gold,mint,'#f296ff',frost];
const enemies={Arachnid:'#e45dce',Golem:'#ff8631',Wyrm:fire,Wraith:'#51faff',Dragon:fire};
const {PI,cos:C,sin:S}=Math;
const between=(f,lo,hi)=>f>=lo&&f<=hi;
const ease=T.MathUtils.smoothstep;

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
 let halfW,halfH,info,t;
 // A location in board space plus elevation. Preserve the on-screen
 // anchor when lifting sparks above a creature's head or out of a chest.
 function place(pool,x,y,z,r,c,spin=0,brightness=1){
   if(pool.count>=pool.instanceMatrix.count||!(r>.03))return;
   transform.position.set(x-halfW,z,(y-halfH+cos*z)/sin);
   if(pool===loops)transform.rotation.set(-Math.PI/2,0,spin);
   else if(pool===guards)transform.rotation.set(0,spin,0);
   else if(pool===sparks)transform.rotation.set(spin,spin*.42,spin*.36);
   else transform.rotation.set(-pitch,0,0);
   transform.scale.setScalar(r);
   transform.updateMatrix();
   const j=pool.count++;
   pool.setMatrixAt(j,transform.matrix);
   pool.setColorAt(j,color.set(c).multiplyScalar(brightness));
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
     const c=kind==='crystal'?mint:gold;
     const pulse=.5+.5*S(wave);
     place(lights,x,center,54,size*(.4+pulse*.51),c,0,.34+pulse*.25);
     const glint=time*.9+index;
     place(sparks,x+C(glint)*size*.23,center-size*.16*S(glint),52,pulse*1.6,c,glint);
     if(ctx.open)burst(x,center,size*.85,gold,(t-.46)/.72,16);
     return;
   }
   const c=enemies[kind];
   const beat=.5+.5*S(wave);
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
 function hero(p,all){
   const {action,job,slot,target,dealt,revived,blocked,hurt}=p.ctx;
   const x=p.px,y=p.py-p.size*.46,[u,v]=target;
   const skill=action==='skill',ally=all.get(p.ctx.ally);
   const hit=info.combat.rooms[slot],room=info.rooms[slot];
   const c=action==='break'?'#df8ffe':action==='cast'?gold:palette[job];
   if(dealt||action==='break'){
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
   if(action==='search')missile(room.chestX,room.chestY-17,x,y,(t-.48)/.55,gold,4,34);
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
