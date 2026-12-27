// Stage paintings and individual dioramas. World coordinates are logical stream pixels.
// No frame-to-frame RNG. Seeking, pausing and portrait projection use the same clock.
import {sprite,artRenderer} from './wagon-models.js';
import {footstep,roadY,waterEdge,waterLift} from './wagons-layout.js';
export {artRenderer};

const {PI,sin,cos,min,max,abs,floor}=Math,TAU=PI*2;
const shade='#382638',umber='#713c2c',cider='#b36532',hay='#e5aa57',paper='#ffe4a6',milk='#fff5c9';
const skies=[
  null,
  {land:['#65855c','#adbc64','#bed077','#618c5a'],beach:'#dbb36a',dirt:'#edc987',lake:['#407b7a','#6cbdb1','#94d8bb'],deep:'#285f53'},
  {land:['#587748','#b5bc55','#d5c568','#779242'],beach:'#c18f4e',dirt:'#f1cb86',lake:['#7c974c','#b8b753','#b9c757'],deep:'#566a36'},
  {land:['#a87058','#e3aa53','#eab974','#ad7455'],beach:'#b7704b',dirt:'#fed789',lake:['#716482','#d38986','#f9b786'],deep:'#894644'},
  {land:['#193d4c','#426b69','#557264','#193547'],beach:'#5b5661',dirt:'#ab8163',lake:['#252e59','#375882','#567e8b'],deep:'#182e41'}
];
const leaves=[
 ['#154b44','#336443','#68903b','#9fb83e','#c7de69'],
 ['#65392c','#b7592c','#e48826','#ffbc3d','#ffdb73'],
 ['#6f2d36','#a83b2c','#d25721','#f5732a','#ffb14c'],
 ['#204736','#347442','#85a526','#b7ce3f','#f1ed81'],
 ['#17243c','#1b3842','#275c54','#398565','#87a358']
];
function random(seed){
  let value=seed|0;
  return ()=>((value=Math.imul(value,1664525)+1013904223|0)>>>0)/4294967296;
}
function oval(c,x,y,rx,ry,color,angle=0){
  c.beginPath();c.ellipse(x,y,rx,ry,angle,0,TAU);c.fillStyle=color;c.fill();
}
function box(c,x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
function poly(c,color,...points){
  c.beginPath();c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.closePath();c.fillStyle=color;c.fill();
}
function line(c,color,width,...points){
  c.lineCap='round';c.lineJoin='round';c.beginPath();
  c.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)c.lineTo(points[i],points[i+1]);
  c.strokeStyle=color;c.lineWidth=width;c.stroke();
}
function fade(c,y,h,colors){
  const g=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v));return g;
}
function glow(c,x,y,r,color){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+'00');
  box(c,x-r,y-r,r*2,r*2,g);
}
function shadow(c,x,y,w,h){
  oval(c,x+3,y,w,h,'#28213924');oval(c,x,y,w*.79,h*.75,'#24162225');oval(c,x,y,w*.51,h*.58,'#31142543');
}
function begin(c,x,y,k=1){
  c.save();c.translate(x,y);c.scale(k,k);
}

