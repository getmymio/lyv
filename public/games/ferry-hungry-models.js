// Original harbour kit. Each instanced assembly is lit once and baked to a
// transparent sprite. Both orientations can animate without a live GPU pass.
import * as THREE from '../vendor/three/three.module.min.js';

const brass='#ffbd4e',wood='#a44721',oak='#60282a',pine='#eb9242';
const steel='#284054',deep='#0e2639',cream='#fff0c4',tomato='#ee452c';
const hulls=['#ed5531','#0aa895','#7d508d'];

export function harbourModels(){
  const canvas=document.createElement('canvas');
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl)return null;
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-150,150,88,-88,1,1300);
  const key=new THREE.DirectionalLight(0xffe6bb,2.1),rim=new THREE.DirectionalLight(0xffc18d,1.8);
  key.position.set(-104,154,90);rim.position.set(75,65,-87);
  scene.add(new THREE.HemisphereLight(0xfff4ff,0xffbc90,1.95),key,rim);
  const material=new THREE.MeshLambertMaterial(),transform=new THREE.Object3D(),paint=new THREE.Color();
  const batches=[];
  function shape(geometry,limit){
    const batch=new THREE.InstancedMesh(geometry,material,limit);
    batch.frustumCulled=false;batch.count=0;batches.push(batch);scene.add(batch);
    return (x,y,z,w,h,d,color,angle=0,roll=0,turn=0)=>{
      transform.position.set(x,y,z);transform.rotation.set(angle,turn,roll);transform.scale.set(w,h,d);
      transform.updateMatrix();
      batch.setMatrixAt(batch.count,transform.matrix);
      batch.setColorAt(batch.count++,paint.set(color));
    };
  }
  const box=shape(new THREE.BoxGeometry(),350);
  const rod=shape(new THREE.CylinderGeometry(1,1,1,24),110);
  const globe=shape(new THREE.SphereGeometry(1,20,12),70);
  const ring=shape(new THREE.TorusGeometry(1,.23,8,24),40);
  function bake(width,height,y,pitch,turn){
    for(const batch of batches){
      batch.instanceMatrix.needsUpdate=true;
      if(batch.instanceColor)batch.instanceColor.needsUpdate=true;
    }
    camera.left=-width/2;camera.right=width/2;camera.top=height/2;camera.bottom=-height/2;
    camera.position.set(600*turn,y+600*pitch,600);camera.lookAt(0,y,0);camera.updateProjectionMatrix();
    renderer.setSize(width*3,height*3,false);
    renderer.render(scene,camera);
    const sprite=document.createElement('canvas');
    sprite.width=canvas.width;sprite.height=canvas.height;
    sprite.getContext('2d').drawImage(canvas,0,0);
    for(const batch of batches)batch.count=0;
    return sprite;
  }
  function stall(west){
    const enamel=west?'#058679':'#d83f27',trim=west?'#43dfba':'#ff9554';
    box(0,15,0,277,27,98,oak);
    box(0,21,5,277,31,98,enamel);
    box(0,79,-44,255,89,7,oak);
    for(let i=-10;i<=10;i++)box(i*12,80,-40,11,83,5,i%2?'#6d312a':'#5b2524');
    for(const sign of [-1,1]){
      const x=sign*129;
      box(x,81,-24,19,99,55,wood);
      box(x,80,6,15,104,7,oak);
      box(x-3,81,11,6,100,4,pine);
      for(const y of [41,108,124])box(x,y,-6,22,6,42,brass);
      for(let j=0;j<3;j++){
        const hx=sign*(112-15*j);
        rod(hx,56,-18,6,5,6,oak);
        rod(hx,68,-18,6,19+j*3,6,[tomato,brass,'#3dbb81'][j]);
        rod(hx,79+j*1.5,-18,3,7,3,cream);
      }
      box(sign*95,53,-20,66,6,30,pine);
    }
    box(0,41,5,284,10,104,wood);
    for(let i=0;i<6;i++)box(0,48,-36+i*17,284,6,16.5,i%2?pine:'#d97831');
    box(0,42,57,283,4,4,brass);
    box(0,22,55,256,30,4,steel);
    for(const x of [-135,135]){
      box(x,21,55,12,32,5,brass);
      for(const y of [12,28])globe(x,y,58,2.7,2.7,2,oak);
    }
    // Rolled fabric, alternating stripe and hem, brass finials.
    box(0,129,-27,280,8,51,enamel);
    rod(0,136,-52,4,284,4,pine,0,Math.PI/2);
    for(const x of [-142,142])globe(x,136,-52,5,5,5,brass);
    for(let i=-6;i<=6;i++){
      const tint=i%2?cream:enamel,x=i*21.7;
      box(x,137,-38,21.7,4,31,tint,.089);
      box(x,132,-10,21.7,4,30,tint,.285);
      box(x,124,8,21.7,5,14,tint,.76);
      globe(x,116,12,10.9,8,4,tint);
      box(x,120,12,21.7,8,6,tint);
      box(x,116,16,21.7,1.6,1,i%2?'#ffd371':trim);
    }
    return bake(300,176,69,.36,-.044);
  }
  function ferry(boat){
    const tint=hulls[boat-1];
    // Tapered hull with a stepped bow, deck, rubbing strake and portholes.
    for(let i=0;i<11;i++){
      const span=235+i*6.5;
      box(i*1.6-8,i*3,0,span,3.2,61+i*2,i<3?deep:i===8?cream:i===10?brass:tint);
    }
    box(-9,53,-8,223,44,60,cream);
    box(-8,37,22,216,5,5,wood);
    box(-9,76,-8,239,6,68,tint);
    box(-9,79,-8,239,3,68,brass);
    for(let j=-3;j<=3;j++){
      const x=j*30-9;
      box(x,56,22,26,25,4,steel);
      box(x,55,25,21,20,2,'#185775');
      box(x,62,26,20,3,1,'#90dce7');
      box(x,65,26,20,2,2,deep);
      // Passengers waiting at the rail.
      if(j!==1){
        globe(x,53,28,6,6,5,j%2?'#a9512a':'#ffbe79');
        globe(x,57,28,7,4,5,oak);
        globe(x,45,28,8,5,5,j%2?brass:tomato);
      }
    }
    for(let i=-6;i<=6;i++){
      const x=i*21+3;
      rod(x,38,38,1,17,1,cream);
      if(i%2===0)rod(x,16,37,5,3,5,deep,Math.PI/2);
      else if(i%3===0||i===-5){
        ring(x,27,43,10,10,10,tomato);
        for(const s of [-1,1]){
          box(x+s*10,27,44,5,7,5,cream);box(x,27+s*10,44,7,5,5,cream);
        }
      }
    }
    rod(0,46,38,1.6,265,1.6,cream,0,Math.PI/2);
    for(const x of boat===2?[-75,-41]:[-68]){
      rod(x,94,-9,13,28,13,deep);
      rod(x,98,-9,13.5,10,13,tomato);
      rod(x,110,-9,15,5,15,steel);
    }
    box(48,92,-12,72,24,35,cream);
    box(48,106,-12,80,6,40,tint);
    for(let i=-1;i<=1;i++)box(48+i*21,94,6,17,14,2,steel);
    rod(114,76,-9,2,92,2,oak);
    globe(114,123,-9,4,4,4,brass);
    return bake(356,156,61,.21,-.13);
  }
  try{
    return {west:stall(true),east:stall(false),boats:[1,2,3].map(ferry)};
  }finally{
    for(const batch of batches){batch.geometry.dispose();batch.dispose()}
    material.dispose();renderer.dispose();renderer.forceContextLoss();
  }
}
