// Small painted pieces, shared by the stage and its signwriter.
const ink='#241222';
export const cream='#fff3ce',gold='#ffce6c',mint='#98ffdc',coral='#ff9c7a';
export const num=n=>String(n).padStart(2,'0');
export function surface(w,h){
  const layer=document.createElement('canvas');
  layer.width=Math.ceil(w);layer.height=Math.ceil(h);
  return layer;
}
export function shade(c,x,y,u,v,...stops){
  const g=c.createLinearGradient(x,y,u,v);
  stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));
  return g;
}
export function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
export function draw(c,path,fill,edge=ink,w=1.8){
  const p=new Path2D(path);
  c.lineJoin='round';c.lineCap='round';
  if(fill){c.fillStyle=fill;c.fill(p)}
  if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
}
export function oval(c,x,y,w,h,color,edge=null,b=1){
  c.beginPath();c.ellipse(x,y,w,h,0,0,Math.PI*2);
  c.fillStyle=color;c.fill();
  if(edge){c.lineWidth=b;c.strokeStyle=edge;c.stroke()}
}
export function words(c,label,x,y,size,color,width,align='center',serif=false){
  c.save();
  c.textAlign=align;c.textBaseline='middle';
  c.font='bold '+size+'px '+(serif?'Georgia,serif':'"Segoe UI",Arial,sans-serif');
  c.fillStyle=color;
  c.fillText(label,x,y,width);
  c.restore();
}
export function pearl(c,x,y,r){
  const g=c.createRadialGradient(x-.35*r,y-.45*r,r*.1,x,y,r);
  ['#fff','#b5fff2','#539bbd','#2d4379','#b4fcff'].forEach((color,i)=>g.addColorStop(i/4,color));
  oval(c,x,y,r,r,g,'#392639',r*.13);
}
export function silver(c,x,y,r){
  oval(c,x,y+1,r,r,'#665560',ink,1.4);
  oval(c,x,y-1,r*.93,r*.93,shade(c,x-r,y-r,x+r,y+r,'#b7bbcf','#fffcec','#9498ad','#fdf9e8'));
  oval(c,x,y-1,r*.6,r*.6,'#fff1','#87788b',r*.13);
  c.save();c.translate(x,y-1);c.scale(r,r);draw(c,'M0 -.46L.29 0 0 .46 -.29 0Z','#756579',null);c.restore();
}

export function vial(c,x,y,h,juice,mask=false){
  c.save();c.translate(x,y);c.scale(h/50,h/50);
  const glass='M-7 -41L7 -41L7 -31C29 -18 18 -1 9 0H-9C-20 -1 -27 -19 -7 -31Z';
  draw(c,glass,shade(c,-15,-30,15,0,'#dbfbf4','#47536b','#cee2cd','#5e4565'));
  draw(c,'M-14 -21Q-6 -17 0 -21Q9 -24 14 -21Q19 -10 9 -3L-9 -3Q-18 -9 -14 -21Z',
    shade(c,0,-21,0,-3,juice,'#392249',juice),null);
  oval(c,0,-21,14,2.8,juice);
  draw(c,'M-6 -42L-7 -50L7 -50L6 -42Z','#ce8342');
  draw(c,'M-10 -43H10V-38H-10Z',gold);
  draw(c,'M-11 -12Q-13 -18 -8 -24M-5 -27L-4 -28M8 -6L11 -9',null,'#fffeee',2.8);
  if(mask)draw(c,'M-7 -30H7V-26H-7Z','#ecd8b8',ink,1.2);
  c.restore();
}