// The finale follows the same camera as the trip. Each miniature keeps the
// passenger on the right and folds out its checked supper table on the left.
function supper(c,x,y,k,n,t){
  begin(c,x,y,k);
  shadow(c,1,0,39,7);
  for(const dx of [-26,22]){
    box(c,dx,-12,4,14,umber);box(c,dx,-11,1,11,hay);
  }
  const cloth=['#b6372d','#196666','#c54b2a'][n%3];
  box(c,-34,-18,68,14,cloth);
  for(let i=0;i<7;i++){
    box(c,10*i-34,-18,5,14,'#fff6d680');
    box(c,10*i-34,-9,5,4,paper);
  }
  box(c,-34,-14,68,4,'#fff6d675');
  poly(c,creamGold,-34,-18,-28,-29,28,-29,34,-18);
  line(c,milk,1.5,-34,-18,34,-18);
  for(const dx of [-20,18]){
    oval(c,dx,-22,10,4,shade);
    oval(c,dx,-24,10,4,milk);
    oval(c,dx,-24,8,2.8,'#e3ab6c');
  }
  // The lantern is rigged on the side away from a guest's face.
  line(c,shade,2,-31,-19,-31,-51,-22,-51);
  glow(c,-24,-42,22,'#ffab39a5');
  oval(c,-23,-43,5,7,'#fe922e');oval(c,-23,-43,3.5,7,milk);
  box(c,-26,-37,6,2,shade);box(c,-26,-51,6,2,shade);
  oval(c,0,-24,14,6,umber);
  oval(c,0,-28,13,6,milk);
  if(n%3===1){
    oval(c,0,-31,11,7,'#cf5820');
    oval(c,0,-32,10,5,'#ef8833');
    for(const dx of [-5,0,5])oval(c,dx,-34,1.4,3,paper,.6);
  }else if(n%3===2){
    for(const [a,b] of [[-6,-31],[6,-31],[0,-36]]){
      oval(c,a,b,5,5,'#bb292a');oval(c,a-1,b-1,3,3,'#ff6534');
      oval(c,a+1,b-5,3,1.4,'#509741',-.65);
    }
  }else{
    box(c,-9,-35,18,7,'#a33b23');oval(c,0,-35,9,4,paper);
    oval(c,0,-35,7,3,'#d16122');oval(c,-1,-36,3,1,'#589041');
  }
  box(c,15,-32,6,8,'#7a4531');oval(c,18,-32,4,2,sunGold);
  for(let j=0;j<2;j++){
    const p=(t*.56+j*.5+n*.031)%1;
    oval(c,18+sin(t*3+j)*1.7,-36-p*10,1+p,2.5,'#fff8d383',-.3);
  }
  c.restore();
}
function parcel(c,t){
  begin(c,-41,43,.83);
  shadow(c,0,10,19,5);
  box(c,-13,-8,26,17,umber);
  box(c,-12,-7,24,13,cider);
  box(c,-14,-12,28,10,creamGold);
  box(c,-9,-16,18,4,umber);
  box(c,-6,-15,12,3,milk);
  for(const dx of [-8,7]){
    box(c,dx-2,-12,4,19,umber);box(c,dx-3,-4,6,4,sunGold);
  }
  c.restore();
  begin(c,-26,-33,1);
  c.rotate(.15+.05*sin(2*t));
  const tone='#133e3c';
  box(c,-13,-11,26,21,tone);
  poly(c,tone,-13,10,13,10,0,18);
  c.setLineDash([2,2]);line(c,milk,1,-11,-9,11,-9,11,9,0,15,-11,9,-11,-9);
  c.setLineDash([]);star(c,0,1,8+sin(t*4));
  c.restore();
}
function host(c,w,h,k,t,cook){
  // The cook stands behind the long table, clear of the message ribbon.
  begin(c,w*.5,h*.184,k);
  if(cook){
    const action=sin(t*4)>.35?2:1;
    glow(c,0,-39,89,'#ffc551c1');
    sprite(c,'keeper4'+action,0,-2,.89);
    begin(c,0,-60+sin(t*4)*.8,.95);
    box(c,-15,-9,30,12,paper);box(c,-13,-10,26,9,milk);
    for(let j=-1;j<=1;j++){
      oval(c,j*10,-13+abs(j)*3,10,10,paper);
      oval(c,j*10-1,-14+abs(j)*3,9,9,milk);
    }
    box(c,-15,0,30,2,sunGold);c.restore();
  }
  for(let j=-1;j<=1;j++)supper(c,j*68,0,1,j+4,t);
  c.restore();
}
function parade(c,w,h,t){
  // Warm paper lights travel in a continuous line. Leave each wagon visible.
  const count=w>h?31:19;
  for(let i=0;i<count;i++){
    const q=(i/count+t*.014)%1;
    const x=q*w*1.06-w*.03,y=h*.193+sin(q*4*PI+t*.7)*h*.005;
    begin(c,x,y,.88+.1*cos(q*8.4+t));
    glow(c,0,-6,27,'#ffab4275');
    oval(c,0,-5,7,10,'#f48128');oval(c,0,-5,4,10,'#fff2a8');
    box(c,-4,-16,8,3,umber);box(c,-4,4,8,2,umber);
    line(c,sunGold,2,0,7,cos(q*18+t)*2,11);c.restore();
  }
}
// A full gait cycle travels 40 local units. The stance moves backwards at
// ground speed for a half cycle, then the toe rises on its return arc.
function walking(c,face,q,dir){
  begin(c,0,0);c.scale(dir,1);
  for(const side of [-1,1]){
    const u=(q+(side===1?.5:0))%1;
    const v=max(0,(u-.5)*2),lift=sin(PI*v)*7;
    const dx=u<.5?10-40*u:-10+20*v*v*(3-2*v);
    const fx=side*7+dx,fy=-4-lift;
    line(c,side===1?'#5b3342':shade,10,side*7,-20,fx,fy);
    oval(c,fx+2,fy,8,5,umber);oval(c,fx+4,fy-2,5,2,cider);
  }
  c.translate(1,-2.8*abs(sin(q*TAU)));c.rotate(.033*cos(q*TAU));
  sprite(c,'keeper'+face+'3',0,0,1.31);c.restore();
}
function wagonPalette(n){return (n*5+floor(n/6)*2+2)%6}
export function paintWagon(c,x,y,width,{n=1,time=0,finale,active,parked,rescued,guest,gift,working,found,personOffset,rescueAt,plot,layer='all'}={}){
  if(!(width>0))return;
  const t=time*.001,phase=t+n*1.89,model=wagonPalette(n),scale=width/194;
  begin(c,x,y,scale);
  if(parked)c.globalAlpha*=.59;
  if(layer!=='walker'){
    caravan(c,model,t,phase,n,width,parked,active,gift,working,finale,rescued,found);
  }
  if(layer!=='camp'){
    traveller(c,model,t,phase,n,time,parked,working,finale,rescued,guest,personOffset,rescueAt,scale,plot);
  }
  c.restore();
}
function caravan(c,model,t,phase,n,width,parked,active,gift,working,finale,rescued,found){
  if((active&&working)||finale)glow(c,-9,0,93,finale?'#ffba467e':'#fff2a995');
  shadow(c,-13,36,76,23);
  sprite(c,'cart'+model,-16,36);
  if(width>118&&!parked){
    // The copper chimney follows the camera-space anchor of the baked roof.
    for(let i=0;i<3;i++){
      const q=(t*.56+n*.25+i/3)%1;
      c.globalAlpha=(1-q)*.54;
      oval(c,-40+q*21+sin(phase*1.7+i)*2,-62-q*11,3+q*5,2+q*3,milk);
    }
    c.globalAlpha=1;
  }
  if(working||gift||finale){
    glow(c,-72,9,16,'#ffcf4aad');
    glow(c,3,4,23,'#ffcd537f');
    if(width>100||active){
      // Pennant mounted on the forward porch.
      line(c,umber,2,39,-1,39,-56);
      const fy=sin(phase*3)*3;
      poly(c,finale?'#ffd060':rescued?'#228677':'#dd5330',40,-56,66,-51+fy,57,-46+fy,66,-39+fy,40,-37);
      oval(c,39,-58,3,3,'#ffe391');
      poly(c,milk,46,-52,51,-48,46,-42,42,-48);
    }
  }
  if(finale)supper(c,-56,59,.99,n,t);
  else if(found)parcel(c,phase);
}
function traveller(c,model,t,phase,n,time,parked,working,finale,rescued,guest,personOffset,rescueAt,scale,plot){
  const dx=(personOffset?.x||0)/scale,dy=(personOffset?.y||0)/scale;
  const moving=!parked&&(personOffset?.walk??(abs(dx)+abs(dy)>.1));
  const q=Number.isFinite(personOffset?.distance)?abs(personOffset.distance)/(40*scale):t*1.7+n*.25;
  const dir=(personOffset?.heading??dx)<0?-1:1;
  const face=(model+floor((n-1)/6))%6;
  const wave=(t*.66+n*.31)%4;
  const pose=parked?0:working||finale?
    1+Number(sin(phase*6)>-.2):wave<.52?wave>.1&&wave<.39?2:1:0;
  const breath=parked?0:sin(phase*2.8)*.014;
  shadow(c,54+dx,57+dy,28,9);
  begin(c,54+dx,57+dy);
  if(moving)walking(c,face,q,dir);
  else {
    c.scale(1-breath*.35,1+breath);
    sprite(c,'keeper'+face+pose,0,0,1.31);
  }
  c.restore();
  if(guest&&(!finale||rescued)){
    const fly=guest==='moth'||guest==='bee';
    const a=fly?21+sin(phase*4)*6:0;
    const arrive=rescued&&time&&Number.isFinite(rescueAt)&&!finale?min(1,max(0,(time-rescueAt)/950)):1;
    const u=arrive*arrive*(3-2*arrive);
    const following=rescued&&(moving||u<1);
    const step=following?(u<1?u*TAU*1.7:(q-.18)*TAU):phase*(fly?8:2.1);
    const jump=parked?0:following?abs(sin(step))*5:Math.pow(max(0,sin(phase*2.3)),6)*(rescued?4:1.8);
    const follow=plot?.side===1?48:-48;
    const desired=rescued?-60+(114+follow+dx)*u+(following?3*sin(step):0):-60;
    const contact=plot&&footstep(plot,plot.x+desired*scale);
    const gx=contact?54+contact.x/scale:desired;
    const gy=contact?57+contact.y/scale:59+(rescued?dy*u:0);
    shadow(c,gx,gy,24,8);
    if(!rescued)c.globalAlpha*=.8;
    const limb=parked?0:sin(step);
    const frame=abs(limb)<(following||fly?.28:.91)?'':limb>0?'A':'B';
    sprite(c,guest+frame,gx,gy-a-jump,1.22);
  }
}

