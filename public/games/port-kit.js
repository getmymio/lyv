import * as T from '../vendor/three/three.core.min.js';

// Bake an entire miniature into one indexed, vertex-painted draw. The primitive
// cache lives only as long as this board, never in a server or global registry.
export function workshop(){
  const templates=new Map(),up=new T.Vector3(0,1,0);
  const template=(id,make)=>{
    if(!templates.has(id))templates.set(id,make());
    return templates.get(id);
  };
  const block=template('b',()=>new T.BoxGeometry());
  const orb=template('o',()=>new T.SphereGeometry(1,9,6));
  const drum=(t,b,n)=>template([t,b,n].join(),()=>new T.CylinderGeometry(t,b,1,n));
  const p=new T.Vector3(),v=new T.Vector3(),q=new T.Quaternion(),mat=new T.Matrix4(),normal=new T.Matrix3();
  const e=new T.Euler(),tint=new T.Color();
  const rotation=(x,y,z)=>q.setFromEuler(e.set(x,y,z));
  return function assemble(build){
    const points=[],normals=[],colors=[],indices=[];
    function stamp(g,x,y,z,sx,sy,sz,c,r){
      mat.compose(p.set(x,y,z),r,v.set(sx,sy,sz));
      normal.getNormalMatrix(mat);
      const {position:a,normal:b}=g.attributes,base=points.length/3;
      tint.set(c);
      for(let j=0;j<a.count;j++){
        p.fromBufferAttribute(a,j).applyMatrix4(mat);
        v.fromBufferAttribute(b,j).applyNormalMatrix(normal);
        points.push(p.x,p.y,p.z);normals.push(v.x,v.y,v.z);
        colors.push(tint.r,tint.g,tint.b);
      }
      for(const i of g.index.array)indices.push(base+i);
    }
    const kit={
      box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0){stamp(block,x,y,z,w,h,d,c,rotation(rx,ry,rz))},
      cyl(x,y,z,t,b,h,c,n=12,rx=0,ry=0,rz=0){
        const m=Math.max(t,b)||1;
        stamp(drum(t/m,b/m,n),x,y,z,m,h,m,c,rotation(rx,ry,rz));
      },
      ball(x,y,z,a,b,d,c){stamp(orb,x,y,z,a,b,d,c,q.identity())},
      bar(x,y,z,a,b,d,r,c,n=8){
        const len=v.set(a-x,b-y,d-z).length();
        if(len)stamp(drum(1,1,n),(x+a)/2,(y+b)/2,(z+d)/2,r,len,r,c,q.setFromUnitVectors(up,v.normalize()));
      },
      ring(x,y,z,r,t,c,rx=0,ry=0,rz=0,n=32){
        const g=template('t'+[r,t,n].join(),()=>new T.TorusGeometry(r,t,6,n));
        stamp(g,x,y,z,1,1,1,c,rotation(rx,ry,rz));
      },
      tri(a,b,d,c){
        const start=points.length/3;
        v.fromArray(b).sub(p.fromArray(a)).cross(p.fromArray(d).sub(new T.Vector3(...a))).normalize();
        tint.set(c);
        indices.push(start,start+1,start+2);
        for(const pt of [a,b,d]){points.push(...pt);normals.push(v.x,v.y,v.z);colors.push(tint.r,tint.g,tint.b)}
      }
    };
    build(kit);
    const g=new T.BufferGeometry();
    for(const [key,array] of Object.entries({position:points,normal:normals,color:colors}))
      g.setAttribute(key,new T.Float32BufferAttribute(array,3));
    g.setIndex(indices);
    return g;
  };
}
