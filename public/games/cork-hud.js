import {cream,gold,mint,coral,num,draw,oval,shade,words,vial,glow,pearl} from './cork-art.js';

const home={europe:'Prague',undermine:'Undermine',zaun:'Zaun'};
const pigment={hush:'#89fbd7',veil:'#d6b3ff',ember:'#ff8551'};
const hazard={hush:'Sound lost',veil:'Out of sight',ember:'Overheated'};
function finished(s,phase){return phase==='ended'||s.phase==='ended'}
function remedies(s){
  const ready=w=>w.canMend&&s.slots.some(m=>m.pearl&&m.status==='ready'&&(m.n!==w.n||s.slots.length===1));
  const mend=s.warnings.find(w=>w.n===s.lastEvent?.n&&ready(w))||s.warnings.find(ready);
  const recall=s.warnings.some(w=>w.canRecall);
  return [mend&&'!mend '+mend.n+' '+s.ticket,recall&&'!recall '+s.ticket].filter(Boolean);
}

export function corkOrders(s,phase){
  if(phase==='paused'||finished(s,phase))return [];
  return [...(s.phase==='closing'?[]:s.options.map(o=>o.command)),...remedies(s)];
}

export function corkLabel(s,phase){
  return ['The Crooked Cork',home[s.campaign],phase==='paused'?'Paused':s.ending||s.guest,
    'Service '+s.service,'Ticket '+s.ticket,s.request,...(s.jobs||[]),s.lastEvent?.text,
    ...corkOrders(s,phase),s.slots.length+' stalls',s.winners?.length?'Warrant '+s.winners.join(', '):''].filter(Boolean).join('. ');
}

function customer(c,image,i,x,y,h){
  glow(c,x,y,h*.66,'#ff9a465a');
  if(image?.naturalWidth){
    const w=image.naturalWidth/3,d=image.naturalHeight/2;
    const a=Math.min(h/d,h/w)*.89;
    c.drawImage(image,(i%3)*w,Math.floor(i/3)*d,w,d,x-w*a/2,y-d*a/2,w*a,d*a);
  }else vial(c,x,y+h*.38,h*.72,mint);
}

function bell(c,t,silent){
  const brass=shade(c,-37,0,40,0,'#673229','#d98d37','#ffe88a','#d1882e','#8a441e','#ffba47');
  const sway=Math.sin(t*4);
  c.save();c.translate(0,-44);c.rotate(.19*sway);c.translate(0,44);
  draw(c,'M0 -41V29',null,'#e8ba73',4);
  oval(c,0,-36,9,13,brass,'#321921',3);
  draw(c,'M-40 24Q-25 9 -25 -9C-23 -45 23 -45 25 -9Q26 11 40 24Z',brass,'#321921',3);
  draw(c,'M-25 -11Q-1 -19 25 -11M-32 12Q-1 8 32 12',null,'#71371a',3);
  draw(c,'M-26 -13Q-1 -21 26 -13M-32 10Q-1 6 32 10',null,'#ffef93',2);
  oval(c,0,24,41,8,'#422024','#ffcf64',4);
  c.save();c.translate(0,9);c.rotate(-.68*sway);
  draw(c,'M0 11V67',null,'#623627',6);
  draw(c,'M0 11V66',null,'#ffcc7c',3);
  oval(c,0,21,10,10,brass,'#4e2821',2);c.restore();c.restore();
  if(silent){
    draw(c,'M-38 37L38 -39',null,'#331020',14);
    draw(c,'M-38 37L38 -39',null,'#ff604d',8);
  }else for(const direction of [-1,1]){
    c.save();c.scale(direction,1);c.globalAlpha=.4+.5*Math.abs(sway);
    draw(c,'M39 -16Q47 -11 47 3 M43 -25Q56 -15 56 7',null,gold,3);c.restore();
  }
}
function prop(c,x,y,size,e,t){
  const failure=['warning','fine','closed'].includes(e.kind);
  c.save();c.translate(x,y);c.scale(size/100,size/100);
  glow(c,0,0,84,failure?'#d638236b':'#ffbb4055');
  if(e.kind==='sale')vial(c,0,43,88,pigment[e.effect]||mint);
  else if(e.effect==='veil'){
    glow(c,0,39,51,'#ffeb94ad');
    c.save();if(failure)c.setLineDash([5,8]);
    draw(c,'M-16 -25Q-18 -54 0 -53Q18 -54 16 -25M-33 -16L0 -36L33 -16ZM-25 -13L-20 32H20L25 -13ZM-29 40H29',failure?null:'#ed994b',gold,5);c.restore();
    if(!failure){glow(c,0,10,38,'#fff9a2');oval(c,0,8,7,13,cream)}
  }else if(e.effect==='ember'){
    draw(c,'M-39 -29H39V25H-39ZM-39 -29L0 3L39 -29',cream,'#ad612f',3);
    const q=failure?(t*.61)%1:0;
    oval(c,0,q*20,15,15,'#bd2d28','#852a23',3);
    oval(c,0,q*20,10,10,'#bd2d28','#fe9156',1.5);
    if(failure)oval(c,0,18+35*q,5,9,'#dd3725');
  }else bell(c,t,failure);
  if(['mend','regular','cert'].includes(e.kind))pearl(c,29,32,13);
  c.restore();
}