// Tiny bouquets use a fixed palette of field colours. The highest brightness
// is reserved for lamp filaments, creature markings and gleaming surface water.
function meadow(c,w,h,r,night){
  for(let i=0;i<1900;i++){
    const x=r()*w,y=h*(.13+r()*.86),k=1+r()*3;
    oval(c,x,y,k*9,k*2.9,r()>.48?'#3751350d':'#fff5970e',r()*.2-.1);
  }
  for(let i=0;i<4750;i++){
    const x=r()*w,y=h*(.14+r()*.84),k=.8+r()*2;
    if(i%3===0){
      poly(c,'#204d3028',x-2*k,y,x-3*k,y-2*k,x-k,y-k,x,y-3*k,x+k,y-k,x+3*k,y-1.6*k,x+2*k,y);
      line(c,'#ffed8e54',k*.55,x,y-k,x+.4*k,y-2.7*k);
    }else oval(c,x,y,1.4*k,k*.52,r()>.6?'#fffda73e':'#3c502027',r()*.8-.4);
  }
  for(let i=0;i<174;i++){
    const x=r()*w,y=h*(.175+r()*.765),k=.44+r()*.75;
    bouquet(c,x,y,k,r,night);
  }
}
function bouquet(c,x,y,k,r,night=false){
  const col=night?'#d1dd9a':[milk,'#f3a83c','#ee7344','#fff4d6'][floor(r()*4)];
  oval(c,x,y,13*k,4*k,'#35411830');
  for(let i=0;i<5;i++){
    const dx=x+(r()-.5)*19*k,dy=y-(1+7*r())*k;
    oval(c,dx,dy,k*2,k*4.2,i%2?'#607b31':'#7d9a37',sin(i)*.9);
    if(i%2)continue;
    oval(c,dx,dy-4*k,k*3,k*2.3,col);oval(c,dx,dy-5*k,k*1.8,k*2,col);
    oval(c,dx+.4*k,dy-4*k,k,k,'#cd6728');
  }
}
function crown(c,x,y,k,colors,r,apple){
  oval(c,x,y+5*k,33*k,22*k,colors[0]);
  for(let i=0;i<24;i++){
    const a=i*2.4,d=30*Math.sqrt((24-i)/24);
    const xx=x+cos(a)*d*k,yy=y+sin(a)*d*.69*k;
    const rad=(8+r()*7)*k,hemi=sin(a)*d+cos(a)*d*.6;
    const v=hemi>16?0:hemi>-5?1:2;
    oval(c,xx,yy,rad,rad*.9,colors[v]);
    oval(c,xx-rad*.19,yy-rad*.34,rad*.86,rad*.68,colors[v+1]);
    if(i%2===0)oval(c,xx-rad*.33,yy-rad*.74,rad*.44,rad*.3,colors[v+2],-.25);
  }
  for(let i=0;i<48;i++){
    const a=r()*TAU,d=r()*32,xx=x+cos(a)*d*k,yy=y+sin(a)*d*.76*k;
    const layer=yy>y+6*k?1:xx>x-2*k?2:3;
    oval(c,xx,yy,(1+r()*3)*k,1.6*k,colors[layer+Number(r()>.5)],a);
    if(apple&&i%6===1){
      oval(c,xx+1,yy+1,k*5.5,k*5,'#57301e6e');
      oval(c,xx,yy,k*4.3,k*4.8,'#d63323');
      oval(c,xx-k,yy-2*k,k*2,k*2,'#ffae45');
      oval(c,xx+k,yy-5*k,k*3.6,k*1.4,'#3d592e',-.35);
    }
  }
}
function tree(c,x,y,k,colors,r,apple=false){
  begin(c,x,y,k);
  shadow(c,11,0,63,20);
  poly(c,'#503128',-15,0,-7,-12,-5,-39,-33,-67,-9,-55,1,-73,8,-41,34,-64,26,-45,8,-32,8,-7,17,2);
  poly(c,'#9b5831',-9,-3,-4,-28,-6,-43,0,-35,1,-12);
  line(c,'#ba7540',2,-3,-13,0,-18,1,-26);
  for(const [dx,dy,s] of [[-27,-61,.83],[26,-62,.8],[10,-88,1],[-13,-79,.75]])crown(c,dx,dy,s,colors,r,apple);
  bouquet(c,-8,4,1,r);
  c.restore();
}
function stump(c,x,y,k){
  begin(c,x,y,k);shadow(c,1,0,10,4);
  box(c,-4,-26,9,26,umber);box(c,-3,-26,4,24,cider);
  oval(c,0,-26,4.8,2.3,paper);
  c.restore();
}
function fence(c,x,y,k,count){
  begin(c,x,y,k);
  line(c,'#35241c3b',6,0,3,count*36,3);
  for(const dy of [-7,-18]){
    box(c,0,dy,36*count,6,umber);box(c,0,dy,36*count,4,cider);box(c,0,dy,36*count,1.6,paper);
  }
  for(let i=0;i<=count;i++)stump(c,i*36,0,1.1);
  c.restore();
}
function gravel(c,x,y,r){
  for(let i=0;i<7;i++){
    const k=r()*9+4,dx=x+24*r()-12,dy=y+10*r()-5;
    oval(c,dx+1,dy+1,k,k*.67,'#855d41');
    oval(c,dx,dy,k,k*.63,'#bfa082');
    oval(c,dx-2,dy-2,k*.77,k*.35,'#ead497');
  }
}

