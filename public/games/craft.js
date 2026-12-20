import * as T from '../vendor/three/three.core.min.js';
import {merchantLayout,wagonLayout} from './neighbours.js';

const gold='#ffd479',brass='#c37b37',iron='#34304a',oak='#713722',wine='#61263a';
const pi=Math.PI;

// Batch each moving body into one mesh. Keep the rounded normals for turned
// brass, canvas and wheel rims, and hard edges on the boards and gemstones.
function sculpt(parent,material,build){
  const xyz=[],normals=[],colour=[];
  function add(geo,color,x,y,z,rx=0,ry=0,rz=0){
    geo.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const tint=new T.Color(color);
    const pos=geo.attributes.position.array,n=geo.attributes.normal.array;
    for(let j=0;j<(geo.index?.count||pos.length/3);j++){
      const i=3*(geo.index?.getX(j)??j);
      xyz.push(pos[i],pos[i+1],pos[i+2]);
      normals.push(n[i],n[i+1],n[i+2]);
      colour.push(tint.r,tint.g,tint.b);
    }
    geo.dispose();
  }
  const box=(color,x,y,z,w,h,d,...rotation)=>add(new T.BoxGeometry(w,h,d),color,x,y,z,...rotation);
  const turned=(color,x,y,z,profile)=>add(new T.LatheGeometry(profile.map(([a,b])=>new T.Vector2(a,b)),20),color,x,y,z);
  const peg=(color,x,y,z,a,b,h,...rotation)=>add(new T.CylinderGeometry(a,b,h,16),color,x,y,z,...rotation);
  const ring=(color,x,y,z,r,t,rx=0)=>add(new T.TorusGeometry(r,t,6,24),color,x,y,z,rx);
  const bead=(color,x,y,z,r)=>add(new T.SphereGeometry(r,10,6),color,x,y,z);
  const gem=(color,x,y,z,r)=>add(new T.OctahedronGeometry(r),color,x,y,z,.4,.4);
  const bar=(color,a,b,r)=>{
    const lo=new T.Vector3(...a),hi=new T.Vector3(...b),dir=hi.clone().sub(lo);
    const geo=new T.CylinderGeometry(r,r,dir.length(),7);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize()));
    add(geo,color,...lo.lerp(hi,.5).toArray());
  };
  build({box,turned,peg,ring,bead,gem,bar});
  const geo=new T.BufferGeometry();
  for(const [name,arr] of [['position',xyz],['normal',normals],['color',colour]])
    geo.setAttribute(name,new T.Float32BufferAttribute(arr,3));
  const mesh=new T.Mesh(geo,material);
  mesh.renderOrder=15;
  parent.add(mesh);
  return mesh;
}

