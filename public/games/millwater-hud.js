const ink='#111f24', paper='#fffdf5', gold='#ffe1a1', alert='#ffad96', accent='#96dfcf';
const face='"Segoe UI", Arial, sans-serif';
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

function marker(d,a,x,y,h){
  const kind=a.eliminated?'×':a.parked?'Ⅱ':a.missing?'':a.bond?(a.paymentLate?'!':'$'):a.funded?'●':'…';
  d.box(a.missing||a.eliminated||a.paymentLate?'#ab382a':'#515a58',x-h/2,y-h/2,h,h,2);
  if(kind)d.text(kind,x,y,h*.77,a.funded?gold:paper,800,face,h-4);
  else symbol(d,a.missing,x,y,h*.74);
}

export function placeLabels(d,map,plots,names,focus,t,reduced){
  const {box,line,text}=d;
  for(const p of map.lots){
    const a=plots.get(p.n),active=p.n===focus;
    const {w:room,h:height}=p.labelBounds;
    const h=Math.min(height,Math.max(24,Math.min(32,p.unit*.16)));
    const y=p.tagY,selected=active||a.gold;
    const flagged=a.missing||a.eliminated||a.parked||a.bond||a.queued;
    const flag=flagged?h:0;
    // Keep the address and lit floors together even when 99 workshops share the valley.
    const size=Math.min(h-5,22,room<99?17:21);
    const addr=Math.round(size*(p.address.length===3?1.78:1.28))+7;
    const count=a.floors?Math.min(size*1.5+5,room-addr-flag):0;
    const name=names.get(p.n),budget=room*.92-addr-count-flag;
    const tag=name&&budget>59&&p.ch>=135?clip(name,Math.floor((budget-7)/(size*.46))):'';
    const tw=tag?Math.min(budget,tag.length*size*.46+9):0;
    const w=addr+count+flag+tw,left=p.x-w/2,top=y-h/2;
    const fill=selected?ink:paper;
    box(selected?gold:'#101a20e6',left,top,w,h,3);
    text(p.address,left+addr/2,y,size,fill,700,face,addr-5);
    if(tag){
      line(selected?'#111f2440':'#ffffff54',1,left+addr,y-h*.27,left+addr,y+h*.27);
      text(tag,left+addr+tw/2,y,size*.9,fill,600,face,tw-7);
    }
    if(count){
      const color=selected?ink:a.lit<a.floors?alert:gold;
      text(a.lit+'/'+a.floors,left+addr+tw+count/2,y,size*.9,color,700,face,count-4);
    }
    if(flagged)marker(d,a,left+w-h/2,y,h);
    if(active){
      // This small locator follows the roof without outlining a rectangular plot.
      const y0=p.y-p.ch*.29+(reduced?0:2.5*Math.sin(t*.005));
      line(ink,8,p.x-10,y0-7,p.x,y0,p.x+10,y0-7);
      line(gold,4,p.x-10,y0-7,p.x,y0,p.x+10,y0-7);
    }
    // A rooftop sheaf, bolt or road allows even a first-time owner to see the local affinity.
    if(a.affinity && (active||!a.business) && !a.job){
      const cx=p.x-p.cw*.31,cy=p.y-p.ch*.275;
      d.oval('#183c37',cx,cy,12);
      symbol(d,a.affinity,cx,cy,17);
    }
    if(a.job){
      const pct=Math.min(1,Math.max(0,(t-a.job.start)/Math.max(1,a.job.end-a.job.start)));
      box(ink,left,top-5,w,6,2);
      box(accent,left+1,top-4,Math.max(2,(w-2)*pct),4,1);
      if(p.ch>170 && room>135){
        const width=Math.min(room,a.job.cmd.length*9+14);
        box('#101a20e6',p.x-width/2,top-27,width,22,2);
        text(a.job.cmd,p.x,top-16,17,accent,650,face,width-8);
      }
    }
  }
}

