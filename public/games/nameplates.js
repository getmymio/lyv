import {html} from '../ui.js';

// Use the public seat label only. An anonymous room already identifies the
// player by number, so leave out the redundant "Player 7" text.
const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter(undefined,{granularity:'grapheme'}):null;
const split=s=>segmenter?Array.from(segmenter.segment(s),c=>c.segment):Array.from(s);
const measure=c=>/[ilI1 .']/u.test(c)?.34:/[mwMW@…]/u.test(c)?.91:/[A-Z0-9_]/u.test(c)?.67:/[a-z-]/u.test(c)?.56:1;
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b));

export function identity(n,p){
 const label=String(p?.label||'').trim();
 const name=label==='Player '+n?'':label;
 const chars=split(name),widths=chars.map(measure);
 return {n,name,chars,widths,length:widths.reduce((a,b)=>a+b,0)};
}

// Explicit lengths keep fallback fonts and multilingual chat inside the
// same measured SVG bounds on the OBS, WebGPU and offline surfaces.
export function fitName(id,size,maxWidth){
 const {n,name,chars,widths,length}=id;
 const seat=Math.ceil(size*(.6+String(n).length*.59));
 if(!name)return {id,size,seat,b:seat,d:Math.ceil(size*1.44),text:''};
 const pad=Math.ceil(size*.57),available=Math.max(.92,(maxWidth-seat-pad)/size);
 const limit=available*1.16;
 let text=name,em=length;
 if(length>limit){
   let count=1;
   em=widths[0];
   while(count<chars.length&&em+widths[count]+.84<=limit)em+=widths[count++];
   text=chars.slice(0,count).join('');
   if(em+.84<=limit){text+='…';em+=.84}
 }
 const run=Math.ceil(Math.min(available,em)*size);
 return {id,size,seat,b:seat+pad+run,d:Math.ceil(size*1.44),text,run};
}

export function plateArt(box,x,y,color,selected=false,fill='#081624',climb=false){
 const {id:{n,name},size,seat,b,d,text,run}=box;
 const left=-b/2,top=-d/2,tint=selected?'#ffe087':color;
 const title=html('#'+n+(name?' '+name:''));
 const numberX=left+seat/2;
 return `<g data-nameplate="${n}" transform="translate(${x} ${y})" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="700" text-anchor="middle" aria-label="${title}">
  <title>${title}</title>
  <rect ${climb?'data-plate="" ':''}x="${left}" y="${top}" width="${b}" height="${d}" rx="${size*.34}" fill="${fill}" fill-opacity=".94" stroke="${tint}" stroke-width="${selected?1.8:1}" stroke-opacity="${selected?1:.84}"/>
  ${text?`<rect x="${left+1}" y="${top+1}" width="${seat-1}" height="${d-2}" rx="${size*.26}" fill="${tint}" fill-opacity="${selected?.97:.23}"/>`:''}
  <text x="${numberX}" y="${size*.34}" fill="${selected&&text?'#291d11':'#fff'}" font-weight="800">${n}</text>
  ${text?`<text data-username="" x="${seat/2}" y="${size*.34}" textLength="${run}" lengthAdjust="spacingAndGlyphs" fill="#fff" direction="ltr" unicode-bidi="isolate">${html(text)}</text>`:''}
 </g>`;
}

// Prefer the designed anchor above the actor, then its feet or a flank.
// Shorten a long handle before letting it drift across another player.
export function locatePlate(id,size,body,preferred,surface){
 const {w,h,cap,used,bodies}=surface;
 const clear=(x,y,b,d,rects)=>!rects.some(r=>Math.abs(r.x-x)*2<r.b+b+4&&Math.abs(r.y-y)*2<r.d+d+4);
 const {x,y,b,d}=body;
 let best,score=Infinity;
 const widths=[9.6,6.5,4.85];
 for(const [i,limit] of widths.entries()){
   const box=fitName(id,size*(i===2?.9:1),limit*size);
   const bw=box.b,dh=box.d,dx=(b+bw)/2+4,dy=(d+dh)/2+4;
   const hx=preferred.side?x+preferred.side*dx:x,hy=preferred.side?y:preferred.below?y+dy:y-dy;
   function tryPlace(u,v,penalty,force=false){
     const px=clamp(Math.round(u),Math.ceil(bw/2)+3,w-Math.ceil(bw/2)-3);
     const py=clamp(Math.round(v),Math.ceil(dh/2)+cap,h-Math.ceil(dh/2)-cap);
     const cost=i*size*1.6+penalty+Math.hypot(px-hx,py-hy)*.55;
     if(cost>=score||!clear(px,py,bw,dh,used)||(!force&&!clear(px,py,bw,dh,bodies)))return;
     score=cost;
     best={...box,x:px,y:py};
   }
   tryPlace(hx,hy,0);
   if(score===0)break;
   for(const sign of [-1,1]){
     tryPlace(x,y+sign*dy,2);
     tryPlace(x+sign*dx,y,3);
     for(const side of [-1,1])tryPlace(x+sign*bw*.37,y+side*dy,5);
   }
   if(best&&score<(i+1)*size*1.6)break;
   // Search concentric rings only for dense formations and packed boards.
   for(let ring=1;ring<=5&&score>(i*1.6+ring)*size;ring++){
     for(let j=0;j<12;j++){
       const angle=j*Math.PI/6;
       tryPlace(hx+Math.cos(angle)*size*ring*1.2,hy+Math.sin(angle)*size*ring*1.2,ring*size*.68);
     }
   }
   if(!best&&i===widths.length-1){
     // Look along the edges of crowded groups before falling back to a
     // screen-wide search. Starting at the left edge can cross the whole map.
     for(const r of [...used,...bodies]){
       const dx=(r.b+bw)/2+3,dy=(r.d+dh)/2+3;
       if(best){
         const reach=Math.abs(best.x-hx)+Math.abs(best.y-hy)+1;
         if(Math.abs(r.x-hx)>dx+reach||Math.abs(r.y-hy)>dy+reach)continue;
       }
       const u=clamp(hx,r.x-dx,r.x+dx),v=clamp(hy,r.y-dy,r.y+dy);
       for(const sign of [-1,1]){
         tryPlace(r.x+sign*dx,v,0);
         tryPlace(u,r.y+sign*dy,0);
       }
     }
     for(let row=0;row<h/(dh+5)&&!best;row++)for(const sign of [-1,1]){
       for(let col=0;col<=Math.ceil(w/(bw+5));col++){
         tryPlace(bw/2+4+col*(bw+5),hy+sign*row*(dh+5),0,true);
       }
     }
   }
 }
 return best;
}
