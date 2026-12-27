// Addresses belong to the simulation. Here they occupy street frontages, never tiles.
// Rebuilding from the public seed keeps both OBS views and late spectators in sync.
const rect=(x,y,w,h)=>({x:x-w/2,y:y-h/2,w,h});
const sequence=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const slots=[6,1,2,3,4,0,7,8,9,10,11];
export function randomStream(seed){
  let n=seed|0;
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296);
}

// Give the market streets more frontage than the two roads at the edge of town.
function frontages(n,rows,random){
  const lengths=Array(rows).fill(0);
  const weights=lengths.map((_,i)=>.76+.29*Math.sin(Math.PI*i/(rows-1))+.22*random());
  for(let i=0;i<n;i++){
    const load=weights.map((w,j)=>(lengths[j]+.5)/w);
    lengths[load.indexOf(Math.min(...load))]++;
  }
  return lengths;
}

export function layoutMillwater(model,width=1920,height=1080){
  const tall=height>width,scale=Math.min(width/(tall?1080:1920),height/(tall?1920:1080));
  const seed=model.seed??0,random=randomStream(717+seed*38093);
  const seats=model.seats||[],count=Math.max(1,...seats.map(p=>p.address.charCodeAt(0)-64));
  const byId=new Map(seats.map(p=>[p.address,p.n]));
  const rows=(tall?[0,4,6,8,9,10,11,12,13,14]:[0,3,3,4,5,5,6,6,7,7])[count];
  const lengths=frontages(12*count,rows,random);
  const top=(tall?130:105)*scale,bottom=(tall?100:72)*scale;
  const ch=(height-top-bottom)/(rows+.51),phase=seed*2.4;
  // Headland and meander. All banks, vessels, quays and bridges use the same function.
  const riverWidth=width*(count>5 ? 0.054:.082);
  const river=y=>width*((count>5 ? 0.047:.068)+.024*Math.sin(y/height*9+phase)+.018*Math.cos(y/height*5-1));
  const bank=y=>river(y)+riverWidth*.5;
  const sites=[],streets=[],alleys=[[],[]];
  const main=Math.floor((rows-1)*.5);
  for(let r=0;r<rows;r++){
    const n=lengths[r],base=top+(r+.76)*ch,angle=random()*6;
    const wave=x=>base+ch*(.19*Math.sin(5*x/width+phase-.7)+.085*Math.cos(8*x/width+angle));
    const left=Math.max(bank(base-ch*.5),bank(base+ch*.5),bank(base))+(count===1 ? 0.053:.024)*width;
    const right=width*(.983-(r===0||r===rows-1 ? 0.036:.003)-.037*random());
    const gap=n>4 ? 0.37:.23,cuts=n>=8?2:1;
    const spacing=(right-left)/(n+gap*cuts);
    const cw=Math.min(spacing*.96,ch*1.38),unit=Math.min(cw,ch);
    const split=clamp(Math.round(n*(cuts===1 ? 0.51+.12*Math.sin(r+phase):.33+.084*Math.cos(r+phase))),1,n-1);
    const lane=x=>wave(x)+.472*ch;
    const points=sequence(81,j=>{const x=width*(j/76-.025);return {x,y:lane(x)}});
    const street={points,rail:r===main,unit,row:r,bridge:r===main||r===rows-1&&rows>4};
    streets.push(street);
    let cursor=left;
    for(let j=0;j<n;j++){
      if(j===split||cuts===2&&j===Math.round(n*.68)){
        const ax=cursor+gap*spacing*.5;
        alleys[j===split?0:1].push({x:ax,y:wave(ax)});
        cursor+=gap*spacing;
      }
      const x=cursor+spacing*(.5+.038*(random()-.5)),y=wave(x)+ch*(random()-.5)*.072;
      cursor+=spacing;
      const tagY=y+.282*ch;
      sites.push({x,y,cw,ch,tagY,unit,row:r,s:unit/108,side:lane(x+10)>lane(x-10)?1:-1,
        roofBounds:rect(x,y-.09*ch,cw*.95,ch*.68),labelBounds:rect(x,tagY,cw*.96,ch*.28)});
    }
  }
  // Assign contiguous groups from the far side of each neighbourhood.
  // Each ward's centre is civic, and its closest neighbour is the first claim.
  const lots=[],wards=[];
  sites.sort((a,b)=>tall?a.y-b.y:a.x-b.x);
  for(let i=0;i<count;i++){
    const group=sites.slice(i*12,i*12+12),letter=String.fromCharCode(65+i);
    const cx=group.reduce((n,p)=>n+p.x,0)/12,cy=group.reduce((n,p)=>n+p.y,0)/12;
    group.sort((a,b)=>Math.hypot(a.x-cx,a.y-cy)-Math.hypot(b.x-cx,b.y-cy));
    const hall=group.shift();
    group.sort((a,b)=>Math.hypot(a.x-hall.x,a.y-hall.y)-Math.hypot(b.x-hall.x,b.y-hall.y));
    group.unshift(hall);
    group.forEach((site,k)=>{
      const address=letter+(k||'H'),n=byId.get(address);
      Object.assign(site,{ward:i,slot:k?slots[k-1]:5,address,n});
      if(n!=null)lots.push(site);
    });
    wards.push({i,letter,sites:group});
  }
  lots.sort((a,b)=>a.n-b.n);
  return {width,height,tall,scale,seed,sites,wards,lots,streets,alleys,river,bank,riverWidth,
    hud:{top:{x:0,y:0,w:width,h:top},bottom:{x:0,y:height-bottom,w:width,h:bottom}}};
}
