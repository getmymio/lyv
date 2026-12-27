import {brushes} from './borrowed-walls-art.js';
import {locateWalls,pad} from './borrowed-walls-layout.js';

const ink='#101d29',cream='#fff5de',gold='#ffd07b',hot='#ff9079',ice='#8de7ff',mint='#a7efd3';
const place={G:'Gate',B:'Bridge',M:'Mill'},threat={chain:'Ram',stakes:'Ladders',bread:'Sappers'};
const left=(due,t)=>Math.max(0,Math.ceil((due-t)/1000))+'s';
const shortName=name=>Array.from(name).length>15?Array.from(name).slice(0,14).join('')+'…':name;

function roofs(c,map,scene,t,loc){
  const {plaque,text,glow,box,line}=brushes(c);
  const seats=new Map(scene.walls.seats.map(s=>[s.n,s]));
  const names=new Map((scene.crew||[]).map(p=>[p.number,p.name||p.label]));
  for(const p of map.lots){
    const {n,labelBounds:b,font,x,y,w,h}=p,seat=seats.get(n);
    const focus=n===loc?.n,lit=focus||(seat.pulseAt!=null&&t-seat.pulseAt<4200);
    const cold=seat.roof==='exposed',guest=seat.host,bed=seat.guest;
    const rim=lit?gold:cold?hot:guest||bed?ice:seat.roof==='away'?gold:null;
    const bg=cold?'#642727':guest||bed?'#143648':ink;
    const target=seat.dispatch?.frontId;
    if(rim){
      const width=Math.min(w-8,p.scale*190+28+(p.side?64:0)),height=Math.min(h-8,p.scale*171+35);
      glow(x,y,Math.min(w,h)*.65,rim+'65');
      plaque(x,y,width,height,cold?'#771e2245':'#19354b22',ink);
      c.lineWidth=4;c.strokeStyle=rim;c.stroke();
    }
    const nx=b.x+b.w/2,ny=b.y+b.h/2;
    plaque(nx,ny,b.w,b.h,lit?gold:bg,rim||'#a5bdc6');
    text(p.address,nx,ny+2,font,lit?ink:rim||cream,b.w-4);
    if(bed){
      const {at,path,oval}=brushes(c);
      for(const side of [-1,1]){
        const sx=p.side?p.hx+side*13:nx+side*(p.names?Math.min(w*.39,83):Math.min(w*.39,56));
        const sy=p.side?p.hy+11:p.names?ny-9:ny-16;
        at(sx,sy,p.names?1.13:.58,()=>{
          glow(0,0,41,'#ff8820');
          line(ink,4,-5,-14,-5,-21,5,-21,5,-14);
          path('#48281b',[-16,-10,0,-21,16,-10,12,15,-12,15]);
          box(-9,-9,18,20,'#ffae37');
          box(-6,-7,12,16,'#ffe777');
          oval(0,3,4,7,'#fffefa');
          line(gold,3,-13,-11,13,-11);
          line(gold,3,-11,14,11,14);
        });
      }
    }
    if(seat.eliminated)line(hot,4,b.x+3,b.y+b.h-3,b.x+b.w-3,b.y+3);
    const name=focus?loc.label:names.get(n);
    const ny2=y+Math.min(h*.388,235),nameW=Math.min(w-20,map.solo?380:238);
    const showName=p.names&&name;
    if(showName){
      const size=map.solo?34:24;
      plaque(x,ny2,nameW,size*1.42,ink,rim||'#9bb6c2');
      text(shortName(name),x,ny2+1,size,cream,nameW-12);
    }
    const small=!p.names;
    const detail=seat.eliminated?'Lost':seat.mendAt?(small?'Fix ':'Mending ')+left(seat.mendAt,t):
      cold?(small?'':'Cold ')+left(seat.coldAt,t):
      target?(seat.dispatch.kind==='strip'&&!small?'Roof · ':'')+target+(seat.dispatch.favour?' +'+pad(seat.dispatch.favour):''):
      guest?(guest==='abbey'?'Abbey':(small?'At ':'With ')+pad(guest)):
      bed?(small?'+ ':'Houses ')+pad(bed):seat.parked?'Away':focus?loc.targets.join(' · '):'';
    if(detail){
      const size=small?18:map.solo?30:22;
      const dy=small?ny+b.h/2+12:ny2-(showName?(map.solo?47:33):0);
      const dw=Math.min(small?Math.min(81,w-9):nameW,Math.max(54,detail.length*size*.59+17));
      plaque(small?nx:x,dy,dw,size*1.37,bg,rim||'#a4c7d2');
      text(detail,small?nx:x,dy+1,size,rim||cream,dw-7);
      if(seat.mendAt)box((small?nx:x)-dw/2,dy+size*.62,dw*Math.max(0,1-(seat.mendAt-t)/(seat.host?18000:30000)),3,gold);
    }
  }
}

