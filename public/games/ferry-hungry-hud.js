import {centre,pad} from './ferry-hungry-layout.js';
import {ink,cream,gold,mint,hot,trim,at,fill,oval,rect,line,path,label,shade,light,food} from './ferry-hungry-paint.js';
import {sprite} from './ferry-hungry-models.js';

const deep='#151021',warm='#ffa277';
const left=(at,t)=>Math.max(0,Math.ceil((at-t)/1000));
const timer=(at,t)=>left(at,t)+'s';
const title=s=>s[0].toUpperCase()+s.slice(1);
const units=(n,s,plural=s+'s')=>n+' '+(n===1?s:plural);
const dishes={'fried rice':['egg','rice'],'egg noodles':['egg','noodles'],'prawn rice':['prawn','rice']};
const stages=['Breakfast','Market ferry','Last boat'];

function header(c,map,f,t){
  const {width:w,tall,top:{h}}=map;
  const m=f.manifest;
  rect(c,0,0,w,h+17,0,shade(c,0,h+17,'#100d21f7','#110e22cc','#110e2200'));
  const y=tall?33:31,px=tall?158:w*.13;
  label(c,pad(f.boat)+'   '+stages[f.boat-1],px,y,32,cream,tall?277:318,720);
  const actual=map.solo&&m.real<2,success=m.real>=2&&m.served>=m.target;
  const served=actual?m.real:m.served,target=actual?2:success?m.gold:m.target;
  const unit=actual?'meals':success?'gold':'aboard';
  const progress=f.started?(m.locked?'':'~ ')+served+' / '+target+' '+unit:'Waiting for cooks';
  const mx=tall?524:w*.347;
  label(c,progress,mx,y,30,success?gold:cream,tall?328:348);
  const bar=278;
  if(f.started){
    rect(c,mx-bar*.5,y+20,bar,4,0,'#ffffff33');
    if(served)rect(c,mx-bar*.5,y+20,bar*Math.min(1,served/target),4,0,success?gold:mint);
  }
  const [a,b]=dishes[f.special],cx=tall?w*.5:w*.627,cy=tall?83:y;
  const stock=Math.max(0,m.stock-m.boxes);
  const boxes=actual&&m.boxes?'+'+m.boxes+' box':stock+' box'+(stock===1?'':'es')+' left';
  food(c,a,cx-236,cy,.9);
  label(c,'+',cx-196,cy,22,cream,23);
  food(c,b,cx-158,cy,.9);
  label(c,title(f.special),cx-27,cy,27,gold,194);
  label(c,'·  '+boxes,cx+173,cy,23,cream,172,630);
  const secs=left(f.departAt,t),color=secs<=13&&!f.ending?hot:cream;
  const tx=tall?w-147:w*.885;
  label(c,'SAILS',tx-54,y,20,color,89,720);
  label(c,Math.floor(secs/60)+':'+pad(secs%60),tx+49,y,39,color,111);
}