function receipt(c,s,x,y,w,h,t){
  const e=s.lastEvent,warning=e?.kind==='warning';
  if(s.tally){
    const closed=s.tally.closed;
    bellAt(c,x+h*.48,y,h*.65,t);
    words(c,'Licences',x+h,y-23,Math.min(29,w/17),gold,w-h,'left');
    words(c,closed?closed+' shuttered':'All intact',x+h,y+22,Math.min(43,w/13),cream,w-h,'left',true);
    return;
  }
  if(s.leader&&!s.warnings.length){
    const {number,silver,tied,pending}=s.leader;
    bellAt(c,x+h*.48,y,h*.65,t);
    words(c,tied>1?tied+' tied for the lead':'Stall '+num(number)+' leads',x+h,y-44,28,gold,w-h,'left');
    words(c,silver+' silver',x+h,y,42,mint,w-h,'left',true);
    words(c,pending+' risky '+(pending===1?'bottle':'bottles')+' pending',x+h,y+47,29,cream,w-h,'left');
    return;
  }
  if(!e){
    bellAt(c,x+h*.48,y,h*.65,t);
    words(c,'The Crooked Cork',x+h,y-20,Math.min(43,w/13),gold,w-h,'left',true);
    words(c,s.slots.length<2?'Earn 55 silver solo to win':'Most silver wins the warrant',x+h,y+23,Math.min(31,w/18),cream,w-h,'left');
    return;
  }
  const title={sale:'Sold',mend:'Mended',fine:'Citation',closed:'Shuttered',recall:'Recalled',safe:'Delivered',cert:'Certified',regular:'Rescued'};
  const bad=warning||['fine','closed'].includes(e.kind);
  const head=warning&&e.job==='Ring the bell'?'Silent bell':warning?hazard[e.effect]:title[e.kind];
  prop(c,x+h*.48,y,h*.64,e,t);
  x+=h;w-=h;
  const actor='Stall '+num(e.n);
  const herb=e.recipe.join(' + ')||'filter';
  const note=warning?herb+'  ·  '+e.job:e.kind==='mend'?(e.n===e.helper?'Pearl spent  ·  −2 silver':'Stall '+num(e.helper)+' earns 2 silver'):
    e.kind==='closed'?'Second citation':e.kind==='fine'?'−2 now  ·  −3 at closing':herb+(e.delta?'  ·  '+(e.delta>0?'+':'')+e.delta+' silver':'');
  words(c,(e.guest||'Bottle')+'   /   '+actor,x,y-h*.29,Math.min(28,h*.19),gold,w,'left');
  words(c,head||actor,x,y,Math.min(43,h*.27),bad?coral:mint,w,'left',true);
  words(c,note,x,y+h*.305,Math.min(29,h*.2),cream,w,'left');
}
function bellAt(c,x,y,size,t){
  c.save();c.translate(x,y);c.scale(size/100,size/100);bell(c,t,false);c.restore();
}

export function warrant(s,crew){
  if(!s.winners.length)return s.ending;
  const n=s.winners[0],purse=s.slots.find(m=>m.n===n).silver;
  const label=crew.find(m=>m.number===n)?.label||'Stall '+num(n);
  return s.winners.length>1?s.winners.length+' winners   ·   '+purse+' silver each':label+'   ·   '+purse+' silver';
}

