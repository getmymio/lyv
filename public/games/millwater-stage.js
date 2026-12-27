import {layoutMillwater} from './millwater-layout.js';
import {loadValley,paintGround,paintTown} from './millwater-valley.js';
import {paintKit} from './millwater-art.js';
import {paintHud,placeLabels} from './millwater-hud.js';
import {leafFall,animateCity} from './millwater-motion.js';

// Cache land and rooftops separately, preserving the street map across upgrades.
// Vehicles, light changes, jobs and chat overlays are drawn live.
function valleyKey(city,tall){
  return [tall,city.seed,city.spans,city.required,...city.seats.map(p=>[p.n,p.address,p.business,p.floors,p.lit,p.mode,+p.upgraded].join('/')),
    ...city.wards.map(w=>[+!!w.spans,+w.clock,+w.clockLit,...(w.annexes||[])].join('/'))].join('|');
}

export function createMillwater(root,{manual=false}={}){
  const canvas=document.createElement('canvas'),back=document.createElement('canvas');
  const ground=document.createElement('canvas'),windows=document.createElement('canvas');
  const terrain=ground.getContext('2d',{alpha:false}),lights=windows.getContext('2d');
  canvas.className='gm-millwater-canvas';
  canvas.setAttribute('role','img');
  canvas.dataset.renderer='three-orthographic-canvas';
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const c=canvas.getContext('2d',{alpha:false}),background=back.getContext('2d',{alpha:false});
  let view,city,map,plots,names,d,leaves,key,frame=0,last=0,received=0,dead=false,locator=-1;
  let assets,terrainKey;
  const ready=loadValley().then(sheets=>{
    if(dead)return;
    assets=sheets;
    canvas.dataset.materials=assets.every(Boolean)?'ready':'missing';
    if(view)update(view);
  });
  root.replaceChildren(canvas);

  function drawAt(ms){
    if(dead||!city||!assets)return;
    const t=ms??city.t;
    c.drawImage(back,0,0);
    animateCity(d,map,city,plots,t,motion.matches,leaves,windows);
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
    if(canvas.width!==(tall?1080:1920)){
      canvas.width=ground.width=windows.width=back.width=tall?1080:1920;
      canvas.height=ground.height=windows.height=back.height=tall?1920:1080;
      leaves=leafFall(canvas.width,canvas.height);
      d=paintKit(c);
    }
    canvas.setAttribute('aria-label',['Millwater',m.seats.length+' builders',m.lit+' of '+m.target+' floors lit',
      m.spans+' of '+m.required+' spans',m.reason,...(m.commands||[])].filter(Boolean).join(' · '));
    if(!assets)return;
    plots=new Map(m.seats.map(p=>[p.n,p]));
    names=new Map((v.scene.crew||[]).map(p=>[p.number,p.name||p.label]));
    const fingerprint=valleyKey(m,tall);
    if(fingerprint!==key){
      const layer=[tall,m.seed,m.spans,m.required,...m.seats.map(p=>p.address)].join('|');
      if(layer!==terrainKey){
        map=layoutMillwater(city,canvas.width,canvas.height);
        paintGround(paintKit(terrain),map,city,assets);
        terrainKey=layer;
      }
      background.drawImage(ground,0,0);
      paintTown(paintKit(background),lights,map,city,plots,assets);
      key=fingerprint;
    }
    resume();
  }
  function destroy(){
    if(dead)return;
    dead=true;
    cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    view=city=map=plots=names=d=leaves=null;
    ground.width=windows.width=back.width=back.height=0;
    canvas.remove();
  }
  motion.addEventListener('change',resume);
  document.addEventListener('visibilitychange',resume);
  return {canvas,ready,drawAt,update,destroy};
}