function group(parent,x=0,y=0,z=0){
  const g=new T.Group();
  g.position.set(x,y,z);
  parent.add(g);
  return g;
}
function anchor(object,{x,y,k},{w,h},pitch,yaw){
  object.position.set(x-w/2,h/2-y,130);
  object.scale.setScalar(k);
  object.rotation.set(pitch,yaw,0);
}
function merchant(root,wood,metal){
  const scales=group(root),pivot=group(scales,0,68,0);
  sculpt(scales,metal,({turned,ring,gem,peg})=>{
    turned(brass,0,0,0,[[18,0],[18,5],[13,6],[10,9],[7,12],[5,19],[3,56],[7,62],[6,68],[4,71],[0,75]]);
    ring(gold,0,5,0,16,2,pi/2);
    ring(gold,0,17,0,6,1.6,pi/2);
    ring(gold,0,68,3,8,2.4);
    peg(gold,0,68,5,6,6,11,pi/2);
    gem('#61eff1',0,68,12,5);
    gem(gold,0,84,0,6);
  });
  sculpt(pivot,metal,({box,ring,bar,bead})=>{
    box(brass,0,0,0,92,5,5);
    box(gold,0,1,3,93,2,1);
    for(const d of [-1,1]){
      bar(gold,[0,12,0],[d*39,0,0],1.6);
      bead(gold,d*46,0,0,4);
      ring(gold,d*41,-3,0,4,1.2);
    }
  });
  const pans=[-1,1].map(d=>{
    const tray=group(pivot,d*41,-5,0);
    sculpt(tray,metal,({turned,ring,bar,gem})=>{
      turned(brass,0,-40,0,[[0,-6],[8,-5],[15,-1],[19,5],[18,6],[10,1],[0,0]]);
      ring(gold,0,-35,0,18,1.7,pi/2);
      for(let j=0;j<3;j++){
        const a=j*2*pi/3+.2;
        bar(gold,[0,0,0],[Math.cos(a)*18,-35,Math.sin(a)*18],.95);
      }
      gem(d===1?'#7cdfff':'#f55d74',0,-34,-6,9);
    });
    return tray;
  });
  const chest=group(root),hinge=group(chest,0,33,-22);
  sculpt(chest,wood,({box,bead})=>{
    box(wine,0,14,0,98,27,41);
    for(const side of [-1,1]){
      for(let i=0;i<3;i++){
        const stain=['#8a3728','#ae4926','#743227'][i];
        box(stain,0,5+10*i,side*22,99,9,4);
        box(stain,side*49,5+10*i,0,4,9,44);
      }
      box(iron,0,30,side*23,106,5,5);
      box(brass,0,32,side*25,106,3,3);
      box(gold,side*50,31,0,5,4,48);
      for(const x of [28,47]){
        box(brass,x*side,16,24,6,32,5);
        for(const y of [5,24])bead(gold,x*side,y,27,1.6);
      }
    }
    box(gold,0,22,26,16,20,4);
    bead(iron,0,23,29,3);
    box(iron,0,20,29,2,6,2);
  });
  sculpt(hinge,wood,({box,bar,bead})=>{
    box(wine,0,1,22,99,3,45);
    for(let i=0;i<9;i++){
      const a=(i-4)*pi/9;
      const y=21*Math.cos(a),z=22+21*Math.sin(a);
      box(i%2?'#873b23':'#a3522b',0,y,z,101,4,8,a);
      for(const x of [-46,-28,28,46])box(brass,x,y+2,z,6,6,9,a);
    }
    for(const x of [-49,49])box(brass,x,0,22,4,4,46);
    for(const side of [-1,1]){
      box(brass,40*side,-1.2,22,2,2,33);
      box(brass,0,-1.2,22+16*side,82,2,2);
      for(const z of [8,36])bead(gold,38*side,-2,z,2);
    }
    bar(gold,[-51,0,44],[51,0,44],2.5);
  });
  sculpt(chest,metal,({peg,gem,ring})=>{
    for(let i=0;i<51;i++){
      const x=Math.cos(i*2.4)*(i%5*9+3),z=13*Math.sin(i*2.4);
      peg(i%3?gold:'#ea9728',x,29+i%7*1.6,z,6,6,2,.14*(i%3),0,.1*Math.cos(i));
    }
    for(const [i,c] of ['#36eaff','#ff346a','#99fa87'].entries()){
      gem(c,i*27-26,41,12-i*5,8+i);
      ring(gold,i*27-26,36,12-i*5,8,1,pi/2);
    }
  });
  const display=group(chest,0,55,3);
  sculpt(display,metal,({peg,gem,ring})=>{
    peg('#e7a23d',0,0,0,10,10,3,pi/2);
    ring(gold,0,0,1.5,9,1.5);
    gem(gold,0,0,3,5);
  });
  let tilt=0,opened=false;
  return {
    update(s){
      const stand=merchantLayout(s);
      anchor(scales,stand.scales,s.viewport,.21,-.12);
      anchor(chest,stand.chest,s.viewport,.25,.32);
      tilt=(s.price-s.budget)*.13;
      opened=s.last==='Relic found'||s.stock.some(Boolean);
    },
    animate(t){
      pivot.rotation.z=tilt+.095*Math.sin(2*t);
      for(const pan of pans)pan.rotation.z=-pivot.rotation.z;
      hinge.rotation.x=(opened?-1.61:-1.18)+.085*Math.sin(t*1.3);
      display.rotation.y=t*1.7;
      display.position.y=57+5*Math.sin(t*2.6);
    }
  };
}

