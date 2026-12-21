import {paint,compact} from './port-layout.js';
const ink='#08283e',paper='#fffae7',gold='#ffd15d',mint='#92f8df';
const safe=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;');
const group=(x,y,body,attrs='')=>`<g transform="translate(${x} ${y})" ${attrs}>${body}</g>`;
const rect=(x,y,w,h,r,c,attr='')=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}" ${attr}/>`;
const circle=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
const txt=(x,y,str,size,c=paper,anchor='middle',weight=750,attr='')=>
  `<text x="${x}" y="${y+size*.34}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}" fill="${c}" ${attr}>${safe(str)}</text>`;
const crown=(x,y)=>group(x,y,'<path d="M-13 -6L-6 0L0 -10L6 0L13 -6L9 7H-9Z M-9 9H9V12H-9Z" fill="#ffd15d"/>');
const star=(x,y,r)=>group(x,y,`<path transform="scale(${r/10})" d="M0 -11 L3 -4L11 -3L5 2L7 10L0 6L-7 10L-5 2L-11 -3L-3 -4Z" fill="#ffdd4d" stroke="#bb561f" stroke-width="1.5"/>`);
const emblem=`<path d="M-16 6H17L10 14H-9Z" fill="#ffa24a"/><path d="M-3 -18V3H-17Z" fill="#9ff4ef"/><path d="M0 -14V3H15Z" fill="#fffbe2"/><path d="M-19 17Q-14 14 -9 17T1 17T11 17T21 17" stroke="#82efe7" stroke-width="3" fill="none"/>`;
const symbol={deed:'⌂',festival:'★',coin:'¢',boost:'↑',start:'⚑'};
function tileSign(t,s){
  const d=s.track[t.j],x=t.x,y=t.y-t.h/2+20;
  const a={right:'▶',down:'▼',left:'◀',up:'▲'}[t.side];
  const c=d.jackpot?gold:t.color;
  const title=d.cost?d.label:d.label+' +'+d.full;
  let sign=rect(-t.w/2+6,-15,t.w-12,32,8,c)+
    circle(-t.w/2+26,0,13,ink)+txt(-t.w/2+26,0,t.i+1,18,paper,'middle',900)+
    txt(-5,0,title,18,ink,'middle',900)+txt(t.w/2-36,0,t.j+1,14,ink)+txt(t.w/2-19,0,a,11,ink);
  if(!t.n){
    const words=d.cost?'Free   /   Pick '+d.cost+'c':'Pick  +'+d.exact+'c';
    sign+=txt(0,t.h-41,words,16,'#28516a');
  }
  if(t.n>8)sign+=rect(-27,14,54,20,8,ink)+txt(0,24,'+'+(t.n-8),14,paper);
  return group(x,y,sign,`data-district="${t.i+1}" data-tile="${t.j+1}"`);
}
function address(p,player,t,lead,fresh){
  const {tag:{x,y,w,h},seat:u}=p,n=u.number,name=player?.label||player?.name||(n?'Player '+n:'Rival');
  const color=player?.ready?mint:lead?gold:t.color;
  const packed=w<68,fs=w>160?18:w>75?15:13;
  const number=p.scale?(n||'AI'):'T'+(p.j+1),tagWidth=packed?0:Math.max(22,String(number).length*8+9);
  const amount=w>160?u.worth+'c':'';
  const a=amount?amount.length*fs*.56+8:0,width=w-tagWidth-a-9;
  const text=compact(name,Math.max(3,Math.floor(width/(fs*.55))));
  const extra=Array.from(text).reduce((sum,ch)=>sum+(/[WM]|[^\x00-\x7F]/.test(ch)?1:.64),0)*fs>width?`textLength="${width}" lengthAdjust="spacingAndGlyphs"`:'';
  const body=rect(-w/2,-h/2+2,w,h,7,'#102e4559')+
    rect(-w/2,-h/2,w,h,7,ink,`stroke="${color}" stroke-width="1.7"`)+
    (!packed?rect(-w/2+1,-h/2+1,tagWidth-1,h-2,5,color)+txt(-w/2+tagWidth/2,0,number,fs*.87,ink,'middle',900):'')+
    txt(-w/2+tagWidth+4,0,text,fs,paper,'start',750,extra)+
    (amount?txt(w/2-6,0,amount,fs*.91,gold,'end',850):'')+
    (player?.ready?circle(w/2-1,-h/2+2,5,mint):'')+
    (lead&&!packed?crown(w/2-10,-h/2-9):'');
  const receipt=(u.roll&&w>94?'Roll '+u.roll+'   ':'')+'+'+u.delta+'c';
  const rw=Math.min(w-4,receipt.length*9+16);
  const gain=fresh&&u.delta&&p.scale?group(0,-h/2-19,rect(-rw/2,-12,rw,24,10,gold,'stroke="#7e5021" stroke-width="1.6"')+
    txt(0,0,receipt,14,ink),`class="port-gain" style="animation-delay:${.18+.165*u.steps}s"`):'';
  return group(x,y,body+gain,(n?`data-player="${n}" data-nameplate="${n}" data-username="${safe(name)}"`:'data-rival=""')+
    ` aria-label="#${number} ${safe(name)}"`);
}
function city(l,s,name){
  const {field:f,star:roller}=l;
  let body='';
  for(const {i,x,y,color} of l.hubs){
    const d=s.districts[i],now=s.hot===i,next=s.nextHot===i;
    const hue=now?gold:color;
    body+=group(x,y+78,
      rect(-97,-22,194,56,17,'#08334ca3')+
      rect(-97,-26,194,56,16,now?'#91381a':ink,`stroke="${hue}" stroke-width="3"`)+
      circle(-75,-8,14,hue)+txt(-75,-8,i+1,20,ink,'middle',900)+
      txt(6,-9,d.name,23,paper,'middle',900)+
      txt(0,15,'Rent '+d.rent+'c  ·  '+d.lots+(d.lots===1?' lot':' lots'),16,now?gold:mint)+
      (now||next?rect(-33,-43,66,21,10,now?gold:mint)+txt(0,-33,now?'HOT':'NEXT',14,ink,'middle',900):''),
      `data-district="${i+1}"`);
  }
  const call=roller?compact(name(roller),10)+' rolled '+roller.roll:'Roll 1–6 or pick 1–3';
  const sub=roller?s.districts[Math.floor(roller.pos/4)].name+'   ·   '+roller.landed+'   ·   +'+roller.delta+'c':'Trades move one space';
  const banner=`<g transform="rotate(-4) scale(.87)">
    <path d="M-226 -30H226L209 3L226 30H-226L-210 2Z" fill="#ac3728" stroke="#782c25" stroke-width="3"/>
    ${rect(-190,-44,380,83,18,'#993126')}
    ${rect(-190,-47,380,80,18,'#f06136','stroke="#ffd76c" stroke-width="4"')}
    ${txt(0,-4,'STREAMOPOLY',43,'#9f331d','middle',1000,'letter-spacing="-1.4"')}
    ${txt(0,-9,'STREAMOPOLY',43,'#fffdf1','middle',1000,'letter-spacing="-1.4"')}
    ${star(-194,-26,17)+star(191,20,14)}
    </g>`;
  return body+group(f.x,f.y-117,banner)+group(f.x,f.y+106,
    rect(-161,-25,322,60,20,ink,'stroke="#ffe7a5" stroke-width="3"')+
    txt(0,-6,call,22,gold,'middle',900)+txt(0,18,sub,16,paper));
}
function heading(l,s,v,leaders,name){
  const {w,top,tall}=l,d=s.districts[s.hot],next=s.districts[s.nextHot];
  const lead=leaders[0],forecast=next?'Next  '+(s.nextHot+1)+' '+next.name:'Last market';
  const winner=lead&&lead.worth!==leaders.at(-1).worth;
  const clock=v.phase==='open'&&v.remaining!=null?Math.ceil(v.remaining/1000)+'s':v.phase==='paused'?'Paused':s.done?'Final':'';
  const n=v.players??s.seats.filter(t=>t.number).length,y=top/2;
  let body=rect(0,0,w,top-3,0,ink)+rect(0,top-3,w,3,0,'#57dbd6')+group(34,y,emblem)+
    txt(72,y,s.title,24,paper,'start',900)+
    txt(tall?258:333,y,'Market  '+s.round+' / '+s.limit,24,gold,'start',850)+
    txt(w-99,y,v.votes?v.votes+'/'+n+' ready':n+' playing',21,paper,'end')+
    txt(w-49,y,clock,23,gold,'middle',900,'data-port-time=""');
  if(!tall)body+=star(634,y,12)+txt(660,y,(s.hot+1)+' '+d.name+'   +'+d.premium+'c sale / Lv',22,gold,'start')+
    txt(1038,y,forecast,22,mint,'start');
  const x=tall?524:1350;
  if(winner)body+=crown(x,y)+txt(x+25,y,compact(name(lead),11)+'   '+lead.worth+'c',22,paper,'start');
  else body+=txt(x-3,y,'Highest worth wins',22,paper,'start');
  return body;
}
function commands(l,s){
  const {w,h,bottom,tall}=l,hot=s.hot+1,n=s.nextHot<0?hot:s.nextHot+1;
  const picks=['!join','!roll','!roll 2','!buy '+n,'!bid '+hot+' 5','!build '+hot,'!work '+n,'!sell '+hot,'!portfolio'];
  if(s.round===1){picks[5]='!market '+hot;picks[7]='!game'}
  let b=rect(0,h-bottom+3,w,bottom,0,ink)+rect(0,h-bottom,w,3,0,'#62e0cf');
  if(s.done)return b+txt(w/2,h-bottom/2,'Final net worth     ·     Cash + property value',25,gold);
  for(const [i,pick] of picks.entries()){
    const second=tall&&i>4,step=w/(tall?second?4:5:9),a=(second?i-5:i)*step,y=tall?h-(second?28:79):h-32;
    if(a)b+=rect(a,y-13,1,26,0,'#35647a');
    if(i===1)b+=rect(a+step/2-69,y-21,138,43,19,gold);
    b+=txt(a+step/2,y,pick,25,i===0?gold:i===1?ink:i===8?mint:paper,'middle',850);
  }
  return b;
}
function results(l,leaders,name,page){
  const {w,h,tall}=l,b=tall?924:1020,n=12,rows=leaders.slice(page*n,page*n+n);
  const height=206+rows.length*48,top=-height/2;
  let body=rect(-b/2,top,b,height,29,ink,'stroke="#ffe081" stroke-width="4"');
  const champ=leaders[0],ties=leaders.filter(t=>t.worth===champ.worth).length;
  body+=crown(-112,top+39)+txt(0,top+40,'MARKET CLOSED',20,gold)+crown(112,top+39);
  body+=txt(0,top+89,ties>1?ties+' joint leaders':compact(name(champ),15)+' wins',39,paper,'middle',900);
  const row=(y,n,label,cash,value,total,c)=>txt(-b*.43,y,n,21,c)+txt(-b*.37,y,label,23,c,'start')+
    txt(b*.125,y,cash,21,c,'end')+txt(b*.28,y,value,21,c,'end')+txt(b*.43,y,total,23,c,'end',900);
  body+=row(top+144,'Rank','Investor','Cash','Deeds','Worth',mint);
  for(const [i,u] of rows.entries()){
    const rank=leaders.findIndex(t=>t.worth===u.worth)+1,y=top+190+i*48;
    if(i%2===0)body+=rect(-b*.465,y-21,b*.93,42,8,'#133950');
    body+=row(y,rank,compact(name(u),15),u.cash+'c',(u.worth-u.cash)+'c',u.worth+'c',rank===1?gold:paper);
  }
  if(leaders.length>n)body+=txt(0,-top-22,(page+1)+' / '+Math.ceil(leaders.length/n),17,mint);
  return rect(0,l.top,w,h-l.top-l.bottom,0,'#061f374d')+group(w/2,h/2,body,'data-port-results=""');
}
export function portLabels(l,s,v={},fresh=false,page=0){
  const crew=new Map((s.crew||[]).map(p=>[p.number,p]));
  const name=u=>crew.get(u.number)?.label||(u.number?'Player '+u.number:'Rival');
  const leaders=s.seats.slice().sort((a,b)=>b.worth-a.worth||a.number-b.number);
  let body=heading(l,s,v,leaders,name)+commands(l,s,v);
  body+=city(l,s,name);
  for(const tile of l.tiles)body+=tileSign(tile,s);
  for(const p of l.people)body+=address(p,crew.get(p.seat.number),l.tiles[p.j],leaders[0]===p.seat&&leaders[1]?.worth<p.seat.worth,fresh);
  if(s.done&&leaders.length)body+=results(l,leaders,name,page);
  else if(v.phase==='paused')body+=group(l.w/2,l.h/2,rect(-125,-36,250,72,20,ink)+txt(0,0,'Paused',32,paper));
  return `<g font-family="Segoe UI, sans-serif">${body}</g>`;
}
export function portFlat(l,s){
  const {field:f}=l;
  let body=rect(0,0,l.w,l.h,0,'#159fae')+circle(f.x,f.y,203,gold)+circle(f.x,f.y,195,'#179972');
  body+=group(f.x,f.y,rect(-55,-55,110,110,17,paper)+txt(0,0,l.star?.roll||6,52,ink));
  for(const hub of l.hubs){
    body+=circle(hub.x,hub.y,87,hub.color)+circle(hub.x,hub.y,76,'#a9df73')+star(hub.x,hub.y,46);
  }
  for(const t of l.tiles){
    body+=rect(t.x-t.w/2+2,t.y-t.h/2+2,t.w-4,t.h-5,16,paper);
    if(!t.n)body+=txt(t.x,t.y+8,symbol[s.track[t.j].kind],58,ink);
  }
  for(const p of l.people)if(p.scale)body+=group(p.x,p.y,circle(0,-8,p.scale*17,ink)+circle(0,-9,p.scale*14,paint[p.seat.home]));
  return body;
}