function footer(c,map,f,phase){
  const {bottom:{y,w,h,orders},tall}=map;
  rect(c,0,y-18,w,h+18,0,shade(c,y-18,h+18,'#100e2000','#0f0d1fe8','#0d0d19'));
  if(f.ending){
    const history=f.history.map(b=>['Breakfast','Market','Last'][b.boat-1]+'  '+b.served+'/'+b.target+(b.golden?'  GOLD':b.success?'  FED':'  MISSED'));
    label(c,history.join('     ·     ')||f.reason,w/2,y+h*.55,tall?25:31,cream,w-56);
    return;
  }
  const actors=f.actions||[];
  for(const [i,area] of orders.entries()){
    const x=area.x+area.w*.5,cmd=area.cmd;
    const to=/^!pass (\d+)/.exec(cmd),seat=to&&f.seats.find(s=>s.n===+to[1]);
    const description=seat?.pan?.rush?'Save '+seat.pan.ingredient:seat&&f.seats.some(s=>s.n===f.focus&&
      dishes[f.special].every(kind=>[seat.pan?.ingredient,s.pan?.ingredient].includes(kind)))?'Try special':
      actors.find(a=>a.cmd===cmd)?.label||'';
    const action=phase==='paused'?'Paused':description;
    const color=seat?.pan?.rush?hot:gold;
    if(tall){
      label(c,cmd,x,y+37,32,color,area.w-20);
      label(c,action,x,y+72,23,cream,area.w-20,600);
    }else{
      const offset=action?Math.min(138,action.length*6.6+15):0;
      label(c,cmd,x-offset,y+40,30,color,area.w*.55);
      label(c,action,x+Math.min(138,cmd.length*8.5+17),y+41,23,cream,area.w*.415,620);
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


function sign(c,p,s,f,flight,name,t,still){
  const {labelBounds:b,heatBounds:a,mode,bank}=p;
  const address=pad(s.n)+(s.pan?.ambiguous?s.pan.serial:'');
  const urgent=s.pan?.burnAt!=null&&!flight;
  const focus=s.n===f.focus||s.n===f.locator?.n,lit=s.pulseAt!=null&&t-s.pulseAt<6000;
  const mark=urgent?hot:focus||lit?gold:flight?mint:trim(bank);
  const normal=mode==='counter';
  const id=centre(b),info=centre(a),[detail,color]=status(s,flight,t,!normal);
  const size=Math.min(33,Math.max(19,b.h*.76));
  const showName=name&&normal&&p.w>=128;
  const field=detail||(s.pan?title(s.pan.ingredient):'');
  if(urgent||focus||lit){
    const x=p.x-p.w*.13;
    const y=p.bounds.y+6+(still?0:Math.sin(t*.006)*3);
    light(c,x,y,29,urgent?'#ff321b6b':'#ffcd513d');
    path(c,mark,ink,2,x-11,y-7,x+11,y-7,x,y+5);
  }
  if(showName){
    const tw=Math.min(p.w*.914,name.length*11+17),ty=b.y-11;
    rect(c,p.x-tw/2,ty-11,tw,21,2,'#140f20e8');
    label(c,name,p.x,ty,17,cream,tw-7,700);
  }
  const bg=urgent?'#661c2dec':s.eliminated?'#141223e6':'#120e1adf';
  const meter=s.pan?.phase==='prep'||flight;
  const width=field?a.x+a.w-b.x:b.w;
  rect(c,b.x,b.y,width,b.h,2,bg);
  rect(c,b.x,b.y,3,b.h,0,mark);
  label(c,address,id.x,id.y,size,mark,b.w*.86);
  if(field)label(c,field,info.x,info.y,Math.min(22,b.h*.62),color,a.w-5,710);
  if(meter){
    const pct=flight?(t-flight.committedAt)/flight.duration:1-(s.pan.readyAt-t)/8000;
    rect(c,b.x,b.y+b.h-3,width*Math.max(0,Math.min(pct,1)),3,0,mark);
  }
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


function channel(c,map,f,names,phase,flight,t,award,still){
  const {width:w,water,tall}=map;
  const [headline,sub,color]=ticket(f,phase,names,flight,t,award);
  const x=w*(tall ? 0.461:.45),y=water.y+water.h*.46,sw=w*(tall ? 0.369:.362);
  const route=f.route;
  const warning=f.forecast&&(f.forecast.kind==='bridge'?'Bridge lifts':'Galley turns '+f.forecast.kind)+' in '+timer(f.forecast.at,t);
  const routes=(map.solo?'One meal per finish':'West '+route.west/1000+'s  ·  East '+route.east/1000+'s  ·  Cross '+route.cross/1000+'s')+'  ·  Pantry '+route.pantry/1000+'s';
  const panel=(cx,cy,width,height)=>{
    rect(c,cx-width/2,cy-height*.5,width,height,3,shade(c,cy-height*.5,height,'#11102bad','#101126e3','#14112cbb'));
    line(c,'#ffd08694',1.4,cx-width*.45,cy-height*.5,cx+width*.45,cy-height*.5);
  };
  panel(x,y,sw,tall?96:104);
  label(c,headline,x,y-19,tall?25:31,color,sw-18,800);
  label(c,sub,x,y+19,tall?21:24,cream,sw-15,650);
  if(flight){
    const u=Math.max(0,Math.min(1,(t-flight.committedAt)/flight.duration));
    rect(c,x-sw*.44,y+43,sw*.88*u,3,0,color);
  }
  if(!f.ending){
    const sy=tall?water.y+water.h-25:y+68;
    const width=tall?738:Math.min(sw,500);
    rect(c,x-width*.5,sy-15,width,30,0,'#0a1128d9');
    label(c,warning||routes,x,sy,tall?23:20,warning?gold:cream,width-9,655);
  }
  const g=f.guest;
  if(!g)return;
  const gx=w*(tall ? 0.865:.84),gw=w*(tall ? 0.259:.254);
  const size=Math.min(166,water.h*.814);
  const cx=gx-gw*.5-size*.29;
  const happy=f.events.findLast(e=>e.guestId===g.id&&e.fans?.length&&t-e.at<2600);
  const bounce=still?0:happy?Math.abs(Math.sin(t*.01))*10:2*Math.sin(t*.004);
  const skiff=tall?129:201;
  const bob=still?0:3*Math.sin(t*.0026+.94);
  const base=y+size*.43+bob;
  sprite(c,'cook',12+g.id,cx,base-bounce,size*.583,size*.91);
  sprite(c,'kit',10,cx+skiff*.239,base+size*.19,skiff,size*.413,true);
  if(happy)food(c,'coin',cx-27,y-size*.4,.57);
  panel(gx,y,gw,120);
  const titleText=g.name+'   ·   '+(g.bonus?'+'+g.reward+' aboard':g.fans+'/'+g.goal+' fans');
  label(c,titleText,gx,y-38,21,cream,gw-17);
  food(c,g.dish,gx-gw*.372,y+1,tall ? 0.75:.92);
  label(c,title(g.dish),gx,y+1,tall?23:28,gold,gw*.595);
  food(c,g.garnish,gx+gw*.376,y+1,tall ? 0.64:.81);
  label(c,happy?'Guest delighted   +1 tip':'!garnish '+g.garnish,gx,y+39,tall?22:23,mint,gw-20,735);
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
  fill(c,null,'#1d0a22b5',6);
  c.setLineDash([9,11]);c.lineDashOffset=still?0:-t/31;
  fill(c,null,gold,3.6);
  c.restore();
  if(still)return;
  const p=progress<.6?point(a,b,progress/.6):point(b,d,(progress-.6)/.4);
  at(c,p.x,p.y,map.stoves.length>50?.67:1,()=>{
    light(c,0,1,71,'#ffd349c6');
    food(c,progress<.6?(flight.from.ingredient||dishes[flight.dish][0]):flight.dish,0,0,1.54);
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
    food(c,receipt.dish,x,y,1.41);
    c.restore();
  }
  for(const p of map.stoves)sign(c,p,seats.get(p.n),f,flights.get(p.n),names.get(p.n),t,still);
  channel(c,map,f,names,view.phase,focal,t,award,still);
  header(c,map,f,t);footer(c,map,f,view.phase);
}
