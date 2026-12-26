// Each game supplies its own WebGL2 fallback and canvas options.
export async function tryWebGPU(options){
  if(!navigator.gpu)return null;
  let renderer;
  try{
    const {WebGPURenderer}=await import('../vendor/three/three.webgpu.min.js');
    renderer=new WebGPURenderer(options);
    renderer._getFallback=null; // pinned Three r180
    await renderer.init();
    return renderer;
  }catch{
    // r180 dispose() calls setAnimationLoop(null), re-awaiting the failed
    // init() in an unobserved promise. Only release a partially acquired device.
    renderer?.backend?.device?.destroy();
    return null;
  }
}
