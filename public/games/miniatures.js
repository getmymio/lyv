import * as T from '../vendor/three/three.core.min.js';
import {bedLayout} from './cosy.js';
import {tradeLayout} from './builders.js';

// Bake colour, shape, and local transforms together. Each articulated part
// becomes one buffer, including the timbers, roof shingles and rigging.
const tau=Math.PI*2;
const v=(x,y,z)=>new T.Vector3(x,y,z);
function model(build){
  const vertices=[],colours=[];
  const palette=new Map();
  function face(a,b,c,colour){
    if(!palette.has(colour))palette.set(colour,new T.Color(colour).toArray());
    const rgb=palette.get(colour);
    vertices.push(...a,...b,...c);
    colours.push(...rgb,...rgb,...rgb);
  }
  function quad(a,b,c,d,colour){face(a,b,c,colour);face(c,d,a,colour);}
  function solid(geometry,x,y,z,colour,rotation){
    const position=geometry.attributes.position,indices=geometry.index;
    const point=v(0,0,0),offset=v(x,y,z);
    function get(i){
      point.fromBufferAttribute(position,indices?indices.getX(i):i);
      if(rotation)point.applyQuaternion(rotation);
      return point.add(offset).toArray();
    }
    const n=indices?indices.count:position.count;
    for(let i=0;i<n;i+=3)face(get(i),get(i+1),get(i+2),colour);
    geometry.dispose();
  }
  const box=(x,y,z,w,h,d,c,angle=0)=>solid(new T.BoxGeometry(w,h,d),x,y,z,c,
    angle?new T.Quaternion().setFromAxisAngle(v(0,0,1),angle):null);
  const drum=(x,y,z,a,b,h,c,n=12)=>solid(new T.CylinderGeometry(a,b,h,n),x,y,z,c);
  const rock=(x,y,z,w,h,d,c)=>solid(new T.IcosahedronGeometry(1,0).scale(w,h,d),x,y,z,c);
  function beam(start,stop,r,c,n=5){
    const a=v(...start),b=v(...stop),delta=b.clone().sub(a),p=a.lerp(b,.5);
    solid(new T.CylinderGeometry(r,r,delta.length(),n),p.x,p.y,p.z,c,
      new T.Quaternion().setFromUnitVectors(v(0,1,0),delta.normalize()));
  }
  build({face,quad,box,drum,rock,beam});
  const geometry=new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
  geometry.computeVertexNormals();
  return geometry;
}

