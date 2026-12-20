// Render distinct scenery planes through one orthographic camera. Live SVG
// actors and accessible labels sit above this canvas so they stay pin-sharp.
import * as T from '../vendor/three/three.core.min.js';

import {normalField} from './materials.js';

function surfaceMaterial(plane,tex,w,h){
  const props={map:tex,transparent:true,depthWrite:false};
  const tile=plane.materialTile;
  if(!tile)return new T.MeshBasicMaterial(props);
  const n=tile.tile.width;
  const normalMap=new T.DataTexture(normalField(tile),n,n);
  normalMap.flipY=true;
  normalMap.wrapS=normalMap.wrapT=T.MirroredRepeatWrapping;
  normalMap.repeat.set(w/tile.size,h/tile.dy);
  normalMap.offset.y=1-h/tile.dy;
  normalMap.magFilter=T.LinearFilter;
  normalMap.minFilter=T.LinearMipmapLinearFilter;
  normalMap.generateMipmaps=true;
  normalMap.needsUpdate=true;
  const liquid=tile.type===2,metal=tile.type===7;
  return new T.MeshStandardMaterial({...props,normalMap,
    normalScale:new T.Vector2(.52,.52),roughness:liquid?.32:metal?.5:.92,
    metalness:metal?.15:.01});
}