function coast(x,w,h,stop){
  return h*(.159+.012*sin(x/w*TAU*3.5+stop)+.006*sin(x/w*TAU*7));
}
function sunset(c,w,h,s,r){
  const sky=skies[s],night=s===4;
  box(c,0,0,w,h,fade(c,h*.15,h*.8,sky.land));
  meadow(c,w,h,r,night);
  if(s===2){
    box(c,0,0,w,.14*h,fade(c,0,h*.14,['#274f4a','#c0bb5f']));
    for(let i=0;i<w;i+=65)tree(c,i,.115*h,.8+r()*.3,leaves[i%2?0:3],r,true);
    return;
  }
  c.save();c.beginPath();c.moveTo(0,0);
  for(let i=0;i<=w+6;i+=6)c.lineTo(i,coast(i,w,h,s));
  c.lineTo(w,0);c.closePath();
  c.fillStyle=fade(c,0,h*.18,sky.lake);c.fill();
  for(const [col,b] of [[sky.deep,17],[sky.beach,12],[paper,3]]){
    c.strokeStyle=col;c.lineWidth=b;c.stroke();
  }
  c.clip();
  for(let i=0;i<900;i++){
    const y=r()*h*.18,x=r()*w;
    oval(c,x,y,2+r()*24,.4+r()*2,i%2?'#ffffcb34':'#13578124',r()*.08-.04);
  }
  for(let i=0;i<w;i+=32){
    const x=i+10*r(),k=.34+r()*.5;
    if(i%7===0)gravel(c,x,coast(x,w,h,s)-7,r);
    if(r()<.53)continue;
    oval(c,x,coast(x,w,h,s)-13*k,12*k,6*k,'#355e49');
    oval(c,x,coast(x,w,h,s)-15*k,12*k,5*k,'#849b47');
  }
  c.restore();
}

