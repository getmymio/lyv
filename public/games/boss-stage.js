import {prepareWeapons} from './boss-equipment.js';
import {championFor} from './boss-champions.js';
import {layoutBoss} from './boss-layout.js';
import {prepareCourt,backdrop,weather,sparks,trails,bloodFloor} from './boss-ring.js';
import {drawBoxer,prepareBoxer} from './boss-boxer.js';
import {fighter} from './boss-minions.js';
import {commands,status,names} from './boss-hud.js';

const finishMs=900,staleMs=1100;
// Keep a late snapshot from winding back a displayed punch. The final
// landing gets its own short tail, even when it hit on the exact buzzer.
export function playbackTime(b,phase,elapsed,previous=b.t){
  const finishing=phase==='ended'&&b.ending;
  if(!finishing&&(phase!=='open'||!b.started||b.loadInMs||b.ending))return b.t;
  const limit=finishing?b.t+finishMs:Math.min(180000,b.t+staleMs);
  return Math.min(limit,Math.max(b.t,previous,b.t+elapsed));
}

// Live playback interpolates a bounded distance past the last room snapshot.
// Manual playback and restored snapshots are reconstructed from event times.
export function createBoss(root,{manual=false}={}){
  const canvas=document.createElement('canvas');
  canvas.className='gm-boss-canvas';
  canvas.setAttribute('role','img');
  const ctx=canvas.getContext('2d',{alpha:false}),d={c:ctx};
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let bg,plates,current,received=0,frame=0,last=0,presented=0,dead=false,locateUntil=-1;
  root.replaceChildren(canvas);
  const ready=Promise.all([prepareCourt(),prepareBoxer(),prepareWeapons()]).then(([images])=>{
    plates=images;
    resume();
  });
  function drawAt(ms){
    if(dead||!current||!plates)return;
    const {scene,phase}=current,b=scene.boss;
    const t=ms??b.t;
    const f=layoutBoss(canvas.width,canvas.height,b,t,motion.matches);
    const time=motion.matches?0:t;
    f.champ=championFor(b.champion);
    if(!bg||bg.height!==canvas.height||bg.dataset.arena!==f.champ.id){
      bg=backdrop(f,plates[f.tall&&f.champ.id==='jinra'?'vertical':f.champ.id]);
      bg.dataset.arena=f.champ.id;
    }
    const impact=b.fight?.last,age=impact?t-impact.at:1000;
    const jolt=!motion.matches&&age>=0&&age<110?(1-age/110)*5:0;
    ctx.save();
    if(jolt){ctx.translate(Math.sin(age*.25)*jolt-6,Math.cos(age*.18)*jolt-6);ctx.scale(1+12/f.w,1+12/f.h);}
    ctx.drawImage(bg,0,0);
    if(!motion.matches){
      weather(ctx,f,time);
      bloodFloor(ctx,f,b);
    }
    const focus=locateUntil>t?scene.focus:null;
    const layer=p=>p.shot?2:p.y>f.boxer.ground+6?1:0;
    const ordered=f.markers.map((p,i)=>[p,b.seats[i]]).sort(([a],[b])=>layer(a)-layer(b)||a.y-b.y);
    for(const [p,a] of ordered)if(layer(p)===0)fighter(d,p,a,f,time,p.n===focus);
    drawBoxer(d,f,b,time,motion.matches);
    if(!motion.matches)trails(ctx,f);
    for(const [p,a] of ordered)if(layer(p)>0)fighter(d,p,a,f,time,p.n===focus);
    if(!motion.matches)sparks(ctx,f,b);
    ctx.restore();
    names(d,f,b,focus);
    status(d,f,b,phase,focus);
    canvas.dataset.ready='true';
  }
  function render(now){
    const b=current.scene.boss;
    presented=manual||motion.matches?b.t:playbackTime(b,current.phase,now-received,presented);
    drawAt(presented);
    last=now;
  }
  function play(now){
    frame=0;
    if(dead||!current||manual||document.hidden||motion.matches)return;
    const b=current.scene.boss;
    const finishing=current.phase==='ended'&&b.ending;
    if(finishing&&now-received>=finishMs){render(now);return;}
    if(!finishing&&(current.phase!=='open'||!b.started||b.loadInMs||b.ending||now-received>staleMs))return;
    const moving=finishing||b.flights?.length||b.fight?.move||b.fight?.vx||b.fight?.jumpAt!=null;
    if(now-last>=(moving?15:31))render(now);
    frame=requestAnimationFrame(play);
  }
  function resume(){
    if(!current||dead)return;
    render(performance.now());
    if(!manual&&!frame)frame=requestAnimationFrame(play);
  }
  function update(v){
    if(dead)return;
    const s=v.scene,b=s.boss,tall=s.viewport.portrait;
    const reset=!current||v.round!==current.round||b.t<current.scene.boss.t;
    if(reset)locateUntil=-1;
    if(s.focus&&s.locate&&s.locate!==current?.scene.locate){
      locateUntil=b.t+4500;
    }
    if(reset||v.phase!==current.phase)presented=b.t;
    if(reset||b.t!==current.scene.boss.t||v.phase!==current.phase)received=performance.now();
    current=v;
    if(canvas.width!==(tall?1080:1920)){
      canvas.width=tall?1080:1920;canvas.height=tall?1920:1080;
      ctx.lineJoin=ctx.lineCap='round';
      bg=null;
    }
    const fight=b.fight;
    const mode=fight?.active?[fight.move?.label||(fight.guard?'Guard':fight.crouch?'Crouch':'Ready'),
      fight.facing>0?'facing right':'facing left',fight.meter+' super',fight.stamina+' stamina',fight.combo+' combo']:
      [b.guard.mode,b.guard.zone,b.guard.reply];
    canvas.setAttribute('aria-label',['Boss, Catch!',championFor(b.champion).name,championFor(b.champion).arena,b.seats.length+' players',
      Object.values(b.bells).filter(x=>x>=3).length+' of 3 bells rung',...mode,b.ending,...commands(b,b.t)].filter(Boolean).join(' · '));
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    current=bg=plates=null;canvas.remove();
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  canvas.dataset.renderer='canvas-2d-skeletal';
  return {canvas,ready,update,drawAt,destroy};
}
