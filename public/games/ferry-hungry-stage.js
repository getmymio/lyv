import {loadMarket} from './ferry-hungry-models.js';
import {layoutFerry} from './ferry-hungry-layout.js';
import {harbourSurface,drawHarbour} from './ferry-hungry-art.js';
import {drawHud,honourCards} from './ferry-hungry-hud.js';
export {planFerry} from './ferry-hungry-layout.js';

export function createFerry(root,{manual=false}={}){
  const canvas=document.createElement('canvas');
  canvas.className='gm-ferry-hungry-canvas ferry-hungry-hud';
  canvas.setAttribute('role','img');
  canvas.style.cssText='display:block;width:100%;height:100%;pointer-events:none';
  root.replaceChildren(canvas);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const c=canvas.getContext('2d',{alpha:false}),surface=harbourSurface(c);
  canvas.dataset.renderer='canvas';
  let dead=false,frame=0,last=0,received=0,map,view,f;
  let loaded=false;
  const ready=loadMarket().then(complete=>{
    if(dead)return;
    loaded=true;
    canvas.dataset.materials=complete?'ready':'missing';
    resume();
  });
  // Rotate static result text without advancing the kitchen or running a render loop.
  let cards=[],page=0,rotate;
  function results(ending){
    clearInterval(rotate);
    cards=honourCards(ending);
    page=0;
    if(!manual&&cards.length>1)rotate=setInterval(()=>{
      page=(page+1)%cards.length;
      if(!document.hidden)drawAt(f.t);
    },3500);
  }
  function drawAt(ms){
    if(dead||!f||!loaded)return;
    const still=motion.matches||view.phase==='paused'||!!f.ending;
    const t=still?f.t:ms??f.t;
    drawHarbour(surface,map,f,t,still);
    drawHud(c,map,view,f.started?t:f.t,still,cards[page]);
    canvas.dataset.ready='true';
  }
  function play(now){
    frame=0;
    if(dead||!f||document.hidden||motion.matches||view.phase==='paused'||f.ending)return;
    const delta=Math.max(0,now-received);
    if(f.started&&delta>2200)return;
    if(now-last>=31){drawAt(f.t+delta);last=now}
    frame=requestAnimationFrame(play);
  }
  function resume(){
    if(dead||!f||!loaded)return;
    drawAt(f.t);last=performance.now();
    if(!frame&&!manual)frame=requestAnimationFrame(play);
  }
  function update(v){
    if(dead||!v.scene?.ferry)return;
    const tall=!!v.scene.viewport?.portrait;
    const width=tall?1080:1920,height=tall?1920:1080;
    if(width!==canvas.width){canvas.width=width;canvas.height=height}
    if(f?.t!==v.scene.ferry.t||view?.phase!==v.phase)received=performance.now();
    if(!!f?.ending!==!!v.scene.ferry.ending||view?.round!==v.round)results(v.scene.ferry.ending);
    view=v;f=v.scene.ferry;
    map=layoutFerry(f,width,height);
    canvas.dataset.owners=String(f.seats.length);
    canvas.dataset.events=f.events.map(e=>e.id).join(',');
    canvas.setAttribute('aria-label',['Ferry Hungry',f.seats.length+' cooks',f.special,
      f.manifest.served+' served',f.hint,...f.commands].filter(Boolean).join(' · '));
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;
    clearInterval(rotate);
    cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    surface.destroy();canvas.remove();
    view=map=f=null;
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  return {canvas,ready,drawAt,update,destroy};
}