const instances=250;
const cedar='#8f452a',oak='#5b2d23',wheat='#ffc565',bone='#fff2c5',clay='#db5a35';
function homestead({box,drum,rock,beam,face}){
  // Layered hillside, meadow turf, gravel drive and a shallow spring.
  const terrace=(y,a,b,h,c)=>drum(0,y,0,a,b,h,c,24);
  terrace(-24,151,138,19,'#744833');
  terrace(-12,156,151,8,'#bc7944');
  terrace(-5,158,156,9,'#7ea034');
  terrace(.5,156,158,3,'#a6ca4b');
  for(let i=0;i<45;i++){
    const a=tau*i/45,r=151+(i%3)*2;
    rock(Math.sin(a)*r,-6,Math.cos(a)*r,10,6+i%3,8,i%3?'#83b343':'#aece4c');
  }
  for(let i=0;i<9;i++)rock(58-i*4,2.8,62+9*i,23-i,2.6,12,i%2?'#e3b262':'#f9d986');
  // Splayed stone mill with two offset bands of windows.
  const x=-62,z=-6;
  drum(x,49,z,28,37,96,'#f6d6a1',18);
  drum(x,104,z,26,29,23,'#ffe6ba',18);
  for(const h of [7,49,88,111]){
    const r=42-h*.085;
    drum(x,h,z,r,r,5,cedar,18);
  }
  for(let i=0;i<9;i++){
    const a=tau*i/9;
    const px=x+Math.sin(a)*35,pz=z+Math.cos(a)*35;
    beam([px,4,pz],[x+Math.sin(a)*27,108,z+Math.cos(a)*27],1.65,cedar);
  }
  box(x,16,z+35,20,30,6,oak);
  box(x,16,z+39,13,24,3,'#a95328');
  box(x,28,z+40,18,3,4,wheat);
  box(x,64,z+31,16,22,3,oak);
  box(x,64,z+34,11,16,2,'#ffcf52');
  box(x,64,z+35,1.8,17,2,cedar);
  box(x,64,z+35,12,1.8,2,cedar);
  for(let i=0;i<5;i++)drum(x,118+i*9,z,32-i*7,40-i*7,11,i%2?'#c34928':'#ec6b35',14);
  beam([x,154,z],[x,174,z],2,oak);rock(x,168,z,6,6,6,wheat);
  face([x,170,z],[x+27,163,z],[x,157,z],clay);
  beam([x,104,z+14],[x,104,z+54],6.4,cedar,9);
  // A red barn with visible roof battens, boxed eaves and braced double doors.
  const bx=59,bz=-7;
  box(bx,31,bz,105,59,104,'#b5352d');
  for(const dir of [-1,1]){
    const side=bz+dir*53;
    face([bx-54,59,side],[bx,102,side],[bx+54,59,side],clay);
    for(let j=0;j<11;j++)box(bx-50+j*10,32,side,9.2,56,3,j%3?'#dd4932':'#ef6b3d');
    box(bx+dir*51,34,side,6,62,6,bone);
    for(let j=0;j<10;j++)box(bx+dir*53,30,bz-46+j*10,3,53,8.5,j%3?'#de4730':'#b43226');
    const angle=-dir*.67;
    box(bx+dir*29,82,bz,79,6,121,'#254352',angle);
    for(let j=0;j<8;j++){
      const d=3+j*7.6;
      box(bx+dir*d,105-d*.792,bz,11,4,123,['#507180','#40566b','#36536a'][j%3],angle);
    }
    for(let j=0;j<7;j++)box(bx+dir*31,84,bz-55+18*j,79,4,2.3,'#688a95',angle);
    box(bx+dir*30,81,bz+62,81,6,4,bone,angle);
    for(const window of [-27,13]){
      box(bx+dir*55,32,bz+window,4,24,27,bone);
      box(bx+dir*58,32,bz+window,2,19,21,'#ffcd66');
      box(bx+dir*60,32,bz+window,2,23,2,cedar);
    }
  }
  box(bx,108,bz,8,6,126,'#243f55');
  box(bx,61,50,112,6,7,bone);
  box(bx,27,50,53,50,6,oak);
  for(const d of [-1,1]){
    box(bx+d*12,25,54,21,42,3,'#8a3926');
    box(bx+d*25,27,56,4,48,3,bone);
    beam([bx,7,57],[bx+d*23,42,57],2.2,bone);
    box(bx+d*37,37,50,14,14,6,oak);
    box(bx+d*37,37,54,11,11,4,wheat);
  }
  box(bx,77,49,19,19,7,oak);
  box(bx,77,53,14,14,4,wheat);
  box(bx,77,56,2,15,2,cedar);
  // Orchard, stone wall, field fence and loose hay.
  for(const [a,b,h] of [[-122,-14,34],[-110,-73,53],[118,-42,55],[112,43,31],[-25,-96,42]]){
    drum(a,h*.45,b,4,6,h,cedar,7);
    for(let i=0;i<5;i++){
      const t=2.4*i;
      rock(a+Math.cos(t)*13,h+7*i,b+Math.sin(t)*11,20,20,21,['#418037','#67a33d','#a1c548'][i%3]);
    }
  }
  for(let j=0;j<7;j++){
    const a=-118+j*17;
    box(a,12,80,4,25,5,bone);
    if(j<6)for(const y of [8,18])box(a+8,y,80,18,3,4,'#dfaa65');
  }
  for(let i=0;i<6;i++){
    const a=-88+i*17,b=100+i%2*6;
    drum(a,10,b,8,8,17,'#eaad41',9);
    drum(a,16,b,8.5,8.5,2,cedar,9);
  }
}
function sails({beam,quad,rock}){
  for(let j=0;j<4;j++){
    const angle=j*Math.PI/2,c=Math.cos(angle),s=Math.sin(angle);
    const at=(u,y,d=0)=>[u*c-y*s,u*s+y*c,d];
    beam(at(0,0),at(0,94),2.4,oak);
    beam(at(20,26,4),at(20,92,4),1.3,oak);
    for(let i=0;i<7;i++){
      const y=26+i*9.4;
      quad(at(1,y),at(20,y,3),at(20,y+9.4,3),at(1,y+9.4),i===5?'#eb6139':bone);
      beam(at(-2,y,1),at(21,y,5),1,cedar);
    }
    beam(at(-2,92,1),at(21,92,5),1.2,oak);
  }
  rock(0,0,3,11,11,7,wheat);
}

