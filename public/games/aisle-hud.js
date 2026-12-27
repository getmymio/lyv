import {cream,ink,gold,pine,red,words,tile,ellipse,line,polygon} from './aisle-art.js';

const navy='#092f2c',lime='#d2f598';
const heavy='"Arial Black","Segoe UI",Arial,sans-serif';
const badge=n=>String(n).padStart(2,'0');
const clock=ms=>{
  const s=Math.ceil(Math.max(0,ms)/1000);
  return Math.floor(s/60)+':'+badge(s%60);
};
const coin=p=>(p<0?'−':'')+'£'+(Math.abs(p)/100).toFixed(2);
const clean=(text,limit=22)=>{
  const value=Array.from(String(text));
  return value.length<=limit?text:value.slice(0,limit-1).join('')+'…';
};
const stations={'1':'Fresh','3':'Bakery','4':'Dairy','5':'Pantry',t2:'Till 2',t1:'Till 1',A:'Dock A',B:'Dock B',C:'Dock C',
  E:'Exit E',security:'Security',cold:'Cold room'};
function status(b){
  if(b.gate.blocked)return b.gate.needed+' to clear';
  if(b.gate.route==='long')return 'Detour';
  return 'Route open';
}
const deliveryName=g=>({'1':'Produce','3':'Bread','4':'Milk','5':'Pantry'})[g.dept]||'Milk';

function instruction(b,phase){
  if(phase==='paused')return 'Paused';
  if(phase==='ended')return b.ending||'Shift over';
  if(!b.started)return 'Type !join to clock in';
  if(b.notices.length){
    const n=b.notices[0],what={price:'Wrong price',exit:'Exit blocked',food:'Cold chain'}[n.kind]||'Inspection';
    const due=Math.ceil((n.dueMs-b.elapsedMs)/(1000*b.rate));
    return what+(n.restricted?' · restricted':due>0?' · '+due+'s':'')+' · '+n.command;
  }
  if(b.incident){
    const hint={'!label':'Wrong price','!trace':'Check delivery','!clear':'Exit blocked'}[b.incident.split(' ')[0]];
    return hint?hint+' · '+b.incident:b.incident;
  }
  if(b.gate.blocked)return 'Till 2 blocks '+deliveryName(b.gate).toLowerCase()+'  ·  '+b.gate.needed+' to clear';
  if(b.coverage)return 'Rush '+b.coverage.id+' · #'+badge(b.coverage.n)+' · '+Math.ceil((b.coverage.end-b.elapsedMs)/(1000*b.rate))+'s';
  if(b.gate.route==='forecast')return deliveryName(b.gate)+' due  ·  '+Math.ceil(b.gate.etaMs/(b.rate*1000))+'s';
  if(b.gate.route==='long')return deliveryName(b.gate)+' on the detour';
  if(b.gate.route==='short')return deliveryName(b.gate)+' crossing';
  return b.lastEvent?.kind==='reward'?b.lastEvent.text:'Finish in profit · clear notices';
}
export function aisleLabel(b,phase,crew){
  const names=new Map(crew.map(p=>[p.number,p.label]));
  const {profit,sold,required}=b.receipt;
  return ['Aisle 99',phase,clock(b.remainingMs/b.rate),coin(profit)+' profit',sold+' of '+required+' sales required',
    b.gate.blocked?'Gate blocked':'Gate open',status(b),'Till 2 queue '+b.gate.waiting,deliveryName(b.gate)+' '+(b.gate.lotId||'')+' '+b.gate.route,
    b.notices.length+' notices',...b.notices.map(v=>v.command),instruction(b,phase),
    ...(phase==='open'?b.commands:[]),...b.workers.map(m=>'#'+badge(m.n)+' '+(names.get(m.n)||'')+' '+(m.role||m.zone))].join('. ');
}
function plate(c,x,y,w,h,bg,edge='#fff3d5'){
  tile(c,x+1,y+3,w,h,8,'#352b22aa');
  tile(c,x,y,w,h,8,bg,edge,2.5);
}
function signs(c,l,b){
  for(const zone of Object.values(l.zones)){
    const {id,sign}=zone;
    const gate=id==='gate';
    const warn=(gate||id==='t2')&&b.gate.blocked;
    const urgent=warn||b.notices.some(n=>String(n.target)===id)||b.audit?.dept===id||
      (b.display&&id==='E')||b.offers?.some(d=>d.dept===id&&d.end<=b.elapsedMs);
    const onRoute=id===(b.gate.dock||'B')||id===(b.gate.dept||'4');
    const count=b.shelfCounts[id]??b.docks[id]??(id==='t2'?b.gate.waiting:
      id==='t1'?b.tills.reduce((n,t)=>n+(t.bank===1?t.waiting:0),0):undefined);
    const title=gate?status(b):b.shelfCounts[id]!=null?id+' '+stations[id]:id==='E'&&b.display?'E · Blocked':stations[id];
    const h=sign.h,w=Math.min(sign.w,Math.round(title.length*10.2)+23+(count==null?0:30)+(gate?19:0));
    const x=zone.x-w/2,y=sign.y;
    const fill=urgent?red:onRoute?'#075674':gate?'#076845':'#123f36ed';
    tile(c,x,y+2,w,h,6,'#372b2144');
    tile(c,x,y,w,h,6,fill,'#fff4da',1.5);
    if(gate){
      ellipse(c,x+16,y+15,10,10,cream);
      if(warn)words(c,'!',x+16,y+15,16,red);
      else line(c,[[x+10,y+15],[x+15,y+20],[x+22,y+10]],pine,3);
      words(c,title,zone.x+12,y+14,20,cream,w-37);
    }else{
      if(count!=null){
        tile(c,x+w-30,y+3,27,h-6,4,count>0?gold:'#eedfbd');
        words(c,String(count),x+w-16,y+15,18,ink,24);
      }
      words(c,title,zone.x-(count!=null?14:0),y+14,19,cream,w-(count==null?12:41));
    }
  }
}