const colours=[
  ['#68e4cd','#236266','#103743'],['#ff9273','#bb3543','#4c1631'],['#b5a0ff','#6951a9','#36285f'],
  ['#ffc758','#ba5623','#5e2631'],['#89c9ff','#4266b3','#222855'],['#e5f185','#59833a','#254338'],
  ['#f8a3ce','#b43f75','#551844'],['#f1e1be','#948873','#463544']
];
const faces=[['#ffdc9c','#db7d59'],['#e39b66','#a34e37'],['#ffdfb1','#ea885b'],['#b96c4a','#6c332c']];
const hair=['#612c24','#34202a','#a7321d','#ffe1a1','#644151','#f9e6d8'];
export function uniform(n){
  // The first 24 pair every coat with three hairstyles. Vary the cut and
  // complexion independently on later rows, even if the room grows slowly.
  const row=Math.floor((n-1)/24);
  return {coat:colours[(n*3+5)%8],locks:hair[(n*11+1)%6],hat:(n+row)%4,
    skin:faces[(n*7+1+row+Math.floor(row/4))%4]};
}
function brewer(c,n){
  const {coat:[hi,mid,lo],locks,hat,skin}=uniform(n);
  const felt=shade(c,-33,-12,28,24,hi,mid,lo);
  const face=shade(c,-12,0,8,40,...skin);
  // Shoulders, coat lapels and a clasp.
  draw(c,'M-39 61Q-34 31 0 31Q36 32 39 61Z',felt,ink,3);
  draw(c,'M-26 36L-9 58L0 45L10 57L26 34Z','#f8d399');
  oval(c,0,53,5,5,gold,ink,1.6);
  draw(c,'M-28 24L-40 13Q-43 30 -26 31L24 31Q43 29 40 13L27 21Z',face);
  draw(c,'M-33 14Q-32 -16 0 -15Q38 -15 32 19Q30 44 1 46Q-30 45 -33 14Z',face,ink,2.8);
  // Uneven forelock and curls.
  draw(c,'M-34 26Q-44 -4 -23 -9L29 -10Q44 6 31 27L25 11L20 15Q19 6 12 4Q8 13 -8 13L-5 7Q-13 15 -23 14L-25 11Z',locks);
  draw(c,'M-29 12L-24 6M-19 9L-10 4M25 6L30 10',null,'#ffcb7660',2);
  for(const d of [-1,1]){
    oval(c,d*21,30,5.5,3.1,'#e747405e');
    oval(c,d*13+2,24,3.7,6.4,'#241326');
    oval(c,d*13+1,21.4,1.6,1.9,'#fffaeb');
    if(n%5===3)oval(c,d*12+2,25,11,10,'#a3faf51a',ink,2.3);
  }
  draw(c,'M-2 33Q2 37 6 32',null,'#572637',1.9);
  if(n%3===0)draw(c,'M0 32C-14 26 -10 38 -19 33Q-12 47 0 37Q13 47 20 32C9 38 11 27 0 32Z',locks,ink,1);
  // Four cuts from the milliner, each with a gold-edged band.
  const hats=[
    'M-35 0Q-35 -38 -1 -34Q22 -34 40 -16L27 -8L31 0Z',
    'M-33 -3Q-20 -38 4 -46L31 -42L11 -33Q17 -16 34 -7Z',
    'M-36 -3C-64 -14 -33 -36 -22 -31Q-1 -54 17 -34Q51 -39 33 -8Z',
    'M-34 -4L-26 -30Q-10 -35 0 -27Q28 -46 30 -22L32 -8Z'
  ];
  draw(c,hats[hat],shade(c,-24,-35,10,2,hi,mid,lo),ink,2.8);
  draw(c,'M-31 -10Q-4 -16 31 -11L34 -4Q0 -6 -35 -2Z','#49212a');
  draw(c,'M-44 0Q-5 -10 44 -4L47 0Q-24 10 -44 4Z',felt,ink,2.5);
  draw(c,'M-42 0Q-18 -6 27 -5',null,'#ffd992',1.8);
  if(n%2)draw(c,'M-21 -8Q-34 -11 -34 -23L-37 -20Q-44 -28 -40 -45Q-25 -42 -24 -26L-28 -27Z',
    shade(c,-40,-42,-24,-15,'#fffec9','#feb249','#c43637'),ink,1.3);
  else draw(c,'M-17 -9Q-33 -10 -38 -21Q-24 -22 -17 -9M-15 -10Q-24 -25 -13 -28Q-6 -20 -15 -10','#a3d867');
  oval(c,-17,-6,7,7,gold,ink,1.6);pearl(c,-17,-6,4.6);
}

function bench(c,n){
  const grain=shade(c,0,48,0,91,'#e2a346','#8e4125','#47202a','#6d3326');
  draw(c,'M-74 63H74L69 91H-70Z',grain,ink,3);
  draw(c,'M-68 47H68L81 62L78 69H-78L-82 62Z',grain,ink,3);
  draw(c,'M-68 47H68L81 62H-81Z',shade(c,-10,47,0,62,'#a65732','#e69947','#fac47b'),ink,2);
  draw(c,'M-77 63H77M-64 49H65',null,'#ffcf75',1.7);
  draw(c,'M-72 55L-16 57M14 52L54 53M49 60L70 59',null,'#683320aa',1.5);
  draw(c,'M-28 49L22 49L29 62L28 87L1 94L-30 86L-32 62Z',shade(c,0,57,0,82,'#fff2cb','#cfaa87','#fff2cb'));
  draw(c,'M-23 63V86M20 63V85',null,'#a64139',2);
  for(const x of [-64,64]){
    draw(c,'M'+(x-5)+' 65h10v22h-10Z','#43303a');
    oval(c,x,71,2.6,2.6,gold);oval(c,x,81,2.6,2.6,'#ad6437');
  }
  vial(c,-59,56,30,colours[(n+2)%8][0]);vial(c,-42,59,21,'#ff6477');
  vial(c,59,57,32,colours[(n+4)%8][0]);
  // Copper cauldron with a glowing meniscus.
  draw(c,'M-22 41Q-32 65 -11 68H12Q29 64 21 41Z',shade(c,-24,38,23,47,'#814931','#ffc875','#9b4c34','#3f2332','#c87538'));
  oval(c,0,41,26,6.5,'#f7bd74',ink,2.3);
  oval(c,0,41,21,4.4,'#372335');
  oval(c,0,42,18,3.2,colours[(n*3+5)%8][0]);
  for(const x of [-30,30])oval(c,x,48,7,6,uniform(n).skin[0],ink,1.9);
}

