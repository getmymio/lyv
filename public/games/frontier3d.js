// Low-poly painted miniatures, using the same orthographic ground positions as the SVG.
import * as T from '../vendor/three/three.module.min.js';
import {hues,palettes,positions,battleLabels} from './frontiers.js';
import {atmosphere,lanternMaterial,flowingRiver,surfaceMaterials} from './fieldlight.js';
export {battleLabels};
const tilt=52*Math.PI/180,scale=50;
const turn=Math.PI*2;
const shade=(c,p)=>new T.Color(c).multiplyScalar(p);
function brush(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  ctx.fillStyle='#fff'; ctx.fillRect(0,0,256,256);
  let n=4519;
  const random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
  for(let i=0;i<580;i++){
    ctx.fillStyle='rgba(64,52,98,'+random()*.085+')';
    ctx.beginPath();
    ctx.ellipse(256*random(),256*random(),4+random()*22,2+random()*4,-.6,0,turn);
    ctx.fill();
  }
  const tex=new T.CanvasTexture(canvas);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;
  tex.colorSpace=T.SRGBColorSpace;
  return tex;
}
// Brush the terrain in map coordinates. Water cuts through the biome below
// the masonry, so bridges, footing, impacts and controls share one transform.
function chart(s,map){
  const {w,h,k,paths,portrait}=map;
  const art=document.createElement('canvas');
  const resolution=1.5;
  art.width=w*resolution;art.height=h*resolution;
  const g=art.getContext('2d');
  g.scale(resolution,resolution);
  let seed=1013;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  const [ocean,land,grass,road,rim]=palettes[s.mode];
  const snow=s.mode==='aram',fire=s.mode==='doom',rift=s.mode==='rift';
  const wash=g.createLinearGradient(0,0,w*.35,h);
  wash.addColorStop(0,grass);wash.addColorStop(.6,land);wash.addColorStop(1,ocean);
  g.fillStyle=wash;g.fillRect(0,0,w,h);
  const spot=(x,y,r,c)=>{
    const stain=g.createRadialGradient(x,y,0,x,y,r);
    stain.addColorStop(0,c);stain.addColorStop(1,c.slice(0,7)+'00');g.fillStyle=stain;
    g.fillRect(x-r,y-r,2*r,2*r);
  };
  for(let i=0;i<90;i++)spot(rng()*w,rng()*h,(30+rng()*100)*k,i%3?'#19184177':'#fdd85e55');
  const dot=(x,y,size,color)=>{
    g.fillStyle=color;
    g.beginPath();g.ellipse(x,y,size,size*.45,-.22,0,turn);g.fill();
  };
  function stroke(path,color,width){
    g.lineWidth=width;g.strokeStyle=color;g.lineCap='round';g.lineJoin='round';g.stroke(path);
  }
  const water=(x,y)=>{
    const a=portrait?1-y/h:x/w,b=portrait?x/w:y/h;
    return Math.abs(a-(.5+(b-.5)*.39+.046*Math.sin(12*b)));
  };
  const stream=new Path2D();
  for(let i=-10;i<=110;i++){
    const b=i/100,a=.5+(b-.5)*.39+.046*Math.sin(12*b);
    const x=portrait?b*w:a*w,y=portrait?(1-a)*h:b*h;
    if(i===-10)stream.moveTo(x,y);else stream.lineTo(x,y);
  }
  const width=(snow?454:fire?249:rift?129:85)*k;
  for(const [tint,f] of [
    [ocean+'85',1.21],[rim,1.13],[fire?'#fa7152':'#98c6b8',1.04],
    [fire?'#9a3335':snow?'#23507c':'#148599',1],
    [fire?'#ed5842':snow?'#1d3b66':'#29b5bb',.82],
    [fire?'#f59748':snow?'#254e80':'#54cad1',.43]
  ]) stroke(stream,tint,width*f);
  for(let i=0;i<9800;i++){
    const x=rng()*w,y=rng()*h,river=water(x,y)*Math.max(w,h)<width*.49;
    const color=river?(fire?'#ffe19a':'#bafffd'):(i%2?'#f7e9a4':'#142442');
    dot(x,y,(1+rng()*6)*k,color+(river?'40':'22'));
    if(river&&i%12===0){
      g.fillStyle=fire?'#ffcb5977':'#caffff66';g.fillRect(x-8,y,17*k,1.2*k);
    }
  }
  const distance=(x,y)=>paths.reduce((min,[a,b,c,d,r])=>{
    const dx=c-a,dy=d-b,t=Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
    return Math.min(min,Math.hypot(x-a-dx*t,y-b-dy*t)-r/2);
  },1e4);
  const path=new Path2D();
  for(const [x,y,x1,y1] of paths){path.moveTo(x,y);path.lineTo(x1,y1);}
  for(const [c,extra] of [['#14162e88',32],['#262538',18],[rim,13],[snow?'#a3e7fc':fire?'#fda45f':'#b5aa78',7],['#353043',2],[road,0]]){
    stroke(path,c,paths[0][4]+extra*k);
  }
  // Individual hand-split pavers with a warm lip and mineral veins.
  for(const [x,y,tx,ty,size] of paths){
    const length=Math.hypot(tx-x,ty-y);
    g.save();g.translate(x,y);g.rotate(Math.atan2(ty-y,tx-x));
    const columns=Math.ceil(length/(35*k)),rows=Math.ceil(size/(24*k));
    const dx=length/columns,dy=size/rows;
    for(let i=0;i<columns;i++)for(let j=0;j<rows;j++){
      g.save();g.translate(i*dx,j*dy-size/2);
      const tile=new Path2D();
      tile.moveTo(4,1);tile.lineTo(dx-3,1);tile.lineTo(dx-1,4);tile.lineTo(dx-1,dy-5);
      tile.lineTo(dx-rng()*9-2,dy-1);tile.lineTo(1,dy-1);tile.lineTo(1,3);tile.closePath();
      const bright=(rng()>.39);
      g.fillStyle=bright?'#242338':'#fff0bc';
      g.globalAlpha=.05+rng()*.19;g.fill(tile);g.globalAlpha=1;
      stroke(tile,'#251e3033',1);
      g.fillStyle='#fffbea49';g.fillRect(5,1,dx-12,1.3);
      if(rng()>.62){ const crack=new Path2D('M4 1L9 9L12 9L13 13');stroke(crack,'#291e374b',1.4); }
      if((!j||j===rows-1)&&i%2)dot(dx*.5,dy*.5,3*k,'#ffe39988');
      g.restore();
    }
    g.restore();
  }
  // Rubbed colour, wheel ruts, inlaid bands, and the insignia of each lane.
  for(const [x,y,tx,ty,d] of paths){
    const length=Math.hypot(tx-x,ty-y);
    const tint=snow?'#c6f9ff':fire?'#ff9955':rift?'#faf2a4':'#ffe3ae';
    g.save();g.translate(x,y);g.rotate(Math.atan2(ty-y,tx-x));
    for(const side of [-1,1]){
      const border=g.createLinearGradient(0,side*d/2,0,side*d*.17);
      border.addColorStop(0,'#1816309a');border.addColorStop(.4,'#28273c28');border.addColorStop(1,'#d9dab300');
      g.fillStyle=border;g.fillRect(0,d*.5*side,length,-d*.31*side);
      const stripe=new Path2D();
      stripe.moveTo(0,side*(d*.5-6*k));stripe.lineTo(length,side*(d*.5-6*k));
      stroke(stripe,tint+'7a',1.7*k);
      g.lineCap='square';
      for(let u=0;u<length;u+=41*k){
        const y=side*(d*.5-12*k);
        const rune=new Path2D();
        for(let j=-1;j<=1;j++)rune.lineTo(u+j*8*k,y-Math.abs(j)*6*k*side);
        stroke(rune,tint+'9c',2*k);
      }
    }
    if(length>270*k){
      const r=Math.min(d*.39,82*k);
      g.save();g.translate(length*.5,0);
      const line=new Path2D();
      for(let i=0;i<8;i++){
        const a=i*Math.PI*.25;
        line.moveTo(Math.cos(a)*r,Math.sin(a)*r);
        for(const sign of [-1,1]){
          line.lineTo(Math.cos(a+.12*sign)*r*.62,Math.sin(a+.12*sign)*r*.62);
          line.lineTo(Math.cos(a)*r*.36,Math.sin(a)*r*.36);
        }
      }
      stroke(line,tint+'65',2*k);
      g.beginPath();g.arc(0,0,r*.92,0,turn);g.strokeStyle=tint+'88';g.lineWidth=2*k;g.stroke();
      g.beginPath();g.arc(0,0,r*.74,0,turn);g.setLineDash([6*k,7*k]);g.stroke();
      g.restore();
    }
    g.restore();
  }
  // Broadleaf shadow patterns over the road. Frost and cooling magma have
  // their own branching cracks and sparse blue / gold light under the pavers.
  for(let i=0;i<125;i++){
    let x=rng()*w,y=rng()*h;
    const d=distance(x,y)/k;
    if(d>10||d<-74)continue;
    if(fire||snow){
      const fissure=new Path2D();fissure.moveTo(x,y);
      for(let j=0;j<5;j++){
        x+=(rng()-.35)*22*k;y+=(rng()-.24)*18*k;fissure.lineTo(x,y);
      }
      stroke(fissure,'#1b122d80',3.8*k);
      stroke(fissure,fire?'#ff8e4299':'#bdeaff9c',1.5*k);
      spot(x,y,k*32,fire?'#fb653d55':'#8dfbff55');
    }else{
      spot(x,y,(32+rng()*57)*k,'#19223962');
      for(let j=0;j<14;j++){
        dot(x+(rng()-.5)*81*k,y+(rng()-.5)*64*k,k*(3+rng()*10),'#1c2b412f');
      }
    }
  }
  const maskCanvas=document.createElement('canvas');
  maskCanvas.width=w;maskCanvas.height=h;
  const mask=maskCanvas.getContext('2d');
  mask.fillStyle='#000';mask.fillRect(0,0,w,h);
  mask.lineJoin='round';mask.lineCap='round';
  mask.strokeStyle='#f00';mask.lineWidth=width;mask.stroke(stream);
  mask.strokeStyle='#00f';mask.lineWidth=paths[0][4]+17*k;mask.stroke(path);
  mask.fillStyle='#00f';
  for(const t of map.towers){
    const radius=(t.core?72:52)*k;
    mask.beginPath();mask.arc(t.x,t.y,radius,0,turn);mask.fill();
    spot(t.x,t.y,radius*1.85,'#0a1118ba');
    for(const [c,f] of [[rim,1],[hues[t.team],.95],[ocean,.91],[rim,.80],[ocean,.73]]){
      g.fillStyle=c;
      g.beginPath();g.ellipse(t.x,t.y,radius*f,radius*f*.78,0,0,turn);g.fill();
    }
    spot(t.x,t.y,radius*1.12,hues[t.team]+'88');
  }
  const texture=new T.CanvasTexture(art);
  texture.colorSpace=T.SRGBColorSpace;
  return {texture,mask:new T.CanvasTexture(maskCanvas),water:(x,y)=>water(x,y)*Math.max(w,h)-width*.5,distance};
}