function ship({face,quad,beam,box,rock},colour,flagship){
  const trim=flagship?'#ffbe4b':'#f6c36b';
  const shape=[[-41,6],[-32,14],[-8,17],[14,15],[29,10],[44,.4]];
  const rim=(j,sign,h=0)=>{
    const [x,b]=shape[j],taper=1+h*.019;
    return [x*taper,Math.pow(Math.abs(x)*.023,4)*6+h,b*taper*sign];
  };
  for(let j=0;j<shape.length-1;j++){
    quad(rim(j,1),rim(j,-1),rim(j+1,-1),rim(j+1,1),'#de9751');
    for(const side of [-1,1]){
      const levels=[1,-1,-6,-8,-13];
      for(let i=0;i<4;i++){
        const point=(k,n)=>rim(k,side,levels[n]);
        quad(point(j,i),point(j+1,i),point(j+1,i+1),point(j,i+1),[trim,'#733723',colour,'#442231'][i]);
      }
      if(flagship){
        beam(rim(j,side,3),rim(j+1,side,3),.57,trim);
        beam(rim(j,side),rim(j,side,3),.48,oak);
        if(j>0&&j<4)rock(...rim(j,side,-3),1.7,1.7,1.7,trim);
      }
    }
  }
  quad(rim(0,1),rim(0,-1),rim(0,-1,-13),rim(0,1,-13),cedar);
  const rope='#503231',mast='#81502b';
  function canvas(x,start,height,width,z,tint){
    const nx=flagship?6:4,ny=flagship?7:5;
    const vertex=(i,j)=>{
      const u=i/nx,v=j/ny;
      const belly=Math.sin(v*Math.PI)*Math.sin(u*Math.PI);
      return [x+width*(u-.5)*(1-v*.25)+belly*3,
        start+height*v+(1-v)*Math.cos(u*tau)*1.5,z+u*6+belly*9];
    };
    for(let j=0;j<ny;j++){
      for(let i=0;i<nx;i++){
        quad(vertex(i,j),vertex(i+1,j),vertex(i+1,j+1),vertex(i,j+1),
          j===1||i===0||i===nx-1?tint:(i+j)%4===0?'#ffdda7':'#fff7da');
      }
    }
    beam(vertex(0,ny),vertex(nx,ny),.88,oak);
    beam(vertex(0,0),vertex(nx,0),.62,cedar);
    for(const i of [0,nx])beam(vertex(i,ny),vertex(i,0),.3,rope,4);
  }
  const top=flagship?68:56;
  beam([1,0,0],[1,top,0],1.32,mast,7);
  beam([34,4,0],[54,12,0],.86,cedar);
  beam([-36,4,3],[0,top-3,0],.42,rope,4);
  beam([1,top,0],[53,12,0],.43,rope,4);
  face([9,top-17,-2],[16,12,0],[45,13,0],bone);
  face([9,top-17,-2],[16,12,0],[22,12,1],colour);
  canvas(1,12,flagship?26:33,flagship?42:36,0,colour);
  if(flagship){
    canvas(1,40,17,31,0,colour);
    beam([-24,0,-3],[-24,46,-3],1.03,mast);
    canvas(-24,13,26,19,-2,'#e88d48');
    box(-29,8,0,16,8,21,oak);
    box(-29,13,0,18,2,22,trim);
    for(let i=0;i<3;i++)box(-35+i*5,8,11,3,4,1,wheat);
    for(const z of [-12,12]){
      beam([-12,2,z],[1,55,0],.5,rope,4);
      beam([16,1,z],[1,55,0],.5,rope,4);
    }
  }
  face([1,top,0],[1,top-8,0],[-18,top-4,4],colour);
  rock(0,top,0,1.8,1.8,1.8,trim);
}

