import {centre,pad} from './ferry-hungry-layout.js';
import {ink,cream,gold,mint,hot,trim,tint,at,fill,oval,rect,line,path,label,shade,light,food} from './ferry-hungry-paint.js';

const deep='#0a1928',warm='#ff9754';
const left=(at,t)=>Math.max(0,Math.ceil((at-t)/1000));
const timer=(at,t)=>left(at,t)+'s';
const title=s=>s[0].toUpperCase()+s.slice(1);
const units=(n,s,plural=s+'s')=>n+' '+(n===1?s:plural);
const dishes={'fried rice':['egg','rice'],'egg noodles':['egg','noodles'],'prawn rice':['prawn','rice']};

function header(c,map,f,t){
  const {width:w,tall,top:{h}}=map;
  const m=f.manifest;
  rect(c,0,0,w,h,0,shade(c,0,h,'#193b49',ink,deep));
  line(c,'#ec9c44',4,0,h-2,w,h-2);
  const x=tall?50:64,y=tall?35:40;
  oval(c,x,y,29,29,'#fa9a38','#ffda71',3);
  label(c,pad(f.boat),x,y,32,deep,49);
  const boat=['Breakfast','Market ferry','Last boat'][f.boat-1];
  label(c,boat,x+153,y,41,cream,212);
  const actual=map.solo&&m.real<2,success=m.real>=2&&m.served>=m.target;
  const served=actual?m.real:m.served,target=actual?2:success?m.gold:m.target;
  const mx=tall?534:591;
  const unit=actual?'meals':success?'gold':'aboard';
  const progress=f.started?served+' / '+target+' '+unit:'Waiting for cooks';
  label(c,progress,mx,y-2,42,success?gold:cream,tall?331:395);
  const bar=tall?328:377;
  rect(c,mx-bar/2,y+24,bar,6,3,'#3a5660');
  if(served)rect(c,mx-bar/2,y+24,bar*Math.min(1,served/target),6,3,success?gold:mint);
  if(f.started&&!m.locked)label(c,'~',mx-bar/2-16,y,32,gold,26);
  const [a,b]=dishes[f.special];
  const cx=tall?489:1220,cy=tall?87:40;
  const stock=Math.max(0,m.stock-m.boxes);
  const boxes=actual&&m.boxes?'+'+m.boxes+' box':stock+' box'+(stock===1?'':'es')+' left';
  food(c,a,cx-299,cy,tall?.89:1.08);
  label(c,'+',cx-256,cy,34,gold,33);
  food(c,b,cx-211,cy,tall?.89:1.08);
  label(c,title(f.special),cx-63,cy,tall?32:39,gold,209);
  line(c,'#749296',2,cx+67,cy-14,cx+67,cy+14);
  label(c,boxes,cx+205,cy,33,cream,219);
  const secs=left(f.departAt,t),urgent=secs<=13&&!f.ending;
  const color=urgent?hot:mint;
  label(c,'SAILS',w-219,y,29,color,95);
  label(c,Math.floor(secs/60)+':'+pad(secs%60),w-94,y-1,49,color,139);
}

