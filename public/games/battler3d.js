// Nightwatch Causeway. Orthographic camera and SVG counters share a 50 px world scale.
import * as THREE from '../vendor/three/three.module.min.js';

const TAU=Math.PI*2, pitch=52*Math.PI/180, scale=50;
import {chessBoard, chessLabels} from './arcade.js';
import {atmosphere,lanternMaterial,surfaceMaterials} from './fieldlight.js';
export const battleLabels=chessLabels;
const vector=(x,y,z)=>new THREE.Vector3(x,y,z);
const allies=['#5feded','#ffba4b','#dd9aff'];
const enemy='#ff6086';
const volley=.68;

// Hand-drawn flagstone diffuse, with broad brush strokes, a chipped edge and mineral veins.
function flagstone() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=256;
  const ctx=canvas.getContext('2d');
  const wash=ctx.createLinearGradient(80,0,170,256);
  wash.addColorStop(0,'#e5e8ee'); wash.addColorStop(.42,'#c2d1e3'); wash.addColorStop(1,'#a4aac5');
  ctx.fillStyle=wash; ctx.fillRect(0,0,256,256);
  const stroke=(color,path)=>{ctx.fillStyle=color;ctx.fill(new Path2D(path));};
  stroke('#8b96ba54','M0 186L57 137 37 172 93 121 79 148 212 100 176 138 256 116V256H0Z');
  stroke('#eeeafc55','M0 0H244L104 19 72 33 64 19 0 47ZM38 86L184 55 166 68 221 59 120 82Z');
  stroke('#45557194','M256 28L222 61 230 73 190 98 236 73 230 64 256 43ZM0 184L47 164 40 169 87 174 42 172 0 194Z');
  stroke('#fff3d98a','M0 0H254L230 7H27L8 21 6 243 0 256Z');
  stroke('#39456989','M256 0V256H0L18 240 185 243 198 238 224 243 247 222Z');
  // Fine chisel marks and a recessed compass carved into each slab.
  for(let i=0;i<180;i++){
    ctx.fillStyle=i%3?'#231e4325':'#ffffee3a';
    ctx.beginPath();
    ctx.ellipse(i*197%256,i*i*115%257,1+i%11,.42+i%2*.17,-.56,0,TAU);ctx.fill();
  }
  for(const [tint,y] of [['#39325a45',1.4],['#fff3da70',-1]]){
    ctx.save();ctx.translate(128,128+y);ctx.strokeStyle=tint;ctx.lineWidth=2.8;
    ctx.strokeRect(-104,-104,208,208);
    ctx.strokeRect(-109,-109,218,218);
    for(let j=0;j<4;j++){
      ctx.rotate(Math.PI*.5);
      ctx.stroke(new Path2D('M0-62L-13-16 -62 0 -18-19Z M-101-63H-79V-83H-62V-101'));
    }
    ctx.beginPath();ctx.arc(0,0,42,0,TAU);ctx.stroke();
    ctx.restore();
  }
  const texture=new THREE.CanvasTexture(canvas);
  texture.colorSpace=THREE.SRGBColorSpace; texture.anisotropy=4;
  return texture;
}

