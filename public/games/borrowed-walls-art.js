import * as THREE from '../vendor/three/three.module.min.js';
import {pad,journey,pennant,travelPriority} from './borrowed-walls-layout.js';

// Orthographic cottage kit. Bake all six combinations once and keep only the
// bitmap between frames. A second OBS output never needs a live 3D render loop.
const trades=['chain','stakes','bread'];
const tile=560;
function makeCottages(canvas){
  const gl=canvas.getContext('webgl2',{alpha:true,antialias:true});
  if(!gl)return null;
  const renderer=new THREE.WebGLRenderer({canvas,context:gl,alpha:true,antialias:true});
  const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-84,84,84,-84,1,800);
  cam.position.set(155,180,240);cam.lookAt(0,54,0);
  const sun=new THREE.DirectionalLight(0xffe4c1,2.34);
  sun.position.set(-95,153,92);
  const rim=new THREE.DirectionalLight(0xbbd9ff,1.64);
  rim.position.set(109,140,-110);
  scene.add(new THREE.HemisphereLight(0xd5ebff,0xffc49b,1.52),sun,rim);
  const geo=new THREE.BoxGeometry(),mat=new THREE.MeshLambertMaterial();
  const bricks=new THREE.InstancedMesh(geo,mat,480);
  bricks.frustumCulled=false;
  const obj=new THREE.Object3D(),rgb=new THREE.Color();
  scene.add(bricks);
  function beam(x,y,z,w,h,d,color,angle=0){
    obj.position.set(x,y,z);obj.rotation.z=angle;obj.scale.set(w,h,d);
    obj.updateMatrix();
    bricks.setMatrixAt(bricks.count,obj.matrix);
    bricks.setColorAt(bricks.count++,rgb.set(color));
  }
  const oak='#562f26',dark='#341f22',bark='#885034',snow='#e4f6ff';
  const atlas=document.createElement('canvas'),ctx=atlas.getContext('2d');
  atlas.width=3*tile;atlas.height=2*tile;
  renderer.setSize(tile,tile,false);
  const marks={};
  for(let trade=0;trade<3;trade++)for(const bare of [0,1]){
    bricks.count=0;
    const paint=['#ddd3bc','#f0ca97','#e9b57f'][trade];
    const roof=['#426680','#aa6139','#8e3f3e'][trade];
    beam(0,5,0,96,10,79,'#485565');
    beam(0,30,0,90,44,73,paint);
    beam(0,53,0,94,4,76,dark);
    for(let i=-2;i<=2;i++){
      beam(i*21,30,38,4,46,5,oak);
      beam(46,30,i*17,4,47,4,oak);
    }
    for(const y of [10,40,51]){
      beam(0,y,38,92,4,5,dark);
      beam(46,y,0,5,4,77,dark);
    }
    for(const s of [-1,1]){
      beam(s*31,46,40,22,3,4,bark,-s*.47);
      beam(s*20,24,39,30,4,4,oak,-s*1);
      beam(47,25,s*23,4,27,4,oak);
      beam(48,14,s*26,4,6,18,bark);
    }
    // Recessed planked door, iron straps, framed shutters and stone steps.
    beam(1,21,41,21,31,5,dark);
    for(let i=-2;i<=2;i++)beam(1+i*3.3,20,44,2.9,26,2,bark);
    for(const y of [11,29])beam(0,y,45,17,2,2,dark);
    beam(6,19,46,2,2,2,'#ffc158');
    for(let i=0;i<3;i++)beam(0,5-2*i,44+3*i,24+2*i,5,7,'#76828c');
    for(const x of [-31,31]){
      beam(x,25,41,17,22,4,dark);beam(x,25,43,12,16,3,'#302d38');
      beam(x,14,44,21,3,9,bark);beam(x,16,46,20,2,5,snow);
    }
    for(const z of [-23,22]){
      beam(49,26,z,4,20,14,dark);beam(51,26,z,2,16,11,'#303845');
      beam(52,26,z,2,2,11,bark);
    }
    const rise=49+trade*3,angle=Math.atan(rise/50),length=Math.hypot(50,rise);
    if(!bare){
      for(let i=0;i<16;i++)beam(0,55+i*rise/16,0,90*(1-i/16),4,73,paint);
      beam(0,73,38,5,47,5,oak);
      for(const s of [-1,1]){
        beam(s*13,66,38,33,4,5,oak,-s*.77);
        beam(s*26,52+rise/2,0,length+9,8,94,dark,-s*angle);
        for(let i=0;i<8;i++){
          const x=4+i*6.8,y=57+rise-x*rise/50;
          beam(s*x,y,0,11,4.5,96,roof,-s*angle);
          for(let j=0;j<8;j++){
            const z=-42+j*12;
            if(i<3+((j*7+trade)%4))beam(s*x,y+3,z,11.4,5,12.3,snow,-s*angle);
            else beam(s*x,y+2.3,z,10,1,10,(i+j)%2?roof:bark,-s*angle);
          }
        }
        beam(s*26,52+rise/2,49,length+12,7,6,oak,-s*angle);
        beam(s*26,57+rise/2,49,length+12,4,6,snow,-s*angle);
        beam(s*53,49,0,6,7,100,oak);
        beam(s*53,54,0,6,4,100,'#bbd9ed');
      }
      beam(0,rise+56,0,9,7,103,snow);
      beam(25,91,-17,13,38,14,'#854e3d');
      for(let j=0;j<6;j++)beam(25,80+5*j,-17,13.5,1,14.5,'#b07962');
      beam(25,111,-17,18,6,18,dark);beam(25,115,-17,19,3,19,snow);
      beam(25,117,-17,12,2,12,dark);
    }else{
      beam(0,55,0,88,3,69,'#36252a');
      for(const z of [-32,-8,16,36])for(const s of [-1,1]){
        const broken=z===16||z===-8;
        beam(s*(broken?35:23),broken?63:75,z,broken?28:66,5,5,oak,-s*.78);
      }
      for(const s of [-1,1])beam(s*43,57,0,7,4,77,snow);
    }
    bricks.instanceColor.needsUpdate=true;bricks.instanceMatrix.needsUpdate=true;
    renderer.render(scene,cam);
    ctx.drawImage(canvas,trade*tile,bare*tile);
    for(const [key,x,y,z] of [['lamp',-31,25,45],['guest',31,25,45],['flue',25,117,-17]]){
      const v=new THREE.Vector3(x,y,z).project(cam);
      marks[key]=[84*v.x,-84*v.y];
    }
  }
  bricks.dispose();geo.dispose();mat.dispose();renderer.dispose();
  return {atlas,marks};
}