function footer(c,map,f,phase){
  const {bottom:{y,w,h,orders},tall}=map;
  rect(c,0,y,w,h,0,shade(c,y,h,'#173847',ink,deep));
  line(c,'#52b8b3',4,0,y+2,w,y+2);
  if(f.ending){
    const history=f.history.map(b=>['Breakfast','Market','Last'][b.boat-1]+'  '+b.served+'/'+b.target+(b.golden?'  GOLD':b.success?'  FED':'  MISSED'));
    const summary=history.length?history.join('     ·     '):f.reason;
    label(c,summary,w/2,y+h*.53,tall?31:38,cream,w-56);
    return;
  }
  const actors=f.actions||[];
  for(const [i,area] of orders.entries()){
    const x=area.x+area.w*.5,cmd=area.cmd;
    const to=/^!pass (\d+)/.exec(cmd),seat=to&&f.seats.find(s=>s.n===+to[1]);
    const description=seat?.pan?.rush?'Save '+seat.pan.ingredient:seat&&f.seats.some(s=>s.n===f.focus&&
      dishes[f.special].every(kind=>[seat.pan?.ingredient,s.pan?.ingredient].includes(kind)))?'Try special':
      actors.find(a=>a.cmd===cmd)?.label||'';
    if(i)line(c,'#4e747e',2,area.x-4,y+17,area.x-4,y+h-14);
    const action=phase==='paused'?'Paused':description;
    const color=seat?.pan?.rush?hot:gold;
    if(tall){
      label(c,cmd,x,y+39,40,color,area.w-20);
      label(c,action,x,y+85,31,cream,area.w-20,700);
    }else{
      label(c,cmd,x-Math.min(142,area.w*.226),y+44,42,color,area.w*.499);
      label(c,action,x+Math.min(156,area.w*.246),y+44,31,cream,area.w*.449,700);
    }
  }
}

function status(s,flight,t,compact){
  const pan=s.pan;
  if(s.eliminated)return ['Closed',hot];
  if(flight){
    const partner=flight.cooks.find(n=>n!==s.n);
    const dest=partner?'↔'+pad(partner):'Pantry';
    return [compact?dest:dest+'  ·  '+timer(flight.dueAt,t),mint];
  }
  if(pan?.burnAt!=null)return ['! '+timer(pan.burnAt,t),hot];
  if(s.parked)return ['Away',cream];
  if(s.feedback&&!s.feedback.ok)return [compact?'Retry':s.feedback.text,hot];
  if(pan?.phase==='prep')return [timer(pan.readyAt,t),gold];
  if(pan?.held)return ['Held',gold];
  if(s.feedback?.ok)return [s.feedback.text,mint];
  if(s.scorches)return ['Scorch',warm];
  return ['',cream];
}

function shutter(c,p){
  const {x,y,w,h}=p;
  if(p.mode==='stall'){
    const h0=h*.58;
    for(let j=0;j<9;j++){
      const top=y-h*.367+j*h0/9;
      rect(c,x-w*.39,top,w*.78,h0/9-1,1,shade(c,top,h0/9,'#829290','#3a4651'));
    }
    label(c,'CLOSED',x,y-h*.07,Math.min(42,h*.17),cream,w*.6);
  }else{
    const b=p.foodBounds;
    for(let i=0;i<6;i++)rect(c,b.x,b.y+i*b.h/6,b.w,b.h/6-1,2,'#667581');
    line(c,hot,3,b.x+3,b.y+3,b.x+b.w-3,b.y+b.h-3);
  }
}

