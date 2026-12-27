import {courts,orders,fronts} from './seal-layout.js';
import {crest} from './seal-actors.js';

const vellum='#fff5d9',gilt='#f1ce87',brass='#b08b50',black='#171318',warning='#ffb895';
const face='Georgia, "Times New Roman", serif',sans='"Segoe UI", Arial, sans-serif';
export function words(c,str,x,y,size,color=vellum,max=640,font=sans,align='center'){
  c.font='bold '+size+'px '+font;c.textAlign=align;c.textBaseline='middle';c.lineJoin='round';
  c.lineWidth=Math.max(2,size*.14);c.strokeStyle='#110e14cf';
  c.strokeText(str,x,y,max);c.fillStyle=color;c.fillText(str,x,y,max);
}
export function plaque(c,x,y,w,h,fill,line=brass,notch=9){
  const l=x-w/2,t=y-h/2,r=x+w/2,b=y+h/2;
  c.beginPath();c.moveTo(l+notch,t);c.lineTo(r-notch,t);c.lineTo(r,y);c.lineTo(r-notch,b);
  c.lineTo(l+notch,b);c.lineTo(l,y);c.closePath();c.fillStyle=fill;c.fill();
  c.lineWidth=h<28?1.2:1.8;c.strokeStyle=line;c.stroke();
}
function ring(c,x,y,r,fill,line,w=2){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=fill;c.fill();c.lineWidth=w;c.strokeStyle=line;c.stroke();
}
// Irregular wax outside a sharply cut brass die.
function wax(c,x,y,r,team,won){
  const d=courts[team];
  if(!won){ring(c,x,y,r*.88,'#0c0e157f','#d7c29596');ring(c,x,y,r*.22,d.light,black,1);return}
  c.save();c.translate(x,y);
  c.fillStyle=d.shade;c.strokeStyle=brass;c.lineWidth=1.4;
  c.beginPath();
  for(let i=0;i<40;i++){
    const a=i*Math.PI/20,l=r*(1.07+.055*Math.sin(11*a));c.lineTo(l*Math.cos(a),l*Math.sin(a));
  }
  c.closePath();c.fill();c.stroke();
  ring(c,0,0,r*.88,d.cloth,d.bright);
  crest(c,team,0,0,r*1.53,vellum);c.restore();
}
function court(c,s,tall,team){
  const {width:w}=c.canvas,d=courts[team],left=team===0;
  const side=left?1:-1,x=left?0:w;
  const far=tall?365:554,h=tall?135:108;
  const g=c.createLinearGradient(x,0,x+side*far,0);
  g.addColorStop(0,d.shade);g.addColorStop(.4,d.plate+'fb');g.addColorStop(1,black+'db');
  plaque(c,x+side*(far/2-14),h/2-3,far+28,h+6,g,brass,30);
  const cx=x+side*(tall?54:78),cy=tall?54:52;
  ring(c,cx,cy,tall?39:42,d.cloth,'#5e4428',4);
  ring(c,cx,cy,tall?36:39,d.plate,d.light,2);
  crest(c,team,cx,cy,tall?65:71,d.light);
  const tx=x+side*(tall?113:148);
  words(c,d.name.toUpperCase(),tx,tall?42:34,tall?35:36,d.light,tall?151:183,face,left?'left':'right');
  const px=x+side*(tall?300:448);
  words(c,s.points[team],px,tall?48:44,tall?51:50,vellum,tall?74:94,face);
  words(c,'PTS',px,tall?92:83,17,gilt);
  for(let j=0;j<4;j++)wax(c,x+side*((tall?114:166)+j*(tall?42:49)),tall?94:79,tall?16.5:17,team,j<s.seals[team]);
}
function header(c,s,tall){
  const {width:w}=c.canvas,x=w/2;
  court(c,s,tall,0);court(c,s,tall,1);
  const left=s.impactIn??(s.seconds>25?s.seconds-25:s.seconds);
  const phase=s.phase==='convoy'?'Convoy':'Assault';
  const width=tall?344:632;
  plaque(c,x,51,width,145,black+'e3',brass,30);
  words(c,s.city||'Frankfurt',x,36,tall?39:42,vellum,width-80,face);
  words(c,'Seal '+s.battle+' / 7',x,91,tall?24:26,gilt,width*.5);
  const y=tall?156:143;
  const tie=s.tieWinner??s.favor,favored=courts[tie];
  if(favored&&s.winner==null)words(c,favored.name+' wins ties',x*(tie?1.71:.29),tall?161:136,tall?23:21,favored.light,240);
  if(s.winner==null){
    plaque(c,x,y,tall?302:324,48,'#140f12ed',left<=6?'#fa8555':gilt,21);
    words(c,phase+'  ·  '+Math.ceil(left)+'s',x,y-2,tall?26:25,left<=6?warning:vellum,236);
    c.fillStyle=left<=6?'#ff8253':gilt;c.fillRect(x-105,y+17,210*Math.min(1,Math.max(0,left/25)),3);
  }
}
function objective(c,s,tall,index){
  const job=orders[index],demand=s.need[job]??0,active=s.priority===job;
  const busy=(s.count?.[job]??s.units.filter(m=>m.job===job&&m.status!=='out'&&m.status!=='captive').length);
  const x=c.canvas.width*.5,y=c.canvas.height*(fronts[index]-(tall?.047:.008));
  const width=tall?195:262,height=tall?69:48;
  const color=active?gilt:!demand?(busy?warning:'#b9ac9a'):busy>=demand?'#a2e9ca':vellum;
  const label=['Gate','Bridge','Camp'][index];
  plaque(c,x,y,width,height,active?'#533219f7':'#13141ae8',active?'#ffdf92':brass,16);
  words(c,label,tall?x:x-48,tall?y-14:y,tall?26:24,active?gilt:vellum,116,face);
  words(c,demand?busy+' / '+demand:busy?busy+' at risk':'Idle',tall?x:x+58,tall?y+15:y,tall?24:23,color,tall?141:91);
  if(active){
    for(const dir of [-1,1]){
      c.beginPath();c.moveTo(x+dir*(width/2+4),y);c.lineTo(x+dir*(width/2-10),y-12);
      c.lineTo(x+dir*(width/2-10),y+12);c.closePath();c.fillStyle=gilt;c.fill();
    }
  }
}
function footer(c,s,v,tall){
  const {width:w,height:h}=c.canvas;
  const band=tall?78:48;
  const captive=s.units.find(m=>m.status==='captive'&&m.captiveIn>5);
  const blocked=v.phase==='ended'||s.winner!=null;
  const y=h-band;
  const event=v.phase==='paused'?'Campaign paused':s.event;
  if(event&&!blocked&&s.units.length){
    const width=Math.min(w-42,Math.max(460,event.length*(tall?15:13)+98));
    plaque(c,w/2,y-(tall?74:55),width,tall?44:36,'#181013d9','#a78657',18);
    words(c,event,w/2,y-(tall?74:55),tall?27:22,vellum,width-48);
  }
  if(!blocked){
    const idle=!s.units.length||v.phase==='preview';
    const tip=idle?'Win four seals to take the crown.':s.tip;
    if(tip)words(c,tip,w/2,y-(tall?26:18),tall?28:23,gilt,w-85);
  }
  c.fillStyle='#0e0d11ef';c.fillRect(0,y,w,band);
  c.fillStyle=brass;c.fillRect(0,y,w,2);
  if(blocked){
    words(c,'THE FOURTH SEAL',w/2,y+band/2,tall?28:23,gilt,w-110,face);
    return;
  }
  const moves=[
    s.closed||s.units.length===99?['!court','Report']:['!join','Enlist'],
    ['!guard','Gate'],['!escort','Bridge'],['!flank','Camp'],
    ['!ransom '+(captive?.n??'#'),'Rescue'],
    s.campaign==='ironforge'&&s.phase==='convoy'&&s.units.some(m=>m.pardon)?['!lift','Wagon']:
      s.campaign==='demacia'&&s.units.some(m=>m.status==='wounded')?['!magic','Heal']:['!me','Find me']
  ];
  const columns=tall?3:moves.length,dx=w/columns;
  moves.forEach(([cmd,label],i)=>{
    const active=cmd==='!'+s.priority||i===4&&captive;
    const x=dx*(.5+i%columns),cy=y+(tall?(i<columns?.27:.74):.51)*band;
    c.font='bold '+(tall?'27':'24')+'px '+sans;
    const cw=c.measureText(cmd).width;c.font='bold '+(tall?'22':'20')+'px '+sans;
    const lw=c.measureText(label).width;
    words(c,cmd,x-lw/2-6,cy,tall?27:24,active?'#ffdf84':vellum,dx-lw-35);
    words(c,label,x+cw/2+6,cy,tall?22:20,active?gilt:'#bdb3a5',lw+2);
  });
}
function victory(c,s,names,tall){
  const x=c.canvas.width/2,y=c.canvas.height*.49;
  const d=courts[s.winner],width=tall?920:1030;
  c.fillStyle='#120d163f';c.fillRect(0,0,x*2,c.canvas.height);
  plaque(c,x,y,width,281,'#101017f0',gilt,79);
  plaque(c,x,y,width-22,264,d?d.plate+'b8':'#221923',brass,75);
  if(d)wax(c,x,y-131,54,s.winner,true);
  const king=names.get(s.champion);
  words(c,d?'House '+d.name+' wins':'The throne stands empty',x,y-44,tall?60:64,d?.light||gilt,width-185,face);
  words(c,king?'Crowned  ·  '+king:s.event||'The campaign is over',x,y+25,35,vellum,width-178);
  const score='Stag  '+s.seals[0]+'    —    '+s.seals[1]+'  Raven';
  const cause=d&&s.seals[s.winner]<4?'Rival court eliminated   ·   ':'';
  words(c,cause+score,x,y+87,29,gilt,width-210,face);
}
export function paintHud(c,s,v,names){
  const {width:w,height:h}=c.canvas,tall=h>w;
  c.clearRect(0,0,w,h);
  header(c,s,tall);
  if(s.winner==null&&v.phase!=='ended')for(let i=0;i<3;i++)objective(c,s,tall,i);
  footer(c,s,v,tall);
  if(s.winner!=null||v.phase==='ended')victory(c,s,names,tall);
}
