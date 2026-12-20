import * as T from '../vendor/three/three.core.min.js';
import {riftPitch as pitch} from './rift-map.js';
const sin=Math.sin(pitch);
import {sculpt} from './dungeon-heroes.js';
import {rigLibrary} from './dungeon-rig.js';
import {frames} from './rift.js';

const ease=T.MathUtils.smoothstep;
const peak=(time,a,b,c)=>ease(time,a,b)*(1-ease(time,b,c));
const tones=[0xff5341,0x40bcff],gold=0xffcd55;
const bone=(name,parent,x,y)=>({name,parent,x,y});
function skeleton(key){
 const index=+key.split(':')[1],lion=index===8;
 if(index>=6&&!lion)return null;
 const role=index%3;
 // Joints are expressed in fractions of each model's height. The three
 // classes share a stride but use different grips, recoil and attack arcs.
 const grip=[[.02,.43],[.14,.55],[.04,.39]][role];
 return {
  bones:[bone('root',-1,0,0),bone('body',0,0,.33),bone('rear',0,-.15,.32),
    bone('front',0,.14,.32),bone('grip',1,...grip),bone('helm',1,lion?.25:0,.68),bone('mantle',1,-.15,.54)],
  weights(x,y){
    const foot=1-ease(y,.15,.37);
    const head=ease(y,.62,.81)*(lion?ease(x,.02,.18):1-ease(x,.11,.27));
    const arm=lion?0:ease(x,grip[0]-.06,grip[0]+.08)*(1-head);
    const cloth=(1-ease(x,-.33,-.17))*(1-head);
    const leg=foot*(1-arm);
    return [[x<0?2:3,leg],[5,head],[4,arm],[6,cloth*(1-foot)],[1,(1-leg)*(1-head)*(1-arm)*(1-cloth)]];
  },
  pose(b,t,ctx){
    const {strike,walk,block,phase}=ctx;
    const cycle=Math.sin(t*3+phase),step=walk*Math.sin(t*18+phase);
    b[2].rotation.z=step*.42;
    b[3].rotation.z=-step*.42;
    b[1].position.y+=cycle*.012+Math.abs(step)*.034-block*.065;
    b[1].rotation.z=cycle*.016-strike*(role===0?.13:.046)+block*.14;
    b[5].rotation.z=.045*cycle-strike*.12;
    b[6].rotation.z=.08*Math.sin(t*4+phase)+walk*.2;
    if(lion){
      b[5].position.x+=strike*.08;
      b[3].rotation.z+=strike*.45;
    }else{
      b[4].position.x+=strike*(role===0?.175:role===1?.033:-.098);
      b[4].rotation.z+=strike*(role===0?.34:role===1?-.06:.15)+block*.36;
    }
  }
 };
}