function rail(c,s,phase,tall,crew){
  const {width:w,height:h}=c.canvas;
  const top=h-(tall?176:98);
  c.fillStyle=shade(c,0,top,0,h,'#512821','#29151b','#150f19');c.fillRect(0,top,w,h-top);
  c.fillStyle='#c57838';c.fillRect(0,top,w,5);c.fillStyle=gold;c.fillRect(0,top+1,w,1);
  const commands=corkOrders(s,phase);
  if(!commands.length){
    const text=phase==='paused'?'Service paused':warrant(s,crew)||(s.phase==='closing'?'Final receipts':'Waiting for orders');
    words(c,text,w*.5,(top+h)/2,48,gold,w-96,'center',true);
    return;
  }
  const options=s.phase==='closing'?[]:s.options.slice(0,3);
  const cures=remedies(s).map(cmd=>cmd+(cmd.startsWith('!mend')?'  ·  pearl':'  ·  −5'));
  const extras=s.options.slice(3).map(o=>o.command+' +'+o.price);
  const invite=s.closed?'Type in chat':'!join  open stall';
  if(!options.length){
    words(c,[...cures,'!me'].join('     '),w/2,(top+h)/2,42,mint,w-68);
    return;
  }
  const packed=extras.length&&cures.length;
  options.forEach(({command,price,risk},i)=>{
    const tone=[mint,gold,coral][risk]??gold;
    const note='+'+price+(tall?'':' silver')+'   ·   '+(risk?risk+' in 3 risk':'safe / +6 with seal');
    if(tall){
      const y=top+(packed?25+35*i:30+41*i);
      vial(c,57,y+15,30,tone);
      words(c,command,97,y,36,cream,565,'left');
      words(c,note,w-55,y,30,tone,338,'right');
    }else{
      const x=46+i*453;
      vial(c,x+16,top+77,51,tone);
      words(c,command,x+64,top+34,36,cream,365,'left');
      words(c,note,x+64,top+73,24,tone,365,'left');
    }
  });
  if(tall){
    if(packed)words(c,extras.join('     '),w/2,h-48,27,cream,w-70);
    const hints=cures.length||extras.length?[...cures,...(packed?[]:extras),'!me']:[invite,'!me  find stall','!help  orders'];
    words(c,hints.join('     '),w/2,h-(packed?18:23),29,gold,w-68);
  }else{
    const lines=cures.length||extras.length?[...cures,...extras]:[invite,'!me   ·   !help'];
    const gap=Math.min(40,90/lines.length);
    lines.forEach((line,i)=>words(c,line,1410,top+51+(i-(lines.length-1)/2)*gap,lines.length>2?21:28,i%2?cream:mint,464,'left'));
  }
}

export function paintCorkHud(c,s,phase,image,t,seconds,crew){
  const tall=c.canvas.height>c.canvas.width,end=finished(s,phase);
  const x=tall?241:247;
  const place=home[s.campaign]||home.europe;
  const title=end?s.ending:s.phase==='closing'?'Last call':s.guest;
  const detail=end?(s.winners.length?s.winners.length===1?'Stall '+num(s.winners[0])+' wins':s.winners.length+' share the warrant':'The guild has spoken'):
    (s.request||'Settle outstanding bottles');
  const service=end?'Final tally':s.phase==='closing'?'Closing':('Service '+s.service+' / 10');
  customer(c,image,s.cardId?(s.cardId-1)%5:5,tall?130:149,123,tall?221:210);
  words(c,place+'    ·    '+service,x,63,tall?31:26,gold,tall?509:353,'left');
  words(c,title,x,119,tall?60:52,cream,tall?528:353,'left',true);
  words(c,detail,x,177,tall?35:30,cream,tall?528:397,'left');
  const xx=tall?67:665,yy=tall?267:50;
  if(end&&s.tally){
    const {sold,recalled,mended}=s.tally;
    words(c,'Night ledger',xx,yy,tall?30:25,gold,360,'left');
    [sold+' sold',recalled+' recalled',mended+' mended'].forEach((line,i)=>{
      words(c,line,xx,yy+(i+1)*(tall?54:43),tall?31:27,cream,360,'left');
    });
  }else if(s.jobs?.length&&!end){
    words(c,'Possible next jobs',xx,yy,tall?30:25,gold,399,'left');
    s.jobs.forEach((job,i)=>{
      const effect=i===0?s.standard:s.bold[i-1]||s.bold[0];
      const y=yy+(i+1)*(tall?54:43);
      oval(c,xx+6,y,6,6,pigment[effect]);
      words(c,job,xx+28,y,tall?31:27,cream,tall?348:356,'left');
    });
  }
  const tx=tall?919:1760;
  const paused=phase==='paused',timed=!paused&&!end&&s.phase!=='waiting';
  const safe=seconds-Math.ceil(s.transitMs/1000);
  const clock=paused?'Paused':end?'Final':s.phase==='waiting'?'Open':safe<=0?'In transit':safe+'s';
  if(timed)words(c,safe>0?'Send within':'Last calls',tx,46,23,gold,195);
  words(c,clock,tx,104,timed&&safe<=0?41:57,timed&&safe<=5?coral:cream,tall?202:195,'center',true);
  words(c,end?s.slots.length+' stalls':'Ticket '+s.ticket,tx,166,tall?32:28,gold,194);
  if(!end&&!tall&&(s.options.length>3||s.warnings.length))words(c,'!me  ·  find stall',tx,205,22,cream,190);
  if(tall)receipt(c,s,455,346,594,169,t);
  else receipt(c,s,1067,116,556,162,t);
  rail(c,s,phase,tall,crew);
}
