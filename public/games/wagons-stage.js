import {paintWorld,paintWagon,artRenderer} from './wagon-art.js';
import {landscape,outing} from './wagons-outdoors.js';
import {wagonLayout} from './wagons-layout.js';
import {badge,drawRoadbook,drawLink} from './wagons-hud.js';

export function createWagons(root) {
  const canvas=document.createElement('canvas'),ctx=canvas.getContext('2d',{alpha:false});
  canvas.className='gm-wagons-canvas';
  canvas.setAttribute('role','img');
  root.replaceChildren(canvas);
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let current,crew,plots,tag='',last=0,received=0,frame=0,dead=false;
  const focusTimes=new Map(),pop=new Map();
  function paint(now){
    const {scene,phase}=current;
    const b=scene.wagons,{width:w,height:h}=canvas,tall=w<h;
    const dt=phase==='open'&&b.started&&!globalThis.__wagonsCapture?
      Math.min(1200,Math.max(0,now-received))*b.rate:0;
    const actual=b.elapsedMs+dt;
    const time=motion.matches?0:actual;
    const finale=b.phase==='supper'||b.phase==='ended';
    const empty=!b.seats.length;
    const seats=empty?[{n:0,pack:'lamp'}]:b.seats;
    const active=plots.filter(p=>focusTimes.get(p.n)>actual);
    const focus=active.find(p=>p.n===scene.focus)??active.at(-1);
    paintWorld(ctx,w,h,{stop:b.stop,finale,time,plots,tall,light:b.dishes,won:b.wins>=2});
    if(!finale)landscape(ctx,w,h,b,plots,time);
    const at=new Map(plots.map(p=>[p.n,p]));
    for(const [i,p] of plots.entries()){
      const a=seats[i],partner=at.get(a.partner);
      if(partner&&!finale&&(a.n===focus?.n||(a.n<partner.n&&actual-pop.get(a.n)<1300))){
        drawLink(ctx,p,partner,time);
      }
    }
    const actors=[];
    for(const [i,p] of plots.entries()){
      const a=seats[i],delta=actual-(pop.get(a.n)??-10000);
      const focused=focusTimes.get(p.n)>actual;
      const cy=p.y-p.label*.48;
      const personOffset=finale?null:outing(ctx,p,a,b,time,actual,dt);
      if(focused){
        ctx.fillStyle='#ffdc8250';ctx.beginPath();ctx.ellipse(p.x,cy+p.body*.26,p.body*.56,p.body*.14,0,0,Math.PI*2);ctx.fill();
        ctx.strokeStyle='#ffe598';ctx.lineWidth=3;ctx.stroke();
      }
      const dog=finale&&a.stamps?.find(z=>/dog|pup|pip/i.test(z.guest));
      const opts={n:a.n||1,time,stop:b.stop,finale,
        personOffset,plot:finale?null:p,found:a.found,rescueAt:a.rescueAt,active:!a.parked,parked:a.parked,rescued:finale?!!a.stamps?.length:a.rescued,
        guest:dog?.guest??(finale?a.stamps?.[0]?.guest:a.guest),gift:a.gift,working:!!(a.gift&&!a.rescued)};
      paintWagon(ctx,p.x,cy,p.body,{...opts,layer:'camp'});
      actors.push({p,a,opts,cy,focused,delta,feet:cy+(personOffset?.y||0)+p.body*.295});
    }
    actors.sort((a,b)=>a.feet-b.feet);
    for(const {p,opts,cy} of actors){
      paintWagon(ctx,p.x,cy,p.body,{...opts,layer:'walker'});
    }
    for(const {a,p,focused,delta} of actors){
      if(empty)continue;
      badge(ctx,p,a,{focused,focus:focus===p,name:crew.get(a.n),time,actual,delta,dt,finale,craft:b.craft,rate:b.rate,hunt:b.huntWinners.includes(a.n)});
    }
    drawRoadbook(ctx,b,{w,h,tall,phase,actual,time,dt,finale,
      focused:focus&&b.seats.find(a=>a.n===focus.n),name:crew.get(focus?.n)});
    last=now;
  }
  function loop(now){
    frame=0;
    if(dead||document.hidden||current?.phase!=='open'||!current.scene.wagons.started||
       globalThis.__wagonsCapture||motion.matches||now-received>1300)return;
    if(now-last>=31)paint(now);
    frame=requestAnimationFrame(loop);
  }
  function resume(){
    if(!current||dead||document.hidden)return;
    paint(performance.now());
    if(!frame&&!globalThis.__wagonsCapture)frame=requestAnimationFrame(loop);
  }
  function update(v){
    if(dead)return;
    const s=v.scene,b=s.wagons,tall=s.viewport.portrait;
    const before=current?.scene.wagons;
    if(!before||b.elapsedMs<before.elapsedMs||b.ticket!==before.ticket){focusTimes.clear();pop.clear()}
    if(b.elapsedMs!==before?.elapsedMs||current?.phase!==v.phase)received=performance.now();
    const seat=s.focus;
    if(seat&&(seat!==current?.scene.focus||s.locate!==current?.scene.locate||v.turn!==current?.turn)){
      focusTimes.set(seat,b.elapsedMs+4800);
    }
    b.seats.forEach((a,i)=>{
      const old=before?.seats[i];
      if(old&&(old.rescued!==a.rescued||old.found!==a.found))pop.set(a.n,b.elapsedMs);
    });
    current=v;
    crew=new Map((s.crew||v.crew||[]).map(p=>[p.number,p.label]));
    const world=b.ending?4:b.stop;
    const key=world+(tall?'t':'w')+b.seats.map(a=>a.n).join(',');
    if(key!==tag){
      tag=key;canvas.width=tall?1080:1920;canvas.height=tall?1920:1080;
      plots=wagonLayout(canvas.width,canvas.height,b.seats.length?b.seats:[{n:0}],world);
    }
    canvas.setAttribute('aria-label',['Where the Wagons Were',b.title,'Ticket '+b.ticket,
      b.seats.length+' wagons',b.chairs+' of '+b.target+' chairs',b.ending,...b.commands].filter(Boolean).join(' · '));
    resume();
    canvas.dataset.renderer=artRenderer();
    canvas.dataset.ready='true';
  }
  function destroy(){
    dead=true;cancelAnimationFrame(frame);document.removeEventListener('visibilitychange',resume);
    motion.removeEventListener('change',resume);canvas.remove();current=null;
  }
  document.addEventListener('visibilitychange',resume);
  motion.addEventListener('change',resume);
  return {update,destroy};
}
