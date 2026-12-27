import {cream,disc,light,surface,words} from './cork-art.js';
import {workshop,room,drawTier} from './cork-workshop.js';
import {paintCorkHud,corkLabel} from './cork-hud.js';

let art;
function load(){
  if(!art){
    const files=['europe','undermine','zaun','masters','apprentices','guests','oak','tools'];
    art=Promise.all(files.map(async file=>{
      const image=new Image();
      image.src=new URL('./cork-'+file+'.webp',import.meta.url).href;
      await image.decode();
      return [file,image];
    })).then(Object.fromEntries).catch(error=>{art=null;throw error});
  }
  return art;
}

function atmosphere(c,s,t){
  const {width:w,height:h}=c.canvas,seed=s.variation||0;
  const night=s.campaign==='undermine';
  const dusk=Math.min(.19,(s.service-1)*.019);
  c.fillStyle='rgba(65,26,69,'+dusk+')';c.fillRect(0,0,w,h);
  light(c,w*(night?.87:.48),h*(night?.62:.27),w*.32,
    night?'#ff921d4f':'#fff5b942');
  if(!t)return;
  for(let i=0;i<48;i++){
    const x=w*(.5+.47*Math.sin(31.3*i+seed)) + 19*Math.sin(i+t*.65);
    const y=h*((i*.313+seed*.01+t*(night?-.025:.012)+1024)%1);
    disc(c,x,y,1+(i%3),1.7,night?'#ffdca487':'#fff4d38c');
  }
}

function remedy(c,rows,event,now){
  if(!event||event.kind!=='mend'||event.n===event.helper)return;
  const progress=(now-event.at)/1550;
  if(progress<0||progress>1)return;
  const all=rows.flatMap(r=>r.people);
  const from=all.find(a=>a.n===event.helper),to=all.find(a=>a.n===event.n);
  if(!from||!to)return;
  for(let i=6;i>=0;i--){
    const u=Math.max(0,progress-i*.024);
    const x=from.x+(to.x-from.x)*u;
    const y=from.y+(to.y-from.y)*u-50-134*4*u*(1-u);
    if(!i)light(c,x,y,68,'#acfff9ee');
    disc(c,x,y,12-i*1.7,12-i*1.7,'#f9fff4');
  }
}

export function createCork(root,{manual=false}={}){
  const canvas=document.createElement('canvas');
  canvas.className='gm-cork-canvas';canvas.setAttribute('role','img');
  canvas.style.cssText='display:block;width:100%;height:100%';
  root.replaceChildren(canvas);
  const c=canvas.getContext('2d',{alpha:false}),motion=matchMedia('(prefers-reduced-motion: reduce)');
  let v,frame=0,last=0,received=0,dead=false,rows,back,key,images={},names,states;
  canvas.dataset.ready='false';
  function drawAt(now){
    if(dead||!v)return;
    const s=v.scene.cork,tall=v.scene.viewport.portrait;
    const w=tall?1080:1920,h=tall?1920:1080;
    const shape=[w,s.campaign,s.variation,s.slots.map(x=>x.n).join('.')].join('/');
    if(shape!==key){
      key=shape;
      canvas.width=w;canvas.height=h;
      back=surface(w,h);
      room(back.getContext('2d'),images,s);
      rows=workshop(w,h,s,images);
    }
    const live=v.phase==='open'&&s.phase!=='waiting'&&!motion.matches;
    const t=motion.matches?0:Math.max(0,now-v.scene.now+(v.scene.elapsed||0))*.001;
    c.drawImage(back,0,0);
    atmosphere(c,s,t);
    for(const row of rows)drawTier(c,row,images,states,names,s.winners,now,t,!s.slots.length);
    if(live)remedy(c,rows,s.lastEvent,now);
    if(!s.slots.length){
      const y=rows[0].people[0].y+rows[0].depth*.5+rows[0].plate/2;
      words(c,'!join   ·   Take a place at the bench',w/2,y,35,cream,w-60,'center',true);
    }
    const dt=Math.max(0,now-v.scene.now);
    paintCorkHud(c,s,v.phase,images,Math.ceil(Math.max(0,s.remainingMs-dt)/1000),v.scene.crew||v.crew||[]);
  }
  function tick(time){
    frame=0;
    if(!v||dead||document.hidden||motion.matches||v.phase!=='open'||v.scene.cork.phase==='waiting')return;
    if(time-last>=32){drawAt(v.scene.now+Math.min(1200,time-received));last=time}
    frame=requestAnimationFrame(tick);
  }
  function resume(){
    if(!v||dead)return;
    drawAt(v.scene.now);
    if(!manual&&!frame)frame=requestAnimationFrame(tick);
  }
  const ready=load().then(data=>{
    if(dead)return;
    images=data;key=null;resume();canvas.dataset.ready='true';
  }).catch(()=>{if(!dead)canvas.dataset.ready='error'});
  function update(snapshot){
    if(dead)return;
    v=snapshot;received=performance.now();
    names=new Map((v.scene.crew||v.crew||[]).map(p=>[p.number,p.label]));
    states=new Map(v.scene.cork.slots.map(m=>[m.n,m]));
    canvas.setAttribute('aria-label',corkLabel(v.scene.cork,v.phase));
    resume();
  }
  function destroy(){
    dead=true;cancelAnimationFrame(frame);
    motion.removeEventListener('change',resume);
    document.removeEventListener('visibilitychange',resume);
    v=back=rows=names=states=null;canvas.remove();
  }
  document.addEventListener('visibilitychange',resume);motion.addEventListener('change',resume);
  return {canvas,ready,update,drawAt,destroy};
}
