import * as T from '../vendor/three/three.core.min.js';
import {carveRift,riftPitch} from './rift-map.js';
import {coverTrails} from './rift-terrain.js';
import {sin,pitch as defaultPitch,textureFile} from './atlas.js';
import {warModel} from './campaign-models.js';
import {sculpt,figure} from './sculpt.js';

const env={horde:2,aram:0,doom:1,arena:1,raid:1,dungeon:2,merchant:2,aquarium:3,rift:4};
const materials=['grass','earth','water','snow','wood','stone','paving','metal','marble'];
const sheets=new Map();
function resource(name){
 if(!sheets.has(name)){
  if(sheets.size>=4)sheets.delete(sheets.keys().next().value);
  const img=new Image();img.src=new URL('./'+textureFile(name),import.meta.url);
  sheets.set(name,img.decode().then(()=>img).catch(()=>null));
 }
 return sheets.get(name);
}
function surface(w,h){
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 return canvas.getContext('2d');
}
function texture(ctx){
 const t=new T.CanvasTexture(ctx.canvas);t.colorSpace=T.SRGBColorSpace;
 t.anisotropy=4;return t;
}
function lightDisk(){
 const c=surface(96,96),g=c.createRadialGradient(48,48,0,48,48,48);
 for(const [p,a] of [[0,'ff'],[.16,'ab'],[.47,'47'],[1,'00']])g.addColorStop(p,'#ffffff'+a);
 c.fillStyle=g;c.fillRect(0,0,96,96);return texture(c);
}
// A shared hand-scrubbed surface with a narrow polished bevel. The same
// canvas drives highlight roughness and colour on masonry and painted wood.
function patina(){
 const c=surface(256,256);c.fillStyle='#fafafa';c.fillRect(0,0,256,256);
 let seed=184;
 const noise=()=>((seed=Math.imul(seed,16807)>>>0)/4294967296);
 for(let j=0;j<6200;j++){
   c.fillStyle=j%3?'rgba(59,55,71,.092)':'rgba(255,252,241,.32)';
   c.fillRect(noise()*256,noise()*256,1+noise()*8,1+noise()*2);
 }
 c.strokeStyle='#62514965';c.lineWidth=3;c.strokeRect(1,1,254,254);
 c.strokeStyle='#ffffff';c.lineWidth=2;c.strokeRect(3,3,250,250);
 return texture(c);
}
async function floorMap(id,plan){
 const {tile,tint,w,h,sky,horizon,backdrop}=plan;
 const atlas=env[id];
 const [img,sunset]=await Promise.all([resource(backdrop?.name??(atlas===4?'rift-field':atlas!=null?'arenas':'surfaces')),sky&&!backdrop?resource('skylines'):null]);
 const c=surface(w*2,h*2);c.scale(2,2);
 c.fillStyle='#294454';c.fillRect(0,0,w,h);
 if(img&&backdrop){
   const {columns,rows,index,mode}=backdrop;
   const a=img.width/columns,b=img.height/rows;
   const x=a*(index%columns)+2,y=b*Math.floor(index/columns)+2;
   const fit=(targetWidth,targetHeight)=>{
     const f=Math.max(targetWidth/(a-4),targetHeight/(b-4));
     const sw=targetWidth/f,sh=targetHeight/f;
     c.drawImage(img,x+(a-4-sw)/2,y+(b-4-sh)/2,sw,sh,0,0,targetWidth,targetHeight);
   };
   c.save();
   if((mode==='portrait'||mode==='portrait-wide')&&h>w){
     // Keep buildings at the edge close to their landscape proportions.
     // Give the central walkable terrain the extra depth for portrait play.
     const sw=(a-4)*(mode==='portrait'?.67:1);
     const stops=[[0,0],[.21,.11],[.79,.89],[1,1]];
     for(let k=1;k<stops.length;k++){
       const [top,dest]=stops[k-1], [bottom,limit]=stops[k];
       c.drawImage(img,x+(a-4-sw)/2,y+top*(b-4),sw,(b-4)*(bottom-top),0,h*dest,w,h*(limit-dest)+.5);
     }
   }else if(mode==='quarter'&&h>w){
     // Counter-clockwise quarter turn. Top becomes left and Ruby starts south.
     c.setTransform(0,-2,2,0,0,h*2);
     c.drawImage(img,x,y,a-4,b-4,0,0,h,w);
   }else if(mode==='transpose'&&h>w){
     c.setTransform(0,-2,-2,0,w*2,h*2);
     c.drawImage(img,x,y,a-4,b-4,0,0,h,w);
   }else if(mode==='stretch'||mode==='transpose')c.drawImage(img,x,y,a-4,b-4,0,0,w,h);
   else if(mode==='contain'){
     c.filter='blur(16px) brightness(.57)';fit(w,h);c.filter='none';
     const f=Math.min(w/(a-4),h/(b-4));
     c.drawImage(img,x,y,a-4,b-4,(w-(a-4)*f)/2,(h-(b-4)*f)/2,(a-4)*f,(b-4)*f);
   }else fit(w,h);
   c.restore();
   c.fillStyle='#05193219';c.fillRect(0,0,w,h);
 }else if(img&&atlas===5){
   const sw=Math.min(img.width,img.height*w/h);
   c.drawImage(img,(img.width-sw)*.5,0,sw,img.height,0,0,w,h);
   c.fillStyle='#07132d3c';c.fillRect(0,0,w,h);
 }else if(img&&atlas!=null){
   const a=atlas===4?img.width:img.width/2,b=atlas===4?img.height:img.height/2;
   const x=atlas===4?0:(atlas%2)*a,y=atlas===4?0:Math.floor(atlas/2)*b;
   c.save();
   if(h>w)c.setTransform(0,-2,-2,0,w*2,h*2);
   c.drawImage(img,x+3,y+3,a-6,b-6,0,0,Math.max(w,h),Math.min(w,h));
   c.restore();c.fillStyle=atlas===4?'#06152431':'#03122420';c.fillRect(0,0,w,h);
 }else if(img){
   const n=Math.max(0,materials.indexOf(tile)),d=img.width/3;
   const scale=tile==='water'?540:tile==='grass'?296:392;
   for(let i=0;i<w/scale;i++)for(let j=0;j<h/(scale*sin);j++){
     c.save();c.translate((i+i%2)*scale,(j+j%2)*scale*sin);
     c.scale(i%2?-1:1,j%2?-1:1);
     c.drawImage(img,d*(n%3)+6,d*Math.floor(n/3)+6,d-12,d-12,0,0,scale+.5,scale*sin+.5);c.restore();
   }
   c.fillStyle=tint||'#334e64';c.globalAlpha=.39;c.fillRect(0,0,w,h);c.globalAlpha=1;
 }
 if(sunset&&horizon>0){
   const row=Math.max(0,['summer','snow','night','port'].indexOf(sky));
   const sw=Math.min(sunset.width,256*w/horizon);
   c.drawImage(sunset,(sunset.width-sw)*.5,row*256+3,sw,250,0,0,w,horizon);
   const seam=c.createLinearGradient(0,horizon-20,0,horizon+42);
   seam.addColorStop(0,'#13193400');seam.addColorStop(.34,'#14223d7a');seam.addColorStop(1,'#1a322400');c.fillStyle=seam;c.fillRect(0,horizon-20,w,63);
 }
 if(id==='rift')coverTrails(c,plan);
 const edge=c.createRadialGradient(w*.48,h*.43,48,w*.48,h*.43,Math.hypot(w,h)*.58);
 edge.addColorStop(0,'#ffe29e12');edge.addColorStop(.55,'#00000000');edge.addColorStop(1,'#031021a3');
 c.fillStyle=edge;c.fillRect(0,0,w,h);return texture(c);
}

