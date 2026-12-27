import {metal,roles} from './last-shop-layout.js';
const gold='#efcb88', ivory='#fff4d6', ink='#110e17';
const serif='Georgia, "Times New Roman", serif', sans='"Segoe UI", Arial, sans-serif';

export function text(c,x,y,str,size,color=ivory,maxWidth=700,align='center',face=sans,weight=700){
  c.font=weight+' '+size+'px '+face;
  c.textAlign=align;c.textBaseline='middle';
  c.lineJoin='round';c.strokeStyle='#0b070eca';c.lineWidth=Math.max(2,size*.14);
  c.strokeText(str,x,y,maxWidth);
  c.fillStyle=color;c.fillText(str,x,y,maxWidth);
}
function fade(c,x,y,w,h,stops,vertical=true){
  const g=c.createLinearGradient(x,y,vertical?x:x+w,vertical?y+h:y);
  for(const [at,color] of stops)g.addColorStop(at,color);
  c.fillStyle=g;c.fillRect(x,y,w,h);
}
export function path(c,p,fill,stroke,weight=1){
  c.beginPath();c.moveTo(p[0],p[1]);
  for(let i=2;i<p.length;i+=2)c.lineTo(p[i],p[i+1]);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=weight;c.strokeStyle=stroke;c.stroke()}
}
function diamond(c,x,y,r,col){
  path(c,[x-r,y,x,y-r,x+r,y,x,y+r],col,'#56351e',1.6);
}
function rule(c,x,y,w,col=gold){
  fade(c,x-w/2,y,w,1.5,[[0,col+'00'],[.4,col],[.6,col],[1,col+'00']],false);
  diamond(c,x,y,5,col);
}
function bar(c,x,y,w,h,v,color){
  c.fillStyle='#100e15';c.fillRect(x-1,y-1,w+2,h+2);
  c.strokeStyle='#b99564';c.lineWidth=1.3;c.strokeRect(x-1,y-1,w+2,h+2);
  const width=Math.min(1,Math.max(0,v))*w;
  fade(c,x,y,width,h,[[0,ivory],[.18,color],[.62,color+'c0'],[1,color+'60']]);
  c.fillStyle='#140e1c99';
  for(let i=1;i<10;i++)c.fillRect(x+w*i/10,y,1.5,h);
}

function crest(c,x,y,job,size){
  const col=metal[job]||'#ff955e';
  c.save();c.translate(x,y);c.scale(size/24,size/24);
  const draw=pts=>path(c,pts,col,ink,1.7);
  if(job==='ward'){
    draw([-10,-7,0,-11,10,-7,8,3,0,12,-8,3]);
    path(c,[0,-8,7,-5,6,2,0,8],'#203462');
    path(c,[0,-6,3,-1,0,5,-3,-1],ivory);
  }else if(job==='brew'){
    draw([-5,-10,5,-10,4,-5,10,2,9,7,5,11,-5,11,-9,7,-10,2,-4,-5]);
    path(c,[-6,1,6,1,2,-5,-2,-5],'#132e34');
    c.fillStyle=ivory;c.fillRect(-5,3,3,4);
  }else if(job==='rune'){
    draw([0,-12,10,0,0,12,-10,0]);
    path(c,[0,-7,6,0,0,7,-6,0],'#39235b');
    path(c,[0,-5,3,0,0,5,-3,0],ivory);
  }else if(job==='forge'){
    c.rotate(.72);
    draw([0,-14,4,-9,3,3,7,3,7,6,2,6,2,12,-2,12,-2,6,-7,6,-7,3,-3,3,-4,-9]);
    path(c,[0,-11,0,3,-2,3,-2,-8],ivory);
  }else{
    draw([-12,-7,-4,-2,0,-11,4,-2,12,-7,8,7,-8,7]);
    diamond(c,0,2,3,ink);
  }
  c.restore();
}

