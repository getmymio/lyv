import * as T from '../vendor/three/three.core.min.js';
import {sculpt} from './dungeon-heroes.js';
import {rigLibrary} from './dungeon-rig.js';
import {heroFrames,slabs} from './climb-frames.js';
import {actorBeat,cameraBeat,ascentLight,mix,tileTint} from './climb-map.js';

const ease=T.MathUtils.smoothstep,pi=Math.PI;
const bone=(name,parent,x,y)=>({name,parent,x,y});
const rig={
  bones:[bone('root',-1,0,0),bone('coat',0,0,.28),bone('back boot',0,-.135,.25),
    bone('front boot',0,.18,.25),bone('hood',1,.04,.47),bone('scarf',1,-.14,.45),
    bone('front fist',1,.2,.36),bone('arm',1,-.07,.34)],
  weights(x,y){
    const foot=1-ease(y,.14,.29),head=ease(y,.425,.6);
    const scarf=ease(-x,.18,.34)*(1-foot)*ease(y,.23,.41)*(1-head);
    const body=(1-foot)*(1-head)*(1-scarf);
    const arm=ease(x,.18,.28),back=ease(y,.18,.33)*(1-ease(y,.39,.5))*(1-ease(Math.abs(x),.06,.16));
    return [[x<0?2:3,foot],[4,head],[5,scarf],[6,arm*body],[7,back*body],[1,body*(1-arm)*(1-back)]];
  },
  pose(b,t,{fly,windup,charge,shield,tumble,bounce,phase}){
    const breath=Math.sin(t*3.7+phase);
    const bend=windup*.065+shield*.062+bounce*.091;
    b[1].position.y+=.012*breath-bend;
    b[1].rotation.z=.08*windup-charge*.24-fly*.12+shield*.12+tumble*.16;
    b[4].rotation.z=-.035*breath+.14*windup-.08*charge+.17*tumble;
    b[5].rotation.z=.115*Math.sin(t*6+phase)-fly*.48-charge*.39;
    b[2].rotation.z=-.63*fly-.32*charge+.17*bounce;
    b[3].rotation.z=.45*fly+.19*charge-.24*bounce;
    b[6].position.x+=.13*charge-.04*windup;
    b[6].rotation.z=.49*charge+.4*fly+.5*shield;
    b[7].position.x+=.1*charge;
    b[7].position.y+=.08*shield+.085*fly;
    b[7].rotation.z=.37*shield+.31*charge;
  }
};
const map=image=>{
  const tex=new T.Texture(image);
  tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;return tex;
};
function paint(image,light){
  const tex=map(image);
  return new T.MeshStandardMaterial({map:tex,emissiveMap:tex,emissive:0xffffff,
    emissiveIntensity:light,metalness:.04,roughness:.78,alphaTest:.42});
}

