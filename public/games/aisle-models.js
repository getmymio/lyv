// Orthographic diorama kit. Bake one high-resolution pose sheet on the GPU,
// then composite the pieces at broadcast resolution. No readbacks in the loop.
import * as T from '../vendor/three/three.module.min.js';

const pine='#106353',ink='#203743',steel='#93aeae',white='#fff9e4',brass='#ffaf24',red='#ee4834',blue='#389fce';
const products=[brass,red,'#67ac38',white,'#dc594d','#28aeb6','#8557a2'];
const skin=['#f7ad6e','#ae6945','#ffcf97','#85462c','#e29456'];
const hair=['#412a35','#602f26','#c76328','#362933','#edbe60'];
const apron=['#038c71','#247cb2','#d75327','#8755ab','#138951','#b33768'];
const pitch=.54,s=Math.sin(pitch),c=Math.cos(pitch),q=Math.SQRT1_2;
const view=new T.Quaternion().setFromEuler(new T.Euler(pitch,-Math.PI/4,0));
const xyz=(x,z,y)=>[(x-z)*q,(x+z)*q*s-y*c,(x+z)*q*c+y*s];

function makeKit(){
  const pieces=[];
  let parts;
  function model(id,w,h,base){
    parts=[];pieces.push({id,w,h,base,parts});
  }
  // x and z lie along the two tiled axes. Heights start at the bottom.
  const add=(form,x,z,y,w,d,h,color,tilt=0)=>parts.push({form,x,z,y:y+h/2,w,d,h,color,tilt});
  const box=(...args)=>add('box',...args);
  const soft=(...args)=>add('round',...args);
  const ball=(x,z,y,w,d,h,color,tilt=0)=>add('ball',x,z,y-h/2,w,d,h,color,tilt);
  const can=(...args)=>add('can',...args);
  const wheel=(x,z,y,r=12)=>{
    ball(x,z,y,r*2,9,r*2,ink);
    ball(x,z+Math.sign(z)*4,y,r*1.12,3,r*1.12,steel);
    ball(x,z+Math.sign(z)*5,y,r*.55,3,r*.55,'#405762');
  };
  function carton(x,z,y,size=27){
    const h=size*.8;
    box(x,z,y,size,size*.96,h,'#cc8043');
    box(x,z,y+h*.12,size+.5,size*.97,h*.88,'#e6a95c');
    box(x,z,y+size*.43,size*.22,size,h*.47,'#f5d395');
    box(x,z,y+h,size*.22,size,.5,'#ffdfae');
    box(x+size*.2,z+size*.50,y+h*.23,size*.29,.8,h*.32,white);
    box(x+size*.2,z+size*.52,y+h*.31,size*.2,.8,h*.10,'#614130');
  }
  for(let rows=1;rows<=3;rows++){
    model('pallet'+rows,152,146,102);
    for(const i of [-32,0,32])box(i,0,0,12,66,7,'#835039');
    for(let j=-27;j<=27;j+=9)box(0,j,7,97,8,4,'#e4a460');
    for(let i=0;i<rows;i++)for(const x of [-30,0,30])for(const z of [-15,15]){
      if(i===2&&x===30&&z>0)continue;
      carton(x,z,11+i*24,29);
    }
  }
  model('van',282,225,147);
  soft(-4,0,12,198,69,20,ink);
  soft(-38,0,29,141,80,78,white);
  box(-38,0,34,142,81,21,pine);
  box(-38,0,57,142,81,5,'#92c840');
  box(-38,0,103,143,82,6,white);
  for(const i of [-104,28])box(i,0,30,4,82,75,steel);
  for(const z of [-41,41]){
    ball(-42,z,66,48,4,48,pine);
    ball(-49,z+Math.sign(z)*2,64,13,3,26,'#9fdd50',-.52);
    ball(-35,z+Math.sign(z)*2,68,13,3,22,white,.63);
  }
  soft(71,0,21,72,76,43,'#22a477');
  soft(63,0,54,54,71,35,'#224659');
  box(64,0,66,53,73,18,'#70bcc4');
  box(91,0,66,2,65,17,'#94d9db');
  for(const z of [-36,36])box(84,z,59,5,4,29,pine);
  soft(62,0,87,61,77,8,'#1aa679');
  box(108,0,34,3,61,13,ink);
  box(106,0,21,9,80,9,steel);
  for(const z of [-33,33]){
    soft(106,z,44,7,15,10,'#fff3a3');
    for(const x of [-78,69])wheel(x,z,17,17);
  }
  model('lift',202,162,103);
  soft(-17,0,12,84,55,28,brass);
  soft(-45,0,33,28,55,14,'#ef7d19');
  for(const z of [-25,25]){
    wheel(-42,z,13);wheel(16,z,16,16);
    for(const x of [-33,11])box(x,z,38,4,4,48,'#273940');
    box(30,z*.7,3,6,6,92,ink);
    box(60,z*.7,6,62,6,5,steel);
  }
  soft(-6,0,36,36,41,10,'#3a4747');
  box(-26,0,38,7,40,25,'#243744');
  soft(-12,0,43,22,23,17,pine);
  ball(-10,0,66,22,22,22,skin[2]);
  can(-8,0,72,27,27,5,brass);
  box(-10,0,84,59,57,7,brass);
  can(-32,0,91,9,9,9,red);
  box(29,0,68,6,42,5,ink);
  carton(56,0,12,42);
  for(const [style,color] of [['milk',blue],['bread','#ba6227'],['food',red],['cold','#6ddedd']]){
    model(style,180,172,128);
    box(0,0,0,125,40,12,ink);
    box(0,-17,9,130,7,75,style==='cold'?steel:'#79523b');
    for(const x of [-63,63]){
      box(x,0,7,5,43,74,white);
      box(x,0,10,6,42,62,color);
    }
    for(let i=0;i<3;i++){
      const bottom=10+i*22;
      box(0,2,bottom,131,45,5,white);
      box(0,24,bottom,132,2,3,'#e09838');
      for(let j=0;j<9;j++){
        const x=j*13-52,y=bottom+5;
        if(style==='milk'){
          soft(x,13,y,11,13,13,j%3===0?'#97eaec':'#f7ffff');
          can(x,13,y+13,6,6,3,blue);
          box(x,20,y+3,8,1,6,blue);
        }else if(style==='bread'){
          ball(x,9,y+7,12,28,15,(j+i)%2?'#f2ac41':'#ffcf73');
          for(const z of [5,13])box(x,z,y+13,9,3,2,'#f9df94');
        }else if(style==='food'){
          const fill=products[(i*2+Math.floor(j/3))%products.length];
          box(x,10,y,12,16,15,fill);
          box(x,19,y+6,9,1,5,white);
        }else{
          can(x,10,y,10,10,16,i===1?'#abd4da':white);
          can(x,10,y+9,11,11,6,blue);
        }
        if(j%3===1)box(x,26,bottom,11,2,4,white);
      }
    }
    box(0,0,76,138,50,12,color);
    box(0,0,87,139,51,3,style==='cold'?white:color);
    for(const z of [-16,16])box(0,z,90,128,3,1,white);
    if(style==='milk'||style==='cold'){
      for(const x of [-59,-20,20,59])box(x,24,10,2,3,68,steel);
      box(0,26,74,128,3,3,'#e0ffff');
    }
  }
  for(let variety=0;variety<2;variety++){
    model('fruit'+variety,194,142,88);
    box(0,0,0,122,78,11,ink);
    for(let i=0;i<3;i++){
      const z=29-29*i,y=10+i*9;
      box(0,z,7,128,30,y-3,'#925129');
      box(0,z,y,131,28,11,'#d4873b');
      box(0,z+15,y+1,132,3,4,'#f0b257');
      for(let j=-1;j<=1;j++){
        const fill=['#dd3820','#f88b1c','#9dce34','#facc24','#853964','#328c39'][(j+1+i*2+variety*3)%6];
        box(j*43,z,y+9,40,24,4,'#754531');
        box(j*43,z+17,y,16,2,8,white);
        for(let k=0;k<6;k++){
          const x=j*43+(k%3-1)*12;
          ball(x,z+(k<3?6:-6),y+16,14,14,14,fill);
          if(k===1||k===4)ball(x,z+(k<3?6:-6),y+23,8,5,3,pine);
        }
      }
    }
    for(const x of [-59,59])box(x,-40,1,5,5,65,'#aa6c39');
    for(let i=0;i<11;i++)box(i*12-60,-36,60,12,39,7,i%2?white:'#d43a25');
  }
  for(const staffed of [false,true]){
    model('till'+Number(staffed),184,151,99);
    box(0,0,1,127,46,6,ink);
    soft(0,0,6,137,52,30,pine);
    box(0,0,25,138,53,6,'#6dc794');
    box(0,0,34,140,56,5,white);
    box(-14,0,39,100,45,3,'#253c46');
    for(const x of [-60,-42,-24,-6,12,30])box(x,0,42,1,43,1,'#4e6365');
    box(49,1,39,30,39,7,steel);
    box(47,0,45,8,7,20,ink);
    soft(45,4,60,36,7,26,ink);
    box(45,8,64,28,2,18,staffed?'#92ece0':'#365660');
    if(staffed){
      for(const x of [-48,-28,-8])box(x,4,42,14,14,11+Math.abs(x)%8,x===-28?white:brass);
      box(12,0,43,6,44,3,red);
    }
  }
  model('door',207,175,113);
  for(const x of [-74,0,74]){
    box(x,0,0,8,44,95,pine);
    if(x!==0){
      box(x*.5,1,3,65,6,82,'#75c6c8');
      box(x*.5,6,28,67,6,7,white);
      box(x*.18,6,29,4,6,31,ink);
    }
  }
  box(0,0,87,171,54,16,pine);
  box(0,0,101,172,55,5,'#42ad81');
  for(let i=-4;i<=4;i++)box(i*19,25,81,19,26,9,i%2?white:red);
  model('plant',110,121,90);
  can(0,0,0,41,41,35,'#b66139');
  can(0,0,28,48,48,10,'#ffb46f');
  for(let i=-3;i<=3;i++)ball(i*8,i%3*7,47+16*Math.cos(i),22,22,39,['#349355','#78b742','#1e734c'][Math.abs(i)%3],-i*.33);
  model('cart',124,110,71);
  for(const x of [-25,22])for(const z of [-17,17]){
    ball(x,z,5,10,6,10,ink);
    box(x,z,8,4,4,12,steel);
  }
  box(0,0,19,55,40,4,steel);
  for(const z of [-20,20]){
    for(const x of [-26,-16,-6,4,14,24])box(x,z,20,2,2,25,steel);
    for(const y of [29,43])box(0,z,y,57,2,3,steel);
    box(-30,z,20,3,3,33,steel);
  }
  box(-30,0,51,5,48,6,red);
  for(const z of [-18,-9,0,9,18])box(26,z,20,2,2,25,steel);
  for(const y of [29,43])box(26,0,y,2,40,3,steel);
  model('cage',108,110,82);
  for(const x of [-20,20])for(const z of [-17,17]){
    ball(x,z,5,10,8,10,ink);box(x,z,9,3,3,60,steel);
  }
  box(0,0,8,50,44,6,ink);
  box(0,0,14,45,38,37,blue);
  for(const z of [-9,9])for(const x of [-13,0,13]){
    can(x,z,47,11,11,13,white);can(x,z,60,7,7,4,blue);
  }
  for(const h of [19,47,67])box(0,0,h,45,39,3,steel);

  model('flowers',128,124,96);
  for(const z of [-15,13])for(const x of [-18,18]){
    const color=x<0?z<0?red:'#ffd632':z<0?'#f987ca':'#fff6d9';
    can(x,z,1,30,29,28,'#156955');
    can(x,z,25,34,34,6,'#39ac73');
    for(let i=-2;i<=2;i++){
      const h=59-Math.abs(i)*5;
      box(x+i*5,z+i%2*6,29,4,4,h-28,'#518f30',i*.18);
      ball(x+i*7,z+i%2*7,h,15,14,15,color);
      ball(x+i*7,z+i%2*7,h+6,7,7,6,brass);
    }
  }
  // Legs swing around the hip. Both wrists lock to a carried crate.
  for(let style=0;style<10;style++)for(let frame=0;frame<6;frame++){
    const guest=style>5,parcel=!guest&&frame>=3;
    const step=[0,-1,1][frame%3],coat=guest?['#967b76','#839898','#8c8b9d','#6b8498'][style-6]:apron[style];
    const face=skin[(style+1)%5],hairColor=hair[(style+2)%5],lift=step===0?0:2;
    model('person'+style+'-'+frame,90,103,83);
    for(const side of [-1,1]){
      const a=step*side;
      soft(-1+a*6,side*7,5,10,10,19,ink,a*.35);
      soft(3+a*9,side*7,a>0?3:0,17,11,8,'#212e37');
    }
    soft(0,0,17+lift,21,27,24,coat);
    if(!guest){
      box(11,0,20+lift,2,22,7,'#ffe5a5');
      box(13,4,32+lift,2,8,5,white);
    }
    for(const side of [-1,1]){
      const a=step*side;
      ball(0,side*15,34+lift,13,13,16,guest?coat:white);
      ball(parcel?13:4-a*7,side*16,parcel?32+lift:25+lift,11,11,15,face,parcel?1:.5-a*.48);
    }
    ball(0,0,55+lift,37,37,36,face);
    ball(-6,0,61+lift,35,39,28,hairColor);
    ball(-11,14,53+lift,11,11,19,hairColor);
    ball(1,17,52+lift,8,7,10,face);
    for(const side of [-1,1]){
      ball(17,side*7,55+lift,4.4,4.6,6,'#312433');
      ball(16,side*10,50+lift,3,6,3,'#dd765b');
    }
    if(!guest){
      const hat=style===2?brass:coat;
      ball(-1,0,68+lift,42,42,22,hat);
      ball(14,0,64+lift,32,39,5,hat);
      ball(20,0,71+lift,4,10,7,white);
    }else if(style===7)ball(-11,-2,77+lift,19,20,18,hairColor);
    if(parcel)carton(23,1,17+lift,23);
    if(guest){
      soft(16,15,10+lift,26,17,15,'#dc5735');
      box(16,15,22+lift,27,18,3,white);
      for(const x of [7,25])box(x,15,22+lift,2,3,10,ink);
      box(16,15,31+lift,19,3,2,ink);
    }
  }
  return pieces;
}

