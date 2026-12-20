import {scenes as settlements} from './settlements.js';
import {scenes as conflicts} from './conflicts.js';
import {scenes as journeys} from './journeys.js';
import {scenes as legends} from './legends.js';
import {scenes as boards} from './boards.js';
import {scenes as mysteries} from './mysteries.js';
export const scenes={...settlements,...conflicts,...journeys,...legends,...boards,...mysteries};
import {design,flat,names} from './atlas.js';
export function createScene(root) {
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 root.innerHTML='<svg class="gm-artwork" aria-hidden="true"></svg><svg class="gm-labels"></svg>';
 const [art,labels]=root.children;
 let plan,driver,stopped=false,started=false,dead=false,pause=true;
 function fallback(){
   stopped=true;
   root.dataset.gpu='browser';
   root.classList.remove('gm-solid');
   if(plan)art.innerHTML=flat(plan,true);
   driver?.destroy();
   driver=null;
 }
 const motion=()=>driver?.motion(pause||reduce.matches||document.hidden);
 function resize(){
   const rect=root.getBoundingClientRect(),scale=Math.min(devicePixelRatio||1,1920/Math.max(rect.width,rect.height,1));
   driver?.resize(Math.round(rect.width*scale),Math.round(rect.height*scale));
 }
 const observer=new ResizeObserver(resize);
 observer.observe(root);
 const ready=new MutationObserver(()=>{
   if(driver&&!driver.canvas.hidden){
     root.classList.add('gm-solid');
     root.dataset.gpu=driver.kind;
     art.replaceChildren();
   }
 });
 async function init(id){
   try{
     const {createWorld}=await import('./world3d.js');
     if(dead)return;
     const gpu=await createWorld(id,fallback,labels);
     if(dead||stopped){gpu?.destroy();return}
     if(!gpu)return fallback();
     driver=gpu;
     root.insertBefore(driver.canvas,labels);
     ready.observe(driver.canvas,{attributes:true,attributeFilter:['hidden']});
     resize();driver.update(plan);motion();
   }catch(e){console.warn('3D renderer unavailable',e);fallback()}
 }
 reduce.addEventListener('change',motion);
 document.addEventListener('visibilitychange',motion);
 return {
   update(v,changed){
     pause=v.phase==='paused'||(v.phase==='ended'&&!(['dungeon','rift'].includes(v.id)&&v.animating));
     motion();
     if(!changed)return;
     plan=design(scenes[v.id],v.scene);
     for(const element of [art,labels])element.setAttribute('viewBox',`0 0 ${plan.w} ${plan.h}`);
     labels.innerHTML=names(plan);
     if(!driver)art.innerHTML=flat(plan,true);
     if(!started){started=true;void init(v.id)}
     else if(driver)try{driver.update(plan)}catch{fallback()}
   },
   destroy(){
     dead=true;
     ready.disconnect();observer.disconnect();
     reduce.removeEventListener('change',motion);
     document.removeEventListener('visibilitychange',motion);
     driver?.destroy();
     root.replaceChildren();
   }
 };
}