function wagon(root,wood,metal,side){
  const base=group(root),body=group(base);
  sculpt(body,wood,({box,bar,bead})=>{
    for(let i=0;i<8;i++)box(i%2?oak:'#965335',i*20-70,36,0,19,8,76);
    for(const d of [-1,1]){
      for(let i=0;i<3;i++){
        const stain=['#b05c35','#88391e','#ca7938'][i];
        box(stain,0,46+i*12,36*d,164,11,5);
        box(stain,80*d,46+i*12,0,6,11,74);
      }
      box('#f8be71',0,76,d*36,171,5,8);
      box('#e6ac61',80*d,76,0,8,5,78);
      box('#eaf9ff',73*d,79,0,9,3,68);
      bar(oak,[0,32,21*d],[103*side,43,21*d],4);
      bar(iron,[97*side,42,21*d],[112*side,45,21*d],4.5);
      for(const x of [-76,-27,27,76]){
        box(iron,x,57,d*39,8,44,5);
        for(const y of [48,70])bead(gold,x,y,d*42,2.4);
      }
      box(iron,80*d,47,0,7,5,76);
      box(iron,80*d,69,0,7,4,76);
      box(iron,49*d,26,0,8,8,99);
      box(iron,49*d,31,0,15,12,64);
    }
  });
  const wheels=[];
  const lantern=group(body,100*side,83,22);
  sculpt(body,wood,({bar})=>{
    bar(oak,[79*side,48,22],[79*side,88,22],2);
    bar(iron,[79*side,86,22],[101*side,86,22],2.2);
  });
  sculpt(lantern,metal,({peg,ring,bead})=>{
    ring(brass,0,0,0,4,1.3);
    peg(iron,0,-6,0,2,9,5);
    peg('#ffbb33',0,-15,0,7,6,12);
    peg(iron,0,-22,0,8,4,4);
    bead('#fff7a9',0,-15,4,4);
  });
  for(const d of [-1,1])for(const z of [-47,47]){
    const wheel=group(body,51*d,26,z);
    sculpt(wheel,wood,({ring,peg,bar,bead})=>{
      ring(iron,0,0,0,26,4);
      ring('#bc652f',0,0,0,23,4);
      ring('#ffbe62',0,0,3,23,1.5);
      peg(iron,0,0,0,8,8,11,pi/2);
      peg(gold,0,0,6,6,6,3,pi/2);
      for(let i=0;i<10;i++){
        const a=i*pi/5,x=Math.sin(a)*22,y=Math.cos(a)*22;
        bar('#dd8b44',[0,0,0],[x,y,0],2.4);
        bead(iron,x,y,5,1.4);
      }
    });
    wheels.push(wheel);
  }
  const bags=Array.from({length:3},(_,i)=>{
    const bag=group(body);
    sculpt(bag,wood,({turned,ring,bar})=>{
      turned(i%2?'#e6b375':'#f5cf8c',0,0,0,[[0,0],[14,0],[21,8],[22,22],[18,44],[6,54],[10,64],[0,63]]);
      ring('#673f23',0,54,0,7,2,pi/2);
      ring(i%2?'#b85331':'#8e3923',0,36,0,19.5,2,pi/2);
      bar(oak,[-1,54,6],[10,50,11],1.2);
    });
    return bag;
  });
  sculpt(body,metal,({box,ring,gem})=>{
    box(brass,0,56,42,24,22,2);
    ring(gold,0,56,44,10,2);
    gem(side===1?'#72d8ff':'#ff6850',0,56,44,7);
  });
  let previous,begin=-20,time=0;
  return {
    update(layout,viewport,cart,taken){
      anchor(base,layout,viewport,.21,.45*side);
      const n=cart.empty?0:cart.load;
      const current=n+'/'+cart.empty;
      if(previous!=null&&current!==previous)begin=time;
      previous=current;
      bags.forEach((bag,i)=>{
        bag.visible=i<n;
        bag.position.set(47*(i-(n-1)/2),42,4*i-8);
        bag.rotation.z=.12*Math.cos(i*1.7+taken);
      });
    },
    animate(t){
      time=t;
      const travel=Math.max(0,1-(time-begin)/.96);
      body.position.x=-side*43*travel*travel;
      body.position.y=1.9*Math.sin(20*time)*travel;
      lantern.rotation.z=side*(.14+travel*.6)*Math.sin(time*2.9);
      for(const wheel of wheels)wheel.rotation.z=-body.position.x/30;
    }
  };
}

function carts(root,wood,metal){
  const pair=[1,-1].map(d=>wagon(root,wood,metal,d));
  return {
    update(s){wagonLayout(s).forEach((layout,i)=>pair[i].update(layout,s.viewport,s.carts[i],s.taken));},
    animate(t){for(const cart of pair)cart.animate(t);}
  };
}
export function createCraft(scene,id){
  if(id!=='merchant'&&id!=='cart')return null;
  const root=group(scene);
  const finish=(roughness,metalness)=>new T.MeshStandardMaterial({
    roughness,metalness,vertexColors:true,transparent:true,opacity:1,depthWrite:true
  });
  const wood=finish(.79,.04),metal=finish(.29,.41);
  const model=(id==='merchant'?merchant:carts)(root,wood,metal);
  return {...model,destroy(){
    scene.remove(root);
    root.traverse(obj=>obj.geometry?.dispose());
    wood.dispose();metal.dispose();
  }};
}