function windows(c,x,y,w,h){
  box(c,x-2,y-2,w+4,h+4,umber);
  box(c,x,y,w,h,'#f3a438');
  box(c,x+1,y+1,w-2,h*.57,milk);
  box(c,x+w*.46,y,1.5,h,umber);
  box(c,x,y+h*.55,w,1.4,umber);
}
function dock(c,x,y,w){
  box(c,x,y,w,12,'#532d24');
  for(let i=0;i<w;i+=12){
    poly(c,cider,x+i,y,x+i-10,y-13,x+i+1,y-13,x+i+11,y);
    line(c,hay,1,x+i+2,y-1,x+i-7,y-12);
    box(c,x+i,y,11,7,umber);
  }
  for(let d=0;d<=w;d+=w/3)stump(c,x+d,y+10,.85);
}
function tiledRoof(c,x,y,w,h,color,light){
  poly(c,shade,x-9,y+5,x+7,y-h,x+w*.85,y-h,x+w+8,y+5);
  poly(c,color,x-8,y,x+7,y-h,x+w*.85,y-h,x+w+7,y);
  for(let j=0;j<4;j++){
    const yy=y-h*(.75-j*.25),a=x+3-j*3.6,b=x+w*.9+j*(w*.04+2);
    line(c,'#32263876',2,a,yy,b,yy);line(c,light,1.3,a+1,yy-2,b-1,yy-2);
    for(let k=a+5+j%2*5;k<b-2;k+=11)line(c,'#3226384a',1.7,k,yy,k+2,yy-h/4);
  }
  line(c,light,3,x+7,y-h,x+w*.85,y-h);
}
function house(c,x,y,k=1,night=false){
  begin(c,x,y,k);
  shadow(c,0,0,67,12);
  box(c,-46,-48,92,50,umber);
  box(c,-43,-47,86,45,paper);
  for(let i=-41;i<=42;i+=21)box(c,i-1,-47,3,47,cider);
  box(c,-44,-7,86,6,umber);
  box(c,-11,-28,22,28,umber);
  box(c,-8,-25,16,25,'#32634e');oval(c,4,-10,2,2,sunGold);
  for(const x of [-32,18])windows(c,x,-31,14,17);
  box(c,19,-81,10,28,umber);box(c,16,-85,16,6,cider);
  tiledRoof(c,-46,-43,92,29,night?'#3f3655':'#8c3426',night?'#bb7383':'#f48b3b');
  if(night)for(const x of [-26,24])glow(c,x,-20,24,'#ffd45d8f');
  c.restore();
}
const sunGold='#ffca47';
function wheel(c,t){
  c.save();c.rotate(t*.28);
  oval(c,0,0,25,25,umber);
  oval(c,0,0,20,20,'#283d3d');
  for(let i=0;i<10;i++){
    c.rotate(TAU/10);
    box(c,-2,0,4,24,cider);
    box(c,-7,22,14,5,umber);
    box(c,-7,21,14,3,hay);
  }
  oval(c,0,0,8,8,umber);oval(c,0,0,5,5,sunGold);
  c.restore();
}
function ferry(c,x,y,k,t){
  begin(c,x,y+sin(t*1.4)*2,k);
  oval(c,1,4,82,7,'#193e4457');
  poly(c,umber,-77,-19,78,-22,52,1,-51,1);
  poly(c,cider,-82,-21,82,-24,69,-14,-77,-12);
  poly(c,'#264d50',-77,-13,71,-15,56,-4,-57,-3);
  line(c,paper,3,-80,-20,80,-23);
  for(let i=-45;i<=45;i+=19)oval(c,i,-10,3,3,sunGold);
  box(c,-20,-80,4,53,umber);
  poly(c,'#cb3f2b',-15,-82,14,-79,6,-74,14,-69,-16,-70);
  box(c,-44,-55,92,33,creamGold);
  for(let i=-39;i<=33;i+=18)windows(c,i,-44,12,16);
  tiledRoof(c,-46,-51,94,12,'#116667','#87c6ac');
  for(const side of [-1,1]){
    box(c,side*54,-42,3,20,umber);
    glow(c,side*54,-39,14,'#ffea7bb5');
    oval(c,side*54,-39,5,6,milk);
  }
  c.restore();
}
const creamGold='#efc179';
function beeHouse(c,x,y,k){
  begin(c,x,y,k);shadow(c,0,0,48,10);
  box(c,-36,-19,8,21,umber);box(c,27,-19,8,21,umber);
  box(c,-44,-19,88,9,cider);
  for(let i=0;i<7;i++){
    const y=-22-i*8,w=Math.sqrt(1-i*i/49)*36;
    oval(c,0,y,w,14,'#9c5623');
    oval(c,0,y-4,w,13,'#dd7c1d');oval(c,-3,y-7,w*.9,12,'#ffbc40');
    oval(c,-w*.58,y-6,w*.22,4,'#ffdf75',.18);
  }
  oval(c,0,-30,10,11,shade);box(c,-10,-30,20,7,shade);
  box(c,-11,-23,22,4,hay);
  c.restore();
}
function landmark(c,s,i,k,x,y,r){
  begin(c,x,y,k);
  if(s===1){
    if(i===0){
      dock(c,-92,0,182);
      house(c,-5,-6,.97);
      fence(c,-84,3,.57,1);
    }
    if(i===1){
      oval(c,0,2,117,17,'#3f62524a');
      oval(c,0,-1,113,16,'#7d5c3a');oval(c,-2,-6,113,16,'#9dab45');
      tree(c,0,0,1,leaves[1],r);
      fence(c,38,0,.79,2);
      crown(c,-64,-19,.8,leaves[0],r);
      bouquet(c,46,-5,1,r);
    }
    if(i===2)dock(c,39,1,91);
  }else if(s===2){
    if(i===0){
      fence(c,-138,0,1.08,7);
      for(const a of [-48,48]){
        box(c,a-6,-72,12,72,umber);box(c,a-4,-71,6,69,hay);
        line(c,cider,7,a,-34,a*.47,-60);
        box(c,a-10,-8,20,10,'#83715a');
      }
      box(c,-64,-70,128,12,umber);
      tiledRoof(c,-65,-67,130,20,'#873327','#e35c27');
      c.beginPath();c.moveTo(-48,-61);c.quadraticCurveTo(0,-9,48,-61);
      c.strokeStyle=umber;c.lineWidth=2;c.stroke();
      for(let j=-3;j<=3;j++){
        const z=-35-j*j*1.6;
        poly(c,j%2?'#ce3930':milk,j*12-6,z,j*12+5,z,j*12,z+14);
      }
      for(const a of [-65,63])crown(c,a,-18,.65,leaves[0],r,true);
    }
    if(i===1){
      for(const dx of [-92,86])tree(c,dx,-12,.76,leaves[3],r,true);
      beeHouse(c,0,-4,1);
      for(const dx of [-58,-46,44,62])bouquet(c,dx,0,.9+r(),r);
    }
    if(i===2){
      shadow(c,0,2,53,12);
      for(let j=0;j<4;j++){
        oval(c,0,-j*6,38,12,'#57484a');
        oval(c,0,-j*6-4,38,12,'#af9982');
        oval(c,-7,-j*6-4,29,10,'#d9c2a0');
        for(let a=.3+j%2*.3;a<PI;a+=.7)line(c,'#695045',2,cos(a)*38,-j*6+sin(a)*12-3,cos(a)*38,-j*6+sin(a)*12);
      }
      oval(c,0,-22,29,9,'#235e68');
      for(const a of [-28,24])box(c,a,-65,5,48,umber);
      line(c,cider,7,-34,-48,37,-48);line(c,umber,2,-5,-49,-5,-23);
      box(c,-12,-32,13,12,hay);box(c,-12,-28,13,3,umber);
      tiledRoof(c,-34,-62,68,24,'#69402d','#de9555');
    }
  }else if(s===3){
    if(i===0){
      oval(c,0,-6,103,16,'#655054');
      for(let j=0;j<12;j++){
        const a=j/11*PI;
        oval(c,cos(a)*53,-sin(a)*39-10,30,35,'#67424a',a);
        oval(c,cos(a)*54-5,-sin(a)*44-16,29,29,'#926152',a);
        oval(c,cos(a)*54-10,-sin(a)*44-25,24,21,'#bc8360',a);
      }
      oval(c,0,-19,36,31,'#332337');
      oval(c,0,-2,54,9,'#d7a366');
      crown(c,-71,-17,.55,leaves[2],r);
      gravel(c,53,-6,r);
    }
    if(i===1){
      oval(c,0,-3,83,10,'#693d44');oval(c,-5,-7,84,13,'#c67938');
      house(c,35,-9,.61);
      poly(c,creamGold,-42,-4,-32,-83,0,-83,11,-4);
      poly(c,milk,-42,-4,-32,-83,-10,-83,-9,-4);
      for(const j of [-20,-57]){
        poly(c,'#b82e23',-41-j*.13,j,-40-j*.13,j-15,7+j*.13,j-15,9+j*.13,j);
      }
      box(c,-23,-22,13,18,umber);windows(c,-21,-68,8,11);
      box(c,-43,-82,54,7,shade);box(c,-34,-99,36,18,milk);
      for(const dx of [-35,-25,-5,1])box(c,dx,-99,3,18,shade);
      poly(c,'#a13322',-43,-98,-17,-112,10,-98);
      line(c,umber,3,-17,-112,-17,-123);
    }
    if(i===2){
      dock(c,-87,0,166);
      for(const dx of [-26,0,26])line(c,umber,5,0,-45,dx,-4);
      c.save();c.translate(-6,-49);c.rotate(-.4);
      box(c,-30,-6,64,12,umber);box(c,-17,-8,45,16,'#ef9b40');box(c,6,-12,35,24,'#29626c');
      for(const dx of [5,32])box(c,dx,-15,6,30,sunGold);
      c.restore();
      star(c,60,-86,14);
    }
  }else{
    for(let q=-1;q<=1;q+=2)tree(c,q*97,-10,.75,leaves[4],r);
    if(i!==1)house(c,0,-10,.9,true);
    else{
      shadow(c,2,1,111,15);
      for(const dx of [-85,76])box(c,dx,-24,7,27,umber);
      box(c,-110,-30,220,16,'#ae3944');
      for(let j=-5;j<=5;j++)box(c,j*20-10,-30,10,16,milk);
      oval(c,0,-30,115,13,paper);
      for(let j=-3;j<=3;j++){
        oval(c,j*29,-28,14,5,milk);
        oval(c,j*29,-34,9,7,j%2?cider:'#e05225');
        if(j%2===0)oval(c,j*29-3,-40,4,2,'#649344',.5);
      }
    }
    for(const dx of [-76,67]){line(c,umber,4,dx,-75,dx,-3);oval(c,dx,-77,8,12,sunGold);glow(c,dx,-77,28,'#ffbb43c2')}
  }
  c.restore();
}
function star(c,x,y,r){
  begin(c,x,y,r);
  poly(c,milk,0,-1,.2,-.18,1,0,.2,.18,0,1,-.2,.18,-1,0,-.2,-.18);
  c.restore();
}