export async function createTerrain(id,retro,onLost) {
  const backend=new URLSearchParams(location.search).get('gpu');
  if(backend==='off')return null;
  let canvas=document.createElement('canvas'),renderer;
  if(backend!=='webgl2'&&navigator.gpu){
    try {
      const {WebGPURenderer}=await import('../vendor/three/three.webgpu.min.js');
      renderer=new WebGPURenderer({canvas,alpha:true,antialias:false});
      // Use our explicit WebGL path when the browser advertises WebGPU
      // but returns no adapter. Some embedded browsers disable both.
      renderer._getFallback=null; // pinned Three r180
      await renderer.init();
    }catch{
      renderer?.dispose?.();renderer=null;
      canvas=document.createElement('canvas');
    }
  }
  if(!renderer){
    const {WebGLRenderer}=await import('../vendor/three/three.module.min.js');
    const context=canvas.getContext('webgl2',{alpha:true,antialias:false,powerPreference:'low-power'});
    if(!context)return null;
    renderer=new WebGLRenderer({canvas,context,alpha:true,antialias:false,powerPreference:'low-power'});
  }
  const kind=renderer.backend?.isWebGPUBackend?'webgpu':'webgl2';
  const camera=new T.OrthographicCamera(-1,1,1,-1,1,600);
  camera.position.z=320;
  const scene=new T.Scene(),quad=new T.PlaneGeometry(1,1);
  const layers=[];
  let props;
  try {
    if(id==='farm'||id==='trade')props=(await import('./miniatures.js')).createMiniatures(scene,id);
    if(id==='estate'||id==='party')props=(await import('./tabletop.js')).createTabletop(scene,id);
    if(id==='cart'||id==='merchant')props=(await import('./craft.js')).createCraft(scene,id);
    if(id==='dungeon')props=(await import('./treasure.js')).createTreasure(scene);
  }catch{ /* Keep illustrated props visible if an optional scene fails. */ }
  let angle=0,frame=0,prev=0,frozen=true,dead=false;
  const chill=['village','cart'].includes(id),cavern=['dungeon','air','lift','merchant','tavern','train','raid'].includes(id);
  const sea=['aquarium','checkpoint','trade','water'].includes(id);
  const sparks=new T.InstancedMesh(new T.OctahedronGeometry(1,0),
    new T.MeshStandardMaterial({color:chill?0xebfbff:sea?0x9ce6ff:cavern?0xffbb59:0xf9df89,
      emissive:chill?0x83ccff:cavern?0xd67a27:0x776a31,roughness:.64,
      transparent:true,opacity:chill?.74:.59,depthWrite:false}),chill?142:59);
  const sun=new T.DirectionalLight(0xfff0d4,2.9);
  sun.position.set(-200,210,170);
  const dust=new T.Object3D();
  sparks.renderOrder=30;sparks.frustumCulled=false;
  if(!retro)scene.add(new T.HemisphereLight(0xf3faff,0xaaa5c8,2.05),sun,sparks);
  const clear=()=>{
    for(const l of layers){scene.remove(l);l.material.map.dispose();l.material.normalMap?.dispose();l.material.dispose();}
    layers.length=0;
  };
  function render(){
    if(dead||!layers.length)return;
    if(!retro){
      const h=camera.top*2,w=camera.right*2;
      props?.animate(angle);
      sun.position.x=-200+34*Math.sin(angle*.23);
      layers.forEach((l,i)=>{
        if(l.material.normalMap&&l.userData.water){
          l.material.normalMap.offset.x=.033*Math.sin(angle*.6);
          l.material.normalMap.offset.y=l.userData.baseY+.026*Math.cos(angle*.51);
        }
        const depth=(i+1)/layers.length;
        l.position.x=depth*2.3*Math.sin(angle*.2+i*.5);
        l.position.y=depth*1.6*Math.cos(angle*.16+i*.5);
      });
      for(let i=0;i<sparks.count;i++){
        const t=angle*(.024+.003*(i%9));
        const x=w*((i*.754877666+.008*Math.sin(t*13+i)+2)%1-.5);
        const y=h*((i*.56984+t)%1-.5)*(chill?-1:1);
        const scale=(.54+(i%6)*.19)*(1+.32*Math.sin(t*33+i));
        dust.position.set(x,y,35+i%22);
        dust.rotation.set(t*7,i+t*5,i+t*11);
        dust.scale.set(scale,scale*(chill?1.1:1.76),scale*.65);
        dust.updateMatrix();sparks.setMatrixAt(i,dust.matrix);
      }
      sparks.instanceMatrix.needsUpdate=true;
    }else layers[0].material.map.needsUpdate=true;
    renderer.render(scene,camera);
  }
  function animate(time){
    if(dead||frozen||!layers.length)return;
    if(time-prev>=(retro?32:49)) {
      angle+=Math.min(100,time-prev)/1000;
      prev=time;
      try {render();}catch{onLost();return;}
    }
    frame=requestAnimationFrame(animate);
  }
  function motion(still){
    frozen=still;
    cancelAnimationFrame(frame);
    if(!dead&&!still&&layers.length&&(!retro||id!=='nonogram'))frame=requestAnimationFrame(animate);
  }
  function setPlanes(planes,viewport){
    if(dead||!planes[0])return;
    clear();
    const {w,h}=viewport;
    camera.left=-w/2;camera.right=w/2;camera.top=h/2;camera.bottom=-h/2;
    camera.updateProjectionMatrix();
    if(canvas.width!==planes[0].width||canvas.height!==planes[0].height)renderer.setSize(planes[0].width,planes[0].height,false);
    planes.forEach((plane,i)=>{
      const tex=new T.CanvasTexture(plane);
      tex.colorSpace=T.SRGBColorSpace;
      tex.generateMipmaps=false;
      tex.minFilter=tex.magFilter=retro?T.NearestFilter:T.LinearFilter;
      const l=new T.Mesh(quad,surfaceMaterial(plane,tex,w,h));
      l.userData={water:plane.materialTile?.type===2,baseY:l.material.normalMap?.offset.y};
      l.scale.set(w+(retro?0:7),h+(retro?0:6),1);l.position.z=2*i;l.renderOrder=i;
      layers.push(l);scene.add(l);
    });
    render();
    motion(frozen);
  }
  canvas.className='gm-gpu';
  canvas.addEventListener('webglcontextlost',onLost);
  renderer.backend?.device?.lost?.then(()=>{if(!dead)onLost();});
  return {kind,canvas,setPlanes,motion,render,models:!!props,
    update(s){props?.update(s);if(props&&frozen)render();},destroy(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);
    canvas.removeEventListener('webglcontextlost',onLost);
    props?.destroy();clear();quad.dispose();sparks.geometry.dispose();sparks.material.dispose();sparks.dispose();
    // Three disposes its caches. Release the per-stage device as well, or
    // a long show can retain every prior output's swapchain and textures.
    const device=renderer.backend?.device;
    renderer.onDeviceLost=()=>{};
    renderer.dispose();
    if(device){
      canvas.getContext('webgpu')?.unconfigure();
      device.destroy();
    }else renderer.forceContextLoss?.();
    canvas.width=canvas.height=1;
    canvas.remove();
  }};
}
