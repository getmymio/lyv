// Painted once per resolution. Only animated water, fire, and current anglers
// need to be redrawn between updates. All coordinates use the same 16:9 view.
const W = 1280, H = 720, TAU = Math.PI * 2;
const ink = '#162638';
const {sin, cos, abs, min, max} = Math;
const hash = i => {
  const n = sin(i * 127.1 + 311.7) * 43758.5453;
  return n - Math.floor(n);
};

function paint(c) {
  c.lineCap = 'round';
  c.lineJoin = 'round';
  function oval(color, x, y, rx, ry = rx, angle = 0) {
    c.fillStyle = color;
    c.beginPath(); c.ellipse(x,y,rx,ry,angle,0,TAU); c.fill();
  }
  function path(points) {
    c.beginPath(); c.moveTo(points[0],points[1]);
    for (let i=2;i<points.length;i+=2) c.lineTo(points[i],points[i+1]);
  }
  function poly(color,...points) {
    path(points); c.fillStyle=color; c.fill();
  }
  function stroke(color,width,...points) {
    path(points); c.lineWidth=width; c.strokeStyle=color; c.stroke();
  }
  function box(color,x,y,w,h,r=0) {
    c.fillStyle=color;
    if (!r) return c.fillRect(x,y,w,h);
    c.beginPath(); c.roundRect(x,y,w,h,r); c.fill();
  }
  function fade(top,bottom,...colors) {
    const g=c.createLinearGradient(0,top,0,bottom);
    colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
    return g;
  }
  function light(color,x,y,r) {
    const g=c.createRadialGradient(x,y,0,x,y,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    oval(g,x,y,r);
  }
  function glint(color,x,y,r) {
    poly(color,x,y-r,x+r*.19,y-r*.2,x+r*.72,y,x+r*.19,y+r*.2,x,y+r,x-r*.19,y+r*.2,x-r*.72,y,x-r*.19,y-r*.2);
  }
  return {c,oval,poly,stroke,box,fade,light,glint};
}

function pine(p,x,bottom,h,color,seed) {
  const {poly,box}=p;
  const width=h*(.14+hash(seed)*.09);
  const tip=bottom-h;
  box(color,x-h*.014,tip+h*.06,h*.028,h*.94);
  for(let n=0;n<7;n++){
    const y=tip+h*(n*.107+.17), w=width*(n+2)/8;
    const left=w*(.68+hash(n+seed)*.42), right=w*(.75+hash(seed-n)*.32);
    poly(color,x,y-h*.2, x+right*.72,y-h*.05, x+right*.54,y-h*.06,
      x+right,y, x+right*.5,y-h*.01, x+right*.58,y+h*.023,x,y+h*.004,
      x-left*.65,y+h*.016,x-left*.52,y-h*.007,x-left,y, x-left*.64,y-h*.055,x-left*.77,y-h*.049);
  }
}

function horizon(p) {
  const {box,poly,stroke,oval,fade,light,glint}=p;
  box(fade(0,315,'#1c315b','#61558b','#bd6b86','#ff9776','#ffce85'),0,0,W,335);
  light('#ffab6899',765,256,376);
  light('#ffdb8db0',765,237,186);
  for(let i=0;i<86;i++){
    const x=hash(i)*W,y=hash(i+145)*161;
    if (i%8) oval('#ffe5ac92',x,y,hash(i+2)*1.1+.4);
    else glint('#ffedcdd9',x,y,hash(i+55)*2+2);
  }
  oval('#ffefb6',765,226,56);
  oval('#fff5c8',765,226,52);
  for (let i=0;i<15;i++) {
    const x=hash(i+7)*W,y=90+hash(i+16)*145,w=32+hash(i+103)*133;
    const tint=y<135?'#ed90a478':'#ffb27be3';
    poly(tint,x-w,y,x-w*.3,y-5,x-w*.12,y-4,x+w*.04,y-10,x+w*.55,y-6,x+w,y+1,x+w*.16,y+3);
    stroke('#ffdb9b8a',1.7,x-w*.72,y+5,x+w*.65,y+5);
  }
  // Ridge shadows and the last evening light on the ridgelines.
  poly('#bd727d',0,301,429,195,525,233,590,203,625,227,672,218,747,270,862,211,960,265,W,183,W,335,0,335);
  poly('#e48e83',578,245,590,203,625,227,606,221,610,234,598,225);
  poly(fade(135,315,'#564877','#a65e79'),0,189,113,235,226,164,259,184,322,131,
    384,196,407,190,467,246,530,224,607,280,635,270,745,314,899,219,948,242,1046,139,
    1092,185,1118,171,1206,246,W,181,W,344,0,344);
  poly('#80517d',322,131,287,199,225,263,277,193,230,211);
  poly('#f39583',322,131,384,196,407,190,467,246,402,201,411,214,367,193,383,215,344,172,346,186);
  poly('#ffd2a5',303,150,322,131,343,153,328,146,332,157,316,144,310,153);
  poly('#da7e7e',1046,139,1015,202,1018,214,1004,203,973,241,973,228,948,242);
  poly('#ffc59a',1006,182,1046,139,1068,162,1044,151,1037,171,1034,161);
  poly('#915778',1033,213,1046,165,1058,185,1085,199,1074,200,1112,234,1057,204,1069,228);
  poly('#f39583',166,219,226,164,253,181,225,174,221,185,210,184);
  for (let i=0;i<3;i++) {
    const x=564+i*32,y=[166,154,171][i],size=[9,13,7][i];
    stroke('#59364b',2.4,x-size,y-3,x-4,y-2,x,y+2,x+4,y-2,x+size,y-5);
  }
  // Distant wooded shores in haze. A gap between them frames the sun.
  for(let k=0;k<3;k++){
    const color=['#60456a','#343d5b','#1a334a'][k];
    for(const side of [0,1]){
      const length=(side?535:753)-k*91;
      let y=0;
      const bottom=314+k*10;
      const edge=[side*W,bottom];
      for(let i=0;i<=100;i++){
        const x=side? W-length*i/100:length*i/100;
        const strength=1-i/100;
        y=bottom-strength*(109-12*k+17*sin(i*.12+k*3+side)+9*cos(i*.19)) - hash(i+k*76)*4;
        edge.push(x,y);
        pine(p,x,y+4,5+strength*(7+hash(i+42+k)*25+k*11),color,i+61);
      }
      poly(color,...edge);
    }
  }
}

function lake(p) {
  const {c,box,stroke,fade}=p;
  box(fade(331,H,'#f9a76d','#8c6080','#304866','#16445c','#0a303f'),0,332,W,H-332);
  const scale=c.canvas.width/W;
  c.save(); c.globalAlpha=.49;
  for(let i=0;i<300;i+=3){
    const dx=(hash(i)-.5)*(16+i*.18);
    c.drawImage(c.canvas,0,(328-i)*scale,c.canvas.width,3*scale,dx,332+i,W,3.1);
  }
  c.restore();
  box(fade(332,H,'#e8896c11','#434f8644','#09405bdd','#132f46ef'),0,332,W,H-332);
  for(let i=0;i<530;i++){
    const x=hash(i+9)*W,y=hash(i+222)*(H-332)+332;
    const size=hash(i+127)*(26+(y-332)*.1)+3;
    stroke(i%3?'#ffbf982e':'#061b352d',1+hash(i+3)*2,x,y,x+size,y);
  }
  for(let i=0;i<128;i++){
    const y=hash(i+25)*179+333;
    const x=765+(hash(i)-.5)*(62+(y-332)*1.32);
    stroke(y<413?'#ffe69c99':'#ffb97860',1+hash(i+133)*3,x-12,y,x+hash(i+98)*53,y);
  }
}

function jetty(p) {
  const {box,oval,poly,stroke,fade,light}=p;
  // Pilings and broken reflections under the boards.
  box(fade(516,571,'#081d35c4','#081d3500'),121,516,W,55);
  for(let x=218;x<1290;x+=166) {
    const h=24+hash(x)*11;
    oval('#081f35b0',x,537+h,26,5);
    box('#241f34',x-9,523,19,13+h);
    box('#694044',x-8,530,6,5+h);
    stroke('#ffa06677',2,x-16,538+h,x+12,538+h);
    stroke('#ffa06644',2,x-10,542+h,x+8,542+h);
  }
  box('#362434',147,465,1133,68);
  for(let i=0;i<35;i++){
    const x=82+i*35, offset=hash(i)*2;
    poly(['#9a5451','#8a4e4e','#a85c51','#915353'][i%4],
      x+14,467,x+46,467,x+33,510+offset,x,510+offset);
    stroke('#ffad71',3,x+15,467,x+46,467);
    stroke('#ffb77b88',2,x+5,507,x+31,507);
    box('#663840',x,513+offset,33,11);
    for(let j=0;j<4;j++){
      const left=x+hash(i+j+12)*23+8;
      const y=470+hash(j+68*i)*23;
      stroke('#421d383c',1.8,left,y,left-4,y+11);
    }
    oval('#532c3b',x+7,502,1.7,1.2);
  }
  for (const x of [215,1254]){
    box('#452838',x-13,444,27,96,4);
    box('#894340',x-12,444,9,94,3);
    oval('#feb56d',x,445,13,3);
    for(let i=0;i<3;i++)stroke('#c67c55',4,x-13,455+i*5,x+14,459+i*5);
    box(ink,x-10,418,20,26,3);
    box('#ffd880',x-7,422,14,17,2);
    poly('#352338',x-13,418,x,409,x+13,418);
    light('#ffc15696',x,431,43);
  }
}

function camp(p) {
  const {stroke,box,poly,oval,light,fade}=p;
  for(const [x,h] of [[119,170],[74,233],[24,354],[1279,286],[1204,130],[1244,177]]){
    pine(p,x,422,h,x%2?'#182c41':'#10263a',x);
  }
  poly('#112539',0,382,70,357,206,412,208,463,103,500,0,610);
  poly('#182638',1175,406,1256,371,1280,377,1280,478,1243,424);
  poly('#231f36',0,437,114,431,149,457,186,469,205,523,219,565,185,594,84,601,65,628,0,641);
  poly('#64343d',0,455,91,450,174,493,213,562,167,576,89,578,0,604);
  light('#ff895a50',115,518,112);
  // Canvas tent, open front flap and guy lines.
  stroke('#cd895f',2,164,486,73,352,0,412);
  poly('#8c4143',-19,362,75,352,12,507,-70,496);
  poly(fade(353,490,'#ffa04a','#e45c3c','#af4139'),75,352,145,489,12,508);
  poly('#472735',76,381,118,493,37,504);
  poly('#f89448',75,352,77,381,52,465,12,508);
  stroke('#ffc075',3,10,508,75,352,145,489);
  stroke('#4b3045',5,6,511,36,508,145,491);
  box('#462036',79,468,20,24,3);
  box('#ffdc83',82,470,14,17,2);
  light('#ffba5173',89,480,48);
  // Warm string lights over the tent.
  const wire = i=>305+45*sin(Math.PI*i)-37*i;
  stroke('#2f273d',3,184,254,184,447);
  for(let i=0;i<10;i++){
    const x=i*18.4, y=wire(i/10);
    stroke('#2f273d',2,x,y,x+18.4,wire((i+1)/10));
    stroke('#2f273d',2,x,y,x,y+6);
    light('#ffc15e92',x,y+8,21);
    oval('#ffe59c',x,y+8,3,4);
  }
  for (let i=0;i<10;i++){
    const a=i*.628;
    oval('#3b2937',144+36*cos(a),551+9*sin(a),10,6);
    oval('#875049',144+36*cos(a),548+9*sin(a),9,3);
  }
  stroke('#4c2534',13,128,550,161,539);
  stroke('#4c2534',13,127,539,161,550);
  oval('#f29d69',127,549,6); oval('#f29d69',161,551,6);
  // Foreground rushes, scattered leaves and rocks.
  for(const x of [10,17,30,48,77,94,1196,1231,1248,1261,1277]){
    const y=x>1100?728:608-abs(44-x)*.42;
    for(let j=0;j<9;j++){
      const tip=x+80*hash(x+j)-40;
      const top=y-28-63*hash(j+x*2);
      poly('#102639',x-3,y,x,top+48,tip,top,x+7,top+55,x+6,y);
    }
  }
  for(let i=0;i<44;i++){
    const x=i%2?1280-hash(i)*232:hash(i)*233, y=618+hash(i+21)*112;
    if(y>728-abs(x-205)*.26) {
      oval('#102635',x,y,11+hash(63+i)*25,4+hash(56+i)*5);
      oval('#397174',x,y-3,8+hash(63+i)*21,3+hash(56+i)*4);
    }
  }
  for(let i=0;i<20;i++){
    const x=hash(i)*80-10;
    const h=hash(16+i)*113;
    stroke('#0c212f',3,x,723,x+6,655-h);
    if(i%4===0)stroke('#392735',8,x+6,662-h,x+8,647-h);
  }
}

function fire(p,t) {
  const {light,oval,poly}=p;
  light('#ff914984',144,520,78+sin(t*6)*9);
  for(let j=0;j<5;j++){
    const x=144+sin(j*7.6)*16,y=543+sin(j*2.9)*3;
    const h=48-abs(144-x)*1.3+sin(t*9+j*3)*8;
    poly(j%2?'#ffae37':'#f97035',x-10,y,x-9,y-h*.4,x+7*sin(t*5+j),y-h,x+11,y-h*.26,x+8,y);
  }
  poly('#ffed95',132,544,143,510+sin(t*8)*6,147,526,155,518,158,542);
  oval('#ffe78a',144,542,13,4);
  for(let i=0;i<10;i++){
    const a=(t*.56+i*.26)%1;
    oval('#ffdb72',142+sin(a*7+i)*16+a*12,513-a*58,2*(1-a));
  }
}

function fish(p,x,y,size,color,species,flip=false) {
  const {c,poly,oval}=p;
  c.save(); c.translate(x,y); c.scale(flip?-size:size,size);
  poly(color,-14,0,-28,-10,-26,0,-28,10);
  poly(color,-13,-6,-2,-14,7,-7);
  oval(color,0,0,20,10);
  if(species){
    if (species==='Perch' || species==='Pike') {
      for (let n=-10;n<=5;n+=6) poly('#183747aa',n,-7,n+4,-7,n+2,-1);
    }
    if (species==='Golden koi') {
      oval('#ef6c3f',-8,-2,5,6); oval('#ef6c3f',6,-5,4);
    }
    oval('#ffdfb2',1,4,15,5);
    oval('#feffff',11,-2,4);
    oval(ink,12,-2,2.4);
    oval('#0003',-3,1,6,3,-.36);
    for(let i=0;i<3;i++)oval('#fff7',-10+i*5,-5+i%2*2,1.4);
  }
  c.restore();
}

function ambient(p,t) {
  const {oval,glint,stroke}=p;
  for(let i=0;i<56;i++){
    const x=hash(i)*W+9*sin(t+i),y=352+hash(i+44)*355;
    const r=(sin(t*1.9+i)+1)*hash(i+21)*18;
    stroke('#fab58247',1.8,x-r,y,x+r,y);
  }
  for(let j=0;j<11;j++){
    const x=763+68*sin(2*j+t*.3), y=342+hash(80+j)*97;
    glint('#ffe29f',x,y,2.5+sin(t*3.4+j)*2.4);
  }
  for(let i=0;i<6;i++){
    const side=i%2 ? 1 : -1;
    const x=((t*(12+i*3)+hash(i)*1420)%1420-70);
    fish(p,side===1?x:W-x,596+18*i+sin(t*1.4+i)*6,.83+sin(i)*.24,'#031d30a3',false,side<0);
  }
  for(let i=0;i<31;i++){
    const x=hash(i)*266+sin(t*.62+i)*10, y=305+hash(i+100)*262+sin(t+i)*6;
    oval('#ffe46cc9',i%3?x:W-x,y,1+sin(t*1.6+i));
  }
  fire(p,t);
}

const outfits=[
  ['#ec7549','#ffd378','#643333','#ffbd88'], ['#78d3ba','#ffefbc','#5c3638','#a76349'],
  ['#df968b','#863963','#322238','#f5a376'], ['#edbf47','#fbefb5','#553536','#c47c54'],
  ['#7ea2e4','#fff4c5','#352540','#f5c299'], ['#c890df','#fff1cd','#4d282c','#9e5438'],
  ['#b5cc63','#593455','#73412d','#db875b'], ['#b9335c','#ffc67c','#251c34','#ffd49f'],
  ['#58aeb8','#31426b','#302535','#f3b887'], ['#ef914c','#8e4455','#4a2630','#b5653a'],
  ['#805d9e','#ffe79b','#9f5834','#f4b89b'], ['#447c70','#9de9cf','#301c27','#8f492b'],
];
const fishColors={common:'#afdae5',uncommon:'#8be9b7',rare:'#87b3ff',legendary:'#ffd15c'};

function label(p,text,x,y,width,color,bg,size) {
  const {c,box}=p;
  c.font='bold '+size+'px "Segoe UI",sans-serif';
  const key=size+'|'+width+'|'+text;
  if (!p.labels.has(key)) {
    if (p.labels.size>=96) p.labels.clear();
    const chars=Array.from(text).slice(0,24);
    let visible=chars.join('');
    while(chars.length && c.measureText(visible).width>width-16) {
      chars.pop(); visible=chars.join('')+'…';
    }
    p.labels.set(key,{visible,w:min(width,c.measureText(visible).width+18)});
  }
  const {visible,w}=p.labels.get(key);
  box(bg,x-w/2,y-size*.75,w,size*1.5,7);
  c.fillStyle=color; c.textAlign='center'; c.textBaseline='middle';
  c.fillText(visible,x,y-.5);
}

function ripple(p,x,y,r,alpha) {
  p.c.strokeStyle='rgba(169,230,233,'+alpha+')';
  p.c.lineWidth=2;
  p.c.beginPath(); p.c.ellipse(x,y,r,r*.22,0,0,TAU); p.c.stroke();
}

function angler(p,a,t,center,width,autoReel) {
  const {c,stroke,oval,box,poly,glint}=p;
  const s=min(1.16,width/162);
  const seated=a.chair, hooked=a.state==='bite', caught=a.state==='caught' && a.catch;
  const waiting=a.state==='waiting', missed=a.state==='missed';
  const [coat,trim,hair,skin]=outfits[(a.slot-1)%outfits.length];
  const phase=t+a.slot, bob=sin(phase*2.5);
  const fx=52, fy=(112+sin(phase*3.6)*3+(hooked?6*sin(phase*13):0))/s;
  c.save();
  c.translate(center-17*s,496); c.scale(s,s);
  oval('#1f213b99',0,2,39,7);
  if (seated) {
    for(const k of [-15,12]){
      stroke(ink,6,k-13,1,k+14,-31);
      stroke('#b1b2a0',3,k-13,1,k+14,-31);
      stroke(ink,6,k+13,1,k-14,-31);
      stroke('#b1b2a0',3,k+13,1,k-14,-31);
    }
    box(ink,-43,-63,12,38,4);
    box(coat,-41,-60,7,32,3);
    box(ink,-39,-33,68,8,3);
    box(trim,-37,-32,64,4,2);
  }
  // Bent legs and boots remain on the deck through the cast.
  for(const k of [-13,13]){
    const knee=k+(seated?21:1);
    stroke(ink,17,k,-38,knee,-25,knee,-8);
    stroke('#375071',11,k,-38,knee,-25,knee,-8);
    box(ink,knee-9,-13,24,15,5);
    box('#814842',knee-7,-11,19,9,4);
  }
  c.save();
  const lift=seated?10:0;
  const jolt=hooked?sin(phase*17)*2:caught?-5:0;
  c.translate(jolt*.6,bob*1.4+lift+jolt);
  box(ink,-24,-61,48,36,12);
  box(coat,-21,-58,42,30,9);
  stroke(trim,3,7,-51,7,-30);
  box(ink,-22,-64,43,14,6);
  box(trim,-20,-61,39,8,4);
  stroke(ink,17,-18,-48,-10,-34,0,-38);
  stroke(coat,12,-18,-48,-10,-34,0,-38);
  oval(skin,2,-39,6);
  stroke(ink,17,17,-48,30,-39);
  stroke(coat,12,17,-48,30,-39);
  // Blinks are phase-shifted per angler.
  c.save();
  c.translate(1,missed?6:0);
  c.rotate(missed ? .12 : hooked ? -.09 : sin(phase*1.7)*.035);
  box(ink,-33,-106,67,52,21);
  box(hair,-30,-104,61,47,20);
  box(skin,-23,-96,54,38,15);
  poly(hair,-24,-92,0,-99,-11,-79,-12,-89,-22,-74);
  for(const ex of [-6,19]){
    oval('#d44f426b',ex,-69,5,2.7);
    if (caught) stroke(ink,2.7,ex-4,-74,ex,-78,ex+4,-74);
    else if (phase%4.3<.14 || missed)stroke(ink,3,ex-3,-75,ex+3,-75);
    else {
      oval(ink,ex,-77,hooked?4.6:3.3,hooked?6.2:4.7);
      oval('#fffefa',ex+.7,-79,1.3);
    }
  }
  if (hooked||caught)oval('#743037',8,-68,3.7,hooked?5:3.5);
  else stroke(ink,2,5,-68,8,missed?-70:-66,11,-68);
  // Alternate a woolly pom hat with a two-tone fishing cap.
  box(ink,-34,-119,67,30,15);
  box(coat,-31,-116,61,27,13);
  if (a.slot%2) {
    box(ink,-21,-98,66,10,5);
    box(trim,-18,-96,60,5,3);
    oval(trim,8,-106,7);
    poly(coat,8,-111,4,-103,12,-103);
  } else {
    oval(ink,-8,-121,11);
    oval(trim,-8,-121,8);
    box(ink,-36,-100,72,14,6);
    box(trim,-33,-97,66,8,4);
  }
  c.restore();
  const tipX=86, tipY=caught?-108:hooked?-59+sin(phase*12)*3:-78+bob*3;
  c.beginPath(); c.moveTo(16,-27); c.quadraticCurveTo(68,-106,tipX,tipY);
  c.strokeStyle=ink; c.lineWidth=5; c.stroke();
  c.strokeStyle='#ffd58d'; c.lineWidth=2.3; c.stroke();
  stroke(ink,6,15,-24,30,-46);
  oval(ink,32,-41,8); oval(skin,32,-42,6);
  oval(ink,35,-31,6); oval(trim,35,-31,3);
  c.restore();

  const tx=tipX+jolt*.6,ty=tipY+lift+jolt+bob*1.4;
  if(waiting||hooked) {
    stroke('#fff8eacc',max(1.2,1/s),tx,ty,fx,fy);
    ripple(p,fx,fy+4,24,.6);
    const wave=(phase*(hooked?1.8:.72))%1;
    ripple(p,fx,fy+4,26+26*wave,.72*(1-wave));
    const bait={fly:'#ffcf41',lure:'#66ebde',worm:'#ff6946'}[a.castBait ?? a.bait];
    oval(ink,fx,fy,9);
    oval('#fffde1',fx,fy,7);
    box(bait,fx-7,fy-8,14,9,4);
    stroke(bait,4,fx,fy-6,fx,fy-15);
    if(hooked) {
      for(let i=0;i<7;i++){
        const k=(i*.42+phase*1.8)%1;
        oval('#bfeffa',fx+(i-3)*13*k,fy-122*k*(1-k),1.7,3.6);
      }
    }
  } else if(caught) {
    const color=fishColors[caught.rarity]||fishColors.common;
    const y=ty+34+sin(phase*4)*4;
    stroke('#fff5df',1.6,tx,ty,68,y-19);
    c.save(); c.translate(68,y); c.rotate(-1.32+.17*sin(phase*5));
    fish(p,0,0,1+min(1,caught.grams/5000)*.5,color,caught.fish);
    c.restore();
    glint('#fff7ae',48,y-20,7+2*bob); glint('#fff7ae',85,y+27,5+2*bob);
  }
  c.restore();
  label(p,a.label,center,496-153*s,width-5,'#fff4d5','#132136ed',min(21,14+6*s));
  if (hooked) label(p,autoReel?'Bite!':'!reel',center,558,width-5,ink,'#ffde79',min(22,width*.22));
  if (caught) {
    label(p,'+'+caught.points,center,558,width-5,ink,fishColors[caught.rarity],20);
    label(p,caught.fish,center,592,width-4,'#fff7dc','#102238e8',min(18,width*.18));
  }
  if(missed) label(p,'Missed',center,558,width-5,'#ffc6a2','#40212ee8',min(18,width*.17));
}

export function createFishingArt(canvas) {
  const bg=document.createElement('canvas');
  const ctx=canvas.getContext('2d',{alpha:false});
  const brush=paint(ctx);
  brush.labels=new Map();
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  let anglers=[], state={phase:'idle'}, frame=0, visible=true, dead=false, t=0, last=0;

  function draw() {
    ctx.setTransform(1,0,0,1,0,0);
    ctx.drawImage(bg,0,0);
    ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
    ambient(brush,t);
    const width=min(190,990/max(1,anglers.length));
    anglers.forEach((a,i)=>angler(brush,a,t,725+(i-(anglers.length-1)*.5)*width,width,state.autoReel));
  }

  function resize() {
    if (dead) return;
    const width=max(16,min(1920,Math.round(canvas.clientWidth*window.devicePixelRatio)));
    if (bg.width===width&&bg.height===Math.round(width*H/W)) return;
    bg.width=canvas.width=width;
    brush.labels.clear();
    bg.height=canvas.height=Math.round(width*H/W);
    ctx.lineCap='round';
    ctx.lineJoin='round';
    const c=bg.getContext('2d',{alpha:false});
    c.setTransform(width/W,0,0,bg.height/H,0,0);
    const p=paint(c);
    horizon(p);
    lake(p);
    jetty(p);
    camp(p);
    draw();
  }

  function tick(now) {
    if (!last || now-last>=1000/30-1) {
      if (last) t+=min(.1,(now-last)/1000);
      last=now;
      draw();
    }
    frame=requestAnimationFrame(tick);
  }

  function sync() {
    if (dead) return;
    const active=visible&&!document.hidden;
    const animate=active&&!reduced.matches&&!['paused','ended'].includes(state.phase);
    if (animate&&!frame) frame=requestAnimationFrame(tick);
    if (!animate) {
      cancelAnimationFrame(frame);
      frame=last=0;
      if (active) draw();
    }
  }

  const size=new ResizeObserver(resize);
  const visibility=new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    sync();
  });
  size.observe(canvas);
  visibility.observe(canvas);
  document.addEventListener('visibilitychange',sync);
  reduced.addEventListener('change',sync);
  resize();
  sync();

  return {
    update(snapshot) {
      if (dead) return;
      state=snapshot;
      anglers=(snapshot.anglers||[]).slice(0,12);
      sync();
    },
    destroy() {
      dead=true;
      cancelAnimationFrame(frame);
      size.disconnect();
      visibility.disconnect();
      document.removeEventListener('visibilitychange',sync);
      reduced.removeEventListener('change',sync);
      brush.labels.clear();
      bg.width=bg.height=0;
    }
  };
}