export function riftStage(scene,image,sites,disk,shade,labels){
 if(!image||!sites)throw Error('Rift artwork unavailable');
 const atlas=new T.Texture(image);
 atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=4;atlas.needsUpdate=true;
 const material=new T.MeshStandardMaterial({map:atlas,emissiveMap:atlas,emissive:0xffffff,emissiveIntensity:.39,
   roughness:.69,metalness:.06,alphaTest:.5});
 const structures=new T.Texture(sites);
 structures.colorSpace=T.SRGBColorSpace;structures.anisotropy=4;structures.needsUpdate=true;
 const stone=material.clone();stone.map=stone.emissiveMap=structures;
 const library=rigLibrary({
   get(key){const id=+key.split(':')[1];return {material:id>=9?stone:material,geometry:()=>sculpt(id>=9?sites:image,frames[id],false,id>=6?63:48)};},
   dispose(){atlas.dispose();material.dispose();stone.dispose();structures.dispose()}
 },skeleton);
 const flat=new T.PlaneGeometry(),spark=new T.OctahedronGeometry(1),ring=new T.TorusGeometry(1,.025,6,48);
 const sprite=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
 const flare=new T.MeshBasicMaterial({toneMapped:false});
 const group=(shape,paint,count)=>{
   const mesh=new T.InstancedMesh(shape,paint,count);
   mesh.frustumCulled=false;mesh.renderOrder=12;mesh.count=0;scene.add(mesh);
   return mesh;
 };
 const glows=group(flat,sprite,320),particles=group(spark,flare,640),circles=group(ring,flare,40);
 const layers=[glows,particles,circles],dummy=new T.Object3D(),color=new T.Color();
 const items=new Map();
 let w,h,start=-Infinity,round=-1,frame;
 function effect(layer,x,y,z,r,c,rot=0){
   const i=layer.count;
   if(i>=layer.instanceMatrix.count)return;
   dummy.position.set(x-w/2,z,(y-h/2)/sin);
   dummy.rotation.set(layer===glows?-pitch:layer===circles?-Math.PI/2:rot,0,rot);
   dummy.scale.setScalar(r);
   dummy.updateMatrix();layer.setMatrixAt(i,dummy.matrix);layer.setColorAt(i,color.set(c));layer.count++;
 }
 // Travel by arc length so short steps and long segments share one speed.
 function walkPath(path,fraction){
   const lengths=[];
   let length=0;
   for(let i=1;i<path.length;i++){
     length+=Math.hypot(path[i][0]-path[i-1][0],path[i][1]-path[i-1][1]);
     lengths.push(length);
   }
   const d=fraction*length;
   const j=lengths.findIndex(b=>b>=d);
   if(j<0)return path.at(-1);
   const a=lengths[j-1]||0,r=(d-a)/Math.max(.001,lengths[j]-a);
   return path[j].map((x,i)=>x+(path[j+1][i]-x)*r);
 }
 function update(plan,clock){
   const resized=w!==plan.w||h!==plan.h;
   w=plan.w;h=plan.h;frame=plan.encounter;
   if(frame.round!==round){round=frame.round;start=frame.battle?clock:-Infinity}
   const stale=new Set(items.keys());
   const arrivals=[0,0,0,0,0,0];
   function place(id,type,x,y,height,ctx){
     let obj=items.get(id);
     if(obj&&obj.type!==type){obj.remove();obj=null}
     if(!obj){
       const rig=library.create(type),shadow=new T.Mesh(flat,shade);
       shadow.rotation.x=-Math.PI/2;shadow.renderOrder=7;
       scene.add(shadow,rig.mesh);
       obj={...rig,shadow,type,phase:items.size*2.17,x,y,born:clock,remove(){rig.dispose();shadow.removeFromParent()}};
       items.set(id,obj);
     }
     if(resized||obj.x!==x||obj.y!==y){
       // Movement is local to a lane. Reinforcements enter through their
       // own line instead of travelling through a different lane's gate.
       obj.from=!resized&&obj.ctx?.lane===ctx.lane?[obj.x,obj.y]:null;
       obj.born=clock;
     }
     if(ctx.route?.length){
       const [u,v]=ctx.target;
       // Arrivals fan out beside the deployed line, in stable seat order.
       const q=arrivals[ctx.order.team*3+ctx.order.lane]++;
       const end=frame.lanes[ctx.order.lane].gates[ctx.order.team];
       const f=.16+.145*(q%3);
       const side=(q<3?1:-1)*height*.35;
       const offset=[h>w?side:0,h>w?0:side];
       const foot=[u+(end[0]-u)*f+offset[0],v+(end[1]-v)*f+height*.16+offset[1]];
       ctx.trip=[[x,y],...ctx.route,foot];
       ctx.stagger=q*.056;
       ctx.tag=labels?.querySelector('[data-player="'+ctx.order.number+'"]');
     }
     Object.assign(obj,{x,y,height,ctx});
     stale.delete(id);
   }
   for(const m of plan.units)place('p'+m.n,m.kit,m.x,m.y,m.k,m.motion);
   for(const m of plan.marks)if(m.type?.startsWith('rift:'))place(m.meta.id,m.type,m.x,m.y,m.k,m.meta);
   for(const id of stale){items.get(id).remove();items.delete(id)}
 }
 // Each order travels from the seat that issued it to its resolved
 // target. Win effects follow the lane, including a second leg to the heart.
 function bolt(source,target,f,c,width,curve=0){
   if(f<=0||f>1.15)return;
   const [x,y]=source,[x2,y2]=target;
   for(let i=0;i<7;i++){
     const a=f-.031*i;
     if(a<0||a>1)continue;
     const u=x+(x2-x)*a+curve*Math.sin(a*Math.PI),v=y+(y2-y)*a;
     const r=width*(1-i*.107),z=16+26*Math.sin(a*Math.PI);
     effect(particles,u,v,z,r,i?c:0xfff3c6,a*5);
     if(!i)effect(glows,u,v,z,r*9,c);
   }
   const impact=peak(f,.88,1,1.15);
   if(impact)effect(glows,x2,y2,16,width*18*impact,c);
 }
 function render(clock,frozen){
   for(const mesh of layers)mesh.count=0;
   const battle=frame.battle,elapsed=battle&&!frozen?clock-start:Infinity;
   const time=elapsed-1.01,scale=h>w?4/3:1;
   const targetBySeat=new Map();
   if(frame.target){
     const [x,y]=frame.target;
     effect(circles,x,y,4,scale*(31+4*Math.sin(clock*4)),0xffe9a1);
   }
   for(const [l,lane] of frame.lanes.entries()){
     const [x,y]=lane.post,post=frame.posts[l],c=tones[post?.team]??gold;
     const rise=(43+2.5*Math.sin(2.6*clock+l))*scale;
     effect(particles,x,y,rise,scale*9,c,.25*clock);
     effect(glows,x,y,rise,scale*44,c);
     const hit=battle?.lanes[l];
     if(hit?.postBonus)bolt(lane.post,lane.point,(time-.16)/.63,c,4,15);
     if(hit?.claim?.some(Boolean)){
       const pulse=peak(time,.75,.9,1.33);
       if(pulse)effect(circles,x,y,3,scale*(40-18*pulse),gold);
     }
   }
   const selected=frame.selected;
   if(selected?.length){
     for(let j=0;j<6;j++){
       const [x,y]=walkPath(selected,(.52*clock+j/6)%1);
       effect(particles,x,y,6,3.1,gold,clock);
       effect(glows,x,y,6,23,gold);
     }
   }
   for(const [id,obj] of items){
     const {ctx,mesh,shadow,height:k,phase}=obj;
     const {order,team,lane,wards,core}=ctx;
     const tint=tones[team]??gold;
     const progress=frozen?1:ease(clock-obj.born,0,.57);
     let walk=(1-progress)*Number(!!obj.from);
     let x=obj.x+(obj.from?obj.from[0]-obj.x:0)*walk,y=obj.y+(obj.from?obj.from[1]-obj.y:0)*walk;
     if(ctx.trip&&battle&&!frozen){
       const t=ease(elapsed,.035+ctx.stagger,1.12+ctx.stagger*.33);
       [x,y]=walkPath(ctx.trip,t);
       walk=t>.01&&t<.99?1:0;
       for(let j=1;j<=6&&t>0&&elapsed<1.28;j++){
         const [u,v]=walkPath(ctx.trip,Math.max(0,t-.019*j));
         effect(glows,u,v,7,scale*(18-2*j),order.spotted?0xffaa43:tint);
       }
       effect(circles,x,y,3,k*.42,tint);
       if(order.spotted&&t>.34&&t<.96)effect(circles,x,y,1,scale*19,0xffb032);
     }
     if(order)targetBySeat.set(order.number,[x,y-k*.18]);
     const guard=order?.action==='guard';
     const strike=order&&!guard?peak(time,.12,.43,.84):id==='guardian'&&team>=0?peak(time,.23,.49,.84):0;
     const block=guard?peak(time,.1,.36,1.17):0;
     if(order&&ctx.target){
       const [u,v]=ctx.target,f=strike*k*(order.action==='push'?.38:.14)/Math.max(1,Math.hypot(u-x,v-y));
       x+=(u-x)*f;y+=(v-y)*f;
       if(guard){
         if(block)effect(circles,x,y,3,k*.56*block,0x6bffda);
       }else{
         bolt([x,y],ctx.target,(time-.29)/.54,['claim','hunt'].includes(order.action)?gold:tint,order.action==='siege'?7:3.8,
           order.lane!==lane?Math.sin(phase)*46:0);
       }
     }
     if(ctx.tag){
       if(frozen)ctx.tag.removeAttribute('transform');
       else ctx.tag.setAttribute('transform','translate('+(x-obj.x)+' '+(y-obj.y)+')');
     }
     if(ctx.used){
       for(let j=0;j<4;j++){
         const age=(clock*.72+j/4)%1;
         effect(particles,x+13*Math.sin(age*6+j),y,k*(.4+age),3.2*(1-age),ctx.forge?gold:0x6cffe8,clock);
       }
     }
     if(wards){
       effect(circles,x,y,4,k*.54+2*Math.sin(clock*4),0x76ffdc);
       for(let j=0;j<3;j++){
         const b=clock*2+j*2.0944;
         effect(particles,x+k*.52*Math.cos(b),y+k*.39*Math.sin(b),12,4,0x73ffeb,clock);
       }
     }
     if(core&&!ctx.dead){
       effect(circles,x,y-k*.32,3,k*.49,tint);
       for(let j=0;j<6;j++){
         const f=clock*.62+j*Math.PI/3;
         const u=x+Math.cos(f)*k*.51,v=y+Math.sin(f)*k*.37-k*.26;
         effect(particles,u,v,15+Math.sin(f*3)*6,k*.067,j%2?tint:gold,f);
       }
     }
     const home=!order&&ctx.team>=0&&battle?.lanes?.[lane];
     const hit=home?.winner===1-team&&home.gate?peak(time,.86,1.12,1.4):0;
     const hover=id==='guardian'?1+1.5*Math.sin(clock*2):0;
     mesh.position.set(x-w/2+hit*3*Math.sin(clock*42),1+hover+Math.abs(Math.sin(clock*18))*walk*3,(y-h/2)/sin);
     mesh.rotation.set(-pitch,0,hit*.055);
     mesh.scale.set(obj.type.endsWith(':flip')?-k:k,k,k);
     mesh.visible=shadow.visible=!ctx.dead;
     shadow.position.set(x-w/2,.65,(y-h/2)/sin);shadow.scale.set(k*1.26,k*.62,1);
     obj.pose?.(clock,{strike,walk,block,phase});
     // WebGPU may share one node-frame id across multiple explicit renders.
     // Keep animated skin matrices in step with the renderer's own clock.
     if(mesh.isSkinnedMesh){
       mesh.updateMatrixWorld(true);
       mesh.skeleton.update();
     }
   }
   if(battle){
     if(battle.guardian>=0)bolt(frame.shrine,frame.lanes[battle.dragon].point,(time-.24)/.56,gold,8);
     battle.lanes.forEach((lane,i)=>{
       const shot=lane.turret;
       if(shot){
         const gate=frame.lanes[i].gates[shot.team],victim=targetBySeat.get(shot.target)??frame.lanes[i].point;
         const aimed=[gate[0],gate[1]-24*scale];
         if(shot.status==='jammed'){
           bolt(victim,aimed,time/.46,0x7fffc7,5,-12);
           if(time>.42&&time<1.35)effect(circles,...gate,4,36*scale,0x7fffc7);
         }else{
           const heat=peak(time,-.18,.16,.42);
           if(heat)effect(glows,...aimed,8,heat*105,0xff9d37);
           bolt(aimed,victim,(time-.16)/.48,0xff8029,8);
           const shield=shot.status==='guarded';
           const hit=peak(time,.52,.68,.98);
           if(hit)effect(circles,...victim,4,(28+(1-hit)*18)*scale,shield?0x76ffdc:0xff9035);
         }
       }
       if(lane.winner<0)return;
       const enemy=1-lane.winner,origin=frame.lanes[i].point;
       const target=lane.core?frame.cores[enemy]:frame.lanes[i].gates[enemy];
       if(lane.gate||lane.core)bolt(origin,target,(time-.82)/.53,tones[lane.winner],8);
       const f=peak(time,.72,.85,1.25);
       if(f)effect(circles,...origin,3,19+(1-f)*25,tones[lane.winner]);
     });
   }
   for(const mesh of layers){
     mesh.instanceMatrix.needsUpdate=true;
     if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
   }
 }
 return {update,render,dispose(){
   for(const item of items.values())item.remove();
   for(const mesh of layers){mesh.removeFromParent();mesh.dispose()}
   for(const obj of [flat,spark,ring,sprite,flare,library])obj.dispose();
 }};
}
