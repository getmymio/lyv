import * as T from '../vendor/three/three.core.min.js';

// The board's +Y axis points to the top of the SVG. A second local frame
// tilts the die towards the camera so its upper face shows the room's roll.
const tau=2*Math.PI;
const vec=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);
const rot=(x=0,y=0,z=0)=>new T.Quaternion().setFromEuler(new T.Euler(x,y,z));
const ruby='#bc3341',ink='#2d2443',ivory='#fff2cc',gold='#ffb849',aqua='#28bdbb';
const palette=[ruby,gold,'#7c55bf',aqua,'#ef649d','#80b845'];
const indexUp=[0,rot(),rot(-Math.PI/2),rot(0,0,Math.PI/2),rot(0,0,-Math.PI/2)];
const pose=rot(.751).multiply(rot(0,-.64));

function register(parent,geometry,material){
  const mesh=new T.Mesh(geometry,material);
  mesh.renderOrder=15;
  parent.add(mesh);return mesh;
}

// Bake an articulated component to one vertex-coloured draw call.
function piece(parent,build){
  const rgb=[],vertices=[],position=vec(),matrix=new T.Matrix4(),scale=vec(1,1,1);
  function add(shape,centre,tint,rotation=rot()){
    const a=shape.attributes.position,idx=shape.index,colour=new T.Color(tint);
    matrix.compose(centre,rotation,scale);
    for(let i=0;i<(idx?.count??a.count);i++){
      position.fromBufferAttribute(a,idx?idx.getX(i):i).applyMatrix4(matrix);
      vertices.push(position.x,position.y,position.z);
      rgb.push(colour.r,colour.g,colour.b);
    }
    shape.dispose();
  }
  function rail(a,b,r,c){
    const p=vec(...a),q=vec(...b),dir=q.clone().sub(p);
    add(new T.CylinderGeometry(r,r,dir.length(),8),p.lerp(q,.5),c,new T.Quaternion().setFromUnitVectors(vec(0,1),dir.normalize()));
  }
  const box=(x,y,z,w,h,d,c,q)=>add(new T.BoxGeometry(w,h,d),vec(x,y,z),c,q);
  const ball=(x,y,z,r,c)=>add(new T.SphereGeometry(r,10,8),vec(x,y,z),c);
  const hoop=(x,y,z,r,w,c,q)=>add(new T.TorusGeometry(r,w,7,44),vec(x,y,z),c,q);
  build({box,rail,ball,hoop,add});
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
  geometry.computeVertexNormals();
  return register(parent,geometry,new T.MeshStandardMaterial({vertexColors:true,roughness:.59,metalness:.12,transparent:true,opacity:1}));
}
function contact(parent){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=128;
  const c=canvas.getContext('2d'),fade=c.createRadialGradient(64,64,0,64,64,64);
  fade.addColorStop(0,'#1d183ccc');fade.addColorStop(.42,'#30213976');fade.addColorStop(1,'#11233b00');
  c.fillStyle=fade;c.fillRect(0,0,128,128);
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;
  return register(parent,new T.PlaneGeometry(),new T.MeshBasicMaterial({map,transparent:true,opacity:1,depthWrite:false}));
}

function pipFace(n){
  const canvas=document.createElement('canvas');canvas.width=canvas.height=256;
  const c=canvas.getContext('2d'),wash=c.createLinearGradient(64,0,144,256);
  wash.addColorStop(0,'#fffbea');wash.addColorStop(.69,'#ffeac5');wash.addColorStop(1,'#dfaf79');
  c.fillStyle=wash;c.fillRect(0,0,256,256);
  c.strokeStyle='#ddad77';c.lineWidth=2;
  c.beginPath();c.roundRect(21,21,214,214,24);c.stroke();
  const dot=(x,y,r,color)=>{
    c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=color;c.fill();
  };
  for(const x of [38,218])for(const y of [38,218])dot(x,y,5,'#edb765');
  const pips=[];
  if(n%2)pips.push([128,128]);
  if(n>=2)pips.push([74,74],[182,182]);
  if(n>=4)pips.push([74,182],[182,74]);
  if(n===6)pips.push([74,128],[182,128]);
  for(const [x,y] of pips){
    const r=n===1?40:n===6?19:25;
    const colour=c.createRadialGradient(x,y-8,2,x,y-8,r+10);
    colour.addColorStop(0,n<=4?'#991f3a':'#21162b');
    colour.addColorStop(.78,n<=4?'#d44339':'#3e3346');
    colour.addColorStop(1,n<=4?'#f9a571':'#907885');
    dot(x,y+4,r+2,'#fffff3');dot(x,y-1,r+2,'#8b593b');dot(x,y,r,colour);
  }
  const map=new T.CanvasTexture(canvas);map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;
  return new T.MeshStandardMaterial({map,transparent:true,opacity:1,roughness:.36,metalness:.055});
}
function die(parent){
  const geometry=new T.BoxGeometry(1,1,1,16,16,16);
  // Round the cuboid by projecting the outer two rows of vertices onto a
  // sphere whose centre follows the nearest point of the flat core.
  const p=geometry.attributes.position,n=geometry.attributes.normal;
  const v=vec(),anchor=vec(),normal=vec();
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    anchor.copy(v).clampScalar(-.375,.375);
    normal.copy(v).sub(anchor).normalize();
    v.copy(anchor).addScaledVector(normal,.125);
    p.setXYZ(i,v.x,v.y,v.z);n.setXYZ(i,normal.x,normal.y,normal.z);
  }
  p.needsUpdate=n.needsUpdate=true;
  return register(parent,geometry,[3,4,1,6,2,5].map(pipFace));
}

