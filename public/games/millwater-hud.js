const ink='#102631', gold='#ffdc8a', paper='#fff7d7', amber='#f7b440';
const clip=(v,n)=>{const a=Array.from(String(v||''));return a.length>n?a.slice(0,n-1).join('')+'…':a.join('')};
const timer=ms=>{const secs=Math.ceil(Math.max(0,ms)/1000);return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0')};
const serviceNames={bread:'Bread',access:'Access',bricks:'Bricks',power:'Power'};

function symbol(d,kind,x,y,h){
  d.local(x,y,h/20,()=>{
    if(kind==='power')d.bolt(0,0,1.12);
    else if(kind==='access'){
      d.poly('#fff0bb',-9,7,-4,-8,4,-8,9,7);
      for(const v of [-6,1])d.box('#745128',-1,v,2,4);
    }else if(kind==='bread')d.loaf(0,0,1);
    else d.box('#ffa86b',-7,-4,14,9,1);
  });
}

export function placeLabels(d,map,plots,names,focus,t,reduced){
  const {c,box,line,oval,poly,text}=d;
  for(const p of map.lots){
    const a=plots.get(p.n),active=p.n===focus;
    const size=Math.min(29,Math.max(20,p.unit*.148)),h=size+6;
    const flagged=!!(a.missing||a.eliminated||a.parked||a.bond||a.queued),w=Math.ceil(p.address.length*size*.65+17);
    const x=p.x-(flagged?h*.42:0),y=p.tagY;
    const colourSeal=active||a.gold;
    const color=colourSeal?gold:ink,edge=colourSeal?'#fffadd':'#ffffff28';
    if(active){
      box('#fff0a924',p.x-p.cw*.433,p.y-p.ch*.44,p.cw*.866,p.ch*.875,p.unit*.105);
      c.lineWidth=3;c.strokeStyle=gold;c.stroke();
    }
    if(a.job){
      const pct=Math.min(1,Math.max(0,(t-a.job.start)/Math.max(1,a.job.end-a.job.start)));
      const left=p.x-p.cw*.31,up=p.y-p.ch*.385;
      box('#152d35',left,up,p.cw*.62,9,4);
      box(amber,left+2,up+2,Math.max(3,(p.cw*.62-4)*pct),5,2);
      if(p.ch>168){
        box('#172e35ee',left,up+10,p.cw*.62,24,4);
        text(a.job.cmd.replace(/^!/,''),p.x,up+22,17,gold,700,'Arial',p.cw*.6);
      }
    }
    box('#26321d94',x-w/2,y-h/2+3,w,h,6);
    box(color,x-w/2,y-h/2,w,h,6);c.lineWidth=1.3;c.strokeStyle=edge;c.stroke();
    text(p.address,x,y+1,size,colourSeal?ink:paper,800);
    // A rooftop sheaf, bolt or road allows even a first-time owner to see the local affinity.
    if(a.affinity && (active||!a.business) && !a.job){
      const cx=p.x-p.cw*.32,cy=p.y-p.ch*.285;
      oval('#184538',cx,cy,13);symbol(d,a.affinity,cx,cy,18);
    }
    if(flagged){
      const cx=x+w/2+h*.51,kind=a.eliminated?'×':a.parked?'Ⅱ':a.missing?'':a.bond?(a.paymentLate?'!':'$'):a.funded?'coin':'wait';
      oval(ink,cx,y,h*.56);oval(a.missing||a.eliminated||a.paymentLate?'#c93931':'#6c5128',cx,y,h*.48);
      if(kind==='coin'){
        oval(gold,cx,y,h*.32);
        line('#98641c',3,cx,y-h*.17,cx,y+h*.17);
      }else if(kind==='wait'){
        const a=h*.22,b=h*.29;
        poly(paper,cx-a,y-b,cx+a,y-b,cx,y);
        poly(paper,cx-a,y+b,cx+a,y+b,cx,y);
      }else if(kind)text(kind,cx,y+1,size-2,paper);
      else symbol(d,a.missing,cx,y,h*.73);
    }
    const name=names.get(p.n);
    if(name&&(active||p.ch>170)){
      const label=clip(name,Math.floor((p.cw-20)/11)),th=p.ch>170?23:20,tw=Math.min(p.cw-10,Math.max(54,label.length*11+17));
      const y0=p.ch>170?y+h*.52+th*.5+1:p.y-p.ch*.34;
      box(active?'#ffe6a8':'#11303beb',p.x-tw/2,y0-th*.5,tw,th,5);
      text(label,p.x,y0+1,th-4,active?ink:paper,700,'Arial',tw-10);
    }
  }
}

function rail(d,W,y,w,h){
  const {c,box,oval,shade,line}=d;
  const x=(W-w)/2;
  box('#061f2ab8',x,y+4,w,h,12);
  box(shade(y,y+h,'#223d43','#102931'),x,y,w,h,12);
  c.strokeStyle='#cb9954';c.lineWidth=1.6;c.stroke();
  line('#fae2a380',1.5,x+13,y+4,x+w-13,y+4);
  for(const side of [x+12,x+w-12])for(const ty of [y+12,y+h-12]){
    oval('#715230',side,ty+1,2.6);oval(gold,side,ty,2.3);
  }
}

function status(city,plots,phase,t){
  if(phase==='paused')return ['Paused',gold];
  if(city.ending)return [city.ending==='won'?'Tram running':'Last ferry',paper];
  if(!city.started)return ['Build a city',paper];
  if(city.checks?.length){
    const first=city.checks[0];
    return first.lit<first.target?['First check missed','#ffa083']:['First check passed',gold];
  }
  const fault=city.seats.find(p=>p.missing);
  if(fault)return ['Ward '+fault.address[0]+' · '+serviceNames[fault.missing]+' low','#ffa083'];
  if(t<30000)return ['Build & supply',gold];
  if(t<240000)return city.lit<city.target?['Raise more homes',gold]:['All homes lit','#94efd8'];
  if(t<300000)return ['Peak in '+timer(300000-t),gold];
  return ['Check in '+timer(345000-t),gold];
}

function context(city,focus,plots,names,t){
  const p=plots.get(focus),e=city.events?.findLast(ev=>t-ev.t>=0 && t-ev.t<3600 && ev.text&&ev.kind!=='grant');
  if(p){
    if(p.bond&&p.paymentLate&&t>=270000&&t<315000)
      return [p.address+'   '+clip(names.get(focus),20),'Repay or !settle in '+timer(315000-t)];
    const job=p.job?.cmd||p.queued;
    const what=p.eliminated?'Charter lost':(job?job+(p.job?' · '+timer(p.job.end-t):p.funded?' · funded':' · waiting for credits'):
      p.missing?'Needs '+serviceNames[p.missing].toLowerCase():p.business?[p.business,p.mode,p.lit+'/'+p.floors+' lit'].filter(Boolean).join(' · '):'Choose a workshop');
    return [p.address+'   '+clip(names.get(focus),22),what];
  }
  if(!e&&t>=270000&&t<315000&&city.seats.some(p=>p.bond&&p.paymentLate))
    return ['Red ! on a loan','Repay or !settle in '+timer(315000-t)];
  if(e){
    const owner=plots.get(e.n);
    const caption=owner&&e.text.startsWith(owner.address+' · ')?e.text.slice(owner.address.length+3):e.text;
    return [owner?owner.address+'   '+clip(names.get(e.n),16):'Town notice',caption];
  }
  return null;
}

export function paintHud(d,map,city,plots,names,focus,phase,t,help){
  const {width:W,height:H,tall}=map,{text,box,shade,line}=d;
  const active=city.started&&!city.ending;
  const bar=tall?82:55,topWidth=tall?1044:1440;
  box(shade(0,bar+33,'#001521a1','#00152100'),0,0,W,bar+33);
  rail(d,W,9,topWidth,bar);
  const y=10+bar*.5;
  const x=v=>W*.5+v*topWidth;
  for(const frac of [-.295,-.104,.108,.332])line('#d1b57870',1.6,x(frac),y-bar*.27,x(frac),y+bar*.27);
  d.wheel(x(-.459),y,16);
  text('Millwater',x(-.383),y+1,tall?29:33,gold,700,'Georgia',topWidth*.128);
  text(city.target?city.lit+' / '+city.target+' lit':city.started?city.seats.length+' plots':'1–99 builders',x(-.20),y+1,tall?28:27,paper,750,'Arial',topWidth*.173);
  const [s,colour]=status(city,plots,phase,t);
  text(s,x(0),y+1,25,colour,700,'Arial',topWidth*.19);
  text(city.started&&t<120000?'Track in '+timer(120000-t):city.required?'Track  '+city.spans+' / '+city.required:'Tram survey',x(.22),y+1,25,paper,700,'Arial',topWidth*.195);
  text(timer(360000-t),x(.41),y+1,31,gold,700,'monospace');

  const row=tall?72:51;
  const cmds=(Array.isArray(city.commands)&&city.commands.length?city.commands:['!build mill','!build works','!build depot','!build kiln','!me']).slice(0,6);
  const width=tall?1035:Math.max(880,Math.min(1640,cmds.join('').length*16+cmds.length*64));
  const cy=H-10-row/2;
  rail(d,W,cy-row/2,width,row);
  if(city.ending){
    text(city.reason||'The run is complete',W*.5,cy+1,26,paper,750,'Arial',width-60);
  }else{
    const units=cmds.map(cmd=>cmd.length+3),denom=units.reduce((a,b)=>a+b,0);
    let start=(W-width)/2+13;
    for(const [i,cmd] of cmds.entries()){
      const dx=(width-26)*units[i]/denom;
      text(cmd,start+dx*.5,cy+1,tall?25:24,i===0?gold:paper,700,'monospace',dx-17);
      start+=dx;
      if(i<cmds.length-1)line('#f5d99f70',1.5,start,cy-12,start,cy+12);
    }
  }

  const notice=active?context(city,focus,plots,names,t):null;
  if(notice && !help){
    const w=Math.max(215,Math.min(W*.8,notice.join('').length*12+50));
    box('#102731f6',(W-w)/2,bar+13,w,32,6);
    text(notice.join('   ·   '),W/2,bar+30,21,paper,700,'Arial',w-20);
  }

  if(help||!city.started||city.ending){
    const won=city.ending==='won',awards=city.awards||[];
    const seals=won?city.seats.filter(a=>a.gold).length:0;
    const title=city.ending?(won?'The first night tram':'The last ferry'):help?'Town ledger':'Millwater';
    const sub=city.ending?(won?'Homes supplied · Track complete'+(seals?' · Gold seals '+seals:''):city.reason||'Service missed'):
      help&&city.stakes==='charter'?'!bond · Pay 1 at 3:30 and 4:30 elapsed. !settle returns the terrace.':
      'Light two floors per business. Finish the night tram.';
    const extra=city.ending?awards.slice(0,3).map(a=>{
      const name=clip(names.get(a.n)||plots.get(a.n)?.address||'',awards.length>2?10:16);
      return a.title+(a.value?' '+a.value:'')+' · '+name;
    }).join('    '):
      help?'!build mill    !floor 2    !upgrade    !works tram    !me':'Type !build mill or !join in chat';
    const w=Math.min(940,W-84),y0=city.ending?H*.36:H*.42;
    rail(d,W,y0,w,extra?165:131);
    text(title,W*.5,y0+44,51,gold,700,'Georgia',w-60);
    text(sub,W*.5,y0+94,28,paper,750,'Arial',w-62);
    if(extra)text(extra,W*.5,y0+134,25,'#a7eee1',700,'Arial',w-56);
  }
}