function rampart(c,map,loc){
  const {plaque,path,line,box,text}=brushes(c);
  for(const f of map.fronts){
    const {x,y,w,h}=f.labelBounds,cx=x+w/2,cy=y+h/2;
    const short=f.need!=null&&f.committed<f.need,done=f.held!=null,marked=loc?.targets.includes(f.id);
    const danger=done?!f.held:short;
    const tint=danger?hot:f.need==null?gold:mint;
    plaque(cx,cy,w,h,danger?'#401e25f7':'#0d2730f7',marked?gold:tint);
    if(marked){c.lineWidth=6;c.stroke()}
    const sx=x+32,sy=cy-16;
    const shield=[sx-18,sy-20,sx+18,sy-20,sx+18,sy+4,sx,sy+21,sx-18,sy+4,sx-18,sy-20];
    path(danger?'#922e29':'#205457',shield);path(tint,shield,3);
    if(danger)line(tint,4,sx+5,sy-20,sx-4,sy-3,sx+4,sy,sx-3,sy+16);
    else if(f.need!=null)line(tint,4,sx-10,sy-2,sx-3,sy+5,sx+10,sy-9);
    else text('?',sx,sy,28,tint);
    text(f.id+' '+place[f.id[0]],x+w*.385,cy-18,w<380?30:36,cream,w*.41,'Georgia');
    const incoming=f.committed-f.arrived;
    const strength=(incoming>0?f.arrived+'+'+incoming:f.arrived)+'/'+(f.need??'?');
    text(strength,x+w*.799,cy-17,w<380?34:41,tint,w*.34);
    const label=threat[f.good];
    const credit=f.decisive?.[0]?'Beam '+pad(f.decisive[0])+' · ':'';
    const detail=done?(f.held?credit+label+' stopped':'Breach · bolt lost'):label+' · '+f.good;
    text(detail,cx,cy+23,27,cream,w-18);
    const bw=w-32,px=x+16,py=y+h-11;
    box(px,py,bw,6,'#71808a64');
    if(f.need){
      const a=Math.min(1,f.arrived/f.need)*bw,b=Math.min(1,f.committed/f.need)*bw;
      box(px,py,a,6,tint);
      for(let i=a;i<b-4;i+=9)line(tint,4,px+i,py+6,px+i+4,py);
    }
  }
}

// A personal lookup never borrows the clock line. Keep the village visible
// even when several people request instructions in a row.
export function statusLines(w,t,loc=locateWalls(w,t)){
  if(w.ending==='closed')return ['Closed by host',cream,''];
  if(w.ending)return [w.ending==='won'?'Rookford stands':'Rookford fell',w.ending==='won'?mint:hot,''];
  const cold=w.seats.find(s=>s.roof==='exposed'),host=w.seats.find(s=>s.guest);
  const urgent=cold?pad(cold.n)+' needs shelter  ·  '+left(cold.coldAt,t):'';
  let detail='';
  if(w.scoreFor!=null){
    const h=w.seats.find(h=>h.n===w.scoreFor);
    detail=h?pad(h.n)+'  ·  '+h.points+' defence  ·  '+h.rescues+' rescues':w.held+' sites held';
  }else if(w.showHelp){
    detail=urgent?'!host opens a bed  ·  !mend repairs your roof':
      '!join  ·  !me  ·  !make  ·  !watch  ·  !host  ·  !mend';
  }else if(loc){
    detail=pad(loc.n)+'  ·  '+shortName(loc.label)+(loc.targets.length?'  ·  '+loc.targets.join(' + '):'');
  }
  if(!w.started)return ['Claim a cottage with !join',gold,detail];
  if(w.phase==='watch'||w.phase==='scout'){
    const f=w.fronts.find(f=>f.committed<f.need);
    const goal=w.hit===5?'Answer the final bell':f?f.id+' needs '+(f.need-f.committed):
      w.phase==='scout'?'Scout flags':'On watch';
    const send=t>w.safeAt?'Safe send passed':w.safeAt-t<=3000?'Send now':'Send within '+left(w.safeAt,t);
    return [goal+'  ·  '+(t>w.cutoffAt?'Closed':send)+'  ·  Hit in '+left(w.impactAt,t),f?hot:gold,urgent||detail];
  }
  if(urgent)return [urgent,hot,detail];
  if(host)return [pad(host.n)+' shelters '+pad(host.guest),ice,detail];
  return [w.fronts.length?'Prepare for the next raid':'Prepare for the first raid',gold,detail];
}

