// The third column is the visual scale of one tile in world units. Paint only
// scenery, leaving actors, labels, combat telegraphs and feedback untouched.
const lawn=[0,.38,225],water=[2,.5,341],snow=[3,.36,250],planks=[4,.4,305],
  rock=[5,.43,228],paving=[6,.4,260],iron=[7,.34,250],marble=[8,.36,318];
const ground={
  dungeon:{1:marble,2:rock},tavern:{1:planks,2:[4,.2,205]},trails:{1:lawn,2:[1,.31,304]},
  aquarium:{1:[2,.38,517],3:paving},checkpoint:{2:water,3:planks},train:{3:iron},
  farm:{2:[0,.5,274],3:[1,.19,275]},habitat:{3:lawn,5:water},post:{5:lawn},
  cart:{3:snow},lift:{3:marble,5:[4,.21,240]},orchard:{5:lawn,6:water},
  merchant:{2:rock,3:marble,4:planks},air:{1:rock,2:iron,4:water},
  chaser:{2:lawn,4:[0,.28,222]},water:{2:lawn},trade:{1:[2,.64,415],2:lawn},
  temple:{1:paving,2:[6,.24,186]},village:{2:snow},metro:{1:marble,2:iron},food:{3:[5,.35,475]},
  party:{1:water,3:lawn},estate:{1:water,3:paving},raid:{1:marble,3:rock},regiment:{1:lawn,3:paving}
};
// Sky atlas row, layer to receive the backdrop, landscape and portrait horizons.
const horizon={
  train:[2,2,306,340],farm:[0,2,170,202],village:[1,2,192,315],cart:[1,2,108,128],
  water:[3,2,190,304],checkpoint:[3,2,338,495],chaser:[0,1,339,516],
  habitat:[0,2,171,221],post:[0,2,138,176],orchard:[0,2,109,137],food:[3,1,169,261]
};
const cache=new Map();
function load(name) {
  if(!cache.has(name)){
    const img=new Image();
    img.src=new URL('./'+name+'.png',import.meta.url);
    cache.set(name,img.decode().then(()=>img).catch(()=>null));
  }
  return cache.get(name);
}
const tiles=new Map();
function crop(atlas,index){
  if(tiles.has(index))return tiles.get(index);
  const size=atlas.width/3;
  const tile=document.createElement('canvas');
  tile.width=tile.height=384;
  const ctx=tile.getContext('2d');
  ctx.drawImage(atlas,index%3*size+6,Math.floor(index/3)*size+6,size-12,size-12,0,0,384,384);
  tiles.set(index,tile);
  return tile;
}
export async function finishSurface(canvas,id,depth,viewport){
  const {w,h,portrait}=viewport;
  const surface=ground[id]?.[depth];
  const skyline=horizon[id]?.[1]===depth?horizon[id]:null;
  if(!surface&&!skyline)return;
  const [atlas,panorama]=await Promise.all([surface&&load('surfaces'),skyline&&load('skylines')]);
  const ctx=canvas.getContext('2d');
  ctx.save();
  ctx.scale(canvas.width/w,canvas.height/h);
  if(atlas){
    const [type,opacity,size]=surface;
    const tile=crop(atlas,type);
    // Alternate the tile orientation so the edges meet even on a 4K stream.
    const dy=size*(type===4?.88:.71);
    ctx.globalCompositeOperation='source-atop';
    ctx.globalAlpha=opacity;
    for(let j=0;j<h/dy;j++)for(let i=0;i<w/size;i++){
      ctx.save();
      ctx.translate((i+i%2)*size,(j+j%2)*dy);
      ctx.scale(i%2?-1:1,j%2?-1:1);
      ctx.drawImage(tile,0,0,size+.4,dy+.4);
      ctx.restore();
    }
    canvas.materialTile={tile,type,size,dy};
  }
  if(panorama){
    const [row,,a,b]=skyline;
    const high=portrait?b:a;
    const sh=panorama.height/4;
    const sw=Math.min(panorama.width,Math.max(panorama.width*.42,sh*w/high*1.08));
    const sx=(panorama.width-sw)*(row===3?.2:.5);
    const skirt=Math.min(high*.32,69);
    // Feather the lower edge into the animated tree line without modifying the
    // transparency of the authored scene underneath.
    const sky=document.createElement('canvas');
    sky.width=canvas.width;sky.height=Math.ceil(high*canvas.height/h);
    const paint=sky.getContext('2d');
    paint.drawImage(panorama,sx,row*sh+4,sw,sh-9,0,0,sky.width,sky.height);
    const blend=paint.createLinearGradient(0,sky.height*(1-skirt/high),0,sky.height);
    blend.addColorStop(0,'#000');blend.addColorStop(1,'#0000');
    paint.globalCompositeOperation='destination-in';paint.fillStyle=blend;paint.fillRect(0,0,sky.width,sky.height);
    ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';
    ctx.drawImage(sky,0,0,w,high);
  }
  ctx.restore();
}

// Derive tangent-space normals once per material, independent of OBS resolution.
const normals=new Map();
export function normalField({tile,type}){
  if(normals.has(type))return normals.get(type);
  const n=tile.width,c=tile.getContext('2d');
  const rgb=c.getImageData(0,0,n,n).data;
  const slope=new Uint8Array(n*n*4),height=new Float32Array(n*n);
  for(let j=0;j<height.length;j++){
    const k=j*4;
    height[j]=(rgb[k]*.26+rgb[k+1]*.62+rgb[k+2]*.12)/255;
  }
  for(let j=0;j<height.length;j++){
    const k=j*4,i=j%n;
    const dx=height[i?j-1:j]-height[i===n-1?j:j+1];
    const dy=height[j<n?j:j-n]-height[j>=n*(n-1)?j:j+n];
    const inv=127/Math.hypot(dx,dy,.53);
    slope[k]=128+dx*inv;slope[k+1]=128-dy*inv;slope[k+2]=128+.53*inv;slope[k+3]=255;
  }
  normals.set(type,slope);
  return slope;
}
