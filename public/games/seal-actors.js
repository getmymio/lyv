import {courts} from './seal-layout.js';

const ink='#18161a';
const foe={light:'#ffc0ad',bright:'#b65347',cloth:'#554040',shade:'#261d2a',plate:'#1e1613'};
const colors=[...courts,foe];
const tau=Math.PI*2;
const gold=['#fff2c2','#edb84b','#93541f','#442717'];
const steel=['#fff4d2','#bac5c6','#5e707a','#2b3844','#849095'];
const darkSteel=['#d8caba','#8d7770','#52414b','#231d24','#614949'];
function blend(c,x,y,a,b,shades){
  const g=c.createLinearGradient(x,y,a,b);
  shades.forEach((s,i)=>g.addColorStop(i/(shades.length-1),s));
  return g;
}
function brush(c){
  return (path,fill,stroke=ink,width=2)=>{
    const p=new Path2D(path);
    if(fill){c.fillStyle=fill;c.fill(p)}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke(p)}
  };
}

// Two cast dies are reused at different sizes on signets, tunics and flags.
export function crest(c,team,x,y,size,color){
  c.save();c.translate(x,y);c.scale(size/50,size/50);
  const p=brush(c);
  if(team===0){
    p('M0 23L-6 18L-7 7L-14 1L-16 -5L-7 -2L0 -5L7 -2L16 -5L14 1L7 7L6 18Z',color,null);
    for(let i=0;i<2;i++){
      p('M5 2Q11 -8 17 -13L19 -24M14 -10L11 -19M17 -13L23 -18M10 -6L20 -9',null,color,2.7);
      p('M1 11L6 6L4 12Z',ink,null);
      c.scale(-1,1);
    }
  }else{
    p('M-16 23L-6 14L-21 16L-8 4L-19 1L-8 -2L-21 -7L-4 -6L-19 -16L-2 -11L-13 -24L2 -15Q10 -16 14 -8Q23 -8 25 0Q17 -4 10 1Q2 11 11 19L3 15L6 23L-4 17Z',color,null);
    p('M2 -10L10 -9L6 -6Z',ink,null);
  }
  c.restore();
}

function destrier(c,team,step){
  const p=brush(c),d=colors[team];
  const browns=team===0?['#d59a61','#945633','#623127','#311e21']:team===1?
    ['#f1dbbd','#b4a999','#776e69','#433d47']:['#9d8575','#544047','#392932','#201922'];
  const coat=blend(c,0,-48,0,-8,browns);
  p('M-28 -43Q-50 -52 -52 -31Q-57 -16 -66 -19Q-52 -7 -46 -18L-48 -12Q-38 -23 -38 -36Z',browns[3]);
  const leg=(x,stride,dark)=>{
    c.save();c.translate(x,0);
    const reach=Math.sin(stride)*8,lift=Math.max(0,Math.cos(stride))*6;
    p(`M-6 -34L5 -33L${reach+3} -19L${reach+6} ${-6-lift}L${reach} ${-6-lift}L${reach-4} -17Z`,dark?browns[3]:coat);
    c.translate(reach,-lift);p('M0 -7L6 -7L10 -1L0 -1Z',ink);c.restore();
  };
  leg(-21,step+Math.PI,true);leg(20,step,true);
  p('M-28 -46Q-15 -46 -10 -41L13 -40L25 -57L33 -67L41 -62Q52 -62 53 -52L61 -38L54 -32L36 -41L31 -29Q25 -18 -1 -19L-33 -22Q-44 -38 -28 -46Z',coat);
  leg(-30,step,false);leg(23,step+Math.PI,false);
  p('M10 -42Q21 -68 34 -63L37 -72L42 -64L46 -69L47 -60L37 -57L17 -39Z',browns[3]);
  p('M30 -56L39 -60L54 -55L48 -47L51 -39L38 -44L36 -50L30 -48Z',blend(c,40,-60,40,-40,steel));
  p('M37 -51Q20 -22 10 -18L-18 -21L-39 -17L-35 -40L-19 -46L2 -39L22 -47Z',blend(c,0,-47,0,-16,[d.bright,d.cloth,d.shade]));
  p('M-38 -19L-18 -24L10 -21L28 -39M-30 -42L-33 -23M16 -40L11 -26',null,d.light,2);
  crest(c,team,-24,-32,14,d.light);
  p('M55 -41L52 -34L11 -47M39 -58L42 -43',null,'#321619',2);
  p('M44 -52L49 -53L45 -48Z',ink,null);
}

