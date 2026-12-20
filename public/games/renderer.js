import {finishSurface} from './materials.js';
import {createEffects} from './effects.js';

// Draw the scenery once at the output resolution. Moving these planes in the
// compositor avoids redrawing millions of pixels on every idle animation frame.

const ns='http://www.w3.org/2000/svg';
const xml=node=>new XMLSerializer().serializeToString(node);
const sheet=()=>document.createElement('canvas');
const tactical=new Set(['aram','corners','doom','rift']);
const canvasScenes=new Set([...tactical,'arena','horde','battler','nonogram']);
const retroScenes=new Set(['arena','horde','nonogram']);
let grain;

function paper() {
  if (grain) return grain;
  const tile=sheet();
  tile.width=tile.height=192;
  const ctx=tile.getContext('2d');
  if(!ctx) return 'none';
  const pixels=ctx.createImageData(192,192);
  let seed=9317;
  for(let i=0;i<pixels.data.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const tone=seed<2147483648?0:255;
    pixels.data[i]=pixels.data[i+1]=pixels.data[i+2]=tone;
    pixels.data[i+3]=(seed>>>24)%10;
  }
  ctx.putImageData(pixels,0,0);
  grain='url('+tile.toDataURL()+')';
  return grain;
}

async function paintPlane({source,depth},defs,width,height,box,id,viewport) {
  const image=new Image();
  // Self-contained artwork, including gradient references local to this plane.
  const art=`<svg xmlns="${ns}" width="${width}" height="${height}" viewBox="${box}" preserveAspectRatio="none">${defs}${source}</svg>`;
  image.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(art);
  await image.decode();
  const canvas=sheet();
  canvas.width=width; canvas.height=height;
  const ctx=canvas.getContext('2d');
  if(!ctx) throw Error('No 2D context');
  ctx.drawImage(image,0,0,width,height);
  // Distant scenery takes on more of the skylight. Keep the alpha channel
  // untouched so each silhouette remains independent.
  if(depth<4) {
    const haze=ctx.createLinearGradient(0,0,0,height);
    haze.addColorStop(0,'#abaeff00');
    haze.addColorStop(.61,'#e2e0fc');
    haze.addColorStop(1,'#ffd5be00');
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=.025*(4-depth);
    ctx.fillStyle=haze;
    ctx.fillRect(0,0,width,height);
    ctx.globalCompositeOperation='source-over';
    ctx.globalAlpha=1;
  }
  await finishSurface(canvas,id,depth,viewport);
  canvas.dataset.depth=depth;
  canvas.style.setProperty('--drift-x',(.155*depth)+'%');
  canvas.style.setProperty('--drift-y',(.12*depth)+'%');
  canvas.style.setProperty('--period',(24-depth*1.65)+'s');
  return canvas;
}

