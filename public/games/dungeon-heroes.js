import * as T from '../vendor/three/three.core.min.js';

// Each model is a two-sided relief for the vaults' fixed orthographic lens.
// Reconstruct rounded volume from distance to the outline, add shallow
// engraved detail, then reuse the resulting mesh for all seats in a class.
// Texture coordinates are in the original local PNGs, including their alpha.
import {frame} from './dungeon-frames.js';

export function sculpt(image,bounds,mirror,steps){
 const [x0,y0,x1,y1]=bounds;
 const w=x1-x0,h=y1-y0,nx=Math.round(steps*w/h),ny=steps;
 const grid=document.createElement('canvas');
 grid.width=nx+1;grid.height=ny+1;
 const ctx=grid.getContext('2d',{willReadFrequently:true});
 ctx.imageSmoothingQuality='high';
 ctx.drawImage(image,x0,y0,w,h,0,0,nx+1,ny+1);
 const data=ctx.getImageData(0,0,nx+1,ny+1).data;
 const stride=nx+1,len=stride*(ny+1);
 const dist=new Float32Array(len);
 for(let i=0;i<len;i++){
   const edge=i<stride||i>=len-stride||i%stride===0||i%stride===nx;
   if(!edge&&data[4*i+3]>105)dist[i]=Math.min(dist[i-1]+1,dist[i-stride]+1,
     dist[i-stride-1]+1.414,dist[i-stride+1]+1.414);
 }
 for(let i=len-stride-2;i>=stride+1;i--)if(dist[i]){
   dist[i]=Math.min(dist[i],dist[i+1]+1,dist[i+stride]+1,dist[i+stride+1]+1.414,dist[i+stride-1]+1.414);
 }
 const vertices=[],uv=[],faces=[];
 // Share boundary vertices between both sides. Transparent holes, handles
 // and gaps between limbs stay open when the meshes cast their shadows.
 const back=new Uint16Array(len);
 for(let j=0;j<=ny;j++)for(let i=0;i<=nx;i++){
   const idx=j*stride+i,f=i/nx,g=j/ny;
   const X=(f-.5)*w/h*(mirror?-1:1),Y=1-g;
   const U=(x0+w*f)/image.width,V=1-(y0+h*g)/image.height;
   const br=(data[idx*4]*.3+data[idx*4+1]*.59+data[idx*4+2]*.11)/255;
   const span=Math.min(1,dist[idx]/(steps*.21));
   const depth=.128*Math.sqrt(span*(2-span))+.017*br*Number(span>0);
   // Lean the sculpt away from the ground plane, toward the lens.
   const mid=Y*.35;
   vertices.push(X,Y,mid+depth);
   uv.push(U,V);
 }
 for(let i=0;i<len;i++){
   if(!dist[i]){back[i]=i;continue}
   back[i]=vertices.length/3;
   vertices.push(vertices[3*i],vertices[3*i+1],.7*vertices[3*i+1]-vertices[3*i+2]);
   uv.push(uv[2*i],uv[2*i+1]);
 }
 for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
   const a=i+j*stride,b=a+1,c=a+stride,d=c+1;
   if(Math.max(data[4*a+3],data[4*b+3],data[4*c+3],data[4*d+3])<42)continue;
   const tri=(p,q,r)=>{
     if(mirror)[p,r]=[r,p];
     faces.push(p,q,r);
     if(dist[p]||dist[q]||dist[r])faces.push(back[r],back[q],back[p]);
   };
   tri(a,c,b);tri(b,c,d);
 }
 const shape=new T.BufferGeometry();
 shape.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
 shape.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
 shape.setIndex(faces);shape.computeVertexNormals();
 return shape;
}

export function dungeonModels(party,vault){
 function atlas(img){
   const map=new T.Texture(img);
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true;
   const material=new T.MeshStandardMaterial({map,emissiveMap:map,emissive:0xffffff,emissiveIntensity:.38,
     roughness:.73,metalness:.04,alphaTest:.53,side:T.FrontSide});
   return {img,material,map};
 }
 const people=atlas(party),objects=atlas(vault);
 return {
   get(key){
     const hero=!!key.split(':')[2],{material,img}=hero?people:objects;
     return {material,geometry:()=>sculpt(img,frame(key),key.endsWith(':right'),hero?42:56)};
   },
   dispose(){for(const sheet of [people,objects]){sheet.map.dispose();sheet.material.dispose();}}
 };
}
