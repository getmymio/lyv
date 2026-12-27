// Each wagon is a painted barrel vault on a timber chassis. A single orthographic
// bake supplies both output sizes, so a busy room costs 99 sprite composites,
// not 99 sets of wheels, windows, rivets and flowers per frame.
import * as T from '../vendor/three/three.module.min.js';

const {PI,sin,cos}=Math;
const ink='#352336', oak='#764126', cedar='#be6634', cream='#ffebbb', sun='#ffc350', leaf='#44906c';
const linens=[
  ['#c63037','#902836','#295b59'],['#087d83','#1c5262','#ce5731'],
  ['#e89328','#ac4022','#386067'],['#6c5eae','#453761','#a44543'],
  ['#417c35','#204e44','#cb633c'],['#b1396b','#70254e','#256b67']
];
const skin=['#eda474','#ffcc95','#975330','#c37b54','#f1b17a','#96503d'];
const hair=['#432842','#983924','#3b242b','#371f27','#7c3d29','#282030'];
const sky=new T.Color('#fff6e9');
const pets=['dog','duck','pigeon','moth','bee','owl','goat'];
const slots=new Map();
let sheet,driver;
const density=3;
function build(){
  const geos=new Map(), batches=new Map();
  let mat;
  function mesh(id,form,color,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!geos.has(id))geos.set(id,form());
    const local=new T.Matrix4().compose(new T.Vector3(x,y,z),
      new T.Quaternion().setFromEuler(new T.Euler(rx,ry,rz,'ZXY')),new T.Vector3(w,h,d));
    if(!batches.has(id))batches.set(id,[]);
    batches.get(id).push([mat.clone().multiply(local), new T.Color(color)]);
  }
  const box=(x,y,z,w,h,d,col,...r)=>mesh('cube',()=>new T.BoxGeometry(),col,x,y,z,w,h,d,...r);
  const egg=(x,y,z,w,h,d,col,...r)=>mesh('egg',()=>new T.SphereGeometry(.5,14,10),col,x,y,z,w,h,d,...r);
  const bead=(x,y,z,r,col)=>mesh('dot',()=>new T.SphereGeometry(.5,8,6),col,x,y,z,r,r,r);
  const barrel=(x,y,z,w,h,d,col,...r)=>mesh('barrel',()=>new T.CylinderGeometry(.5,.5,1,18),col,x,y,z,w,h,d,...r);
  const skirt=(x,y,z,w,h,d,col,...r)=>mesh('taper',()=>new T.CylinderGeometry(.31,.5,1,16),col,x,y,z,w,h,d,...r);
  const hoop=(x,y,z,w,col)=>mesh('ring',()=>new T.TorusGeometry(.427,.073,7,28),col,x,y,z,w,w,w);
  const wrap=(x,w,r,col)=>mesh('vault',()=>new T.CylinderGeometry(.5,.5,1,32,1,true,-.10,Math.PI+.20),
    col,x,53,0,2*r,w,2*r,0,0,Math.PI/2);
  let cursorX=0,cursorY=0,line=0;
  function start(id,w,h,base,yaw,pitch){
    if(cursorX+w>680){cursorX=0;cursorY+=line+2;line=0}
    const x=cursorX,y=cursorY;
    slots.set(id,{x,y,w,h,base});
    mat=new T.Matrix4().makeRotationFromEuler(new T.Euler(pitch,yaw,0));
    mat.setPosition(x+w/2,-y-base,0);
    line=Math.max(h,line);cursorX+=w+2;
  }
  for(let i=0;i<linens.length;i++){
    const [cloth,shade,paint]=linens[i];
    start('cart'+i,152,150,122,-.51,.36);
    box(0,18,0,107,9,66,ink);
    box(0,22,0,109,4,66,cedar);
    box(0,38,0,97,33,57,oak);
    for(let j=-4;j<=4;j++)box(j*10,39,28.8,9.6,31,1.5,paint);
    for(const end of [-1,1]){
      box(end*47,38,29,4,32,4,sun);
      for(let j=-2;j<=2;j++)box(end*49,48,j*10,1,47,9.6,cedar);
      barrel(end*48.8,53,0,63,2,63,cedar,0,0,Math.PI/2);
      for(let k=0;k<24;k++){
        const a=Math.PI*(k+.5)/24;
        box(end*54,53+32*sin(a),32*cos(a),5,4.7,7.6,shade,-a);
      }
      // Rounded door and a brass-rimmed porthole at the end of the cabin.
      barrel(end*50,51,0,31,2,31,ink,0,0,Math.PI/2);
      box(end*50,38,0,2,27,31,ink);
      box(end*51,39,0,2,28,24,shade);
      barrel(end*51,51,0,24,2,24,shade,0,0,Math.PI/2);
      barrel(end*52.3,53,0,17,2,17,sun,0,0,Math.PI/2);
      barrel(end*53.4,53,0,13,2,13,cream,0,0,Math.PI/2);
      bead(end*53,34,8,4,sun);
      for(const k of [-1,1]){
        const x=end*33,z=34*k;
        for(let a=0;a<Math.PI;a+=Math.PI/5)box(x,15,z,27,2.6,3,'#b07738',0,0,a);
        hoop(x,15,z,31,ink);
        hoop(x,15,z+k*1.5,26,oak);
        hoop(x,15,z+k*2.0,21,cedar);
        barrel(x,15,z+k*3,9,6,9,sun,Math.PI/2);
        bead(x,15,z+k*6,5,oak);
      }
    }
    for (const x of [-20,20]){
      box(x,40,30,30,20,3,ink);
      box(x,40,32,26,17,1,sun);
      box(x,41.8,33,23,13,1,'#fff69e');
      box(x,40,34,2,19,1,oak);box(x,40,34,26,2,1,oak);
      box(x,29,33,31,3,7,cedar);
    }
    box(0,24,32,105,2,3,sun);
    wrap(0,110,34,shade);
    // Distinctive canopy weaves stay legible when a 99-seat shot drops the
    // tiny embroidery and fussy rivets. All six keep the brass-bound arches.
    for(let j=-4;j<=4;j++){
      const c=i===2?(j%2===0?cloth:shade):
        i===3?(Math.abs(j)===2?cream:j%2?shade:cloth):
        i===4?(Math.abs(j)===1?cream:cloth):
        i===5?(Math.abs(j)===3?shade:j%2?sun:cloth):
        j%2===0?cloth:cream;
      wrap(j*12,12,35,c);
      egg(j*12,51.5,34,12,11,5,c);
      if(j%2===0)bead(j*12,48,36,2.6,sun);
      if(i===2||i===4)wrap(j*12-5,1.2,35.25,i===2?sun:shade);
    }
    if(i===3||i===4||i===5){
      for(const x of (i===4?[-42,0,42]:i===5?[-25,0,25]:[-42,-12,12,42])){
        for(const a of [.55,1.12,1.69]){
          const y=53+sin(a)*35.25,z=cos(a)*35.25;
          if(i===3){
            box(x,y,z,4.8,4.8,.56,sun,-a,0,PI/4);
          }else if(i===4){
            for(let j=0;j<4;j++){
              const da=a+sin(j*PI/2)*.09;
              bead(x+3.2*cos(j*PI/2),53+35*sin(da),35*cos(da),4.7,cream);
            }
            bead(x,y,z,4.7,sun);
          }else bead(x,y,z,5,cream);
        }
      }
    }
    if(i===0){
      for(const x of [-48,-24,0,24,48])wrap(x,1.35,35.19,sun);
    }
    for(const x of [-54,-31,31,54])wrap(x,x===54||x===-54?4:2,36,x===54||x===-54?shade:oak);
    for(const x of [-54,54])wrap(x,1,36.6,sun);
    // Copper stovepipe, a hanging lantern and a box of rowan and daisies.
    barrel(-32,92,-7,9,22,9,ink);
    barrel(-32,99,-7,12,3,12,cedar);
    skirt(-32,104,-7,17,6,17,shade);
    bead(-32,108,-7,5,sun);
    box(-45,44,34,3,13,4,ink);
    barrel(-45,36,35,9,11,9,'#fff789');
    skirt(-45,43,35,14,5,14,oak);barrel(-45,30,35,11,3,11,ink);
    box(3,28,35,22,7,8,cedar);
    for(let j=0;j<6;j++){
      egg(j*4-7,33,36,5,9,6,leaf,0,0,sin(j)*.7);
      bead(j*4-7,35+sin(j*2)*2,39,4,j%2?cream:'#f2664f');
    }
    box(53,20,0,12,3,34,cedar);
    box(58,15,0,11,3,33,oak);
  }

  // Separate poses have identical boot contact points. A hand lifts before the
  // face follows. The compositor can hold either end of the gesture.
  for(let i=0;i<linens.length;i++) for(let pose=0;pose<4;pose++){
    const [cloth,shade,paint]=linens[i],skinTone=skin[i];
    start('keeper'+i+pose,68,88,75,.26,.19);
    box(0,25,-12,25,30,11,oak);
    barrel(0,41,-13,10,27,10,cream,0,0,Math.PI/2);
    for(const side of [-1,1]){
      if(pose!==3){
        barrel(6*side,11,0,9,17,8,ink);
        egg(6*side,4,2,11,9,16,oak);
        barrel(6*side,9,0,10,3,9,cedar);
      }
      const f=side===-1&&pose<3?pose:0;
      const reach=[13,20,19][f],raise=[22,30,40][f];
      const angle=side*[.35,1.5,2.42][f];
      egg(side*reach,raise,2,11,23,12,shade,0,0,angle);
      bead(side*[16,29,26][f], [13,29,47][f],4,10,skinTone);
    }
    skirt(0,24,0,30,26,27,cloth);
    skirt(0,14,0,31,4,27,cream);
    box(-3,25,12,3,23,2,oak,0,0,-.72);
    box(6,21,11,12,10,6,cedar);bead(6,21,15,3,sun);
    egg(0,36,3,30,11,28,cream);
    const y=48+(pose%3)*.9;
    egg(0,y+2,-2,37,33,33,hair[i]);
    egg(0,y,4,33,29,28,skinTone);
    for(const s of [-1,1]){
      egg(s*7,y+1,16,4.1,6,3,ink);bead(s*7+.4,y+2.5,17.4,1.35,cream);
      egg(s*11,y-3,14.5,5,3,2,'#df7652');
      egg(s*14,y+5,9,7,15,8,hair[i],0,0,s*.3);
    }
    egg(0,y-4,17,4,2.2,2,oak);
    egg(-5,y+10,12,20,8,10,hair[i],0,0,.25);
    if(i%2){
      barrel(0,y+11,0,46,4,46,sun,-.16,0,.06);
      skirt(0,y+17,0,34,11,34,'#f8c766',-.17,0,.06);
      barrel(0,y+14,0,34,3,34,shade,-.16,0,.06);
    }else{
      egg(1,y+14,-2,44,18,40,paint,-.20,0,.16);
      egg(0,y+10,8,38,6,28,shade,-.18);
      bead(3,y+23,-4,6,sun);
    }
    bead(-14,y+15,12,7,cream);bead(-14,y+15,15,4,sun);
  }

  for(const type of pets)for(const step of [0,1,-1]){
    const duck=type==='duck',bird=duck||type==='pigeon',bug=type==='bee'||type==='moth';
    const coat={dog:'#c16b31',duck:'#ffd63e',pigeon:'#7798b1',goat:cream,owl:oak,bee:sun,moth:'#ffc4c8'}[type];
    start(type+(step===0?'':step>0?'A':'B'),62,60,50,-.25,.2);
    egg(-4,13,0,27,22,27,coat);
    for(const s of [-1,1]){
      const swing=s*step,rise=swing>0?4:0;
      if(bug)egg(s*(16+step*2),22-step*4,-7,17,30,7,type==='bee'?'#cdf7ed':cream,0,0,-s*(.65+step*.45));
      else egg(s*6+swing*3,3+rise,3+swing*3,8,6,12,bird?'#df7930':ink,0,0,swing*.27);
      if(type==='dog')egg(-5+s*9+3*swing,7+rise,7,7,9,9,cream,0,0,swing*.3);
      if(type==='goat')skirt(s*9+1,38,1,7,13,7,sun,0,0,-s*.4);
      if(bird||type==='owl')egg(-4+s*(12+step*3),16+step*3,-1,9,15,17,duck?cream:type==='owl'?cedar:'#335461',-.4,0,s*(-.3+step*.72));
    }
    if(type==='bee')barrel(-4,13,0,28,6,28,ink);
    if(type==='dog')egg(-19-step*2,16-step*2,-5,7,21,9,cream,0,0,.66+.41*step);
    egg(2,24,6,30,26,26,coat);
    for(const s of [-1,1]){
      if(type==='dog'||type==='goat')egg(2+s*14,26+step*2,5,10,19,10,oak,0,0,s*(.34+step*.24));
      if(type==='owl')egg(2+s*7,26,15,15,17,7,cream);
      egg(2+s*6,26,18,4,6,4,ink);
      bead(2+s*6,27,19.5,1.4,cream);
      if(bug)bead(2+s*6,37,3,5,ink);
    }
    if(bird||type==='owl')egg(2,21,20,11,6,8,'#ee7821');
    else {egg(2,20,18,13,9,8,cream);egg(2,22,22,6,4,4,ink)}
    if(!bug){egg(0,13,6,26,6,22,'#c64230');bead(3,12,16,5,sun)}
  }
  return {w:680,h:cursorY+line,batches,geos};
}

