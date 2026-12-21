import * as T from '../vendor/three/three.core.min.js';
import {workshop} from './port-kit.js';
import {pawn,die} from './port-pieces.js';
import {paint,roofs} from './port-layout.js';
import {sea,promenade,prize,sail} from './port-quays.js';
import {landmark,house,wheel,wheelPivot,cabinRadius,cabinCount,cabin} from './port-models.js';

async function renderer(){
  if(navigator.gpu&&new URLSearchParams(location.search).get('gpu')!=='webgl2'){
    let gpu;
    try{
      const {WebGPURenderer}=await import('../vendor/three/three.webgpu.min.js');
      gpu=new WebGPURenderer({antialias:true});gpu._getFallback=null;
      await gpu.init();return gpu;
    }catch{gpu?.dispose();gpu?.backend?.device?.destroy()}
  }
  const {WebGLRenderer}=await import('../vendor/three/three.module.min.js');
  return new WebGLRenderer({antialias:true,powerPreference:'high-performance'});
}
const pi=Math.PI,up=18;
function slab(w,d,r=16){
  const x=w/2,y=d/2;
  const a=new T.Shape();
  a.moveTo(-x+r,y);a.lineTo(x-r,y);a.absarc(x-r,y-r,r,pi/2,0,true);
  a.lineTo(x,-y+r);a.absarc(x-r,-y+r,r,0,-pi/2,true);
  a.lineTo(-x+r,-y);a.absarc(-x+r,-y+r,r,-pi/2,-pi,true);
  a.lineTo(-x,y-r);a.absarc(-x+r,y-r,r,pi,pi/2,true);
  return a;
}
export async function portWorld(lost){
  const gpu=await renderer(),canvas=gpu.domElement;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-960,960,540,-540,10,7500);
  const build=workshop(),cache=new Map(),materials=new Map();
  const enamel=new T.MeshStandardMaterial({vertexColors:true,roughness:.77,side:T.DoubleSide});
  const sky=new T.HemisphereLight('#fffaff','#958fc0',1.84);
  const sun=new T.DirectionalLight('#fff1ce',2.05);
  sun.position.set(-1150,2130,860);
  gpu.shadowMap.enabled=true;gpu.shadowMap.type=T.PCFShadowMap;
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-1460,right:1460,bottom:-1480,top:1480,near:100,far:4900});
  sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=1.2;sun.shadow.bias=-.00022;
  sun.shadow.camera.updateProjectionMatrix();
  scene.add(sky,sun);
  camera.position.set(0,3200,2400);camera.lookAt(0,0,0);
  canvas.className='port-world';
  const mat=(color)=>{
    if(!materials.has(color))materials.set(color,new T.MeshStandardMaterial({color,roughness:.86}));
    return materials.get(color);
  };
  function mesh(owner,g,m=enamel,shadows=true){
    const obj=new T.Mesh(g,m);owner.add(obj);obj.castShadow=obj.receiveShadow=shadows;
    return obj;
  }
  function model(owner,id,bake){
    if(!cache.has(id))cache.set(id,build(bake));
    return mesh(owner,cache.get(id));
  }
  function paper(image,lit=true){
    const map=new T.CanvasTexture(image);
    map.colorSpace=T.SRGBColorSpace;
    return lit?new T.MeshStandardMaterial({map,roughness:1}):new T.MeshBasicMaterial({map});
  }
  let layout,board,rotor,pods,seconds=0,lastRound=-1,closeAt=-10,dice,featured;
  const groups=new Map(),prizes=[],ships=[],boroughs=[];
  const fixed=new Set();
  function clear(){
    scene.remove(board);fixed.forEach(x=>x.dispose());fixed.clear();
    groups.clear();prizes.length=ships.length=boroughs.length=0;
  }
  const fix=x=>{fixed.add(x);return x};
  const point=(x,y,obj,height=0)=>obj.position.set(x-layout.w/2,height,(y-layout.h/2+.6*height)/.8);
  function solid(w,d,h,r,b){
    const g=new T.ExtrudeGeometry(slab(w-b*2,d-b*2,r),{depth:h,bevelThickness:b,bevelSize:b,bevelSegments:3,curveSegments:4});
    g.rotateX(-pi/2);g.translate(0,-h-b,0);return fix(g);
  }
  function assemble(l){
    if(board)clear();
    layout=l;board=new T.Group();scene.add(board);
    const {w,h,cw,ch,field:f}=l;
    Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
    camera.updateProjectionMatrix();
    const water=fix(paper(sea(l),false));fix(water.map);
    const ocean=mesh(board,fix(new T.PlaneGeometry(w,h/.8+60)),water,false);
    ocean.rotation.x=-pi/2;ocean.position.y=-22;
    const backing=mesh(board,solid(l.w-19,(l.h-l.top-l.bottom-18)/.8,25,32,7),mat('#134769'));
    point(f.x,f.y,backing,-19);
    // The water sits just inside the lacquered board edge.
    ocean.scale.set((f.w+24)/w,((f.h+16)/.8)/(h/.8+60),1);
    point(f.x,f.y,ocean,-17);
    scene.background=new T.Color('#095278');
    const stone=solid(cw-3,ch/.8-5,18,14,5);
    const rim=solid(cw-1,ch/.8-2,8,15,3);
    const ribbon=solid(cw-8,43,5,8,4);
    for(const t of l.tiles){
      const base=mesh(board,rim,mat('#174661'));
      point(t.x,t.y,base,up);base.position.y-=20;
      const slab=mesh(board,stone,mat('#fff6d6'));
      point(t.x,t.y,slab,up);slab.receiveShadow=true;
      const trim=mesh(board,ribbon,mat(t.color));
      point(t.x,t.y-t.h/2+22,trim,up+4);
      prizes.push({base,slab,trim});
    }
    const city=new T.Group();board.add(city);point(f.x,f.y,city,0);
    const hubs=l.hubs.map(p=>[p.x-f.x,(p.y-f.y)/.8,p.color]);
    const shore=mesh(city,fix(build(k=>promenade(k,l.tall,hubs))));
    shore.receiveShadow=true;
    for(const [i,[x,z]] of hubs.entries()){
      const hall=new T.Group();city.add(hall);
      hall.position.set(x,15,z+14);hall.scale.setScalar(l.tall?1.36:1.31);
      hall.rotation.y=[.31,-.22,.24,-.28,.27,-.24][i];
      model(hall,'hall'+i,k=>landmark(k,i));
      boroughs.push({x,z,city,hall});
      if(i!==4)continue;
      rotor=new T.Group();rotor.position.set(...wheelPivot);hall.add(rotor);
      model(rotor,'rim',k=>wheel(k)).position.y=-wheelPivot[1];
      pods=Array.from({length:cabinCount},(_,j)=>model(hall,'pod'+j,k=>cabin(k,j)));
    }
    for(const side of [-1,1])for(const j of [-1,1]){
      const obj=model(city,'ship'+side,k=>sail(k,side===1?'#ef4640':'#ffb224'));
      ships.push({obj,side,j});
    }
  }
  function update(l,s){
    const resized=layout?.w!==l.w;
    if(resized)assemble(l);
    const changed=!resized&&lastRound>=0&&lastRound!==s.round&&s.round>1;
    if(changed)closeAt=seconds;
    else if(resized||s.round===1)closeAt=-10;
    lastRound=s.round;
    layout=l;
    const side=l.star?.roll||6;
    if(side!==featured||resized){
      if(dice)board.remove(dice);
      dice=model(board,'die'+side,k=>die(k,side));featured=side;
    }
    dice.scale.setScalar(1.34);
    for(const t of l.tiles){
      const d=s.track[t.j],slot=prizes[t.j],id=d.jackpot?'jackpot':d.kind;
      slot.slab.material=mat(d.jackpot?'#ffe492':t.j===0?'#e2fff1':'#fff6d6');
      if(id!==slot.kind){
        slot.reward?.removeFromParent();
        slot.reward=model(board,id,k=>prize(k,id));slot.kind=id;
      }
      const obj=slot.reward;
      obj.visible=t.n<=1;
      obj.scale.setScalar(t.n?1.03:d.jackpot?1.46:1.35);
      obj.rotation.y=t.n?.32:-.29;
      point(t.x-(t.n?57:0),t.y+(t.n?22:24),obj,up+1);
    }
    for(const [i,hub] of boroughs.entries()){
      const investment=s.seats.reduce((sum,p)=>sum+p.levels[i],0);
      const tier=Math.min(4,Math.ceil(investment*3/Math.max(1,s.seats.length)));
      if(hub.tier!==tier){
        hub.mini?.removeFromParent();hub.tier=tier;
        if(tier){
          const o=model(hub.city,'inn'+[tier,i],k=>house(k,tier,i,roofs[i]));
          o.scale.setScalar(.66);o.rotation.y=hub.x>0?-.38:.38;
          o.position.set(hub.x+(hub.x>0?-94:94),11,hub.z-50);hub.mini=o;
        }
      }
    }
    const active=new Set();
    for(const p of l.people){
      if(!p.scale)continue;
      const {seat:u}=p,n=u.number,style=(n+u.home*4+Math.floor((n+5)/6))%6;
      let entry=groups.get(n);
      if(!entry||entry.style!==style){
        entry?.obj.removeFromParent();
        const obj=model(board,'pawn'+style,k=>pawn(k,style,paint[style]));
        entry={obj,style};groups.set(n,entry);
      }
      active.add(n);
      if(changed)entry.start=entry.end;
      entry.end=p;
      entry.obj.rotation.y=p.x>l.w/2?-.23:.23;
    }
    for(const [n,g] of groups)if(!active.has(n)){board.remove(g.obj);groups.delete(n)}
    sun.shadow.needsUpdate=true;
    sun.shadow.autoUpdate=false;
  }
  function render(dt){
    if(!board)return;
    seconds+=dt;
    const age=seconds-closeAt,{field:f,tiles}=layout;
    rotor.rotation.z=seconds*.29;
    pods.forEach((pod,j)=>{
      const a=rotor.rotation.z+2*pi*j/cabinCount;
      pod.position.set(cabinRadius*Math.cos(a),wheelPivot[1]+cabinRadius*Math.sin(a),0);
    });
    for(const {obj,side,j} of ships){
      const t=seconds*.55+j*3+side*2;
      obj.position.set(side*(f.w*.414+Math.sin(t)*21),-18,j*(f.h*.435+Math.cos(t)*30));
      obj.rotation.set(0,side*.48,Math.sin(2*t)*.09);
    }
    const flight=layout.star?Math.max(0,1-age/.65):0;
    point(f.x+flight*80,f.y+1,dice,92);
    dice.position.y+=80*Math.sin(pi*flight);
    dice.rotation.set(flight*pi*2,.37+flight*pi*2,-flight*pi);
    for(const {obj,start,end} of groups.values()){
      const {seat:u}=end;
      const t=(age-.23-(u.number%4)*.035)/.165;
      const jumping=start&&u.steps>0&&t<u.steps;
      if(!jumping){
        point(end.x,end.y,obj,up+1);obj.scale.setScalar(end.scale);continue;
      }
      const j=Math.max(0,Math.floor(t)),b=Math.max(0,t-j);
      const a=j?tiles[(u.from+j)%24]:start;
      const c=j+1===u.steps?end:tiles[(u.from+j+1)%24];
      point(a.x+(c.x-a.x)*b,a.y+(c.y-a.y)*b,obj,up+1);
      obj.position.y+=Math.sin(pi*b)*72;
      obj.scale.setScalar(start.scale+(end.scale-start.scale)*Math.max(0,t)/u.steps);
    }
    // Re-bake directional shadows on the landing, then keep them cached.
    if(age<1.56||canvas.dataset.moving==='1')sun.shadow.needsUpdate=true;
    gpu.render(scene,camera);
    canvas.dataset.moving=age<1.56?'1':'0';
    const info=gpu.info.render;
    canvas.dataset.draws=info.drawCalls??info.calls;
    canvas.dataset.triangles=info.triangles;
  }
  canvas.addEventListener('webglcontextlost',lost);
  return {canvas,kind:gpu.isWebGPURenderer?'webgpu':'webgl2',update,render,
    resize(w,h){if(w&&h)gpu.setSize(w,h,false)},
    destroy(){
      canvas.removeEventListener('webglcontextlost',lost);
      if(board)clear();
      for(const item of [...cache.values(),...materials.values(),enamel])item.dispose();
      sun.shadow.dispose();gpu.dispose();gpu.backend?.device?.destroy();canvas.remove();
    }};
}