// A second, front-facing orthographic lens gives the cliff its own vertical
// world axis. One stage owns all pooled models, texture sheets and effects.
export function createClimbWorld(renderer,[valley,heights,heroes,rock],disk,labels,lost){
  const canvas=renderer.domElement,gpu=renderer.backend?.device;
  const scene=new T.Scene(),cam=new T.OrthographicCamera(0,1,1,0,.1,2200);
  cam.position.z=1000;
  scene.background=new T.Color(0x16203a);
  const light=new T.DirectionalLight(0xffe5c2,1.8),rim=new T.DirectionalLight(0x8ee6ff,1.35);
  light.position.set(-.62,1,.82);rim.position.set(.71,.34,-.77);
  scene.add(light,rim,new T.HemisphereLight(0xe0eeff,0xb499d2,1.35));
  const plane=new T.PlaneGeometry(),diamond=new T.OctahedronGeometry(1),
    ring=new T.TorusGeometry(1,.042,5,28);
  const skies=[valley,heights].map((src,i)=>{
    const mat=new T.MeshBasicMaterial({map:map(src),transparent:true,depthWrite:false,color:i?0xdaddfb:0xcbdbef});
    const sky=new T.Mesh(plane,mat);sky.renderOrder=-50+i;scene.add(sky);
    return sky;
  });
  const coats=paint(heroes,.48),stones=paint(rock,.34);
  const shapes=new Map();
  const library=rigLibrary({
    get(key){
      const frame=heroFrames[+key.split(':')[1]];
      return {material:coats,geometry:()=>sculpt(heroes,frame,false,34)};
    },dispose(){coats.map.dispose();coats.dispose()}
  },()=>rig);
  const solid=new T.MeshBasicMaterial({toneMapped:false}),glow=new T.MeshBasicMaterial({
    map:disk,transparent:true,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
  const soft=new T.MeshBasicMaterial({map:disk,transparent:true,depthWrite:false,opacity:.84});
  const group=(g,mat,capacity,order=0)=>{
    const mesh=new T.InstancedMesh(g,mat,capacity);
    mesh.count=0;mesh.frustumCulled=false;mesh.renderOrder=order;scene.add(mesh);
    return mesh;
  };
  const sparks=group(diamond,solid,1500),flares=group(plane,glow,650,6),
    circles=group(ring,solid,550),shadows=group(plane,soft,540,1),bars=group(plane,solid,500);
  const layers=[sparks,flares,circles,shadows,bars];
  const temp=new T.Object3D(),tone=new T.Color();
  const actors=new Map(),ledges=new Map();
  let plan,v,barrier,sync,turn=-1,clock=0,start=0,frame=0,last=0,dead=false,frozen=true;
  function fx(batch,x,y,z,size,color,rotation=0,sy=size){
    const i=batch.count;
    if(i>=batch.instanceMatrix.count)return;
    temp.position.set(x,v.h-y,z);
    temp.scale.set(size,sy,size);
    temp.rotation.set(batch===sparks?rotation*.51:0,0,rotation);
    temp.updateMatrix();batch.setMatrixAt(i,temp.matrix);batch.setColorAt(i,tone.set(color));
    batch.count++;
  }
  function burst(x,y,k,c,t,amount=12){
    if(!(t>=0&&t<1))return;
    for(let i=0;i<amount;i++){
      const a=i*2.4,r=(.35+.6*((i*13)%7)/7)*k;
      const px=x+Math.cos(a)*t*r*1.84,py=y+r*t*(1.28*Math.sin(a)-1)+k*t*t;
      fx(sparks,px,py,147,(1-t)*k*.074,i%3?c:0xfff5bb,a+t*6);
    }
    fx(flares,x,y,143,k*(1-t)*2.1,c);
  }
  function update(next){
    plan=next;v=plan.encounter;
    barrier=labels.querySelector('[data-barrier]');
    if(turn!==v.turn||v.realtime&&v.now!==sync){turn=v.turn;sync=v.now;start=clock}
    Object.assign(cam,{right:v.w,top:v.h});cam.updateProjectionMatrix();
    const oldPlayers=new Set(actors.keys()),oldPads=new Set(ledges.keys());
    for(const pad of v.platforms){
      const {id,type}=pad;
      let mesh=ledges.get(id);
      if(!shapes.has(type))shapes.set(type,sculpt(rock,slabs[type][0],false,12));
      if(!mesh){mesh=new T.Mesh(shapes.get(type),stones);scene.add(mesh);ledges.set(id,mesh)}
      mesh.geometry=shapes.get(type);
      oldPads.delete(id);
    }
    for(const id of oldPads){ledges.get(id).removeFromParent();ledges.delete(id)}
    for(const u of plan.units){
      if(!actors.has(u.n)){
        const model=library.create(u.kit);
        scene.add(model.mesh);actors.set(u.n,model);
      }
      const tag=labels.querySelector(`[data-player="${u.n}"]`);
      Object.assign(actors.get(u.n),{tag,medal:tag?.querySelector('[data-champion]'),body:tag?.querySelector('[data-body]'),contact:tag?.querySelector('[data-contact]'),
        current:tag?.querySelector('[data-vital]'),prior:tag?.querySelector('[data-prior]')});
      oldPlayers.delete(u.n);
    }
    for(const id of oldPlayers){actors.get(id).dispose();actors.delete(id)}
    for(const pad of v.platforms)if(!pad.side)pad.tag=labels.querySelector(`[data-rung="${pad.level}"]`);
    draw();canvas.hidden=false;
    if(!frame&&!frozen&&(!finished()||clock-start<1.4))frame=requestAnimationFrame(loop);
  }
  // The first summit opens an escape window. Other players still jump,
  // including on the very last frame of that window.
  function finished(){return v?.storm?v.storm.ended:!!v?.finish}
  function sky(camera){
    const light=ascentLight(camera.peak);
    for(const [i,mesh] of skies.entries()){
      const h=v.h*1.1,w=Math.max(v.w,h*mesh.material.map.image.width/mesh.material.map.image.height);
      mesh.position.set(v.w*.5,v.h*(.52-camera.peak*.0023),-220+i);
      mesh.scale.set(w,h,1);mesh.material.opacity=i?light:1;
    }
    const wind=v.wind;
    for(let i=0;i<121;i++){
      const t=clock*(.017+(i%6)*.006)+i*.41;
      const x=v.w*((i*.61803+Math.sin(i+t*2.8)*.017+wind*t*.21+128)%1);
      const y=((t%1)*v.h+v.h+camera.shift*.19)%v.h;
      const r=(i%5)*.26+.53;
      fx(sparks,x,y,-15,r,i%12?0xd9f6ff:0xffbc50,t);
      if(i%12===0)fx(flares,x,y,-14,9,0xf49a3e);
    }
  }
  function drawPlatform(p,camera){
    const mesh=ledges.get(p.id),[bounds,top]=slabs[p.type],f=camera.travel;
    const old=p.origin||p;
    const x=mix(old.x,p.x,f),y=p.y+camera.shift;
    const width=mix(old.width,p.width,f),height=mix(old.height,p.height,f);
    mesh.visible=y>=v.top&&y<v.bottom;
    if(p.tag){
      p.tag.setAttribute('opacity',mesh.visible?'1':'0');
      p.tag.setAttribute('transform',`translate(${v.w/2} ${y+2})`);
    }
    if(!mesh.visible)return;
    const aspect=(bounds[2]-bounds[0])/(bounds[3]-bounds[1]);
    mesh.scale.set(width/aspect,height,height*.75);
    mesh.position.set(x,v.h-y-height*(1-top),0);
    const cap=tileTint[p.type],r=v.portrait?1.34:1;
    fx(shadows,x,y+height*.66,-3,width*1.07,0x020710,0,height*1.25);
    if(v.storm&&!v.storm.ended&&p.level<v.summit){
      const {side,avalancheIn,riseIn,nextCut,escapeIn}=v.storm;
      const hit=avalancheIn!=null&&(escapeIn==null||avalancheIn<=escapeIn)&&avalancheIn<=9;
      const danger=riseIn!=null&&riseIn<=4&&p.level<nextCut;
      if(hit||danger){
        const tint=danger?0xff6235:p.side===side?0xff9a6a:0x80ffc3;
        const glow=danger?height*(.86+.15*Math.sin(clock*4)):height*.5;
        fx(flares,x,y+height*.36,18,width,tint,0,glow);
        for(const end of [-1,1])fx(bars,x+end*width*.39,y,21,width*.12,tint,0,2.2*r);
      }
    }
    // Lanterns hang below the two timber cleats. A suspended crystal
    // and the paired spring arrows identify the risky jump targets.
    if(p.type==='camp'){
      for(const end of [-1,1])fx(flares,x+end*width*.298,y+height*.8,19,40*r,0xff8618);
    }else if(p.type==='crystal'){
      for(const end of [-1,1]){
        const u=x+end*width*.425,b=clock*2.5+p.level+end;
        fx(sparks,u,y-10*r+2*Math.sin(b),19,4*r,0xf5baff,b,8*r);
        fx(flares,u,y-10*r,20,29*r,0xc63cff);
      }
    }else if(p.type==='spring'){
      for(const end of [-1,1]){
        const u=x+end*width*.416;
        for(const sign of [-1,1])fx(bars,u+sign*3*r,y-6*r+Math.sin(clock*4)*1.4,24,8*r,0x8dffb4,-sign*.57,2*r);
      }
    }else if(p.type==='summit'){
      fx(flares,x,y+height*.18,24,width*.83,0xf6a631,0,height*1.9);
      for(let j=0;j<18;j++){
        const rise=(clock*.42+j*.157)%1;
        fx(sparks,x+(j*.618%1-.5)*width,y-rise*height*1.5,22,(1-rise)*3,0xffd151,rise*6);
      }
    }
  }
  function drawActor(u,camera,t){
    const {m,e,aim,aimedAt}=u.motion,actor=actors.get(m.n);
    const pose=actorBeat(u.motion,v,camera,t),{x,y,k,fly,shield,tumble,facing,visible}=pose;
    const {mesh,tag,prior,current,contact,medal,body}=actor;
    mesh.visible=visible;
    if(tag){
      tag.setAttribute('visibility',visible?'visible':'hidden');
      const px=x.toFixed(2),py=y.toFixed(2);
      if(tag.dataset.climbX!==px||tag.dataset.climbY!==py){
        tag.dataset.climbX=px;tag.dataset.climbY=py;
        tag.setAttribute('transform',`translate(${px} ${py})`);
      }
      if(body&&tag.dataset.climbSize!==String(k)){
        tag.dataset.climbSize=k;
        body.setAttribute('transform',`scale(${k/m.k})`);
      }
      if(medal)medal.setAttribute('visibility',t>=1.18?'visible':'hidden');
      if(prior){
        prior.setAttribute('visibility',t<.64?'visible':'hidden');
        current.setAttribute('visibility',t<.64?'hidden':'visible');
      }
      if(contact)contact.setAttribute('visibility',t>=.58&&(t<1.64||frozen)?'visible':'hidden');
    }
    if(!visible)return;
    const targeted=m.n===plan.focus||aimedAt,phase=m.n*2.39996;
    const z=40+fly*28+pose.charge*25+tumble*38+(m.n%11)*.14;
    mesh.position.set(x,v.h-y,z);
    mesh.scale.set(k*facing,k,k);
    mesh.rotation.z=facing*(tumble*.94-pose.charge*.12+fly*(e?.move==='dash'?-.34:.08));
    actor.pose(clock,{...pose,phase});
    mesh.updateMatrixWorld(true);mesh.skeleton.update();
    if(fly<.2&&tumble<.25)fx(shadows,x,y+2,29,k*1.18,0x04091a,0,k*.24);
    if(m.n===v.finish?.n&&t>=1.18){
      // Keep the landing clear and let the two gold sprays settle before
      // the final frame is frozen. No extra clock runs on a finished race.
      const f=(t-1.18)/2.75;
      fx(circles,x,y-1,31,k*.73,0xffca55,0,k*.16);
      fx(flares,x,y-k*.5,30,k*2,0xffb136);
      if(f>=0&&f<1)for(let i=0;i<36;i++){
        const side=i%2?1:-1,a=i*2.4;
        const dx=side*(.46+f*(.74+(i%7)*.38))*k;
        const dy=(.13+f*(2.1+Math.sin(a)*.95)-f*f*1.96)*k;
        fx(bars,x+dx,y-dy,145,k*.108*(1-f),i%3?0xffd871:0xe1fdff,a+f*8,k*.046);
      }
    }else if(targeted){
      const c=aimedAt?0xff5639:0xffd05c;
      fx(circles,x,y-1,30,k*.49,c,0,k*.106);
      fx(sparks,x,y-k-8,131,k*.101,c,clock);
    }
    if(shield||m.braced||m.anchored||m.dodging||m.protected&&t>=1.34){
      const c=m.dodging?0xa3ff97:shield||m.braced||m.anchored?0x85fff7:0xaedfff;
      fx(circles,x,y-k*.47,35,k*(.56+.08*shield),c);
      fx(flares,x,y-k*.43,32,k*1.63,0x358ff2);
    }
    const iced=e?.result==='frozen';
    if((e?.result==='avalanche'||iced)&&t>=.4&&t<1.12){
      burst(x,y-k*.4,k,0xb2edff,(t-.4)/.72,iced?24:12);
      if(iced)fx(circles,x,y-k*.46,135,k*.72,0x7ae5ff);
    }
    if(e?.action==='push'&&aim&&t>=.23&&t<.97){
      const failed=e.pushResult!=='pushed';
      const tint=failed?0x9aefff:0xff9e30;
      const hitX=aim.x,hitY=aim.y+camera.shift-aim.k*.46;
      if(t<.58)fx(circles,hitX,hitY,31,k*(1.12-t),tint);
      if(e.pushResult!=='dodged'){
        const f=(t-.57)/.39;
        burst(hitX,hitY,k,tint,f,17);
        if(f>=0&&f<1)for(let i=0;i<10;i++){
          const a=i*pi*.2+.27,d=k*(.49+.7*f);
          fx(bars,hitX+d*Math.cos(a),hitY-d*Math.sin(a),142,
            k*(1-f)*(i%2?.31:.53),i%2?tint:0xffefa4,a,k*.059*(1-f));
        }
      }
    }
    if(fly>.15||tumble>.12){
      const c=iced?0x89daff:tumble?0xff7441:u.c;
      for(let j=1;j<=5;j++){
        const before=actorBeat(u.motion,v,camera,t-.024*j);
        fx(flares,before.x,before.y-k*.33,28,k*(.57-.08*j),c);
      }
    }
    if(e?.tile&&e.hitBy==null)burst(m.x,m.y+camera.shift,k,tileTint[e.tile],(t-(e.move==='turn'?.88:1.15))/.46,7);
  }
  function draw(){
    if(!plan||dead)return;
    const t=v.replay&&!frozen?clock-start:Infinity;
    // Camera and actor timestamps are independent. Receiving another
    // player's input must not rewind a running jump or extend a shield.
    const elapsed=at=>v.realtime?(t+(v.now-(at??v.replay?.at??v.now))/1000)*3:t;
    const camera=cameraBeat(v,elapsed(v.replay?.cutAt));
    for(const layer of layers)layer.count=0;
    const safe=v.cut+Math.round(camera.shift/v.step);
    if(barrier)barrier.textContent=safe?'OUT < '+safe:'FALL LINE';
    sky(camera);
    for(const p of v.platforms)drawPlatform(p,camera);
    for(const u of plan.units)drawActor(u,camera,elapsed(u.motion.e?.at));
    for(let i=0;i<60;i++){
      const f=(clock*.73+i*.087)%1;
      const x=v.w*((i*.61803+f*.02)%1);
      if(v.storm?.ended)break;
      if(v.cut)fx(sparks,x,v.bottom-f*f*23,138,1.8*(1-f),0xff7732,i+f);
      fx(flares,x,v.bottom,136,43,0xe92513,0,18+4*Math.cos(clock+i));
    }
    for(const layer of layers){
      layer.instanceMatrix.needsUpdate=true;
      if(layer.instanceColor)layer.instanceColor.needsUpdate=true;
    }
    renderer.render(scene,cam);
  }
  function loop(time){
    if(dead||frozen)return;
    if(time-last>=16){
      // Live moves are corrected by new snapshots. After victory the last
      // snapshot is final, so catch up fully after a slow or skipped frame.
      clock+=Math.min(finished()?1500:100,time-last)/1000;last=time;
      try{draw()}catch(err){console.warn('Climb rendering interrupted',err);lost();return}
    }
    if(finished()&&clock-start>=1.4){frame=0;return}
    frame=requestAnimationFrame(loop);
  }
  canvas.className='gm-world';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  canvas.addEventListener('webglcontextlost',lost);
  gpu?.lost.then(()=>{if(!dead)lost()});
  return {canvas,kind:gpu?'webgpu':'webgl2',update,
    motion(pause){
      if(frozen===pause)return;
      frozen=pause;cancelAnimationFrame(frame);
      if(!frozen)frame=requestAnimationFrame(loop);else draw();
    },
    resize(w,h){if(w>0&&h>0){renderer.setSize(w,h,false);draw()}},
    destroy(){
      if(dead)return;dead=true;cancelAnimationFrame(frame);
      canvas.removeEventListener('webglcontextlost',lost);
      for(const a of actors.values())a.dispose();
      for(const layer of layers)layer.dispose();
      for(const mesh of skies){mesh.material.map.dispose();mesh.material.dispose()}
      for(const resource of [library,...shapes.values(),stones.map,stones,solid,soft,disk,glow,plane,diamond,ring])resource.dispose();
      renderer.onDeviceLost=()=>{};renderer.dispose();
      if(gpu){canvas.getContext('webgpu')?.unconfigure();gpu.destroy()}else renderer.forceContextLoss();
      canvas.remove();
    }
  };
}
