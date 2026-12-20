import * as T from '../vendor/three/three.core.min.js';
import {sin,pitch} from './atlas.js';
import {heroHeight} from './dungeon-frames.js';
import {dungeonModels} from './dungeon-heroes.js';
import {rigLibrary} from './dungeon-rig.js';
import {spellEffects} from './dungeon-effects.js';

const ease=T.MathUtils.smoothstep;
const pulse=(t,start,peak,end)=>ease(t,start,peak)*(1-ease(t,peak,end));

// A stable object per seat or object slot. Only a different outfit or
// creature replaces the skeleton. New chat snapshots never restart a clip.
export function dungeonStage(scene,party,vault,disk,shade){
 const library=rigLibrary(dungeonModels(party,vault));
 const fx=spellEffects(scene,disk);
 const floorShadow=new T.PlaneGeometry();
 const actors=new Map(),heroes=new Map(),pool=new Set();
 let plan,turn=-1,start=-Infinity,w,h,present=false;
 function obtain(id,key){
   const canonical=key.replace(/:right$/,'');
   let obj=actors.get(id);
   if(obj&&obj.key!==canonical){
     obj.dispose();
     obj=null;
   }
   if(!obj){
     const rig=library.create(canonical);
     const shadow=new T.Mesh(floorShadow,shade);
     shadow.rotation.x=-Math.PI/2;shadow.renderOrder=7;
     scene.add(shadow,rig.mesh);
     obj={...rig,shadow,key:canonical,dispose(){rig.dispose();shadow.removeFromParent();}};
     actors.set(id,obj);
   }
   pool.delete(id);
   return obj;
 }
 function update(next,clock){
   const resize=w!==next.w||h!==next.h;
   plan=next;w=plan.w;h=plan.h;
   const state=plan.encounter;
   present=!!state.combat;
   if(state.turn!==turn){
     turn=state.turn;
     start=present?clock:-Infinity;
   }
   for(const id of actors.keys())pool.add(id);
   heroes.clear();
   for(const unit of plan.units){
     const {n,x,y,kit,k,motion}=unit;
     const obj=obtain(n,kit);
     if(resize||x!==obj.x||y!==obj.y){
       const moving=!resize&&obj.x!==undefined;
       obj.fromX=moving?obj.px??obj.x:x;
       obj.fromY=moving?obj.py??obj.y:y;
       obj.moveStart=moving?clock:-Infinity;
       obj.duration=present?.4:.65;
     }
     Object.assign(obj,{n,x,y,size:k*heroHeight,flip:kit.endsWith(':right')?-1:1,ctx:{...motion,n}});
     heroes.set(n,obj);
   }
   let serial=0;
   for(const m of plan.marks)if(m.type?.startsWith('dungeon:')){
     const kind=m.type.slice(8);
     const id=m.meta?'room'+m.meta.index+':'+kind:'prop'+serial++;
     const obj=obtain(id,m.type);
     Object.assign(obj,{x:m.x,y:m.y,z:m.z,size:m.k,kind,ctx:{...m.meta},index:m.meta?.index??serial});
   }
   for(const id of pool){actors.get(id).dispose();actors.delete(id)}
   pool.clear();
 }
 function heroPosition(obj,time,frozen){
   const ctx=obj.ctx,{target,action,phase:t}=ctx;
   const elapsed=time-obj.moveStart;
   const f=ctx.travel=frozen?1:Math.min(1,elapsed/obj.duration);
   const u=ease(f,0,1),dx=target[0]-obj.x,dy=target[1]-obj.y;
   const reach=action==='dodge'?-pulse(t,.8,1.09,1.47)*.31:
     (action==='strike'||action==='revenge'||action==='skill')&&ctx.threat?
     pulse(t,.26,.55,.93)*(ctx.job<=1?.41:.12):0;
   const shift=obj.size*reach/Math.max(1,Math.hypot(dx,dy));
   obj.px=obj.fromX*(1-u)+obj.x*u+shift*dx;
   obj.py=obj.fromY*(1-u)+obj.y*u+shift*dy;
   const hop=Math.sin(f*Math.PI)*Math.abs(Math.sin(f*4*Math.PI))*obj.size*.08;
   obj.mesh.position.set(obj.px-w/2,1+hop,(obj.py-h/2)/sin);
   obj.mesh.scale.set(obj.flip*obj.size,obj.size,obj.size);
   obj.mesh.rotation.set(-pitch,0,0);
 }
 function propPosition(obj,time){
   const {kind,index,ctx,mesh,size}=obj;
   const t=ctx.phase;
   const wave=time*2.3+index*1.73;
   const floats=kind==='crystal'||kind==='Wraith';
   const hover=floats?(1+Math.sin(wave))*size*.039:0;
   const fall=ctx.dead?ease(t,.95,1.56):0;
   const rise=kind==='portal'&&plan.encounter.portal?pulse(t,.82,1.28,1.61)*.08:0;
   const rattle=ctx.open?pulse(t,.38,.61,.88)*size*.065:0;
   mesh.scale.setScalar(size*(1+rise));
   mesh.position.set(obj.x-w/2,obj.z+1+hover+rattle-size*fall*.86,(obj.y-h/2)/sin);
   mesh.rotation.set(-pitch,kind==='crystal'?Math.sin(wave*.68)*.26:0,0);
   mesh.visible=fall<1;
 }
 function render(time,frozen){
   const t=present&&!frozen?time-start:Infinity;
   fx.begin(plan,t);
   for(const obj of actors.values()){
     const {ctx,mesh,shadow}=obj;
     ctx.phase=t;
     if(obj.n)heroPosition(obj,time,frozen);
     else propPosition(obj,time);
     obj.pose?.(time,ctx);
     shadow.position.set(mesh.position.x,.55,mesh.position.z);
     shadow.scale.set(obj.size*1.14,obj.size*.69,1);
     shadow.visible=mesh.visible;
     if(!obj.n)fx.prop(obj,time);
   }
   if(t<1.6)for(const hero of heroes.values())fx.hero(hero,heroes);
   fx.end();
 }
 return {
   update,render,
   dispose(){
     for(const obj of actors.values())obj.dispose();
     actors.clear();heroes.clear();
     floorShadow.dispose();fx.dispose();library.dispose();
   }
 };
}