// Combine faceted parts into one vertex-coloured mesh per model. One draw call per hero.
function sculpt(material) {
  let tilt=null;
  const xyz=[],rgb=[],matrix=new THREE.Matrix4(),v=vector(0,0,0),color=new THREE.Color();
  function piece(shape,x,y,z,w,h,d,tint,rx=0,ry=0,rz=0) {
    matrix.compose(vector(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),vector(w,h,d));
    if (tilt) matrix.premultiply(tilt);
    const pos=shape.attributes.position,index=shape.index;
    color.set(tint);
    for (let i=0;i<(index?.count??pos.count);i++) {
      v.fromBufferAttribute(pos,index?index.getX(i):i).applyMatrix4(matrix);
      xyz.push(v.x,v.y,v.z); rgb.push(color.r,color.g,color.b);
    }
    shape.dispose();
  }
  return {
    pivot:(y=0,z=0,angle=0)=>{
      tilt=angle?new THREE.Matrix4().makeTranslation(0,y,z)
        .multiply(new THREE.Matrix4().makeRotationX(-angle))
        .multiply(new THREE.Matrix4().makeTranslation(0,-y,-z)):null;
    },
    ball:(...args)=>piece(new THREE.SphereGeometry(1,12,8),...args),
    cube:(...args)=>piece(new THREE.BoxGeometry(),...args),
    cone:(...args)=>piece(new THREE.ConeGeometry(1,1,8),...args),
    drum:(...args)=>piece(new THREE.CylinderGeometry(.76,1,1,10),...args),
    gem:(...args)=>piece(new THREE.OctahedronGeometry(),...args),
    curve:(points,radius,tint)=>piece(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(a=>vector(...a))),10,radius,6,false),0,0,0,1,1,1,tint),
    finish() {
      const geo=new THREE.BufferGeometry();
      geo.setAttribute('position',new THREE.Float32BufferAttribute(xyz,3));
      geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
      geo.computeVertexNormals();
      const mesh=new THREE.Mesh(geo,material);
      mesh.castShadow=mesh.receiveShadow=true;
      return mesh;
    }
  };
}
const gold='#ffbf58',cream='#ffebac',navy='#162037';
function hero(unit,material) {
  const m=sculpt(material), type=unit.type,coat=allies[type];
  const trim=unit.elite?gold:cream;
  for (const side of [-1,1]) {
    m.ball(side*.245,.2,.075,.209,.19,.31,navy);
    m.drum(side*.235,.36,.03,.164,.22,.16,'#754057');
    m.ball(side*.411,.926,0,.246,.244,.272,coat);
    m.drum(side*.393,.854,.08,.21,.107,.22,trim);
    m.ball(side*.41,.71,.267,.145,.17,.17,'#753a38');
  }
  m.drum(0,.727,0,.436,.75,.31,coat);
  m.drum(0,.63,0,.45,.15,.345,navy);
  m.gem(0,.64,.32,.11,.11,.05,gold);
  m.drum(0,.77,-.29,.55,.85,.19,type===0?'#dd455b':coat,-.4);
  m.pivot(1.4,0,.664);
  m.ball(0,1.4,0,.49,.49,.44,navy);
  m.drum(0,1.14,0,.43,.13,.43,trim);
  for (const sign of [-1,1]) m.ball(sign*.163,1.43,.411,.048,.093,.042,'#ffffd4');
  if (type===0) {
    m.ball(0,1.65,-.04,.53,.35,.52,coat);
    m.drum(0,1.617,0,.58,.09,.54,trim);
    m.cube(0,1.54,.503,.09,.36,.09,gold);
    m.curve([[0,1.9,.05],[0,2.25,-.2],[0,2.21,-.65],[0,1.94,-.94]],.122,'#ff4552');
    m.pivot();
    m.gem(.5,.98,.427,.48,.653,.16,trim);
    m.gem(.5,.98,.484,.41,.55,.16,'#167093');
    m.gem(.5,1,.64,.124,.234,.06,gold);
    m.cube(-.45,.9,.45,.11,.71,.111,'#703841',.6);
    m.gem(-.452,1.57,.874,.105,.723,.121,'#bdfaff',.6);
    m.cube(-.45,1.069,.521,.411,.084,.108,gold);
  } else if (type===1) {
    m.ball(0,1.64,-.13,.57,.47,.534,'#f08a39');
    m.cone(0,1.87,-.31,.38,.94,.449,coat,-1.22);
    m.drum(0,1.632,0,.613,.114,.522,coat);
    m.gem(.32,1.96,-.25,.085,.555,.161,'#db4e52',-.35,.2,-.45);
    m.pivot();
    m.curve([[.423,.24,.49],[.418,.62,.86],[.411,1.06,.99],[.421,1.46,.825],[.41,1.76,.53]],.053,gold);
    m.cube(.421,.997,.5,.023,1.54,.024,cream);
    m.cube(.421,1,.77,.034,.034,1.14,'#ffeabb');
    m.cone(.421,1,1.38,.088,.23,.093,cream,1.57);
  } else {
    m.drum(0,1.623,0,.776,.13,.716,'#a364ea');
    m.cone(0,2,0,.564,.976,.54,coat,-.18);
    m.drum(0,1.8,0,.472,.15,.464,'#6e3eaa');
    m.gem(.04,1.79,.43,.146,.149,.074,gold);
    m.pivot();
    m.cube(.51,1,.466,.084,1.86,.087,gold);
    m.gem(.502,1.986,.466,.208,.33,.208,'#58fdc2');
    m.gem(.502,2,.49,.131,.21,.131,cream);
  }
  if(unit.elite) {
    m.pivot(1.4,0,.664);
    m.drum(0,2.41,0,.33,.1,.33,gold);
    for(let i=0;i<5;i++) m.cone(.23*Math.cos(i*TAU/5),2.557,.23*Math.sin(i*TAU/5),.116,.31,.116,cream);
  }
  return m.finish();
}

