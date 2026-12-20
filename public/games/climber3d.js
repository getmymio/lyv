import {climbCast,climbView,frostLabels} from './arcade.js';
import * as T from '../vendor/three/three.module.min.js';

// A world unit matches one unit of the server's ballistic model. +Y points up.
// Combine painted pieces into a single coloured mesh and a back-face ink pass.
function model(parts,material,ink){
  const points=[],normals=[],colors=[];
  for(const [shape,paint,x,y,z,w,h,d,rx=0,ry=0,rz=0] of parts){
    const geo=shape.index?shape.toNonIndexed():shape.clone();
    geo.scale(w,h,d).rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    points.push(...geo.attributes.position.array);
    normals.push(...geo.attributes.normal.array);
    const colour=new T.Color(paint);
    for(let i=0;i<geo.attributes.position.count;i++) colors.push(colour.r,colour.g,colour.b);
    geo.dispose();
  }
  const geo=new T.BufferGeometry();
  for(const [key,array] of [['position',points],['normal',normals],['color',colors]])
    geo.setAttribute(key,new T.Float32BufferAttribute(array,3));
  const result=new T.Group();
  const surface=new T.Mesh(geo,material);
  surface.castShadow=true;
  surface.receiveShadow=true;
  result.add(surface);
  if(ink)result.add(new T.Mesh(geo,ink));
  return result;
}

const paintVertex=`
varying vec3 N, pigment, pos;
void main(){
  pigment=color;
  N=normalize(normalMatrix*normal);
  pos=position;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`;
const paintFragment=`
varying vec3 N, pigment, pos;
float hash(vec2 p) { return fract(sin(dot(p,vec2(41.68,108.13)))*43758.545); }
void main(){
  vec3 n=normalize(N);
  float bristle=hash(floor(vec2(pos.x+pos.y*.4,pos.y)*vec2(.17,1.4)));
  float grain=hash(floor(pos.xy*1.8));
  float light=dot(n,normalize(vec3(-.52,.81,.42)))+(bristle-.5)*.052;
  vec3 tone=mix(vec3(.32,.34,.56),vec3(.76,.77,.87),smoothstep(.04,.075,light));
  tone=mix(tone,vec3(1.21,1.1,1.02),smoothstep(.59,.63,light));
  float edge=pow(1.-clamp(n.z,0.,1.),3.);
  vec3 rgb=pigment*tone*(.94+grain*.068+bristle*.045);
  rgb+=vec3(.6,.83,1.)*smoothstep(.35,.68,edge)*(.08+.7*max(0.,n.y));
  gl_FragColor=vec4(rgb,1.);
  #include <colorspace_fragment>
}`;
const outline=`
void main(){
  vec4 v=modelViewMatrix*vec4(position,1.);
  v.xy+=normalize(normalMatrix*normal).xy*1.65;
  v.z-=1.4;
  gl_Position=projectionMatrix*v;
}`;

