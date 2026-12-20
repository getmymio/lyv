// Shared opt-in atmosphere for the tactical WebGL stages. Both passes use a
// host-driven clock, so pausing the broadcast freezes light and motes too.
import * as T from '../vendor/three/three.module.min.js';
const moods={
  aram:['#9ce5ff','#daf8ff',.068,-1],
  doom:['#ff8047','#ffae48',.078,1],
  corners:['#ffdc93','#ffe197',.074,-.6],
  rift:['#fff4a0','#c0ff91',.052,-.3],
  battler:['#9dfdff','#67eeff',.045,.23]
};
export function atmosphere(world){
  const params={clock:{value:0},tint:{value:new T.Color()},sun:{value:new T.Color()},
    width:{value:1200},height:{value:675},strength:{value:.05},wind:{value:1}};
  const sky=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms:params,transparent:true,depthWrite:false,depthTest:false,
    vertexShader:`varying vec2 uvScreen;
      void main(){uvScreen=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`varying vec2 uvScreen;
      uniform float strength; uniform vec3 sun; uniform float clock;
      void main(){
        vec2 p=uvScreen-.5;
        float diagonal=(p.x-.48*p.y)*24.+sin(clock*.13)*.77;
        float bands=sin(diagonal)*.25+sin(.43*diagonal)*.39+sin(diagonal*2.14)*.17+.18;
        float light=max(bands,0.)*(.93-p.y)*strength;
        float shade=smoothstep(.09,.52,dot(p,p))*.48;
        vec3 ink=mix(vec3(.008,.009,.045),sun,light/max(.01,shade+light));
        gl_FragColor=vec4(ink,shade+light);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder=500;sky.frustumCulled=false;world.add(sky);
  const points=new T.BufferGeometry();
  const values=[];
  for(let i=0;i<168;i++)values.push(i*131%173/173,i*287%181/181,1+(i*241%151)/151);
  points.setAttribute('position',new T.Float32BufferAttribute(values,3));
  const flecks=new T.Points(points,new T.ShaderMaterial({
    uniforms:params,blending:T.AdditiveBlending,transparent:true,depthTest:false,depthWrite:false,
    vertexShader:`uniform float width,height,wind,clock;
      varying float sheen;
      void main(){
        float t=clock+position.x*8.;
        float size=position.z;
        vec2 p=fract(position.xy+vec2((sin(1.6*t+position.y)*12.+t*18.)/width,wind*t*(10.+size*21.)/height));
        sheen=.38+.3*sin(t*1.7+position.z*30.);
        gl_PointSize=size*2.35;
        gl_Position=vec4(p*2.-1.,0.,1.);
      }`,
    fragmentShader:`varying float sheen; uniform vec3 tint;
      void main(){
        float r=length(gl_PointCoord-.5);
        gl_FragColor=vec4(tint,sheen*(1.-smoothstep(.05,.51,r)));
        #include <colorspace_fragment>
      }`
  }));
  flecks.renderOrder=501;flecks.frustumCulled=false;world.add(flecks);
  return {
    clock:params.clock,
    set(mode,w,h){
      const [sun,mote,strength,wind]=moods[mode];
      params.sun.value.set(sun);params.tint.value.set(mote);params.strength.value=strength;
      params.width.value=w;params.height.value=h;params.wind.value=wind;
    },
    dispose(){
      for(const layer of [sky,flecks]){
        world.remove(layer);layer.geometry.dispose();layer.material.dispose();
      }
    }
  };
}

// Instanced, depth-tested light spill. Only the soft edge glows over stone.
export function lanternMaterial(clock){
  return new T.ShaderMaterial({
    uniforms:{clock},blending:T.AdditiveBlending,transparent:true,depthWrite:false,
    vertexShader:`varying vec2 local;varying vec3 tone;
      void main(){
        local=uv*2.-1.;
        tone=instanceColor;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`uniform float clock; varying vec2 local; varying vec3 tone;
      void main(){
        float halo=max(0.,1.-length(local));
        gl_FragColor=vec4(tone,halo*halo*halo*(.72+sin(5.*clock)*.08));
        #include <colorspace_fragment>
      }`
  });
}

// Keep the nine crops independent so bilinear and mip sampling cannot bleed
// one region of the atlas into another. Share the decoded canvases between
// renderers. Every renderer owns and disposes its own GPU textures.
let loading,tiles;
function loadSurfaces(){
  if(!loading)loading=new Promise(resolve=>{
    const source=new Image();
    source.decoding='async';
    source.onerror=()=>resolve(null);
    source.onload=()=>{
      try{
        const side=Math.floor(Math.min(source.naturalWidth,source.naturalHeight)/3);
        if(side<16){resolve(null);return;}
        tiles=Object.fromEntries(['grass','soil','water','snow','oak','basalt','paving','iron','violet'].map((key,i)=>{
          const canvas=document.createElement('canvas'),size=side-10;
          canvas.width=canvas.height=size;
          canvas.getContext('2d').drawImage(source,i%3*side+5,Math.floor(i/3)*side+5,size,size,0,0,size,size);
          return [key,canvas];
        }));
        resolve(tiles);
      }catch{resolve(null);}
    };
    source.src=new URL('./surfaces.png',import.meta.url).href;
  });
  return loading;
}
export function surfaceMaterials(repaint){
  let closed=false;
  const maps=new Map(),stamps=new Map(),weight={value:tiles?1:0};
  // WebGL2 immutable texture storage cannot be resized in place. Allocate
  // full-size placeholders, then paint into them when decoding completes.
  function blankTile(){
    const page=document.createElement('canvas');
    page.width=page.height=408;
    return page;
  }
  function texture(key){
    if(!maps.has(key)){
      const texture=new T.CanvasTexture(tiles?.[key]||blankTile());
      texture.wrapS=texture.wrapT=T.MirroredRepeatWrapping;
      texture.colorSpace=T.SRGBColorSpace;
      texture.anisotropy=4;
      maps.set(key,texture);
    }
    return maps.get(key);
  }
  // Keep the existing hand-painted light and relief visible under the scan.
  function layer(map,key,opacity,operation='soft-light'){
    map.wrapS=map.wrapT=T.MirroredRepeatWrapping;
    const paint=()=>{
      const c=map.image.getContext('2d');
      c.save();
      c.globalAlpha=opacity;c.globalCompositeOperation=operation;
      c.drawImage(tiles[key],0,0,map.image.width,map.image.height);
      c.restore();
      map.needsUpdate=true;
    };
    if(tiles)paint();
    else{
      stamps.set(map,paint);
      map.addEventListener('dispose',()=>stamps.delete(map));
    }
    return map;
  }
  if(!tiles)loadSurfaces().then(loaded=>{
    if(!loaded||closed)return;
    for(const [key,map] of maps){
      const page=map.image;
      page.getContext('2d').drawImage(loaded[key],0,0,page.width,page.height);
      map.needsUpdate=true;
    }
    for(const paint of stamps.values())paint();
    stamps.clear();
    weight.value=1;
    repaint();
  });
  return {texture,layer,weight,dispose(){
    closed=true;
    for(const map of maps.values())map.dispose();
    maps.clear();stamps.clear();
  }};
}

// Paint refraction directly into the river diffuse. The red mask channel
// identifies water so neither the bridge nor the lane markers are displaced.
export function flowingRiver(material,mask,clock,atlas,mode,size){
  const [land,road,brightness]={
    aram:['snow','iron',1.52],
    corners:['soil','oak',1.04],
    rift:['grass','paving',.83],
    doom:['soil','basalt',1.62]
  }[mode];
  const uvScale=new T.Vector2(size.w/(185*size.k),size.h/(147*size.k));
  material.onBeforeCompile=shader=>{
    shader.uniforms.flowMask={value:mask};
    shader.uniforms.roadTile={value:atlas.texture(road)};
    shader.uniforms.bankTile={value:atlas.texture(land)};
    shader.uniforms.currentTile={value:atlas.texture('water')};
    shader.uniforms.tileScale={value:uvScale};
    shader.uniforms.roadGain={value:brightness};
    shader.uniforms.surfaceMix=atlas.weight;
    shader.uniforms.riverTime=clock;
    shader.fragmentShader=`uniform sampler2D flowMask,roadTile,bankTile,currentTile;
    uniform vec2 tileScale;
    uniform float riverTime,surfaceMix,roadGain;
`+shader.fragmentShader.replace('#include <map_fragment>',`
      vec2 coords=vMapUv;
      vec3 zones=texture2D(flowMask,coords).rgb;
      float wet=zones.r;
      vec2 v=coords*vec2(171.,245.);
      float shimmer=sin(v.y+sin(v.x*.33-riverTime)*2.+2.*riverTime);
      float lace=cos(v.x*.79+v.y*.57+sin(v.y*.43+riverTime));
      coords.xy+=vec2(shimmer,lace)*.002*wet;
      vec3 diffuseMap=texture2D(map,coords).rgb;
      vec2 tile=coords*tileScale;
      vec3 rock=texture2D(roadTile,tile).rgb;
      vec3 bank=texture2D(bankTile,tile*.82).rgb;
      vec3 water=texture2D(currentTile,tile+vec2(.016,-.031)*riverTime).rgb;
      // Retain the scene's palette even where the water tile represents lava.
      vec3 albedo=mix(sqrt(bank),sqrt(rock)*roadGain,zones.b);
      vec3 surface=diffuseMap*clamp(.29+1.36*albedo,.42,1.89);
      surface=mix(surface,diffuseMap*(.34+water.g*3.47),wet);
      diffuseMap=mix(diffuseMap,surface,surfaceMix*.78);
      float glint=smoothstep(1.4,2.,shimmer+lace);
      diffuseColor.rgb*=diffuseMap*(1.+wet*(.12*shimmer+.70*glint));
    `);
  };
}