// Atlas entries keep coloured garments and hair independent of queue state.
export function workshop(){
  const cache=new Map();
  return function piece(c,kind,n,x,y,k){
    const scale=k>2?4:k>1?2:1;
    const id=kind+':'+n+':'+scale;
    let image=cache.get(id);
    if(!image){
      image=surface(172*scale,152*scale);
      const g=image.getContext('2d');g.scale(scale,scale);g.translate(86,51);
      (kind==='bench'?bench:brewer)(g,n);
      cache.set(id,image);
    }
    c.drawImage(image,x-86*k,y-51*k,172*k,152*k);
  };
}

// A rack at the guild counter and a wine cask at the back hatch.
function stock(c,side,t){
  const wood=shade(c,-49,-20,47,38,'#552329','#b56234','#edac58','#733224');
  const brass=shade(c,-49,-8,49,11,'#653d39','#ffa843','#fff3a6','#7f462f','#cca46a');
  oval(c,0,53,59,14,'#1c0e1b88');
  if(side<0){
    draw(c,'M-43 -25H43Q53 10 42 50Q0 64 -42 50Q-54 10 -43 -25',wood,ink,3);
    for(const i of [-3,-2,-1,0,1,2,3]){
      draw(c,'M'+(i*11)+' -23q'+(i*4)+' 42 0 78',null,'#73332a',2);
    }
    for(const y of [-12,24]){
      c.save();c.translate(0,y);
      draw(c,'M-47 0Q0 15 47 0V10Q0 25 -47 10Z',brass);
      for(const i of [-1,0,1])oval(c,i*33,12-4*i*i,2,2,'#593433');
      c.restore();
    }
    oval(c,0,-25,43,13,'#dea059',ink,2.5);oval(c,0,-25,36,9,'#98522e','#fbd98c',2);
    vial(c,-18,-22,49,'#ac80fe');vial(c,2,-18,28,'#ff7056');
  }else{
    draw(c,'M-48 -18H48V48H-48Z',wood,ink,3);
    draw(c,'M-43 -10H43V40H-43Z','#351924');
    for(const i of [-1,0,1])vial(c,25*i,35,30+i*5,[mint,gold,coral][i+1]);
    draw(c,'M-42 -33H42L52 -18V-11H-52V-18Z',wood,ink,3);
    draw(c,'M-50 -17H50M-44 42H44',null,'#fac66c',3);
    for(const d of [-44,44]){
      oval(c,d,45,6,6,brass,ink,1.7);oval(c,d,-14,4,4,brass,ink,1.2);
    }
    // The guild book sits open on two folded pages.
    draw(c,'M-7 -46L17 -52L42 -48L48 -20L20 -24L-3 -19Z','#8b452c');
    draw(c,'M-6 -51Q5 -57 16 -53Q31 -59 39 -54L46 -24Q35 -29 20 -25Q6 -30 -3 -23Z',cream,'#a25828');
    for(let i=0;i<4;i++){
      c.save();c.translate(i,-48+i*5);
      draw(c,'M-2 0L10 -1M20 -1L32 -2',null,'#b68459',1.5);c.restore();
    }
    draw(c,'M19 -52L21 -17',null,'#ac2536',2.5);
  }
  c.save();c.translate(side<0?25:-27,-28);
  oval(c,0,0,15,5,brass,ink,1.8);
  draw(c,'M-8 -31L-2 -34L8 -31V-1Q0 4 -8 -1Z',shade(c,-8,0,8,0,'#bf733d','#fff7b0','#d39355'));
  draw(c,'M-7 -30L-4 -21L0 -31L4 -29L6 -17L8 -31',cream,null);
  glow(c,0,-39,39+Math.sin(t*7)*3,'#ffb52199');
  c.translate(0,-34);c.rotate(Math.sin(t*6.1+side)*.12);
  draw(c,'M0 -22Q16 -1 0 0Q-10 -1 0 -22','#ffbc39',null);
  oval(c,0,-7,3,6,'#fffac6');c.restore();
}

export function furnishings(c,a,t){
  const {x,y,width:w,height:h}=a.rect;
  const k=a.k,dy=y+(161*k+a.plate.height)/2-a.plate.height;
  c.save();c.translate(x,dy-k*16);
  const r=Math.min(w*.45,132*k),b=27*k;
  for(const [scale,color] of [[1,'#281021a0'],[.97,'#6c2132'],[.93,'#d99656'],[.9,'#751e2c'],[.82,'#cd8547'],[.805,'#7b2537']]){
    oval(c,0,0,scale*r,scale*b,color);
  }
  for(const side of [-1,1]){
    const unit=Math.min(k*.84,(w/2-k*82)/128);
    if(unit<.75)continue;
    c.save();c.translate(side*(k*82+unit*59),-unit*50);c.scale(unit,unit);stock(c,side,t);c.restore();
  }
  c.restore();
}

export function storeRoom(c,x,y,k,t){
  c.save();c.translate(x,y);c.scale(k,k);
  for(const side of [-1,1]){
    c.save();c.translate(side*53,0);stock(c,side,t);c.restore();
  }
  c.restore();
}
