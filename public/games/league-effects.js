// Screen-facing light cards are placed using the exact orthographic projection
// of the cast. A fixed set of GPU batches covers spells and ambient glints.
const tau=2*Math.PI;
const frac=n=>n-Math.floor(n),sat=n=>Math.min(1,Math.max(0,n));
const mix=(a,b,t)=>a+(b-a)*t;
const palettes=[0xff351c,0x18a8ff];
const core=[0xff995b,0x70efff];
const sun=0xffb831,white=0xfff4d1;
const channels=[
 [[.016,.00],[.083,.12],[.232,.27],[.353,.375],[.423,.44],[.527,.573],[.659,.706],[.8,.824],[.906,1]],
 [[.078,.005],[.15,.19],[.288,.322],[.434,.419],[.563,.502],[.751,.663],[.81,.831],[.879,1]]
];
export function leagueEffects(T,scene,disk,sy,cz){
  const layers=[],color=new T.Color();
  const plane=new T.PlaneGeometry(1,1);
  const diamond=new T.BufferGeometry();
  diamond.setAttribute('position',new T.Float32BufferAttribute([-.62,0,0,.15,-.5,0,.52,0,0,.15,.5,0],3));
  diamond.setIndex([0,1,2,0,2,3]);
  diamond.computeVertexNormals();
  const crest=new T.RingGeometry(.387,.5,14,1,.19,Math.PI-.38);
  function batch(shape,max,opacity,blend=true){
    const mat=new T.MeshBasicMaterial({transparent:true,depthTest:false,depthWrite:false,opacity,
      toneMapped:false,map:shape===plane?disk:null,blending:blend?T.AdditiveBlending:T.NormalBlending});
    const mesh=new T.InstancedMesh(shape,mat,max);
    mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=15+layers.length;
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.setColorAt(0,color);mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    layers.push(mesh);scene.add(mesh);return mesh;
  }
  const motes=batch(plane,268,.66),edges=batch(diamond,650,.91,false),halos=batch(plane,600,.61);
  const shards=batch(diamond,1190,.94),arcs=batch(crest,150,.75),hot=batch(plane,500,1);
  const seed=Array.from({length:280},(_,i)=>frac(Math.sin((i+19)*53.151)*96582));
  let w,h;
  function stamp(mesh,x,y,sx,sz,c,r=0){
    if(mesh.count>=mesh.instanceMatrix.count||sx<.025||sz<.025)return;
    const n=mesh.count++,a=mesh.instanceMatrix.array,j=n*16,cs=Math.cos(r),sn=Math.sin(r);
    a[j]=sx*cs;a[j+1]=-sx*sn*cz;a[j+2]=sx*sn*sy;
    a[j+4]=sz*sn;a[j+5]=sz*cs*cz;a[j+6]=-sz*cs*sy;
    a[j+8]=0;a[j+9]=sy;a[j+10]=cz;
    a[j+12]=x-w/2;a[j+13]=(h/2-y)*cz+sy*1580;a[j+14]=(y-h/2)*sy+cz*1580;
    mesh.setColorAt(n,color.setHex(c));
  }
  function light(x,y,r,c){
    stamp(halos,x,y,r,r,c);stamp(hot,x,y,r*.31,r*.31,white);
  }
  function ray(x,y,tx,ty,width,c){
    const dx=tx-x,dy=ty-y,a=Math.atan2(dy,dx);
    const length=Math.hypot(dx,dy),u=(x+tx)/2,v=(y+ty)/2;
    stamp(edges,u,v,length,width,c,a);
    stamp(halos,u,v,length*1.56,width*5,c,a);
    stamp(shards,u,v,length*.89,width*.52,white,a);
  }
  function environment(plan,time){
    const tall=plan.portrait,k=tall?1.38:1,river=channels[+tall];
    for(let i=0;i<80;i++){
      const u=frac(.0008*time+seed[i])*(river.length-1),j=Math.floor(u),a=river[j],b=river[j+1];
      const x=mix(a[0],b[0],u-j)*w,y=mix(a[1],b[1],u-j)*h+(seed[i+40]-.5)*21*k;
      const p=1-Math.abs(frac(seed[i+82]+time*.46)*2-1);
      const z=p*p*p*k;
      if(z<.03)continue;
      stamp(motes,x,y,14*z,3*z,0xb1ffff,tall?.63:.35);
      if(i%7===0)stamp(motes,x,y,3*z,10*z,white);
    }
    for(let i=0;i<68;i++){
      const t=time*.48+i*3.76,z=Math.pow(.5+.5*Math.sin(t*2.55),2)*k;
      const x=seed[i+97]*w+Math.sin(t)*19,y=seed[i+159]*h+Math.cos(t*.81)*13;
      stamp(motes,x,y,14*z,12*z,i%2?0x8cfa59:sun);
      stamp(hot,x,y,4*z,4*z,white);
    }
  }
  function draw(plan,time,actors,pins,events){
    w=plan.w;h=plan.h;
    for(const l of layers)l.count=0;
    environment(plan,time);
    for(const p of pins){
      if(p.type==='camp'||p.hp<=0)continue;
      const u=p.px,y=p.py-p.k*(.69+.035*Math.sin(2.5*time+p.team)),b=p.k;
      stamp(motes,u,y,b*1.2,b*1.25,palettes[p.team]);
      stamp(hot,u,y,b*.74,b*.085,core[p.team]);
      for(let i=0;i<4;i++){
        const f=frac(i/4+time*.45+p.px*.12);
        stamp(shards,u+.24*b*Math.sin(i*4+time*2),y-b*f*.6,b*.08*(1-f),b*.12*(1-f),core[p.team],-1.52);
      }
    }
    for(const m of actors){
      const b=m.k;
      if(m.rallied){
        stamp(motes,m.px,m.py,b*2.3,b*1.1,sun);
        stamp(shards,m.px,m.py-b*1.33,b*.46,b*.35,white,-1.57);
      }
      if(m.shield>0){
        const c=core[m.team];
        stamp(arcs,m.px,m.py-b*.45,b*1.39,b*1.43,c,m.team?-1.58:1.58);
        stamp(motes,m.px,m.py-b*.44,b,b*1.6,c);
      }
      if(m.rank>=4&&!m.creep)stamp(motes,m.px,m.py,b*1.5,b*.5,sun);
    }
    for(const e of events){
      const {kind,team,from,to,at,duration}=e;
      const a=from,b=to;
      const x=a.px,y=a.py-a.k*.61,tx=b.px,ty=b.py-b.k*.52;
      const f=sat((time-at)/duration),spin=e.id*.29;
      const heavy=kind==='ult'||kind==='fall'||kind==='level';
      const support=kind==='heal'||kind==='guard';
      const down=kind==='death'||kind==='fall';
      const missile=kind==='tower'||kind==='shot'||kind==='siege';
      const c=kind==='level'||kind==='rally'?sun:support?0x2dff99:palettes[team]||0xe669ff;
      const K=(plan.portrait?1.38:1)*(heavy?1.26:a.creep?.54:1);
      if(f<.44&&!down){
        const u=sat(f/.39);
        const dx=mix(x,tx,u),dy=mix(y,ty,u)-(missile?Math.sin(Math.PI*u)*16*K:0);
        const v=Math.max(0,u-(heavy?.69:missile?.42:.72));
        const xx=mix(x,tx,v),yy=mix(y,ty,v)-(missile?Math.sin(Math.PI*v)*16*K:0);
        if(heavy||kind==='skill')stamp(arcs,tx,ty+7*K,44*K*u,19*K*u,c,-.25);
        if(x!==tx||y!==ty)ray(xx,yy,dx,dy,(missile?5:3.8)*K,c);
        light(dx,dy,(missile?21:14)*K,c);
      }
      const p=sat((f-(down?0:.37))/(down?1:.63));
      if(!p)continue;
      const fade=1-p;
      light(tx,ty,K*(heavy?46:24)*fade*fade,c);
      if(support){
        const u=tx+10*K,v=ty-21*p*K;
        stamp(edges,u,v,K*14*fade,K*4,c);
        stamp(edges,u,v,K*14*fade,K*4,c,1.571);
      }else if(kind==='hit'||kind==='skill'||kind==='gank'){
        stamp(arcs,tx,ty,34*K*fade,25*K*fade,core[team],(team?.35:3.5)+p);
      }
      if(kind==='ult'&&a.role==='ranger'){
        for(let j=0;j<5;j++){
          const u=tx+(j-2)*K*6;
          ray(u+12*K*fade,ty-43*K*fade,u,ty+4*K*Math.sin(j),3*K*fade,0x9ceaff);
        }
      }else if(kind==='ult'&&a.role==='medic'){
        for(let j=0;j<5;j++){
          const angle=j*tau/5,dist=K*(4+19*p);
          stamp(shards,tx+dist*Math.cos(angle),ty+dist*Math.sin(angle),K*17*fade,K*8*fade,0x42ffae,angle);
        }
      }else if(kind==='ult'&&a.role==='warden'){
        for(let j=-1;j<=1;j++)stamp(arcs,tx,ty+j*K*6,45*K*fade,24*K*fade,white,j%2?0:3.14);
      }else if(kind==='ult'&&a.role==='shade'){
        for(const dir of [-1,1])ray(tx-17*K*fade,ty+dir*17*K*fade,tx+17*K*fade,ty-dir*17*K*fade,K*6,0xce66ff);
      }else if(heavy&&!down){
        stamp(hot,tx,ty-32*K,15*K*fade,126*K*fade,c);
        for(let i=-1;i<=1;i++)stamp(shards,tx+i*10*K,ty-33*p*K,73*K*fade,4*K*fade,white,-1.57+i*.2);
      }
      for(let i=0;i<(heavy?15:a.creep?2:5);i++){
        const angle=spin+i*2.4,r=K*(6+Math.sin(spin+i)*3+(heavy?30:14)*Math.sqrt(p));
        const u=tx+Math.cos(angle)*r,v=ty+Math.sin(angle)*r*.84+K*(p*p*16-10*p);
        stamp(shards,u,v,K*11*fade,K*3.5*fade,i%2?white:c,angle);
      }
    }
    for(const l of layers){l.visible=!!l.count;l.instanceMatrix.needsUpdate=true;l.instanceColor.needsUpdate=true}
  }
  return {draw,destroy(){
    for(const l of layers){l.material.dispose();l.dispose()}
    for(const g of [plane,diamond,crest])g.dispose();
  }};
}
