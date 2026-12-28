// Local hand-trimmed atlas coordinates. All positions are bottom-centre pivots
// so different-height cooks and passengers share the same ground line.
const cook=[
  [44,0,235,310],[375,0,231,311],[653,0,262,310],[989,0,245,311],
  [29,312,265,313],[374,314,198,311],[650,313,270,311],[960,316,283,309],
  [34,627,243,312],[353,627,226,311],[656,626,243,313],[965,626,267,313],
  [29,946,260,308],[349,944,257,310],[679,943,207,311],[967,1010,231,244]
];
const kit=[
  [10,4,500,235],[529,6,486,234],[1030,3,501,240],
  [2,246,511,262],[548,249,430,258],[1017,271,517,235],
  [2,536,508,229],[528,524,481,250],[1025,531,509,229],
  [4,787,508,223],[535,797,475,208],[1020,785,516,222]
];
const food=[
  [13,57,298,234],[324,28,277,268],[618,14,300,290],[941,7,304,296],
  [0,356,306,238],[311,330,290,283],[607,331,321,265],[929,331,325,282],
  [2,635,311,258],[320,637,292,257],[644,651,261,223],[950,636,285,256],
  [0,947,305,284],[305,978,299,269],[617,943,321,308],[941,906,313,333]
];
const clips={cook,kit,food};
const files={cook:'cooks',food:'food',kit:'kit',sun:'sun',pier:'pier',night:'night'};
let loading;
const sheets={};
export function loadMarket(){
  if(!loading)loading=Promise.all(Object.entries(files).map(([name,id])=>new Promise(resolve=>{
    const image=new Image();
    image.onload=()=>{sheets[name]=image;resolve(true)};
    image.onerror=()=>resolve(false);
    image.src=new URL('./ferry-hungry-'+id+'.webp',import.meta.url).href;
  }))).then(results=>results.every(Boolean));
  return loading;
}
export function skyline(boat){
  return sheets[['sun','pier','night'][boat-1]]||sheets.pier||sheets.sun||sheets.night;
}
export function sprite(c,key,index,x,foot,w,h,flip=false){
  const img=sheets[key],clip=clips[key][index];
  if(!img||!clip||w<=0||h<=0)return false;
  const left=Math.round(x-w*.5),top=Math.round(foot-h);
  if(flip){
    c.save();
    c.translate(left+Math.round(w),top);
    c.scale(-1,1);
  }
  c.drawImage(img,...clip,flip?0:left,flip?0:top,Math.round(w),Math.round(h));
  if(flip)c.restore();
  return true;
}

// A continuous bar can have up to fourteen places. Keep each post at its
// native aspect and extend only the planks between the end caps.
export function counter(c,variant,x,y,w,h){
  const src=sheets.kit;
  if(!src){
    c.fillStyle='#753b2c';c.fillRect(x,y+h*.2,w,h*.8);
    return;
  }
  const [sx,sy,sw,sh]=kit[variant];
  const cap=Math.round(Math.min(w*.23,h*.56)),l=Math.round(x),top=Math.round(y),end=l+Math.round(w);
  const z=Math.floor(sw*.236);
  c.drawImage(src,sx,sy,z,sh,l,top,cap,h);
  c.drawImage(src,sx+sw-z,sy,z,sh,end-cap,top,cap,h);
  const span=w-2*cap,pieces=Math.max(1,Math.round(span/h*.6));
  for(let i=0;i<pieces;i++){
    const start=l+cap+Math.round(i*span/pieces);
    const right=l+cap+Math.round((i+1)*span/pieces);
    c.drawImage(src,sx+z,sy,sw-2*z,sh,start,top,right-start,h);
  }
}