function cargo({box,beam}){
  for(let i=0;i<2;i++){
    const x=17+i*8;
    box(x,5,6,7,8,8,i?'#ffb44f':'#dd633d');
    beam([x-3,1,10],[x+3,8,10],.72,oak);
    beam([x-3,8,10],[x+3,1,10],.72,oak);
  }
}


function orchard({box,beam,rock,face,drum},crop,stage){
  const amber='#ecae56',wood='#9d4d24';
  const fruit={corn:'#ffd13b',beans:'#b1e94a',pumpkin:'#ff8136',berries:'#f84b65'}[crop]||amber;
  box(0,0,0,59,10,51,wood);
  box(0,5,0,55,4,46,stage===1?'#783f2f':'#9d573a');
  for(let i=0;i<5;i++)box(i*10-20,7,0,6,1.8,45,i%2?'#c16b35':'#b56331');
  for(const dir of [-1,1]){
    box(0,7,dir*24,60,4,3,amber);
    box(dir*28,7,0,3,4,48,'#ffc067');
    for(const z of [-24,24]){
      box(dir*28,3,z,4,16,5,'#c17338');box(dir*28,11,z,5,2,6,bone);
    }
  }
  if(!stage){
    beam([8,8,-5],[16,36,-11],1.9,cedar);
    box(16,34,-11,14,5,3,'#95c4d4',-.28);
    for(let j=0;j<6;j++)rock(-16+j%3*11,10,Math.floor(j/3)*18-6,3.7,2.7,3,fruit);
    return;
  }
  for(let j=0;j<5;j++){
    const x=j%3*16-15,z=Math.floor(j/3)*18-9,top=(stage===2?33:22)+3*Math.sin(j*3.6);
    const mid=[x,10,z];
    beam(mid,[x,top,z],1.5,'#358444',4);
    for(let n=0;n<5;n++){
      const a=n*2.4+j*1.7,c=Math.cos(a),s=Math.sin(a),h=top-9+n;
      const tip=[x+c*12,h+8,z+s*12],ridge=[x+c*6,h+7,z+s*6];
      face(mid,[ridge[0]-s*5,h+4,ridge[2]+c*5],tip,n%2?'#b3df56':'#6ccb4e');
      face(mid,tip,[ridge[0]+s*5,h+4,ridge[2]-c*5],'#29734e');
    }
    if(stage===2){
      if(crop==='berries')for(let i=0;i<3;i++)rock(x+4*Math.cos(i*2),top-i%2*5,z+4*Math.sin(i*2),4,4,4,fruit);
      else if(crop==='pumpkin')rock(x,top-10,z,9,7,8,fruit);
      else rock(x+1,top+2,z,crop==='corn'?5:3,11,4,fruit);
    }
  }
  if(stage===1){
    drum(18,14,9,7,6,13,'#40a5d7',7);
    drum(18,21,9,6,7,2,'#a1ebf5',7);
    beam([20,13,7],[29,25,1],2,'#57bfd6');
    beam([14,23,7],[14,28,8],1,'#a5e4f8');
    beam([14,28,8],[22,23,7],1,'#a5e4f8');
  }else{
    box(17,14,11,17,12,14,wood);
    for(const y of [11,17])box(17,y,11,18,3,15,amber);
    for(let j=0;j<3;j++)rock(12+j*5,21,13,3.4,4,4,fruit);
  }
}