// Cabins remain upright as the axle rotates. The platform stays fixed and
// the wheel picks up speed briefly as the die touches down.
function ferris(parent){
  const radius=77;
  piece(parent,({box,rail,ball})=>{
    box(0,-77,0,129,9,29,ink);box(0,-70,0,122,6,25,gold);
    for(const side of [-1,1]){
      rail([side*56,-68,8],[0,5,8],5.7,ruby);
      rail([side*48,-68,12],[0,4,12],2.3,ivory);
      ball(side*55,-67,8,7,gold);
    }
  });
  const wheel=piece(parent,({rail,ball,hoop})=>{
    hoop(0,0,0,radius,4.4,ink);hoop(0,0,4,radius,2,gold);hoop(0,0,3,64,2,ruby);
    for(let i=0;i<12;i++){
      const a=i*tau/12,c=Math.cos(a),s=Math.sin(a);
      rail([0,0,0],[radius*c,radius*s,0],1.45,ivory);
      rail([radius*c,radius*s,0],[64*Math.cos(a+.26),64*Math.sin(a+.26),0],1.25,gold);
      ball(69*Math.cos(a+.26),69*Math.sin(a+.26),3,3.9,ivory);
    }
    ball(0,0,12,19,ruby);hoop(0,0,20,17,3,gold);ball(0,0,25,10,gold);
  });
  const cabins=Array.from({length:12},(_,i)=>piece(parent,({box,rail,ball})=>{
    const c=palette[i%palette.length];
    box(0,-5,0,21,17,14,c);box(0,-2,7,16,8,2,ink);
    box(0,-11,7,20,3,2,ivory);box(0,5,0,24,4,17,gold);
    rail([-7,6,0],[0,12,0],1.25,ink);rail([7,6,0],[0,12,0],1.25,ink);
    ball(0,12,0,3,gold);
  }));
  return (t,twist)=>{
    const angle=t*.17+twist;
    wheel.rotation.z=angle;
    cabins.forEach((a,i)=>a.position.set(radius*Math.cos(angle+tau*i/12),radius*Math.sin(angle+tau*i/12)-12,18));
  };
}
function studio(parent){
  const frame=new T.Group();parent.add(frame);
  frame.rotation.set(.37,-.71,0);
  piece(frame,({box,rail,add})=>{
    box(0,4,0,61,8,57,ink);box(0,35,0,51,60,48,'#de995f');
    for(let n=0;n<3;n++){
      const y=19+17*n;
      box(0,y+8,0,54,4,51,ivory);
      for(let j=-1;j<=1;j++)for(const side of [-1,1]){
        const hue=(n+j)%2?gold:'#344469';
        box(j*16,y,side*24,9,10,2,hue);
        box(side*26,y,j*15,2,10,9,hue);
      }
    }
    box(0,66,0,59,6,55,ruby);
    box(0,70,0,54,3,51,ivory);
    for(let i=0;i<7;i++)box(i*7-21,18,29,7,5,14,i%2?ivory:ruby,rot(.27));
    add(new T.CylinderGeometry(6,9,11,8),vec(0,77),ink);
    rail([-17,70,12],[-17,105,12],1.5,ruby);
  });
  const dish=piece(frame,({add,ball,rail,hoop})=>{
    const q=rot(-.61,0,0);
    add(new T.SphereGeometry(16,16,8,0,tau,Math.PI*.5,Math.PI*.5),vec(),ivory,rot(.8));
    hoop(0,0,0,16,2,aqua,q);
    rail([0,0,0],[0,10,14],1.3,ink);ball(0,10,14,4.3,ruby);
  });
  dish.position.y=94;
  const beacon=piece(frame,({ball})=>ball(0,0,0,3.1,ruby));beacon.position.set(-17,105,12);
  return (t,twist)=>{dish.rotation.y=.65+Math.sin(t*.87)*.71+twist;beacon.scale.setScalar(1+.28*Math.sin(t*5));};
}

