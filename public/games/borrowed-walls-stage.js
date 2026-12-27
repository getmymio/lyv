import {layoutWalls} from './borrowed-walls-layout.js';
import {villageSurface,drawVillage} from './borrowed-walls-art.js';
import {drawHud} from './borrowed-walls-hud.js';
export {planWalls} from './borrowed-walls-layout.js';

export function createWalls(root,{manual=false}={}){
  const canvas=document.createElement('canvas');
  canvas.className='gm-borrowed-walls-canvas borrowed-walls-hud';
  canvas.setAttribute('role','img');
  canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
  root.replaceChildren(canvas);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const c=canvas.getContext('2d',{alpha:false}),surface=villageSurface(c);
  canvas.dataset.renderer=surface.kit?'three-orthographic-canvas':'canvas';
  let dead=false,frame=0,last=0,received=0,map,view,w;
  function drawAt(ms){
    if(dead||!w)return;
    const still=motion.matches||view.phase==='paused';
    const t=still?w.t:ms??w.t;
    drawVillage(surface,map,w,t,still);
    drawHud(c,map,view,w.started?t:w.t,still);
    canvas.dataset.ready='true';
    canvas.dataset.owners=String(w.seats.length);
  }
  function play(now){
    frame=0;
    if(dead||!w||document.hidden||motion.matches||view.phase==='paused'||w.ending)return;
    const delta=Math.max(0,now-received);
    if(w.started&&delta>2200)return;
    if(now-last>=31){drawAt(w.t+delta);last=now}
    frame=requestAnimationFrame(play);
  }
  function resume(){
    if(dead||!w)return;
    drawAt(w.t);last=performance.now();
    if(!frame&&!manual)frame=requestAnimationFrame(play);
  }
  function update(v){
    if(dead||!v.scene?.walls)return;
    const tall=!!v.scene.viewport?.portrait;
    const width=tall?1080:1920,height=tall?1920:1080;
    if(width!==canvas.width){canvas.width=width;canvas.height=height}
    if(w?.t!==v.scene.walls.t||view?.phase!==v.phase)received=performance.now();
    view=v;w=v.scene.walls;
    map=layoutWalls(w,width,height);
    canvas.setAttribute('aria-label',['Borrowed Walls',w.seats.length+' households',w.bolts+' bolts',
      w.hint,...(w.commands||[])].filter(Boolean).join(' · '));
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;
    cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    surface.destroy();
    canvas.remove();
    view=map=w=null;
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  return {canvas,drawAt,update,destroy};
}