function health(c,w,tall,s,boss){
  const length=tall?272:406, side=boss?-1:1;
  const col=boss?'#ff684b':'#75e7bd',val=boss?s.boss:s.party;
  const x=boss?w-30:30;
  const start=x+side*60;
  c.save();c.translate(x+side*23,52);
  diamond(c,0,0,31,'#a06c35');diamond(c,0,0,28,gold);diamond(c,0,0,25,'#1c1721');
  crest(c,0,0,boss?'king':'ward',33);c.restore();
  const align=side===1?'left':'right';
  text(c,start,32,boss?'Cinder King':'Raid party',tall?25:28,ivory,length-84,align,serif);
  text(c,start+side*length,32,val+'%',23,col,86,side===1?'right':'left');
  c.save();c.translate(start,55);c.scale(side,1);
  bar(c,0,0,length,13,val/100,col);c.restore();
}

function counter(c,s,index,w,h,tall,battle){
  const job=s.job,col=metal[job],right=index%2,top=index<2;
  const x=right?w-(tall?113:212):(tall?113:212);
  const y=h*(tall?(top?.415:.821):(top?.506:.84));
  const pw=tall?194:250;
  c.save();c.translate(x,y);
  const a=pw/2;
  path(c,[-a-6,-35,-a+6,-45,a-6,-45,a+6,-35,a+6,33,a-6,43,-a+6,43,-a-6,33],
    '#110e18ee',s.priority?gold:'#a58b6d',s.priority?2.6:1.4);
  if(s.priority){
    for(const sign of [-1,1])diamond(c,sign*(a+5),0,6,gold);
  }
  const length=pw-22;
  crest(c,-a+(tall?13:24),-19,job,tall?22:29);
  text(c,-a+(tall?29:43),-19,battle?['Strike','Block','Heal','Pierce'][index]:s.label,tall?21:24,col,tall?72:100,'left',serif);
  text(c,a-10,-18,s.stock+'/'+s.goal,tall?18:21,ivory,tall?75:93,'right');
  bar(c,-length/2,1,length,8,s.stock/s.goal,col);
  const status=battle?(s.priority?'Priority':'In battle'):s.stock>=s.goal*1.2?'Full':s.stock>=s.goal?'Ready':s.priority?'Priority':'';
  text(c,-a+12,25,s.count+(s.count===1?' worker':' workers'),tall?16:17,'#e9dece',pw*.48,'left',sans,600);
  if(status)text(c,a-12,25,status,tall?16:17,s.priority?gold:col,pw*.43,'right');
  c.restore();
}
function commands(c,s,w,h,tall,battle){
  const jobs=['join',...roles,'rush','me','shop'];
  const hints={join:'Play',me:'Find me',shop:'Report',rush:'3 sparks'};
  const gear=battle?['Strike','Block','Heal','Pierce']:['Blades','Shields','Potions','Runes'];
  const y=h-(tall?44:27),height=tall?106:72;
  fade(c,0,h-height,w,height,[[0,'#0a071000'],[.3,'#100e17eb'],[1,'#090811']]);
  const width=(w-(tall?26:80))/jobs.length;
  const left=(w-width*jobs.length)/2;
  for(const [i,job] of jobs.entries()){
    const x=left+width*(i+.5),col=metal[job]||gold;
    const hint=hints[job]??gear[roles.indexOf(job)];
    if(tall){
      text(c,x,y-15,'!'+job,29,col,width-6);
      text(c,x,y+16,hint,22,ivory,width-6,'center',sans,500);
    }else{
      text(c,x-4,y,'!'+job,27,col,106,'right');
      text(c,x+7,y+1,hint,21,ivory,97,'left',sans,500);
    }
  }
}
const pad=t=>String(t).padStart(2,'0');

