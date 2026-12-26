import {leagueCast} from './league-cast.js';
import {leagueStructures} from './league-structures.js';
import {leagueEffects} from './league-effects.js';

const roles=['lancer','ranger','artificer','warden','medic','shade'];
const sy=.735,cz=Math.sqrt(1-sy*sy);
const sat=t=>Math.max(0,Math.min(1,t));
// Fill the entire simulation tick. Take longer to change formation when a
// wave arrives or stalls, otherwise short hops look like stop-motion dashes.
export function movementDuration(distance,portrait,stepMs){
  return Math.max(.2,Math.min(.35,stepMs/1000),distance/(portrait?265:190));
}
export function leagueWorld(T,renderer,images,disk,labels,lost){
  const canvas=renderer.domElement,device=renderer.backend?.device;
  const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,1,7000);
  camera.position.set(0,sy*3200,cz*3200);camera.lookAt(0,0,0);
  const sky=new T.HemisphereLight(0xfffaff,0x93a4ba,1.59);
  const sun=new T.DirectionalLight(0xffe1ac,2.33),rim=new T.DirectionalLight(0x9ae4ff,1.94);
  sun.position.set(-320,615,300);rim.position.set(120,255,-500);
  scene.add(sky,sun,rim);
  const maps=images.map(image=>{
    const t=new T.Texture(image);t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
  });
  const ground=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:maps[0],toneMapped:false,color:0xd6dfe5}));
  ground.quaternion.copy(camera.quaternion);
  ground.position.set(0,-sy*1300,-cz*1300);
  scene.add(ground);
  const cast=leagueCast(T,scene),sites=leagueStructures(T,scene),fx=leagueEffects(T,scene,disk,sy,cz);
  const positions=new Map(),effects=[];
  let actors=[],pins=[],layout,t=0,last=0,previous=-1,frame=0,dead=false,paused=true;

  function configure(next){
    const s=next.encounter,fresh=!layout||layout.w!==next.w||s.now<layout.encounter.now||s.elapsed<layout.encounter.elapsed||s.elapsed-layout.encounter.elapsed>1400;
    const step=fresh?200:s.elapsed-layout.encounter.elapsed;
    layout=next;
    const {w,h,portrait:v}=next;
    if(fresh){
      Object.assign(camera,{left:-w/2,right:w/2,top:h/2,bottom:-h/2});
      camera.updateProjectionMatrix();
      ground.scale.set(w+1,h+1,1);ground.material.map=maps[+v];ground.material.needsUpdate=true;
      effects.length=0;previous=-1;positions.clear();
    }
    // Get the last rendered point before replacing any movement target.
    // Names are anchored to those same character transforms during movement.
    const old=positions,ids=new Set(),tags=new Map();
    for(const g of labels.querySelectorAll('[data-player],[data-troop]'))
      tags.set(g.dataset.troop??Number(g.dataset.player),g);
    actors=[];pins=[];
    for(const m of Object.values(s.points)){
      const q=old.get(m.id)||{px:m.x,py:m.y,tx:m.x,ty:m.y,attackAt:-5,hitAt:-5};
      const dist=Math.hypot(q.px-m.x,q.py-m.y);
      if(q.tx!==m.x||q.ty!==m.y||paused){
        q.ax=q.px;q.ay=q.py;q.start=t;
        q.duration=paused||m.respawn||q.respawn?0:movementDuration(dist,v,step);
        q.tx=m.x;q.ty=m.y;
      }
      Object.assign(q,{id:m.id,k:m.k,type:m.type,hp:m.hp,maxHp:m.maxHp,team:m.team,lane:m.lane,
        respawn:m.respawn,rank:m.level||1,role:roles[m.role]||(m.kind?'ranger':'lancer'),creep:m.creep,
        face:m.heading,shield:m.shield,rallied:m.rallied,tag:tags.get(m.n)??tags.get(m.id),dirty:true});
      ids.add(q.id);positions.set(q.id,q);
      if(q.type)pins.push(q);else if(!m.respawn)actors.push(q);
    }
    for(const id of positions.keys())if(!ids.has(id))positions.delete(id);
    const resolve=p=>s.anchors[p.id]||positions.get(p.id);
    for(const e of s.events){
      if(e.id<=previous)continue;
      previous=e.id;
      const from=resolve(e.from),to=resolve(e.to);
      if(!from||!to)continue;
      const start=t-(fresh?Math.min(.35,Math.max(0,(s.now-e.at)/1000)):0);
      const big=['ult','fall','level','rally'].includes(e.kind);
      if(from&&['hit','shot','tower','skill','siege','gank','ult','hunt'].includes(e.kind)){
        from.attackAt=start;from.aim=to;
      }
      if(to&&e.amount>0&&!['heal','guard','level','rally'].includes(e.kind))to.hitAt=start+.135;
      if(effects.length>155)effects.shift();
      effects.push({id:e.id,kind:e.kind,team:e.team,at:start,duration:big?.83:e.kind==='tower'?.56:.425,from,to});
    }
  }
  function draw(){
    if(!layout||dead)return;
    for(const a of positions.values()){
      const f=a.duration?sat((t-a.start)/a.duration):1;
      a.walking=f<.997&&Math.hypot(a.ax-a.tx,a.ay-a.ty)>1;
      if(a.walking){
        a.px=a.ax+(a.tx-a.ax)*f;a.py=a.ay+(a.ty-a.ay)*f;
        a.heading=Math.atan2(a.tx-a.ax,(a.ty-a.ay)/sy);
      }else{
        a.px=a.tx;a.py=a.ty;a.heading=a.face;
      }
      if(a.tag&&(a.walking||a.dirty)){
        a.tag.setAttribute('transform',`translate(${(a.px-a.tx).toFixed(2)} ${(a.py-a.ty).toFixed(2)})`);
        a.dirty=a.walking;
      }
      a.x=a.px-layout.w/2;a.z=(a.py-layout.h/2)/sy;
      a.attack=sat(1-(t-a.attackAt)/.41);
      a.hit=t>=a.hitAt?sat(1-(t-a.hitAt)/.22):0;
      const target=a.aim;
      if(a.attack&&target&&target!==a)a.heading=Math.atan2(target.px-a.px,(target.py-a.py)/sy);
      else if(!a.attack)a.aim=null;
    }
    for(let i=effects.length-1;i>=0;i--)if(t-effects[i].at>effects[i].duration)effects.splice(i,1);
    cast.draw(actors,t);sites.draw(pins,t);fx.draw(layout,t,actors,pins,effects);
    renderer.render(scene,camera);
    const info=renderer.info,m=info.render;
    const details=canvas.dataset;
    details.calls=String(m.drawCalls??m.calls);details.triangles=String(m.triangles);
    details.textures=String(info.memory.textures);details.geometries=String(info.memory.geometries);
    details.elapsed=String(layout.encounter.elapsed);details.units=String(actors.length);
    if(canvas.hidden)canvas.hidden=false;
  }
  function loop(time){
    if(dead||paused)return;
    if(time-last>=15){
      t+=Math.min(110,time-last)/1000;last=time;
      try{draw()}catch(e){console.warn('League display',e);lost();return}
    }
    frame=requestAnimationFrame(loop);
  }
  canvas.className='gm-world';canvas.hidden=true;canvas.setAttribute('aria-hidden','true');
  canvas.addEventListener('webglcontextlost',lost);
  device?.lost.then(()=>{if(!dead)lost()});
  return {canvas,kind:device?'webgpu':'webgl2',
    update(next){configure(next);if(paused||canvas.hidden)draw()},
    motion(value){
      if(value===paused)return;
      paused=value;cancelAnimationFrame(frame);
      if(!paused){last=performance.now();frame=requestAnimationFrame(loop)}
      else draw();
    },
    resize(x,y){if(x&&y){renderer.setSize(x,y,false);draw()}},
    destroy(){
      dead=true;cancelAnimationFrame(frame);canvas.removeEventListener('webglcontextlost',lost);
      positions.clear();effects.length=0;
      cast.destroy();sites.destroy();fx.destroy();
      for(const item of [...maps,disk,ground.geometry,ground.material])item.dispose();
      renderer.onDeviceLost=()=>{};renderer.dispose();device?.destroy();
    }};
}