function status(city,plots,phase,t){
  if(phase==='paused')return ['Paused',gold];
  if(city.ending)return [city.ending==='won'?'Tram running':'Last ferry',paper];
  if(!city.started)return ['Build a city',paper];
  if(city.checks?.length){
    const first=city.checks[0];
    return first.lit<first.target?['First check missed',alert]:['First check passed',gold];
  }
  const fault=city.seats.find(p=>p.missing);
  if(fault)return ['Ward '+fault.address[0]+' · '+serviceNames[fault.missing]+' low',alert];
  if(t<30000)return ['Build & supply',gold];
  if(t<240000){
    if(city.lit<city.target)return ['Raise more homes',gold];
    if(t>=120000&&city.spans<city.required)return ['Connect the tram',gold];
    return ['All homes lit',accent];
  }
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

function meter(d,x,y,width,value,total){
  if(!total)return;
  d.box('#ffffff52',x-width/2,y,width,3);
  d.box(value>=total?accent:gold,x-width/2,y,width*Math.min(1,value/total),3);
}

function commands(d,map,city){
  const {height:H,width:W,tall}=map,{box,text,line,shade}=d;
  const row=tall?94:72,y=H-row*.44;
  box(shade(H-row-12,H,'#08131b00','#08131bc9','#08131bf5'),0,H-row-12,W,row+12);
  if(city.ending){
    text(city.reason||'The run is complete',W/2,y,26,paper,600,face,W-80);
    return;
  }
  const choices=city.commands?.length?city.commands:['!build mill','!build works','!build depot','!build kiln','!me'];
  const units=choices.map(cmd=>cmd.length+4),total=units.reduce((sum,n)=>sum+n,0);
  const width=Math.min(W-45,total*(tall?16:17));
  let left=(W-width)/2;
  for(const [i,cmd] of choices.entries()){
    const w=width*units[i]/total;
    if(i)line('#fcfaea66',1.5,left,y-10,left,y+10);
    text(cmd,left+w*.5,y,tall?29:26,i===0?gold:paper,650,face,w-24);
    left+=w;
  }
}

function noticeboard(d,map,city,plots,names,help){
  const won=city.ending==='won',awards=city.awards||[];
  const seals=won?city.seats.filter(a=>a.gold).length:0;
  const title=city.ending?(won?'The first night tram':'The last ferry'):help?'Town ledger':'Millwater';
  const sub=city.ending?(won?'Homes supplied · Track complete'+(seals?' · Gold seals '+seals:''):'Departure missed'):
    help&&city.stakes==='charter'?'!bond · Pay 1 at 3:30 and 4:30 elapsed. !settle returns the terrace.':
    'Light two floors per business. Finish the night tram.';
  const x=map.width/2,y=map.hud.top.h+18,w=Math.min(982,map.width-76);
  const list=city.ending?awards.slice(0,3):[];
  const height=city.ending?list.length?191:122:155;
  d.box('#0b191fe8',x-w/2,y,w,height,4);
  d.box(gold,x-47,y,94,3);
  d.text(title,x,y+44,48,paper,600,'Georgia',w-48);
  d.text(sub,x,y+92,25,gold,600,face,w-50);
  for(const [i,a] of list.entries()){
    const span=(w-38)/list.length,cx=x+(i-(list.length-1)/2)*span;
    const name=names.get(a.n)||plots.get(a.n)?.address;
    d.text(a.title+(a.value?' · '+a.value:''),cx,y+134,21,accent,600,face,span-10);
    d.text(clip(name,22),cx,y+162,23,paper,700,face,span-10);
  }
  if(!city.ending){
    const hint=help?'!build mill    !floor 2    !upgrade    !works tram    !me':'Type !build mill or !join in chat';
    d.text(hint,x,y+128,23,accent,600,face,w-50);
  }
}

export function paintHud(d,map,city,plots,names,focus,phase,t,help){
  const {width:W,tall}=map,{box,text,shade}=d;
  const [state,color]=status(city,plots,phase,t);
  const h=map.hud.top.h,y=tall?42:32;
  box(shade(0,h,'#08131bf2','#08131bb8','#08131b00'),0,0,W,h);
  const span=Math.min(1330,W-18),mid=W/2;
  const x=f=>mid+span*f;
  text('Millwater',x(-.405),y,34,paper,700,'Georgia',span*.17);
  const owners=city.seats.length;
  const housing=city.target?city.lit+' / '+city.target+' lit':city.started?owners+(owners===1?' plot':' plots'):'1–99 builders';
  const survey=city.started&&t<120000;
  const track=survey?'Track in '+timer(120000-t):city.required?'Track  '+city.spans+' / '+city.required:'Tram survey';
  text(housing,x(-.21),y,27,paper,650,face,span*.163);
  text(state,x(.017),y,25,color,650,face,span*.248);
  text(track,x(.255),y,26,paper,650,face,span*.185);
  text(timer(360000-t),x(.431),y,33,gold,700,face,span*.118);
  meter(d,x(-.21),y+20,span*.127,city.lit,city.target);
  if(!survey)meter(d,x(.255),y+20,span*.127,city.spans,city.required);
  commands(d,map,city);
  if(help||!city.started||city.ending){
    noticeboard(d,map,city,plots,names,help);
    return;
  }
  const notice=context(city,focus,plots,names,t);
  if(notice){
    const caption=notice.join('   ·   '),w=Math.min(W-60,caption.length*12+42);
    box('#101a20e6',mid-w/2,y+29,w,34,3);
    text(caption,mid,y+46,22,paper,600,face,w-24);
  }
}
