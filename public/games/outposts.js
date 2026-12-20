import {html} from '../ui.js';
import {crowd} from './cast.js';

export const cards={
  air:['Borrowed Air','Puzzle','A failing generator shares the last clean air between seedlings and sleepers.','#6df7f2','Engineers','Vent one room to warm the other. Arm a bypass when its return is full.',5],
  chaser:['The Rain Chaser','Survival','A mountain-sized grazer carries a thirsty hillside town to the last meadow.','#ade88c','Wayfinders','Catch two rain clouds. Rest moves the next cloud away unless you set a net.',5]
};

const many=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const rect=(x,y,w,h,c,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
const oval=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const group=(x,y,content,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${content}</g>`;
const path=(d,c)=>`<path d="${d}" fill="${c}"/>`;
const stroke=(d,c,n)=>`<path d="${d}" stroke="${c}" stroke-width="${n}" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
const depth=(i,content)=>`<g data-depth="${i}">${content}</g>`;
const txt=(x,y,msg,size=16,c='#fff8cb')=>`<text x="${x}" y="${y}" fill="${c}" font-family="Segoe UI,sans-serif" font-weight="750" font-size="${size}" text-anchor="middle">${html(msg)}</text>`;
const label=(x,y,msg,w=194,c='#fff6c1')=>group(x,y,
  rect(-w/2,-17,w,34,'#102139ed',10)+rect(-w/2+14,-17,w-28,2,c)+txt(0,6,msg,17,c));
const fill=id=>'url(#op-'+id+')';
const reuse=(name,x,y,k=1)=>group(x,y,'<use href="#op-'+name+'"/>',k);
const cycle=(body,values,t,start=0)=>`<g><animateTransform attributeName="transform" type="translate" values="${values}" dur="${t}s" begin="-${start}s" repeatCount="indefinite"/>${body}</g>`;
const turn=(body,t)=>`<g><animateTransform attributeName="transform" type="rotate" values="0;360" dur="${t}s" repeatCount="indefinite"/>${body}</g>`;
const ring=(x,y,r,c,n=3)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="none" stroke="${c}" stroke-width="${n}"/>`;
const cyan='#66fafd',orange='#ffc164',leaf='#92ed95',rose='#ff936d',black='#122239';
function definitions(paints,symbols){
  const gradients=Object.entries(paints).map(([id,palette])=>{
    const radial=id.startsWith('halo'),tag=radial?'radialGradient':'linearGradient';
    return '<'+tag+' id="op-'+id+'" '+(radial?'':'x2="0.3" y2="1"')+'>'+
      palette.map((c,i)=>'<stop offset="'+i/(palette.length-1)+'" stop-color="'+c+'"/>').join('')+'</'+tag+'>';
  }).join('');
  return '<defs>'+gradients+Object.entries(symbols).map(([id,v])=>'<g id="op-'+id+'">'+v+'</g>').join('')+'</defs>';
}
const glows={
  haloMint:['#64ffda9e','#56ebf92a','#34ddf300'],haloGold:['#f7e869a3','#ffaa4d40','#ff715300'],
  haloRose:['#ff6543b8','#ff783857','#ae3b6500'],haloDark:['#130f3280','#120b2300']
};
const lights=(x,y,a=32,c='Mint')=>oval(x,y,a,a,fill('halo'+c));
const row=(x,y,n,on,tone,step=17)=>group(x,y,
  rect(-3,-3,n*step+4,14,black,6)+many(n,i=>rect(i*step,0,step-2,8,i<on?tone:'#354463',3)));
const bar=(x,y,n,dx,c)=>many(n,i=>rect(x+i*dx,y,dx*.58,3,c,2));
const bolts=(x,y,n,step)=>many(n,i=>oval(x+i*step,y,2,2,'#899aae')+oval(x+i*step,y-1,1,1,'#d4e4f5'));
const plate=(x,y,w,h)=>rect(x,y,w,h,black,7)+rect(x+3,y+3,w-6,h-6,fill('steel'),6);
const mask=(x,y)=>group(x,y,rect(-11,-11,22,22,black,4)+stroke('M-6 0H6M0 -6V6',leaf,5));
const rotors=many(6,i=>`<g transform="rotate(${i*60})">${path('M-2 0Q-17 -20 -1 -27Q9 -9 2 0Z','#76c3dc')}</g>`);
function fan(x,y,k,run){
  return group(x,y,oval(0,0,31,31,black)+ring(0,0,31,'#7f92a7')+ring(0,0,26,'#374669')+
    (run?turn(rotors,2.2):rotors)+oval(0,0,6,6,run?cyan:'#626b9a'),k);
}
function pipe(d,c,active=true,size=13){
  return stroke(d,'#111329',size+7)+stroke(d,'#61708c',size+3)+stroke(d,c,size-2)+
    '<g stroke-dasharray="9 25">'+stroke(d,'#ffffffaf',2)+
    (active?'<animate attributeName="stroke-dashoffset" from="34" to="0" dur="1.6s" repeatCount="indefinite"/>':'')+'</g>';
}
function airMachine(i){
  const filter=i%2===0,on=i>=2,c=filter?cyan:'#ca9aff';
  return stroke('M-27 -5V-36H22V-23','#0c1833',6)+stroke('M-27 -5V-36H22V-23',c,3)+
    plate(-21,-36,49,37)+rect(-17,-32,25,27,'#122439',3)+
    (filter?fan(-5,-18,.44,on):many(4,j=>rect(-15,-29+6*j,19,4,j<2&&!on?'#896092':c,2)))+
    rect(11,-48,16,45,black,6)+rect(14,-44,10,39,fill('tube'),5)+
    rect(14,on?-39:-21,10,on?34:16,c,4)+rect(16,-40,3,25,'#ffffff9d',2)+
    rect(10,-47,18,5,'#f3bb65',2)+rect(10,-7,18,5,'#b3966d',2)+
    (on?lights(17,-26,26,filter?'Mint':'Rose')+cycle(oval(19,-18,3,3,'#fffde1'),'0 0;-2 -17;0 0',1.66):'')+
    rect(-22,-5,51,7,'#273450',3)+bolts(-19,-2,4,14);
}
function labFloor(x,y,w,h){
  return group(x,y,rect(0,-h,w,h,fill('wall'),9)+
    many(Math.ceil(w/61),i=>group(i*61,0,rect(0,-h+2,57,h-8,'#4e456062',5)+rect(2,-h+4,53,h-13,'#17213da6',4)+
      rect(7,-h+8,43,2,'#6876986d')+bolts(6,-h+9,2,38)))+
    stroke('M5 -20H'+(w-5),'#060e25',6)+stroke('M5 -20H'+(w-5),'#585485',3)+
    rect(-2,-3,w+4,14,black,4)+rect(-2,-3,w+4,10,fill('steel'),4)+
    many(Math.floor(w/24),i=>path('M'+(i*24+4)+' -2h9l-5 8h-9Z',i%6?'#33405d':'#ffc176')));
}
function ladder(x,y,h){
  return group(x,y,rect(-16,0,32,h,'#1c1b31')+many(Math.floor(h/12),j=>rect(-10,5+12*j,20,5,'#e8a665',1))+
    rect(-13,0,4,h,'#9f6f55')+rect(9,0,4,h,'#fab76f'));
}
function capsule(i,active){
  return group(i*57,0,plate(-19,-65,45,63)+rect(-15,-59,37,44,fill('tube'),13)+
    (active?lights(1,-39,33)+oval(2,-41,12,10,'#8adedb')+oval(4,-42,9,7,black)+rect(-4,-33,16,18,'#55abba',4):'')+
    rect(-11,-51,6,28,'#edfff265',3)+bar(-11,-10,3,10,active?leaf:rose));
}
function fern(x,y,k){
  return group(x,y,stroke('M0 0Q-6 -26 2 -39','#80c86b',4)+
    many(6,i=>group(0,-5-i*5,'<g transform="scale('+(i%2?-1:1)+' 1)">'+
      path('M0 0Q-20 6 -24 -16Q-3 -17 0 0Z',i%2?'#56c884':'#b8ee61')+'</g>',1-i*.068))+
    path('M-16 0H16L13 14H-13Z','#ad6050')+rect(-18,-3,36,7,'#ffb763',3),k);
}

function weathered(id,w,h){
  const shade=id==='air'?'#121130':'#142637';
  const grain=many(84,i=>rect(i*227%127,i*193%83,1+i%3,1,i%2?'#fffeef1a':'#39142120'));
  return '<defs><pattern id="'+id+'fleck" patternUnits="userSpaceOnUse" width="127" height="83">'+grain+
    '</pattern><radialGradient id="'+id+'falloff"><stop offset=".62" stop-color="#fffbbb" stop-opacity="0"/>'+
    '<stop offset="1" stop-color="'+shade+'" stop-opacity=".34"/></radialGradient></defs>'+
    rect(-5,-5,w+10,h+10,'url(#'+id+'fleck)')+rect(-5,-5,w+10,h+10,'url(#'+id+'falloff)');
}
function valveArt(n){
  if(!n)return rect(0,-41,14,31,'#302944',3)+row(1,-31,1,1,orange,12)+bolts(3,-18,2,7);
  if(n===1)return oval(7,-17,10,10,'#223245')+ring(7,-17,8,orange)+stroke('M7 -17L11 -21',cyan,1.7);
  if(n===2)return stroke('M-10 -11H10V-40','#5c566e',8)+stroke('M-10 -11H10V-40','#e88361',3)+ring(10,-37,6,orange);
  return rect(-2,-29,16,29,'#333650',2)+many(4,j=>rect(1,-24+j*5,11,3,j>1?'#654558':leaf));
}
function flourish(n){
  if(!n)return group(9,-24,turn(many(4,i=>'<g transform="rotate('+(i*90)+')">'+path('M0 0L-7 -20L1 -27Z','#fff7bd')+'</g>'),9)+oval(0,0,5,5,'#8c4b3d'));
  if(n===1)return group(-4,-26,path('M-14 0L0 -23L16 0Z','#522e32')+rect(-6,-15,13,11,orange,2)+rect(-2,-14,3,9,'#a84a31'));
  if(n===2)return group(1,-29,many(4,j=>rect(j*9-21,-3,10,9,j%2?'#bb4130':'#ffde91',3)));
  return group(-6,-20,stroke('M-13 9Q-4 1 13 8','#36502b',5)+many(4,j=>oval(-11+j*7,7-j%2*3,3,3,j%2?'#fff876':'#ff7e52')));
}

function air(s){
  const {w,h,portrait:up}=s.viewport||{w:1200,h:440},preview=!s.viewport;
  const defs=definitions({...glows,cave:['#151225','#432343','#23223f','#0e263b'],wall:['#292542','#181b39','#121a38'],
    steel:['#bfccd6','#6d879d','#384865','#23243f'],sump:['#6aebde','#1c8398','#144965','#091c37'],
    tube:['#13406a','#206277','#658d9c']},
    {rock:many(7,i=>path(`M${i*12} 4l-6 -45 18 -8 14 30 -4 22Z`,['#39294a','#4c3454','#252540'][i%3])),
      ...Object.fromEntries(Array.from({length:4},(_,i)=>['aux'+i,valveArt(i)])),
      ...Object.fromEntries(Array.from({length:4},(_,i)=>['ac'+i,airMachine(i)]))});
  const capY=up?315:preview?199:211;
  const top=up?108:preview?31:69;
  const edge=up?62:76;
  const base=rect(-30,-30,w+60,h+60,fill('cave'))+
    many(58,i=>group(i*89%w,i*173%h,reuse('rock',0,0,1+i%4*.5)))+
    many(22,i=>group(i%2?w-55:16,48+i*h/22,
      path('M0 12L-23 -41L-16 -64L5 -9L19 -42L22 -28L12 11Z',i%3?'#8263a4':'#523e89')+
      stroke('M-15 -45L2 0L17 -26','#ca9adc',2),.4+i%4*.21));
  const supplyX=[w*.226,w*.774],mid=w/2;
  const doors=supplyX.map((x,i)=>{
    const y=capY-30,hot=s.heat[i]>=3;
    const room=i?many(5,j=>fern(-96+j*47,-1,j<s.air[i]+1?1.22:.63)):
      many(3,j=>group(-58,0,capsule(j,j<s.air[i])));
    return group(x,y,lights(0,-31,106,hot?'Rose':i?'Gold':'Mint')+room+
      (i?mask(112,-60):fan(-112,-33,.74,true))+
      row(-74,11,s.need[i],s.air[i],cyan,20)+row(7,11,3,s.heat[i],rose,20)+
      label(0,-89,(i?'Greenhouse':'Bunks')+'  '+s.air[i]+'/'+s.need[i]+'    ·    '+s.heat[i]+'°',239,hot?rose:cyan),up?.87:1);
  }).join('');
  const arrows=supplyX.map((x,i)=>{
    const dir=i?1:-1,x1=mid+dir*55,x2=x-dir*(up?93:130),y=capY-74;
    return pipe('M'+x1+' '+y+'H'+x2,cyan)+pipe('M'+x2+' '+(y+24)+'H'+x1,s.bypass?'#b095ff':rose)+
      group((x1+x2)/2,y,'<g transform="scale('+dir+' 1)">'+
        path('M-8 -9L10 0L-8 9Z',black)+path('M8 16L-10 24L8 32Z',black)+'</g>');
  }).join('');
  const core=group(mid,capY-42,plate(-57,-77,114,103)+lights(0,-37,78,s.bypass?'Gold':'Mint')+
    fan(0,-35,.98,true)+bar(-33,7,5,14,s.bypass?orange:cyan)+
    (up?label(0,-99,s.bypass?'Bypass armed':'Coolant '+s.coolant,155,orange):''));
  const rows=preview?2:up?10:5,cols=up?5:10,space=h-(up?174:preview?88:101)-capY,dy=space/rows;
  const dx=(w-edge*2-46)/cols,k=Math.min(up?1.57:1.04,dy/66);
  const slots=[];
  const decks=many(rows,j=>{
    const y=capY+(j+1)*dy;
    return labFloor(edge,y,w-edge*2,dy-11)+
      many(cols,i=>{
        const x=edge+18+(i+.5)*dx+(i>=cols/2?13:-7);
        slots.push([x,y-5]);
        return rect(x-24,y-dy+12,49,4,j%2?'#e7c3ff':'#8affeb',2)+
          path('M'+(x-22)+' '+(y-dy+16)+'h44l22 '+(dy-20)+'h-88Z','#8dffff0a');
      });
  });
  const fixtures=slots.map(([x,y],i)=>{
    const seat=s.seats[i],n=seat?.line>=0?seat.line:i%2;
    if(!seat&&i%3===0)return group(x,y,i%2?fern(0,-16,.82):fan(0,-30,.83,true),k);
    const active=seat?.charge>0;
    return group(x,y,(active?lights(3,-34,48,n?'Rose':'Mint'):'')+reuse('aux'+((i*3+Math.floor(i/5))%4),36,0,.8)+reuse('ac'+(n+(active?2:0)),6,0)+
      (seat?row(-7,-10,2,seat.charge,n?orange:cyan,13):rect(-5,-12,18,4,'#605989',2)),k);
  }).join('');
  const sumpY=h-(up?159:preview?80:89);
  return defs+depth(1,base)+
    depth(2,labFloor(edge,capY,w-edge*2,up?204:152)+decks+
      pipe('M'+(edge-14)+' '+(sumpY+40)+'V'+(capY-76)+'H'+(edge+41),cyan,true,20)+
      pipe('M'+(w-edge-41)+' '+(capY-56)+'H'+(w-edge+14)+'V'+(sumpY+40),rose,true,20))+
    depth(3,arrows+core+doors+ladder(up?w*.58:mid,capY,space)+
      ladder(edge+3,capY,space)+ladder(w-edge-3,capY,space))+
    depth(4,rect(-5,sumpY+3,w+10,h-sumpY,fill('sump'))+
      many(68,i=>cycle(oval(i*157%w,sumpY+5+i*37%63,8+i%15,1+i%3,'#8ef3d065'),'0 0;12 -4;0 0',2+i%4,i*.37)))+
    fixtures+
    many(28,i=>cycle(oval(45+i*137%(w-90),sumpY+8+i*41%53,3+i%4,3+i%4,'#c3feeb67'),'0 0;6 -9;0 0',4+i%3,i*.243))+
    weathered('air',w,h)+crowd(s,(_,i)=>{const [x,y]=slots[i%slots.length];return [x-29*k,y,k];})+
    label(mid,top,'Cycle '+(s.cycle+1)+'/3 · Boost '+s.boost+' · Trips '+s.trips+'/3'+(up?'':s.bypass?' · Bypass armed':' · Coolant '+s.coolant),up?300:394)+
    label(mid,sumpY+(up?42:31),'Scrub '+s.pool[0]+'/'+s.quota+'    ·    Chill '+s.pool[1]+'/'+s.quota,253,cyan);
}

function cloud(k=1){
  return group(0,0,oval(0,7,116,30,'#cce3d6')+
    many(6,i=>oval((i-2.5)*39,-6-Math.sin(i*.75)*21,31+i%3*12,22+i%3*13,i%2?'#fff5d6':'#fff9df')),k);
}
function fir(x,y,k){
  return group(x,y,oval(0,2,32,9,'#2649337a')+rect(-5,-49,10,50,'#724636')+
    many(3,j=>group(0,-j*21,path('M-33 -18L-11 -43L0 -74L22 -37L37 -22L-6 -11Z',['#1a5b51','#31815f','#79b35b'][j])+
      path('M-33 -18L0 -74L-7 -33L12 -29Z','#d8e75c54'),1-j*.16)),k);
}
function hut(i){
  const green=i%2===1,live=i>=2;
  const base=oval(3,3,44,10,'#173a37a1')+
    rect(-19,-32,40,31,'#ae6743',4)+rect(-17,-28,35,24,'#f5d396',2)+
    rect(-4,-21,11,20,'#79483c',3)+rect(-14,-20,7,8,live?'#ff9242':'#306366')+
    path('M-27 -26L-9 -47L13 -46L29 -27L-9 -23Z',green?'#a5472e':'#28677c')+
    path('M-26 -28L-9 -47H9L-7 -28Z',green?'#ff9652':'#52ccc9')+
    stroke('M-27 -26L-8 -23L27 -27',green?'#ffda7d':'#abf3e8',3)+
    rect(12,-54,6,15,'#85573f')+rect(10,-54,10,4,'#c77342');
  const oar=rect(21,-53,4,50,'#7f5435')+
    path('M23 -51L39 -45L23 -38Z',green?'#ffe395':'#ff7373')+
    (live?cycle(oval(14,-59,6,7,'#fffbdeb0')+oval(19,-68,4,4,'#fffcd85b'),'0 0;5 -6;0 0',2.4):'');
  return base+oar+(green?
    many(3,i=>group(15+i*9,1,stroke('M0 0V-14','#405c39',3)+oval(1,-11,5,9,live?'#ffcf50':'#7bc24d')+
      stroke('M0 -3L-6 -7','#4c882b',3))):
    rect(9,-17,30,17,'#97523f',4)+oval(24,-16,15,5,live?cyan:'#44547a')+stroke('M6 -35L37 -31L21 -17Z','#e6f4ca',1.4)+
    many(3,j=>stroke('M'+(10+j*6)+' -34l8 14','#f5f2b9',1)))+
    (live?lights(-10,-17,26,'Gold'):'');
}
// The back stays steady beneath the town. The far pair of feet step in
// counterphase with the near pair, while the ears and muzzle follow the gait.
function grazer(s,face=false){
  const walking=s.last==='walk',t=walking?2.8:6.8;
  const foot=(x,reverse,far)=>group(x,0,cycle(
    path('M-50 -130Q-68 -58 -48 -33L-57 4Q-6 22 43 8L32 -43Q62 -93 53 -128Z',far?'#275155':fill('hide'))+
    stroke('M-42 -51Q-16 -36 17 -45','#295e59',6)+
    many(3,j=>oval(j*22-21,3,13,10,far?'#96715b':'#ecbb77')),
    walking?(reverse?'0 0;20 -10;4 -29;-26 -16;0 0':'0 -29;-26 -16;0 0;20 -10;0 -29'):'0 0;1 -1;0 0',t));
  const body=path('M-354 -156Q-352 -230 -112 -192Q122 -225 302 -158Q348 -88 231 -57Q128 -14 -93 -36Q-312 -29 -354 -156Z',fill('hide'))+
    path('M-279 -83Q-111 -35 139 -81L282 -129Q272 -48 116 -36Q-130 -17 -279 -83Z',fill('belly'))+
    many(8,i=>stroke('M'+(-173+i*41)+' -61q-8 16 10 25','#c4935881',5))+
    many(33,i=>oval(-273+i*16,-119+Math.cos(i*2)*19,4+i%5*2,5+i%3,'#c9dd8789'));
  const harness=many(4,i=>group(-236+i*154,-153,stroke('M-9 -3Q-22 52 8 107','#633d38',22)+
    stroke('M-12 -2Q-26 63 12 108','#b97b45',12)+rect(-26,58,30,28,'#593735',5)+
    rect(-24,60,25,21,'#f9bc5e',4)+rect(-17,63,12,15,'#9e5d34')+
    many(3,j=>oval(-14,9+j*14,3,3,'#ffd88a'))));
  const head=group(309,-87,cycle(
    path('M-81 19Q-73 -84 19 -74L72 -37Q148 -46 143 6Q141 56 60 55Q-54 66 -81 19Z',fill('hide'))+
    path('M21 26Q128 15 138 -2Q167 42 98 57Q32 76 21 26Z',fill('belly'))+
    path('M-75 -34Q-139 -60 -137 -116Q-94 -62 -39 -97L-17 -75Z','#4d9d72')+
    path('M-26 -57Q-80 -85 -71 -129Q-52 -94 6 -103L36 -71Z','#77c36c')+
    stroke('M-123 -95L-55 -64','#b9db85',4)+
    oval(89,-6,51,26,'#6ba175')+oval(117,-9,9,6,'#214845')+
    stroke('M69 27Q94 41 131 21','#673f36',4)+
    path('M61 27Q74 64 116 76Q63 72 38 38Z','#ffe3a3')+
    oval(17,-17,26,30,'#184345')+oval(19,-16,22,23,'#ffda80')+
    oval(24,-16,13,19,'#122c39')+oval(29,-22,5,6,'white')+
    path('M-6 -34Q21 -62 49 -30L31 -43L-2 -26Z','#315948')+
    many(4,i=>oval(-16-i*11,-22+i%2*11,6,4,s.trust>i?'#ffb94f':'#b7cd73'))+
    (s.trust?lights(29,16,33,'Gold'):'')+
    stroke('M-46 -44Q-73 13 -37 52','#a96636',11)+oval(-40,57,14,17,orange)+
    oval(-40,64,8,8,'#c47e3f'),
    '0 0;3 -5;0 0',t*.7));
  if(face)return head;
  return foot(-143,true,true)+foot(195,false,true)+
    cycle(path('M-297 -133Q-444 -111 -486 -43Q-375 -87 -304 -67Z','#39795c')+
      many(4,j=>oval(-400-j*23,-87+j*14,21,11,j%2?'#64a75e':'#8fbe66')),'0 0;3 -6;0 0',t)+
    body+foot(-251,false,false)+foot(146,true,false)+harness;
}
function chaser(s){
  const {w,h,portrait:up}=s.viewport||{w:1200,h:440},preview=!s.viewport;
  const footY=h-(up?183:preview?39:85),giant=up?.93:preview?.84:1.17,ground=footY-giant*(up?282:191);
  const edge=up?64:121,top=up?275:preview?97:157;
  const cols=up?5:10,rows=preview?3:up?10:5;
  const dx=(w-2*edge)/cols,dy=(ground-top)/(rows-1);
  const k=Math.min(up?1.45:1.16,dx/85,dy/57);
  const defs=definitions({...glows,sky:s.turn>=9?['#694e86','#fe977e','#fbca83']:['#2b91b6','#95e3d9','#ffdfa6'],
    grass:['#cddf6f','#90ba51','#569451'],hide:['#8acc71','#478d6c','#1d6662','#143c4b'],
    belly:['#fbdf88','#d2a865','#8c624a'],strata:['#a27442','#665135','#433639','#2d3439']},{
      fir:fir(0,0,1),cloud:cloud(.7),
      ...Object.fromEntries(Array.from({length:4},(_,i)=>['extra'+i,flourish(i)])),...Object.fromEntries(Array.from({length:4},(_,i)=>['home'+i,hut(i)]))});
  const peaks=many(4,j=>group(-s.step*(1+j)*9,0,
    many(13,i=>{
      const x=i*159-54,y=(up?379:177)+j*(up?228:83)+Math.sin(i*1.7+j*2)*89;
      return group(x,y,path('M-205 211L-65 4L-36 -13L0 -96L68 16L93 25L189 203V900H-205Z',
        ['#a7d1bb','#75afa1','#518d82','#376863'][j])+
        path('M0 -96L68 16L93 25L189 203L68 117L14 -8L-14 20Z','#135c7255')+
        (j===0?path('M-36 -13L0 -96L43 -24L14 -44L12 -25L-5 -52L-27 -8Z','#fff0ca'):''));
    })));
  const seats=[];
  const district=many(rows,r=>{
    const y=top+r*dy,x=edge*.66+(r%2?14:-4),width=w-edge*1.32-26;
    const trail=`M${x+15} ${y}q${width*.24} -28 ${width*.49} 0t${width*.48} -8`;
    const base=group(x,y,
      path(`M-18 -9L${width} -29L${width-31} ${dy*.75}Q${width*.51} ${dy*1.52} 34 ${dy*.61}Z`,fill('strata'))+
      many(15,i=>group(i*width/15,0,
        path('M-17 0L-3 41L22 57L48 16L64 -13Z',i%2?'#966141':'#865739')+
        path('M-17 0L-3 41L22 57L11 17Z','#48333971'),k))+
      many(16,i=>oval(i*width/15,-13+Math.sin(i+r)*6,width/18,dy*.46,fill('grass'))));
    const verge=many(17,i=>reuse('fir',x+i*width/16,y-24+Math.sin(i)*13,.26+i%4*.09));
    const homes=many(cols,i=>{
      const index=r*cols+i,x=edge+(i+.5)*dx+Math.sin(r*1.72)*dx*.23+Math.cos(index*2)*6;
      const u=y+Math.cos(index*1.84)*6;
      seats.push([x,u]);
      const q=s.seats[index],kind=q?.line>=0?q.line:index%2;
      return group(x,u,
        (!q&&index%3===0?reuse('fir',0,0,.69):reuse('home'+(kind+(q?.charge?2:0)),0,0)+reuse('extra'+((index+r*3)%4),0,0))+
        (q?row(-8,3,2,q.charge,kind?leaf:cyan,14):'')+
        (q?.charge===2?lights(19,-44,21,'Gold')+txt(18,-40,'✓',15):''),k);
    });
    const blossoms=many(18,i=>group(x+i*width/18,y-3+Math.sin(i*2.91)*11,
      oval(1,2,13,4,'#3657135c')+oval(0,-1,5,6,'#87a134')+
      oval(-5,-2,3,4,i%3?'#ffe493':'#cc7142')+oval(5,-6,3,4,'#f7eee7')));
    return base+stroke(trail,'#bd8444',19)+stroke(trail,'#f4ca79',11)+
      '<g stroke-dasharray="10 17 9 27">'+stroke(trail,'#c18746',3)+'</g>'+verge+blossoms+homes;
  });
  const infoY=up?116:preview?30:76;
  const weatherX=w*.5+Math.min(3,s.cloud-s.step)*(up?57:87);
  const labels=label(w*.5,infoY,'Meadow  '+s.step+'/8   ·   '+(12-s.turn)+' moves',257)+
    label(147,infoY,'Energy '+s.stamina+'/5   ·   Trust '+s.trust,247,leaf)+
    label(w-144,infoY,s.water===2?'Tanks full':'Rain at step '+s.cloud,227,cyan)+
    label(w/2,h-(up?122:preview?23:61),'Water '+s.water+'/2   ·   Rations '+s.rations+'   ·   Nets '+s.nets,358,cyan);
  return defs+depth(1,rect(-30,-30,w+60,h+60,fill('sky'))+lights(81,99,229,'Gold')+oval(81,99,53,53,'#fff3c2')+
    many(9,i=>cycle(reuse('cloud',i*173-73,45+i*57%(up?471:226),.6+i%4*.37),'0 0;-26 2;0 0',17+i*2,i))+peaks)+
    depth(2,many(35,i=>reuse('fir',i*39-26,h-20-i%4*39,.88+i%5*.4))+
      oval(w/2,footY+23,w/2,84,'#304b38')+oval(w/2,footY+8,w*.45,79,fill('haloDark'))+
      (s.water===2?'':group(weatherX,up?197:preview?68:116,
        oval(0,-3,78,19,'#39899c')+oval(-31,-14,30,17,'#6fc7d4')+
        oval(9,-17,29,22,'#89d5d2')+oval(33,-10,25,17,'#6ab9ce')+
        many(10,i=>cycle(stroke('M'+(i*12-49)+' 6l-5 9','#afffff',2.5),'0 0;-6 24',.71+i%3*.15,i*.13)))))+
    depth(3,group(w/2,footY,'<g transform="scale(1 '+(up?1.55:1.03)+')">'+grazer(s)+'</g>',giant))+
    depth(4,district)+weathered('chaser',w,h)+group(w/2,footY-(up?25:0),grazer(s,true),giant)+crowd(s,(_,i)=>{const [x,y]=seats[i%seats.length];return [x-k*26,y+k*9,k];},'farmer')+
    many(2,i=>group(w/2+(-54+i*88)*giant,footY-74*giant,
      plate(-23,-44,46,61)+rect(-19,-40,38,51,'#183650',8)+rect(-17,s.water>i?-35:6,34,s.water>i?45:4,'#53e4ed',7)+
      rect(-13,-32,6,31,'#e3fff59a',3)+bolts(-12,13,3,12),giant))+
    (preview?'':label(w/2,h-(up?171:100),'Nets '+s.pool[0]+'/'+s.quota+'    ·    Graze '+s.pool[1]+'/'+s.quota,231,leaf))+
    labels;
}

export const scenes={air,chaser};