function monster(foe,material) {
  const m=sculpt(material);
  const king=foe.name==='Thorn king',moss=foe.name==='Moss brute',owl=foe.name==='Dusk owl',wisp=foe.name==='Mist wisp';
  const fly=owl||wisp, hue=king?'#ed3667':moss?'#7eb955':owl?'#9654d7':wisp?'#7972ee':'#f84630';
  const hot=king?'#ff885c':moss?'#c0e965':fly?'#de9cff':'#ffac42';
  const body=king?'#692542':moss?'#784846':fly?'#463478':'#a63248';
  m.ball(0,1.54,0,1.01,1.14,.893,body);
  m.drum(0,1.3,.027,1.035,.158,.945,gold);
  m.gem(0,1.609,.96,.307,.453,.172,hot);
  if (wisp) {
    for (let i=0;i<7;i++) m.cone(.625*Math.cos(i),.794,.53*Math.sin(i),.339,.99,.274,hue,3.45,.3,i*.22);
  }
  for (const side of [-1,1]) {
    if (!fly) {
      m.ball(side*.627,.484,.088,.469,.514,.58,navy);
      m.drum(side*.657,.33,.122,.486,.18,.57,body);
      m.ball(side*1.18,1.612,0,.548,.721,.575,body);
      m.gem(side*1.28,2,.02,.716,.668,.799,hue);
      m.gem(side*1.41,2.19,.138,.382,.384,.538,hot);
      m.cone(side*1.59,2.457,-.13,.189,.684,.211,cream,0,0,-side*.61);
      m.ball(side*1.234,1.277,.762,.583,.536,.573,hue);
      for(let i=0;i<3;i++) m.cone(side*(.974+.238*i),1.052,1.202,.119,.447,.135,cream,2.347);
    } else {
      for(let i=0;i<5;i++) {
        m.ball(side*(1.26+i*.17),1.63+i*.197,-.27,.686+i*.08,.276,.257,i%2?hot:hue,.04,side*.24,side*(.1+i*.128));
        m.gem(side*(1.598+i*.167),1.63+i*.19,-.132,.458,.11,.152,cream,0,.1,side*.34);
      }
    }
    m.pivot(2.677,.241,.64);
    m.curve([[side*.67,2.77,0],[side*1.04,3.243,0],[side*1.228,3.491,-.29]],.19,moss?'#734430':hot);
    m.cone(side*1.245,3.754,-.407,.218,.691,.227,moss?'#734430':cream,-.447,0,-side*.11);
    if(moss) {
      for(let i=0;i<3;i++) m.gem(side*(1+i*.23),3.691,-.412,.282,.563,.334,i%2?hue:hot,.2,.16,-side*i*.54);
    }
    m.pivot();
  }
  m.pivot(2.677,.241,.64);
  m.ball(0,2.677,.241,1.121,1.043,1.036,hue);
  m.ball(0,2.667,.849,.937,.716,.66,navy);
  for(const side of [-1,1]) {
    m.ball(side*.42,2.766,1.451,.227,owl ? .301 : .16,.096,'#ffe56d',0,0,side*.34);
    m.cube(side*.48,3.006,1.384,.803,.167,.25,hot,0,side*.212,side*.33);
    if(!owl) m.cone(side*.39,2.216,1.412,.148,.461,.159,cream,3.146);
  }
  if (owl) m.gem(0,2.382,1.58,.31,.55,.39,gold);
  if (king) {
    m.drum(0,3.657,.24,.762,.408,.748,gold);
    for(let i=0;i<7;i++) m.cone(.538*Math.cos(i*TAU/7),4,.24+.587*Math.sin(i*TAU/7),.196,.834,.208,cream);
    m.gem(0,3.665,.898,.217,.342,.18,'#ab1447');
  }
  m.pivot();
  if(!king&&!moss&&!fly) {
    m.curve([[0,.72,-.7],[-.8,.614,-1.623],[-1.878,1.12,-1.6],[-2.148,1.418,-1.38]],.122,hue);
    m.gem(-2.149,1.511,-1.37,.292,.476,.277,hot);
  }
  return m.finish();
}