function hiker(coat,toon,ink,kit){
  const ball=new T.SphereGeometry(1,18,12),bar=new T.CylinderGeometry(1,1,1,12);
  const navy='#183157',red='#f03252',white='#ffefc9';
  const loop=new T.TorusGeometry(1,.16,5,22),tip=new T.ConeGeometry(1,1,6);
  const gear=[];
  if(kit===1){
    for(let i=0;i<3;i++)gear.push([loop,i===2?'#ffd96b':'#dd7831',-19,23,13+2*i,10-i*2,12-i*2,9]);
    gear.push([bar,navy,-18,34,17,3,9,3,0,0,Math.PI/2]);
  }else if(kit===2){
    for(const x of [-8,10]){
      gear.push([bar,'#7af8ef',x,4,1,10,3,9]);
      for(const dx of [-5,0,5])gear.push([tip,'#edffff',x+dx,1,7,2.8,8,3,0,0,Math.PI]);
    }
    gear.push([bar,'#86e8fa',18,23,10,2,30,2,0,0,-.3],
      [bar,white,22,37,10,3,16,3,0,0,1.2]);
  }
  const hero=model([
    [ball,navy,-8,5,0,8,5,8],[ball,navy,9,5,1,8,5,8],
    [ball,'#a85b42',-16,26,-7,10,16,9,0,0,.26],
    [bar,'#ffcc5b',-20,35,-4,6,14,6,Math.PI/2],
    [ball,coat,0,22,0,16,18,14],[bar,navy,0,16,0,15,4,13],
    [ball,coat,-13,25,7,8,11,9,0,0,-.42],[ball,navy,-17,18,11,7,6,6],
    [ball,coat,14,25,1,8,11,9,0,0,.57],[ball,navy,20,21,3,6,6,7],
    [ball,red,0,36,0,22,8,19],[ball,coat,0,54,0,24,22,23],
    [ball,white,7,53,16,21,15,11,0,.38],
    [ball,'#123460',8,53,19,19,12.5,10,0,.38],
    [ball,'#57cced',6,59,26,11,2,2,0,.3,.05],
    [ball,white,4,52,29,1.9,3.8,1.3],[ball,white,17,52,26,1.9,3.7,1.2],
    [ball,navy,-17,51,12,6,10,8],[ball,white,-18,52,17,5,6,4],
    [ball,white,-4,76,0,7,7,7],
    [bar,'#ffce5b',0,42,0,22,4,19],
    [ball,white,22,58,23,3,1,1,0,.22,.18],
    [ball,'#f3aa3c',-16,55,20,4,4,3],
    ...gear
  ],toon,ink);
  const tail=model([[ball,red,-9,1,0,16,4.8,3,0,0,-.19],[ball,red,-30,0,0,12,4,3,0,0,.33]],toon,ink);
  tail.position.set(-11,35,0);
  hero.add(tail);
  hero.userData.scarf=tail;
  ball.dispose();bar.dispose();loop.dispose();tip.dispose();
  hero.userData.kit=kit;
  return hero;
}

function crag(w,n,toon,ink){
  const stone=new T.CylinderGeometry(1,.83,1,7,1,false).toNonIndexed();
  stone.computeVertexNormals();
  const cap=new T.CylinderGeometry(1,.94,1,20);
  const icicle=new T.ConeGeometry(1,1,6);
  const parts=[
    [stone,n%3?'#32486b':'#394969',0,-27,0,w*.455,45,w*.32,0,n*.64],
    [stone,'#315175',-w*.19,-31,1,w*.17,41,w*.21,0,.52,-.19],
    [stone,'#658cb2',w*.208,-31,2,w*.21,42,w*.23,0,1,.22],
    [icicle,'#385478',0,-51,0,w*.36,47,w*.25,0,0,Math.PI],
    [cap,n%3?'#375b87':'#ffd375',0,-40,0,w*.438,7,w*.316,.12],
    [cap,'#76c9ec',0,-11,0,w*.492,16,w*.35,.18],
    [cap,'#fffbeb',0,-3,0,w*.5,8,w*.37,.18],
  ];
  for(let i=0;i<7;i++) {
    const l=13+(i*23+11*n)%26;
    const x=(i-3)*w*.119;
    parts.push([icicle,i%2?'#68c3ed':'#a8e6fb',x,-10-l/2,w*.3*(1-.04*(i-3)**2),5,l,5,0,0,Math.PI]);
  }
  const snow=new T.SphereGeometry(1,11,6),boulder=new T.DodecahedronGeometry(1);
  for(let i=0;i<16;i++){
    const a=i*Math.PI/8,c=Math.cos(a),s=Math.sin(a),t=(n+i*17)%7;
    parts.push([snow,i%2?'#e6f7ff':'#fff9ee',c*w*.445,-5-t*.38,s*w*.334,w*(.065+t*.002),3+t*.65,w*.054],
      [boulder,['#567899','#294667','#8dbbd1','#314563'][i%4],c*w*.38,-29-t*2,s*w*.27,w*.081,9+t,w*.06,.27,a,t]);
  }
  if(n%3===0){
    for(const dir of [-1,1]){
      parts.push([cap,'#be7633',dir*w*.36,-21,16,4,31,4],
        [cap,'#ffe594',dir*w*.36,-5,16,7,3,7],
        [snow,'#ffb93b',dir*w*.36,-16,24,4,7,4]);
    }
  }
  const rock=model(parts,toon,ink);
  snow.dispose();boulder.dispose();
  stone.dispose();cap.dispose();icicle.dispose();
  return rock;
}

