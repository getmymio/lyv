// All workers share one set of instanced joints. Local units run from boot
// sole (0) to hood (~1), with +Z forward. No animation state belongs to Lyv.
export function villageCast(T,scene){
  const max=80, batches=[];
  const {sin,cos,PI}=Math;
  const color=hex=>new T.Color(hex);
  const wool=[0xc94425,0x007e82,0xe49314,0x3558a0,0x96325e,0x57854a,0xad4925,0x4c4387,0x2275aa,0xbf3551].map(color);
  const skin=[0xf2aa72,0xc38356,0x925037,0xec9964,0xffcca2,0x8f5645].map(color);
  const frost=color(0x80ddff),pale=color(0xc5efff),tint=color(0),faceTint=color(0);
  const brass=0xf9b549,coal=0x241e25,boot=0x443135,hide=0x904524,fur=0xffedcc,iron=0x475567;
  const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.86,metalness:.03});
  const lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const plain=color(0xffffff);
  const up=new T.Vector3(0,1,0),direction=new T.Vector3(),q=new T.Quaternion();
  const m=new T.Matrix4(),local=new T.Matrix4(),socket=new T.Matrix4(),root=new T.Matrix4();
  const at=new T.Vector3(),scale=new T.Vector3(),rot=new T.Euler();
  const batchesFor=(name,geometry,capacity=1,mat=material)=>{
    const b=new T.InstancedMesh(geometry,mat,max*capacity);
    b.name='winter-'+name;
    b.frustumCulled=false;
    b.count=0;
    b.setColorAt(0,plain);
    b.instanceColor.setUsage(T.DynamicDrawUsage);
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    batches.push(b);
    scene.add(b);
    return b;
  };

  // Bake hardware and fabric panels into each joint once. Vertex colours
  // preserve the dark seams, brass buckles and fur in every costume.
  function kit(){
    const pos=[],norm=[],rgb=[],idx=[];
    function add(g,c,x,y,z,sx=1,sy=1,sz=1,rx=0,ry=0,rz=0){
      g.scale(sx,sy,sz).rotateZ(rz).rotateY(ry).rotateX(rx).translate(x,y,z);
      const base=pos.length/3,shade=color(c);
      pos.push(...g.attributes.position.array);
      norm.push(...g.attributes.normal.array);
      for(let i=0;i<g.attributes.position.count;i++)rgb.push(shade.r,shade.g,shade.b);
      if(g.index)for(const i of g.index.array)idx.push(base+i);
      else for(let i=0;i<g.attributes.position.count;i++)idx.push(base+i);
      g.dispose();
    }
    function coat(c,x,y,z,profile,depth,segments=10,rx=0,rz=0){
      const path=profile.map(([r,h])=>new T.Vector2(r,h));
      add(new T.LatheGeometry(path,segments),c,x,y,z,1,1,depth,rx,0,rz);
    }
    const ball=(...args)=>add(new T.SphereGeometry(1,8,5),...args);
    const box=(...args)=>add(new T.BoxGeometry(1,1,1),...args);
    const roll=(...args)=>add(new T.CylinderGeometry(1,1,1,8),...args);
    function finish(name,capacity,mat){
      const g=new T.BufferGeometry();
      for(const [key,values] of [['position',pos],['normal',norm],['color',rgb]])g.setAttribute(key,new T.Float32BufferAttribute(values,3));
      g.setIndex(idx);
      return batchesFor(name,g,capacity,mat);
    }
    return {add,ball,box,roll,coat,finish};
  }
  const jacket=kit();
  jacket.coat(0xffffff,0,0,0,[[0,-.066],[.165,-.066],[.174,-.044],[.134,.107],[.165,.21],[.145,.27],[.084,.31],[0,.31]],.82,12);
  jacket.coat(0xb0a3a0,0,0,0,[[.165,-.063],[.176,-.047],[.173,-.033]],.82,12);
  const body=jacket.finish('parka');
  const straps=kit();
  straps.coat(boot,0,0,0,[[.149,.076],[.151,.087],[.149,.124]],.84,12);
  straps.box(brass,0,.1,.129,.052,.032,.013);
  straps.box(hide,.1,.087,.107,.072,.06,.036,0,.48);
  straps.box(brass,.109,.092,.122,.017,.012,.014);
  for(const side of [-1,1]){
    straps.box(boot,.09*side,.211,.103,.028,.185,.025,0,.34*side,-.13*side);
    straps.box(brass,.09*side,.202,.12,.027,.018,.01);
  }
  straps.box(boot,0,.17,-.143,.224,.235,.117);
  straps.box(hide,0,.19,-.203,.212,.092,.024);
  straps.roll(0xb48455,0,.293,-.156,.049,.28,.052,0,0,PI/2);
  for(const side of [-1,1]){
    straps.box(boot,.069*side,.197,-.22,.023,.145,.015);
    straps.roll(boot,.069*side,.293,-.156,.052,.023,.055,0,0,PI/2);
  }
  const pack=straps.finish('rucksack');

  const head=kit();
  head.ball(0xffffff,0,.002,.062,.136,.146,.116);
  head.ball(0xf9af92,0,-.038,.173,.025,.024,.022);
  const face=head.finish('face');
  const cap=kit();
  cap.ball(0xf4f2ee,0,.02,-.017,.189,.192,.198);
  cap.ball(0xffffff,0,.102,.075,.149,.09,.098);
  cap.roll(0xb1c0cd,0,.084,.079,.147,.035,.103);
  cap.coat(0xffebd6,0,-.115,.075,[[.14,-.047],[.164,-.026],[.163,.022],[.141,.034]],.85);
  cap.box(0xf3d4c3,-.104,-.188,.132,.069,.177,.039,-.27,0,-.24);
  const hood=cap.finish('hood');
  const trim=kit();
  const ruff=new T.TorusGeometry(.162,.036,6,24);
  const vertices=ruff.attributes.position;
  for(let i=0;i<vertices.count;i++){
    const s=1+.058*Math.sin(2*PI*(i%25)*10/24);
    vertices.setXYZ(i,vertices.getX(i)*s,vertices.getY(i)*s,vertices.getZ(i)*s);
  }
  ruff.computeVertexNormals();
  trim.add(ruff,fur,0,.008,.11,1,.99,1);
  trim.box(coal,0,.019,.166,.203,.043,.012);
  for(const side of [-1,1]){
    trim.roll(brass,side*.058,.02,.172,.051,.025,.046,PI/2);
    trim.roll(0x142a3c,side*.058,.02,.188,.041,.013,.034,PI/2);
    trim.box(0xb1edfe,side*.058-.009,.028,.196,.011,.037,.005,0,0,-.45);
  }
  trim.box(brass,0,.103,.177,.028,.032,.012,0,0,PI/4);
  const goggles=trim.finish('goggles');
  const knit=kit();
  knit.coat(0xffffff,0,.116,-.016,[[.182,-.015],[.192,.017],[.166,.062],[.084,.101],[.008,.129]],1);
  knit.roll(0xa58b82,0,.115,-.016,.196,.047,.197);
  knit.roll(0xffddac,0,.139,-.016,.19,.013,.193);
  knit.ball(0xfffaff,.015,.248,-.048,.059,.057,.059);
  const hat=knit.finish('knit-cap');
  const step=kit();
  step.coat(0x29354b,0,0,0,[[.053,0],[.063,.52],[.075,1]],1,8);
  const leg=step.finish('legs',2);
  const shoe=kit();
  shoe.box(coal,0,.013,.026,.119,.026,.17);
  shoe.ball(boot,0,.048,.034,.064,.046,.09);
  shoe.roll(0x5f3a28,0,.084,-.007,.061,.112,.064);
  shoe.roll(0xd1b58c,0,.133,-.007,.065,.025,.068);
  const boots=shoe.finish('boots',2);
  const quilt=kit();
  quilt.coat(0xffffff,0,0,0,[[.044,0],[.069,.17],[.074,.7],[.063,.94],[.04,1]],1,8);
  const sleeve=quilt.finish('sleeve',4);
  const hand=kit();
  hand.ball(boot,0,0,0,.055,.057,.054);
  hand.roll(fur,0,.057,0,.057,.038,.055);
  const mitt=hand.finish('mittens',2);

  const tool=kit();
  tool.roll(0xb36a32,0,.5,0,.016,1,.016);
  tool.roll(0x542d1b,0,.1,0,.019,.2,.019);
  const shaft=tool.finish('haft');
  const steel=kit();
  const edge=new T.Shape();
  edge.moveTo(-.042,-.036);edge.lineTo(.01,-.036);edge.lineTo(.117,-.094);
  edge.quadraticCurveTo(.145,-.012,.134,.063);
  edge.lineTo(.01,.04);edge.lineTo(-.042,.04);edge.closePath();
  steel.add(new T.ExtrudeGeometry(edge,{depth:.033,bevelEnabled:false}).translate(0,0,-.0165),0xb3c4d2,0,0,0,1,1,1,0,-PI/2);
  steel.box(iron,0,0,0,.058,.079,.076);
  const blade=steel.finish('blade',2);
  const service=kit();
  service.box(0xb92127,0,-.089,0,.159,.114,.11);
  for(const z of [-.059,.059]){
    service.box(fur,0,-.088,z,.082,.024,.011);
    service.box(fur,0,-.088,z,.024,.082,.011);
  }
  service.box(coal,0,-.022,0,.077,.031,.021);
  const medical=service.finish('first-aid');
  const casing=kit();
  casing.roll(iron,0,-.02,0,.041,.044,.041);
  casing.roll(brass,0,-.047,0,.066,.022,.066);
  casing.roll(iron,0,-.15,0,.063,.026,.063);
  for(const side of [-1,1])casing.box(boot,.052*side,-.097,0,.013,.1,.013);
  casing.roll(0xffc344,0,-.097,0,.052,.095,.052);
  casing.roll(0xfff4a1,0,-.097,0,.054,.055,.054);
  const lantern=casing.finish('oil-lantern',1,lit);

  const n=32,pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const d=((i+.5)*2/n-1)**2+((j+.5)*2/n-1)**2;
    pixels.set([255,255,255,Math.round(203*Math.max(0,1-d)**2)],4*(i+n*j));
  }
  const map=new T.DataTexture(pixels,n,n);
  map.magFilter=map.minFilter=T.LinearFilter;
  map.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({map,transparent:true,color:0x10172b,depthWrite:false});
  const shadow=batchesFor('contact',new T.PlaneGeometry(.85,.56).rotateX(-PI/2),1,shade);
  shadow.renderOrder=-1;

  function socketAt(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    q.setFromEuler(rot.set(rx,ry,rz,'YXZ'));
    return socket.compose(at.set(x,y,z),q,scale.set(sx,sy,sz));
  }
  function batch(part,matrix,tone=plain){
    const index=part.count++;
    m.multiplyMatrices(root,matrix);
    part.setMatrixAt(index,m);
    part.setColorAt(index,tone);
  }
  // Stretched bones connect the wrist and boot targets. The mitten always
  // shares its wrist socket with the tool pivot, even during a downswing.
  function bone(part,x,y,z,x1,y1,z1,tone,width=1){
    direction.set(x1-x,y1-y,z1-z);
    const d=direction.length();
    q.setFromUnitVectors(up,direction.normalize());
    local.compose(at.set(x,y,z),q,scale.set(width,d,width));
    batch(part,local,tone);
  }
  function arm(side,shoulderY,shoulderZ,x,y,z){
    const ex=side*.224+.23*(x-side*.22);
    const ey=(shoulderY+y)*.5-.06;
    const ez=(shoulderZ+z)*.5-.044;
    bone(sleeve,ex,ey-.02,ez,side*.134,shoulderY,shoulderZ,tint);
    bone(sleeve,x,y,z,ex,ey+.025,ez,tint,.9);
    batch(mitt,local);
  }
  function handTool(action,x,y,z,pitch){
    const base=action==='cook'?.08:.115,reach=action==='hunt'?.57:.375;
    const s=sin(pitch),c=cos(pitch);
    batch(shaft,socketAt(x,y-c*base,z-s*base,pitch,0,0,1,base+reach,1));
    const tipY=y+c*reach,tipZ=z+s*reach;
    if(action==='mine'){
      for(let j=0;j<2;j++)batch(blade,socketAt(x,tipY,tipZ,pitch,PI*j+.75,0,.72,.43,1.43));
    }else if(action==='fell'){
      batch(blade,socketAt(x,tipY,tipZ,pitch,.78,0,.95,1,1));
    }else if(action==='hunt'){
      batch(blade,socketAt(x,tipY,tipZ,pitch-PI/2,0,0,.8,.36,1.13));
    }else if(action==='build'){
      batch(blade,socketAt(x,tipY,tipZ,pitch,.69,0,1.65,.78,.8));
    }else{
      // Ladle or stoker's shovel.
      const size=action==='cook'?.75:1.4;
      batch(blade,socketAt(x,tipY,tipZ,pitch-PI/2,0,PI/2,size,size,.74));
    }
  }

  const paths=new Map();
  const assignment={forest:'fell',lake:'hunt',mine:'mine',hearth:'stoke',kitchen:'cook',lodge:'rest',tower:'rescue',clinic:'tend'};
  let drawId=0;
  function pose(a,time){
    const {n,x,z,k,walking,heading=0,cold=0}=a;
    const action=a.action?.includes('build')||a.action==='insulate'?'build':assignment[a.place]||a.action;
    const phase=n*2.39996;
    const chill=Math.max(0,Math.min(1,(cold-55)/45));
    let path=paths.get(n);
    if(!path){path={x,z,t:.25};paths.set(n,path)}
    // A completed upgrade is a single hammer motion, not an ongoing shift.
    if(path.action!==action||path.at!==a.at||walking)path.change=time;
    path.action=action;path.at=a.at;
    const building=action==='build'&&time-path.change<1.85;
    const equipped=a.working||building;
    const work=equipped&&!walking&&action!=='rest'&&action!=='idle';
    const swing=action==='mine'||action==='fell'||action==='build';
    const breath=sin(time*2.7+phase);
    const shiver=chill*sin(time*31+phase);
    const cycle=building?(time-path.change)/1.85:(time*(action==='mine'?.66:.54)+phase)%1;
    // Gradual lift, fast release, brief hold and eased recovery.
    const wind=Math.max(0,Math.min(1,(cycle-.1)/.4));
    const release=Math.max(0,Math.min(1,(cycle-.5)/.13));
    const hit=work&&swing?release*release*(3-2*release):0;
    const recoil=Math.min(1,(1-cycle)/.37);
    const stroke=work&&swing?(-.5+.5*cos(PI*wind))*(1-hit)+hit*recoil:0;
    // Half the cycle is load-bearing. Slide that boot backwards exactly
    // as far as the worker advanced, without inventing steps during a pause.
    const distance=Math.hypot(x-path.x,z-path.z);
    path.t=walking&&distance<k?(path.t+distance/(.52*k))%1:.25;
    path.x=x;path.z=z;path.last=drawId;
    const stride=walking?cos(2*PI*path.t):0;
    const hip=.335+(walking?.018*Math.abs(stride):.006*breath)-.036*chill-.024*Math.max(0,stroke);
    root.copy(socketAt(x,0,z,0,heading,0,k,k,k));
    tint.copy(wool[(n*7)%wool.length]).lerp(frost,chill*.46);
    faceTint.copy(skin[(n*5)%skin.length]).lerp(pale,chill*.48);
    batch(shadow,socketAt(0,.002,0));
    for(let i=0;i<2;i++){
      const t=(path.t+.5*i)%1,side=i*2-1;
      const progress=(t-.5)*2;
      const recovery=2*progress*progress*(3-2*progress)-progress;
      const depth=walking?(t<.5?.13-.52*t:-.13+.26*recovery):.024*side;
      const lift=walking&&t>.5?.074*sin(progress*PI)**1.5:0;
      const spread=side*(walking?.076:.09);
      batch(boots,socketAt(spread,lift,depth));
      bone(leg,spread,.084+lift,depth,side*.068,hip+.012,0);
    }
    const lean=.055+.18*chill+.11*stride*stride+.18*stroke+.02*shiver;
    const tilt=-.055*stride+.019*shiver;
    const shoulderZ=.25*sin(lean);
    batch(body,socketAt(0,hip,0,lean,0,tilt),tint);
    batch(pack,socket);
    const shoulderY=hip+.254;
    const gaze=walking?0:.24*sin(phase+time*.83);
    batch(face,socketAt(-.32*tilt,hip+.448,shoulderZ+.02,-.39+.65*lean+.032*breath,gaze,tilt),faceTint);
    batch(hood,socket,tint);
    batch(goggles,socket);
    if(n%3===0)batch(hat,socket,wool[(n+2)%wool.length]);
    const study=sin(time*3.5+phase);
    let hx=.23,hy=hip+.064,hz=shoulderZ+.086-.119*stride;
    let pitch=.36;
    if(work&&swing){
      // The longer pick needs more wrist clearance at full extension.
      const clearance=action==='mine'?.396:action==='fell'?.373:.35;
      hx=.221;hy=Math.max(clearance,hip+.16-.176*stroke);hz=shoulderZ+.23+.062*stroke;
      pitch=1.09+stroke*1.10;
    }else if(work&&action==='cook'){
      hx=.185+.08*study;hy=hip+.165;hz=.27+.043*cos(time*3.5+phase);
      pitch=2.62+.12*study;
    }else if(work&&(action==='hunt'||action==='stoke')){
      hx=.195;hy=hip+.114+.037*study;hz=.24+.083*study;
      pitch=(action==='hunt'?1.53:2.1)+.18*study;
    }else if(work&&action==='rescue'){
      hx=.33;hy=hip+.351+.056*study;hz=.156;
    }else if(work){
      hy=hip+.124+.05*study;hz=.18;
    }
    arm(1,shoulderY,shoulderZ,hx,hy,hz);
    arm(-1,shoulderY,shoulderZ,-.215,hip+.064+(work?.066+.04*study:0),shoulderZ+.088+.14*stride+(work?.11:0));
    if(action==='tend'&&equipped){
      batch(medical,socketAt(hx,hy,hz,.16*stride));
    }else if(!equipped||action==='rest'||action==='rescue'||!action){
      batch(lantern,socketAt(hx,hy,hz,.28*stride));
    }else handTool(action,hx,hy,hz,pitch);
  }
  return {
    draw(actors,time){
      drawId++;
      for(const b of batches)b.count=0;
      for(let i=0;i<Math.min(actors.length,max);i++)pose(actors[i],time);
      for(const [id,path] of paths)if(path.last!==drawId)paths.delete(id);
      for(const b of batches){
        b.visible=b.count>0;
        if(!b.visible)continue;
        b.instanceMatrix.needsUpdate=true;
        b.instanceColor.needsUpdate=true;
      }
    },
    destroy(){
      paths.clear();
      for(const b of batches){scene.remove(b);b.geometry.dispose();b.dispose()}
      material.dispose();lit.dispose();shade.dispose();map.dispose();
    }
  };
}
