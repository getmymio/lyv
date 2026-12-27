// Local sprite registration. Atlas rectangles are [left, top, right, bottom]
// in source pixels. The same crops are used for character selection portraits.
export const faceCells=[
  [0,0,412,410],[414,0,830,416],[834,0,1254,415],
  [0,416,393,843],[393,415,833,839],[824,418,1254,840],
  [0,849,429,1248],[427,837,873,1254],[884,841,1244,1254]
];
const parts={
  body:[38,0,385,410],shoulder:[456,26,790,361],hips:[846,19,1248,402],
  bicep:[99,422,315,818],bracer:[535,414,683,813],fist:[824,472,1234,750],
  thigh:[66,821,364,1254],greave:[518,820,706,1252],boot:[822,898,1244,1190]
};

// Midtones for skin, waist sash, trousers and wraps. The darkest fabric still
// catches a bright rim. Builds change the silhouette, never contact timing.
const fighters={
  jinra: {i:0,build:1,   hand:1,   skin:0xc17a50,sash:0xc52717,pants:0x35404c,tape:0xe7d4ae},
  vey:   {i:1,build:.92, hand:.95, skin:0x73758d,sash:0x15786f,pants:0x23343b,tape:0x568d90},
  brann: {i:2,build:1.38,hand:1.32,skin:0x68713e,sash:0x9f381c,pants:0x41251d,tape:0x633a28},
  sova:  {i:3,build:1.02,hand:1,   skin:0x94aeb8,sash:0x639ec4,pants:0x384657,tape:0x96bed2},
  raze:  {i:4,build:1.23,hand:1.25,skin:0x382f31,sash:0xbb4215,pants:0x362f30,tape:0x572513},
  varro: {i:5,build:1.36,hand:1.32,skin:0x843b37,sash:0x631918,pants:0x321820,tape:0x412225},
  silt:  {i:6,build:1.18,hand:1.22,skin:0x87733f,sash:0xad8230,pants:0x345041,tape:0x61502f},
  morrow:{i:7,build:1.17,hand:1.42,skin:0x666d76,sash:0x43468b,pants:0x39394a,tape:0x434757},
  orrin: {i:8,build:1.15,hand:1.08,skin:0x81513e,sash:0x88231a,pants:0x30292a,tape:0x50301e}
};
export const buildFor=id=>Object.hasOwn(fighters,id)?fighters[id]:fighters.jinra;
const rgb=hex=>[hex>>16,(hex>>8)&255,hex&255];
const css=hex=>'#'+hex.toString(16).padStart(6,'0');
const sample=(color,u)=>u<1?color*u:color+(255-color)*Math.min(1,(u-1)*.86);
// The kit's cut ends are sockets for assembly. Fold a narrow strip of the
// adjacent skin or cloth over the rim before articulation exposes it.
function capJoints(px,w,h,key){
  if(!['body','shoulder','bicep','bracer','thigh','greave','boot','hips'].includes(key))return;
  const original=px.slice();
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const k=(y*w+x)*4;
    if(!px[k+3])continue;
    const u=x/w,v=y/h;
    let U=u,V=v;
    if(key==='body'&&u<.26&&v<.5)U=.52-u;
    if(key==='body'&&v>.943){px[k+3]=0;continue;}
    if(key==='shoulder'&&u>.77)U=.77-(u-.77)*.63;
    if(key==='bicep'&&u>.78&&v<.34)U=1.56-u;
    if(key==='bicep'&&v>.81)V=1.62-v;
    if(key==='bracer'&&v<.12)V=.24-v;
    if(key==='thigh'&&u<.25&&v<.34)U=.5-u;
    if(key==='thigh'&&v>.87)V=1.74-v;
    if(key==='greave'){
      if(v<.144)V=.288-v;
      if(v>.89)V=1.78-v;
    }
    if(key==='boot'&&v<.17)V=.34-v;
    if(key==='hips'&&v<.165)V=.33-v;
    if(U===u&&V===v)continue;
    const j=(Math.floor(V*h)*w+Math.floor(U*w))*4;
    const dim=1-Math.min(.43,Math.max(Math.abs(u-U),Math.abs(v-V)));
    if(original[j+3]>100)for(let i=0;i<3;i++)px[k+i]=original[j+i]*dim;
    else px[k+3]=0;
  }
}
function clean(c,key,style){
  const {width:w,height:h}=c.canvas;
  const img=c.getImageData(0,0,w,h),px=img.data;
  const skin=rgb(style.skin),wrap=rgb(style.tape),belt=rgb(style.sash),trouser=rgb(style.pants);
  const alpha=new Uint8Array(w*h);
  capJoints(px,w,h,key);
  for(let i=0;i<alpha.length;i++){
    const a=px[i*4+3];
    px[i*4+3]=alpha[i]=a>170?255:a<75?0:(a-75)*2.68;
  }
  if(key==='head')isolate(alpha,px,w,h);
  for(let i=0;i<alpha.length;i++){
    if(!alpha[i])continue;
    const x=i%w,y=Math.floor(i/w),u=x/w,v=y/h,k=i*4;
    const r=px[k],g=px[k+1],b=px[k+2],light=r*.27+g*.61+b*.12;
    const tape=(key==='bracer'&&v>.5)||(key==='fist'&&(r-b<57||u<.42))||
      ((key==='greave'||key==='boot')&&light>86&&r>b+14);
    const flesh=key==='body'||key==='shoulder'||key==='bicep'||key==='bracer'||key==='fist';
    const band=(key==='hips'||key==='thigh')&&r>g*1.5&&g<b*1.5;
    const beast=style.i===7||style.i===6||style.i===4;
    const bare=beast&&(key==='boot'||key==='greave'||key==='fist');
    const color=bare?skin:tape?wrap:flesh?skin:band?belt:trouser;
    const lum=light/(tape?172:flesh?127:band?72:83);
    const shift=flesh&&!tape&&style.i===0?0:key==='head'?0:style.i===2||beast?.95:.86;
    let cool=0,fire=0;
    for(const j of [1,3,6]){
      const weight=j===1?.56:j===3?.33:.11;
      if(y<j||x<j||!alpha[i-w*j-j])cool+=weight;
      if(y+j>=h||x+j>=w||!alpha[i+w*j+j])fire+=weight;
    }
    const rim=key==='head'?.29:flesh?.24:.48;
    px[k]=7+.92*(r*(1-shift)+sample(color[0],lum)*shift+(cool*108+fire*216)*rim);
    px[k+1]=6+.92*(g*(1-shift)+sample(color[1],lum)*shift+(cool*183+fire*94)*rim);
    px[k+2]=6+.92*(b*(1-shift)+sample(color[2],lum)*shift+(cool*223+fire*21)*rim);
  }
  c.putImageData(img,0,0);
}

