import {villageCast} from './village-cast.js';
import {winterWorks} from './village-works.js';

const rad=42*Math.PI/180,sy=Math.sin(rad),cz=Math.cos(rad);
const clamp=t=>Math.max(0,Math.min(t,1));
const wrap=x=>x-Math.floor(x);
const smooth=x=>x*x*(3-2*x);
const fire=0xff9633,flare=0xff481c;

// All coordinates on the pass use one orthographic projection. The painted
// terrain remains fixed under the workers, even while a storm moves over it.
export function winterWorld(T,renderer,images,disk,labels,lost){
  const device=renderer.backend?.device,canvas=renderer.domElement;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,8000);
  const sun=new T.DirectionalLight(0xffe4b9,2.15),rim=new T.DirectionalLight(0x88ceff,1.8);
  sun.position.set(-380,680,380);
  rim.position.set(320,240,-650);
  const sky=new T.HemisphereLight(0xf1f8ff,0x687795,1.65);
  const brazier=new T.PointLight(0xff962e,8500,290,1.65);
  camera.position.set(0,sy*3600,cz*3600);
  camera.lookAt(0,0,0);
  scene.add(sun,rim,sky,brazier);
  const maps=images.map(image=>{
    const a=new T.Texture(image);a.colorSpace=T.SRGBColorSpace;
    a.needsUpdate=true;return a;
  });
  const plane=new T.PlaneGeometry(1,1);
  const base=new T.MeshBasicMaterial({map:maps[0],toneMapped:false});
  const mountain=new T.Mesh(plane,base);
  mountain.quaternion.copy(camera.quaternion);
  mountain.position.set(0,-sy*1400,-cz*1400);
  scene.add(mountain);
  const cast=villageCast(T,scene),works=winterWorks(T,scene,sy);
  // Radial falloff is baked once. Packed billboard matrices support both
  // Three renderers, with the same world-to-view mapping as the characters.
  const layers=[];
  function layer(capacity,opacity,light=false){
    const material=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,
      depthTest:false,toneMapped:false,opacity,blending:light?T.AdditiveBlending:T.NormalBlending});
    const mesh=new T.InstancedMesh(plane,material,capacity);
    mesh.frustumCulled=false;mesh.count=0;mesh.renderOrder=10+layers.length;
    mesh.setColorAt(0,new T.Color());mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
    mesh.instanceColor.setUsage(T.DynamicDrawUsage);
    scene.add(mesh);layers.push(mesh);
    return mesh;
  }
  const shade=layer(12,.65),warm=layer(110,.55,true),mist=layer(70,.19),flakes=layer(1300,.98);
  const plume=layer(56,.12),streaks=layer(260,.59),sparks=layer(115,.96,true);
  const col=new T.Color();
  let w,h,v,plan,t=0,last=0,dead=false,paused=true,frame=0,roster=new Map(),castList=[];
  let prevRescued=0,cheer=-20;
  function sprite(group,x,y,sx,sz,tint,r=0){
    const n=group.count++,a=group.instanceMatrix.array,j=n*16;
    const c=Math.cos(r),s=Math.sin(r),u=y-h/2;
    a[j]=sx*c;a[j+1]=sx*s*cz;a[j+2]=-sx*s*sy;
    a[j+4]=-sz*s;a[j+5]=sz*c*cz;a[j+6]=-sz*c*sy;
    a[j+8]=0;a[j+9]=sy;a[j+10]=cz;
    a[j+12]=x-w/2;a[j+13]=-u*cz+sy*1300;a[j+14]=u*sy+cz*1300;
    group.setColorAt(n,col.setHex(tint));
  }
  let seed=99;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const snow=Array.from({length:1300},()=>[random(),random(),random(),random()]);
  const lamps=[
    [[.294,.238],[.564,.169],[.686,.261],[.318,.397],[.703,.425],[.336,.664],[.642,.69],[.872,.768],[.159,.509],[.399,.88],[.664,.89]],
    [[.306,.234],[.659,.258],[.073,.263],[.923,.289],[.33,.398],[.675,.37],[.388,.631],[.596,.663],[.92,.697],[.308,.859],[.72,.853]]
  ];
  const blue=new T.Color(),pale=new T.Color(0xffffff),dusk=new T.Color(0x95a9cf),dark=new T.Color(0x627aa5);
  function weather(){
    const env=plan.encounter,temp=env.temperature;
    const lead=env.started&&!env.storm?clamp(1-env.nextIn/12000):0;
    const thaw=env.elapsed>=env.duration&&env.hope>0;
    const strength=thaw?0:env.storm?.96:.35*lead;
    const f=env.heat*.01;
    const chill=clamp((-temp-10)/42);
    const scale=v?1.42:1;
    const flareOn=env.rescueReady;
    for(const l of layers)l.count=0;
    blue.copy(pale).lerp(dusk,Math.max(lead*.53,chill*.53)).lerp(dark,.43*strength+.15*(1-f));
    if(thaw){
      blue.setRGB(1.15,1.05,.92);
      sprite(warm,w*.23,0,w*.95,h*1.48,0xffb765);
      sprite(warm,w*.28,h*.18,w*.88,h*.14,0xffcb85,-.32);
    }
    base.color.copy(blue);
    sun.intensity=2.16-.5*strength;
    const glow=.95+Math.sin(t*4.6)*.04+Math.sin(t*11.6)*.022;
    const x=w*.5,y=h*(v?.465:.47),chim=h*(v?.393:.333);
    brazier.intensity=(300+12500*f)*glow;
    sprite(shade,x,y,(v?165:142),(v?166:126),0x0d2137);
    shade.material.opacity=.83*clamp(1-f*1.8);
    sprite(warm,x,y,scale*(88+150*f)*glow,scale*(80+124*f),fire);
    sprite(warm,x,y,scale*72*f*glow,scale*59*f,0xffd174);
    sprite(warm,x,y+58*scale,scale*(200+106*f),scale*90,0x9e481a);
    for(const [i,[u,a]] of lamps[+v].entries()){
      const b=scale*(27+7*Math.sin(i+t*4));
      sprite(warm,w*u,h*a,b*1.4,b,fire);
    }
    const flareX=w*.505,flareY=h*(v?.153:.104);
    if(flareOn){
      const wave=.65+.35*Math.sin(t*4.7);
      sprite(warm,flareX,flareY,scale*(95+65*wave),scale*109,flare);
      sprite(warm,flareX,flareY,scale*32,scale*26,0xffbe6d);
      sprite(warm,flareX,flareY,scale*180,scale*5,0xffad66);
      for(let i=0;i<12;i++){
        const a=wrap(i/12+t*.8);
        sprite(plume,flareX+a*48*scale,flareY-a*79*scale,scale*(13+38*a),scale*43,0xff593e);
      }
    }
    // Hearth exhaust and two oven stacks. Colder nights drive it sideways.
    for(let i=0;i<41;i++){
      const large=i<25;
      const a=wrap(i*.157+t*(large?.163:.11));
      const px=large?x:w*(v?.909:.866),py=large?chim:h*(v?.598:.578);
      const drift=a*(48+116*strength)+a*15*Math.sin(9*a+t+i*.18);
      const size=scale*(large?1:.6)*(16+64*a)*Math.sin(Math.PI*Math.pow(a,.6));
      const spent=large?f:env.food*.01;
      if(spent>.04)sprite(plume,px+drift*scale,py-a*127*scale,size*1.45,size,0xc8d4dd);
    }
    for(let i=0;i<57;i++){
      const [u,a,z]=snow[i],p=wrap(t*(.44+.46*u)+a);
      const size=scale*(1-p)*f*(5+6*z);
      sprite(sparks,x+scale*((u-.5)*8+Math.sin(p*6+i)*p*22+p*(16+70*strength)),
        chim-p*scale*(45+60*z),size,size*(2+strength),i%3?0xff9132:0xffdd8f,-.4-strength*.4);
    }
    const since=t-cheer;
    if(since>=0&&since<2.4)for(let i=0;i<46;i++){
      const a=i*2.39996,p=since/2.4,r=scale*(20+84*snow[i][0])*Math.sqrt(p);
      sprite(sparks,flareX+Math.cos(a)*r,flareY+Math.sin(a)*r+.65*r*p,scale*(1-p)*8,scale*(1-p)*16,i%2?0xffbd4a:0xffffff,a);
    }
    // Three speeds of drifting powder, and long wind streaks on the front.
    const stormCount=Math.floor(285+930*strength+92*chill*(1-strength));
    for(let i=0;i<stormCount;i++){
      const [u,a,z,r]=snow[i],speed=18+45*z;
      const px=wrap(u+(t*(14+strength*154)*(r+.6)+13*Math.sin(t*1.4+r*35))/w)*w;
      const py=wrap(a+t*speed/h)*h;
      const d=scale*(1.6+4*z*z);
      sprite(flakes,px,py,d,d*(1.2+1.5*strength),i%4?0xeff9ff:0xa9d3f6,.3+strength);
      if(i<216*strength)sprite(streaks,px,py,d*.72,d*(5+9*strength),0xb6d9f6,1.16);
    }
    mist.material.opacity=.09+strength*.107;
    for(let i=0;i<19;i++){
      const a=snow[i];
      const xx=wrap(a[0]+t*(.01+.11*strength))*(w+500)-250;
      sprite(mist,xx,a[1]*h,scale*(260+400*strength),scale*(35+a[3]*90),0xb3cce6,-.17);
    }
    for(const l of layers){
      l.visible=l.count>0;l.instanceMatrix.needsUpdate=true;l.instanceColor.needsUpdate=true;
    }
  }

  // Route long trips around the hearth. Never animate a camera orientation
  // change as a cross-country walk. If interrupted, leave from the drawn pose.
  function route(ax,ay,bx,by){
    const points=[[ax,ay]],rx=w*(v?.19:.106),ry=h*(v?.095:.15);
    const center=h*.466;
    const dx=(bx-ax)/rx,dy=(by-ay)/ry;
    const u=clamp(((w*.5-ax)*dx/rx+(center-ay)*dy/ry)/(dx*dx+dy*dy||1));
    if(Math.hypot((ax-w/2)/rx+dx*u,(ay-center)/ry+dy*u)<1){
      const y=ay+by>center*2?center+ry*1.15:center-ry*1.13;
      const sx=ax<w/2?-1:1,ex=bx<w/2?-1:1;
      if(sx===ex)points.push([w/2+sx*rx*1.22,center]);
      else points.push([w/2+sx*rx*.87,y],[w/2+ex*rx*.87,y]);
    }
    points.push([bx,by]);
    let length=0;
    for(let i=1;i<points.length;i++){
      const a=points[i-1],b=points[i];
      length+=Math.hypot(b[0]-a[0],b[1]-a[1]);
      b.push(length);
    }
    points[0].push(0);
    return {points,length};
  }
  function actors(){
    for(const a of castList){
      const u=a.path?clamp((t-a.start)/a.duration):1;
      a.walking=u<1;
      if(a.walking){
        const {points,length}=a.path,d=length*(.78*u+.22*smooth(u));
        let i=1;
        while(i<points.length-1&&d>points[i][2])i++;
        const [x,y,s]=points[i-1],[tx,ty,e]=points[i];
        const r=(d-s)/(e-s||1);
        a.px=x+(tx-x)*r;a.py=y+(ty-y)*r;
        a.heading=Math.atan2(tx-x,(ty-y)/sy);
      }else{
        a.px=a.tx;a.py=a.ty;
        a.heading=(a.px>w/2?-1:1)*(.22+.14*(a.n%4));
        a.path=null;
      }
      a.x=a.px-w/2;a.z=(a.py-h/2)/sy;
      if(a.tag&&(a.walking||a.dirty)){
        a.tag.setAttribute('transform',`translate(${(a.px-a.tx).toFixed(2)} ${(a.py-a.ty).toFixed(2)})`);
        a.dirty=a.walking;
      }
    }
    cast.draw(castList,t);
  }
  function draw(){
    if(!plan||dead)return;
    weather();actors();
    renderer.render(scene,camera);
    const m=renderer.info.render;
    canvas.dataset.calls=String(m.drawCalls??m.calls);
    canvas.dataset.triangles=String(m.triangles);
    canvas.dataset.textures=String(renderer.info.memory.textures);
    canvas.dataset.geometries=String(renderer.info.memory.geometries);
    canvas.dataset.survivors=String(castList.length);
    canvas.dataset.elapsed=String(plan.encounter.elapsed);
  }
  function update(next){
    const fresh=!plan||w!==next.w||next.encounter.now<plan.encounter.now;
    plan=next;w=plan.w;h=plan.h;v=plan.portrait;
    if(fresh){
      Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});camera.updateProjectionMatrix();
      mountain.scale.set(w+1,h+1,1);
      base.map=maps[+v];base.needsUpdate=true;
      brazier.position.set(0,58,20);
      roster.clear();cheer=-20;
    }
    if(!fresh&&plan.encounter.rescued>prevRescued)cheer=t;
    prevRescued=plan.encounter.rescued;
    works.update(plan);
    const updated=new Map();
    for(const p of next.units){
      const a=roster.get(p.n)||{px:p.x,py:p.y};
      if(a.tx!==p.x||a.ty!==p.y){
        a.tx=p.x;a.ty=p.y;
        a.path=route(a.px,a.py,p.x,p.y);
        a.start=t;a.duration=Math.min(3.4,a.path.length/(v?252:190));
        if(!a.duration||paused)a.path=null;
      }
      Object.assign(a,p.motion,{k:p.k,dirty:true,tag:labels.querySelector(`[data-player="${p.n}"]`)});
      updated.set(p.n,a);
    }
    roster=updated;castList=Array.from(roster.values());
    draw();canvas.hidden=false;
  }
  function loop(time){
    if(paused||dead)return;
    if(time-last>=30){
      t+=Math.min(110,time-last)/1000;last=time;
      try{draw();}catch(e){console.warn('Winter display',e);lost();return;}
    }
    frame=requestAnimationFrame(loop);
  }
  canvas.className='gm-world';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  canvas.addEventListener('webglcontextlost',lost);
  device?.lost.then(()=>{if(!dead)lost()});
  return {canvas,kind:device?'webgpu':'webgl2',update,
    motion(value){
      if(value===paused)return;
      paused=value;cancelAnimationFrame(frame);
      if(!paused){last=performance.now();frame=requestAnimationFrame(loop)}
      else draw();
    },
    resize(x,y){if(x&&y){renderer.setSize(x,y,false);draw()}},
    destroy(){
      dead=true;cancelAnimationFrame(frame);canvas.removeEventListener('webglcontextlost',lost);
      cast.destroy();works.destroy();
      for(const l of layers){l.dispose();l.material.dispose()}
      for(const m of [disk,...maps,base,plane])m.dispose();
      renderer.onDeviceLost=()=>{};renderer.dispose();device?.destroy();
    }};
}