function people(c,l){
  for(const {x,y,label:b,leader} of l.workers){
    if(!leader)continue;
    const points=[[x,y],[b.x+b.w/2,b.y+b.h/2]];
    line(c,points,cream,5);line(c,points,ink,2.5);
  }
  for(const {n,label:{x,y,w,h},name,worker:p} of l.workers){
    const active=p.focused,off=p.fired||p.connected===false;
    if(active){
      tile(c,x-2,y-2,w+4,h+4,8,gold,ink,2);
      polygon(c,[[x+w/2-8,y-16],[x+w/2+8,y-16],[x+w/2,y-5]],gold,ink,1);
    }
    tile(c,x,y,w,h,6,active?gold:off?'#49504de8':'#0e2f32ef',active?navy:cream,1.5);
    words(c,badge(n),x+20,y+13,20,active?navy:cream,33);
    if(w>40)words(c,clean(name),x+40,y+13,19,active?navy:cream,w-46,'left');
    if(off)line(c,[[x+10,y+24],[x+w-10,y+24]],'#ffae89',3);
    else if(p.resting)line(c,[[x+10,y+24],[x+w-10,y+24]],'#a1d7cd',2,[5,4]);
  }
}

// Draw over the edges of the scene. No panel changes the camera or board.
function overlay(c,l,b,phase,remaining){
  const {width:w,height:h,portrait}=l;
  const {profit,sold,required}=b.receipt;
  const mid=w/2,y=36;
  if(phase==='ended')return;
  const active=b.workers.filter(p=>!p.resting&&!p.fired&&p.connected!==false).length;
  const focus=b.workers.find(p=>p.focused);
  const stats=[
    [clock(remaining),remaining<30000?'#ffc197':cream],
    [coin(profit)+' profit',profit>0?lime:profit<0?'#ffc197':cream],
    [sold+' / '+required+' sold',sold>=required&&required?lime:cream],
    [active+' working',cream]
  ];
  if(b.notices.length)stats.push([b.notices.length+' notice'+(b.notices.length>1?'s':''),'#ffc197']);
  const alert=b.notices.length||b.incident||b.gate.blocked||b.coverage;
  const info=focus&&phase==='open'&&!alert?
    '#'+badge(focus.n)+' · '+(focus.fired?'Off shift':focus.role)+' · '+(focus.marks||0)+' marks':instruction(b,phase);
  stats.push([info,alert?'#ffce99':gold]);
  strip(c,stats,mid,y,portrait?24:23,portrait?50:44);
  if(phase==='paused')return;
  const help=[...(!b.closed?['Play  !join']:[]),'Unload  !dock B','Move  !lift B','Fill  !stock 4','Scan  !till 2','Find me  !me'];
  const orders=(b.showHelp?help:b.commands).map((s,i)=>[s,i===0?gold:cream]);
  if(orders.length)strip(c,orders,mid,h-(portrait?44:36),portrait?28:25,portrait?54:46);
}
function strip(c,items,mid,y,size,height){
  const gap=15;
  c.font='700 '+size+'px "Segoe UI",Arial,sans-serif';
  const widths=items.map(([text])=>Math.ceil(c.measureText(text).width)+gap*2);
  const width=widths.reduce((a,b)=>a+b,0);
  // Only condense long combinations (e.g. notice, large receipt and alert)
  // on the narrow stream. Keep the signs, people and stage at native size.
  c.save();
  c.translate(mid,0);
  c.scale(Math.min(1,(2*mid-24)/width),1);
  c.translate(-mid,0);
  let x=mid-width/2;
  tile(c,x,y-height/2+3,width,height,15,'#102f3166');
  tile(c,x,y-height/2,width,height,15,'#082e2cf2','#fffce783',1.5);
  for(const [i,[text,color]] of items.entries()){
    if(i)line(c,[[x,y-size*.44],[x,y+size*.44]],'#dcfadd66',1.5);
    words(c,text,x+widths[i]/2,y-1,size,color,widths[i]-gap,'center','"Segoe UI",Arial,sans-serif',700);
    x+=widths[i];
  }
  c.restore();
}

