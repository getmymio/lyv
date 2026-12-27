import {ink,noise,plate} from './tower-city.js';

// Wall, plaster, floorboards, accent, light. Apartments have a permanent
// resident palette. A breach replaces that lighting circuit with emergency red.
const palettes=[
  ['#443246','#92624a','#77403a','#be6843','#ffd28e'],
  ['#142844','#35747d','#2b5260','#4195a3','#86ffef'],
  ['#36273d','#99594f','#774744','#b45947','#ffaf68'],
  ['#1e3243','#527577','#4c5154','#998158','#ffda93'],
  ['#252544','#574575','#514267','#a85476','#ffa2b0'],
  ['#18353f','#38615f','#424747','#679074','#93fce9'],
  ['#2f2942','#665055','#795141','#905736','#ffc976']
];
const breach=['#260f29','#8f242d','#5d2437','#cc4438','#ff6545'];
const night='#0a1020',edge='#181627';

export function flatArt(id,infection,door,vacant){
  const c=plate(160,100);
  const {rect:b,grad,line,glow,oval}=ink(c),r=noise(id*71711);
  const [wall,lit,floor,accent,bulb]=infection?breach:palettes[(id*5+Math.floor(id/5)+2)%palettes.length];
  const style=(id*7+Math.floor(id/9))%9;
  const tiled=style===1||style===5;
  grad(0,0,160,92,night,wall,lit,wall);
  // Faded wallpaper, cracked plaster and old electrical trunking.
  for(let i=0;i<160;i+=tiled?9:6)b(i,12,1,69,tiled?'#10152655':'#ffd3a50d');
  if(tiled)for(let y=18;y<80;y+=9)b(0,y,160,1,'#19122955');
  for(let i=0;i<80;i++)b(r()*160,15+r()*68,1+r()*3,1+r()*2,i%4?'#1c193025':'#ffdca925');
  b(2,60,156,21,wall);b(0,60,160,3,edge);b(0,60,160,1,lit);
  b(0,77,160,2,night);
  b(0,79,160,16,floor);
  for(let j=0;j<4;j++){
    b(0,82+4*j,160,1,'#130e2566');
    for(let k=0;k<4;k++)b(k*39+j%2*19,79+4*j,1,3,'#2318287a');
  }
  for(let i=0;i<35;i++)b(r()*156,79+r()*10,1+r()*9,1,i%3?'#080c183d':'#ffc37940');
  b(2,18,155,2,night);b(2,18,155,1,'#9f76768c');
  b(114,17,2,61,edge);b(115,21,1,52,lit);
  const metal='#4a4a5c';
  function window(x,y,w,h){
    b(x-3,y-3,w+6,h+6,edge);
    grad(x,y,w,h,'#0a152f','#2c6478','#72adb9');
    for(let z=0;z<w;z+=6){
      const q=3+Math.floor(r()*h*.54);
      b(x+z,y+h-q,6,q,'#132b43');
      for(let j=1;j<q;j+=4)b(x+z+1,y+h-q+j,2,1,r()<.45?'#ffbe79':'#62bac4');
    }
    b(x+w/2-1,y,2,h,night);b(x,y+h*.45,w,2,night);
    b(x-5,y+h,w+10,3,edge);b(x-5,y+h,w+10,1,lit);
    glow(x+w/2,y+h/2,w,'#67dae835');
    if(style%2){
      for(let j=0;j<h;j++){
        const w1=6-3*Math.sin(j*.11);
        b(x-2,y+j,w1,1,accent);b(x+w-w1+2,y+j,w1,1,accent);
      }
    }else for(let y1=0;y1<h*.28;y1+=4)b(x-1,y+y1,w+2,2,'#12122cad');
  }
  function plant(x,y,k){
    for(let j=0;j<12;j++){
      const u=x+(r()-.5)*17*k,v=y-3-r()*16*k;
      line(x,y,u,v,'#0f3032');
      oval(u,v,Math.ceil(1.6*k),Math.ceil(2.7*k),['#19433b','#31705a','#618957'][j%3]);
      b(u-1,v-2,2,1,'#b9df805f');
    }
    b(x-4,y,8,7,'#913e30');b(x-5,y,10,2,'#df8151');b(x+1,y+2,3,5,'#4b2b35');
  }
  function shelf(x,y,w){
    let j=x;
    while(j<x+w-3){
      const h=4+Math.floor(r()*7);
      b(j,y-h,3,h,[lit,accent,'#316065','#bc8648','#a4543d'][Math.floor(r()*5)]);
      b(j,y-3,2,1,'#ecc48783');j+=3+Math.floor(r()*2);
    }
    b(x-1,y,w+2,3,edge);b(x,y,w,1,lit);
  }
  function sofa(x,y){
    b(x+3,y-17,38,16,edge);b(x+5,y-16,34,12,accent);b(x+21,y-16,1,10,wall);
    b(x,y-9,45,9,wall);b(x+1,y-10,43,4,lit);b(x+3,y-10,39,1,bulb);
    b(x+5,y-8,35,5,accent);
    b(x+7,y-12,9,5,'#dfad79');b(x+8,y-13,7,1,'#fff2ba');b(x+34,y-12,3,10,wall);
    b(x+3,y,4,2,night);b(x+37,y,4,2,night);
  }
  function cabinet(x,y,w){
    b(x,y,w,79-y,edge);
    for(let j=0;j<Math.floor(w/14);j++){
      b(x+1+14*j,y+2,12,75-y,accent);b(x+2+14*j,y+2,1,75-y,lit);
      b(x+5+14*j,y+5,6,2,edge);b(x+5+14*j,y+5,6,1,lit);
    }
    b(x-1,y,w+2,3,metal);b(x-1,y,w+2,1,bulb);
  }
  function screen(x,y){
    b(x-2,y-14,23,15,night);b(x,y-12,18,10,'#1fa1ae');
    for(let j=0;j<6;j++)b(x+1,y-11+j,2+r()*14,1,'#9affeb');
    b(x+8,y,3,4,night);b(x+4,y+3,11,1,night);
    glow(x+9,y-7,21,'#1efcf774');
  }
  function frame(x,y){
    b(x,y,15,19,night);b(x+2,y+2,11,14,'#bc805a');
    oval(x+7,y+6,3,3,'#fbd58e');
    line(x+2,y+14,x+7,y+9,wall,2);line(x+6,y+9,x+12,y+14,wall,2);
  }
  if(style===0){
    shelf(7,41,31);shelf(7,56,31);shelf(7,70,31);window(46,26,29,31);
    sofa(33,79);plant(10,73,1.2);
  }else if(style===1){
    window(32,28,30,24);
    cabinet(5,62,67);
    b(10,27,19,50,'#74767b');b(12,27,16,49,'#beb8a2');b(11,44,17,2,edge);b(14,47,2,8,edge);
    b(21,37,5,5,'#ec6946');
    b(41,52,2,9,night);b(41,52,6,2,night);b(50,57,8,5,'#add8d2');
    plant(65,55,.62);
  }else if(style===2){
    window(9,28,43,30);cabinet(8,61,61);screen(21,57);screen(45,57);
    b(67,35,2,24,edge);b(62,37,9,1,edge);
    b(8,52,7,9,edge);b(10,53,4,2,accent);
  }else if(style===3){
    window(16,27,47,36);cabinet(8,69,60);
    for(let j=0;j<4;j++)plant(14+16*j,62,.8+r()*.9);
    plant(47,74,.86);plant(6,31,.62);
  }else if(style===4){
    window(37,29,31,20);frame(12,30);
    b(9,56,5,23,edge);b(10,65,54,14,'#433043');b(12,62,50,7,'#c3b2a4');
    b(14,59,11,4,'#fff1cc');b(32,61,31,13,accent);
    for(let i=0;i<5;i++)b(33+i*6,62,1,11,lit);
    plant(64,71,.94);
  }else if(style===5){
    window(8,28,20,25);shelf(37,43,32);cabinet(9,57,59);
    for(let i=0;i<2;i++){
      b(11+i*27,59,24,18,'#8b9595');
      oval(23+i*27,69,8,7,'#465667');oval(23+i*27,70,6,5,'#223048');
      b(19+i*27,66,5,2,'#96dcdf');
    }
    b(48,51,7,6,'#df9642');
  }else if(style===6){
    window(11,26,35,26);cabinet(13,62,50);
    b(46,29,18,19,edge);b(48,31,14,15,'#f3e0bb');b(54,33,4,11,'#ad2a32');b(50,37,11,4,'#ad2a32');
    for(let j=0;j<6;j++){b(18+j*6,55,4,7,j%2?'#664050':'#82b2ac');b(19+j*6,53,2,2,'#f0c982');}
  }else{
    window(20,28,33,29);frame(59,33);
    if(style===7){sofa(18,79);plant(11,73,1.7);}
    else {cabinet(9,65,46);screen(18,61);plant(54,59,.92);}
  }
  // A suspended pendant throws a hard pool with a softer reflected glow.
  const lamp=style%2?74:60;
  b(lamp,18,1,12,night);
  for(let i=0;i<5;i++)b(lamp-4-i,26+i,9+i*2,1,'#1b1825');
  b(lamp-6,31,13,2,bulb);b(lamp-2,33,6,1,'#fffbdf');
  for(let j=0;j<47;j++)b(lamp-7-j*.49,33+j,14+j,1,bulb+'16');
  glow(lamp,33,45,bulb+'6b');glow(lamp,33,12,bulb+'98');
  glow(lamp,81,37,bulb+'57',.16);
  // Steel security door. Its two physical planks are the armour meter.
  b(117,29,34,51,night);b(119,31,30,46,infection?'#7e252d':metal);b(120,32,28,45,wall);
  b(121,33,26,43,edge);b(122,33,24,42,lit);b(123,34,23,41,wall);
  b(126,36,15,9,night);
  b(127,37,13,6,infection?'#c73727':'#536779');
  for(let x=129;x<=140;x+=4)b(x,37,1,6,night);
  b(141,55,3,9,edge);b(140,57,4,2,'#dda35b');
  for(let j=0;j<door;j++){
    for(let x=0;x<36;x++){
      const y=(j?59:54)+Math.round((x-18)*(j?.23:-.23));
      b(116+x,y-1,1,9,night);b(116+x,y,1,5,'#ba6839');b(116+x,y,1,1,'#ffd993');
      if(r()<.4)b(116+x,y+3,1,1,'#814133');
      if(x===3||x===30)b(116+x,y+1,2,2,edge);
    }
  }
  if(infection){
    b(0,0,160,93,'#8f10155e');
    glow(130,49,65,'#fc1e129b');
    for(let j=0;j<3;j++){
      const x=124+j*7,y=46-j*3;
      line(x,y,x-4,y+23,'#50092a',4);
      line(x+1,y,x-4,y+20,'#ff9063',2);
    }
    for(let i=0;i<58;i++)b(110+r()*40,42+r()*41,1+r()*3,1+r()*5,'#58102796');
  }
  if(vacant)b(0,0,160,95,'#050f206e');
  grad(0,0,160,33,'#040914','#090d1aea','#150e2200');
  grad(0,78,160,20,'#090d1800','#0b0f1eaa','#060919');
  for(const x of [0,157]){
    b(x,0,3,100,night);b(x+1,16,1,60,'#425260');
    for(let i=0;i<6;i++)b(x,18+i*12,3,2,edge);
  }
  b(0,97,160,3,'#050d1c');b(2,96,156,1,'#465565');
  return c.canvas;
}
