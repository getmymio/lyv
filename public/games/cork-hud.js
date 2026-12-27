import {ink,cream,gold,num,danger,disc,words,tool,bottle} from './cork-art.js';
const home={europe:'Prague',undermine:'Undermine',zaun:'Zaun'};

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


export function warrant(s,crew){
  if(!s.winners.length)return s.ending;
  const n=s.winners[0],purse=s.slots.find(m=>m.n===n).silver;
  const label=crew.find(m=>m.number===n)?.label||'Stall '+num(n);
  return s.winners.length>1?s.winners.length+' winners   ·   '+purse+' silver each':label+'   ·   '+purse+' silver';
}


// Ink on vellum. Keep the window clear between the petition and the seal.
let paper;
export function parchment(c,x,y,w,h){
  c.save();c.translate(x,y);
  c.beginPath();c.moveTo(0,2);
  for(let i=0;i<=w;i+=6)c.lineTo(i,Math.sin(i*.04)+Math.cos(i*.17)*1.35);
  c.lineTo(w,h-2);
  for(let i=w;i>=0;i-=5)c.lineTo(i,h+2*Math.sin(i*.044)+Math.cos(i*.22)*1.55);
  c.closePath();
  const g=c.createLinearGradient(0,0,3,h);
  for(const [t,col] of [[0,'#cf985b'],[.16,'#efcd8e'],[.62,'#f8dfaa'],[.93,'#e9c58a'],[1,'#ce9656']])g.addColorStop(t,col);
  c.fillStyle=g;c.shadowColor='#210f0ec9';c.shadowBlur=9;c.shadowOffsetY=4;c.fill();
  c.shadowColor='transparent';
  if(!paper){
    const tile=document.createElement('canvas');tile.width=tile.height=160;
    const t=tile.getContext('2d');
    let seed=307;
    for(let i=0;i<5500;i++){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      t.fillStyle=i%2?'#8f48211b':'#fff7db21';
      t.fillRect(seed%160,(seed>>>12)%160,1+i%3,1);
    }
    paper=c.createPattern(tile,'repeat');
  }
  c.fillStyle=paper;c.fill();
  c.strokeStyle='#63351c';c.lineWidth=2;c.stroke();
  c.strokeStyle='#965622';c.lineWidth=1;c.strokeRect(6,6,w-12,h-12);
  for(const px of [7,w-7])for(const py of [7,h-7]){
    c.save();c.translate(px,py);c.rotate(Math.PI/4);
    c.fillStyle='#70441d';c.fillRect(-4,-4,8,8);c.restore();
  }
  c.restore();
}
function rail(c,s,phase,tall,crew,images){
  const {width:w,height:h}=c.canvas;
  const y=h-(tall?196:100);
  parchment(c,-9,y,w+18,h-y+14);
  if(phase==='paused'||finished(s,phase)){
    const end=phase==='paused'?'Service paused':warrant(s,crew);
    words(c,end,w/2,(y+h)/2,42,ink,w-92,'center',true);return;
  }
  const options=s.phase==='closing'?[]:s.options.slice(0,3);
  const cells=tall?3:4;
  const span=(w-34)/cells;
  options.forEach((o,i)=>{
    const herb=o.command.split(' ')[1];
    const x=21+span*i;
    tool(c,images,bottle[herb]??2,x+29,y+(tall?114:89),tall?69:73);
    words(c,o.command,x+60,y+(tall?50:36),tall?30:32,ink,span-75,'left');
    const tip=o.risk?o.risk+'/3 risk':'safe · 6 if sealed';
    words(c,'+'+o.price+' silver · '+tip,x+60,y+(tall?94:74),tall?24:23,o.risk?danger:'#26523a',span-74,'left');
  });
  const extra=[...remedies(s).map(a=>a+(a.startsWith('!mend')?' · pearl':' · −5')),
    ...s.options.slice(3).map(o=>o.command+' +'+o.price)];
  if(!extra.length&&!s.closed)extra.push('!join');
  if(extra.length<3)extra.push('!me');
  if(extra.length<3)extra.push('!help');
  if(!options.length){
    words(c,'Last call',w/2,y+(tall?60:32),32,danger,w-80,'center',true);
    words(c,extra.join('      '),w/2,y+(tall?133:74),29,ink,w-65);
  }else if(tall){
    const lines=extra.length>3?[extra.slice(0,2),extra.slice(2)]:[extra];
    lines.forEach((line,i)=>words(c,line.join('      '),w/2,y+(lines.length===1?157:136+36*i),27,ink,w-50));
  }else{
    const lines=extra.length>3?[extra.slice(0,2),extra.slice(2)]:extra.length===3?[extra.slice(0,1),extra.slice(1)]:extra.map(e=>[e]);
    lines.forEach((line,i)=>words(c,line.join('      '),w-span/2-13,y+(lines.length===1?52:36+37*i),26,ink,span-21));
  }
}