function soldier(c,team,mounted,phase,striking){
  const d=colors[team],p=brush(c),step=phase*tau,swing=Math.sin(step),wind=Math.cos(step);
  const metal=(x,y)=>blend(c,x-12,y-9,x+12,y+9,team===2?darkSteel:steel);
  const dye=blend(c,-24,-67,4,-27,[d.bright,d.cloth,d.shade,d.cloth]);
  const gild=blend(c,-8,-66,12,-40,gold);
  if(mounted)destrier(c,team,step);
  if(!mounted){
    for(let i of [-1,1]){
      c.save();c.translate(i*(8+5*swing),-Math.max(0,i*wind)*3);
      p('M-6 -30L4 -30L5 -9L10 -7L12 -2L-6 -2Z',metal(0,-22));
      p('M-6 -7L7 -9L11 -7L13 -1L-5 -1Z','#3e2d2c');
      p('M-4 -15L4 -16M-3 -19L4 -20',null,'#e0ddd2',1.5);c.restore();
    }
  }
  c.save();c.translate(mounted?-2:0,(mounted?-21:0)+Math.abs(swing)*2);
  const dx=striking?Math.max(0,-swing)*12:0;
  c.translate(dx,0);
  p(`M-7 -61Q-23 -60 -26 -45Q-29 -37 -42 ${-24+wind*4}L-23 -28L-11 -15L7 -27L8 -51Z`,dye);
  p('M-22 -45L-31 -30L-23 -34L-13 -25Z',d.bright,null);
  p('M-9 -59L9 -59L16 -44L13 -36L20 -20L-4 -17L-20 -23L-13 -45Z',dye);
  p('M-17 -50Q-11 -66 4 -61L12 -56L14 -42L0 -36L-14 -43Z',metal(0,-54));
  p('M-12 -44L5 -38L13 -42M-15 -39L3 -34L13 -38',null,gild,2);
  if(mounted){
    p('M-10 -34L8 -35L14 -24L6 -8L13 -4L-2 -3L-1 -23L-7 -25Z',metal(3,-19));
    p('M-2 -12L7 -11L6 -7L11 -4L-3 -4Z','#4c2719');
  }
  c.save();c.translate(20,-42);c.rotate(striking?.95+swing*.57:(mounted?.76:.29)+swing*.045);
  p('M-1 -40L2 -40L2 32L-1 33Z','#9d6631',ink,1.5);
  p('M-5 -35L0 -54L6 -35L0 -32Z',metal(0,-50),ink,1.5);
  p('M0 -52L2 -36L0 -34Z','#fcf6da',null);
  if(team!==2){
    p(`M-1 -31L${-31+wind*4} -36L-20 -27L-30 ${-20+swing*4}L-1 -19Z`,blend(c,-27,-31,0,-21,[d.bright,d.cloth,d.shade,d.cloth]),d.light,1.5);
    p('M-9 -31L-8 -20',null,d.light,2);
  }
  c.restore();
  p('M9 -52L14 -53L18 -43L24 -46L27 -38L13 -34Z',metal(20,-42));
  p('M-17 -57Q-7 -63 -2 -51L-3 -43L-19 -42L-23 -47Z',metal(-12,-52));
  // Great helm, bevor and comb.
  p('M-10 -57L-13 -73Q-7 -86 5 -81Q15 -80 14 -65L11 -54L0 -51Z',metal(3,-73));
  p('M-8 -72L16 -73L15 -65L6 -64L-6 -65Z',ink);
  p('M-13 -72Q-10 -89 5 -85Q13 -83 15 -74L18 -71Z',metal(-2,-82));
  p('M6 -83L8 -71L7 -64L9 -59M-8 -62L-6 -56M-4 -62L-2 -55',null,gild,2.5);
  p(`M1 -84Q-2 -98 -20 -91L-29 ${-82+wind*4}L-21 -85L-24 -80Q-8 -89 1 -84Z`,blend(c,-12,-93,-12,-82,[d.light,d.bright,d.cloth,d.shade]));
  if(!mounted){
    p('M-25 -44L-10 -48L4 -42L1 -25L-11 -15L-24 -24Z',dye,ink,4);
    p('M-24 -43L-10 -46L3 -41L0 -26L-11 -17L-22 -25Z',null,d.light,2);
    crest(c,team,-11,-33,18,d.light);
  }
  c.restore();
}

function cart(c,phase){
  const p=brush(c);
  c.save();c.translate(-1,-8);
  p('M-50 -30L33 -32L45 -21L42 -6L-42 -6Z',blend(c,0,-28,0,-7,['#dca257','#905525','#4d2c20']));
  p('M-45 -17L37 -18M-43 -22L40 -23M-34 -29L-32 -9M16 -30L18 -8',null,'#47271c',2.5);
  p('M-45 -28Q-50 -60 -31 -63L22 -64Q40 -64 37 -27Z',blend(c,0,-63,0,-27,['#fff9d8','#ead2a2','#9d7953','#b4926c']));
  p('M8 -28Q6 -66 24 -63Q40 -58 37 -27Z','#513d2b');
  p('M-27 -29Q-35 -56 -17 -62M-9 -29Q-16 -56 0 -62M8 -28Q6 -66 24 -63Q40 -58 37 -27',null,'#906142',3);
  for(const x of [-31,22]){
    c.save();c.translate(x,-7);c.rotate(tau*phase);
    for(let i=0;i<4;i++){
      p('M-13 0L13 0',null,'#321f1a',5);p('M-13 0L13 0',null,'#e1b47a',2);
      c.rotate(Math.PI/4);
    }
    p('M0 -13A13 13 0 1 1 -.01 -13Z',null,ink,6);
    p('M0 -13A13 13 0 1 1 -.01 -13Z',null,'#a8845e',2.6);
    p('M0 -3A3 3 0 1 1 -.01 -3Z','#e3bd66');
    c.restore();
  }
  c.restore();
}

export function createArmy(){
  const atlas=new Map();
  function draw(c,x,y,height,team,mode,t,face=1){
    const mounted=mode==='horse'||mode==='charge',wagon=mode==='cart';
    const frame=Math.floor(t*8)%8,key=mode+team+'/'+frame;
    let sprite=atlas.get(key);
    if(!sprite){
      sprite=document.createElement('canvas');sprite.width=184;sprite.height=134;
      const b=sprite.getContext('2d');b.translate(75,130);b.lineJoin=b.lineCap='round';
      if(wagon)cart(b,frame/8);
      else soldier(b,team,mounted,frame/8,mode==='fight'||mode==='charge');
      atlas.set(key,sprite);
    }
    const k=height/(mounted?113:wagon?71:94);
    c.save();c.translate(x,y);c.scale(k*face,k);
    c.fillStyle='#130d18a6';
    c.beginPath();c.ellipse(0,0,mounted||wagon?52:26,9,0,0,tau);c.fill();
    c.drawImage(sprite,-75,-130);c.restore();
  }
  return {draw,clear:()=>atlas.clear()};
}