function sign(c,p,s,f,flight,name,t,still){
  const {x,y,w,h,labelBounds:b,heatBounds:a,mode,bank}=p;
  const address=pad(s.n)+(s.pan?.ambiguous?s.pan.serial:'');
  const urgent=s.pan?.burnAt!=null&&!flight;
  const focus=s.n===f.focus,lit=s.pulseAt!=null&&t-s.pulseAt<6000;
  const linked=!!flight,choice=f.commands.some(cmd=>cmd.split(' ')[1]===address);
  const rim=urgent?hot:focus||lit?gold:linked||choice?mint:null;
  const normal=mode==='stall';
  const dark=urgent?'#651f25':linked?'#0c4447':deep;
  if(s.eliminated)shutter(c,p);
  if(rim){
    const inset=normal?6:1;
    rect(c,x-w/2+inset,y-h/2+inset,w-inset*2,h-inset*2,normal?13:7,null,rim,
      lit&&!still?4+Math.sin(t/200)*1.6:normal?5:3);
    if(urgent){
      light(c,p.pan.x,p.pan.y,Math.min(w,h)*.47,'#ff1f1517');
      for(const side of [-1,1]){
        const u=x+side*(w/2-inset);
        path(c,hot,null,1,u,y-h*.23,u-side*9,y-h*.1,u-side*5,y,u-side*10,y+h*.12,u,y+h*.23);
      }
    }
  }
  const id=centre(b),info=centre(a),[detail,color]=status(s,flight,t,!normal);
  if(normal){
    rect(c,x-w*.453,a.y+1,w*.906,a.h-1,Math.min(12,h*.05),dark,rim||trim(bank),2);
    rect(c,b.x+w*.02,b.y+2,b.w-w*.018,b.h-3,Math.min(9,h*.05),rim||tint(bank));
  }
  // A carrier can cross other compact stations. Keep their numbers readable over the tray.
  if(!normal&&f.flights.length){
    c.fillStyle=dark;
    c.fillRect(b.x+1,b.y+1,b.w-2,b.h-2);
  }
  label(c,address,id.x,id.y,p.font,normal&&rim?deep:rim||cream,b.w*(normal?.86:.96));
  if(normal){
    const size=Math.min(40,a.h*.7);
    let value=detail||name||'';
    if(!detail&&name){
      c.font='800 '+size+'px "Segoe UI",Arial,sans-serif';
      const chars=Array.from(name);
      while(chars.length>3&&c.measureText(chars.join('')).width>a.w-4)chars.pop();
      if(chars.length<Array.from(name).length)value=chars.slice(0,-1).join('')+'…';
    }
    if(!value||value===pad(s.n))value=s.pan?title(s.pan.ingredient):'Ready';
    label(c,value,info.x,info.y,size,color,a.w-3,800);
  }else if(detail)label(c,detail,info.x,info.y,Math.min(28,a.h*1.14),color,a.w,800);
}

function hazard(f){
  return f.seats.filter(s=>s.pan?.burnAt!=null&&!s.pan.reservationId)
    .sort((a,b)=>a.pan.burnAt-b.pan.burnAt)[0];
}
export function honourCards(ending){
  const rows=[];
  if(!ending?.honours||ending.reason==='stopped')return rows;
  for(const [key,heading] of [['rescues','Rescues'],['tips','Top tips'],['partners','Most partners']]){
    const winners=ending.honours[key]||[];
    for(let i=0;i<winners.length;i+=7)rows.push(heading+'  ·  '+winners.slice(i,i+7).map(pad).join(' + '));
  }
  return rows;
}