function festival(c,w,h,t,s){
  const y=.099*h,k=min(w/1080,h/1080),len=w*.32;
  for(let j=0;j<2;j++){
    const x=w*(.18+j*.32);
    c.beginPath();c.moveTo(x,y);c.quadraticCurveTo(x+len*.5,y+h*.071,x+len,y);
    c.strokeStyle='#281722';c.lineWidth=3;c.stroke();
    for(let i=0;i<11;i++){
      const z=(i+.5)/11,xx=x+z*len,yy=y+2*h*.071*z*(1-z);
      begin(c,xx,yy,k);
      c.rotate(sin(i+t+j)*.18);
      glow(c,0,10,30,i%2?'#ff94327a':'#ffdc6792');
      oval(c,0,12,9,12,i%2?'#fc753d':'#ffb528');
      oval(c,0,12,5,11,i%2?'#ffbf59':milk);
      box(c,-4,0,8,3,shade);box(c,-4,22,8,3,shade);
      c.restore();
    }
  }
}

function lantern(c,x,y,s,k=1){
  begin(c,x,y,k);shadow(c,0,0,11,5);
  const night=s===4;
  box(c,-2,-31,5,32,shade);
  box(c,-7,-47,15,18,umber);
  if(night)glow(c,0,-41,50,'#ffad337e');
  box(c,-5,-45,11,14,night?'#fff9a1':sunGold);box(c,-1,-46,3,16,hay);
  poly(c,shade,-11,-46,0,-57,11,-46);
  oval(c,0,-55,2,2,paper);
  c.restore();
}

function verge(c,w,h,s,r){
  const grove=s===2,night=s===4;
  // Distant copses frame a long view over the ferry or headland.
  for(let i=-1;i<19;i++){
    const x=w*i/17;
    if([.18,.50,.82].some(p=>abs(p*w-x)<85))continue;
    const k=.32+r()*.58;
      if(grove||r()<.5)tree(c,x,Math.max(h*.153,coast(x,w,h,s)+9),k,leaves[night?4:(s+i+6)%3],r,grove);
    else crown(c,x,h*.145,k,leaves[night?4:s%3],r);
  }
  for(let i=0;i<3;i++)if(!night||i!==1)landmark(c,s,i,min(h/1080,w/1130),w*(.18+.32*i),h*.14,r);
  // Along the bank, exposed objects meet their own short contact shadow.
  for(let i=0;i<28;i++){
    const x=w*r(),y=coast(x,w,h,s)+22;
    if([.18,.5,.82].some(p=>abs(p*w-x)<68))continue;
    if(i%4===0)gravel(c,x,y,r);
    else bouquet(c,x,y,.8+r()*.75,r,night);
  }
}
function lane(c,w,h,r,points,thickness,s){
  const palette=skies[s],a=points[0],b=points[points.length-1];
  // Short, roughly brushed strokes along the edge keep lanes from reading
  // like a grid of menu rows. Centre remains plain for tools and shoes.
  for(const [expand,color] of [[16,'#48302b0e'],[7,'#47342716'],[0,palette.beach],[-5,palette.dirt]]){
    c.lineCap='round';c.lineJoin='round';c.beginPath();
    c.moveTo(a.x,a.y);
    for(let i=1;i<points.length-1;i++){
      const p=points[i],q=points[i+1];c.quadraticCurveTo(p.x,p.y,(p.x+q.x)*.5,(p.y+q.y)*.5);
    }
    c.lineTo(b.x,b.y);c.lineWidth=max(2,thickness+expand);c.strokeStyle=color;c.stroke();
  }
  const horizontal=abs(b.x-a.x)>abs(b.y-a.y);
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],length=Math.hypot(b.x-a.x,b.y-a.y);
    for(let j=0;j<length*.6;j++){
      const q=r(),x=a.x+q*(b.x-a.x),y=a.y+q*(b.y-a.y),offset=(r()-.5)*thickness;
      const k=.6+r()*(abs(offset)>.37*thickness?7.2:3);
      oval(c,x+(horizontal?0:offset),y+(horizontal?offset:0),k,k*.47,
        r()>.5?'#57271720':'#ffefae62',r()*.38-.2);
    }
  }
}

