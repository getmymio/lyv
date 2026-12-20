import * as T from '../vendor/three/three.core.min.js';
import {heroRig} from './dungeon-actors.js';
import {creatureRig} from './dungeon-creatures.js';

// The hinge runs through the back of the chest. Only the raised lid rotates.
const chest={
 bones:[{name:'base',parent:-1,x:0,y:0},{name:'lid',parent:0,x:0,y:.52,z:.1}],
 weights(x,y){
   const f=T.MathUtils.smoothstep(y-.22*x,.48,.56);
   return [[1,f],[0,1-f]];
 },
 pose(bones,t,{open,phase}){
   const lift=open?T.MathUtils.smoothstep(phase,.22,.74):0;
   bones[1].rotation.x=-1.08*lift;
   bones[0].rotation.z=open&&phase<.4?.043*Math.sin(phase*49):0;
 }
};

// Bind once for each outfit. Reuse the skin across all wearers and mirror
// the parent at placement, so left and right swings share the same clip.
function skin(geometry,rig){
 const positions=geometry.getAttribute('position');
 const indices=new Uint16Array(positions.count*4);
 const weights=new Float32Array(positions.count*4);
 for(let i=0;i<positions.count;i++){
   const influences=rig.weights(positions.getX(i),positions.getY(i),positions.getZ(i));
   if(influences.length>4)influences.sort((a,b)=>b[1]-a[1]);
   let total=0;
   for(let j=0;j<Math.min(4,influences.length);j++){
     const [bone,weight]=influences[j];
     indices[i*4+j]=bone;
     weights[i*4+j]=weight;
     total+=weight;
   }
   if(total>0)for(let j=0;j<4;j++)weights[i*4+j]/=total;
   else weights[i*4]=1;
 }
 geometry.setAttribute('skinIndex',new T.Uint16BufferAttribute(indices,4));
 geometry.setAttribute('skinWeight',new T.Float32BufferAttribute(weights,4));
}

function bind(mesh,rig){
 const pivots=rig.bones.map(({x,y,z})=>new T.Vector3(x,y,z??.35*y));
 const bones=rig.bones.map(()=>new T.Bone());
 const rest=bones.map((bone,i)=>{
   const {parent,name}=rig.bones[i];
   bone.name=name;
   (i?bones[parent]:mesh).add(bone);
   bone.position.copy(pivots[i]);
   if(i)bone.position.sub(pivots[parent]);
   return bone.position.clone();
 });
 mesh.updateMatrixWorld(true);
 mesh.bind(new T.Skeleton(bones));
 return (t,ctx)=>{
   for(let j=0;j<bones.length;j++){
     bones[j].position.copy(rest[j]);
     bones[j].quaternion.identity();
     bones[j].scale.setScalar(1);
   }
   rig.pose(bones,t,ctx);
 };
}

export function rigLibrary(models,rigFor=null){
 const library=new Map();
 return {
   create(key){
     const canonical=key.replace(/:right$/,'');
     if(!library.has(canonical)){
       const [,name,path]=canonical.split(':');
       const rig=rigFor?rigFor(canonical):path?heroRig(name):name==='chest'?chest:creatureRig(name);
       const asset=models.get(canonical);
       const geometry=asset.geometry();
       rig?.prepare?.(geometry,path);
       if(rig)skin(geometry,rig);
       library.set(canonical,{geometry,material:asset.material,rig});
     }
     const {geometry,material,rig}=library.get(canonical);
     const mesh=rig?new T.SkinnedMesh(geometry,material):new T.Mesh(geometry,material);
     mesh.frustumCulled=false;
     mesh.castShadow=true;
     mesh.receiveShadow=true;
     const pose=rig?bind(mesh,rig):null;
     return {mesh,pose,dispose(){mesh.removeFromParent();mesh.skeleton?.dispose();}};
   },
   dispose(){
     for(const item of library.values())item.geometry.dispose();
     library.clear();
     models.dispose();
   }
 };
}
