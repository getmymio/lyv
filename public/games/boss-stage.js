import {layoutBoss} from './boss-layout.js';
import {tools} from './boss-ink.js';
import {backdrop,paperShower,dangerStripe,motionTrails} from './boss-ring.js';
import {machines,giant,fighter,fallenProp} from './boss-art.js';
import {commands,status,names} from './boss-hud.js';

// Live playback interpolates a bounded distance past the last room snapshot.
// Manual playback and restored snapshots are reconstructed from event times.
export function createBoss(root,{manual=false}={}){
  const canvas=document.createElement('canvas');
  canvas.className='gm-boss-canvas';
  canvas.setAttribute('role','img');
  const ctx=canvas.getContext('2d',{alpha:false}),d=tools(ctx);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let bg,paper,current,received=0,frame=0,last=0,dead=false,locateUntil=-1;
  root.replaceChildren(canvas);
  function drawAt(ms){
    if(dead||!current)return;
    const {scene,phase}=current,b=scene.boss;
    const t=ms??b.t;
    const f=layoutBoss(canvas.width,canvas.height,b,t);
    const time=motion.matches?0:t;
    if(!bg){
      bg=backdrop(f);paper=paperShower(f.w,f.h);
    }
    ctx.drawImage(bg,0,0);
    if(!motion.matches)paper(d,time,!!b.ending||b.events.some(e=>e.ring&&t-e.at<1350));
    dangerStripe(d,f,b);
    machines(d,f,b,time);
    giant(d,f,b,time);
    fallenProp(d,f,b,time);
    motionTrails(d,f,b,time);
    const focus=locateUntil>t?scene.focus:null;
    f.markers.forEach((p,i)=>fighter(d,p,b.seats[i],f,time,p.n===focus));
    names(d,f,b,focus);
    status(d,f,b,phase,focus);
    canvas.dataset.ready='true';
  }
  function play(now){
    frame=0;
    if(dead||!current||manual||document.hidden||motion.matches)return;
    const b=current.scene.boss;
    if(current.phase!=='open'||!b.started||b.loadInMs||b.ending||now-received>1100)return;
    if(now-last>=31){
      drawAt(Math.min(180000,b.t+Math.max(0,now-received)));
      last=now;
    }
    frame=requestAnimationFrame(play);
  }
  function resume(){
    if(!current||dead)return;
    drawAt(current.scene.boss.t);last=performance.now();
    if(!manual&&!frame)frame=requestAnimationFrame(play);
  }
  function update(v){
    if(dead)return;
    const s=v.scene,b=s.boss,tall=s.viewport.portrait;
    if(!current||b.t<current.scene.boss.t)locateUntil=-1;
    if(s.focus&&(s.focus!==current?.scene.focus||s.locate!==current?.scene.locate)){
      locateUntil=b.t+4500;
    }
    if(!current||b.t!==current.scene.boss.t||v.phase!==current.phase)received=performance.now();
    current=v;
    if(canvas.width!==(tall?1080:1920)){
      canvas.width=tall?1080:1920;canvas.height=tall?1920:1080;
      ctx.lineJoin=ctx.lineCap='round';
      bg=null;
    }
    canvas.setAttribute('aria-label',['Boss, Catch!',b.seats.length+' players',
      Object.values(b.bells).filter(x=>x>=3).length+' of 3 bells rung',b.guard.mode,b.guard.zone,
      b.guard.reply,b.ending,...commands(b,b.t)].filter(Boolean).join(' · '));
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    current=bg=paper=null;canvas.remove();
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  canvas.dataset.renderer='three-orthographic-canvas';
  return {canvas,update,drawAt,destroy};
}