export function paintCorkHud(c,s,phase,images,seconds,crew){
  const tall=c.canvas.height>c.canvas.width,end=finished(s,phase);
  const a=tall?764:650;
  const ticket=tall?205:154;
  parchment(c,13,-9,a,ticket+9);
  const guest=end?s.ending:s.guest||'Last call';
  const place=home[s.campaign]||home.europe;
  const request=end?(s.winners.length===1?'Stall '+num(s.winners[0])+' wins':s.winners.length?'Shared honours':'No eligible brewer'):s.request||'Settle outstanding bottles';
  if(images.guests){
    const person=s.cardId?(s.cardId-1)%5:5;
    const [sx,sy,sw,sh]=[[0,0,509,503],[513,0,477,503],[991,0,545,503],[0,505,511,519],[513,505,482,519],[994,505,542,519]][person];
    c.drawImage(images.guests,sx,sy,sw,sh,26,ticket-139,135,131);
  }
  words(c,place+'   ·   '+(end?'Final tally':s.service<=10?'Order '+s.service+' / 10':'Closing'),169,ticket*.195,tall?28:23,danger,a-181,'left',true);
  words(c,guest,167,ticket*.49,tall?48:43,ink,a-175,'left',true);
  words(c,request,169,ticket*.79,tall?32:26,ink,a-175,'left');
  const x=tall?850:1782,y=tall?100:73;
  const paused=phase==='paused',safe=seconds-Math.ceil(s.transitMs/1000);
  const clock=paused?'Paused':end?'Final':s.phase==='waiting'?'Open':safe<=0?'In transit':safe+'s';
  parchment(c,x-113,-10,243,ticket+10);
  words(c,end?'Guild':s.phase==='waiting'?'Orders':'Send within',x+5,y*.38,23,ink,204);
  words(c,clock,x+5,y,tall?57:48,safe<=5&&!paused?danger:ink,200,'center',true);
  words(c,end?s.slots.length+' brewers':'Ticket '+s.ticket,x+5,y*1.7,tall?31:25,danger,210);
  const px=tall?14:1120,py=tall?214:-9,pw=tall?1052:534,ph=tall?109:163;
  parchment(c,px,py,pw,ph);
  const last=s.lastEvent;
  const tally=s.tally,lead=s.leader;
  const headline=end&&tally?tally.sold+' sold  ·  '+tally.mended+' mended  ·  '+tally.recalled+' recalled':
    lead?(lead.tied>1?lead.tied+' leaders':'Stall '+num(lead.number))+'  ·  '+lead.silver+' silver  ·  '+lead.pending+' pending':
    last?.text||(!s.slots.length?'!join to claim a place at the bench':s.slots.length===1?'Earn 55 silver before closing':'Next jobs · Most silver wins');
  words(c,headline,px+pw/2,py+(tall?30:38),tall?30:24,last?.kind==='warning'?danger:ink,pw-35,'center',true);
  if(s.jobs.length&&!end){
    s.jobs.forEach((job,i)=>{
      const u=tall?px+18+(pw-28)*i/3:px+28;
      const v=tall?py+77:py+73+32*i;
      const herb=i===0?s.standard:s.bold[i-1]||s.bold[0];
      tool(c,images,bottle[herb]??2,u+12,v+15,31);
      words(c,job,u+32,v,tall?24:22,ink,tall?291:458,'left');
    });
  }else words(c,end?'The ledger is sealed':'Use your last remedies',px+pw/2,py+ph*.68,28,danger,pw-30,'center',true);
  rail(c,s,phase,tall,crew,images);
}