// Team rims are view dependent. Knockouts burn through the silhouette in object space.
function battlePaint(tint) {
  const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.73,metalness:.07,flatShading:true});
  const burn={value:0};
  material.userData.burn=burn;
  material.onBeforeCompile=shader=>{
    shader.uniforms.edgeColor={value:new THREE.Color(tint)};
    shader.uniforms.ash=burn;
    shader.vertexShader='varying vec3 localPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nlocalPoint=position;');
    shader.fragmentShader='uniform vec3 edgeColor; uniform float ash; varying vec3 localPoint;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      float fresnel=pow(1.-max(0.,dot(normal,normalize(vViewPosition))),2.8);
      outgoingLight+=edgeColor*(fresnel*1.1+.025);
      float field=fract(sin(dot(floor(localPoint*20.),vec3(21.37,87.8,67.21)))*4358.63);
      if(ash>0.){
        if(field<ash) discard;
        outgoingLight+=edgeColor*(1.-smoothstep(ash,ash+.15,field))*2.;
      }
      #include <opaque_fragment>
    `);
  };
  return material;
}
function shieldPaint() {
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    vertexShader:`varying float f;
      void main(){
        vec4 positionVS=modelViewMatrix*vec4(position,1.);
        f=pow(1.-max(0.,dot(normalize(normalMatrix*normal),normalize(-positionVS.xyz))),2.);
        gl_Position=projectionMatrix*positionVS;
      }`,
    fragmentShader:`varying float f;void main(){ gl_FragColor=vec4(.19,.91,1.,min(1.,f*1.7+.04)); }`
  });
}
function instanced(parent,geometry,material,list,shadows=false) {
  const mesh=new THREE.InstancedMesh(geometry,material,list.length);
  const dummy=new THREE.Object3D();
  list.forEach(([x,y,z,w,h,d,tint,rx=0,ry=0,rz=0],i)=>{
    dummy.position.set(x,y,z); dummy.rotation.set(rx,ry,rz); dummy.scale.set(w,h,d);
    dummy.updateMatrix(); mesh.setMatrixAt(i,dummy.matrix); mesh.setColorAt(i,new THREE.Color(tint));
  });
  mesh.receiveShadow=true; mesh.castShadow=shadows;
  parent.add(mesh); return mesh;
}
function add(parent,geo,material,x=0,y=0,z=0) {
  const mesh=new THREE.Mesh(geo,material);
  mesh.position.set(x,y,z); parent.add(mesh); return mesh;
}
function ring(parent,x,z,radius,width,tint,alpha=1,y=.039,arc=TAU) {
  const material=new THREE.MeshBasicMaterial({color:tint,transparent:true,opacity:alpha,depthWrite:false,side:THREE.DoubleSide});
  const disc=add(parent,new THREE.RingGeometry(radius-width,radius,80,1,0,arc),material,x,y,z);
  disc.rotation.x=-Math.PI/2;
  return disc;
}

function arena(world,s,clock,atlas) {
  const {w,h,cell,dy,at,bx,by,seats,portrait}=chessBoard(s);
  const X=x=>(x-w/2)/scale,Z=y=>(y-h/2)/(scale*Math.sin(pitch));
  const cx=cell/scale,cz=dy/(scale*Math.sin(pitch));
  // Mossy blue water between the terraces and arena catches the torch light.
  const water=document.createElement('canvas');
  water.width=water.height=256;
  const brush=water.getContext('2d');
  const tide=brush.createLinearGradient(0,0,256,256);
  tide.addColorStop(0,'#215476');tide.addColorStop(.48,'#227a8e');tide.addColorStop(1,'#215476');
  brush.fillStyle=tide;brush.fillRect(0,0,256,256);
  let noise=62;
  const wave=()=>((noise=noise*48271%2147483647)/2147483647);
  for(let i=0;i<128;i++){
    brush.fillStyle=i%11?'#8ceee932':'#bbfff79a';
    brush.beginPath();brush.ellipse(256*wave(),256*wave(),1+wave()*13,1+wave()*1.65,-.08,0,TAU);brush.fill();
  }
  const flow=atlas.layer(new THREE.CanvasTexture(water),'water',.79,'source-over');
  flow.colorSpace=THREE.SRGBColorSpace;
  flow.wrapS=flow.wrapT=THREE.MirroredRepeatWrapping;
  flow.repeat.set(w/165,h/137);
  const floor=add(world,new THREE.BoxGeometry(w/scale+4,.46,Z(h)*2+8),new THREE.MeshStandardMaterial({map:flow,roughness:.51}),0,-.66,0);
  floor.receiveShadow=true;
  const material=new THREE.MeshStandardMaterial({roughness:.97,flatShading:true});
  const stone=new THREE.MeshStandardMaterial({roughness:.88,map:atlas.layer(flagstone(),'violet',.64,'hard-light')});
  const wood=new THREE.MeshStandardMaterial({roughness:.87,map:atlas.layer(flagstone(),'oak',.64,'source-over')});
  const weathered=new THREE.MeshStandardMaterial({roughness:.91,flatShading:true,map:atlas.layer(flagstone(),'basalt',.48,'hard-light')});
  const slabs=[],benches=[],rocks=[],leaves=[],grass=[],glow=[],gems=[],foliage=[],trunks=[],lights=[];
  let seed=5;
  const rng=()=>((seed=seed*16807%2147483647)/2147483647);
  function brazier(x,z) {
    for(let i=0;i<4;i++) {
      const d=[.81,.54,.62,.77][i];
      slabs.push([x,.074+.233*i,z,d,.25,d,i%2?'#656688':'#ce9764',0,.785]);
    }
    lights.push([x,1.39,z+.2,3.2,3.2,1,'#ff902a']);
    glow.push([x,1.26,z,.23,.536,.21,'#ffc351'],[x,1.19,z,.19,.28,.24,'#fffbac',.13,0,.12]);
    for (let i=0;i<7;i++) glow.push([x+rng()*.34-.17,1.45+rng()*.84,z,.022,.051,.022,'#fece57']);
  }
  // Lift the playing field above its surroundings. Score each edge with gilt
  // corners, warm over the enemy ranks and cool behind the shield line.
  slabs.push([0,-.34,0,cx*8+.52,.4,cz*8+.52,'#312a45']);
  for(let row=0;row<8;row++) for(let col=0;col<8;col++) {
    const [a,b]=at(col,row),x=X(a),z=Z(b);
    const pigment=(row<4?['#594874','#997297']:['#235478','#6499ad'])[(row+col)%2];
    slabs.push([x,-.126,z,cx-.037,.25,cz-.045,pigment,0,rng()<.5?0:Math.PI]);
    for(const sign of [-1,1]) {
      const tint=row<4?'#ffd094':'#96eff4';
      gems.push([x+sign*(cx*.5-.2),.012,z+sign*(cz*.5-.099),.226,.02,.032,tint],
        [x+sign*(cx*.5-.1),.012,z+sign*(cz*.5-.2),.032,.02,.226,tint]);
    }
  }
  for(let j=-1;j<=1;j+=2){
    for(let n=-4;n<4;n++){
      const band=n%2?'#b29179':'#c59b69';
      slabs.push([(n+.5)*cx,.01,j*(cz*4+.184),cx-.019,.277,.32,band],
        [j*(cx*4+.184),.01,(n+.5)*cz,.32,.277,cz-.019,band]);
      if(n===-4||n===3||n===-1) brazier(j*(cx*4+.18),(n+.5)*cz);
    }
  }
  for (const side of [-1,1]){
    // Lit keystones and the bronze arches along each edge.
    for(let i=-4;i<=4;i++){
      const edge=side*(cx*4+.19),z=i*cz;
      slabs.push([edge,.198,z,.39,.13,.38,'#f0ae5d',0,.785]);
      gems.push([edge,.262,z,.23,.038,.22,i<0?'#ff9574':'#5df8fd',0,.785]);
      gems.push([edge,.162,z+.5*cz,.052,.016,cz-.23,'#ffcb90']);
      slabs.push([i*cx,.197,side*(cz*4+.184),.39,.146,.39,'#f4c188',0,.785]);
    }
    for(let i=-4;i<4;i++){
      // A cut-glass edge beneath the raiders' side of the battlefield.
      gems.push([(i+.5)*cx,.016,side*.037,cx-.04,.021,.024,side<0?'#ff96b7':'#63edff']);
      gems.push([i*cx,.027,side*.128,.12,.034,.12,side<0?'#ffad8b':'#9befff',0,.785]);
    }
  }
  // Individual benches line the sidelines on desktop, opposite ends on mobile.
  for(const [x,y,k] of seats) {
    const q=k*1.04;
    benches.push([X(x),-.23,Z(y),q,.47,q,'#65444c'],[X(x),-.037,Z(y),q+.06,.123,q+.06,'#c79a85']);
    benches.push([X(x),.081,Z(y)-q*.47,q,.159,.1,'#a2695b']);
    for(const side of [-1,1])benches.push([X(x)+side*.48*q,.059,Z(y),.077,.113,q,'#ca8d59']);
    gems.push([X(x),.035,Z(y)+q*.425,.72*q,.022,.035,'#fac587']);
  }
  // Brush, reeds and trees occupy free space beyond the board and stands.
  for(let i=0;i<(portrait?1650:860);i++) {
    const a=rng()*(w+160)-80,b=rng()*(h+160)-70;
    const ax=Math.abs(a-w/2),ay=Math.abs(b-h/2);
    if(ax<4*cell+21&&ay<4*dy+22) continue;
    const nearSeats=portrait?ax<419&&ay>477&&ay<640:ax>393&&ax<548&&ay<292;
    if(nearSeats) continue;
    const x=X(a),z=Z(b),r=.17+.61*rng(),chance=rng();
    const wild=portrait?ay>665||ay<450:ax>563||ay>344;
    rocks.push([x,-.258,z,r,r*.65,r,['#30766c','#275e64','#5a6377','#415774'][i%4],0,rng()*3]);
    if(wild&&chance<.19) {
      const size=.53+rng()*.87;
      trunks.push([x,.45,z,.22,1.4,.22,'#483046']);
      for(let k=0;k<3;k++) foliage.push([x,.716+size*k*.55,z,(.94-.178*k)*size,size*1.41,(.94-.178*k)*size,
        ['#154154','#226467','#318477'][k],0,rng()*3]);
    } else if(chance<.09) {
      const hue=i%2?'#9f9cff':'#77fbe4';
      lights.push([x,.56,z,.97,1.15,1,hue]);
      glow.push([x,.375,z,.12,.32,.12,hue,0,i*.1,.125]);
      for(let n=0;n<4;n++)leaves.push([x+.19*Math.cos(n*1.57),.37,z+.19*Math.sin(n*1.57),.13,.26,.15,'#c6a4fd',.53,n*1.57,-.18]);
    } else if(chance<.61) {
      leaves.push([x,r*.4,z,r*.43,.86*r,r*.37,['#39a981','#60a069','#79af6b'][i%3],rng()*.89,rng(),rng()-.5]);
    } else if(chance<.8) {
      glow.push([x,.23,z,.07,.14,.07,i%2?'#87ffff':'#ffd17e',.17,rng()]);
    } else {
      grass.push([x,.138,z,.1,.68,.16,'#68a87d',rng()-.5,rng(),rng()-.5]);
    }
  }
  instanced(world,new THREE.BoxGeometry(),stone,slabs);
  instanced(world,new THREE.BoxGeometry(),wood,benches);
  instanced(world,new THREE.DodecahedronGeometry(),weathered,rocks,true);
  instanced(world,new THREE.OctahedronGeometry(),material,leaves,true);
  instanced(world,new THREE.ConeGeometry(1,1,4),material,grass);
  instanced(world,new THREE.CylinderGeometry(.7,1,1,7),material,trunks,true);
  instanced(world,new THREE.ConeGeometry(1,1,8),material,foliage,true);
  instanced(world,new THREE.OctahedronGeometry(),new THREE.MeshBasicMaterial(),glow);
  instanced(world,new THREE.PlaneGeometry().rotateX(-pitch),lanternMaterial(clock),lights);
  // Dais engraved with a compass. Keep the telegraphs just above these inlays.
  const x=X(bx),z=Z(by),radius=2.34;
  const altar=add(world,new THREE.CylinderGeometry(radius,radius+.13,.14,64),new THREE.MeshStandardMaterial({color:'#4a335d',roughness:.81,map:stone.map}),x,-.04,z);
  altar.receiveShadow=true;
  for (const r of [radius,radius-.112,radius-.43]) ring(world,x,z,r,.025,'#ffbd7b',.82,.046);
  for(let i=0;i<20;i++) {
    const a=i*TAU/20;
    gems.push([x+Math.cos(a)*2.07,.054,z+Math.sin(a)*2.07,.17,.014,.17,i%5?'#ad7577':'#ffda83',0,.785-a]);
  }
  instanced(world,new THREE.BoxGeometry(),new THREE.MeshBasicMaterial(),gems);
  return time=>{flow.offset.x=(time*.034)%1;flow.offset.y=.024*Math.sin(time);};
}

function dispose(root) {
  const resources=new Set();
  root.traverse(obj=>{
    if(obj.isInstancedMesh) resources.add(obj);
    if(obj.geometry) resources.add(obj.geometry);
    if(obj.shadow) resources.add(obj.shadow);
    if(obj.material) {
      if(obj.material.map) resources.add(obj.material.map);
      resources.add(obj.material);
    }
  });
  for(const resource of resources) resource.dispose();
  root.clear();
}

function trail(root,tint) {
  const paint=new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
    uniforms:{color:{value:new THREE.Color(tint)}},
    vertexShader:`varying vec2 st; void main(){st=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`uniform vec3 color;varying vec2 st;void main(){
      float core=pow(max(0.,1.-abs(st.x-.5)*2.),3.);
      gl_FragColor=vec4(color+vec3(.6*core),pow(st.y,1.6));
    }`
  });
  const streak=add(root,new THREE.CylinderGeometry(.11,.072,1,10,1,true),paint);
  const bead=add(root,new THREE.OctahedronGeometry(.157),new THREE.MeshBasicMaterial({color:tint}));
  const axis=vector(0,1,0);
  function at(a,b,t) {
    const pos=a.clone().lerp(b,t);
    pos.y+=Math.sin(Math.PI*t)*.99;
    return pos;
  }
  return (from,to,t)=>{
    streak.visible=bead.visible=t>=0&&t<=1;
    if(!streak.visible) return;
    const head=at(from,to,t),tail=at(from,to,Math.max(0,t-.255));
    bead.position.copy(head);
    streak.position.copy(head).lerp(tail,.5);
    streak.scale.y=head.distanceTo(tail);
    streak.quaternion.setFromUnitVectors(axis,head.sub(tail).normalize());
  };
}