function collection(scene){
  const material=new T.MeshStandardMaterial({vertexColors:true,transparent:true,opacity:1,depthWrite:true,
    roughness:.84,metalness:.03,side:T.DoubleSide,flatShading:true});
  material.forceSinglePass=true;
  const meshes=[];
  function add(geometry,n=0){
    const obj=n?new T.InstancedMesh(geometry,material,n):new T.Mesh(geometry,material);
    obj.renderOrder=15;obj.frustumCulled=false;
    if(n){obj.count=0;obj.instanceMatrix.setUsage(T.DynamicDrawUsage);}
    scene.add(obj);meshes.push(obj);return obj;
  }
  function destroy(){
    for(const obj of meshes){
      scene.remove(obj);
      obj.geometry.dispose();
      if(obj.isInstancedMesh)obj.dispose();
    }
    meshes.length=0;material.dispose();
  }
  return {add,destroy};
}
function farm(scene){
  const {add,destroy}=collection(scene);
  const mill=add(model(homestead)),rotor=add(model(sails)),packs=add(model(cargo),8);
  const rotorOrigin=new T.Matrix4().makeTranslation(-62,104,50);
  const transform=new T.Matrix4(),spin=new T.Matrix4();
  const post=new T.Object3D();
  const beds=new Map();
  let speed=1,last=0,angle=.26;
  function animate(t){
    if(!mill.visible)return;
    angle-=(t-last)*speed;last=t;
    spin.makeRotationZ(angle);
    rotor.matrix.multiplyMatrices(mill.matrix,rotorOrigin).multiply(spin);
    rotor.matrixWorldNeedsUpdate=true;
  }
  function update(s){
    const {w,h,portrait:up}=s.viewport,people=!!s.crew?.length;
    const [x,y,k]=people?(up?[181,289,.85]:[209,154,.638]):up?[258,434,1.32]:[230,301,1.05];
    speed=s.forecast==='Rain'?.86:.57;
    post.position.set(x-w/2,h/2-y,130);
    post.rotation.set(.33,-.42,0,'XYZ');
    post.scale.setScalar(k);
    post.updateMatrix();
    mill.matrix.copy(post.matrix);
    // Compress depth without changing screen coordinates. Both farm scales
    // stay safely between the front scenery plane and the near clip plane.
    for(const i of [2,6,10])mill.matrix.elements[i]*=.54;
    mill.matrixWorldNeedsUpdate=true;
    packs.count=Math.min(8,s.crates||0);
    for(let i=0;i<packs.count;i++){
      transform.makeScale(1.6,1.6,1.6);
      transform.setPosition(-24+i%4*25,2+14*Math.floor(i/4),99);
      packs.setMatrixAt(i,transform.premultiply(mill.matrix));
    }
    packs.instanceMatrix.needsUpdate=true;
    mill.visible=rotor.visible=true;
    animate(last);
    for(const b of beds.values())b.count=0;
    const {stations,size}=bedLayout(s);
    for(const [index,{x,y,c}] of stations.entries()){
      const stage=c?.stage||0,crop=c?.bed||s.needed[index%2],key=crop+stage;
      if(!beds.has(key))beds.set(key,add(model(parts=>orchard(parts,crop,stage)),Math.max(instances,stations.length)));
      const bucket=beds.get(key);
      if(bucket.count>=bucket.instanceMatrix.count)continue;
      const yaw=-.53+.26*Math.sin(2.36*index),variance=1+.052*Math.cos(index*3.7);
      post.position.set(x-w/2,h/2-y+5*size,130);
      post.rotation.set(.45+.035*Math.cos(index*1.83),yaw,.02*Math.sin(index));
      post.scale.set(size*variance,size,size/variance);
      post.updateMatrix();bucket.setMatrixAt(bucket.count++,post.matrix);
    }
    for(const b of beds.values())b.instanceMatrix.needsUpdate=true;
  }
  mill.visible=rotor.visible=false;
  mill.matrixAutoUpdate=rotor.matrixAutoUpdate=false;
  return {update,animate,destroy};
}
function trade(scene){
  const {add,destroy}=collection(scene);
  const models=['#da4a36','#118fa3'].map(c=>add(model(p=>ship(p,c,false)),instances));
  const flagship=add(model(p=>ship(p,'#ce3544',true)));
  const crates=add(model(cargo),instances+1);
  const shadow=add(model(({rock})=>rock(0,0,0,1,1,1,'#186585')),instances+1);
  const post=new T.Object3D();
  let data=null,clock=0,previousPort;
  flagship.visible=false;
  function update(s){
    const {anchor,berths}=tradeLayout(s);
    const transit=s.sailed&&previousPort!==s.port;
    const start=transit?clock:data?.start??-10;
    previousPort=s.port;
    data={s,anchor,berths,start};
    flagship.visible=true;
    animate(clock);
  }
  function animate(t){
    clock=t;
    if(!data)return;
    const {s,anchor,berths,start}=data;
    const {w,h,portrait:up}=s.viewport;
    const batches=[...models,crates,shadow];
    for(const m of batches)m.count=0;
    function boat(x,y,k,phase,model,loaded,dir=1){
      const big=model===flagship;
      const bob=Math.sin(phase*2.1+t*2.04);
      post.position.set(x-w/2-3*k,h/2-y-10*k,87);
      post.rotation.set(0,0,0);
      post.scale.set(k*48,k*7,.1);
      post.updateMatrix();
      shadow.setMatrixAt(shadow.count++,post.matrix);
      post.position.set(x-w/2,h/2-y+(big?3:1.8)*bob,130);
      // Instance matrices stay right-handed, even on the return voyage.
      post.rotation.set(.27+.033*Math.sin(t*1.5+phase),(dir<0?Math.PI:0)-.24+.12*Math.sin(t*.51+phase),.032*bob);
      post.scale.setScalar(k);
      post.updateMatrix();
      if(big){flagship.matrix.copy(post.matrix);flagship.matrixWorldNeedsUpdate=true;}
      else model.setMatrixAt(model.count++,post.matrix);
      if(loaded)crates.setMatrixAt(crates.count++,post.matrix);
    }
    for(let i=0;i<Math.min(berths.length,instances);i++){
      const [x,y]=berths[i],b=s.worksites?.[i];
      boat(x,y-4,up?1.01:.79,i,models[b?.line>=0?b.line:i%2],b?.charge||b?.produced);
    }
    const f=s.sailed?Math.min(1,Math.max(0,(t-start)/1.6)):1;
    const [x,y]=anchor[s.port],[x0,y0]=anchor[1-s.port],bend=2*f*(1-f);
    const offset=s.last==='coast'?1:-1;
    boat(x0+(x-x0)*f+(up?bend*194*offset:0),y0+(y-y0)*f+(up?0:bend*158*offset),
      up?1.72:1.51,.42,flagship,!!s.loaded,s.port?-1:1);
    for(const m of batches)m.instanceMatrix.needsUpdate=true;
  }
  flagship.matrixAutoUpdate=false;
  return {update,animate,destroy};
}

export function createMiniatures(scene,id){
  return id==='farm'?farm(scene):id==='trade'?trade(scene):null;
}
