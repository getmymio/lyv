import {portLayout} from './port-layout.js';
import {portFlat,portLabels} from './port-ink.js';

export function createPort(root){
  root.innerHTML='<svg class="port-print" aria-hidden="true"></svg><svg class="port-labels" aria-label="Streamopoly board"></svg>';
  const [print,labels]=root.children;
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let v,l,driver,dead=false,frame=0,previous=0,received=0,turn=-1,page=0,pageAt=0,signature='',clock;
  const pick=e=>{
    if(!l||v.scene.done)return;
    const b=root.getBoundingClientRect(),x=l.w*(e.clientX-b.left)/b.width,y=l.h*(e.clientY-b.top)/b.height;
    const i=l.tiles.find(t=>Math.abs(t.x-x)<=t.w/2&&Math.abs(t.y-y)<=t.h/2)||
      l.hubs.find(t=>Math.abs(t.x-x)<102&&y>=t.y-95&&y<=t.y+110);
    if(i)root.dispatchEvent(new CustomEvent('portpick',{detail:i.i+1,bubbles:true}));
  };
  root.addEventListener('click',pick);
  function ink(fresh=false){
    labels.innerHTML=portLabels(l,v.scene,v,fresh,page);
    clock=labels.querySelector('[data-port-time]');
  }
  function fallback(e){
    if(dead)return;
    if(e)console.warn('Using the vector port',e);
    cancelAnimationFrame(frame);
    driver?.destroy();driver=null;
    root.dataset.gpu='browser';
    if(l)print.innerHTML=portFlat(l,v.scene);
  }
  function render(dt=0){
    try{driver?.render(dt)}catch(e){fallback(e)}
  }
  function animate(now){
    if(dead||!driver)return;
    if(!document.hidden&&!reduce.matches&&v?.phase==='open'&&now-previous>=31){
      render(Math.min(.12,(now-previous)*.001));previous=now;
    }
    frame=requestAnimationFrame(animate);
  }
  function resize(){
    if(!l||!driver)return;
    const b=root.getBoundingClientRect(),k=Math.min(1,b.width*devicePixelRatio/l.w);
    driver.resize(Math.round(l.w*k),Math.round(l.h*k));
    render(reduce.matches||v.phase!=='open'?2:0);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(root);
  async function load(){
    if(new URLSearchParams(location.search).get('gpu')==='off')return fallback();
    try{
      const {portWorld}=await import('./port-world.js');
      if(dead)return;
      const world=await portWorld(fallback);
      if(dead){world.destroy();return}
      driver=world;root.insertBefore(world.canvas,labels);
      if(l)world.update(l,v.scene);
      resize();
      if(driver){print.replaceChildren();root.dataset.gpu=driver.kind;frame=requestAnimationFrame(animate)}
    }catch(e){fallback(e)}
  }
  void load();
  const tick=setInterval(()=>{
    if(!v)return;
    const now=performance.now();
    if(v.scene.done&&v.scene.seats.length>12&&now-pageAt>6100){
      pageAt=now;page=(page+1)%Math.ceil(v.scene.seats.length/12);ink();
    }
    if(v.remaining!=null&&v.phase==='open'&&clock){
      const left=Math.ceil(Math.max(0,v.remaining-now+received)/1000)+'s';
      if(clock.textContent!==left)clock.textContent=left;
    }
  },200);
  return {update(value){
    v=value.phase==='ended'&&!value.scene.done?{...value,scene:{...value.scene,done:true}}:value;
    received=performance.now();
    const s=v.scene,next=JSON.stringify([s.viewport.portrait,s.hot,s.round,s.done,s.seats.map(u=>[u.number,u.pos,u.tier])]);
    const fresh=turn>=0&&turn!==v.turn&&!s.done;
    if(turn!==v.turn){page=0;pageAt=received}
    turn=v.turn;
    const changed=signature!==next;
    signature=next;
    l=portLayout(s);
    for(const el of [print,labels])el.setAttribute('viewBox',`0 0 ${l.w} ${l.h}`);
    ink(fresh);
    if(!driver)print.innerHTML=portFlat(l,s);
    else if(changed)try{driver.update(l,s);resize()}catch(e){fallback(e)}
  },destroy(){
    dead=true;clearInterval(tick);cancelAnimationFrame(frame);observer.disconnect();
    root.removeEventListener('click',pick);driver?.destroy();root.replaceChildren();delete root.dataset.gpu;
  }};
}
