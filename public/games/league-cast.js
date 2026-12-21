// One orthographic, instanced puppet rig shared by every formation. World
// units run from the planted sole (0) to the crest (~1), +Z is forward.
// Only foot phase is historical. Lyv owns position, attack and rank.
export function leagueCast(T,scene){
  const {sin,cos,PI}=Math;
  const color=h=>new T.Color(h);
  const none=0x17182a,iron=0x344264,steel=0x8baad6,ivory=0xffebbe,white=0xffffff;
  const chestnut=0x643028,gold=0xffb630,bronze=0x945325,copper=0xdf8540;
  const banners=[color(0xff1b39),color(0x1274ff)],runes=[color(0xffb634),color(0x75f9ff)];
  const alloy=new T.MeshStandardMaterial({vertexColors:true,roughness:.51,metalness:.17});
  const wool=new T.MeshStandardMaterial({vertexColors:true,roughness:.89});
  const silk=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.82});
  const glow=new T.MeshBasicMaterial({vertexColors:true,toneMapped:false});
  const draws=[],whiteLight=color(white),flash=color(white),cloth=color(white),spark=color(white);
  const rotation=new T.Quaternion(),angles=new T.Euler(),place=new T.Vector3(),size=new T.Vector3();
  const up=new T.Vector3(0,1,0),offset=new T.Vector3();
  const local=new T.Matrix4(),root=new T.Matrix4(),world=new T.Matrix4();
  const maxActors=192;
  function batch(name,geo,mult=1,material=alloy){
    const b=new T.InstancedMesh(geo,material,mult*maxActors);
    b.name=name;b.frustumCulled=false;
    b.setColorAt(0,whiteLight);
    b.instanceColor.setUsage(T.DynamicDrawUsage);
    b.instanceMatrix.setUsage(T.DynamicDrawUsage);
    b.count=0;b.visible=false;
    draws.push(b);scene.add(b);
    return b;
  }
  function socket(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
    rotation.setFromEuler(angles.set(rx,ry,rz,'YXZ'));
    return local.compose(place.set(x,y,z),rotation,size.set(sx,sy,sz));
  }
  // Build faceted armour and textile folds from cross-sections. A row
  // holds height, two radii, then optional offsets in depth and width.
  function kit(){
    const points=[],colors=[],indices=[],v=new T.Vector3();
    function vertex(x,y,z,tint){
      v.set(x,y,z).applyMatrix4(local);
      points.push(v.x,v.y,v.z);
      colors.push(tint.r,tint.g,tint.b);
    }
    function profile(paint,rows,segments=8,x=0,y=0,z=0,rx=0,ry=0,rz=0){
      socket(x,y,z,rx,ry,rz);
      for(let j=0;j<rows.length-1;j++){
        const tint=color(Array.isArray(paint)?paint[j]:paint);
        const start=points.length/3;
        for(const [h,w,d=w,depth=0,shift=0] of [rows[j],rows[j+1]]){
          for(let i=0;i<segments;i++){
            const angle=(i+.5)*2*PI/segments;
            vertex(shift+w*sin(angle),h,depth+d*cos(angle),tint);
          }
        }
        for(let i=0;i<segments;i++){
          const a=start+i,b=start+(i+1)%segments;
          if(rows[j][1])indices.push(a,b,a+segments);
          if(rows[j+1][1])indices.push(b,b+segments,a+segments);
        }
      }
    }
    function band(c,x,y,z,w,h,d,rx=0,ry=0,rz=0,n=6){
      profile(c,[[-h/2,0],[-h/2,w,d],[h/2,w,d],[h/2,0]],n,x,y,z,rx,ry,rz);
    }
    function gem(c,x,y,z,w,h,d,rx=0,ry=0,rz=0){
      profile(c,[[-h,0],[0,w,d],[h,0]],5,x,y,z,rx,ry,rz);
    }
    function finish(name,mult,material){
      const geo=new T.BufferGeometry();
      geo.setAttribute('position',new T.Float32BufferAttribute(points,3));
      geo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      geo.setIndex(indices);
      geo.computeVertexNormals();
      return batch(name,geo,mult,material);
    }
    return {profile,band,gem,finish};
  }

  const cuirass=kit();
  cuirass.profile([none,iron,none,chestnut,gold,steel,iron],
    [[-.052,0],[-.052,.202,.137],[.056,.15,.113],[.066,.156,.12],[.111,.157,.12],[.137,.181,.135],[.25,.211,.14],[.286,.105,.09]],9);
  cuirass.gem(gold,0,.086,.12,.046,.047,.021);
  cuirass.gem(ivory,0,.202,.127,.068,.082,.024);
  const torso=cuirass.finish('cuirass');
  const plating=kit();
  for(const side of [-1,1]){
    plating.profile([bronze,gold,0xfffac7,steel,iron],
      [[-.082,.079,.083],[-.054,.137,.138],[-.023,.139,.14],[0,.14,.133],[.064,.101,.103],[.088,.037,.066]],8,.211*side,.236,0,0,0,-.2*side);
  }
  const pauldrons=plating.finish('pauldrons');
  // Pleat both the cloth and its embroidery across the same shoulders.
  // The folds catch alternating cold and warm light on a retreat.
  function mantle(){
    const p=[],c=[],ix=[];
    const columns=12;
    const hem=[0,.36,.68,.94,1];
    for(let j=0;j<hem.length;j++)for(let i=0;i<=columns;i++){
      const t=hem[j],u=2*i/columns-1;
      const fall=.46*t+.082*t*t*(1-Math.abs(u))+.035*t*t*(i%2);
      p.push(u*(.191+t*.128),-fall,.066*u*u-.046-t*(.166+.055*(i%2)+.08*(1-u*u)));
      const n=(i%2?.99:.65)*(j===3?.7:j===4?.31:1);
      c.push(n,n,n);
      if(i<columns&&j<hem.length-1){
        const a=i+j*(columns+1),b=a+columns+1;
        ix.push(a,a+1,b,b,a+1,b+1);
      }
    }
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('color',new T.Float32BufferAttribute(c,3));
    g.setIndex(ix);g.computeVertexNormals();
    return batch('mantle',g,1,silk);
  }
  const cape=mantle();
  const capeKit=kit();
  // The golden trim follows the jagged hem.
  for(const side of [-1,1]){
    capeKit.gem(gold,.084*side,-.288,-.238,.018,.133,.027,.531,0,.708*side);
    capeKit.gem(ivory,.073*side,-.368,-.298,.016,.089,.026,.531,0,-.831*side);
  }
  capeKit.gem(gold,0,-.282,-.235,.046,.089,.043,.53);
  const embroidered=capeKit.finish('sun-weave');
  const collarKit=kit();
  collarKit.profile([0x998891,white,white],[[.17,.21,.158,.124],[.214,.238,.17,.124],[.254,.189,.139,.124],[.261,.132,.121,.124]],9,0,-.198);
  const collar=collarKit.finish('collar',1,wool);

  const sleeve=kit();
  sleeve.profile([iron,steel,none],[[0,.06],[.25,.081],[.39,.084],[1,.065]],6);
  const arm=sleeve.finish('arms',4);
  const glove=kit();
  glove.profile([iron,none,bronze,gold],[[0,0],[.016,.074,.079],[.104,.072,.071],[.118,.081,.081],[.148,.08,.08]],6,0,-.066,0);
  const hand=glove.finish('gloves',2);
  const bootKit=kit();
  bootKit.profile([none,iron,steel,gold],[[0,.081,.129,.021],[.032,.081,.13,.021],[.084,.074,.12,.035],[.122,.064,.07],[.145,.074,.086]],6);
  const boot=bootKit.finish('sabatons',2);
  const legKit=kit();
  legKit.profile([iron,none],[[0,.076],[.46,.077],[1,.069]],6);
  const leg=legKit.finish('greaves',2);
  const helmKit=kit();
  helmKit.profile([0x634a60,0x9e88a1,0xf0e5fa,0xfff0de],
    [[-.22,.149,.137],[-.112,.22,.222],[.065,.239,.239],[.173,.166,.171,-.02],[.214,0,0,-.056]],11);
  helmKit.profile([0x81566d,0xa57c8a],[[.018,.24,.244],[.037,.243,.246],[.051,.24,.242]],11);
  const helm=helmKit.finish('helmet',1,wool);
  const maskKit=kit();
  maskKit.profile([iron,none,none,gold,bronze],
    [[-.167,.11,.069],[-.112,.177,.113],[.019,.189,.127],[.037,.216,.134],[.066,.206,.125],[.089,.128,.088]],9,0,0,.132);
  maskKit.gem(gold,0,.056,.253,.053,.077,.025);
  const mask=maskKit.finish('visor');
  const glintKit=kit();
  for(const side of [-1,1])glintKit.gem(white,.075*side,-.046,.244,.043,.055,.025,0,.3*side,-.3*side);
  const eyes=glintKit.finish('eyes',1,glow);
  const ornament=kit();
  for(const side of [-1,1]){
    ornament.profile([bronze,gold,ivory],[[0,.057,.089],[.084,.042,.086],[.114,.037,.069],[.177,0,0,-.075]],5,.182*side,.04,-.008,-.26,0,-.49*side);
  }
  const laurel=ornament.finish('golden-laurel');
  const star=kit();
  star.gem(0xffea7b,0,.139,.201,.064,.085,.041,-.36);
  const starGem=star.finish('brow-fire',1,glow);

  // Role silhouettes are visible above the cape from either direction.
  const crests={},weapons={},offhands={},jewels={};
  const plume=kit();
  plume.profile([bronze,gold,ivory,gold,copper],
    [[.069,.064,.18],[.17,.066,.213],[.243,.101,.223,-.054],[.277,.086,.191,-.102],[.263,.061,.161,-.209],[.148,0,0,-.414]],7);
  crests.lancer=plume.finish('dawn-plume');
  const spear=kit();
  spear.profile([bronze,chestnut,gold,bronze,gold],[
    [-.33,0],[-.292,.036],[-.239,.038],[.401,.027],[.436,.059],[.501,.052]],6);
  spear.profile([gold,steel,ivory],[[.424,0],[.514,.122,.035],[.622,.083,.052],[.82,0]],6);
  for(const s of [-1,1])spear.gem(gold,s*.093,.516,0,.043,.119,.062,0,0,-.62*s);
  weapons.lancer=spear.finish('halberd');
  const lanceGem=kit();
  lanceGem.gem(white,0,.59,0,.044,.136,.069);
  jewels.lancer=lanceGem.finish('sunstone',1,glow);

  const feather=kit();
  feather.profile([gold,0x52cea2,ivory],[[0,.036,.032],[.119,.052,.118],[.246,.048,.093],[.39,0,0,-.111]],5,-.141,.092,-.018,-.62,0,.74);
  feather.profile([bronze,gold],[[.067,.226,.19],[.085,.239,.19],[.105,.218,.17]],9);
  crests.ranger=feather.finish('kingfisher');
  const bow=kit();
  for(const dir of [0,PI]){
    bow.profile([chestnut,gold,copper,ivory,gold],[
      [0,.015,.025],[.091,.04,.041],[.158,.035,.046,.004],[.271,.029,.042,-.057],[.347,.017,.026,-.135],[.405,0,0,-.115]],6,0,0,0,0,0,dir);
  }
  weapons.ranger=bow.finish('recurve');
  const cord=kit();
  cord.profile(white,[[0,.008],[1,.008]],4);
  const string=cord.finish('bowstring',2,glow);
  const dartKit=kit();
  dartKit.profile([ivory,gold,white],[[0,.014],[.381,.014],[.412,.044,.032],[.556,0]],5,0,0,0,PI/2);
  const dart=dartKit.finish('arrow',1,glow);

  const tricorn=kit();
  tricorn.profile([bronze,gold,iron,bronze,copper,gold,iron],[
    [.035,.171,.18],[.064,.325,.288],[.091,.309,.287],[.108,.19,.177],[.135,.178,.169],[.178,.152,.14],[.238,.114,.096,-.05,.034],[.308,0,0,-.199,.128]],9,0,0,0,.18,0,-.11);
  crests.artificer=tricorn.finish('star-hat');
  const cannon=kit();
  cannon.profile([none,bronze,copper,gold,iron,bronze,gold,iron,none],[
    [-.143,0],[-.121,.101],[-.069,.122],[.099,.128],[.131,.137],[.249,.099],[.314,.132],[.417,.157],[.445,.139],[.442,0]],8);
  for(const s of [-1,1])cannon.band(steel,s*.10,.069,0,.027,.329,.036);
  weapons.artificer=cannon.finish('bombard');
  const core=kit();core.band(white,0,.449,0,.089,.014,.089);
  jewels.artificer=core.finish('bombard-spark',1,glow);

  const horns=kit();
  for(const s of [-1,1]){
    horns.profile([bronze,gold,ivory],[[0,.097,.082],[.091,.092,.085,0,.051*s],[.169,.06,.061,-.007,.11*s],[.274,0,0,-.062,.097*s]],6,.166*s,0,-.038);
  }
  crests.warden=horns.finish('guard-horns');
  const maul=kit();
  maul.profile([gold,chestnut,gold],[[ -.134,.048],[-.088,.033],[.262,.028],[.359,.066]],6);
  maul.profile([bronze,steel,gold,iron,ivory],[
    [.19,0],[.21,.129,.162],[.24,.139,.192],[.351,.142,.193],[.391,.104,.143],[.406,0]],7);
  weapons.warden=maul.finish('vigil-maul');
  const shield=kit();
  shield.profile([gold,iron,steel,ivory],[[ -.336,0],[-.084,.222,.077],[.146,.235,.08],[.235,.192,.071],[.281,0]],7,0,0,.043);
  shield.gem(gold,0,.029,.115,.181,.226,.063);
  offhands.warden=shield.finish('kite');
  const heraldry=kit();
  heraldry.gem(white,0,.018,.161,.132,.176,.047);
  const badge=heraldry.finish('enamel',1,glow);

  const wings=kit();
  for(const s of [-1,1]){
    for(let i=0;i<3;i++)wings.gem(i?ivory:gold,s*(.195+.041*i),.083+.037*i,.006,.056,.094+.02*i,.086,-.45,0,-.65*s);
  }
  wings.profile([gold,ivory],[[.111,.193],[.162,.172],[.245,0]],8);
  wings.gem(0x119971,0,.235,0,.074,.038,.128);
  crests.medic=wings.finish('mercy-wings');
  const wand=kit();
  wand.profile([gold,ivory,gold],[[ -.32,.021],[ -.249,.026],[.292,.026],[.374,.056]],6);
  for(const s of [-1,1])wand.profile([gold,ivory],[[.316,.031],[.431,.049,.052,0,.108*s],[.548,0,0,0,.107*s]],5);
  weapons.medic=wand.finish('bloom');
  const heal=kit();
  heal.gem(0x67ffd4,0,.473,0,.09,.164,.091);
  heal.gem(white,0,.478,.068,.038,.069,.037);
  jewels.medic=heal.finish('bloom-heart',1,glow);
  const pearl=kit();pearl.gem(0x67ffcf,0,.118,0,.078,.106,.083);
  offhands.medic=pearl.finish('mercy-tear',1,glow);

  const shadeKit=kit();
  shadeKit.profile([none,0x653da0,0xa874ce],[[.088,.22,.224],[.166,.206,.19],[.242,.129,.132,-.081],[.293,0,0,-.322]],8);
  for(const s of [-1,1])shadeKit.gem(0xebb6fa,s*.144,.16,-.003,.073,.161,.064,0,0,-.367*s);
  crests.shade=shadeKit.finish('lynx-ears');
  const sabre=kit();
  sabre.profile([none,gold,0x734294,0xd1bdff,white],[
    [-.082,.031],[.076,.029],[.109,.107,.04],[.189,.064,.04],[.368,.052,.023,0,.025],[.539,0,0,0,.097]],5);
  weapons.shade=offhands.shade=sabre.finish('fang',2);

  // The small marching troops use a light three-part rig and a contact disc.
  const minion=kit();
  minion.profile([0x865972,white,0xe5d4dd,white],[[.16,.289,.236],[.397,.193,.186],[.526,.344,.334],[.801,.28,.296],[1,0,0,-.111]],7);
  const hood=minion.finish('page',1,wool);
  const page=kit();
  page.profile([none,gold],[[.436,.178,.11],[.656,.278,.173],[.714,.238,.146]],7,0,0,.176);
  for(const s of [-1,1])page.gem(ivory,s*.099,.58,.307,.058,.07,.037);
  page.profile([bronze,gold,ivory],[[.06,.035],[.691,.032],[.784,.087,.042],[1.065,0]],5,.328,0,.146,.391);
  page.profile([gold,bronze],[[.625,.316,.327],[.684,.319,.332],[.698,.309,.319]],7);
  const pike=page.finish('page-spear');

  const n=32,pixels=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const r=((i+.5)*2/n-1)**2+((j+.5)*2/n-1)**2;
    pixels.set([255,255,255,Math.round(211*Math.max(0,1-r)**1.8)],4*(i+n*j));
  }
  const disk=new T.DataTexture(pixels,n,n);
  disk.magFilter=disk.minFilter=T.LinearFilter;disk.needsUpdate=true;
  const shade=new T.MeshBasicMaterial({map:disk,transparent:true,color:0x100e24,depthWrite:false});
  const contact=batch('contact',new T.PlaneGeometry(1.19,.835).rotateX(-PI/2),1,shade);
  contact.renderOrder=-1;

  function emit(mesh,tint=flash){
    const index=mesh.count++;
    world.multiplyMatrices(root,local);
    mesh.setMatrixAt(index,world);
    mesh.setColorAt(index,tint);
  }
  function limb(mesh,x,y,z,bx,by,bz,width=1,tint=flash){
    offset.set(bx-x,by-y,bz-z);
    const length=offset.length();
    rotation.setFromUnitVectors(up,offset.normalize());
    local.compose(place.set(x,y,z),rotation,size.set(width,length,width));
    emit(mesh,tint);
  }
  function grip(side,shoulder,lean,x,y,z){
    // Brace the elbow behind the hand. The gauntlet and weapon have the
    // same wrist pivot, even while the arm reaches out on a thrust.
    const ex=side*.288+.27*(x-side*.24);
    const ey=(shoulder+y)*.5-.061,ez=(lean+z)*.5-.044;
    limb(arm,ex,ey-.024,ez,side*.186,shoulder,lean);
    limb(arm,x,y,z,ex,ey+.028,ez);
    emit(hand);
  }
  const paths=new Map();
  const ease=t=>t*t*(3-2*t);
  const clip=n=>Math.min(1,Math.max(0,n));
  const strideLength=.6;
  let frame=0,serial=0;
  function pose(a,time){
    const {id,x,z,k,heading=0,walking,creep,rank=1,team=0}=a;
    let track=paths.get(id);
    if(!track){track={x,z,t:.25,seed:++serial*2.39996};paths.set(id,track)}
    const phase=track.seed;
    const distance=Math.hypot(x-track.x,z-track.z);
    track.t=walking&&distance<k?(track.t+distance/(strideLength*k))%1:.25;
    track.x=x;track.z=z;track.last=frame;
    const stride=walking?cos(2*PI*track.t):0;
    const breath=sin(time*3.1+phase);
    const hit=clip(a.hit||0),progress=1-clip(a.attack||0);
    // Ease into a windup. Strike at attack=.62, then let the arm settle.
    const wind=ease(clip(progress/.19)),release=ease(clip((progress-.19)/.19));
    const contactTime=1-ease(clip((progress-.47)/.53));
    const pull=wind*(1-release),strike=release*contactTime;
    const move=strike-.45*pull;
    root.copy(socket(x,0,z,0,heading,0,k,k,k));
    flash.copy(whiteLight).multiplyScalar(1+hit*1.2);
    cloth.copy(banners[team===1?1:0]).lerp(whiteLight,.52*hit*hit);
    spark.copy(runes[team===1?1:0]).lerp(whiteLight,.19+.42*strike);
    socket(0,.003,-.038);emit(contact,whiteLight);
    const hip=.339+(walking?.022*Math.abs(stride):.008*breath)-.032*pull-.047*hit;
    for(let i=0;i<2;i++){
      const step=(track.t+i*.5)%1,side=i*2-1;
      const t=clip((step-.5)*2);
      // The stance travels backward by exactly the distance advanced by
      // the root. Recovery rejoins the stance with a continuous velocity.
      const depth=walking?.15-strideLength*step+strideLength*ease(t):.036*side;
      const lift=t?.096*sin(PI*t)**1.5:0;
      const spread=side*(creep?.125:walking?.091:.102);
      const b=creep?1.38:1;
      socket(spread,lift,depth,0,0,0,b,b,b);emit(boot);
      if(!creep)limb(leg,spread,lift+.09,depth,.082*side,hip+.017,0);
    }
    if(creep){
      socket(0,hip-.326,.072*move,.11*move-.19*hit,0,-.05*stride);
      emit(hood,cloth);emit(pike);return;
    }
    const role=Object.hasOwn(weapons,a.role)?a.role:'lancer';
    const aim=role==='ranger';
    const lean=.04+.12*stride*stride+.25*move-.32*hit;
    const sway=-.061*stride+.048*strike;
    const twist=.145*stride+(aim?.28:-.224)*move;
    const shoulder=hip+.231,forward=.254*sin(lean);
    socket(0,hip,0,lean,twist,sway);emit(torso);emit(pauldrons);
    const flutter=sin(phase+time*5.3);
    socket(0,shoulder,forward-.114,.123+.081*flutter+(walking?.331:.066)+.218*strike+.28*hit+.22*pull,twist,sway+.061*flutter);
    emit(cape,cloth);emit(collar,cloth);
    if(rank>=2)emit(embroidered);
    const headZ=forward+.04+.032*move;
    const headY=hip+.433+.009*breath-.02*hit;
    const look=walking||strike?0:.135*sin(time*1.45+phase);
    socket(-sway*.31,headY,headZ,-.41+.61*lean+.027*breath,look,sway);
    emit(helm,cloth);emit(mask);emit(eyes,spark);emit(crests[role]);
    if(rank>=3)emit(laurel);
    if(rank>=5)emit(starGem);

    if(aim){
      const bx=.15,by=shoulder-.014+.048*move,bz=forward+.432+.046*move-.064*stride;
      const az=bz-.163-.072*pull-.011*contactTime,ax=.109;
      grip(1,shoulder,forward,bx,by,bz);
      grip(-1,shoulder,forward,ax,by,az);
      socket(bx,by,bz);emit(weapons.ranger);
      for(let side=-1;side<=1;side+=2){
        limb(string,bx,by+side*.347,bz-.135,ax,by,az,1,spark);
      }
      if(!strike){
        socket(ax,by,az,0,Math.atan2(bx-ax,bz-az));emit(dart);
      }
      return;
    }

    const mauling=role==='warden',dagger=role==='shade';
    const throwing=role==='medic',blast=role==='artificer';
    const hx=.298-(dagger?.19:.051)*move,hy=hip+.122+.041*breath+.16*pull;
    const hz=forward+.164+.207*move-.071*stride;
    const pitch=blast?1.35-.35*pull+.273*strike:
      throwing?.171+.978*move:
      mauling?.34-1.22*pull+1.595*strike:
      dagger?.729+.862*move:.394+1.108*move;
    grip(1,shoulder,forward,hx,hy,hz);
    socket(hx,hy,hz,pitch,dagger?-.431*move:.146-.186*move,-.248+.122*move);
    emit(weapons[role]);
    if(jewels[role])emit(jewels[role],throwing?whiteLight:spark);
    const offX=mauling?-.288:dagger?-.321:-.26;
    const offY=hip+.112+(throwing?.061+.148*move:0)+.027*breath;
    const offZ=forward+(mauling?.287:.149)+(mauling||throwing?.093:-.12)*move+.091*stride;
    grip(-1,shoulder,forward,offX,offY,offZ);
    if(offhands[role]){
      socket(offX,offY,offZ,mauling?-.26:dagger?.8+.473*pull:0,-.291,dagger?.795:.117);
      emit(offhands[role]);
      if(mauling)emit(badge,cloth);
    }
  }
  return {
    draw(list,time){
      frame++;
      for(const mesh of draws)mesh.count=0;
      for(let i=0;i<Math.min(maxActors,list.length);i++)pose(list[i],time);
      for(const [id,path] of paths)if(path.last!==frame)paths.delete(id);
      for(const mesh of draws){
        mesh.visible=mesh.count>0;
        if(mesh.visible){
          mesh.instanceMatrix.needsUpdate=true;
          mesh.instanceColor.needsUpdate=true;
        }
      }
    },
    destroy(){
      paths.clear();
      for(const mesh of draws){scene.remove(mesh);mesh.geometry.dispose();mesh.dispose()}
      for(const material of [alloy,wool,silk,shade,glow,disk])material.dispose();
    }
  };
}