async function engine(){
 const mode=new URLSearchParams(location.search).get('gpu');
 if(mode==='off')return;
 if(mode!=='webgl2'&&navigator.gpu){
   let gpu;
   try{
     const {WebGPURenderer}=await import('../vendor/three/three.webgpu.min.js');
     gpu=new WebGPURenderer({alpha:false,antialias:true});
     gpu._getFallback=null; // Three r180. Keep the explicit WebGL2 path below.
     await gpu.init();return gpu;
   }catch{gpu?.dispose();gpu?.backend?.device?.destroy();}
 }
 const canvas=document.createElement('canvas');
 const context=canvas.getContext('webgl2',{alpha:false,antialias:true,powerPreference:'high-performance'});
 if(!context)return;
 const {WebGLRenderer}=await import('../vendor/three/three.module.min.js');
 return new WebGLRenderer({canvas,context,alpha:false,antialias:true});
}
const up=new T.Vector3(0,1,0),white=0xffffff;
const clamp=(v,low,high)=>Math.max(low,Math.min(v,high));
export async function createWorld(id,lost,labels){
 const renderer=await engine();
 if(!renderer)return null;
 if(id==='league'){
   try{
     const [{leagueWorld},wide,tall]=await Promise.all([import('./league-world.js'),
       resource('league-grove.webp'),resource('league-grove-tall.webp')]);
     if(!wide||!tall)throw Error('League maps unavailable');
     return leagueWorld(T,renderer,[wide,tall],lightDisk(),labels,lost);
   }catch(e){renderer.dispose();throw e}
 }
 if(id==='village'){
   try{
     const [{winterWorld},wide,tall]=await Promise.all([import('./village-world.js'),
       resource('winter-pass.webp'),resource('winter-pass-tall.webp')]);
     if(!wide||!tall)throw Error('Winter maps unavailable');
     return winterWorld(T,renderer,[wide,tall],lightDisk(),labels,lost);
   }catch(e){renderer.dispose();throw e}
 }
 if(id==='climber'){
   try{
     const [{createClimbWorld},...assets]=await Promise.all([import('./climb-stage.js'),
       ...['valley','heights','guardians','stone'].map(key=>resource('climb-'+key+'.webp'))]);
     if(assets.some(img=>!img))throw new Error('Climber artwork unavailable');
     return createClimbWorld(renderer,assets,lightDisk(),labels,lost);
   }catch(e){renderer.dispose();throw e}
 }
 const gpu=renderer.backend?.device,canvas=renderer.domElement;
 const pitch=id==='rift'?riftPitch:defaultPitch,sin=Math.sin(pitch),cos=Math.cos(pitch);
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,6000);
 camera.position.set(0,sin*3200,cos*3200);camera.lookAt(0,0,0);
 const warm=['train','tavern','party','farm','orchard','food','estate','temple','dungeon'].includes(id);
 const winter=['cart','village','aram'].includes(id);
 const sun=new T.DirectionalLight(warm?0xffe1b6:winter?0xfff6ee:0xffefcf,2.23);
 sun.position.set(-720,1280,470);
 const fill=new T.DirectionalLight(winter?0x6ffaff:0x92baff,1.07);
 fill.position.set(400,330,-920);
 const skyLight=new T.HemisphereLight(0xe3f1ff,warm?0x896069:0x625586,1.72);
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
 sun.shadow.bias=-.00032;sun.shadow.normalBias=.64;sun.shadow.radius=2.5;
 Object.assign(sun.shadow.camera,{left:-1170,right:1170,top:1290,bottom:-1290,near:20,far:3300});
 sun.shadow.camera.updateProjectionMatrix();
 scene.add(sun,sun.target,fill,skyLight);
 const disk=lightDisk(),standard=new T.MeshStandardMaterial({color:white,metalness:.065,roughness:.79});
 const weather=patina(),worn=new T.MeshStandardMaterial({map:weather,roughnessMap:weather,roughness:.87,metalness:.065});
 const metal=new T.MeshStandardMaterial({color:white,metalness:.34,roughness:.33});
 const jewel=new T.MeshStandardMaterial({roughness:.27,metalness:.13,flatShading:true,emissive:0x15100f});
 const lit=new T.MeshBasicMaterial({toneMapped:false});
 const flare=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,opacity:.66,blending:T.AdditiveBlending});
 const shadow=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,opacity:.79,color:0x081426});
 const vault=id==='dungeon'?(await import('./dungeon-stage.js')).dungeonStage(scene,
   ...await Promise.all([resource('dungeon-party'),resource('dungeon-vault')]),disk,shadow):null;
 const rift=id==='rift'?(await import('./rift-stage.js')).riftStage(scene,
   ...await Promise.all([resource('rift-legion.webp'),resource('rift-sites.webp'),resource('rift-specialists.webp')]),disk,shadow,labels):null;
 const floor=new T.Mesh(rift?new T.PlaneGeometry(1,1,144,144):new T.PlaneGeometry(),new T.MeshStandardMaterial({roughness:.89,metalness:.01}));
 floor.rotation.x=-Math.PI/2;floor.position.y=-.7;floor.receiveShadow=true;scene.add(floor);
 const geo={box:new T.BoxGeometry(),ball:new T.SphereGeometry(1,10,7),gem:new T.DodecahedronGeometry(1),plane:new T.PlaneGeometry(),jewel:new T.OctahedronGeometry(1)};
 const batches=new Map(),tmp=new T.Object3D(),ink=new T.Color(),v=new T.Vector3(),colors=new Map();
 let w=1,h=1,angle=0,frame=0,last=0,dead=false,frozen=true,plan,mapKey='',ready=false,roster=new Map(),moving=[];
 const tint=c=>{
   if(!colors.has(c))colors.set(c,new T.Color(typeof c==='string'&&c.length===9?c.slice(0,7):c));
   return colors.get(c);
 };
 const cache=(name,make)=>{if(!geo[name])geo[name]=make();return name};
 let actor=null,limb=0,life=null;
 const animated=[];
 const farm=id==='farm'?(await import('./farm-models.js')).farmModels({
   local,cylinder,blob,beam,diskAt,limb:side=>{limb=side},
   motion(kind,phase,fn){
     const prior=life;
     life={kind,phase};
     try{fn()}finally{life=prior}
   }
 }):null;
 function push(shape,material,c){
   const key=shape+'_'+material.id;
   if(!batches.has(key))batches.set(key,{shape,material,list:[],mesh:null});
   const bucket=batches.get(key);
   tmp.updateMatrix();
   const item={mat:tmp.matrix.clone(),c:tint(c),index:bucket.list.length,actor,bucket,limb};
   bucket.list.push(item);
   if(actor)moving.push(item);
   if(life){item.life=life;animated.push(item)}
 }
 function local(shape,x,y,z,sx,sy,sz,c,material=standard,yaw=0){
   tmp.position.set(x-w/2,z,(y-h/2)/sin);
   tmp.scale.set(Math.max(.01,sx),Math.max(.01,sy),Math.max(.01,sz));
   tmp.rotation.set(0,-yaw,0);
   if(shape==='plane')tmp.rotation.x=material===flare&&(!vault||z>=sy*.4)?-pitch:-Math.PI/2;
   push(shape,material,c);
 }
 function cylinder(x,y,z,r,d,c,n=12,top=r){
   const q=round(top/Math.max(r,.01)*100)/100;
   const name=cache('C'+n+'_'+q,()=>new T.CylinderGeometry(q,1,1,n));
   local(name,x,y,z+d*.5,r,d,r,c,c==='#f7b849'?metal:standard);
 }
 function beam(x,y,z,x2,y2,z2,r,c){
   tmp.position.set((x+x2-w)/2,(z+z2)/2,(y+y2-h)/2/sin);
   v.set(x2-x,z2-z,(y2-y)/sin);
   tmp.scale.set(r,Math.max(.01,v.length()),r);tmp.quaternion.setFromUnitVectors(up,v.normalize());
   push(cache('stick',()=>new T.CylinderGeometry(1,1,1,7)),standard,c);
 }
 function diskAt(x,y,z,r,c){local('plane',x,y,z,r*2,r*2,1,c,flare)}
 function blob(x,y,z,r){local('plane',x,y,z+.7,r*2.3,r*1.76,1,white,shadow)}
 function model(x,y,z,k,r,c,type,n=0,meta=null){
   if(farm&&type.startsWith('farm:')){
     farm(type,x,y,k,c,z,r,meta||{});
     return;
   }
   const u=k*Math.cos(r),v=k*Math.sin(r);
   const X=(a,b)=>x+a*u-b*v,Y=(a,b)=>y+(a*v+b*u)*sin,Z=t=>z+t*k;
   blob(x,y,z,(n?17:28)*k);
   const tools={
     limb:side=>{limb=side},
     box:(a,b,t,dx,dy,dz,color)=>local('box',X(a,b),Y(a,b),Z(t+dz*.5),dx*k,dz*k,dy*k,color,color==='#f7b849'?metal:standard,r),
     cyl:(a,b,t,r,d,col,j,top=r)=>cylinder(X(a,b),Y(a,b),Z(t),r*k,d*k,col,j,top*k),
     ball:(a,b,t,r,col,scale=1)=>local('ball',X(a,b),Y(a,b),Z(t),r*k,r*k*scale,r*k,col),
     rod:(a,b,t,a2,b2,t2,r,col)=>beam(X(a,b),Y(a,b),Z(t),X(a2,b2),Y(a2,b2),Z(t2),r*k,col),
     gem:(a,b,t,dx,dy,dz,col)=>local(type==='rock'?'gem':'jewel',X(a,b),Y(a,b),Z(t),dx*k,dz*k,dy*k,col,jewel,r),
     glow:(a,b,t,r,col)=>diskAt(X(a,b),Y(a,b),Z(t),r*k,col)
   };
   if(type.startsWith('war:'))return warModel(tools,type.slice(4),c,n);
   if(n)figure(tools,type,c,n);else sculpt(tools,type,c,Math.abs(Math.floor(x+y)));
 }
 const round=Math.round;
 function mark(m){
   const {kind,x,y,z,b,c,d,h,k,r,u,v}=m;
   switch(kind){
    case 'prop':if(!vault&&!m.type.startsWith('rift:'))model(x,y,z,k,r,c,m.type,0,m.meta);break;
    case 'box':local('box',x,y,z+h*.5,b,h,d/sin,c,b>24||d>24?worn:standard,r);break;
    case 'cyl':cylinder(x,y,z,b,h,c,m.sides,m.top);break;
    case 'ball':local('ball',x,y,z,b,b*k,b,c);break;
    case 'glow':diskAt(x,y,z,b,c);break;
    case 'line':
      if(vault&&z>=10&&b<=5)break; // Dungeon spells travel as particles.
      local('box',(x+u)/2,(y+v)/2,z+h/2,Math.hypot(u-x,(v-y)/sin),h,b,c,standard,Math.atan2((v-y)/sin,u-x));break;
    case 'ring':{
      const q=clamp(round(k/b*100),1,99);
      const name=cache('r'+q,()=>new T.RingGeometry(1-q/100,1,48).rotateX(-Math.PI/2));
      local(name,x,y,z,b,1,b,c,lit);break;
    }
   }
 }
 function build(next){
  for(const group of batches.values())group.list.length=0;
  moving=[];
  animated.length=0;
  for(const m of next.marks)mark(m);
  const seats=new Map();
  if(vault)vault.update(next,angle);
  else if(rift)rift.update(next,angle);
  else for(const p of next.encounter?.hands?[...next.encounter.hands,...next.units]:next.units){
    // Trades have stable string keys. They never occupy numbered chat seats.
    const key=p.trade??p.n;
    const old=roster.get(key);
    const same=old&&old.x===p.x&&old.y===p.y&&old.z===p.z&&old.k===p.k;
    actor=same?old:{...p,from:old?{x:old.x,y:old.y,z:old.z}:null,start:angle};
    if(farm){
      actor.walk=p.walk;
      if(!same&&old?.drawX!=null)actor.from={x:old.drawX,y:old.drawY,z:old.z};
      actor.tag=p.trade?labels.querySelector(`[data-farm-npc="${p.trade}"]`):null;
      actor.motion=p.motion;
    }
    seats.set(key,actor);
    model(p.x,p.y,p.z,p.k,p.walk?0:Math.sin(p.n*1.77)*.49,p.c,p.kit,p.n,farm?{n:p.n,trade:p.trade,place:p.motion?.place,action:p.motion?.action}:null);
    actor=null;
  }
  roster=seats;
  for(const group of batches.values()){
   const {shape,material,list}=group;
   let m=group.mesh;
   if(m&&m.instanceMatrix.count<list.length){scene.remove(m);m.dispose();group.mesh=m=null;}
   if(!m&&list.length){
    m=group.mesh=new T.InstancedMesh(geo[shape],material,Math.ceil(list.length*1.25));
    m.castShadow=m.receiveShadow=material!==flare&&material!==shadow&&material!==lit;
    m.frustumCulled=false;m.renderOrder=material===flare?9:material===shadow?7:1;
    m.instanceMatrix.setUsage(T.DynamicDrawUsage);scene.add(m);
   }
   if(!m)continue;
   m.count=list.length;
   for(const item of list){m.setMatrixAt(item.index,item.mat);m.setColorAt(item.index,item.c);}
   m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;
  }
 }
 // Trace projectiles between live board coordinates instead of looping a
 // screen-space animation. Short trails follow the current aim and range.
 const ballistic=['aram','doom','raid','arena','horde','regiment'].includes(id);
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1),lit,144);
 sparks.frustumCulled=false;sparks.count=0;scene.add(sparks);
 let beams=[];
 function rays(){
   let j=0;
   for(const beam of beams){
     const t=(angle*.81+beam.x*.019)%1;
     for(let q=0;q<4;q++){
       const f=t-q*.037;
       if(f<0)continue;
       tmp.position.set(beam.x+(beam.u-beam.x)*f-w/2,beam.z+7+18*Math.sin(f*Math.PI),(beam.y+(beam.v-beam.y)*f-h/2)/sin);
       tmp.scale.setScalar(4.6-q*.88);tmp.rotation.set(q+angle,t,q);
       tmp.updateMatrix();sparks.setMatrixAt(j,tmp.matrix);
       sparks.setColorAt(j++,tint(q===0?'#fff3b8':beam.c));
     }
   }
   sparks.count=j;sparks.instanceMatrix.needsUpdate=true;
   if(j)sparks.instanceColor.needsUpdate=true;
 }
 // Fine dust, drifting pollen, snow, spray, rising sparks, then stars.
 const dust=[0xffda8c,0xe5ff85,0xc9f2ff,0x8efff6,0xff873b,0xe4b4ff];
 let falling=winter;
 const moteShape=new T.OctahedronGeometry(1),moteMat=new T.MeshBasicMaterial({color:winter?0xd7edff:0xffda8c,transparent:true,opacity:.77});
 const motes=new T.InstancedMesh(moteShape,moteMat,winter?154:68);
 motes.frustumCulled=false;scene.add(motes);
 let walkedAt=0;
 // Rotate each part about the worker's feet. Hats and tools follow the
 // same turn as the body, with an alternating stride on opposite limbs.
 function walkPart(m,p){
   const w=p.walk,arr=m.bucket.mesh.instanceMatrix.array,j=m.index*16,e=m.mat.elements;
   const c=w.cos,s=w.sin;
   for(let i=0;i<12;i+=4){
     arr[j+i]=c*e[i]+s*e[i+2];
     arr[j+i+2]=c*e[i+2]-s*e[i];
   }
   const step=m.limb*w.step;
   const x=e[12]-p.x+plan.w/2,z=e[14]-(p.y-h/2)/sin+4.4*step;
   arr[j+12]=w.x-plan.w/2+c*x+s*z;
   arr[j+13]=e[13]+w.z-p.z+(m.bucket.material===shadow?0:w.bob+Math.max(0,step*2.5));
   arr[j+14]=(w.y-h/2)/sin+c*z-s*x;
 }
 function render(){
   if(dead||!ready||!plan)return;
   const moves=new Set();
   plan.walks?.advance(angle-walkedAt);
   walkedAt=angle;
   if(farm)for(const p of roster.values()){
     if(p.walk){
       p.walk.cos=Math.cos(p.walk.yaw);p.walk.sin=Math.sin(p.walk.yaw);
       continue;
     }else{
       // Local NPCs only take short idle steps in their own yard.
       const t=p.from?clamp(angle-p.start,0,1):1;
       const u=t*t*(3-2*t),src=p.from||p;
       p.drawX=p.x+(src.x-p.x)*(1-u);p.drawY=p.y+(src.y-p.y)*(1-u);
       p.travel=1-t;p.blend=1-u;
     }
     const dx=p.drawX-p.x,dy=p.drawY-p.y;
     if(p.tag&&(dx||dy||!p.still)){
       p.tag.setAttribute('transform',`translate(${dx.toFixed(1)} ${dy.toFixed(1)})`);
       p.still=!dx&&!dy;
     }
   }
   for(const m of moving){
     const p=m.actor,src=p.from;
     if(p.walk){
       walkPart(m,p);
       moves.add(m.bucket.mesh);
       continue;
     }
     const f=farm?p.travel:src&&!frozen?Math.max(0,1-(angle-p.start)/.8):0;
     const a=farm?p.blend:f*f*(3-2*f);
     const {elements:e}=m.mat;
     const step=a&&m.limb?Math.sin(f*(p.trade?4:6)*Math.PI)*Math.sin(f*Math.PI)*p.k*m.limb:0;
     const arr=m.bucket.mesh.instanceMatrix.array,j=m.index*16;
     arr[j+12]=e[12]+(a?(src.x-p.x)*a:0);
     const lift=a?(src.z-p.z)*a+Math.sin(f*Math.PI)*(p.trade?1.5:8):0;
     const bob=p.trade?0:Math.sin(p.n+angle*3.6)*.6;
     arr[j+13]=e[13]+Math.max(0,step*2.5)+lift+bob;
     arr[j+14]=e[14]+3.1*step+(a?(src.y-p.y)*a/sin:0);
     moves.add(m.bucket.mesh);
   }
   for(const m of animated){
     const {kind,phase}=m.life,t=angle+phase,q=Math.sin(t*3.4);
     const arr=m.bucket.mesh.instanceMatrix.array,j=m.index*16,e=m.mat.elements;
     if(!m.actor){arr[j+12]=e[12];arr[j+13]=e[13];arr[j+14]=e[14]}
     switch(kind){
       case 'sway': arr[j+12]+=.53*Math.sin(t*2.8);break;
       case 'peck': arr[j+13]-=3.1*Math.pow(Math.max(0,Math.sin(t*4)),4);break;
       case 'tail': arr[j+14]+=1.9*Math.sin(t*5);break;
       case 'step': {
         // Villagers relax their arms at rest. Player tools still follow the grip.
         const swing=m.actor?.walk?.route||m.actor?.trade&&!m.actor.travel?0:q;
         arr[j+13]+=1.6*Math.max(swing,0);arr[j+14]+=.62*swing;break;
       }
       case 'wing': arr[j+13]+=1.3*Math.sin(t*19);break;
       default: arr[j+13]+=.8*q;
     }
     moves.add(m.bucket.mesh);
   }
   for(const m of moves)m.instanceMatrix.needsUpdate=true;
   for(let i=0;i<motes.count;i++){
     const f=angle*(.016+i%5*.004);
     tmp.position.set(w*((i*.618+2+Math.sin(f*17+i)*.012)%1-.5),19+17*Math.sin(f*19+i),h*((i*.754+f)%1-.5)*(falling?1:-1));
     tmp.scale.setScalar(.55+i%5*.21);tmp.rotation.set(i,angle+i,i*.5);tmp.updateMatrix();motes.setMatrixAt(i,tmp.matrix);
   }
   motes.instanceMatrix.needsUpdate=true;
   flare.opacity=.6+.12*Math.sin(angle*4);
   if(ballistic)rays();
   vault?.render(angle,frozen);
   rift?.render(angle,frozen);
   renderer.render(scene,camera);
 }
 function loop(time){
   if(frozen||dead)return;
   if(time-last>=30){
     angle+=Math.min(85,time-last)/1000;last=time;
     try{render();}catch{lost();return;}
   }
   frame=requestAnimationFrame(loop);
 }
 function update(next){
   if(farm&&w!==next.w)roster.clear();
   plan=next;w=next.w;h=next.h;
   if(vault){
     const depth=next.encounter.floor;
     falling=depth===3;
     moteMat.color.set(next.encounter.boss?0xff8441:dust[depth-1]??dust[0]);
   }
   const key=[w,h,next.tile,next.tint,next.sky,next.horizon,JSON.stringify(next.backdrop)].join('|');
   if(mapKey!==key){
    mapKey=key;Object.assign(camera,{top:h/2,bottom:-h/2,left:-w/2,right:w/2});camera.updateProjectionMatrix();
    if(rift)carveRift(floor.geometry,next);else floor.scale.set(w+2,h/sin+2,1);
    floorMap(id,next).then(tex=>{
      if(dead||mapKey!==key){tex.dispose();return;}
      floor.material.map?.dispose();floor.material.map=tex;floor.material.needsUpdate=true;ready=true;
      render();canvas.hidden=false;
    }).catch(lost);
   }
   if(ballistic)beams=next.marks.filter(m=>m.kind==='line'&&m.z>=10&&m.b<=5).slice(0,36);
   build(next);render();
 }
 canvas.className='gm-world';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
 canvas.addEventListener('webglcontextlost',lost);
 gpu?.lost.then(()=>{if(!dead)lost()});
 return {canvas,kind:gpu?'webgpu':'webgl2',update,
   motion(pause){
     if(frozen===pause)return;
     frozen=pause;cancelAnimationFrame(frame);
     if(!frozen)frame=requestAnimationFrame(loop);else render();
   },
   resize(x,y){if(x>0&&y>0){renderer.setSize(x,y,false);render()}},
   destroy(){
     if(dead)return;dead=true;cancelAnimationFrame(frame);
     canvas.removeEventListener('webglcontextlost',lost);
     for(const b of batches.values())b.mesh?.dispose();
     for(const g of Object.values(geo))g.dispose();
     vault?.dispose();rift?.dispose();
     sparks.dispose();sparks.geometry.dispose();weather.dispose();worn.dispose();
     motes.dispose();moteShape.dispose();moteMat.dispose();
     for(const a of [flare,standard,metal,lit,jewel,shadow,floor.material,floor.geometry,disk,floor.material.map,sun.shadow])a?.dispose();
     renderer.onDeviceLost=()=>{};renderer.dispose();
     if(gpu){canvas.getContext('webgpu')?.unconfigure();gpu.destroy()}else renderer.forceContextLoss();
     canvas.width=canvas.height=1;canvas.remove();
   }
 };
}
