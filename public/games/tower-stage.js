import {towerLayout} from './tower-layout.js';
import {city,ink,weather,plate} from './tower-city.js';
import {flatArt} from './tower-flats.js';
import {drawTenant,drawHorde} from './tower-actors.js';
import {hud} from './tower-hud.js';

function paintTenant(c,room,cell,t,now){
  const {x,y,width:w,height:h}=cell;
  const k=Math.min(h/83,w/81);
  const {rect,glow}=ink(c);
  const age=now-room.at;
  const hit=age<620&&['hit','turn','block'].includes(room.effect);
  const active=room.job==='board'||room.job==='claw';
  const actorX=Math.round(w*(active?.634:.543));
  const floor=Math.round(h*.824);
  const tint=room.infected?'#ff3c2a':room.danger>room.door?'#ff772f':'#56ecde';
  c.save();
  c.translate(x,y);
  if(hit){
    const pulse=1-age/620;
    rect(w*.025,h*.19,w*.95,h*.69,room.effect==='block'?'#ffba5622':'#ff3c2a32');
    c.translate(Math.round(Math.sin(age*.057)*4*pulse),0);
    for(let i=0;i<9;i++)rect(w*.85-(1-pulse)*w*.054*i,h*(.47+.042*i-.12*Math.sin(pulse*Math.PI)),2*k,k,'#ffcc87');
  }
  if(room.infected||room.danger>room.door){
    const pulse=.5+.25*Math.sin(5*t+room.id);
    c.globalAlpha=pulse;
    glow(w*.837,h*.275,w*.172,tint+'eb');
    c.globalAlpha=1;
  }
  if(room.marked){
    c.strokeStyle='#fff1a2';c.lineWidth=4+Math.sin(t*7);
    c.strokeRect(4,4,w-8,h-8);
  }
  if(!room.infected&&age>=0&&age<1100&&room.effect&&room.effect!=='hit'&&!hit){
    const p=age/1100;
    c.globalAlpha=1-p;
    glow(actorX,floor-h*.21,w*.17,'#8cfff963');
    for(let i=0;i<5;i++)rect(actorX+(i-2)*k*5,floor-(.12+.08*(i%2)+.36*p)*h,k,k,'#d3ffe2');
    c.globalAlpha=1;
  }
  c.fillStyle='#050a1ad2';
  c.beginPath();c.ellipse(actorX,floor,17*k,2.5*k,0,0,Math.PI*2);c.fill();
  c.translate(actorX,floor);c.scale(k,k);
  drawTenant(c,room,t);
  c.restore();
}

// Show a completed handoff, even if the sender has already resumed radio duty.
// Large rescue bursts use local flashes to keep the whole building legible.
function supplyRun(c,rooms,layout,now){
  const {rect,glow}=ink(c);
  let paths=0;
  for(const room of rooms){
    const delivery=room.delivery;
    if(!delivery)continue;
    const u=(now-delivery.at)/1500;
    if(u<0||u>=1)continue;
    const a=layout.cells[room.id-1],b=layout.cells[delivery.id-1];
    const heal=delivery.job==='heal';
    const k=Math.max(2,Math.min(5,Math.round(a.height/55)));
    const targetX=b.x+b.width*(heal?.56:.83),targetY=b.y+b.height*.53;
    const color=heal?'#8ffce0':'#ffcd72';
    const travel=paths++<4;
    c.save();
    if(travel&&u<.72){
      const p=u/.72;
      const x=a.x+a.width*.6,y=a.y+a.height*.55;
      for(let j=0;j<11;j++){
        const z=Math.max(0,p-j*.014);
        const dx=x+(targetX-x)*z,dy=y+(targetY-y)*z-Math.sin(z*Math.PI)*Math.min(a.height*.4,85);
        c.globalAlpha=.54-j*.047;
        rect(dx,dy,k,k,color);
      }
      c.globalAlpha=1;
      c.translate(x+(targetX-x)*p,y+(targetY-y)*p-Math.sin(p*Math.PI)*Math.min(a.height*.4,85));
    }else{
      c.translate(targetX,targetY);
      c.globalAlpha=Math.min(1,(1-u)*4);
      glow(0,0,12*k,color+'be');
    }
    rect(-5*k,-4*k,10*k,8*k,'#111729');
    rect(-4*k,-3*k,8*k,6*k,color);
    rect(-3*k,-k,6*k,2*k,'#4a3432');
    if(heal)rect(-k,-3*k,2*k,6*k,'#4a3432');
    c.restore();
  }
}