// Keep the same geometry on machines with hardware acceleration disabled.
// Rasterize the orthographic triangles once, with a single depth buffer.
function software(c,kit){
  const w=c.canvas.width,h=c.canvas.height,pix=c.createImageData(w,h),depth=new Float32Array(w*h);
  depth.fill(-Infinity);
  const normal=new T.Matrix3(),sunlight=new T.Vector3(-.4,.7,.56).normalize(),v=new T.Vector3(),n=new T.Vector3();
  const p=[],shade=[];
  for(const [id,instances] of kit.batches){
    const geo=kit.geos.get(id),a=geo.attributes,tri=geo.index.array;
    for(const [m,color] of instances){
      const rgb=color.clone().convertLinearToSRGB();
      normal.getNormalMatrix(m);
      for(let i=0;i<a.position.count;i++){
        v.fromBufferAttribute(a.position,i).applyMatrix4(m);
        n.fromBufferAttribute(a.normal,i).applyNormalMatrix(normal);
        p[3*i]=v.x*density;p[3*i+1]=-v.y*density;p[3*i+2]=v.z;
        shade[i]=173+18*n.y+86*Math.max(0,n.dot(sunlight));
      }
      for(let i=0;i<tri.length;i+=3){
        const a=tri[i],b=tri[i+1],c=tri[i+2],x=p[3*a],y=p[3*a+1];
        const u=p[3*b]-x,v=p[3*b+1]-y,s=p[3*c]-x,t=p[3*c+1]-y,det=u*t-s*v;
        if(det>-.001)continue;
        const loX=Math.max(0,Math.ceil(x+Math.min(0,u,s))),hiX=Math.min(w-1,x+Math.max(0,u,s));
        const loY=Math.max(0,Math.ceil(y+Math.min(0,v,t))),hiY=Math.min(h-1,y+Math.max(0,v,t));
        for(let j=loY;j<=hiY;j++)for(let k=loX;k<=hiX;k++){
          const r=((k-x)*t-(j-y)*s)/det,l=((j-y)*u-(k-x)*v)/det,o=1-r-l;
          if(r<-.0001||l<-.0001||o<-.0001)continue;
          const idx=j*w+k,z=o*p[3*a+2]+r*p[3*b+2]+l*p[3*c+2];
          if(z<=depth[idx])continue;
          const f=o*shade[a]+r*shade[b]+l*shade[c];
          depth[idx]=z;
          pix.data[idx*4]=rgb.r*f;pix.data[idx*4+1]=rgb.g*f;pix.data[idx*4+2]=rgb.b*f;pix.data[idx*4+3]=255;
        }
      }
    }
  }
  c.putImageData(pix,0,0);
}
function bake(){
  const kit=build(),{w,h,batches,geos}=kit;
  sheet=document.createElement('canvas');
  sheet.width=w*density;sheet.height=h*density;
  const dst=sheet.getContext('2d'),target=document.createElement('canvas');
  const scene=new T.Scene(),material=new T.MeshLambertMaterial({color:sky});
  let r;
  try{
    const gl=target.getContext('webgl2',{antialias:true,alpha:true});
    if(!gl)throw new Error('WebGL unavailable');
    r=new T.WebGLRenderer({canvas:target,context:gl,alpha:true,antialias:true});
    r.setSize(sheet.width,sheet.height,false);
    const camera=new T.OrthographicCamera(0,w,0,-h,1,1200);
    camera.position.z=550;
    scene.add(new T.HemisphereLight('#fffbf6','#e7bbca',1.8));
    const key=new T.DirectionalLight('#fff4d5',2.4);
    key.position.set(-.55,.75,.65);scene.add(key);
    const rim=new T.DirectionalLight('#ffd495',1.25);
    rim.position.set(.5,.7,-.4);scene.add(rim);
    for(const [id,instances] of batches){
      const mesh=new T.InstancedMesh(geos.get(id),material,instances.length);
      instances.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      mesh.frustumCulled=false;scene.add(mesh);
    }
    r.render(scene,camera);
    if(gl.isContextLost())throw new Error('WebGL interrupted');
    dst.drawImage(target,0,0);
    driver='three';
  }catch{
    software(dst,kit);
    driver='canvas';
  }finally{
    for(const m of scene.children)if(m.isInstancedMesh)m.dispose();
    for(const g of geos.values())g.dispose();
    material.dispose();
    r?.dispose();
    r?.forceContextLoss();
  }
}
export function artRenderer(){if(!sheet)bake();return driver}
export function sprite(c,id,x,y,scale=1){
  if(!sheet)bake();
  const r=slots.get(id);if(!r)return;
  c.drawImage(sheet,r.x*density,r.y*density,r.w*density,r.h*density,
    x-r.w*scale/2,y-r.base*scale,r.w*scale,r.h*scale);
}
