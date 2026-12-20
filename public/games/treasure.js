import {chamberLayout} from './caverns.js';
import * as T from '../vendor/three/three.core.min.js';

// The lid rotates about the rear hinge. The light follows the trap and
// the amount of gold in the strongbox follows the live reward.
export function createTreasure(scene) {
  const trunk=new T.Group(),lid=new T.Group(),body=new T.Group();
  scene.add(trunk);trunk.add(body,lid);
  const unit=new T.BoxGeometry(),coin=new T.CylinderGeometry(5,5,1.7,12);
  const jewel=new T.OctahedronGeometry(1);
  const helper=new T.Object3D(),tint=new T.Color();
  const materials=new Set();
  function batch(group,geometry,max,properties={}){
    const material=new T.MeshStandardMaterial({roughness:.58,metalness:.19,transparent:true,...properties});
    materials.add(material);
    const mesh=new T.InstancedMesh(geometry,material,max);
    mesh.renderOrder=16;mesh.count=0;mesh.frustumCulled=false;group.add(mesh);
    return mesh;
  }
  function add(mesh,color,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0){
    helper.position.set(x,y,z);helper.rotation.set(rx,ry,rz);helper.scale.set(w,h,d);
    helper.updateMatrix();
    mesh.setMatrixAt(mesh.count,helper.matrix);mesh.setColorAt(mesh.count++,tint.set(color));
  }
  const base=batch(body,unit,70),top=batch(lid,unit,70);
  const coins=batch(body,coin,80,{metalness:.35,roughness:.25,emissive:0xbc5909,emissiveIntensity:.56});
  const gems=batch(body,jewel,8,{emissive:0x189fa2,emissiveIntensity:.45});
  const brass='#ffc551',iron='#472440',wood=['#883426','#c75031','#952631'];
  for(let i=0;i<4;i++){
    const y=-12+i*7.4;
    add(base,wood[i%3],0,y,21,89,7,4);add(base,wood[(i+1)%3],0,y,-21,89,7,4);
    for(const sign of [-1,1])add(base,'#762d25',sign*43,y,0,4,7,42);
  }
  for(let j=0;j<9;j++){
    const angle=(j+.5)*Math.PI/9;
    const y=22*Math.sin(angle),z=22+22*Math.cos(angle);
    add(top,wood[j%3],0,y,z,91,4,7.8,Math.PI*.5-angle);
    for(const sign of [-1,1])add(top,brass,sign*32,y,z,7,6,8.4,Math.PI*.5-angle);
  }
  for(const sign of [-1,1]){
    add(base,brass,0,sign*14,0,94,4,50);
    add(base,brass,sign*32,0,23,7,30,4);
    add(base,brass,sign*45,0,0,3,31,48);
    for(let i=0;i<5;i++){
      add(base,iron,sign*32,i*6-12,25,2,2,2);
      const h=20*Math.sqrt(1-((i-2)/2.6)**2);
      add(top,'#682827',sign*44,h/2,5+i*8.4,2,h,8.8);
    }
  }
  add(top,brass,0,0,23,95,4,50);
  add(top,iron,0,-1,48,20,24,3);
  add(top,brass,0,-1,50,17,21,3);
  add(top,iron,0,0,52,8,8,1,0,0,Math.PI*.25);
  add(top,iron,0,-5,52,4,9,1);
  lid.position.set(0,17,-22);
  for(let i=0;i<80;i++) {
    const a=i*2.39996,r=(1-i/100)*Math.sqrt((i*71)%93)/10;
    add(coins,i%2?'#ffda43':'#fff3a6',r*36*Math.cos(a),8+i*.15+3*Math.sin(5*a),r*17*Math.sin(a),1,1,1,.43*Math.sin(i),0,.48*Math.cos(i));
  }
  for(let i=0;i<5;i++)add(gems,i%2?'#42fdf6':'#78bbff',i*13-27,16,6*Math.sin(i),5,9,5,0,0,.41*Math.cos(i*7));
  const glow=document.createElement('canvas');glow.width=glow.height=128;
  const ctx=glow.getContext('2d'),grad=ctx.createRadialGradient(64,64,0,64,64,64);
  grad.addColorStop(0,'#fff9d9');grad.addColorStop(.21,'#ffbd43a0');
  grad.addColorStop(.63,'#ff8b323a');grad.addColorStop(1,'#ff711600');
  ctx.fillStyle=grad;ctx.fillRect(0,0,128,128);
  const flame=new T.CanvasTexture(glow),lightMaterial=new T.MeshBasicMaterial({map:flame,opacity:.52,transparent:true,depthWrite:false,blending:T.AdditiveBlending});
  const lights=new T.InstancedMesh(new T.PlaneGeometry(),lightMaterial,13);
  lights.renderOrder=12;lights.frustumCulled=false;scene.add(lights);
  let open=false,shine=false,angle=0,sources=[];
  function update(s){
    const {w,h,portrait:t}=s.viewport;
    const {chambers,rw,rh}=chamberLayout(t);
    const [cx,cy]=chambers.at(-1);
    trunk.position.set(cx-w/2,h/2-cy,130);
    trunk.rotation.set(.32,-.38,.06);trunk.scale.setScalar(t?1.65:1.22);
    sources=chambers.flatMap(([x,y])=>[[x-rw+35,y-rh+22],[x+rw-36,y+rh-55]])
      .map(([x,y])=>[x-w/2,h/2-y]);
    sources.push([cx-w/2,h/2-cy+11]);
    shine=s.lit||Object.values(s.kits).filter(k=>k===1).length>=s.quota;
    open=s.last?.action==='loot';
    coins.count=Math.min(80,14+s.reward*6);
    gems.count=shine?5:0;
  }
  function animate(t){
    const target=open?-1.52:shine?-.46:-.015;
    angle+=(target-angle)*.24;
    lid.rotation.x=angle-.028*Math.sin(t*3);
    trunk.rotation.y=-.39+.09*Math.sin(t*.97);
    for(let i=0;i<sources.length;i++){
      const [x,y]=sources[i],size=i===12?(shine?291:206):108+13*Math.sin(i+t*6)+7*Math.cos(i+t*8);
      helper.position.set(x,y,60);helper.rotation.set(0,0,0);helper.scale.set(size,size,1);helper.updateMatrix();
      lights.setMatrixAt(i,helper.matrix);
    }
    lights.instanceMatrix.needsUpdate=true;
  }
  return {update,animate,destroy(){
    scene.remove(lights,trunk);
    lights.dispose();lights.geometry.dispose();lightMaterial.dispose();flame.dispose();
    for(const m of [coins,gems,base,top])m.dispose();
    for(const g of [unit,jewel,coin])g.dispose();
    for(const m of materials)m.dispose();
  }};
}