function commands(c,map,w,t){
  const {box,line,text,grad}=brushes(c),{x,y,w:width,h}=map.hud.bottom;
  box(x,y,width,h,grad(y,h,'#1a303f','#101824'));box(x,y,width,3,'#d3a566');
  if(w.ending==='closed'){
    text('Round closed  ·  Waiting for the next siege',width/2,y+h/2,32,cream,width-32);
    return;
  }
  if(w.ending){
    text((w.ending==='won'&&w.chronicle?.slice(-2).join(' '))||w.reason||'The siege is over',width/2,y+h*.32,31,cream,width-32,'Georgia');
    text(w.held+'/'+w.attempted+' sites held    ·    '+w.alive+'/'+w.seats.length+' families alive',width/2,y+h*.75,26,ice);
    return;
  }
  const choices=(w.commands||[]).filter(a=>!a.startsWith('!strip')||t<=w.safeAt).slice(0,3);
  if(!choices.length)choices.push(w.started?'!me':'!join','!help');
  const span=width/choices.length;
  for(const [i,cmd] of choices.entries()){
    const left=i*span,mid=left+span/2,verb=cmd.split(' ')[0];
    const label={'!join':'Claim a cottage','!make':'Change trade','!watch':'Send a guard','!strip':'Spend your own roof',
      '!mend':'Repair your roof','!host':cmd==='!host self'?'Abbey bed':'Give shelter','!me':'Find home','!help':'How to play','!score':'Contributions'}[verb]||'';
    const colour=verb==='!strip'?hot:verb==='!host'||!i?ice:gold;
    if(i)line('#547183',2,left,y+15,left,y+h-15);
    if(map.tall){
      text(cmd,mid,y+40,39,colour,span-19);
      text(label,mid,y+82,27,cream,span-19);
    }else{
      text(cmd,left+span*.29,y+h/2+3,41,colour,span*.52);
      text(label,left+span*.762,y+h/2+3,28,cream,span*.43);
    }
  }
}

export function drawHud(c,map,view,t){
  const scene=view.scene,w=scene.walls,loc=locateWalls(w,t);
  const {width:W,tall,hud}=map,h=hud.top.h;
  const {box,path,text,grad,plaque}=brushes(c);
  roofs(c,map,scene,t,loc);rampart(c,map,loc);
  box(0,0,W,h,grad(0,h,'#1a303f','#101824'));box(0,h-2,W,2,'#d3a566');
  for(let i=0;i<3;i++){
    const x=23+i*25,y=h*.5;
    path(i<w.bolts?gold:'#536175',[x-9,y-17,x+9,y-17,x+9,y+9,x,y+18,x-9,y+9]);
    box(x-8,y-14,16,4,i<w.bolts?cream:ink);box(x-8,y+1,16,5,'#765737');
  }
  text((tall?'':'Hold the keep   ·   ')+'Raid '+(w.hit||1)+' / 5',tall?177:305,h/2+2,30,cream,tall?169:410,'Georgia');
  const [title,col,detail]=view.phase==='paused'?['Paused',cream]:statusLines(w,t,loc);
  const limit=tall?590:930;
  text(title,W*.53,detail?h*.27:h/2+1,detail?29:tall?30:36,col,limit);
  if(detail)text(detail,W*.53,h*.74,tall?25:26,ice,limit);
  const clock=w.ending?w.t:t;
  text(Math.floor(clock/60000)+':'+pad(Math.floor(clock/1000)%60)+(w.ending?(w.ending==='won'?' · Dawn':' · End'):' · Dawn 6:30'),W-(tall?103:175),h/2+2,tall?24:31,'#b6deed',tall?194:320);
  if(!w.started&&!w.ending){
    plaque(W*.5,map.wall-94,488,117,ink,gold);
    text('Borrowed Walls',W*.5,map.wall-111,51,cream,456,'Georgia');
    text('Defend Rookford until dawn',W*.5,map.wall-64,27,gold);
  }
  commands(c,map,w,t);
}