// Keep only the head connected to the center pixel of its crop. A few
// wisps on the raw sheet extend into the adjacent row of portraits.
function isolate(alpha,px,w,h){
  const queue=new Uint32Array(w*h),seen=new Uint8Array(w*h);
  const center=(h>>1)*w+(w>>1);
  let start=0,end=1;
  queue[0]=center;seen[center]=1;
  function visit(i){
    if(alpha[i]&&!seen[i]){seen[i]=1;queue[end++]=i;}
  }
  while(start<end){
    const i=queue[start++];
    if(i%w)visit(i-1);
    if((i+1)%w)visit(i+1);
    visit(i-w);visit(i+w);
  }
  for(let i=0;i<seen.length;i++)if(!seen[i])px[i*4+3]=alpha[i]=0;
}

function markings(c,key,style){
  const i=style.i;
  const extra=(i===6||i===7)&&['boot','greave','fist'].includes(key);
  if(!extra&&!['body','shoulder','bicep','bracer'].includes(key)||i===0)return;
  c.save();c.scale(c.canvas.width/100,c.canvas.height/100);
  c.globalCompositeOperation='source-atop';
  c.lineCap='round';
  function stroke(path,color,width){
    c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path));
  }
  if(i===1){
    // Jade traceries run across the sternum, shoulder and forearms.
    const shape=key==='body'?'M17 14L17 43L58 56L93 37M21 16L26 37L57 48L64 23L66 12M58 56L54 88':
      'M5 17L56 9L89 20L16 33L13 44L73 36L49 31M93 45L75 62L34 57';
    stroke(shape,'#0a2834aa',5);stroke(shape,'#37fdc69c',2.4);stroke(shape,'#a9ffdfc7',.85);
  }else if(i===2){
    if(key==='bicep'||key==='bracer'){
      stroke('M-3 43Q52 53 104 43M-3 50Q52 60 104 50','#441b12cc',4);
      stroke('M-3 44Q52 54 104 44','#ebae72b0',.8);
    }
  }else if(i===3){
    const paint='M26 14L55 28L32 34L65 48L51 62M55 28L72 17M32 34L8 22';
    stroke(paint,'#38597c63',2);stroke(paint,'#a9eaffbb',.83);
  }else if(i===4){
    for(let j=0;j<3;j++){
      c.save();c.translate(j*36-8,(j%2)*11);c.rotate((j-1)*.12);
      const split='M3 -1L15 8L14 11L22 14L18 23L28 30L17 37L20 38L12 44L24 51L18 63L32 74L25 85L46 109M18 23L33 17L44 20M14 44L3 39L-5 41M24 51L44 48';
      stroke(split,'#8c260766',5);stroke(split,'#ff5218',1.85);stroke(split,'#ffce68',.56);
      c.restore();
    }
  }else if(i===5){
    c.fillStyle='#240f17a8';
    c.fill(new Path2D('M4 2L87 51L76 54L88 62L-2 14ZM-2 23L66 61L48 57L78 78L-3 35Z'));
  }else if(i===6){
    for(let row=0;row<10;row++)for(let x=(row%2)*7-6;x<112;x+=14){
      const y=row*8;
      c.beginPath();c.moveTo(x-7,y);c.quadraticCurveTo(x-7,y+6,x,y+10);c.quadraticCurveTo(x+7,y+6,x+7,y);
      c.lineWidth=1.7;c.strokeStyle='#141e11ac';c.stroke();
      c.lineWidth=.8;c.strokeStyle='#cadaa073';c.stroke();
    }
  }else if(i===7){
    for(let j=0;j<1350;j++){
      const x=j*31.517%100,y=j*19.938%100;
      c.beginPath();c.moveTo(x,y);c.lineTo(x-1+Math.sin(j*3.13)*2.4,y+3.5);
      c.strokeStyle=j%3?'#fff4db32':'#090a19a4';c.lineWidth=.54;c.stroke();
    }
  }else if(i===8){
    stroke('M29 19L50 40L82 71M54 45L65 48M54 43L53 36','#35110a98',2.1);
    stroke('M29 19L50 40L82 71','#f8ceb08a',.8);
  }
  if(key==='body'&&(i===1||i===3||i===6)){
    c.save();
    const wrap=c.createLinearGradient(25,25,67,82);
    wrap.addColorStop(0,css(style.sash));wrap.addColorStop(.27,css(style.tape));
    wrap.addColorStop(.38,css(style.sash));wrap.addColorStop(.57,'#1e1620');
    wrap.addColorStop(.78,css(style.sash));wrap.addColorStop(1,'#191718');
    const sash=new Path2D('M65 5Q83 39 7 78L12 99Q99 50 93 15Z');
    c.fillStyle=wrap;c.fill(sash);
    c.strokeStyle=i===6?'#d0a74d':'#e1c69c75';c.lineWidth=1;c.stroke(sash);
    stroke('M69 5Q86 40 7 82M72 5Q89 41 7 84','#f6e6c356',.72);
    c.restore();
  }
  c.restore();
}