function ticket(f,phase,names,flight,t,award){
  const cooked=f.events.findLast(e=>e.kind==='dish'&&e.rescues?.length)||f.events.findLast(e=>e.kind==='dish');
  const who=f.scoreFor??f.locator?.n;
  const seat=f.seats.find(s=>s.n===who);
  const danger=hazard(f),focus=f.seats.find(s=>s.n===f.focus);
  if(f.ending){
    const {reason,win}=f.ending;
    return [reason==='stopped'?'Shift stopped':win?'Shift won':'Shift lost',
      award||(reason==='stopped'?'Kitchen closed':f.reason),win?mint:cream];
  }
  if(phase==='paused')return ['Paused','The kitchen clock is stopped',cream];
  if(!f.started)return ['Breakfast is open','Claim a stove in chat',gold];
  if(f.showHelp)return ['Cook, then pass or finish','Hold covers a pan  ·  Cool stops a rush',mint];
  if(seat)return [pad(who)+'  ·  '+(names.get(who)||title(seat.bank)),!f.scoreFor&&flight?.cooks.includes(who)?
    flight.dish+'  ·  '+timer(flight.dueAt,t):units(seat.tips,'tip')+'  ·  '+units(seat.rescues,'save')+'  ·  '+units(seat.scorches,'scorch','scorches'),gold];
  if(danger)return [focus?.pan?pad(focus.n)+'  ·  '+title(focus.pan.ingredient):'Rush at '+pad(danger.n),
    pad(danger.n)+' burns in '+timer(danger.pan.burnAt,t)+'  ·  '+title(danger.pan.ingredient),hot];
  if(flight)return [flight.cooks.map(pad).join('   →   ')+(flight.cooks.length===1?'   →   Pantry':''),
    title(flight.dish)+' in flight  ·  '+timer(flight.dueAt,t),gold];
  if(cooked){
    const subtitle=cooked.spare!=null&&cooked.rescues?.length?Math.floor(cooked.spare/1000)+'s to spare':
      f.seats.length===1&&f.manifest.real===1?'One more meal needed':cooked.box?'Bonus box':cooked.cooks.length+' served';
    return [cooked.cooks.map(pad).join('  +  ')+'   ·   '+title(cooked.dish),subtitle,mint];
  }
  const bad=f.seats.find(s=>s.feedback&&!s.feedback.ok);
  if(bad)return ['Stove '+pad(bad.n),bad.feedback.text,hot];
  if(f.history.length===2&&f.history.every(b=>!b.success))return ['Last chance for gold','Team win out of reach',gold];
  if(focus?.pan)return [pad(focus.n)+'  ·  '+title(focus.pan.ingredient)+' '+(focus.pan.phase==='open'?'ready':focus.pan.phase),
    f.seats.length===1?'Pantry serves one meal':'Pair up for two bowls or finish solo',gold];
  return [f.seats.length===1?'Serve two real meals':'Feed the last ferry + one earlier boat',
    f.menu.map(title).join('   ·   '),mint];
}

function pierMark(c,x,y,west){
  at(c,x,y,.9,()=>{
    oval(c,0,0,18,18,west?'#0b685f':'#bb442c',ink,2);
    if(west){
      oval(c,0,-8,3,3,null,cream,2.7);
      line(c,cream,3,0,-5,0,11);
      line(c,cream,3,-6,-2,6,-2);
      line(c,cream,3,-11,4,-8,8,0,11,8,8,11,4);
    }else{
      oval(c,0,-4,6,7,gold,ink,1.7);
      rect(c,-11,0,22,6,2,cream);
      line(c,cream,2,-9,10,-4,8,2,10,8,8);
    }
  });
}

function waterSign(c,map,f,names,phase,flight,t,award){
  const {width:w,water,tall}=map;
  const [headline,sub,color]=ticket(f,phase,names,flight,t,award);
  pierMark(c,24,water.y+17,true);
  pierMark(c,24,water.y+water.h-17,false);
  const x=tall?700:923,y=water.y+water.h/2-(tall?24:0),sw=tall?662:761;
  // Punched paper ferry ticket over the channel.
  rect(c,x-sw/2,y-55,sw,119,14,'#05293299');
  rect(c,x-sw/2,y-60,sw,119,14,'#0b2433',color,3);
  for(const side of [-1,1]){
    const u=x+side*(sw/2-23);
    for(let i=-3;i<=3;i++)oval(c,u,y+i*13,3,3,'#51727a');
  }
  label(c,headline,x,y-23,42,color,sw-78);
  label(c,sub,x,y+24,tall?32:34,cream,sw-73,700);
  if(flight){
    const u=Math.min(1,Math.max(0,(t-flight.committedAt)/flight.duration));
    rect(c,x-sw*.405,y+49,sw*.81*u,5,3,color);
  }
  const route=f.route;
  const west='West '+route.west/1000+'s',east='East '+route.east/1000+'s',cross='Cross '+route.cross/1000+'s';
  const eta='Pantry '+route.pantry/1000+'s';
  const warning=f.forecast&&(f.forecast.kind==='bridge'?'Bridge lifts':'Galley turns '+f.forecast.kind)+' in '+timer(f.forecast.at,t);
  const line1=warning||(map.solo?'One bowl per finish':west+'   ·   '+east);
  const line2=map.solo?eta:cross+'   ·   '+eta;
  if(tall){
    const y=water.y+water.h-36;
    rect(c,25,y-26,w-50,52,12,'#0b2433de');
    label(c,line1,282,y,32,warning?gold:cream,460);
    label(c,line2,w-280,y,32,mint,458);
  }else{
    const x=w-293;
    rect(c,x-241,y-47,482,96,13,'#0a2734dc');
    label(c,line1,x,y-19,31,warning?gold:cream,445);
    label(c,line2,x,y+20,30,mint,445);
  }
}