function patch(c,x,y,k,s,r){
  begin(c,x,y,k);
  oval(c,1,0,47,9,'#362e2a23');
  crown(c,-21,-10,.49,leaves[s===4?4:3],r,s===2);
  bouquet(c,2,3,1.36,r,s===4);
  if(s===1){
    // Tied luggage by the footpath.
    box(c,5,-15,27,17,umber);box(c,7,-14,23,14,cider);
    line(c,umber,3,14,-15,14,-20,22,-20,22,-15);
    for(const x of [11,24])box(c,x,-16,3,16,hay);
    box(c,5,-11,27,2,paper);
  }else if(s===2){
    poly(c,umber,5,-12,36,-12,32,1,9,1);
    for(let i=0;i<3;i++)box(c,6+i,-12+i*4,29-i*2,3,hay);
    for(let j=0;j<5;j++){
      const px=10+(j%3)*10+(j>2?5:0),py=-13-(j>2?7:0);
      oval(c,px,py,5,5,'#bc241c');oval(c,px-1,py-1,3,3,'#ee6222');
      oval(c,px+2,py-5,4,1.5,'#688934',-.7);
    }
  }else if(s===3){
    for(let i=0;i<3;i++){
      const x=10+i*9,y=-14-(i%2)*10;
      line(c,paper,6,x,1,x,y);
      oval(c,x,y,9,7,'#be3524');
      oval(c,x-2,y-3,2,2,milk);oval(c,x+4,y,2,2,milk);
    }
  }else lantern(c,18,-1,s,.8);
  c.restore();
}
function campground(c,w,h,s,plots,r){
  const crowded=plots.length>32,small=plots.length<=3,night=s===4;
  const roads=new Map();
  for(const p of plots){
    const id=p.lane??p.y;
    if(!roads.has(id))roads.set(id,[]);
    roads.get(id).push(p);
  }
  const lanes=[...roads.values()].map(row=>row.sort((a,b)=>a.x-b.x)).sort((a,b)=>a[0].y-b[0].y);
  const bars=lanes.map(row=>row.reduce((sum,p)=>sum+p.y,0)/row.length);
  const depth=plots[0]?.h||160;
  const width=min(112,max(22,depth*.29));
  const foot=depth*.14;
  const body=plots[0]?.body||150;
  // One winding road per visual lane, even when camps on a lane sit at
  // different elevations. Limit the junction to the area below the pier.
  lane(c,w,h,r,[{x:w*.5,y:h*.186},...bars.map((y,i)=>({x:w*(.51+.034*cos(i*3)),y:y+foot})),{x:w*.46,y:h*.95}],width*.76,s);
  for(const [i,y] of bars.entries()){
    const row=lanes[i],amp=width*.30;
    const pts=[];
    for(let j=0;j<=30;j++){
      const x=w*j/30;
      const py=row[0].street?roadY(row[0].street,x):y+foot;
      pts.push({x,y:py+amp*(sin(j*.43+i*5)+r()*.45-.25)});
    }
    lane(c,w,h,r,pts,width,s);
  }
  // Never spawn fences, houses, rocks or trees across a walking lane.
  const inland=(x,y,rx,ry)=>{
    if(s!==1&&s!==3)return true;
    const side=s===1&&x>waterEdge(w,y/h,1,plots.length,1)?1:-1;
    for(let dy=-ry;dy<=22;dy+=8){
      const edge=waterEdge(w,(y+dy+waterLift)/h,s,plots.length,side);
      if((x-edge)*side<rx+12)return false;
    }
    return true;
  };
  const free=(x,y,rx,ry)=>inland(x,y,rx,ry)&&
    !lanes.some(([p])=>p.street&&abs(y-roadY(p.street,x))<p.body*.055+min(ry,rx*.45)+9)&&
    !plots.some(p=>abs(p.x-x)<min(p.w*.5,p.body*.47)+rx&&
      y>p.y-p.body*.37-p.label*.52&&y-ry<p.y+p.body*.31+p.label);
  for(const [i,y] of bars.entries()){
    // Roads meet the stream. A few plots have their own rail, basket or lamp.
    const props=max(3,Math.ceil(w/(body+45)));
    for(let j=0;j<props;j++){
      const x=w*(j+.5)/props+(r()-.5)*26;
      const k=crowded?.43:min(1,depth/200),z=y+foot-width*.69;
      if(!free(x,z,20*k,31*k))continue;
      if((i+j)%5===0)fence(c,x-30*k,z,k,2);
      else if((i+j)%4===0)lantern(c,x,z,s,k*1.1);
      else if((i+j)%3===0)crown(c,x,z-7*k,k*.53,leaves[night?4:0],r);
      else bouquet(c,x,z,k*1.6,r,night);
    }
  }
  // Habitat vignettes interleaved between neighbours, with breathing space
  // for the bridge, growing beds, workers and action prompts.
  if(plots.length>=4&&plots.length<=40)for(const row of lanes){
    for(let j=1;j<row.length;j++){
      const a=row[j-1],b=row[j],space=b.x-a.x-(a.body+b.body)*.5;
      if(space<68||r()<.17)continue;
      const x=(b.x+a.x)*.5,y=(b.y+a.y)*.5-min(36,depth*.18);
      if(abs(x/w-.5)<.09)continue;
      const k=min(1.26,space/125,depth/140);
      if(!free(x,y,38*k,35*k))continue;
      if(space>130&&r()<.34)tree(c,x,y+13*k,.73*k,leaves[night?4:floor(r()*4)],r,s===2);
      else patch(c,x,y,k,s,r);
    }
  }
  // Let the surrounding settlement occupy the space opened by small crews.
  if(plots.length<17){
    const k=small?min(1.75,w/770):.96;
    for(const dir of [-1,1]){
      const xx=dir>0?w*.85:w*.15;
      for(let j=0;j<9;j++){
        const x=xx+(r()-.5)*.14*w,y=h*(.33+.069*j);
        if(!free(x,y,84*k,130*k))continue;
        if(small&&j%4===1)continue;
        if((j===2||j===6)&&small)house(c,x,y,k*1.15,night);
        else tree(c,x,y,k*(.7+r()*.48),leaves[night?4:floor(r()*4)],r,s===2);
        if(j%3===0)fence(c,x-44*k,y+16*k,.82*k,3);
        else lantern(c,x+46*k,y+26*k,s,k);
      }
    }
    for(let i=0;i<28;i++){
      const x=w*r(),y=h*(.23+.64*r()),sz=.4+r()*.6;
      if(!free(x,y,35,35)||abs(x-w*.5)<w*.13)continue;
      if(i%4===0)gravel(c,x,y,r);
      else crown(c,x,y,sz,leaves[night?4:floor(r()*4)],r,s===2);
    }
  }
  for(const dir of [-1,1]){
    const k=crowded?.45:small?1.36:.76;
    for(let j=0;j<18/k;j++){
      const x=dir>0?w+16*k:0-16*k,y=.22*h+42*k*j*(h/1080);
      if(j%3===1)tree(c,x,y,k,leaves[night?4:(dir+j+4)%4],r,s===2);
      else crown(c,x,y,k,leaves[night?4:(dir+j+4)%4],r);
    }
  }
  for(let i=0;i<w/47+1;i++)crown(c,i*47,h*.94+r()*24,.7+r()*.6,leaves[night?4:floor(r()*3)],r);
}
let paperPattern;
function tooth(c,w,h,r){
  if(!paperPattern){
    const ch=document.createElement('canvas');ch.width=ch.height=196;
    const pen=ch.getContext('2d'),f=pen.createImageData(196,196);
    for(let i=0;i<f.data.length;i+=4){
      const v=r()<.5?255:0;
      f.data[i]=v;f.data[i+1]=v;f.data[i+2]=v;f.data[i+3]=r()*12;
    }
    pen.putImageData(f,0,0);paperPattern=ch;
  }
  c.fillStyle=c.createPattern(paperPattern,'repeat');c.fillRect(0,0,w,h);
}

