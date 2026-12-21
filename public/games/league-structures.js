// A common stone course, bronze leaf and crystal motif ties both citadels
// to their towers. All local meshes stand on y=0. The map owns k and x/z.
export function leagueStructures(T,scene){
  const {sin,cos,PI}=Math,tau=2*PI;
  const metal=new T.MeshStandardMaterial({vertexColors:true,roughness:.6,metalness:.16,side:T.DoubleSide});
  const lit=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false,side:T.DoubleSide});
  const gold=0xf2ad39,brass=0xa55921,shine=0xffe298,dark=0x192235,steel=0x485976,stone=0x637892,edge=0xa5baca;
  const fire=[0x8f0736,0xe91338,0xff394c,0xff995c,0xffedd5],ice=[0x1835bb,0x0080ed,0x20cdfc,0x86f7ff,0xedffff];
  const batches=[];
  function batch(name,g,material=metal){
    const b=new T.InstancedMesh(g,material,32);
    b.name='grove-'+name;b.frustumCulled=false;b.count=0;
    b.setColorAt(0,new T.Color(0xffffff));
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(b);batches.push(b);
    return b;
  }

  // Swept sections with varying radii make the tree roots, curving horns,
  // tapered claws and splayed tail feathers. Colour is baked per facet.
  function kit(){
    const pos=[],rgb=[],color=new T.Color();
    function tri(a,b,c,paint){
      for(const p of [a,b,c]){
        color.set(paint);pos.push(p.x,p.y,p.z);rgb.push(color.r,color.g,color.b);
      }
    }
    function sweep(palette,rows,n=7,yaw=0){
      const pts=rows.map(([x,y,z])=>new T.Vector3(x*cos(yaw)+z*sin(yaw),y,z*cos(yaw)-x*sin(yaw)));
      let ring,side=new T.Vector3(cos(yaw),0,-sin(yaw));
      for(let j=0;j<pts.length;j++){
        const fwd=pts[Math.min(j+1,pts.length-1)].clone().sub(pts[Math.max(0,j-1)]).normalize();
        if(Math.abs(fwd.dot(side))>.97)side.set(0,0,1);
        const depth=new T.Vector3().crossVectors(side,fwd).normalize();
        side.crossVectors(fwd,depth).normalize();
        const w=rows[j][3],d=rows[j][4]??w;
        const next=[];
        for(let i=0;i<n;i++){
          const a=tau*i/n;
          next.push(pts[j].clone().addScaledVector(side,sin(a)*w).addScaledVector(depth,cos(a)*d));
        }
        if(ring)for(let i=0;i<n;i++){
          const k=(i+1)%n;
          const tone=typeof palette==='function'?palette(j,i):Array.isArray(palette)?palette[(j-1)%palette.length]:palette;
          if(rows[j-1][3])tri(ring[i],ring[k],next[i],tone);
          if(w)tri(ring[k],next[k],next[i],tone);
        }
        ring=next;
      }
    }
    function lathe(colors,rows,n=12,x=0,z=0){
      sweep(colors,rows.map(([y,r])=>[x,y,z,r]),n);
    }
    function rock(hue,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      const g=new T.DodecahedronGeometry(1,0);
      g.scale(w,h,d).rotateX(rx).rotateZ(rz).rotateY(ry).translate(x,y,z);
      const p=g.attributes.position;
      for(let i=0;i<p.count;i+=3)tri(...[0,1,2].map(o=>new T.Vector3().fromBufferAttribute(p,i+o)),hue);
      g.dispose();
    }
    function finish(name,mat=metal){
      const g=new T.BufferGeometry();
      g.setAttribute('position',new T.Float32BufferAttribute(pos,3));
      g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
      g.computeVertexNormals();
      return batch(name,g,mat);
    }
    return {sweep,lathe,rock,finish};
  }
  const foot=kit();
  foot.lathe([dark,stone,edge,steel,brass,gold,shine,steel,stone,dark],[
    [0,.67],[.044,.67],[.072,.654],[.082,.622],[.108,.612],[.116,.625],[.145,.628],[.154,.6],[.191,.544],[.202,.506],[.203,0]],16);
  for(let i=0;i<12;i++){
    const a=tau*i/12;
    foot.sweep([i%2?steel:stone,edge,steel],[[0,.005,.618,.121,.088],[0,.116,.601,.106,.081],[0,.164,.563,.079,.071],[0,.191,.543,.012]],5,a);
    foot.sweep([brass,gold,shine],[[0,.133,.684,0],[0,.164,.649,.043],[0,.194,.571,.034],[0,.209,.44,0]],4,a);
  }
  const pedestal=foot.finish('dais');
  const fort=kit();
  fort.lathe([gold,dark,steel,edge,brass,gold,dark],[
    [.19,.39],[.216,.446],[.276,.401],[.361,.414],[.385,.437],[.419,.431],[.441,.392],[.446,0]],16);
  for(let i=0;i<8;i++){
    const angle=i*PI/4,h=i%2?.74:.576;
    fort.sweep([steel,stone,brass,gold,shine],[
      [0,.183,.49,.118],[0,.278,.511,.087],[0,h-.189,.509,.067],[0,h-.123,.514,.088],[0,h-.103,.511,.069],[0,h,.482,0]],6,angle);
    for(const sign of [-1,1])fort.sweep([brass,gold,shine],[
      [0,.235,.534,.039],[.111*sign,.292,.496,.036],[.166*sign,.314,.464,.027],[.207*sign,.427,.454,0]],5,angle);
  }
  const castle=fort.finish('citadel');
  const trunk=kit();
  trunk.lathe([brass,dark,steel,stone,dark,brass,gold,shine,steel],[
    [.082,.277],[.152,.254],[.214,.2],[.367,.153],[.581,.159],[.682,.184],[.712,.236],[.774,.23],[.801,.211],[.805,0]],10);
  for(let i=0;i<5;i++){
    const a=tau*i/5;
    trunk.sweep([0x573123,0x915328,brass,gold,brass,gold,shine],[
      [.01,.028,.336,.055],[.028,.163,.256,.071],[.052,.352,.162,.061],[.129,.489,.103,.045],
      [.229,.62,.078,.059],[.261,.8,.11,.071],[.26,.931,.076,.037],[.175,1.099,.061,0]],6,a);
    trunk.sweep([brass,gold,shine],[
      [.204,.652,.086,.053],[.231,.739,.169,.065],[.19,.827,.223,.049],[.121,.909,.244,0]],5,a);
    trunk.sweep([gold,shine,brass],[
      [-.034,.194,.249,0],[-.052,.262,.204,.023],[-.094,.486,.156,.023],[.013,.65,.167,0]],5,a);
  }
  const tower=trunk.finish('spiral-oak');
  const ruinKit=kit();
  for(let i=0;i<13;i++){
    const a=tau*i/13,d=.4*(.71+.29*cos(i*7));
    ruinKit.rock([steel,stone,dark,brass][i%4],d*cos(a),.182,d*sin(a),.149,.121+.087*cos(i*13),.167,.4,a,.43*i);
  }
  const ruins=ruinKit.finish('ruins');
  const gems=[fire,ice].map((palette,n)=>{
    const crystal=kit(),bands=kit(),sigils=kit();
    crystal.lathe((j,i)=>palette[[[1,2,0,2,0,1],[2,1,2,3,1,2],[3,4,2,3,2,1]][j-1][i]],
      [[-.474,0],[-.064,.244],[.111,.218],[.477,0]],6);
    for(let i=0;i<6;i++){
      crystal.sweep([palette[3],palette[4],palette[3]],[
        [0,-.474,0,0],[0,-.065,.246,.013],[0,.112,.222,.016],[0,.476,0,0]],4,tau*i/6);
      bands.sweep([palette[0],palette[2],palette[4]],[
        [0,.194,.516,0],[0,.305,.571,.05],[0,.384,.554,.048],[0,.546,.525,0]],5,tau*i/6);
    }
    bands.lathe([palette[0],palette[2]],[[.446,.178],[.448,.155],[.45,.133]],12);
    bands.lathe([palette[1],palette[3],palette[2],palette[0]],[[.443,.399],[.449,.388],[.45,.37],[.451,.354],[.454,.337]],16);
    for(let i=0;i<5;i++){
      sigils.sweep([palette[1],palette[3],palette[2]],[
        [-.066,.246,.202,0],[-.075,.417,.156,.041],[-.062,.489,.151,.041],[-.018,.632,.173,0]],5,tau*i/5);
    }
    sigils.lathe([palette[1],palette[3]],[[.8,.19],[.817,.171],[.818,0]],12);
    return {heart:crystal.finish('heart'+n,lit),bands:bands.finish('bands'+n,lit),sigils:sigils.finish('runes'+n,lit)};
  });

  // Wardens at the three jungle clearings. Each has its own horn profile,
  // palette and paired animated wings or stone shoulders.
  const animals=[
    [0x591c27,0xdf4118,0xff9226,0xffe442],
    [0x183b40,0x287a64,0x96bd39,0x6dffd3],
    [0x251e4f,0x7141b3,0xda57c5,0xff75f8]
  ].map(([base,scale,accent,light],i)=>{
    const body=kit(),wing=kit(),face=kit();
    const horns=i===1;
    body.rock(base,0,.338,-.049,.304,.288,.414);
    body.rock(scale,0,.51,-.037,.298,.213,.355);
    body.rock(scale,0,.525,.215,.282,.227,.261);
    body.rock(base,0,.411,.415,.193,.12,.156);
    body.rock(accent,0,.675,.211,.109,.117,.136);
    for(const s of [-1,1]){
      body.rock(base,.22*s,.144,.166,.143,.156,.215);
      for(let j=0;j<3;j++)body.sweep([brass,0xffe7bf],[
        [s*(.132+j*.076),.121,.23,.044],[s*(.134+j*.076),.067,.329,.046],[s*(.13+j*.083),.023,.446,0]],5);
      body.sweep([base,brass,shine,0xfff5c8],[
        [s*.124,.573,.177,.095],[s*.261,.645,.094,.104],[s*.3,.762,.04,.074],
        [s*(horns?.331:.276),.85,-.046,.05],[s*(horns?.272:.175),.974,-.107,0]],6);
      if(horns)body.sweep([gold,shine],[
        [s*.301,.773,.023,.043],[s*.405,.861,.041,.043],[s*.442,.954,-.023,0]],5);
      body.rock(base,s*.117,.566,.405,.115,.083,.041,-.28,s*.331,s*.39);
      face.rock(light,s*.119,.561,.432,.079,.033,.026,-.35,s*.386,s*.39);
      body.sweep([gold,shine],[
        [s*.121,.353,.487,.034],[s*.129,.398,.538,.031],[s*.142,.468,.548,0]],5);
      body.sweep([scale,accent],[
        [s*.089,.629,.267,.067],[s*.209,.694,.287,.057],[s*.313,.74,.226,0]],5);
    }
    for(let j=0;j<4;j++){
      const z=-.076-.092*j;
      body.sweep([base,accent,light],[[0,.551-.052*j,z,.063],[0,.66-.051*j,z-.054,.078],
        [0,.686-.055*j,z-.081,.057],[0,.753-.04*j,z-.213,0]],5);
    }
    if(horns){
      wing.rock(base,.24,.037,0,.212,.221,.193);
      wing.rock(accent,.257,.126,0,.202,.129,.201);
      wing.rock(scale,.248,-.08,.084,.163,.138,.143);
    }else{
      for(let j=0;j<4;j++)wing.sweep([base,scale,accent],[
        [.052,.04,-.044,.068],[.191,.174-j*.042,-.079,.096],[.341,.271-j*.066,-.144,.101],
        [.496-.038*j,.374-j*.135,-.317,0]],5);
      wing.sweep([gold,shine],[[.11,.189,-.039,.042],[.264,.323,-.124,.034],[.496,.374,-.314,0]],5);
    }
    return {body:body.finish('beast'+i),wing:wing.finish('wing'+i),eyes:face.finish('eyes'+i,lit)};
  });
  const size=48,data=new Uint8Array(size*size*4);
  for(let x=0;x<size;x++)for(let y=0;y<size;y++){
    const d=((x+.5)*2/size-1)**2+((y+.5)*2/size-1)**2;
    data.set([255,255,255,Math.round(220*Math.min(1,Math.max(0,1-d)*1.5)**2)],4*(x+y*size));
  }
  const map=new T.DataTexture(data,size,size);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,color:0x111423});
  const contact=batch('shadow',new T.PlaneGeometry(1,1).rotateX(-PI/2),shade);
  contact.renderOrder=-2;
  const root=new T.Matrix4(),m=new T.Matrix4(),pose=new T.Matrix4();
  const v=new T.Vector3(),extent=new T.Vector3(),e=new T.Euler(),q=new T.Quaternion(),tone=new T.Color();
  function put(mesh,size=1,x=0,y=0,z=0,pitch=0,yaw=0,roll=0){
    q.setFromEuler(e.set(pitch,yaw,roll,'YXZ'));
    pose.compose(v.set(x,y,z),q,extent.setScalar(size));
    const j=mesh.count++;
    mesh.setMatrixAt(j,m.multiplyMatrices(root,pose));
    mesh.setColorAt(j,tone);
  }
  function draw(list,t){
    for(const b of batches)b.count=0;
    for(const obj of list){
      const {x,z,k,team=0,lane=0,type,hp,hit=0}=obj;
      root.makeScale(k,k,k);root.setPosition(x,0,z);
      const camp=type==='camp',big=type==='core',active=hp>0;
      tone.setScalar(1);
      put(contact,big?2.06:camp?1.37:1.088,0,.001,.046);
      const pulse=Math.min(1,Math.max(0,hit));
      tone.setScalar(1+1.34*pulse);
      const clock=t*2.7+lane*2.35+team;
      if(camp&&active){
        const beast=animals[lane];
        const body=.017*sin(clock)+.052*pulse,bow=-.116+.066*cos(clock)-.217*pulse;
        const face=.19*sin(clock*.56);
        put(beast.body,1,0,body,0,bow,face);
        put(beast.eyes,1,0,body,0,bow,face);
        for(let i=0;i<2;i++){
          const side=1-2*i;
          put(beast.wing,1,.123*side,.398+body,-.075,.06*side,face+(lane===1?PI:PI-1.01)*i,.19*sin(clock*1.65)+.181*pulse);
        }
        continue;
      }
      const scale=big?1:camp?.655:.513;
      put(pedestal,scale);
      if(!active){put(ruins,scale);continue}
      const g=gems[team];
      if(big){put(castle);put(g.bands,1,0,0,0,0,t*.19)}
      else {put(tower);put(g.sigils)}
      const float=1.062+.041*sin(clock)+.047*pulse;
      put(g.heart,(big?1.19:.71)*(1+.066*sin(clock)+.16*pulse),0,float,0,0,t*.92+lane);
    }
    for(const b of batches){
      b.visible=b.count>0;
      if(!b.visible)continue;
      b.instanceMatrix.needsUpdate=true;b.instanceColor.needsUpdate=true;
    }
  }
  return {draw,destroy(){
    for(const b of batches){scene.remove(b);b.geometry.dispose();b.dispose()}
    for(const material of [metal,lit,shade,map])material.dispose();
  }};
}
