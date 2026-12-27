import {aisleLayout} from './aisle-layout.js';
import {modelSheet} from './aisle-models.js';
import {branch,action} from './aisle-art.js';
import {aisleLabel,paintHud} from './aisle-hud.js';

export function createAisle(root){
  const canvas=document.createElement('canvas');
  canvas.className='gm-aisle-canvas';
  canvas.setAttribute('role','img');
  root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false});
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  const models=modelSheet();
  canvas.dataset.renderer=models.gpu?'three':'canvas';
  let floor,board,phase,received=0,last=0,frame=0,dead=false,focus=0,focusUntil=0;
  const previous=new Map();
  let locate=0;

  function render(now){
    const advance=phase==='open'&&board.started&&!globalThis.__aisleCapture;
    const dt=advance?Math.min(1400,Math.max(0,now-received)):0;
    const time=board.elapsedMs+dt*board.rate;
    const remaining=board.remainingMs/board.rate-dt;
    const {width,height}=canvas;
    if(time>=focusUntil&&focus)for(const p of board.workers)p.focused=false;
    const layout=aisleLayout(width,height,board,time,previous);
    if(!floor)floor=branch(layout,models.paint);
    c.drawImage(floor,0,0);
    action(c,models.paint,layout,board,time,!motion.matches);
    paintHud(c,layout,board,phase,remaining);
    last=now;
  }
  function tick(now){
    frame=0;
    if(dead||!board||document.hidden||phase!=='open'||!board.started||globalThis.__aisleCapture)return;
    if(now-last>=32)render(now);
    if(now-received<1400)frame=requestAnimationFrame(tick);
  }
  function resume(){
    if(dead||!board)return;
    render(performance.now());
    if(!frame)frame=requestAnimationFrame(tick);
  }
  function update(v){
    if(dead)return;
    const s=v.scene.aisle,tall=v.scene.viewport.portrait;
    const crew=v.scene.crew||v.crew||[];
    const names=new Map(crew.filter(p=>!/^Player \d+$/.test(p.label)).map(p=>[p.number,p.label]));
    const width=tall?1080:1920;
    if(width!==canvas.width){
      canvas.width=width;canvas.height=tall?1920:1080;
      floor=null;previous.clear();
    }
    const requested=!!v.scene.locate&&v.scene.locate!==locate;
    locate=v.scene.locate;
    if(focus!==v.scene.focus||requested||s.elapsedMs<board?.elapsedMs){
      focus=v.scene.focus;focusUntil=s.elapsedMs+5000;
    }
    if(phase!==v.phase||board?.elapsedMs!==s.elapsedMs)received=performance.now();
    phase=v.phase;
    board={...s,workers:s.workers.map(p=>({...p,label:names.get(p.n),focused:focus===p.n&&s.elapsedMs<focusUntil}))};
    canvas.setAttribute('aria-label',aisleLabel(s,phase,crew));
    resume();
    canvas.dataset.ready='true';
  }
  function destroy(){
    dead=true;cancelAnimationFrame(frame);
    document.removeEventListener('visibilitychange',resume);
    motion.removeEventListener('change',resume);
    previous.clear();models.dispose();floor=null;board=null;
    canvas.remove();
  }
  document.addEventListener('visibilitychange',resume);
  motion.addEventListener('change',resume);
  return {update,destroy};
}
