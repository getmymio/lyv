import {scenes as settlements} from './settlements.js';
import {scenes as conflicts} from './conflicts.js';
import {scenes as journeys} from './journeys.js';
import {scenes as legends} from './legends.js';
import {scenes as boards} from './boards.js';
import {scenes as mysteries} from './mysteries.js';
import {planTower} from './tower-layout.js';
import {planShop} from './last-shop-layout.js';
import {planCork} from './cork-layout.js';
import {planSeal} from './seal-layout.js';
import {planAisle} from './aisle-layout.js';
import {layoutMillwater} from './millwater-layout.js';
import {planFerry} from './ferry-hungry-layout.js';
import {planWalls} from './borrowed-walls-layout.js';
import {planBoss} from './boss-layout.js';
import {planWagons} from './wagons-layout.js';
export const scenes={...settlements,...conflicts,...journeys,...legends,...boards,...mysteries,tower:planTower,lastshop:planShop,seal:planSeal,cork:planCork,aisle:planAisle,wagons:planWagons,boss:planBoss,millwater:planMillwater,'borrowed-walls':planWalls,'ferry-hungry':planFerry};

function planMillwater(a,scene){
  const {w,portrait}=scene.viewport;
  const width=portrait?1080:1920, scale=w/width;
  a.ground('city','#326568','#192f37');
  for(const plot of layoutMillwater(scene.millwater,width,portrait?1920:1080).lots){
    a.actor(plot.n,plot.x*scale,plot.y*scale,14*scale,'#f6ba54');
  }
}
import {design,flat,names} from './atlas.js';
import {createFarmWalks} from './farm-walk.js';
export function createScene(root) {
 const reduce=matchMedia('(prefers-reduced-motion: reduce)');
 root.innerHTML='<svg class="gm-artwork" aria-hidden="true"></svg><svg class="gm-labels"></svg>';
 const [art,labels]=root.children;
 let plan,driver,stopped=false,started=false,dead=false,pause=true;
 let walks,frame,last;
 function flatWalk(time){
   if(dead||driver||!walks)return;
   const paused=pause||reduce.matches||document.hidden;
   const active=walks.advance(paused?0:Math.min(.085,Math.max(0,(time-last)/1000)));
   last=time;
   for(const {x,y,n,walk} of plan.units){
     const delta=`translate(${walk.x-x} ${walk.y-y})`;
     art.querySelector(`[data-worker="${n}"]`)?.setAttribute('transform',delta);
   }
   if(active&&!paused)frame=requestAnimationFrame(flatWalk);
 }
 function flatView(){
   art.innerHTML=flat(plan,true);
   if(walks){
     cancelAnimationFrame(frame);
     last=performance.now();flatWalk(last);
   }
 }
 function fallback(){
   if(dead)return;
   stopped=true;
   root.dataset.gpu='browser';
   root.classList.remove('gm-solid');
   driver?.destroy();
   driver=null;
   if(plan)flatView();
 }
 const motion=()=>{
   if(dead)return;
   if(driver)driver.motion(pause||reduce.matches||document.hidden);
   else if(walks){
     cancelAnimationFrame(frame);
     last=performance.now();flatWalk(last);
   }
 };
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
     const finishJump=v.id==='climber'&&(v.scene.storm?.ended||v.scene.finish)&&v.scene.replay;
     const finishFarm=v.id==='farm'&&v.phase==='ended'&&v.end==='won';
     if(finishFarm&&!changed)return;
     pause=v.phase==='paused'||(v.phase==='ended'&&!finishFarm&&!finishJump&&!(['dungeon','rift','climber'].includes(v.id)&&v.animating));
     motion();
     if(!changed)return;
     plan=design(scenes[v.id],v.scene);
     if(v.id==='farm'){
       walks??=createFarmWalks();
       // Let the winning errand reach its gate, then stop rendering.
       // Defer the pause until this frame has finished drawing.
       walks.update(plan,reduce.matches,v.round,finishFarm?()=>{
         pause=true;
         queueMicrotask(motion);
       }:null);
       plan.walks=walks;
     }
     for(const element of [art,labels])element.setAttribute('viewBox',`0 0 ${plan.w} ${plan.h}`);
     labels.innerHTML=names(plan);
     walks?.mount(labels);
     if(!driver)flatView();
     if(!started){started=true;void init(v.scene.league?'league':v.id)}
     else if(driver)try{driver.update(plan)}catch{fallback()}
   },
   destroy(){
     dead=true;
     cancelAnimationFrame(frame);
     ready.disconnect();observer.disconnect();
     reduce.removeEventListener('change',motion);
     document.removeEventListener('visibilitychange',motion);
     driver?.destroy();
     root.classList.remove('gm-solid');
     delete root.dataset.gpu;
     root.replaceChildren();
   }
 };
}