// Masonry is built in staggered courses around the drum, then batched. Even
// the window tracery casts a shadow, without hundreds of per-block draws.
function spire(flip,masonry){
  const box=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,14);
  const cap=new T.ConeGeometry(1,1,12),orb=new T.SphereGeometry(1,10,7);
  const band=new T.TorusGeometry(1,.082,5,18);
  const stone=['#4a6179','#456481','#4a5d78','#516883','#72829a','#465e7b'];
  const snow='#dfedff',brass='#cd914b',wood='#573139',tile='#204258';
  const parts=[],lights=[];
  const add=(...row)=>parts.push(row);
  for(let i=0;i<7;i++){
    const y=i*223-73;
    add(round,'#1f2b40',0,y,0,57,224,57);
    for(let j=0;j<11;j++)for(let b=0;b<9;b++){
      const a=(b-4+(j%2)*.5)*Math.PI/8;
      const radius=55+Math.sin(b*1.73+i*2+j);
      add(box,stone[(b*7+i+j*5)%6],radius*Math.sin(a),y-96+j*19,radius*Math.cos(a),21.1,18,8,0,a);
    }
    // Splayed buttresses, inner bronze rings and a snow-covered cornice.
    for(const side of [-1,1]){
      add(box,'#334665',side*52,y,24,13,209,20);
      add(box,'#7494ae',side*54,y+67,25,21,13,27);
      add(box,'#536c8b',side*57,y+80,25,17,37,17,0,0,-.32*side);
      add(box,brass,side*54,y-77,25,17,5,26);
      for(let j=0;j<4;j++)add(box,'#7790a5',side*52,y-48+j*32,35,9,29,4);
    }
    for(const [dy,radius,depth,c] of [[-103,66,16,tile],[73,61,6,brass],[86,67,14,'#304158'],[99,73,16,'#6b859e'],[108,74,6,snow]]){
      add(round,c,0,y+dy,0,radius,depth,radius);
    }
    for(const dx of [-23,0,23]){
      const yy=y+15-(dx?13:0),z=dx?58:64;
      add(box,'#14283f',dx,yy,z,19,60,7);
      add(orb,'#19293c',dx,yy+27,z,10,17,5);
      add(box,'#ffb253',dx,yy,z+5,11,46,2);
      add(orb,'#ffdb80',dx,yy+24,z+5,5,10,1);
      add(box,wood,dx,yy+1,z+7,2,54,2);
      add(box,wood,dx,yy+3,z+7,15,3,2);
      add(box,wood,dx,yy-12,z+7,15,2,2);
      add(box,'#a4bbd2',dx,yy-27,z+4,24,4,9);
      lights.push(dx,yy,z+14);
    }
    add(band,brass,0,y-52,65,18,18,18);
    add(orb,'#1f2a45',0,y-52,62,17,17,4);
    for(let j=0;j<8;j++)add(box,brass,0,y-52,67,1.4,31,2,0,0,j*Math.PI/4);
    add(orb,'#ffba56',0,y-52,69,6,6,3);
    add(box,wood,-156,y+80,-5,214,38,33);
    add(box,'#8198b7',-156,y+90,-5,214,22,48);
    add(box,snow,-156,y+107,-5,214,10,52);
    add(box,'#334457',-114,y+27,0,156,14,27,0,0,.56);
    add(box,'#ac7745',-141,y+139,3,173,7,7);
    for(let j=0;j<6;j++){
      add(box,'#292b40',-75-j*30,y+124,3,5,37,6);
      add(cap,'#89c2db',-71-j*28,y+57,18,5,26+(i*9+j*7)%34,6,0,0,Math.PI);
    }
    add(box,i%2?'#155674':'#a52a45',-105,y+20,28,52,108,5);
    add(box,brass,-105,y-23,32,51,7,4);
    add(band,'#ffcc6c',-105,y+28,33,16,24,19);
    add(box,'#ffcf66',-105,y+27,34,9,9,3,0,0,.785);
    for(let j=0;j<9;j++){
      const a=(j-4)*.38;
      add(cap,'#94d4ec',69*Math.sin(a),y+84,69*Math.cos(a),4,21+(i+j*13)%25,4,0,0,Math.PI);
    }
  }
  const top=7*223-184;
  for(let n=0;n<4;n++){
    const r=98-n*19;
    add(cap,n%2?'#275575':'#305f75',0,top+87+41*n,0,r,158,r);
    add(round,snow,0,top+14+41*n,0,r,9,r);
    add(round,brass,0,top+7+41*n,0,r*.97,6,r*.97);
  }
  add(round,brass,0,top+307,0,3,111,3);
  add(orb,'#ffdf99',0,top+360,0,11,11,11);
  const tower=model(parts,masonry);
  const points=new T.BufferGeometry();
  points.setAttribute('position',new T.Float32BufferAttribute(lights,3));
  const radiance=new T.ShaderMaterial({
    vertexShader:'void main(){gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_PointSize=95.;}',
    fragmentShader:'void main(){float r=length(gl_PointCoord-.5)*2.;gl_FragColor=vec4(1.,.45,.17,.44*pow(max(0.,1.-r),2.));}',
    transparent:true,blending:T.AdditiveBlending,depthWrite:false
  });
  tower.add(new T.Points(points,radiance));
  tower.userData.light=radiance;
  tower.scale.x=flip;
  for(const geo of [round,box,cap,orb,band])geo.dispose();
  return tower;
}