function receipt(c,l,b){
  const {profit,sold,required,won}=b.receipt;
  const w=754,x=l.width/2-w/2,y=l.height/2-310;
  tile(c,0,0,l.width,l.height,0,'#092e2e88');
  plate(c,x,y,w,620,cream,navy);
  for(let i=1;i<=37;i++)ellipse(c,x+18+i*19,y+618,6,4,navy);
  words(c,'P E N N Y B R I D G E   C O - O P',x+w/2,y+37,18,pine);
  words(c,b.ending||(won?'Open tomorrow':'Branch closed'),x+w/2,y+95,46,won?pine:red,w-60,'center',heavy);
  line(c,[[x+40,y+140],[x+w-40,y+140]],pine,2,[8,7]);
  const {gross=0,refunds=0,salvage=0,cost=0,credits=0,rent=0,fees=0}=b.receipt;
  const rows=[['Sales after refunds',coin(gross-refunds)],['Salvage and credits',coin(salvage+credits)],
    ['Stock, rent and tills',coin(-cost-rent-fees)],['Closing profit',coin(profit)],
    ['Items sold / target',sold+' / '+required],['Open notices',String(b.notices.length)]];
  for(const [i,[label,value]] of rows.entries()){
    words(c,label,x+48,y+183+i*47,28,ink,350,'left');
    words(c,value,x+w-48,y+183+i*47,28,ink,250,'right');
  }
  line(c,[[x+40,y+459],[x+w-40,y+459]],pine,2,[8,7]);
  const best=b.workers.find(p=>p.n===b.champion);
  if(best?.marks)words(c,'Top apron   #'+badge(best.n)+'   ·   '+best.marks+' marks',x+w/2,y+500,26,pine,w-50);
  if(b.rescue)words(c,b.rescue,x+w/2,y+542,23,pine,w-50);
  if(b.winners?.length)words(c,b.winners.length+' winning apron'+(b.winners.length===1?'':'s'),x+w/2,y+581,22,ink,w-50);
}
export function paintHud(c,l,b,phase,remaining){
  signs(c,l,b);people(c,l);
  if(phase==='ended')receipt(c,l,b);
  overlay(c,l,b,phase,remaining);
}