function geometry(form){
  if(form==='ball')return new T.SphereGeometry(.5,12,8);
  if(form==='can')return new T.CylinderGeometry(.5,.47,1,12);
  if(form==='box')return new T.BoxGeometry();
  const g=new T.BoxGeometry(1,1,1,3,3,3);
  const {position,normal}=g.attributes;
  const v=new T.Vector3(),edge=new T.Vector3();
  for(let i=0;i<position.count;i++){
    v.fromBufferAttribute(position,i);
    edge.copy(v).clampScalar(-.36,.36);
    v.sub(edge).normalize();normal.setXYZ(i,v.x,v.y,v.z);
    v.multiplyScalar(.14).add(edge);position.setXYZ(i,v.x,v.y,v.z);
  }
  return g;
}
const scale=1.7;
function bake(sheet,pieces,gl){
  const renderer=new T.WebGLRenderer({canvas:gl.canvas,context:gl,alpha:true,antialias:true});
  const w=sheet.width/scale,h=sheet.height/scale;
  renderer.setSize(sheet.width,sheet.height,false);
  const camera=new T.OrthographicCamera(0,w,h,0,1,3000);
  camera.position.z=1500;
  const scene=new T.Scene();
  const sun=new T.DirectionalLight('#fff4d4',2.25),rim=new T.DirectionalLight('#e4f9ff',1.25);
  sun.position.set(-4,7,4);rim.position.set(5,4,-3);
  scene.add(new T.HemisphereLight('#fffef0','#ffe4ec',1.85),sun,rim);
  const material=new T.MeshLambertMaterial();
  const matrix=new T.Matrix4(),orient=new T.Quaternion(),pos=new T.Vector3(),size=new T.Vector3();
  const meshes=[];
  try{
    for(const form of ['round','can','ball','box']){
      const count=pieces.reduce((n,item)=>n+item.parts.filter(p=>p.form===form).length,0);
      const mesh=new T.InstancedMesh(geometry(form),material,count);
      meshes.push(mesh);scene.add(mesh);
      let i=0;
      for(const item of pieces)for(const p of item.parts){
        if(p.form!==form)continue;
        const [x,y,z]=xyz(p.x,p.z,p.y);
        pos.set(item.left+item.w/2+x,h-item.top-item.base-y,z);
        orient.setFromAxisAngle(new T.Vector3(0,0,1),p.tilt).premultiply(view);
        mesh.setMatrixAt(i,matrix.compose(pos,orient,size.set(p.w,p.h,p.d)));
        mesh.setColorAt(i++,new T.Color(p.color));
      }
    }
    renderer.render(scene,camera);
    if(gl.isContextLost())return false;
    sheet.getContext('2d').drawImage(gl.canvas,0,0);
    return true;
  }finally{
    for(const mesh of meshes){mesh.geometry.dispose();mesh.dispose()}
    material.dispose();renderer.dispose();renderer.forceContextLoss();
  }
}