const worlds=new WeakMap();
function backdrop(c,w,h,s,plots){
  const key=w+','+h+','+s;
  let cache=worlds.get(c.canvas);
  if(cache?.key!==key){
    const base=document.createElement('canvas');
    base.width=w;base.height=h;
    const p=base.getContext('2d',{alpha:false}),r=random(401+12*s);
    sunset(p,w,h,s,r);verge(p,w,h,s,r);
    const stage=document.createElement('canvas');
    stage.width=w;stage.height=h;
    cache={key,base,stage};worlds.set(c.canvas,cache);
  }
  const layout=plots.length+':'+plots[0]?.w+':'+plots[0]?.h+':'+plots[0]?.x+':'+plots[0]?.y;
  if(cache.layout!==layout){
    const p=cache.stage.getContext('2d',{alpha:false}),r=random(3077+s*97);
    p.drawImage(cache.base,0,0);campground(p,w,h,s,plots,r);
    const v=p.createRadialGradient(w*.48,h*.5,min(h,w)*.19,w*.5,h*.5,Math.hypot(w,h)*.52);
    v.addColorStop(0,'#ffee940e');v.addColorStop(.7,'#56314b09');v.addColorStop(1,'#3121325e');
    box(p,0,0,w,h,v);tooth(p,w,h,r);
    cache.layout=layout;
  }
  c.drawImage(cache.stage,0,0);
}

function flocks(c,w,h,s,t,crew){
  if(s===1){
    const x=((t*.017+.24)%1)*(w+180)-64,y=h*.088+8*sin(2*t);
    for(let j=0;j<4;j++){
      const dx=x-j*31,dy=y+j*4+sin(t*2+j*2)*4,k=j?.38:.66;
      oval(c,dx,dy,29*k,6*k,'#ccfff078');oval(c,dx,dy-1,22*k,5*k,'#448f8c');
      sprite(c,'duck',dx,dy+3,k);
    }
  }
  // Small butterflies visit the outer verge in the gaps between activities.
  for(let i=0;i<(crew>32?4:10);i++){
    const x=w*(i%2?.84:.16)+(sin(t*.72+i*4)+cos(1.7*t+i)*.3)*w*.105;
    const y=h*(.25+.58*((i*.611)%1))+sin(t*1.7+i*3)*17;
    const k=(s===2?1.1:.78)*(crew>32?.74:1);
    begin(c,x,y,k);
    c.rotate(.37*sin(t*3.8+i));c.scale(.25+.8*abs(cos(t*7+i)),1);
    for(const side of [-1,1]){
      oval(c,side*5,-2,6,4,shade,-side*.6);
      oval(c,side*5,-2,5,3,i%2?milk:'#ffb331',-side*.6);
      oval(c,side*3,3,3,3,i%2?paper:hay);
    }
    line(c,shade,1.8,0,-3,0,4);c.restore();
  }
}
export function paintWorld(c,w,h,{stop=1,finale=false,time=0,plots=[],light=0,won=false}={}){
  const s=finale?4:stop,t=time*.001,k=min(h/1080,w/1130);
  backdrop(c,w,h,s,plots);
  if(s===1||s===3){
    for(let i=0;i<46;i++){
      const x=w*(i*.3701%1)+sin(2*t+i)*6,y=h*(.062+.083*(i*.561%1));
      oval(c,x,y,abs(sin(t+2.7*i))*13+.4,.9,'#fff8b478');
    }
  }
  if(!finale)flocks(c,w,h,s,t,plots.length);
  if(s===1){
    begin(c,w*.18-44*k,h*.14-21*k,k);wheel(c,t);c.restore();
    ferry(c,w*.82+sin(t*.5)*7,h*.14-7*k,k,t);
  }
  if(s===2){
    for(let j=0;j<7;j++){
      const x=w*.5+cos(t*1.15+j*2.3)*k*(64+j*3),y=h*.14-52*k+sin(2*t+j)*k*16;
      oval(c,x,y,5,3,shade);oval(c,x+1,y,2,3,sunGold);
      oval(c,x,y-4,3,3,'#fbf5b9ce',t*10);
    }
  }
  if(s===3){
    const x=w*.5-k*16,y=h*.14-91*k;
    c.save();c.translate(x,y);c.scale(sin(t*.74),1);
    poly(c,'#ffffc861',0,-5,w*.31,-57,w*.31,51,0,6);c.restore();
    glow(c,x,y,45,'#ffdb57e6');
    for(let j=0;j<4;j++)star(c,w*.82+sin(2+j)*79,h*.14-j*19-18,3+sin(t+j));
  }
  if(s===4){
    festival(c,w,h,t,s);
    if(won)parade(c,w,h,t);
    host(c,w,h,min(1.43,h/1080),t,light===3);
  }
  // Wisps of pollen in daylight, ribboned leaves on the headland, a low
  // procession of paper lights at night. A flat clock keeps paused shots still.
  for(let i=0;i<(finale?52+light*6:38);i++){
    const q=(i*.619+t*(.029+i%3*.009))%1;
    const x=(i*.4117%1)*w+47*sin(q*TAU+i);
    const y=finale?h*(.96-q*.92):h*(.15+.78*q);
    const strength=sin(q*PI);
    if(finale){
      glow(c,x,y,18,'#ffbf4353');
      oval(c,x,y,(won?3:1.5)*strength,(won?5:3)*strength,milk);
    }else if(i%3===0){
      oval(c,x,y,(4.8+1.6*sin(i))*strength,1.9,i%2?'#c26131ab':'#ffdd66c9',sin(q*13+i));
    }else oval(c,x,y,1.9*strength,1.9*strength,'#fffdcfa1');
  }
}