// The radio clock is authoritative. Animation only interpolates between packets.
// A stage owns its caches so a hidden or replaced OBS output can release them.
export function createTower(root){
  const canvas=document.createElement('canvas');
  canvas.className='gm-tower';
  canvas.setAttribute('role','img');
  root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let layout,backdrop,labels,scene,phase,frame,last=0,received=0,layoutKey='';
  const flats=new Map();

  function paint(time){
    const {width:w,height:h}=canvas;
    const delta=phase==='open'&&!reduce.matches?Math.max(0,time-received):0;
    const now=scene.now+delta,t=(scene.started?now:time)/1000;
    const s=scene.tower;
    c.imageSmoothingEnabled=false;
    c.drawImage(backdrop.image,0,0,w,h);
    for(const cell of layout.cells){
      const flat=flats.get(cell.id);
      c.drawImage(flat.image,cell.x,cell.y,cell.width,cell.height);
      if(flat.room)paintTenant(c,flat.room,cell,t,now);
    }
    if(!reduce.matches)supplyRun(c,s.rooms,layout,now);
    weather(c,layout,backdrop.beacon,t,s.power);
    const y=layout.y+layout.h;
    const ground=h-(layout.tall?98:53);
    const k=Math.min(3.4,Math.max(1,(ground-y+8)/49));
    c.save();c.translate(0,ground);c.scale(k,k);
    drawHorde(c,w/k,t);c.restore();
    c.drawImage(labels.canvas,0,0);
  }
  function refresh(time){
    frame=0;
    if(document.hidden||reduce.matches||phase!=='open')return;
    // Sprite frames are held intentionally. Cap presentation for dual OBS.
    if(time-last>=1000/30-1){paint(time);last=time;}
    frame=requestAnimationFrame(refresh);
  }
  function resume(){
    if(scene&&!frame)frame=requestAnimationFrame(refresh);
  }
  document.addEventListener('visibilitychange',resume);
  reduce.addEventListener('change',resume);

  function update(v){
    scene=v.scene;
    phase=v.phase;
    received=performance.now();
    const {tower:s,viewport:{portrait}}=scene;
    const rooms=new Map(s.rooms.map(m=>[m.id,m]));
    const key=Number(portrait)+'/'+Math.max(0,...rooms.keys());
    if(key!==layoutKey){
      layoutKey=key;
      canvas.width=portrait?1080:1920;
      canvas.height=portrait?1920:1080;
      if(!labels||labels.canvas.width!==canvas.width)labels=plate(canvas.width,canvas.height);
      layout=towerLayout(canvas.width,canvas.height,Math.max(0,...rooms.keys()));
      backdrop=city(canvas.width,canvas.height,layout);
    }
    for(const {id} of layout.cells){
      const room=rooms.get(id);
      const state=room?(room.infected?'red':room.door):'empty';
      let flat=flats.get(id);
      if(!flat||flat.state!==state){
        flat={state,image:flatArt(id,room?.infected,room?.door||0,!room)};
        flats.set(id,flat);
      }
      flat.room=room;
    }
    canvas.setAttribute('aria-label','Dead Air Tower. '+s.survivors+' alive, '+s.infected+
      ' infected. Radio '+s.power+'%. '+s.threat+' in '+s.attackIn+' seconds.');
    hud(labels,v,layout);
    paint(received);
    last=received;
    resume();
  }
  function destroy(){
    cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',resume);
    reduce.removeEventListener('change',resume);
    flats.clear();
    canvas.remove();
  }
  return {update,destroy};
}