function makePart(sheet,rect,key,style){
  const [x,y,right,bottom]=rect;
  const canvas=document.createElement('canvas');
  const factor=Math.min(1,384/Math.max(right-x,bottom-y));
  canvas.width=Math.round((right-x)*factor);canvas.height=Math.round((bottom-y)*factor);
  const c=canvas.getContext('2d');
  c.drawImage(sheet,x,y,right-x,bottom-y,0,0,canvas.width,canvas.height);
  clean(c,key,style);
  markings(c,key,style);
  return canvas;
}

const roster=new Map();
let bodySheet,heads,extensions;
export function installSprites(body,faces,limbs){
  bodySheet=body;heads=faces;extensions=limbs;
}
const limbCells={vey:[36,408],raze:[448,817],silt:[860,1204]};
function extension([top,bottom]){
  const sprite=document.createElement('canvas');
  sprite.width=840;sprite.height=Math.floor((bottom-top)*840/1254);
  const c=sprite.getContext('2d');
  c.drawImage(extensions,0,top,1254,bottom-top,0,0,sprite.width,sprite.height);
  return sprite;
}
export function fighterSprites(id){
  if(!Object.hasOwn(fighters,id))id='jinra';
  if(!roster.has(id)){
    const style=fighters[id],result={id,style,color:css(style.sash)};
    for(const [key,cell] of Object.entries(parts))result[key]=makePart(bodySheet,cell,key,style);
    result.head=makePart(heads,faceCells[style.i],'head',style);
    if(limbCells[id])result.extension=extension(limbCells[id]);
    roster.set(id,result);
  }
  return roster.get(id);
}