export function createTabletop(scene,id){
  const party=id==='party';
  const board=new T.Group(),prop=new T.Group();
  board.position.z=130;board.add(prop);scene.add(board);
  const model=die(board),contactDie=contact(board),contactProp=contact(board);
  const spin=party?ferris(prop):studio(prop);
  let elapsed=0,start=-4,last=null,from=1,roll=1,size=60,x=0,y=0,k=1;
  const travel=new T.Quaternion(),tumble=new T.Quaternion(),euler=new T.Euler();
  const motes=new T.InstancedMesh(new T.OctahedronGeometry(1),
    new T.MeshStandardMaterial({transparent:true,opacity:1,roughness:.34,metalness:.32}),16);
  motes.renderOrder=15;motes.frustumCulled=false;board.add(motes);
  for(let i=0;i<16;i++)motes.setColorAt(i,new T.Color(palette[i%6]));
  const dot=new T.Object3D();
  function animate(t){
    elapsed=t;
    if(!board.visible)return;
    const dt=t-start;
    const u=dt<=0?1:Math.min(1,dt/1.26);
    const phase=1-(1-u)**2.1;
    const bounce=(a,b,h)=>u<=a||u>=b?0:4*h*(u-a)*(b-u)/(b-a)**2;
    const lift=k*(bounce(0,.57,53)+bounce(.57,.84,15)+bounce(.84,1,4));
    const offset=k*(party?-1:1)*Math.sin(phase*Math.PI)*21;
    travel.copy(indexUp[from]).slerp(indexUp[roll],phase);
    tumble.setFromEuler(euler.set(tau*phase,tau*2*phase,.14*Math.sin(tau*phase)));
    model.quaternion.copy(pose).multiply(tumble).multiply(travel);
    model.position.set(x+offset,y+lift+Math.sin(phase*tau)*k*4,lift*.73);
    contactDie.position.set(x+offset+size*.08,y-size*.51,-69);
    const width=size*(2.21-.46*lift/(55*k));
    contactDie.scale.set(width,width*.43,1);
    spin(t,(last%12-1+phase)*tau/12);
    const burst=(u-.57)/.42;
    motes.visible=burst>0&&burst<1;
    if(motes.visible){
      for(let i=0;i<16;i++){
        const a=tau*i/16,d=size*(.42+burst*.7);
        dot.position.set(x+Math.cos(a)*d,y+Math.sin(a)*d*.49+size*(1-burst)*burst*2,52);
        dot.rotation.set(a,burst*10,a+burst*13);
        dot.scale.setScalar((1-burst)*5*k);
        dot.updateMatrix();motes.setMatrixAt(i,dot.matrix);
      }
      motes.instanceMatrix.needsUpdate=true;
    }
  }
  function update(s){
    const tall=!!s.viewport?.portrait;
    k=!s.viewport?.h||s.viewport.h<500?.66:tall?1.06:1;
    const event=s.round??0;
    if(last!==event){
      start=last==null?-4:elapsed;from=roll;last=event;
    }
    board.visible=!s.dodge;
    roll=Math.min(4,Math.max(1,s.roll||1));
    size=k*(party?54:tall?88:71);
    x=party?(tall?-87:-111)*k:0;y=party?(tall?-59:0)*k:(tall?132:15)*k;
    model.scale.setScalar(size);
    // Distinguish the upper face from its neighbours even on a small stream.
    const faces=[3,4,1,6,2,5];
    model.material.forEach((material,i)=>material.color.set(faces[i]===roll?'#fffafa':'#c8b69d'));
    if(party){
      prop.position.set(0,(tall?114:8)*k,0);prop.scale.setScalar(k*(tall?1.14:.82));
      contactProp.position.set(0,prop.position.y-77*prop.scale.y,-70);
      contactProp.scale.set(211*prop.scale.x,51*prop.scale.y,1);
    }else{
      prop.position.set((tall?-87:-111)*k,(tall?-59:0)*k,0);
      prop.scale.setScalar(k*.88);
      contactProp.position.set(prop.position.x,prop.position.y,-70);
      contactProp.scale.set(114*k,45*k,1);
    }
    animate(elapsed);
  }
  return {update,animate,destroy(){
    scene.remove(board);
    board.traverse(o=>{
      if(!o.isMesh)return;
      if(o.isInstancedMesh)o.dispose();
      o.geometry.dispose();
      for(const material of Array.isArray(o.material)?o.material:[o.material]){
        material.map?.dispose();material.dispose();
      }
    });
  }};
}