function carrier(c,map,flight,t,still){
  const a=flight.from.pan,b=flight.to.pan||flight.to,d=map.hatch;
  const progress=Math.min(1,Math.max(0,(t-flight.committedAt)/flight.duration));
  const control=(from,to)=>({x:(from.x+to.x)*.5,y:Math.max(map.top.h+22,Math.min(from.y,to.y)-82)});
  const point=(from,to,u)=>{
    const k=control(from,to);
    return {x:from.x*(1-u)**2+2*k.x*u*(1-u)+to.x*u*u,y:from.y*(1-u)**2+2*k.y*u*(1-u)+to.y*u*u};
  };
  c.save();
  c.beginPath();c.moveTo(a.x,a.y);
  for(const [from,to] of [[a,b],[b,d]]){
    const k=control(from,to);
    c.quadraticCurveTo(k.x,k.y,to.x,to.y);
  }
  fill(c,null,'#062134aa',7);
  c.setLineDash([9,11]);c.lineDashOffset=still?0:-t/31;
  fill(c,null,gold,3.6);
  c.restore();
  if(still)return;
  const p=progress<.6?point(a,b,progress/.6):point(b,d,(progress-.6)/.4);
  at(c,p.x,p.y,map.stoves.length>50?.67:1,()=>{
    light(c,0,1,71,'#ffd349c6');
    oval(c,0,8,45,16,ink,gold,4);
    if(progress<.6)food(c,flight.from.ingredient||dishes[flight.dish][0],0,-9,1.22);
    else for(const side of flight.cooks.length>1?[-1,1]:[0])food(c,flight.dish==='egg noodles'?'noodles':'rice',side*20,-7,.85);
  });
}

export function drawHud(c,map,view,t,still,award){
  const {ferry:f,crew=[]}=view.scene;
  const names=new Map(crew.map(p=>[p.number,p.label||p.name]));
  const seats=new Map(f.seats.map(s=>[s.n,s]));
  const flights=new Map(map.paths.flatMap(p=>p.cooks.map(n=>[n,p])));
  const risk=p=>Math.min(...p.cooks.map(n=>seats.get(n).pan?.burnAt??Infinity));
  const paths=map.paths.slice().sort((a,b)=>risk(a)-risk(b)||a.committedAt-b.committedAt||a.id-b.id);
  const focal=flights.get(f.locator?.n)||paths[0];
  if(focal)carrier(c,map,focal,t,still);
  const receipt=f.events.findLast(e=>e.kind==='dish'&&t-e.at<1300);
  if(receipt&&!still){
    const u=(t-receipt.at)/1300;
    c.save();c.globalAlpha=Math.min(1,3*(1-u));
    const x=map.hatch.x+51,y=map.hatch.y-1-Math.sin(Math.PI*u)*33;
    light(c,x,y,67,'#ffed75ec');
    for(const side of receipt.cooks.length>1?[-1,1]:[0]){
      food(c,receipt.dish==='egg noodles'?'noodles':'rice',x+side*25,y,1);
    }
    c.restore();
  }
  for(const p of map.stoves)sign(c,p,seats.get(p.n),f,flights.get(p.n),names.get(p.n),t,still);
  waterSign(c,map,f,names,view.phase,focal,t,award);
  header(c,map,f,t);footer(c,map,f,view.phase);
}
