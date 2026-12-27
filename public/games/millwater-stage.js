import {layoutMillwater} from './millwater-layout.js';
import {paintKit} from './millwater-art.js';
import {paintHud,placeLabels} from './millwater-hud.js';
import {leafFall,animateCity} from './millwater-motion.js';

// Keep the illustrated valley in one raster cache per output. Clock, active
// construction, supply arcs, rotating wheels, tram movement and HUD draw live.
function valleyKey(city,tall){
  return [tall,...city.seats.map(p=>[p.n,p.business,p.floors,p.lit,p.mode,+p.upgraded].join('/')),
    ...city.wards.map(w=>[+!!w.spans,+w.clock,+w.clockLit,...(w.annexes||[])].join('/'))].join('|');
}

export function createMillwater(root,{manual=false}={}){
  const canvas=document.createElement('canvas'),back=document.createElement('canvas');
  canvas.className='gm-millwater-canvas';
  canvas.setAttribute('role','img');
  canvas.dataset.renderer='three-orthographic-canvas';
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const c=canvas.getContext('2d',{alpha:false}),background=back.getContext('2d',{alpha:false});
  let view,city,map,plots,names,d,leaves,key,frame=0,last=0,received=0,dead=false,locator=-1;
  root.replaceChildren(canvas);

  function drawAt(ms){
    if(dead||!city)return;
    const t=ms??city.t;
    c.drawImage(back,0,0);
    animateCity(d,map,city,plots,t,motion.matches,leaves);
    const focus=t<locator?view.scene.focus:null;
    placeLabels(d,map,plots,names,focus,t,motion.matches);
    paintHud(d,map,city,plots,names,focus,view.phase,city.started?t:city.t,city.showHelp);
    canvas.dataset.ready='true';
    canvas.dataset.owners=String(plots.size);
  }
  function play(now){
    frame=0;
    if(dead||!city||manual||document.hidden||motion.matches||view.phase==='paused')return;
    const active=city.started&&!city.ending&&view.phase==='open';
    if(active&&now-received>2500)return;
    if(now-last>=31){
      drawAt(active?Math.min(360000,city.t+Math.max(0,now-received)):city.t+Math.max(0,now-received));
      last=now;
    }
    frame=requestAnimationFrame(play);
  }
  function resume(){
    if(dead||!city)return;
    drawAt(city.t);last=performance.now();
    if(!frame&&!manual)frame=requestAnimationFrame(play);
  }
  function update(v){
    if(dead||!v.scene?.millwater)return;
    const m=v.scene.millwater,tall=!!v.scene.viewport?.portrait;
    if(!city||m.t<city.t)locator=-1;
    if(v.scene.focus&&(v.scene.focus!==view?.scene.focus||v.scene.locate!==view?.scene.locate))locator=m.t+6000;
    if(!city||city.t!==m.t||v.phase!==view?.phase)received=performance.now();
    view=v;city=m;
    plots=new Map(m.seats.map(p=>[p.n,p]));
    names=new Map((v.scene.crew||[]).map(p=>[p.number,p.name||p.label]));
    const fingerprint=valleyKey(m,tall);
    if(fingerprint!==key){
      if(canvas.width!==(tall?1080:1920)){
        canvas.width=back.width=tall?1080:1920;
        canvas.height=back.height=tall?1920:1080;
        leaves=leafFall(canvas.width,canvas.height);
        d=paintKit(c);
      }
      map=layoutMillwater(city,canvas.width,canvas.height);
      paintKit(background).valley(map,city,plots);
      key=fingerprint;
    }
    canvas.setAttribute('aria-label',['Millwater',m.seats.length+' builders',m.lit+' of '+m.target+' floors lit',
      m.spans+' of '+m.required+' spans',m.reason,...(m.commands||[])].filter(Boolean).join(' · '));
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;
    cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    view=city=map=plots=names=d=leaves=null;
    back.width=back.height=0;
    canvas.remove();
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  return {canvas,drawAt,update,destroy};
}