export function shopHud(c,v){
  const {width:w,height:h}=c.canvas,tall=h>w;
  const {shop:s,started}=v.scene,battle=s.phase==='clash';
  const middle=w/2;
  c.clearRect(0,0,w,h);
  if(!started||!s.crew.length||v.phase==='ended'||v.phase==='paused'){
    const intro=v.phase==='preview'||v.phase==='open',pause=v.phase==='paused';
    const title=intro?'Last Shop Before the Boss':pause?'Workshop paused':
      ({victory:'The king has fallen',fallen:'The party fell',escaped:'The king escaped'}[s.outcome]||'Shop closed');
    const detail=intro?'Equip the raid party. Defeat the Cinder King.':pause?'Orders resume with the clock.':
      s.outcome==='victory'?'Party health '+s.party+'%   /   '+s.crew.length+' guild member'+(s.crew.length===1?'':'s'):
      s.outcome==='fallen'?'Bring more shields and potions.':s.outcome==='escaped'?'Combine blades and runes to pierce his armour.':'The host ended this round.';
    const y=h*(tall?.399:.438),wide=tall?920:1180;
    fade(c,0,y-167,w,334,[[0,'#100a1300'],[.22,'#100a13bc'],[.55,'#0b0812ee'],[.81,'#120a16b5'],[1,'#120a1600']]);
    rule(c,middle,y-95,wide*.7);
    text(c,middle,y-37,title,tall?74:80,ivory,wide,'center',serif);
    text(c,middle,y+28,detail,tall?31:29,'#ffdda3',wide);
    if(intro)text(c,middle,y+87,v.phase==='preview'?'1–99 players   /   3 rounds':
      started?'Type !join to resume the raid':'Type !join in chat to start',tall?38:33,'#acffdf',wide);
    else if(s.mvp)text(c,middle,y+84,'MVP   '+s.mvp.name+'   /   '+s.mvp.score+' pts',32,'#afffdc',wide);
    rule(c,middle,y+123,wide*.55);
    if(intro)commands(c,s,w,h,tall,false);
    return;
  }
  fade(c,0,0,w,tall?159:128,[[0,'#0a080dfe'],[.45,'#100b18c2'],[1,'#110d1000']]);
  health(c,w,tall,s,false);health(c,w,tall,s,true);
  text(c,middle,28,'Round '+s.round+' / 3',26,gold,248,'center',serif);
  text(c,middle,63,(battle?'Clash':'Craft')+'    '+pad(Math.floor(s.phaseIn/60))+':'+pad(s.phaseIn%60),
    30,battle?'#ffc5a0':ivory,262);
  for(const [i,station] of s.stations.entries())counter(c,station,i,w,h,tall,battle);
  const line=tall?h-148:h-107;
  const report=battle&&s.lastHit;
  const ready=s.crew.some(m=>m.sparks===3);
  const spare=s.stations.filter(st=>st.stock<st.goal).sort((a,b)=>b.goal-b.stock-(a.goal-a.stock));
  const next=s.stations.find(st=>st.priority&&st.stock<st.goal)??spare[0];
  const desc=report?'Dealt '+report.damage+'    Blocked '+report.blocked+'    Healed '+report.healed+
      (s.solo?'    Try '+s.solo.cmd:''):
    s.solo?s.solo.cmd+'    '+s.solo.label:
    ready&&s.phaseIn<=24&&s.phaseIn>18?'Use !rush for two double deliveries.':
    !next?'Orders filled. Stock up to 20% extra before the clash.':
    next.priority?s.tip:next.label+' needed   ·   !'+next.job;
  const action=battle?'Next hit':'Delivery';
  const info=s.threat+'    /    '+action+' in '+s.pulseIn+'s';
  fade(c,middle-558,line-51,1116,105,[[0,'#0c081000'],[.18,'#100c18e1'],[.5,'#100c18ec'],[.82,'#100c18e1'],[1,'#0c081000']],false);
  text(c,middle,line-18,info,tall?31:28,ivory,795,'center',serif);
  if(v.help){
    // !shop includes the four stock counts. Surface that portion at a
    // readable size rather than squeezing the entire Twitch reply into one line.
    const detail=v.help.includes(' · Blades ')?v.help.split(' · ').slice(2,6).join('    '):v.help;
    text(c,middle,line+19,detail,tall?25:23,'#ffdb91',860);
  }else{
    text(c,middle,line+19,desc,tall?25:23,battle?'#ffd895':metal[s.solo?.cmd.slice(1)??next?.job]||ivory,800);
  }
  commands(c,s,w,h,tall,battle);
}