export function createScene(root) {
  root.innerHTML='<div class="gm-planes" aria-hidden="true"></div><div class="gm-artwork"></div><canvas class="gm-world" hidden></canvas><div class="gm-labels"></div><canvas class="gm-effects" aria-hidden="true"></canvas>';
  const [back,front,canvas,labels,particles]=root.children;
  let special,world,module,failed=false;
  let terrain,loading=false,planes,still=true;
  function lost(){
    terrain?.destroy();terrain=null;
    root.classList.remove('gm-composited','gm-miniatures');
    root.dataset.gpu='browser';
    if(planes)back.replaceChildren(...planes);
  }
  function compose(){
    if(!terrain||disposed)return;
    try{
      if(retroScenes.has(value.id)){
        if(!world||!width||failed)return;
        terrain.setPlanes([canvas],value.scene.viewport);
        canvas.after(terrain.canvas);
        root.classList.add('gm-composited');
      }else if(planes){
        terrain.setPlanes(planes,value.scene.viewport);
        back.replaceChildren(terrain.canvas);
        root.classList.toggle("gm-miniatures",terrain.models);
      }
    }catch{lost();}
  }
  async function startTerrain(id){
    loading=true;
    try{
      const {createTerrain}=await import('./terrain.js');
      if(disposed)return;
      const driver=await createTerrain(id,retroScenes.has(id),lost);
      if(!driver)return;
      if(disposed){driver.destroy();return;}
      terrain=driver;root.dataset.gpu=driver.kind;
      terrain.update(value.scene);compose();terrain?.motion(still);
    }catch{lost();}
  }
  const fx=createEffects(particles);
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const observer=new ResizeObserver(resize);
  let value,art,latestArt,cacheKey,token=0,width=0,height=0,disposed=false;
  let visible=true;
  const viewport=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;motion();});
  root.style.setProperty('--grain',paper());
  observer.observe(root);
  viewport.observe(root);
  window.addEventListener('resize',resize);
  document.addEventListener('visibilitychange',motion);
  reduced.addEventListener('change',motion);

  // Load WebGL only for active 3D games. The library never opens ten contexts.
  function fallback(){
    failed=true;
    world?.destroy();
    world=null;
    lost();
    canvas.hidden=true;
    labels.replaceChildren();
    root.classList.remove('gm-solid','gm-models');
    if(latestArt) displayArt();
  }
  canvas.addEventListener('webglcontextlost',fallback);
  async function startWorld(id){
    special=id;
    try {
      module=await (id==='climber'?import('./climber3d.js'):
        id==='battler'?import('./battler3d.js'):tactical.has(id)?import('./frontier3d.js'):
        id==='nonogram'?import('./retro.js'):import('./survival.js'));
      if(disposed || failed) return;
      const create=module.createClimb||module.createBattle||module.createRetro;
      world=create(canvas);
      world.resize(width,height);
      world.update(value.scene);
      canvas.hidden=false;
      canvas.setAttribute('aria-label',front.firstElementChild.getAttribute('aria-label'));
      canvas.setAttribute('role','img');
      root.classList.add(id==='climber'?'gm-models':'gm-solid');
      if(!retroScenes.has(id))root.dataset.gpu='webgl2';
      else compose();
      if(module.battleLabels||module.climbLabels) labels.innerHTML=labelArt(value.scene);
      motion();
    } catch { fallback(); }
  }
  function labelArt(scene){
    return '<svg class="gm-illustration" viewBox="0 0 '+scene.viewport.w+' '+scene.viewport.h+'">'+(module.battleLabels||module.climbLabels)(reduced.matches?{...scene,animating:false}:scene)+'</svg>';
  }

  function resize(){
    if(disposed) return;
    const rect=particles.getBoundingClientRect();
    // OBS can change the browser resolution without reloading the page.
    const ratio=Math.min(window.devicePixelRatio||1,4096/Math.max(1,rect.width,rect.height));
    const px=Math.round(rect.width*ratio),py=Math.round(rect.height*ratio);
    if(!px || !py || (width===px && height===py)) return;
    width=px;
    height=py;
    fx.resize(width,height);
    world?.resize(width,height);
    if(world&&retroScenes.has(value?.id))compose();
    refresh();
  }

  function refresh() {
    if(!width || !art || !failed && canvasScenes.has(value?.id)) return;
    const key=width+'x'+height+'|'+art.box+'|'+art.key;
    if(cacheKey===key) return;
    cacheKey=key;
    const current=++token;
    if(!art.layers.length){root.classList.remove('gm-rendered');return;}
    // Keep the previous frame visible while new geometry or artwork decodes.
    // Otherwise chat bursts can make the lighting and models flicker.
    if(!planes||planes[0]?.width!==width||planes[0]?.height!==height)root.classList.remove('gm-rendered');
    Promise.all(art.layers.map(layer=>paintPlane(layer,art.defs,width,height,art.box,value.id,value.scene.viewport))).then(result=>{
      if(current!==token || disposed) return;
      if(planes)for(const old of planes)old.width=old.height=1;
      planes=result;
      if(terrain)compose();
      else back.replaceChildren(...planes);
      root.classList.add('gm-rendered');
    }).catch(()=>{
      // The intact SVG is the fallback for old embedded browsers and failed decodes.
      if(current===token) {
        root.classList.remove('gm-rendered');
        back.replaceChildren();
        cacheKey=null;
      }
    });
  }

  function motion(){
    if(disposed) return;
    const frozen=reduced.matches || !visible || document.hidden || value?.phase==='paused';
    if(still!==frozen){still=frozen;terrain?.motion(frozen);}
    root.classList.toggle('gm-still',frozen);
    for(const svg of [front.firstElementChild,labels.firstElementChild]) {
      if(!svg) continue;
      if(reduced.matches) svg.setCurrentTime?.(10);
      if(frozen || (svg===front.firstElementChild && root.classList.contains('gm-solid'))) svg.pauseAnimations?.();
      else svg.unpauseAnimations?.();
    }
    world?.motion(frozen,reduced.matches);
    root.classList.toggle('gm-flight',!!value?.animating && !frozen);
    fx.motion(frozen,reduced.matches);
  }

  function displayArt(){
      front.innerHTML=latestArt();
      const svg=front.firstElementChild;
      const defs=[...svg.querySelectorAll(':scope > defs')].map(xml).join('');
      const layers=[...svg.querySelectorAll(':scope > g[data-depth]')].map(g=>({
        source:xml(g),depth:Number(g.dataset.depth)
      }));
      art={defs,layers,box:svg.getAttribute('viewBox'),key:defs+layers.map(l=>l.source).join('')};
      refresh();
  }

  function update(v,markup) {
    const last=value;
    value=v;
    if(!loading&&v.id!=='climber'&&(!canvasScenes.has(v.id)||retroScenes.has(v.id)))startTerrain(v.id);
    if(markup) {
      // Build fallback artwork on demand from the latest state after context loss.
      latestArt=markup;
      try {terrain?.update(v.scene);}catch{lost();}
      if(!world || !canvasScenes.has(v.id)) displayArt();
      if(!special && (v.id==='climber'||canvasScenes.has(v.id))) startWorld(v.id);
      else if(world) {
        try {
          world.update(v.scene);
          if(retroScenes.has(v.id))terrain?.render();
          if(module.battleLabels||module.climbLabels) labels.innerHTML=labelArt(v.scene);
        } catch { fallback(); }
      }
    }
    motion();
    if(last?.id===v.id && v.turn>last.turn && !reduced.matches && visible && !document.hidden) {
      fx.react(v,root);
    }
  }
  resize();
  return {update,destroy(){
    disposed=true;
    token++;
    observer.disconnect();
    viewport.disconnect();
    reduced.removeEventListener('change',motion);
    window.removeEventListener('resize',resize);
    document.removeEventListener('visibilitychange',motion);
    fx.destroy();
    terrain?.destroy();
    canvas.removeEventListener('webglcontextlost',fallback);
    world?.destroy();
    for(const layer of planes||[])layer.width=layer.height=1;
    planes=art=latestArt=value=null;
    particles.width=particles.height=canvas.width=canvas.height=1;
    back.replaceChildren();front.replaceChildren();labels.replaceChildren();
  }};
}