// Use the same model coordinates and lighting direction without a GPU.
function software(sheet,pieces){
  const ctx=sheet.getContext('2d');
  ctx.scale(scale,scale);
  for(const item of pieces){
    ctx.save();ctx.translate(item.left+item.w/2,item.top+item.base);
    const depth=p=>xyz(p.x,p.z,p.y)[2];
    for(const p of item.parts.sort((a,b)=>depth(a)-depth(b))){
      const [x,y]=xyz(p.x,p.z,p.y);
      if(p.form==='ball'){
        const a=Math.max(1,(p.w+p.d)*.25),b=p.h/2;
        const g=ctx.createRadialGradient(x-a*.4,y-b*.55,0,x,y,Math.max(a,b));
        g.addColorStop(0,p.color);g.addColorStop(1,new T.Color(p.color).multiplyScalar(.62).getStyle());
        ctx.fillStyle=g;ctx.beginPath();ctx.ellipse(x,y,a,b,p.tilt,0,Math.PI*2);ctx.fill();
        continue;
      }
      const a=q*p.w/2,b=q*p.d/2,dy=c*p.h/2;
      const points=[[b-a,-s*(a+b)],[b+a,s*(a-b)],[a-b,s*(a+b)],[-a-b,s*(b-a)]];
      function face(pairs,brightness){
        ctx.beginPath();
        for(const [j,k] of pairs)ctx.lineTo(x+points[j][0],y+points[j][1]+k*dy);
        ctx.closePath();ctx.fillStyle=new T.Color(p.color).multiplyScalar(brightness).getStyle();ctx.fill();
      }
      face([[1,1],[2,1],[2,-1],[1,-1]],.63);
      face([[2,1],[3,1],[3,-1],[2,-1]],.83);
      face([[0,-1],[1,-1],[2,-1],[3,-1]],1.1);
    }
    ctx.restore();
  }
}