export function villageSurface(ctx){
  const gpu=document.createElement('canvas');
  const kit=makeCottages(gpu);
  const base=document.createElement('canvas');
  const surface={ctx,kit,gpu,base,key:null,destroy(){
    base.width=base.height=0;
    if(kit){kit.atlas.width=0;gpu.getContext('webgl2')?.getExtension('WEBGL_lose_context')?.loseContext()}
    gpu.width=0;
  }};
  return surface;
}

export function brushes(c){
  function path(col,p,s=0){
    c.beginPath();c.moveTo(p[0],p[1]);
    for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
    if(s){c.lineWidth=s;c.strokeStyle=col;c.stroke()}
    else{c.closePath();c.fillStyle=col;c.fill()}
  }
  const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
  const line=(col,s,...p)=>path(col,p,s);
  function oval(x,y,a,b,col){c.beginPath();c.ellipse(x,y,a,b,0,0,Math.PI*2);c.fillStyle=col;c.fill()}
  function glow(x,y,r,col){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');box(x-r,y-r,2*r,2*r,g)}
  function grad(y,h,...stops){const g=c.createLinearGradient(0,y,0,y+h);stops.forEach((v,i)=>g.addColorStop(i/(stops.length-1),v));return g}
  function at(x,y,s,draw){c.save();c.translate(x,y);c.scale(s,s);draw();c.restore()}
  function plaque(x,y,w,h,bg,rim){
    const a=w/2,b=h/2,r=Math.min(9,b*.36);
    const p=[x-a+r,y-b,x+a-r,y-b,x+a,y-b+r,x+a,y+b-r,x+a-r,y+b,x-a+r,y+b,x-a,y+b-r,x-a,y-b+r,x-a+r,y-b];
    path(bg,p);if(rim)path(rim,p,2)
  }
  function text(s,x,y,size,col='#fff5db',max=1500,family='Arial'){
    c.font='bold '+size+'px '+family;c.textAlign='center';c.textBaseline='middle';c.fillStyle=col;
    c.fillText(s,x,y,max);
  }
  return {path,box,line,oval,glow,grad,at,plaque,text};
}

const ink='#111d30',gold='#ffce74',ice='#8ae5ff',snow='#e2eff3';
function villageKit(c){
  const {at,oval,box,path,line,glow}=brushes(c);
  function pine(x,y,h){
    at(x,y,h/100,()=>{
      oval(9,-1,29,8,'#24344755');box(-3,-29,6,29,'#393844');
      for(let i=0;i<4;i++){
        const w=33-i*6,b=-7-i*20;
        path('#1c3942',[-w,b,0,b-40,w,b,0,b+4]);
        path('#375360',[-w,b,0,b-40,6,b-17,-3,b-7]);
        path(i<3?'#a6c4d6':snow,[-w+2,b-6,0,b-42,w-3,b-7,8,b-15,4,b-11,-4,b-15,-11,b-9,-14,b-13]);
      }
    })
  }
  function post(x,y,s=1){at(x,y,s,()=>{
    box(-3,-37,6,38,'#62412e');box(-5,-36,10,5,'#3b261e');glow(0,-38,40,'#fcaa4aa0');
    path('#ff731b',[-6,-38,-5,-49,-2,-46,1,-58,7,-43,4,-37]);oval(0,-41,4,7,'#ffe6a0')
  })}
  function person(x,y,s,coat){at(x,y,s,()=>{
    oval(2,1,10,3,'#2c344d70');box(-4,-6,3,7,ink);box(1,-6,3,7,ink);
    path(coat,[-7,-4,-5,-17,1,-20,5,-16,8,-4]);oval(0,-19,5.5,6,'#ebbe94');
    path(ink,[-6,-18,-5,-24,0,-27,5,-24,6,-16,3,-21,-5,-21]);line('#f6c485',2,-5,-13,4,-13);
  })}
  function bed(x,y,s){at(x,y,s,()=>{
    line(ice,4,-13,8,-13,-10);line(ice,4,-12,3,13,3,13,8);box(-9,-4,6,5,ice);box(-1,-7,15,8,ice);
  })}
  function tool(x,y,s,id){at(x,y,s,()=>{
    oval(0,0,15,15,'#382b23');oval(0,0,13,13,'#82502b');
    if(id===2){oval(0,0,10,6,gold);for(let i=-6;i<=2;i+=4)line('#a66226',1.7,i,-6,i+3,1)}
    else if(id===1){for(let i=-6;i<10;i+=6)path('#f3d6a0',[i-2,8,i-2,-6,i,-10,i+2,-6,i+2,8])}
    else{for(let i=-3;i<=3;i+=6){c.beginPath();c.ellipse(i,i,4,7,-.7,0,Math.PI*2);c.lineWidth=2.6;c.strokeStyle='#d8ecef';c.stroke()}}
  })}
  function lamp(x,y,lit){
    box(x-10,y-12,20,25,'#382f2c');
    box(x-7,y-10,14,19,lit?'#ffcf64':'#404d5a');
    if(lit)glow(x,y,34,'#ffac4088');
    line('#3c2e29',2.4,x,y-11,x,y+12);line('#3c2e29',2.4,x-8,y-1,x+8,y-1)
  }
  return {pine,post,person,bed,tool,lamp};
}

function landscape(c,map,walls){
  const {width:W,height:H,wall,tall:P,hud,solo,plots,streets}=map,cap=hud.top.h,floor=hud.bottom.y;
  const {box,path,line,oval,glow,grad,at,plaque,text}=brushes(c);
  const {pine,post,person,bed,lamp}=villageKit(c);
  let seed=71;
  const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  // A thin ridge of torchlight separates the siege from the snow-covered town.
  box(0,0,W,H,grad(0,H,'#2b425b','#a2bcd0','#7f9db4','#324b67'));
  for(let j=0;j<3;j++){
    const pts=[0,wall];
    for(let x=-20;x<W+35;x+=31)pts.push(x,cap+34*j+Math.sin(x*.012+j)*19+28*rnd());
    path(['#637693','#3e546f','#253d52'][j],[...pts,W,wall]);
  }
  for(let i=0;i<W/24;i++)pine(rnd()*W,wall-42,60+93*rnd());
  box(0,cap,W,wall-cap,'#26334956');
  for(let x=42;x<W;x+=128){
    person(x,wall-82,.96,'#522d2f');line('#52372c',2,x+7,wall-86,x+7,wall-125);post(x+8,wall-76);
    person(x+25,wall-81,1.06,'#5b3433');
  }
  function stone(x,y,w,h){
    box(x,y,w,h,'#344049');
    for(let i=0;i<Math.ceil(h/16);i++){
      for(let u=-(i%2)*18;u<w;u+=36){
        const l=Math.max(u,0),r=Math.min(u+35,w);
        box(x+l,y+i*16,r-l,Math.min(15,h-i*16),['#53606a','#5b6873','#636e76','#526070'][Math.floor(rnd()*4)]);
        box(x+l,y+i*16,r-l,1.5,'#9badb5');
      }
    }
  }
  stone(0,wall-62,W,63);
  for(let x=-6;x<W;x+=42){stone(x,wall-78,24,18);box(x-1,wall-81,26,6,snow);box(x+24,wall-64,18,4,snow)}
  box(0,wall-58,W,56,grad(wall-58,56,'#22303b00','#1a2c3dcc'));
  box(0,wall,W,32,grad(wall,32,'#20354ccf','#36445100'));
  const bolts=walls.bolts;
  function tower(x,y,kind){
    at(x,y,(P?.86:1),()=>{
      if(kind===0){
        for(let side of [-1,1]){
          const z=side*75;
          stone(z-26,-118,52,118);box(z+12,-118,14,118,'#2b3b4566');
          path('#434455',[z-34,-118,z,-170,z+34,-118]);
          path('#7792a9',[z-34,-118,z,-170,z-3,-119]);
          line(snow,5,z-35,-118,z,-170,z+8,-158);
          line('#161a24',3,z,-163,z,-191);path('#d14734',[z,-191,z+34,-184,z,-177]);
          box(z-5,-91,10,24,'#1e272c');post(z+3,-14);
        }
        stone(-55,-95,110,95);oval(0,-43,41,40,ink);box(-41,-43,82,44,ink);
        for(let i=-4;i<=4;i++){const h=73-i*i*1.7;box(i*8-3,-h,7,h,'#734129')}
        for(let i=0;i<bolts;i++){
          box(-32,-22-17*i,64,7,'#21222a');box(-26,-21-17*i,52,3,'#cfad77');
        }
        if(!bolts)box(-26,-62,52,62,ink);
      }else if(kind===1){
        stone(-39,-119,78,119);path('#584137',[-52,-117,0,-177,52,-117]);line(snow,7,-52,-117,0,-177,19,-153);
        box(-12,-32,24,32,'#2b2831');box(-7,-63,14,17,gold);
      }else{
        oval(0,-4,93,26,'#316a80');
        stone(-97,-95,194,89);oval(0,-12,59,51,'#212c39');oval(0,-6,52,46,'#46697e');
        line(snow,5,-97,-95,97,-95);
        for(let z of [-78,78]){stone(z-16,-130,32,130);box(z-18,-133,36,6,snow);post(z,-85)}
      }
    })
  }
  for(const f of landmarks(map))tower(f.x,wall,'GMB'.indexOf(f.id[0]));
  c.save();c.beginPath();c.rect(0,wall,W,floor-wall);c.clip();
  for(let i=0;i<2500;i++){
    oval(rnd()*W,wall+rnd()*(floor-wall),2+28*rnd(),.5+4*rnd(),rnd()>.5?'#3140500f':'#f7f7f717')
  }
  const lane=(x,y,dx,dy,w)=>{
    line('#4552634d',w+5,x,y,x+dx,y+dy);line('#9c9289',w,x,y,x+dx,y+dy);
    for(let i of [-.25,.25]){
      const u=dy?w*i:0,v=dx?w*i:0;
      line('#5846475c',2,x+u,y+v,x+dx+u,y+dy+v);
    }
    for(let j=0;j<(dx+dy)/7;j++){
      const m=rnd(),off=(rnd()-.5)*w;
      oval(x+m*dx+(dy?off:0),y+m*dy+(dx?off:0),1+rnd()*3,1.4,'#5d49455c')
    }
  };
  function rail(x,y,w){line('#5f4938',5,x,y-8,x+w,y-8);line(snow,2,x,y-11,x+w,y-11);
    for(let i of [0,.5,1]){box(x+i*w-2,y-16,5,17,'#554232');box(x+i*w-3,y-17,7,3,snow)}}
  if(solo){
    for(let i=0;i<68;i++){
      const x=W*rnd(),y=wall+(floor-wall)*rnd();
      if((x<.17*W||x>W*.85)&&y>wall+70)pine(x,y,Math.min(y-wall,85+145*rnd()))
    }
    const {x:homeX,y:homeY}=plots[0],{x:abbeyX,y:abbeyY}=map.abbey;
    const sheltered=walls.seats[0]?.host==='abbey';
    const t=sheltered?2:0;
    lane(homeX,wall,0,homeY-wall,58);lane(homeX,homeY,abbeyX-homeX,abbeyY-homeY,64);
    for(let i=0;i<6;i++)person(P?homeX+127+i*13:homeX+300+i*40,P?homeY+340+27*i:homeY-14+32*(i%2),1.5,'#803934');
    at(abbeyX,abbeyY,2,()=>{
      oval(0,41,138,26,'#32425866');
      stone(-102,-39,204,89);
      path('#484258',[-117,-38,-68,-92,54,-92,117,-38]);line(snow,7,-117,-38,-68,-92,54,-92,73,-73);
      for(let x of [-81,-50,50,81])lamp(x,8,t===2||x===50);
      stone(-27,-95,54,149);path('#274258',[-39,-95,0,-160,39,-95]);line(snow,7,-39,-95,0,-160,13,-139);
      line('#c3a76a',4,0,-150,0,-179);line('#c3a76a',4,-10,-171,10,-171);
      oval(0,19,16,16,ink);box(-16,19,32,36,ink);
      for(let side of [-1,1]){pine(side*102,58,73);post(side*32,55,1.15)}
      if(t===2){glow(0,13,42,'#6cbcffb0');bed(0,17,1.1)}
    });
    plaque(abbeyX,abbeyY+156,348,58,ink,t===2?ice:gold);
    text(sheltered?'Abbey · 01 sheltered':'Abbey · spare bed',abbeyX,abbeyY+157,34,sheltered?ice:snow,330,'Georgia');
    for(let i=0;i<22;i++){
      const x=(i*143)%W,y=wall+27+(i%4)*24;
      if(Math.abs(homeX-x)>130)pine(x,y,y-wall+20);
    }
    for(let i=0;i<12;i++)rail(W*.24+i*78,floor-35,72);
  }else{
    for(const {x,y,w,h,across,down} of streets){
      lane(x,y,0,h,15);lane(x,y,w,0,15);
      if(x+w>W-30)lane(x+w,y,0,h,15);
      if(y+h>floor-20)lane(x,y+h,w,0,15);
      for(let j=1;j<across;j++)lane(x+j*w/across,y,0,h,8);
      for(let j=1;j<down;j++)lane(x,y+j*h/down,w,0,9);
    }
    for(const p of plots){
      const {x,y,w,h,n}=p,empty=n>walls.seats.length||p.sign;
      const r=Math.min(w,h);
      if(empty){
        for(let j=0;j<5;j++)pine(x+(rnd()-.5)*w*.69,y+r*(.12+j*.06),r*(.46+rnd()*.24));
        if(p.sign){
          box(x-6,y,12,r*.33,'#714528');
          const range=pad(n-11)+'–'+pad(Math.min(n-1,walls.seats.length));
          plaque(x,y,w*.8,Math.min(h*.45,56),'#422c20','#f0c078');
          text(range,x,y+2,Math.min(32,r*.27),'#ffe9ba',w*.72,'Georgia');
          line(snow,5,x-w*.35,y-Math.min(h*.225,28),x+w*.35,y-Math.min(h*.225,28));
        }
      }else if(p.names){
        pine(x-w*.34,y+r*.11,r*(.38+rnd()*.2));pine(x+w*.34,y+r*.07,r*(.39+rnd()*.16));
        rail(x-w*.39,y+r*.28,w*.19);
        person(x+w*.385,y+r*.3,r/208,['#30526c','#965143','#b88545'][n%3]);
      }
    }
  }
  const shadow=c.createRadialGradient(W/2,H*.54,H*.16,W/2,H*.54,Math.hypot(W,H)*.57);
  shadow.addColorStop(0,'#0e224500');shadow.addColorStop(1,'#0b162992');
  box(0,wall,W,H,shadow);
  c.restore();
}

function landmarks(map){
  const sites=[...map.fronts];
  // Leave the keep and its remaining bolts in sight between attacks.
  if(!sites.length)return ['G','M','B'].map((id,i)=>({id,x:map.width*(i+.5)/3}));
  if(!sites.some(f=>f.id.startsWith('G'))){
    const free=[.14,.85,.5].map(f=>map.width*f).find(x=>sites.every(f=>Math.abs(f.x-x)>215&&
      (map.tall||Math.abs(f.labelBounds.x+f.labelBounds.w/2-x)>f.labelBounds.w/2+110)));
    if(free)sites.push({id:'G',x:free});
  }
  return sites;
}

// The flat cutaway uses the same lamp, footprint and tool positions as the
// rendered kit. It also keeps the broadcast usable when WebGL is disabled.
function fallback(c,id,trade,gone){
  const {box,path,line,grad}=brushes(c);
  const wood='#543a31',beam='#312727',taper=(id*5)%8;
      // Lime plaster over dark oak. Gables carry the age of the timber.
      path(grad(-10,56,['#baae93','#dbc9a8','#c99866','#c1af99'][id%4],'#e2bf92','#b08462'),[-61,42,-61,-7,-24,-51,16,-7,16,55]);
      path(grad(-28,83,'#50352f','#745446','#ac815b'),[16,-7,65,-29,65,30,16,55]);
      for(let j=0;j<3;j++)line(wood,4,19+j*16,48-8*j,19+j*16,-8-8*j);
      line(beam,6,-61,-6,-61,44,16,56,65,31,65,-26);
      line(wood,5,-61,10,16,24,65,1);line(wood,6,16,-9,16,55);
      line(wood,4,-60,-4,-22,18,12,-6);line(wood,4,-56,42,-32,15,-7,47,12,24);
      box(-23,16,22,32,beam);box(-20,20,16,29,'#654533');box(-8,32,3,2,gold);
      if(!gone){
        const top=['#566475','#915d40','#74464b'][trade];
        path('#4b3231',[-77,4,-25,-54-taper,29,8,21,15,-25,-31,-67,10]);
        path(grad(-61,69,'#24313b',top,'#49312d'),[-25,-54-taper,23,-71-taper,77,-12,23,12]);
        for(let j=0;j<7;j++)line('#271c2364',2,-22+j*7,-48-taper+j*8,24+j*7,-65-taper+j*8);
        for(let j=0;j<14;j++)line('#f7c99740',1.4,-19+3*j,-49-j,25+3*j,8-j*1.4);
        path('#c5dadf',[-26,-54-taper,23,-71-taper,55,-36,41,-29,38,-25,24,-22,15,-17,1,-22]);
        line(snow,6,-74,3,-25,-54-taper,23,-71-taper,28,-65-taper);
        line('#412e26',6,22,10,77,-12);line('#afced9',4,22,6,51,-5,56,-10,74,-16);
        box(27,-70,14,30,'#5d4340');box(27,-70,7,30,'#997164');box(23,-71,21,6,'#473331');box(22,-73,22,3,snow);
      }else{
        path('#342b2e',[-61,-4,-17,-30,66,-24,16,0]);line(beam,5,-62,-7,-62,-24);line(beam,6,15,3,15,-21);
        for(let r=0;r<3;r++)line(wood,6,-49+r*21,-11-r*6,-23+r*21,-45-r*6,23+r*21,-1-r*8);
        line('#f4ce99',3,-62,-6,14,3,65,-24);
      }
}

function homes(c,kit,map,seats){
  const {oval,glow,line,box,path,at}=brushes(c);
  const {lamp,tool}=villageKit(c);
  for(const p of map.plots){
    if(p.sign)continue;
    const {hx,hy,scale,n:id}=p,seat=seats.get(id);
    if(!seat&&!map.solo)continue;
    const trade=Math.max(0,trades.indexOf(seat?.trade)),gone=seat&&seat.roof!=='intact';
    const working=!gone&&!seat?.dispatch&&!seat?.parked;
    const mirror=[1,3,4,7,8].includes(id%11)?-1:1;
    at(hx,hy,scale,()=>{
      oval(5,52,71,18,'#172f4f53');
      path('#13284052',[-54,44,-4,13,52,-3,86,18,42,61,0,76]);
      if(working)glow(0,43,95,'#ffd28094');
      c.scale(mirror,1);
      if(kit)c.drawImage(kit.atlas,trade*tile,+!!gone*tile,tile,tile,-84,-84,168,168);
      else fallback(c,id,trade,gone);
      const marks=kit?.marks||{lamp:[-42,26],guest:[42,12]};
      for(const name of ['lamp','guest']){
        const [x,y]=marks[name];
        at(x,y,.72,()=>{
          c.transform(1,.22,0,1,0,0);
          lamp(0,0,name==='guest'?!!seat?.guest:working);
          if(seat?.eliminated)line(ink,6,-11,-10,11,10);
        });
      }
      if(seat?.guest){glow(...marks.guest,46,'#ffcb56ce');glow(...marks.lamp,32,'#ffe5aa88')}
      if(seat)tool(-58,2,Math.min(1.44,Math.max(1,1.2/scale)),trade);
      if(p.names){
        if(trade===0){
          line('#4a3a2d',3,52,48,74,40);box(54,31,17,12,'#7e533a');box(53,33,19,2,ink);box(53,40,19,2,ink);
        }else if(trade===1){
          for(let j=0;j<3;j++){box(51+j*6,23+j*2,5,18,'#ad8549');line('#44251e',1.5,51+j*6,23+j*2,51+j*6,41)}
        }else {
          box(56,25,18,12,'#543a31');box(54,28,21,2,'#b88440');
          for(let j=0;j<3;j++)oval(59+j*5,25,3,3,gold);
        }
      }
    });
  }
}

function siege(c,map,walls,t,reduced){
  const {at,oval,line,box,glow,path,text,plaque}=brushes(c),{wall}=map;
  const {person}=villageKit(c);
  const time=reduced?0:t/1000;
  for(let x=50;x<map.width;x+=128){
    glow(x,wall-119,39+9*Math.sin(time*7+x),'#ff923b9a');
    oval(x,wall-120,3,6+Math.sin(time*9+x)*2,'#fff5b1');
  }
  const elapsed=t-walls.impactAt;
  for(const f of landmarks(map)){
    const s=map.tall?.86:1;
    at(f.x,wall,s,()=>{
      if(f.id.startsWith('M')){
        at(0,-87,1,()=>{c.rotate(.47+time*.35);for(let i=0;i<4;i++){
          box(0,-5,89,8,'#3b2922');box(25,0,62,16,'#e2c795');
          for(let x=26;x<90;x+=15)box(x,1,3,15,'#895732');
          c.rotate(Math.PI/2);
        }oval(0,0,10,10,'#3b2922')});
      }
      if(!f.good)return;
      if(f.held===undefined||f.held===null){
        const rise=Math.max(0,Math.min(1,1+elapsed/35000)),attack=rise*rise;
        at(Math.max(-130+63*attack,-f.x/s+34),-46,1,()=>{
          person(0,0,1.25,'#ab3536');person(-18,5,1.1,'#8b2e37');
          if(f.good==='stakes'){
            c.rotate(.3+attack*.35);
            for(let x of [-12,12])box(x,-106,5,113,'#4b2b19');
            for(let y=-105;y<0;y+=14)box(-12,y,26,6,'#bf8853');
          }else if(f.good==='chain'){
            c.rotate(-.32);
            for(const x of [0,39]){oval(x,0,11,11,ink);oval(x,0,6,6,gold)}
            box(-22,-23,90,19,'#3a2521');box(-21,-20,85,9,'#b8744c');
            box(58,-27,13,24,'#8796a9');path('#dddce3',[70,-26,82,-14,70,-4]);
          }else for(const x of [-10,16]){line('#412420',5,x,0,x,-44);glow(x,-47,24,'#ffbb55');oval(x,-49,5,9,gold)}
        });
      }
      const beams=f.braces?.filter(n=>(walls.seats.find(s=>s.n===n)?.dispatch?.dueAt??0)<=walls.t)||[];
      if(beams.length){
        line('#432b1b',24,-58,-18,59,-65);line('#dfae68',16,-58,-18,59,-65);
        for(const [i,n] of beams.entries()){
          const cols=Math.min(4,beams.length),x=(i%cols-(cols-1)*.5)*49,y=-39-35*Math.floor(i/4);
          plaque(x,y,48,35,ink,gold);text(pad(n),x,y+2,28,gold,40);
        }
      }
      if(!reduced&&f.held!=null&&elapsed>=0&&elapsed<1750){
        const p=elapsed/1750;
        c.globalAlpha=1-p;
        glow(0,-49,110+120*p,f.held?'#ffdf8e':'#ff6948');
        for(let j=0;j<24;j++){
          const x=Math.sin(j*13)*119*p,y=-45-(140+j*7)*p+201*p*p;
          line(j%2?gold:'#f4faff',5,x,y,x+7*Math.sin(j),y+8);
        }
      }
    });
  }
}

function travel(c,map,seats,t,reduced){
  const {at,box,path,line,oval,plaque,text,glow}=brushes(c),{person}=villageKit(c);
  const moving=[...seats.values()].filter(seat=>seat.dispatch?.dueAt>t);
  const tags=[],reserved=[];
  for(const seat of moving){
    const d=seat.dispatch,priority=travelPriority(seat,moving.length,t);
    const leg=map.paths.find(p=>p.n===seat.n&&p.id===d.frontId);
    if(!leg)continue;
    const strip=d.kind==='strip',col=strip?gold:ice;
    const p=(t-d.sentAt)/(d.dueAt-d.sentAt);
    c.save();c.setLineDash([10,9]);c.lineDashOffset=reduced?0:-t*.06;
    c.globalAlpha=strip?.96:priority?.55:.17;
    const coords=leg.points.flatMap(v=>[v.x,v.y]);
    line(ink,strip?8:5,...coords);line(col,strip?5:3,...coords);c.restore();
    const {x,y}=journey(leg,reduced?.58:p);
    const underWall=y<map.wall+20&&!map.tall;
    const scale=strip?(underWall?.78:1.18):map.lots.length>44?.59:underWall?.67:.92;
    at(x,y,scale,()=>{
      const bob=reduced?0:Math.sin(t*.016)*2;
      glow(0,0,46,strip?'#ffb531':'#9adffa');
      if(strip){
        for(const j of [-17,17]){
          oval(j,7,11,11,ink);oval(j,7,7,7,'#cb8751');
          at(j,7,1,()=>{c.rotate(reduced?0:t*.013);line(ink,2,-8,0,8,0);line(ink,2,0,-8,0,8)});
        }
        box(-33,-11+bob,66,15,'#4c2b19');
        for(let k=0;k<3;k++)box(-34+k*2,-20+k*7+bob,68,5,gold);
        person(-34,-2+bob,1.28,'#8d4330');
      }else{
        person(0,bob,1.45,'#174e87');line(ink,3,9,0,9,-45);
        path(ice,[5,-25,19,-25,19,-13,12,-7,5,-13]);
      }
    });
    if(priority)tags.push({priority,x,y,scale,col,label:pad(seat.n)+(d.favour?' + '+pad(d.favour):'')});
  }
  for(const {x,y,scale,col,label} of tags.sort((a,b)=>b.priority-a.priority)){
    const width=label.length>2?103:51;
    const tag=pennant(map,x,y,scale*width,scale*34,scale*48,reserved);
    if(!tag)continue;
    reserved.push(tag);
    at(x,y,scale,()=>{
      const dx=(tag.x+tag.w/2-x)/scale,dy=(tag.y+tag.h/2-y)/scale;
      if(Math.abs(dx)>5)line(ink,3,0,-29,dx,dy);
      plaque(dx,dy,width,34,ink,col);text(label,dx,dy+1,26,col);
    });
  }
}

export function drawVillage(surface,map,walls,t,reduced){
  const {ctx:c,base,kit}=surface;
  const seats=new Map(walls.seats.map(s=>[s.n,s]));
  const key=[map.width,walls.bolts,...walls.fronts.map(f=>f.id),...walls.seats.map(s=>[s.n,s.trade,s.roof,s.parked,s.guest,s.host,!!s.dispatch].join('/'))].join('|');
  if(surface.key!==key){
    if(base.width!==map.width){base.width=map.width;base.height=map.height}
    const b=base.getContext('2d',{alpha:false});
    landscape(b,map,walls);homes(b,kit,map,seats);
    surface.key=key;
  }
  c.drawImage(base,0,0);
  siege(c,map,walls,t,reduced);
  const {oval,box,grad,line,glow}=brushes(c);
  if(!reduced){
    for(const p of map.lots){
      const seat=seats.get(p.n);
      if(seat.mendAt){
        const angle=Math.sin(t*.011)*.87;
        const x=p.hx+37*p.scale,y=p.hy-26*p.scale;
        line('#4c3322',6,x,y,x+24*Math.sin(angle),y-24*Math.cos(angle));
        line(gold,11,x+24*Math.sin(angle)-8,y-24*Math.cos(angle),x+24*Math.sin(angle)+8,y-24*Math.cos(angle));
      }
      if(!p.names||!seat.working)continue;
      const [cx,cy]=kit?.marks.flue||[30,-75];
      for(let i=0;i<5;i++){
        const q=(t/2750+i*.2+p.n*.12)%1;
        c.globalAlpha=(1-q)*.44;
        oval(p.hx+(([1,3,4,7,8].includes(p.n%11)?-cx:cx)+q*33)*p.scale,p.hy+(cy-32*q)*p.scale,(3+q*12)*p.scale,(3+q*6)*p.scale,snow);
      }
      c.globalAlpha=1;
    }
    for(let j=0;j<255;j++){
      const x=(j*173+t*.021+16*Math.sin(t*.001+j))%map.width;
      const y=(j*111.3+t*(.034+(j%7)*.008))%map.height;
      oval(x,y,1+j%3,1+j%3,'#f0faff8a');
    }
  }
  if(walls.ending==='won'){
    box(0,0,map.width,map.height,grad(0,map.height,'#ffbf7399','#ffcd7a22','#ffd88d44'));
    glow(map.width*.64,map.wall-145,420,'#ffe0a4aa');
  }
  if(walls.ending==='lost')box(0,0,map.width,map.height,'#24122644');
  travel(c,map,seats,t,reduced);
}
