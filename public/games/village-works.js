// The pass has three construction sites. Each purchase adds a physical
// section at its site, in the same places as the workers' approaches.
export function winterWorks(T,scene,sin){
  const mat=new T.MeshStandardMaterial({roughness:.84});
  const bulbs=new T.MeshBasicMaterial();
  const wood=0x583a2d,rail=0x926242,ice=0x98acc8,iron=0x273445,ash=0x404046,cloth=0xb53625;
  const batch=(geo,max,m=mat)=>{
    const mesh=new T.InstancedMesh(geo,m,max);
    mesh.frustumCulled=false;mesh.setColorAt(0,new T.Color(0xffffff));scene.add(mesh);
    mesh.count=0;return mesh;
  };
  const boxes=batch(new T.BoxGeometry(),450);
  const logs=batch(new T.CylinderGeometry(.5,.5,1,8),230);
  const lamps=batch(new T.SphereGeometry(.5,8,6),24,bulbs);
  const flag=batch(new T.ConeGeometry(.5,1,3),12);
  const shade=new T.MeshBasicMaterial({transparent:true,opacity:.42,depthWrite:false});
  const shadows=batch(new T.CylinderGeometry(.5,.5,.1,16),12,shade);
  const all=[boxes,logs,lamps,flag,shadows];
  const m=new T.Object3D(),color=new T.Color();
  function part(mesh,x,y,z,w,h,d,c,roll=0,yaw=0){
    m.position.set(x,y,z);m.scale.set(w,h,d);m.rotation.set(0,yaw,roll,'YXZ');m.updateMatrix();
    const n=mesh.count++;
    mesh.setMatrixAt(n,m.matrix);mesh.setColorAt(n,color.set(c));
  }
  function section(x,z,k){
    // Oak posts support a willow palisade. Hoarfrost collects on the cap.
    for(let i=-2;i<=2;i++){
      const u=x+i*6*k,h=(i%2?11:15)*k;
      part(logs,u,h/2,z,6*k,h,6*k,i%2?wood:i?rail:0x724f38);
      part(logs,u,h,z,6.4*k,2*k,6.4*k,ice);
    }
    part(boxes,x,6*k,z+3*k,31*k,4*k,1.5*k,wood);
    for(const d of [-1,1])part(boxes,x+d*12*k,6*k,z+4*k,2*k,5*k,k,iron);
  }
  function sled(x,z,k){
    for(const d of [-1,1]){
      part(boxes,x,2*k,z+d*6*k,36*k,2*k,2*k,iron);
      part(boxes,x+19*k,4*k,z+d*6*k,7*k,2*k,2*k,rail,.63);
      for(const a of [-1,1])part(boxes,x+a*12*k,5*k,z+d*6*k,2*k,8*k,2*k,wood);
    }
    for(let j=-2;j<=2;j++)part(boxes,x+6*k*j,7*k,z,5.7*k,2*k,17*k,rail);
    for(let i=0;i<5;i++){
      const h=(i<3?11:15)*k,v=(i<3?i-1:i-3.5)*5*k;
      part(logs,x,h,z+v,5*k,29*k,5*k,wood,Math.PI/2);
      part(logs,x+14.5*k,h,z+v,4*k,k,4*k,0xfabd73,Math.PI/2);
    }
    for(const d of [-1,1])part(boxes,x+d*8*k,13*k,z,1.6*k,10*k,14*k,ash);
  }
  function beacon(x,z,k){
    part(logs,x,16*k,z,3*k,32*k,3*k,iron);
    part(logs,x,5*k,z,6*k,9*k,6*k,rail);
    part(boxes,x,28*k,z,12*k,2*k,3*k,rail);
    part(flag,x+8*k,21*k,z,11*k,14*k,5*k,cloth,-1.48);
    part(logs,x,33*k,z,6*k,3*k,6*k,wood);
    part(lamps,x,37*k,z,5*k,7*k,5*k,0xffe5a0);
    part(logs,x,41*k,z,7*k,1.5*k,7*k,iron);
  }
  let key;
  function update(plan){
    const {w,h,portrait:v,encounter:{buildings:b}}=plan;
    const stamp=[w,b.walls,b.sled,b.beacon].join('-');
    if(stamp===key)return;
    key=stamp;
    for(const a of all)a.count=0;
    const kit=(draw,n,x,y,spacing,vertical=0)=>{
      const k=v?1.23:1;
      for(let i=0;i<n;i++){
        const u=(x-.5)*w+i*spacing*k,z=((y-.5)*h+i*vertical*k)/sin;
        part(shadows,u,0,z+2*k,(draw===beacon?13:39)*k,1,(draw===sled?22:14)*k,0x13203b);
        draw(u,z,k);
      }
    };
    kit(section,b.walls,v?.1:.132,v?.484:.566,32,v?0:2);
    kit(sled,b.sled,v?.118:.255,v?.225:.221,41,v?2:0);
    kit(beacon,b.beacon,v?.56:.541,v?.248:.26,16,2);
    for(const a of all){
      a.visible=a.count>0;a.instanceMatrix.needsUpdate=true;a.instanceColor.needsUpdate=true;
    }
  }
  return {update,destroy(){
    for(const a of all){scene.remove(a);a.geometry.dispose();a.dispose();}
    mat.dispose();bulbs.dispose();shade.dispose();
  }};
}