export function modelSheet(){
  const pieces=makeKit(),sheet=document.createElement('canvas');
  let x=0,y=0,line=0;
  for(const p of pieces){
    if(x+p.w>1470){x=0;y+=line+6;line=0}
    p.left=x;p.top=y;x+=p.w+6;line=Math.max(line,p.h);
  }
  sheet.width=Math.ceil(1470*scale);sheet.height=Math.ceil((y+line+2)*scale);
  const src=document.createElement('canvas');
  let gpu=false;
  try{
    const gl=src.getContext('webgl2',{alpha:true,antialias:true,preserveDrawingBuffer:true});
    if(gl)gpu=bake(sheet,pieces,gl);
  }catch{ /* Canvas keeps the shop usable after unsupported or lost contexts. */ }
  if(!gpu)software(sheet,pieces);
  const rects=new Map(pieces.map(({id,left,top,w,h,base})=>[id,{left,top,w,h,base}]));
  function paint(ctx,id,x,y,k=1,flip=false){
    const {left,top,w,h,base}=rects.get(id);
    if(flip){ctx.save();ctx.translate(x,0);ctx.scale(-1,1);x=0}
    ctx.drawImage(sheet,left*scale,top*scale,w*scale,h*scale,x-k*w*.5,y-k*base,k*w,k*h);
    if(flip)ctx.restore();
  }
  return {paint,gpu,dispose(){sheet.width=sheet.height=0}};
}
