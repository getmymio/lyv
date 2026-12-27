// Painted waymarkers stay legible when the channel mutes the audio.
const pine='#173732',cream='#fff3ce',brass='#ffd478',wine='#873d38',sea='#0b5f54';
const fmt=n=>String(n).padStart(2,'0');
const title=s=>s[0].toUpperCase()+s.slice(1);
function plaque(c,x,y,w,h,bg=pine,border=null,r=h*.37){
  c.beginPath();c.roundRect(x-w/2,y-h/2,w,h,r);
  c.fillStyle=bg;c.fill();
  if(border){c.lineWidth=2;c.strokeStyle=border;c.stroke()}
}
function text(c,s,x,y,size,max,color=cream,style='700',face='Segoe UI, sans-serif'){
  c.font=style+' '+size+'px '+face;c.textAlign='center';c.textBaseline='middle';c.fillStyle=color;
  c.fillText(s,x,y,max);
}
const tools={
  lamp:'M-3 -7 Q0 -13 3 -7 M-6 -4 L-4 -7 H4 L6 -4 Z M-5 -2 H5 L4 5 H-4 Z M-6 7 H6',
  bell:'M-7 4 Q-4 1 -5 -2 A5 5 0 0 1 5 -2 Q4 1 7 4 Z M-2 7 H2 M0 -8 V-9',
  kite:'M0 -9 L7 -3 L0 5 L-7 -3 Z M0 4 Q-6 9 2 9',
  scope:'M-8 2 L3 -7 L8 0 L-5 6 Z M-8 6 L-7 8'
};
const icons=new Map();
function tool(c,name,x,y,r,accent=brass){
  if(!tools[name])return;
  if(!icons.has(name))icons.set(name,new Path2D(tools[name]));
  c.save();c.translate(x,y);c.scale(r/12,r/12);
  c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.fillStyle=pine;c.fill();
  c.strokeStyle=accent;c.lineWidth=1.3;c.stroke();
  c.fillStyle=accent;c.fill(icons.get(name));c.stroke(icons.get(name));
  c.restore();
}
export function drawLink(c,p,q,time){
  const m=(p.x+q.x)/2,h=(p.y+q.y)/2-70;
  c.save();c.lineWidth=3;c.setLineDash([6,10]);c.lineDashOffset=-time/65;c.strokeStyle='#fff0a4';
  c.beginPath();c.moveTo(p.x,p.y);c.quadraticCurveTo(m,h,q.x,q.y);c.stroke();
  c.restore();
}
function stars(c,x,y,r,t){
  c.save();c.globalAlpha*=1-t;
  for(let j=0;j<8;j++){
    const angle=j*Math.PI/4,a=x+r*Math.cos(angle)*(t+.3),b=y+r*Math.sin(angle)*(t+.3);
    c.beginPath();c.moveTo(a,b-10);c.lineTo(a+3,b-2);c.lineTo(a+8,b);c.lineTo(a+2,b+3);
    c.lineTo(a,b+10);c.lineTo(a-2,b+3);c.lineTo(a-8,b);c.lineTo(a-2,b-2);c.closePath();
    c.fillStyle=j%2?cream:brass;c.fill();
  }
  c.restore();
}
export function badge(c,p,a,{focused,name,time,actual,delta,dt,finale,rate,hunt}){
  const {x,y,body,label,w,dense}=p;
  const id=fmt(a.n),by=y+body*.39-1,size=dense?18:Math.min(23,label*.63);
  const retry=Math.ceil(Math.max(0,(a.retryMs-dt)/1000/rate));
  const task=a.parked?'Away':finale?(hunt?'★ Winner':a.stamps.length+' saved'):
    a.nature?.action?a.nature.action+' '+Math.ceil(Math.max(0,a.nature.due-actual)/1000/rate)+'s':
    a.task==='growing'||a.task==='ripe'?'!pick':a.task?a.task:
    a.found?'✓ '+a.found:a.rescued?(retry?retry+'s':a.missed?'Miss':a.clue):
    a.echoMs!=null?'↻ '+Math.max(0,Math.ceil((a.echoMs-dt)/1000/rate))+'s':a.signal?a.signal:a.gift?(a.side==='new'?'Needs pack':'Needs new'):'';
  const goal=dense?(task==='Needs pack'?'PACK':task==='Needs new'?'NEW':task):task;
  const nick=(!dense||focused)&&name&&!/^Player \d+$/i.test(name)?name:'';
  const showTask=goal&&!(dense&&focused&&nick);
  const max=dense?w-4:Math.min(w-6,Math.max(168,body*1.28));
  const bits=[id,nick,showTask&&goal].filter(Boolean);
  let msg=bits.join('  ');
  c.font='700 '+size+'px Segoe UI, sans-serif';
  if(c.measureText(msg).width>max*1.25&&nick){
    const budget=max-(showTask?c.measureText(goal).width:0)-44;
    const part=Array.from(nick).slice(0,Math.max(0,Math.floor(budget/(size*.61))-1)).join('');
    msg=[id,part?part+'…':'',showTask&&goal].filter(Boolean).join('  ');
  }
  const len=Math.min(max,Math.max(45,c.measureText(msg).width+22));
  const bg=a.parked?'#4a4c48':focused?brass:a.found?sea:a.rescued?'#1c5249':a.gift?wine:pine;
  plaque(c,x,by,len,label,bg,focused?pine:null,Math.min(11,label/2));
  text(c,msg,x,by,size,len-11,focused?pine:cream);
  const r=Math.max(13,Math.min(32,body*.111));
  const tx=x+Math.min(body*.36,w/2-r-1),ty=y-label*.45-body*.33+r*.55;
  tool(c,a.pack,tx,ty,r);
  if(!dense&&!a.gift&&!finale&&!a.parked&&body>160)textOnTag(c,title(a.pack),tx,ty+r+12,16,98);
  if(a.partner&&(!dense||focused)){
    const px=x-body*.32;
    plaque(c,px,ty,49,23,cream,pine);
    text(c,'+'+fmt(a.partner),px,ty,16,41,pine);
  }
  if(delta>=0&&delta<1150&&time)stars(c,x,y-label*.5,body*.44,delta/1150);
}
function textOnTag(c,s,x,y,sz,max){
  const ww=Math.min(max,sz*s.length*.6+20);
  plaque(c,x,y,ww,sz+8,pine);
  text(c,s,x,y,sz,ww-10);
}
const choiceNames=['bell','kite','scope'];
function footer(c,w,h,tall,b,finale){
  const t=b.ticket,giving=b.phase==='gift'||b.phase==='waiting';
  const action=['!row '+t,'!water '+t+'   !pick '+t,'!beam '+t+' <sign>'][b.stop-1];
  const one=[...(!b.closed?['!join']:[]),...(giving?['!gift '+t+' '+b.craft,'!gift '+t+(b.stop===1?' lamp':' pack')]:[]),action,'!lend '+t,'!echo '+t].join('   ');
  const nature=['!fish '+t,'!plant '+t,'!forage '+t,'!build '+t+' <home>'];
  const two=[...(b.chairs?['!trail '+t+' <place>']:[]),...(giving?nature:[]),'!me','!help'].join('   ');
  const size=tall?30:26,H=finale?58:tall?106:81;
  const rows=finale?[[b.dishes+' / 3 dishes',b.habitats+' habitats',b.wins+' / 3 stops'].join('     ·     ')]:[one,two];
  const span=Math.min(w-32,finale?900:1500);
  plaque(c,w/2,h-H/2-12,span,H,'#132f2df5','#dfb876',20);
  rows.forEach((s,i)=>{
    const y=h-H-12+H/rows.length*(i+.5)+(tall?3:2)*(i?-1:1);
    text(c,s,w/2,y,finale?size+3:size,span-47,i===0?cream:brass);
  });
}
function message(b,a,name,finale){
  if(finale&&b.huntWinners.length)return 'Lantern Hunt   ·   '+b.huntWinners.slice(0,6).map(n=>'#'+fmt(n)).join('  ')+(b.huntWinners.length>6?'  +'+(b.huntWinners.length-6):'');
  if(finale)return b.dishes===3?'Three dishes • The missing cook is home':b.stops.map(s=>s.chairs+'/'+s.target+' chairs').join('     ·     ');
  const t=b.ticket;
  if(b.showHelp)return 'Give one tool  ·  Match NEW with PACK or use !echo '+t+'  ·  Follow your clue';
  if(b.phase==='travel')return 'On the road  ·  Finish your favours before the next stop';
  if(b.lastEvent&&['gather','build','miss','signal'].includes(b.lastEvent.kind)&&b.elapsedMs-b.lastEvent.at<4800)return b.lastEvent.text;
  if(a&&!a.parked){
    const who='#'+fmt(a.n)+(name?'  '+name:'');
    if(a.nature?.action)return who+'   ·   '+({fish:'Fishing for reeds',forage:'Gathering berries',plant:'Growing flowers'})[a.nature.action];
    if(a.task)return who+'   ·   '+({rowing:'Rowing to the ferry',growing:'Growing fruit   ·   !pick '+t,ripe:'Fruit ready   ·   !pick '+t,queued:'Harvest on the way',beaming:'Lighting the '+a.signal})[a.task];
    if(a.signal&&!a.rescued)return who+'   ·   '+title(a.guest)+' at the '+a.signal+'   ·   !beam '+t+' '+a.signal;
    const items=a.nature?.items||[];
    if(items.length>1){
      const recipe=items.includes('reed')?(items.includes('bloom')?'pond':'nest'):'garden';
      if(!a.nature.homes.includes(recipe))return who+'   ·   '+items.join(' + ')+'   ·   !build '+t+' '+recipe;
    }
    if(!a.gift)return who+'   ·   Pack '+a.pack+'   /   New '+b.craft;
    if(a.found)return who+'   ·   '+title(a.found)+' found   ·   '+a.marks+' stamps';
    if(a.rescued)return who+(a.partner?' + #'+fmt(a.partner):'')+'   ·   '+title(a.guest)+' safe   ·   '+a.clue;
    if(a.echoMs!=null)return who+'   ·   Echo rigged for the '+a.guest;
    return who+'   ·   Left '+a.gift+'   ·   Kept '+a.pack+'   ·   Needs '+(a.side==='new'?'PACK':'NEW');
  }
  if(b.phase==='waiting')return 'Gift the bell for the dog   ·   Gift the lamp for the duck';
  if(!b.seats.some(a=>a.gift))return 'Offer the '+choiceNames[b.stop-1]+' or the tool you brought';
  if(b.seats.some(a=>a.gift&&!a.rescued&&!a.parked))return 'Match NEW with PACK   ·   Playing solo?  !echo '+t;
  if(Math.floor(b.elapsedMs/7800)%2===1)return ['Reed + bloom  →  pond','Berry + reed  →  nest','Bloom + berry  →  garden'][Math.floor(b.elapsedMs/15600)%3]+'   ·   !build '+t+' '+['pond','nest','garden'][Math.floor(b.elapsedMs/15600)%3];
  return 'Follow the clue beside your wagon   ·   '+b.sites.filter(s=>s.found).length+' / '+b.sitesNeeded+' landmarks';
}
export function drawRoadbook(c,b,{w,h,tall,phase,dt,finale,focused,name}){
  const left=Math.max(0,Math.ceil(((b.phase==='gift'?b.giftMs:b.stopMs)-dt)/1000/b.rate));
  const time=Math.floor(left/60)+':'+fmt(left%60);
  const hd=tall?72:58,y=hd/2+12;
  const waiting=b.phase==='waiting';
  const head=waiting?'Where the Wagons Were':finale?b.ending||'Home for supper':b.title;
  const sub=waiting?'1–99 players':finale?b.wins+' stops':b.chairs+' / '+b.target+' chairs';
  const end=phase==='paused'?'Paused':waiting?'Ready':finale?'Home':time;
  const span=Math.min(w-36,1160);
  plaque(c,w/2,y,span,hd,'#14312ef5','#dabc80',hd/2);
  const center=w/2;
  text(c,head,center-span*.26,y,Math.floor(hd*.59),span*.41,cream,'bold','Georgia, serif');
  text(c,waiting?'Co-op':finale?'Supper':'Ticket '+b.ticket,center+span*.045,y,hd*.46,span*.16,brass);
  text(c,sub,center+span*.257,y,hd*.46,span*.22);
  text(c,end,center+span*.425,y,hd*.48,span*.113,left<15&&!waiting&&!finale?'#ffb38a':brass);
  if(!finale){
    b.sites.forEach(({place,clue,found},i)=>{
      const x=w*(.18+i*.32),siteY=h*.157,sz=tall?26:22;
      const label=(found?'✓ ':'')+title(place)+'  ·  '+clue;
      const sw=Math.min(w*.30,sz*label.length*.54+28);
      plaque(c,x,siteY,sw,sz+16,found?sea:cream,found?brass:'#634225',9);
      text(c,label,x,siteY,sz,sw-20,found?cream:pine);
    });
  }
  const msg=message(b,focused,name,finale);
  const size=tall?27:23;
  const mw=Math.min(w-56,size*msg.length*.53+58);
  const my=tall?123:96;
  plaque(c,center,my,mw,size+16,'#fff3d4f5','#725028',16);
  text(c,msg,center,my,size,mw-24,pine);
  footer(c,w,h,tall,b,finale);
}