export function createBattle(canvas){
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const cam=new T.OrthographicCamera(-12,12,4.4,-4.4,.1,90);
  cam.position.set(0,Math.sin(tilt)*32,Math.cos(tilt)*32);
  cam.lookAt(0,0,0);
  const world=new T.Scene();
  const air=atmosphere(world);
  const rimLight=new T.DirectionalLight('#92d3ff',.82);
  rimLight.position.set(3,4,-9);world.add(rimLight);
  const light=new T.DirectionalLight('#ffebc5',2.45);
  light.position.set(-7,15,5);
  light.castShadow=true;
  Object.assign(light.shadow.camera,{left:-22,right:22,top:22,bottom:-22,near:.5,far:56});
  light.shadow.camera.updateProjectionMatrix();
  light.shadow.mapSize.set(1024,1024);
  light.shadow.bias=-.0006;
  light.shadow.normalBias=.028;
  world.add(light,new T.HemisphereLight('#ccedff','#927cba',1.72));
  const atlas=surfaceMaterials(()=>render());
  const paint=atlas.layer(brush(),'iron',.15,'source-over');
  const materials={
    glow:lanternMaterial(air.clock),
    clay:new T.MeshStandardMaterial({map:paint,roughness:.89,flatShading:true}),
    ink:new T.MeshBasicMaterial(),
    bloom:new T.MeshBasicMaterial({transparent:true,blending:T.AdditiveBlending,depthWrite:false,opacity:.78}),
    shade:new T.MeshBasicMaterial({transparent:true,opacity:.36,depthWrite:false}),
    shield:new T.ShaderMaterial({
      uniforms:{clock:{value:0}},transparent:true,blending:T.AdditiveBlending,depthWrite:false,
      vertexShader:`varying vec3 eye; varying vec3 normalV; varying vec3 tint;
      void main(){
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        normalV=normalize(normalMatrix*mat3(instanceMatrix)*normal);
        eye=-v.xyz; tint=instanceColor;
        gl_Position=projectionMatrix*v;
      }`,
      fragmentShader:`varying vec3 eye; varying vec3 normalV; varying vec3 tint; uniform float clock;
      void main(){
        float rim=pow(1.-max(dot(normalize(normalV),normalize(eye)),0.),2.);
        gl_FragColor=vec4(tint*1.8+.12,.06+rim*.91+.04*sin(clock*4.));
        #include <colorspace_fragment>
      }`})
  };
  const geo={billboard:new T.PlaneGeometry().rotateX(-tilt),block:new T.BoxGeometry(),cone:new T.ConeGeometry(.5,1,7),
    gem:new T.OctahedronGeometry(.5),rock:new T.DodecahedronGeometry(.5),
    drum:new T.CylinderGeometry(.5,.5,1,10),pot:new T.CylinderGeometry(.35,.5,1,9),
    ball:new T.SphereGeometry(.5,14,10),ring:new T.TorusGeometry(.5,.018,5,42).rotateX(Math.PI/2),
    disk:new T.CircleGeometry(.5,28).rotateX(-Math.PI/2)};
  const batches=new Map(),animated=[];
  let state,key,boardKey,staticBatch=false,frame=0,prev=0,stopped=true,still=false,elapsed=0;
  const temp=new T.Object3D(),parent=new T.Object3D(),mat=new T.Matrix4();
  function part(type,c,x,y,z,w,h=w,d=w,ry=0,rz=0,material='clay',actor=null){
    const k=(staticBatch?'base':'unit')+type+material;
    if(!batches.has(k)) batches.set(k,{type,material,items:[],fixed:staticBatch});
    const batch=batches.get(k);
    temp.position.set(x,y,z);temp.rotation.set(0,ry,rz);temp.scale.set(w,h,d);temp.updateMatrix();
    const item={batch,idx:batch.items.length,m:temp.matrix.clone(),color:c};
    batch.items.push(item);
    if(actor)actor.parts.push(item);
  }
  function assemble(){
    for(const b of batches.values()){
      if(b.mesh)continue;
      const mesh=b.mesh=new T.InstancedMesh(geo[b.type],materials[b.material],b.items.length);
      mesh.frustumCulled=false;
      mesh.castShadow=mesh.receiveShadow=b.material==='clay';
      for(const item of b.items){
        mesh.setMatrixAt(item.idx,item.m);
        mesh.setColorAt(item.idx,new T.Color(item.color));
      }
      world.add(mesh);
    }
  }
  function actor(x,y,z,animate){
    const body={x,y,z,parts:[],animate};
    animated.push(body);
    return (type,c,u,v,t,w,h,d=w,ry=0,rz=0,material)=>part(type,c,u,v,t,w,h,d,ry,rz,material,body);
  }
  const ink='#192837',satin='#eadab3',gold='#ffb849';
  let terrain,texture,mask;
  let x0=600,y0=220;
  const X=x=>(x-x0)/scale,Z=y=>(y-y0)/(scale*Math.sin(tilt));
  function landscape(s,map){
    const {w,h,k,paths,shrine,bx,by}=map;
    const [ground,turf,moss,road,rim,trunk,leaf]=palettes[s.mode];
    const snow=s.mode==='aram',rift=s.mode==='rift',doom=s.mode==='doom',fort=s.mode==='corners';
    const m=chart(s,map);
    x0=w/2;y0=h/2;
    Object.assign(cam,{left:-w/100,right:w/100,top:h/100,bottom:-h/100});
    cam.updateProjectionMatrix();
    world.background=new T.Color(ground);
    air.set(s.mode,w,h);
    rimLight.color.set(snow?'#68c7ff':doom?'#ff6032':rift?'#84ec9b':'#ff9427');
    light.color.set(snow?'#e1f3ff':doom?'#ffbf97':rift?'#fff0cb':'#ffe3a2');
    if(terrain){
      world.remove(terrain);terrain.geometry.dispose();terrain.material.dispose();texture.dispose();mask.dispose();
    }
    texture=m.texture;
    terrain=new T.Mesh(new T.PlaneGeometry(w/50,h/50/Math.sin(tilt)),new T.MeshStandardMaterial({map:texture,roughness:1}));
    mask=m.mask;
    flowingRiver(terrain.material,mask,air.clock,atlas,s.mode,map);
    terrain.rotation.x=-Math.PI/2;terrain.receiveShadow=true;world.add(terrain);
    let seed=132;
    const rnd=()=>((seed=seed*16807%2147483647)/2147483647);
    // Strong silhouettes at the forest edge. Keep short ground cover by the lanes.
    for(let i=0;i<2200;i++){
      const px=rnd()*w,py=rnd()*(h+80*k);
      const x=X(px),z=Z(py),distance=m.distance(px,py)/k,bank=m.water(px,py)/k;
      if(distance<5||shrine&&Math.hypot(px-shrine[0],py-shrine[1])/k<48)continue;
      if(doom&&Math.hypot(px-bx,py-by)<114*k)continue;
      const height=Math.min(1.95,.45+Math.max(0,distance-8)/39,.58+rnd()*1.8)*k;
      if(bank<-8){
        if(i%6===1){
          part('block',doom?'#ffba67':'#b0eeff',x,.024,z,k*(.14+rnd()*.40),.015,.03,.03,0,'bloom');
          if(snow&&i%4===1)part('rock','#80b4c9',x,-.15,z,height*1.2,.48*k,height*.7,i);
        }
        continue;
      }
      const boulder=bank<7||i%7===0;
      if(boulder||i%5===1&&distance>24){
        part('disk','#102139',x+.08,.013,z+.05,height*1.08,.01,height*.92,0,0,'shade');
        if(boulder){
          part('rock',shade(moss,.41+rnd()*.74),x,.16*height,z,height,.81*height,height*.89,i);
          if(snow||i%2)part('rock',snow?'#b5d8e3':leaf,x,.41*height,z,.85*height,.27*height,.74*height,i);
        }else{
          part('pot',trunk,x,.36*height,z,.25*height,.90*height);
          if(snow||i%4===1){
            for(let j=0;j<3;j++){
              const width=(1-.21*j)*height;
              part('cone',[trunk,leaf,snow?'#cbe3ef':shade(leaf,1.4)][j],x,(.66+.37*j)*height,z,width,height*.93,width,i);
            }
          }else{
            for(let j=0;j<4;j++){
              const size=(.72-j*.042)*height;
              part('rock',shade(j%2?leaf:trunk,.72+j*.13),x+Math.cos(2.1*j)*.19*height,(.68+.108*j)*height,
                z+Math.sin(2.1*j)*.19*height,size,size*1.04,size,i+j);
            }
          }
        }
      }else if(i%13===2){
        // Small mushrooms and luminous crystal beds sit beside the paths.
        const tint=doom?'#ffa780':snow?'#94eaff':fort?'#ffcd57':i%2?'#ff9ac8':'#8cf983';
        for(let j=0;j<3;j++){
          const dx=x+Math.sin(j*4)*.19*k,dz=z+Math.cos(j*3)*.21*k;
          part('gem',tint,dx,.25*k,dz,.16*k,(.46+j*.095)*k,.2*k,i,.34*j-.5,'bloom');
        }
      }else{
        const r=(.09+rnd()*.14)*k;
        part('rock',shade(leaf,.62+rnd()*.79),x,.61*r,z,2*r,1.56*r,1.9*r,i);
        part('cone',shade(leaf,1+rnd()*.95),x,.85*r,z,.7*r,2.48*r,.66*r,i,rnd()-.5);
      }
    }
    // Every biome has its own landmarks. The nearest road limits the height
    // of a feature so even the tower on the far side of the map stays readable.
    const taken=[];
    for(let i=0;i<380;i++){
      const px=rnd()*w,py=rnd()*h;
      if(m.distance(px,py)<56*k||m.water(px,py)<16*k)continue;
      if(taken.some(([a,b])=>Math.hypot(a-px,b-py)<128*k))continue;
      if(shrine&&Math.hypot(px-shrine[0],py-shrine[1])<84*k)continue;
      taken.push([px,py]);
    }
    for(const [i,[px,py]] of taken.entries()){
      const x=X(px),z=Z(py);
      const local=(type,c,u,v,t,size,h=size,d=size,ry=0,rz=0,material)=>
        part(type,c,x+u*k,v*k,z+t*k,size*k,h*k,d*k,ry,rz,material);
      if(snow){
        // Fractured glacier, blue heart and white glints.
        for(let j=-1;j<=1;j++){
          local('gem',j?'#469abd':'#78d9ee',.41*j,1.18,.18*j,.85,2.7-Math.abs(j)*.55,.91,j*.56,-j*.23);
          local('gem','#ddffff',.48*j,1.78,.2*j,.57,1.67-.5*Math.abs(j),.61,j*.56,-j*.24);
        }
        local('billboard','#91f8ff',0,2.08,0,2.6,2.6,1,0,0,'glow');
      }else if(doom){
        // Black obsidian shrine, orange fissures and drifting embers.
        for(let j=-1;j<=1;j++){
          const h=2.68-.54*Math.abs(j);
          local('pot','#251f38',.55*j,h*.5,-.12*j,.84,h,.79,j,-j*.14);
          local('pot','#f04b36',.66*j,h-.49,-.11*j,.69,.17,.73,j,-j*.14,'ink');
          local('gem','#ffaf58',.71*j,h-.08,-.14*j,.4,1.04,.33,j,-j*.14,'bloom');
        }
        local('billboard','#ff5b29',0,2.55,.21,4.6,3.7,1,0,0,'glow');
      }else if(fort){
        // Amber watch camp. Irregular shingle steps, dormer, door and chimney.
        local('block','#664239',0,.78,0,1.46,1.62,1.15);
        local('block','#eac584',0,1.14,0,1.37,.82,1.18);
        for(const j of [-1,1]){
          local('block','#462d35',j*.48,1.22,.61,.21,.48,.04);
          local('block','#ffdc63',j*.48,1.22,.64,.14,.31,.03,0,0,'bloom');
          local('block','#5a4854',j*.41,1.94,0,1.23,.19,1.62,0,-j*.73);
          for(let n=0;n<4;n++)local('block',n%2?'#97393e':'#bc5442',j*(.13+.219*n),2.34-n*.20,0,.39,.15,1.71,0,-j*.64);
        }
        local('block','#41273b',0,.8,.64,.4,1.44,.07);
        local('block','#6e5b57',.46,2.12,-.39,.33,1.12,.29);
        local('billboard','#ff9b18',0,1.25,.78,2.04,1.54,1,0,0,'glow');
      }else{
        // Broad canopies, fruit and rings of spotted blue fungi.
        const tint=i%3?'#81b755':'#d989ad';
        for(let n=0;n<6;n++){
          const a=.22+n*turn/6;
          local('rock',shade(tint,.65+n*.073),.46*Math.cos(a),1.66+.16*Math.sin(a*3),
            .46*Math.sin(a),1.21,.91,1.18,n);
          local('gem',i%2?'#ffd664':'#e598bb',.91*Math.cos(a),1.56,.91*Math.sin(a),.14,.27,.14,0,0,'bloom');
        }
        local('rock',shade(tint,1.21),0,2.01,0,1.32,.82,1.31);
      }
    }
    if(rift||fort){
      for(let n=0;n<112;n++){
        const px=rnd()*w,py=rnd()*h;
        if(m.distance(px,py)<9*k||m.water(px,py)<4*k)continue;
        const x=X(px),z=Z(py),tint=fort?'#f8973a':'#ee7282';
        part('drum',satin,x,.27*k,z,.14*k,.52*k);
        part('rock',tint,x,.54*k,z,.56*k,.29*k,.53*k,n);
        for(let j=0;j<3;j++)part('ball',satin,x+Math.cos(j*2)*.127*k,.63*k,z+Math.sin(j*2)*.127*k,.099*k,.05*k,.09*k,0,0,'ink');
      }
    }
    // Paired braziers and low stone crenellations make the bridge edges legible.
    for(const [ax,ay,bx,by,width] of paths){
      const len=Math.hypot(bx-ax,by-ay),cx=(bx-ax)/len,cy=(by-ay)/len;
      const count=Math.ceil(len/(45*k)),yaw=-Math.atan2(cy/Math.sin(tilt),cx);
      for(let j=0;j<count;j++)for(const side of [-1,1]){
        const px=ax+cx*len*(j+.5)/count-cy*side*(width/2+7*k);
        const py=ay+cy*len*(j+.5)/count+cx*side*(width/2+7*k);
        const x=X(px),z=Z(py);
        if(!rift&& !fort||m.water(px,py)<8*k){
          part('block',rim,x,.1*k,z,.87*k,.21*k,.3*k,yaw);
          part('block',snow?'#caecff':moss,x,.23*k,z,.84*k,.065*k,.27*k,yaw);
        }
        if(j%4!==2||m.distance(px,py)<0)continue;
        part('pot',ink,x,.37*k,z,.46*k,.75*k);
        part('drum',gold,x,.78*k,z,.52*k,.1*k);
        part('gem',snow?'#8fffff':'#ff9b3d',x,1.06*k,z,.32*k,.63*k,.29*k,0,0,'bloom');
        part('billboard',snow?'#8cedff':doom?'#ff6518':'#ffbe48',x,1.17*k,z+.075,2.6*k,2.6*k,1,0,0,'glow');
        part('ball',snow?'#66bfee':'#ff904f',x,1.06*k,z,.48*k,.65*k,.48*k,0,0,'shield');
      }
    }
  }
  function base(s,map){
    const [, , , ,rim]=palettes[s.mode];
    const {towers,fighters,shrine,bx,by,k:zoom,groups}=map;
    const rift=s.mode==='rift',fort=s.mode==='corners',doom=s.mode==='doom';
    for(const t of towers){
      const x=X(t.x),z=Z(t.y),c=hues[t.team],k=zoom*(t.core?1.07:rift?.62:.83);
      part('disk','#081121',x+.16,.03,z+.1,k*2.24,.01,k*1.96,0,0,'shade');
      part('drum',ink,x,.12,z,k*1.82,.28);
      part('drum',t.hp?c:rim,x,.26,z,k*1.71,.094);
      if(!t.hp){for(let i=0;i<6;i++)part('rock',rim,x+Math.cos(i)*.42,.36,z+Math.sin(i)*.42,.53,.4);continue;}
      // Individual masonry courses and lit arrow slits below each parapet.
      for(let row=0;row<4;row++){
        const radius=.65-row*.052;
        for(let j=0;j<10;j++){
          const a=(j+(row%2)*.5)*turn/10;
          const u=x+radius*k*Math.cos(a),v=z+radius*k*Math.sin(a);
          const stone=shade(fort?'#9b6a51':doom?'#503649':'#607394',.69+(j*7+row*5)%9*.063);
          part('block',stone,u,.35+k*(.12+row*.215),v,.28*k,.196*k,(radius*.57)*k,-a);
          if(row===1&&j%2===0)part('block',c,u+.141*k*Math.cos(a),.4+.38*k,v+.141*k*Math.sin(a),.057*k,.28*k,.108*k,-a,0,'bloom');
        }
      }
      part('pot',ink,x,.28+k*.48,z,1.25*k,k*.98);
      part('drum',gold,x,.32+k*.88,z,1.26*k,.14);
      part('drum',ink,x,.32+k*.98,z,1.32*k,.18);
      for(let i=0;i<6;i++){
        const a=i*turn/6,dx=x+k*.54*Math.cos(a),dz=z+k*.54*Math.sin(a);
        part('block','#74839b',dx,.45+k,dz,.29*k,.34*k,.28*k,-a);
        part('block',c,dx,.61+k,dz,.29*k,.064,.28*k,-a,0,'ink');
        part('gem',gold,x+k*.66*Math.cos(a),.39+k*.44,z+k*.66*Math.sin(a),.25*k,.72*k,.21*k,-a);
      }
      if(fort){
        part('cone',c,x,.38+k*1.34,z,1.31*k,.84*k,1.31*k);
        part('block',gold,x,.44+k*1.65,z,.06*k,k*.84,.06*k);
        part('block',c,x+.25*k,.44+k*1.98,z,.52*k,k*.28,.055*k,0,-.16,'ink');
      }
      const gem=actor(x,.44+k*1.51,z,(node,t)=>{node.position.y+=Math.sin(t*2+x)*.083;node.rotation.y=t;});
      gem('gem',c,0,0,0,k*.83,k*1.21);
      gem('gem','#f7fff9',0,0,0,k*.52,k*.75,k*.52,0,0,'bloom');
      part('billboard',c,x,.44+k*1.56,z+.27,2.68*k,2.68*k,1,0,0,'glow');
      if(t.core)part('ball',c,x,.99*k,z,2.01*k,2.21*k,2.01*k,0,0,'shield');
    }
    if(shrine){
      const c=s.buff==null?'#f8d695':hues[s.buff],x=X(shrine[0]),z=Z(shrine[1]);
      part('drum',ink,x,.17,z,zoom,.37);
      part('ring',c,x,.38,z,1.17*zoom,1,1.17*zoom,0,0,'bloom');
      part('gem',c,x,.66,z,.56*zoom,.9*zoom);
    }
    for(const f of fighters)minion(f,f.scale);
    if(doom)giant(s,X(bx),Z(by),zoom);
    function bolt(f,b,index,intensity){
      const x=X(f.x),z=Z(f.y),tx=X(b.x),tz=Z(b.y),tint=hues[f.team];
      const fx=actor(x,.5,z,(node,t)=>{
        const phase=still?.42:((t*1.04+index*.317)%1.93);
        const u=Math.min(1,phase);
        node.position.set(x+(tx-x)*u,zoom*(.44+Math.sin(u*Math.PI)*.72),z+(tz-z)*u);
        node.scale.setScalar(phase>=1?0:zoom*intensity);
      });
      fx('ball',tint,0,0,0,.22,.22,.22,0,0,'bloom');
      for(let j=1;j<=6;j++)fx('ball',tint,(x-tx)*j*.021,0,(z-tz)*.021*j,.2-j*.027,.17-j*.023,.18-j*.024,0,0,'bloom');
      const shock=actor(tx,.10,tz,(node,t)=>{
        const q=(t*1.04+index*.317)%1.93;
        node.scale.setScalar(q<.85||q>1.13||still?0:zoom*(q-.85)*3.5*intensity);
      });
      shock('ring',tint,0,0,0,1.04,.83,1.04,0,0,'bloom');
    }
    for(const a of groups){
      const targets=fighters.filter(f=>f.team!==a.team&&f.lane===a.lane&&!f.dead);
      const source=fighters.filter(f=>f.team===a.team&&f.lane===a.lane&&!f.dead);
      if(!source.length)continue;
      for(let j=0;j<Math.ceil(source.length/4);j++){
        const target=fort?towers[(a.team+1)%4]:doom?{x:bx,y:by}:targets[(j*3)%targets.length];
        if(target)bolt(source[j*4],target,j+a.team*7+a.lane*3,.89);
      }
    }
    for(const [j,hit] of s.strikes.entries()){
      const a=groups.find(g=>g.team===hit.side&&g.lane===(hit.lane||0));
      const target=doom?{x:bx,y:by}:towers.find(t=>t.team===hit.target&&(fort||t.lane===hit.lane&&t.hp))||towers[hit.target];
      if(a&&target)bolt({x:a.tx,y:a.ty,team:a.team},target,j,1.5);
    }
  }
  function minion(f,k){
    const {team,i,unit}=f,c=f.dead?'#84656e':hues[team],x=X(f.x),z=Z(f.y);
    const face=Math.atan2(Math.sin(f.angle)/Math.sin(tilt),Math.cos(f.angle));
    part('disk','#0b1426',x+.1,.118,z,.92*k,.02,.76*k,0,0,'shade');
    part('ring',c,x,.134,z,.91*k,.88,.91*k,0,0,'ink');
    const add=actor(x,.13,z,(node,t)=>{
      const step=Math.sin(t*5+i*1.3);
      node.rotation.y=-face;
      const march=!still&&state.round?Math.max(0,1-t*2.2):0;
      const stride=f.dead?0:k*(step*.18-march*.94+.16*Math.sin(t*2));
      node.position.x+=Math.cos(face)*stride;
      node.position.z+=Math.sin(face)*stride;
      node.position.y+=f.dead?0:k*.087*Math.abs(step);
      node.scale.setScalar(k);
    });
    if(f.dead){add('rock',c,0,.2,0,.78,.38,.63);return;}
    for(const a of [-1,1])add('block',ink,0,.12,a*.14,.34,.23,.21);
    add('pot',c,0,.38,0,.67,.5);
    add('drum',gold,0,.56,0,.59,.08);
    add('rock',ink,0,.81,0,.72,.63,.71);
    add('pot',c,0,.99,0,.75,.31);
    add('drum',shade(c,.55),0,.88,0,.77,.066,.77);
    add('block',gold,.314,.91,0,.12,.26,.058);
    add('block',gold,-.026,.39,.31,.28,.08,.05);
    add('block',shade(c,.65),-.36,.54,0,.16,.67,.44,0,.23);
    add('block',gold,-.41,.28,0,.13,.09,.41);
    for(const a of [-1,1]){
      add('block','#e7ffff',.313,.816,a*.122,.07,.087,.079,0,0,'ink');
      add('rock',c,.005,.53,a*.32,.27,.29);
    }
    if(unit==='shield'||unit==='dodge'){
      add('rock',satin,-.07,1.19,0,.74,.31,.2,0,.13);
      add('gem',gold,-.31,1.15,0,.22,.5,.21,0,.47);
      add('block',satin,.36,.43,0,.14,.62,.68);
      add('gem',gold,.49,.49,0,.11,.37,.26);
      add('block',c,.44,.46,0,.08,.44,.49);
      add('ball',c,.16,.59,0,1.16,1.33,1.12,0,0,'shield');
    }else if(unit==='siege'||unit==='boom'){
      add('drum',ink,.37,.64,.27,.42,.95,.42,0,Math.PI/2);
      add('drum',gold,.86,.64,.27,.45,.14,.45,0,Math.PI/2);
      add('drum',ink,.941,.64,.27,.29,.058,.29,0,Math.PI/2);
      add('block',gold,0,1.14,0,.61,.064,.13);
      for(const sign of [-1,1]){
        add('drum','#554631',0,.24,sign*.37,.59,.16,.59,Math.PI/2,Math.PI/2);
        add('drum',gold,0,.24,sign*.454,.23,.047,.23,Math.PI/2,Math.PI/2);
      }
    }else{
      add('drum',gold,0,1.09,0,.76,.067,.76);
      if(unit==='heal')add('ring','#84f699',-.03,1.64,0,.78,1,.78,0,0,'bloom');
      add('cone',c,-.06,1.29,0,.57,.64,.57,0,.27);
      add('block',gold,.28,.66,.31,.07,1.25,.07,0,-.25);
      add('gem',unit==='heal'?'#83ffa3':c,.446,1.38,.31,.37,.49,.37,0,0,'bloom');
    }
  }
  function giant(s,x,z,k){
    const phase=Math.min(s.phase,3);
    const c=['#ffba40','#5edbcd','#f191fc','#ff7759'][phase];
    part('disk','#ff6455',x,.128,z,4.3*k,.03,4.3*k,0,0,'shade');
    for(const w of [4.5,4.22,2.1])part('ring',c,x,.158,z,w*k,1,w*k,0,0,'bloom');
    const add=actor(x,1.31*k,z,(node,t)=>{node.scale.setScalar(k*.9);node.position.y+=Math.sin(t*2)*.17;node.rotation.y=Math.sin(t*.87)*.29;});
    add('rock','#442e55',0,0,0,2.6,2.7,2.55);
    add('pot','#9e514c',0,.57,0,2.58,.63);
    add('gem',c,-.56,.44,.99,1.39,1.6,1.3,0,0,'bloom');
    add('ball','#fffcc4',-.64,.48,1.39,.57,.69,.69,0,0,'ink');
    for(const sign of [-1,1]){
      add('block',ink,sign*1.51,.23,0,.87,1.48,1.19,0,sign*.4);
      add('rock',c,sign*1.61,-.55,.28,.97,1.19,.99);
      add('cone',gold,sign*.86,1.32,0,.68,1.45,.68,0,-sign*.5);
    }
    const spikes=actor(x,2.2*k,z,(node,t)=>{node.rotation.y=t*.5;node.scale.setScalar(k);});
    for(let i=0;i<5+phase;i++){
      const a=i*turn/(5+phase);
      spikes('gem',c,Math.cos(a)*2.18,.31,Math.sin(a)*2.18,.36,.75,.36,a,0,'bloom');
    }
    for(let i=0;i<=phase;i++)part('ring',c,x-(s.viewport?.portrait?Math.sin(i*3.8)*1.62:3.7+i)*k,.16,z+(s.viewport?.portrait?3.7+i:Math.sin(i*3.8)*1.62)*k,1.46,1,1.46,0,0,'ink');
  }
  function reset(all=true){
    for(const [name,b] of batches){
      if(b.fixed&&!all)continue;
      if(b.mesh){world.remove(b.mesh);b.mesh.dispose();}
      batches.delete(name);
    }
    animated.length=0;
  }
  function render(){
    if(!state)return;
    for(const body of animated){
      parent.position.set(body.x,body.y,body.z);parent.rotation.set(0,0,0);parent.scale.setScalar(1);
      body.animate(parent,still?1:elapsed);
      parent.updateMatrix();
      for(const item of body.parts){
        item.batch.mesh.setMatrixAt(item.idx,mat.multiplyMatrices(parent.matrix,item.m));
        item.batch.mesh.instanceMatrix.needsUpdate=true;
      }
    }
    air.clock.value=materials.shield.uniforms.clock.value=still?0:elapsed;
    renderer.render(world,cam);
  }
  function loop(now){
    if(stopped||still)return;
    if(now-prev>=1000/32){
      elapsed+=Math.min(.075,(now-(prev||now))/1000);
      prev=now;render();
    }
    frame=requestAnimationFrame(loop);
  }
  return {
    update(s){
      const level=s.mode+JSON.stringify(s.viewport);
      const next=JSON.stringify([level,s.round,s.hp,s.gates,s.army,s.crew?.map(m=>[m.number,m.team,m.lane,m.unit])]);
      if(key===next)return;
      const rebuild=level!==boardKey;
      if(!state||state.round!==s.round)elapsed=0;
      key=next;state=s;
      reset(rebuild);
      const map=positions(s);
      if(rebuild){
        staticBatch=true;landscape(s,map);staticBatch=false;
        boardKey=level;
      }
      base(s,map);assemble();
      render();
    },
    resize(w,h){renderer.setSize(w,h,false);render();},
    motion(frozen,reduced){
      stopped=frozen;still=reduced;cancelAnimationFrame(frame);prev=0;
      if(!stopped&&!still)frame=requestAnimationFrame(loop);else render();
    },
    destroy(){
      stopped=true;cancelAnimationFrame(frame);reset();
      for(const o of [...Object.values(geo),...Object.values(materials),paint])o.dispose();
      air.dispose();atlas.dispose();mask?.dispose();
      terrain?.geometry.dispose();terrain?.material.dispose();texture?.dispose();
      light.shadow.dispose();renderer.dispose();renderer.forceContextLoss();
    }
  };
}