function softShade(root,x,z,radius) {
  const shadow=add(root,new THREE.PlaneGeometry(radius*2,radius*2),new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 q;void main(){q=uv-.5;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 q;void main(){gl_FragColor=vec4(.02,.018,.09,.7*(1.-smoothstep(.13,.5,length(q))));}`
  }),x,.047,z);
  shadow.rotation.x=-Math.PI/2;
  return shadow;
}

function encounter(root,s) {
  const turns=s.battle?.turns||[],{slots,w,h,bx,by}=chessBoard(s);
  const X=x=>(x-w/2)/scale,Z=y=>(y-h/2)/(scale*Math.sin(pitch));
  const targets=s.foe.style;
  const boss=monster(s.foe,battlePaint(enemy));
  boss.rotation.y=-.29;
  const bossScale=s.foe.name==='Cinder imp' ? .858 : s.foe.name==='Thorn king'?.942:.91;
  const goal=vector(X(bx),1.92,Z(by));
  const aim=ring(root,goal.x,goal.z,1.763,.065,enemy,.92,.079);
  const impact=ring(root,goal.x,goal.z,2.48,.17,enemy,.64,.081);
  const warning=ring(root,goal.x,goal.z,2.291,.119,'#ff9159',.86,.074,Math.PI*.76);
  warning.rotation.z=Math.PI*.62;
  const shadow=softShade(root,goal.x,goal.z,1.91);
  shadow.scale.y=.815;
  root.add(boss);
  const party=s.units.map((u,i)=>{
    const model=hero(u,battlePaint('#4affec'));
    const x=X(slots[i].left),z=Z(slots[i].top);
    model.rotation.y=x<0?1.015:-1.015;
    root.add(model);
    const aura=ring(root,x,z,.733,.041,'#49efea',.93);
    const mark=ring(root,x,z,.878,.068,enemy,.89);
    const shade=softShade(root,x,z,.78);
    const ward=add(root,new THREE.SphereGeometry(1,23,16),shieldPaint(),x,1.16,z);
    ward.scale.set(1.136,1.454,1.16);
    const dest=vector(x,1.05,z);
    const path=add(root,new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:enemy,transparent:true,opacity:.41,depthWrite:false}));
    path.rotation.order='YXZ';
    path.rotation.x=-Math.PI/2;
    path.rotation.y=-Math.atan2(goal.z-z,goal.x-x);
    path.position.copy(goal).lerp(dest,.5); path.position.y=.09;
    path.scale.set(Math.hypot(goal.z-z,goal.x-x)-1.82,.037,1);
    const attack=trail(root,allies[u.type]),retaliate=trail(root,enemy);
    return {model,aura,mark,path,ward,shade,attack,retaliate,dest};
  });
  return (seconds,reduced)=>{
    const replay=s.animating&&!reduced;
    const idx=replay?Math.min(turns.length-1,Math.floor(seconds/volley)):turns.length-1;
    const now=turns[idx],prev=turns[idx-1];
    const phase=now&&replay?Math.min(1,(seconds-idx*volley)/volley):1;
    const playing=phase<1;
    const idle=reduced?0:Math.sin(seconds*2.6);
    const recoil=Math.max(0,1-Math.abs(phase-.45)*7);
    const wave=phase<.45?Math.sin(phase/.45*Math.PI):0;
    const floating=targets!=='front';
    const knocked=now?.hp===0;
    const burn=knocked?Math.max(0,(phase-.45)/.55):0;
    boss.position.set(goal.x+.25*recoil,.076+(floating ? .241+.154*idle:0),goal.z);
    boss.scale.set(bossScale,bossScale*(1+.016*idle-.07*recoil),bossScale);
    boss.visible=burn<.999; boss.material.userData.burn.value=burn;
    aim.visible=shadow.visible=boss.visible;
    warning.visible=boss.visible&&(!playing||phase<.77);
    warning.material.opacity=.56+.206*idle;
    impact.visible=playing&&recoil>0;
    impact.scale.setScalar(.67+recoil*.48);
    const alive=party.map((_,i)=>(prev?.team[i]??s.units[i].max)>0);
    const first=alive.indexOf(true),last=alive.lastIndexOf(true);
    party.forEach(({model,aura,mark,path,ward,shade,attack,retaliate,dest},i)=>{
      const targeted=alive[i]&&(targets==='all'||i===(targets==='front'?first:last));
      const fallen=now?.team[i]===0;
      const hit=fallen?Math.max(0,(phase-.68)/.32):0;
      const k=s.units[i].elite?1.08:.89;
      model.visible=alive[i]&&hit<.999;
      model.material.userData.burn.value=hit;
      const speed=s.units[i].type===0?.89:.26;
      model.position.set(dest.x*(1-.08*wave),.018+.17*wave,dest.z-speed*wave);
      model.scale.set(k,k*(1+.02*idle),k);
      aura.visible=shade.visible=model.visible;
      ward.visible=model.visible&&i===0&&!!s.battle?.shield&&idx===0&&phase<.88;
      mark.visible=targeted&&model.visible&&(!now||(phase<.91&&!knocked));
      path.visible=mark.visible&&(!playing||phase<.47);
      mark.scale.setScalar(1+.043*idle);
      attack(dest,goal,alive[i]&&playing?(phase-.05)/.4:-1);
      retaliate(goal,dest,targeted&&playing&&!knocked?(phase-.5)/.38:-1);
    });
  };
}

export function createBattle(canvas) {
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  const world=new THREE.Scene();
  world.background=new THREE.Color('#122337');
  const air=atmosphere(world);
  const atlas=surfaceMaterials(()=>paint());
  const camera=new THREE.OrthographicCamera(-12,12,4.4,-4.4,.1,80);
  camera.position.set(0,26*Math.sin(pitch),26*Math.cos(pitch)); camera.lookAt(0,0,0);
  world.add(new THREE.HemisphereLight('#cfe2ff','#9e7dc2',1.65));
  const key=new THREE.DirectionalLight('#ffdfaf',2.48);
  key.position.set(-6,17,5); key.castShadow=true;
  Object.assign(key.shadow.camera,{left:-16,right:16,top:23,bottom:-23,near:.5,far:55});
  key.shadow.camera.updateProjectionMatrix();
  key.shadow.mapSize.set(1024,1024); key.shadow.normalBias=.035; key.shadow.bias=-.00015;
  world.add(key);
  for(const [x,y,z,tint,energy] of [[5,2,0,'#ff4665',10],[-5,2,0,'#49c6ee',8],[0,1,-4,'#46e5ff',3]]) {
    const spill=new THREE.PointLight(tint,energy,5,2);
    spill.position.set(x,y,z); world.add(spill);
  }
  const back=new THREE.DirectionalLight('#78bfff',1.41);
  back.position.set(3,8,-8); world.add(back);
  const terrain=new THREE.Group();
  let projection,tide;
  world.add(terrain);
  const live=new THREE.Group();
  world.add(live);
  let animate,frame=0,previous=0,replayTime=0,elapsed=0,paused=false,reduced=false,destroyed=false,token;
  function paint() {
    if(!animate||destroyed) return;
    air.clock.value=reduced?0:elapsed;
    tide(air.clock.value);
    animate(elapsed,reduced);
    renderer.render(world,camera);
  }
  function loop(time) {
    frame=0;
    if(paused||reduced||destroyed||!animate) return;
    // Retain full speed during a volley, then let the idle pose coast at 24 fps.
    if(previous&&elapsed>=replayTime&&time-previous<40) {frame=requestAnimationFrame(loop);return;}
    if(previous) elapsed+=(time-previous)*.001;
    previous=time;
    paint();
    frame=requestAnimationFrame(loop);
  }
  function sync() {
    cancelAnimationFrame(frame); frame=0;previous=0;
    paint();
    if(!paused&&!reduced&&!destroyed&&animate) frame=requestAnimationFrame(loop);
  }
  return {
    update(scene) {
      if(destroyed) return;
      const {w,h,seats}=chessBoard(scene);
      const size=[w,h,seats.length].join('/');
      if(projection!==size) {
        projection=size;
        Object.assign(camera,{left:-w/100,right:w/100,top:h/100,bottom:-h/100});
        camera.updateProjectionMatrix();
        dispose(terrain);
        air.set('battler',w,h);
        tide=arena(terrain,scene,air.clock,atlas);
      }
      const id=JSON.stringify([scene.units,scene.foe,scene.battle,scene.animating,w,h]);
      if(token===id) return;
      token=id;
      replayTime=scene.animating?(scene.battle?.turns.length||0)*volley:0;
      dispose(live); animate=encounter(live,scene);elapsed=0;
      sync();
    },
    resize(width,height) {
      if(destroyed||width<1||height<1) return;
      renderer.setSize(width,height,false); paint();
    },
    motion(frozen,less) {
      if(paused===!!frozen&&reduced===!!less) return;
      paused=!!frozen;reduced=!!less;
      sync();
    },
    destroy() {
      if(destroyed) return;
      destroyed=true; cancelAnimationFrame(frame);
      air.dispose();atlas.dispose();dispose(world);renderer.dispose();renderer.forceContextLoss();animate=null;
    }
  };
}