// Derive albedo variation from local coordinates. It stays fixed to the
// faces through the camera pan, including when the frame rate drops.
function surfaceMaterial(){
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.78,metalness:.1});
  material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec3 rockCoord;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n rockCoord=position;');
    shader.fragmentShader='varying vec3 rockCoord;\n'+shader.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 st=rockCoord.xy+rockCoord.z*vec2(.48,.35);
      float grain=fract(52.982*fract(dot(floor(st*1.2),vec2(.064788,.005837))));
      float bands=.5+.5*sin(st.y*1.4+sin(st.x*.12+st.y*.16)*3.);
      float moss=sin(st.x*.123+cos(st.y*.32))*cos(st.y*.15+sin(st.x*.23));
      diffuseColor.rgb*=.83+grain*.18+bands*.09+moss*.06;
    `).replace('#include <emissivemap_fragment>',`
      #include <emissivemap_fragment>
      float lit=smoothstep(.75,1.,vColor.r)*smoothstep(.22,.35,vColor.g)*(1.-smoothstep(.12,.38,vColor.b));
      totalEmissiveRadiance+=vec3(1.7,.49,.09)*lit;
      totalEmissiveRadiance+=vec3(.2,.45,.68)*smoothstep(.57,.93,vColor.b)*.33;
    `);
  };
  return material;
}

// A corrugated, glaciated ridge seen across the ravine. Sun-facing snow
// and shadowed granite use the actual slope, elevation and valley haze.
function ridge(seed){
  const nx=210,nz=64,points=[],indices=[],hues=[];
  const geometry=new T.BufferGeometry();
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=i*1450/nx-125,t=j/nz,dx=x+seed*350;
    const envelope=Math.pow(Math.max(0,Math.cos((x-600)/171)),2);
    const u=dx*.0087+t*.79+Math.sin(dx*.046)*.072;
    const high=286+seed*120+64*Math.cos(u)+56*Math.sin(u*1.41)+23*Math.sin(u*3.51+2*t);
    const pass=high-166*envelope;
    const folds=Math.abs(Math.sin(dx*.021+Math.cos(t*5+.2)*.8+Math.sin(dx*.041)*.3));
    const face=pass-56*folds-21*Math.abs(Math.sin(dx*.097+t*10))+9*Math.sin(dx*.41+j*.81);
    const alt=face*(1-Math.pow(t,1.16))-135*t;
    points.push(x,alt,-539+seed*-5+t*181);
    if(i&&j){
      const n=j*(nx+1)+i;
      indices.push(n-nx-2,n,n-nx-1,n-nx-2,n-1,n);
    }
  }
  geometry.setAttribute('position',new T.Float32BufferAttribute(points,3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const normals=geometry.attributes.normal,light=new T.Vector3(-.62,.49,.3).normalize();
  const n=new T.Vector3(),color=new T.Color(),sun=new T.Color('#ffbf90'),fog=new T.Color(seed?'#cd97a3':'#748cba');
  for(let i=0;i<=nx;i++)for(let j=0;j<=nz;j++){
    const a=j*(nx+1)+i,h=points[3*a+1],t=j/nz;
    n.fromBufferAttribute(normals,a);
    const steep=Math.abs(n.y),warm=n.dot(light);
    const snow=steep>.12+.07*Math.sin(i*.18)&&h>107+seed*124+19*Math.sin(i*.36);
    color.set(snow?'#f8e6df':'#455375');
    color.multiplyScalar(.63+warm*.44);
    if(warm>.12)color.lerp(sun,Math.min(.8,warm));
    if(snow&&warm<.1)color.multiply(new T.Color('#a4bce6'));
    color.lerp(fog,Math.min(.9,.07+seed*.13+t*.42));
    hues[3*a]=color.r;
    hues[3*a+1]=color.g;
    hues[3*a+2]=color.b;
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(hues,3));
  const rock=new T.Mesh(geometry,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,toneMapped:false}));
  rock.position.z=seed?-4:40;
  return rock;
}
// Silhouettes in the closer pass recede more slowly than the playable
// platforms. The supply cable and its cars sit behind every landing.
function valley(){
  const cone=new T.ConeGeometry(1,1,7),box=new T.BoxGeometry();
  const parts=[];
  for(let i=0;i<129;i++){
    const x=i*10-30,y=10+68*Math.cos(x*.008)+55*Math.cos(x*.0033)+19*Math.sin(i*2.4);
    const h=49+(i*79)%62;
    const dark=['#142541','#172d48','#182f52'][i%3];
    parts.push([box,dark,x,y-132,1,12,240,7]);
    for(let j=0;j<4;j++){
      const width=(h*.22)*(1-j*.133),top=y+j*h*.18;
      parts.push([cone,dark,x,top,21+i%5,width,h*.49,width]);
      parts.push([cone,'#49617e',x,top+h*.072,24+i%5,width*.73,h*.42,width*.74]);
    }
  }
  const height=x=>806+Math.pow((x-575)/33,2)+x*.045;
  for(let i=0;i<40;i++){
    const x=i*27+60,y=height(x);
    for(const dy of [0,6])parts.push([box,'#473459',x,y+dy,-10,34,1.4,1,0,0,Math.atan(2*(x-575)/1089+.045)]);
  }
  for(const x of [349,742,983]){
    const y=height(x);
    parts.push([box,'#513247',x,y-10,-7,4,24,3],
      [box,'#7f2c40',x,y-34,-7,48,35,15],
      [box,'#fff1d5',x,y-16,-7,49,5,16],
      [box,'#e39962',x,y-29,3,38,13,3],
      [box,'#502337',x,y-29,5,3,15,2],
      [box,'#4a2645',x,y-50,-7,42,8,13]);
  }
  const group=model(parts,new T.MeshBasicMaterial({vertexColors:true,toneMapped:false}));
  group.children[0].castShadow=false;
  cone.dispose();box.dispose();
  return group;
}

const at=(a,b,c,t)=>(1-t)**2*a+2*t*(1-t)*b+t*t*c;
const travel=(arc,t)=>[at(arc.x,arc.controlX,arc.endX,t),440-at(arc.y,arc.controlY,arc.endY,t)];
const removeModels=group=>{
  const meshes=new Set();
  group.traverse(child=>{if(child.geometry) meshes.add(child.geometry);});
  for(const mesh of meshes) mesh.dispose();
  group.clear();
};

export function createClimb(canvas) {
  const renderer=new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=T.PCFShadowMap;
  renderer.toneMapping=T.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.08;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(0,1200,440,0,1,1200);
  camera.position.z=650;
  const toon=new T.ShaderMaterial({vertexColors:true,vertexShader:paintVertex,fragmentShader:paintFragment});
  const ink=new T.ShaderMaterial({side:T.BackSide,vertexShader:outline,
    fragmentShader:'void main(){gl_FragColor=vec4(.067,.108,.2,1.);}'});
  const shadow=new T.ShaderMaterial({transparent:true,depthWrite:false,
    vertexShader:'varying vec2 pt;void main(){pt=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:'varying vec2 pt;void main(){gl_FragColor=vec4(.07,.14,.31,.48*(1.-smoothstep(.1,1.,length(pt))));}'});
  const blob=new T.Mesh(new T.PlaneGeometry(71,14),shadow);
  const terrain=new T.Group(),party=new T.Group();
  const material=surfaceMaterial();
  const west=spire(1,material),east=spire(-1,material);
  const distant=ridge(1),near=ridge(0),grove=valley();
  const mainSun=new T.DirectionalLight('#ffd1a3',3.25);
  mainSun.castShadow=true;
  mainSun.shadow.mapSize.set(1536,1536);
  mainSun.shadow.normalBias=.94;
  mainSun.shadow.bias=-.00009;
  Object.assign(mainSun.shadow.camera,{left:-864,right:864,top:925,bottom:-925,near:10,far:2900});
  mainSun.shadow.camera.updateProjectionMatrix();
  mainSun.target.position.set(600,520,0);
  mainSun.position.set(10,1470,484);
  const bounce=new T.HemisphereLight('#bbdcff','#655695',1.57);
  const edge=new T.DirectionalLight('#9cbeff',2.53);
  edge.position.set(2,1,-2);
  scene.add(mainSun,mainSun.target,bounce,edge,distant,near,grove,west,east,terrain,party);
  const ropeMat=new T.LineBasicMaterial({color:'#ffb447',toneMapped:false});
  const ropeGeo=new T.BufferGeometry();
  ropeGeo.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(3*17),3));
  const rope=new T.Line(ropeGeo,ropeMat);
  rope.frustumCulled=false;
  party.add(rope);
  const tail=new T.Group();
  const flare=new T.MeshBasicMaterial({color:0xffb454,transparent:true,opacity:.8,blending:T.AdditiveBlending,depthWrite:false});
  const spark=new T.SphereGeometry(1,7,6);
  for(let n=0;n<27;n++) tail.add(new T.Mesh(spark,flare));
  scene.add(tail);
  let data,main,layout,signature,elapsed=0,frame=0,previous=0,still=true,reduced=false;
  const models=new Map();
  function render(){
    if(!data||!main) return;
    const a=data.attempt?.arc;
    const lead=main.userData.person;
    const moving=a&&data.animating&&!reduced&&elapsed<(a.turn?420:1190);
    const airborne=moving&&!a.turn;
    const progress=airborne?Math.min(1,Math.max(0,(elapsed/1190-.18)/.73)):1;
    const scroll=data.previousScroll+(data.scroll-data.previousScroll)*progress;
    terrain.position.y=party.position.y=-scroll;
    for(const model of models.values()) {
      const person=model.userData.person;
      if(!person.main&&person.eliminated)model.visible=person.y+scroll<440;
    }
    tail.position.y=-scroll;
    const tall=data.viewport?.portrait;
    west.position.set(tall?245:155,-scroll*.68,-211);
    east.position.set(tall?955:1045,-70-scroll*.68,-211);
    near.position.y=-scroll*.19;
    distant.position.y=-scroll*.085;
    grove.position.set(0,-scroll*.37,-280);
    let x=lead.x,y=440-lead.y,tilt=0,squash=0;
    tail.visible=!!airborne;
    blob.visible=true;
    const direction=lead.facing==='left'?-1:1;
    let facing=direction;
    if(moving&&a.before!==lead.facing){
      const t=Math.min(1,elapsed/(a.turn?420:170));
      facing=direction*(t>.5?1:-1);
      main.rotation.y=Math.sin(Math.PI*t)*.85;
      if(a.turn) y+=Math.sin(Math.PI*t)*12;
    } else main.rotation.y=0;
    if(airborne){
      const u=Math.min(1,Math.max(0,(elapsed-90)/865));
      [x,y]=travel(a,u);
      if(elapsed<90) squash=-.17*Math.sin(elapsed/90*Math.PI);
      else if(u<1) {
        tilt=direction*Math.sin(Math.PI*u)*(a.move==='dash'?-.47:-.2);
        if(a.move==='vault') tilt+=direction*2*Math.PI*u;
      } else {
        const settle=Math.min(1,(elapsed-955)/235);
        if(a.miss) {
          x+=(lead.x-x)*settle;
          y+=(440-lead.y-y)*settle-234*Math.sin(Math.PI*settle);
          tilt=-settle*6.283;
        } else {
          x+=(lead.x-x)*settle;
          squash=-.17*Math.sin(settle*2*Math.PI)*(1-settle);
        }
      }
      tail.children.forEach((p,i)=>{
        const t=u-i*.006;
        p.visible=t>0&&elapsed<965+i*3;
        if(!p.visible)return;
        const [tx,ty]=travel(a,t);
        p.position.set(tx,ty+27+Math.sin(i*7)*i*.42,96);
        const size=3.4-i*.11;
        p.scale.set(size*(i%4?1:3.2),size,size);
      });
      blob.visible=u===0||(u===1&&!a.miss);
    }
    main.visible=!lead.eliminated||(airborne&&y-scroll>0);
    if(!main.visible) blob.visible=false;
    main.position.set(x,y,78);
    main.scale.set(facing*(1-squash*.65),1+squash,1).multiplyScalar(.76);
    main.rotation.z=tilt;
    main.userData.scarf.rotation.z=airborne?-.25+.2*Math.sin(elapsed*.018):0;
    blob.position.set(x,y,103);
    rope.visible=!!airborne&&main.userData.kit===1;
    if(rope.visible){
      const start=data.pads[a.from];
      const coords=ropeGeo.attributes.position;
      for(let i=0;i<=16;i++){
        const t=i/16;
        coords.setXYZ(i,start.x+(x-start.x)*t,440-start.y+12+(y+11+start.y-440)*t-71*t*(1-t),81);
      }
      coords.needsUpdate=true;
    }
    renderer.render(scene,camera);
  }
  function schedule() {
    if(!frame&&!still&&!reduced&&data?.animating&&elapsed<1190){
      if(!previous) previous=performance.now();
      frame=requestAnimationFrame(draw);
    }
  }
  function draw(now){
    frame=0; elapsed+=Math.max(0,now-previous);previous=now;render();schedule();
  }
  party.add(blob);
  return {
    update(s) {
      if(s.viewport) {
        const {x,scale,cut}=climbView(s);
        camera.left=-x/scale;
        camera.right=(s.viewport.w-x)/scale;
        camera.top=cut/scale;
        camera.bottom=(cut-s.viewport.h)/scale;
        camera.updateProjectionMatrix();
      }
      const newLayout=JSON.stringify(s.pads);
      if(newLayout!==layout) {
        layout=newLayout;
        removeModels(terrain);
        s.pads.forEach(({x,y,width},i)=>{
          const rock=crag(width,i,material);
          rock.position.set(x,440-y,0); terrain.add(rock);
        });
      }
      const cast=climbCast(s).filter(p=>p.main);
      const active=cast.find(p=>p.main);
      const id=[active.number,active.tries,active.turns,s.animating].join('/');
      if(signature!==id){signature=id;elapsed=0;previous=performance.now();}
      data=s;
      for(const [number,model] of models) {
        if(!cast.some(p=>p.number===number)){
          party.remove(model);removeModels(model);models.delete(number);
        }
      }
      for(const p of cast) {
        let person=models.get(p.number);
        const kit=s.kits?.[p.seat||p.number+1]||0;
        if(!person||person.userData.kit!==kit){
          if(person){party.remove(person);removeModels(person);}
          person=hiker(p.coat,toon,ink,kit);models.set(p.number,person);party.add(person);
        }
        person.userData.person=p;
        person.visible=p.visible;
        person.position.set(p.x,440-p.y,52);
        person.rotation.set(0,0,0);
        person.scale.set(p.facing==='left'?-.63:.63,.63,.63);
        person.userData.scarf.rotation.z=0;
        if(p.main) main=person;
      }
      render();schedule();
    },
    resize(w,h){renderer.setSize(w||1200,h||440,false);render();},
    motion(frozen,reduce){
      if(still===frozen&&reduced===reduce)return;
      still=frozen;reduced=reduce;
      if(still||reduced){cancelAnimationFrame(frame);frame=0;previous=0;}
      render();schedule();
    },
    destroy(){
      cancelAnimationFrame(frame);
      removeModels(scene);
      mainSun.shadow.dispose();
      [ink,toon,shadow,flare,material,west.userData.light,east.userData.light,
        near.material,distant.material,grove.children[0]?.material,ropeMat].forEach(m=>m?.dispose());
      models.clear();
      renderer.dispose();
      renderer.forceContextLoss();
    }
  };
}

export const climbLabels=frostLabels;
