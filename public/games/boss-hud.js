import {championFor,alternateCost} from './boss-champions.js';
import {clamp,zones} from './boss-layout.js';
const ivory='#fff1d3',gold='#ecbf78',ice='#c2e3ec',red='#ff8862';
const time=ms=>ms>0?Math.floor(Math.ceil(ms/1000)/60)+':'+String(Math.ceil(ms/1000)%60).padStart(2,'0'):'0:00';
function text(c,value,x,y,size,color=ivory,align='center',width=1000,serif=false){
  c.save();
  c.font=(serif?'bold '+size+'px Georgia,serif':'600 '+size+'px "Segoe UI",Arial,sans-serif');
  c.textAlign=align;c.textBaseline='middle';
  c.shadowColor='#000';c.shadowOffsetY=2;c.shadowBlur=5;
  c.fillStyle=color;c.fillText(value,x,y,width);
  c.restore();
}
function rule(c,x,y,w,value,color){
  c.save();c.translate(x,y);
  c.fillStyle='#090a0cce';c.fillRect(0,-3,w,18);
  c.fillStyle='#534f47';c.fillRect(1,-1,w-2,14);
  c.fillStyle='#18191a';c.fillRect(2,0,w-4,12);
  const g=c.createLinearGradient(0,0,0,12);
  g.addColorStop(0,'#ffedd9');g.addColorStop(.27,color);g.addColorStop(1,'#784327');
  c.fillStyle=g;c.fillRect(2,0,(w-4)*clamp(value),12);
  for(const side of [0,w]){
    c.save();c.translate(side,6);c.rotate(Math.PI/4);c.fillStyle='#110f0e';c.fillRect(-6,-6,12,12);
    c.strokeStyle=gold;c.strokeRect(-6,-6,12,12);c.restore();
  }
  c.restore();
}
export function commands(b,t){
  const live=zones.find(z=>b.bells[z]<3)??'high';
  const offer=b.seats.find(a=>a.offerUntil>t);
  const threat=b.guard?.sweep;
  const trick=b.guard?.mode==='catch'?{cannon:'hook',sling:'rubber',drop:'fuse'}[b.guard.reply]:'hook';
  if(b.ending)return [];
  if(!b.started)return ['!join','!cannon high hook','!sling low','!me'];
  if(b.final)return ['!again','!sling '+live,'!spawn spring','!me'];
  if(offer)return ['!join','!fire '+offer.n,'!cancel','!again','!me'];
  if(threat)return ['!join','!sling '+threat.zone,'!again','!me'];
  const sets=[
    ['!join','!cannon '+live+' '+trick,'!sling '+live,'!me'],
    ['!join','!spawn '+trick,'!offer','!again','!me'],
    ['!join','!spawn spring','!again','!help','!me']
  ];
  return sets[Math.floor(t/10500)%3];
}

export function names({c},f,b,focus){
  const {markers,tall,w}=f,used=[];
  const crowded=markers.length>26;
  const incoming=new Set([-1,1].map(side=>f.active.find(s=>(s.side??(s.n%2?-1:1))===side&&s.at+1500>=f.t)?.n));
  const queue=markers.map((p,i)=>[p,b.seats[i]]).sort(([a],[b])=>Number(b.n===focus)-Number(a.n===focus)||Number(!!b.shot)-Number(!!a.shot));
  for(const [p,a] of queue){
    const live=p.n===focus||incoming.has(p.n)||(!crowded&&!!p.shot), full=live||markers.length<=(tall?14:24);
    const name=full?p.n+'  '+a.label:String(p.n);
    const font=live?(tall?29:24):crowded?(tall?18:16):tall?20:18;
    const mw=live?208:crowded?36:tall?102:117;
    c.font='600 '+font+'px "Segoe UI",Arial,sans-serif';
    const width=Math.min(mw,c.measureText(name).width)+10;
    const head=f.targets.high;
    const nearFace=Math.abs(head.x-p.x)<width*.5+71&&Math.abs(p.y-p.size*39-head.y)<108;
    const x=clamp(nearFace?head.x+p.side*(width*.5+96):p.x,width/2+5,w-width/2-5);
    let y=p.y-p.size*39-font*.72;
    for(let i=0;i<7&&used.some(q=>Math.abs(q.x-x)<(width+q.width)/2+2&&Math.abs(q.y-y)<font+4);i++)y-=font+6;
    y=Math.max(f.header+font,y);
    used.push({x,y,width});
    const tint=a.eliminated?'#b7a199':live?gold:ivory;
    const g=c.createLinearGradient(x-width*.65,y,x+width*.65,y);
    g.addColorStop(0,'#06070a00');g.addColorStop(.2,'#06070adc');g.addColorStop(.8,'#06070adc');g.addColorStop(1,'#06070a00');
    c.fillStyle=g;c.fillRect(x-width*.65,y-font*.71,width*1.3,font*1.42);
    text(c,name,x,y,font,tint,'center',mw);
    if(live||a.net){
      c.fillStyle=a.net?ice:gold;
      c.fillRect(x-width*.38,y+font*.71,width*.76,2);
    }
  }
}
export function status({c},f,b,phase,focus){
  const {center,w,h,tall,t}=f;
  const champ=championFor(b.champion);
  const a=b.fight,edge=tall?30:58,span=center-edge-(tall?94:132),gap=19;
  const unit=(span-2*gap)/3;
  const heading=tall?25:24;
  const count=zones.filter(z=>b.bells[z]>=3).length;
  text(c,'CHAT   /   '+b.seats.length,edge,32,heading,ivory,'left',span*.6,true);
  text(c,count+' / 3 BELLS',edge+span,32,heading,gold,'right',span*.49);
  text(c,champ.name.toUpperCase(),w-edge,32,heading,champ.tint,'right',span*.4,true);
  const follow=a?.followUp;
  const pending=follow&&t>=follow.started&&t<follow.activeUntil?follow.label:null;
  const title=!b.started?champ.arena:a?.active?(pending??a.move?.label??(a.guard?'Guard':a.crouch?'Crouch':a.combo?a.combo+' combo':'Ready')):
    b.guard?.mode==='open'?'Defend one bell':[b.guard?.mode,b.guard?.zone].join(' ');
  text(c,title.toUpperCase(),w-edge-span,32,heading,gold,'left',span*.58);
  for(const [i,z] of zones.entries()){
    const x=edge+i*(unit+gap),filled=b.bells[z]>=3;
    rule(c,x,55,unit,b.bells[z]/3,'#d85c39');
    text(c,filled?'RUNG':z.toUpperCase(),x+unit/2,87,20,filled?red:ivory);
  }
  const length=(span-gap)/2;
  for(const [i,label] of ['STAMINA','METER'].entries()){
    const n=i?a?.meter??0:a?.stamina??100,x=w-edge-span+i*(length+gap);
    rule(c,x,55,length,n/100,i?'#ffb13c':'#d0ccb3');
    text(c,i&&n>=100?'Q   READY':label+'  '+n,x+length/2,87,20,i?gold:ivory,'center',length);
  }
  text(c,b.loadInMs?'READY':time(Math.max(0,180000-(b.ending?b.t:t))),center,48,tall?45:55,b.final?red:ivory,'center',tall?155:210,true);
  if(b.final)text(c,'KNOCKOUT',center,94,21,red);
  if(a?.active&&!b.ending&&a.meter>=40){
    // The second move unlocks without displacing the first or covering the shot timers.
    const x=w-edge-length/2;
    text(c,'E  ·  '+champ.signature.toUpperCase(),x-length-gap,110,18,champ.tint,'center',length);
    if(a.meter>=alternateCost)text(c,'R  ·  '+champ.alternate.toUpperCase(),x,110,18,champ.tint,'center',length);
  }
  const threats=f.active.filter(s=>s.at+1500>=t);
  for(const side of [-1,1]){
    const s=threats.find(shot=>(shot.side??(shot.n%2?-1:1))===side);
    if(!s)continue;
    const value=Math.max(0,(s.contactAt??s.at+1500)-t)/1000,y=tall?153:137,x=center+side*(tall?281:506);
    const label=(side<0?'◂  ':'')+s.zone.toUpperCase()+'    '+value.toFixed(1)+'s'+(side>0?'  ▸':'');
    const g=c.createLinearGradient(x-165,y,x+165,y);
    g.addColorStop(0,'#05070900');g.addColorStop(.5,'#050709d9');g.addColorStop(1,'#05070900');
    c.fillStyle=g;c.fillRect(x-165,y-25,330,50);
    text(c,label,x,y,30,value<.45?red:ivory);
    c.fillStyle=value<.45?red:gold;c.fillRect(x-100*value/1.5,y+24,200*value/1.5,2);
  }
  if(b.kos)text(c,b.kos+' KO',edge,120,21,red,'left',136);
  const action=a?.last;
  if(action&&t-action.at<590&&action.result!=='miss'){
    const x=center-action.side*(tall?345:564),y=tall?540:355;
    c.save();
    c.globalAlpha=clamp((590-t+action.at)/210);
    text(c,action.label.toUpperCase(),x,y,36,gold,'center',tall?350:470,true);
    if(a.combo>1)text(c,a.combo+'  HITS',x,y+43,26);
    c.restore();
  }
  const found=focus&&b.seats.find(p=>p.n===focus);
  const event=b.events.at(-1);
  const note=found?found.label+'   /   #'+found.n+'   /   '+found.body+'   /   '+found.launcher+' '+found.zone:
    !b.started?'Ring all three bells in three minutes':event?.out&&t-event.at<1400?'#'+event.n+' knocked out':event?.ring&&t-event.at<1600?event.zone.toUpperCase()+' bell rung':'';
  if(note&&!b.ending)text(c,note,center,h-(tall?122:89),tall?30:25,gold,'center',w-60);
  const ending=b.ending||phase==='ended';
  if(ending||phase==='paused'){
    const y=ending?h*.36:h*.5;
    const v=c.createLinearGradient(0,y-120,0,y+120);
    v.addColorStop(0,'#06070600');v.addColorStop(.5,'#060706de');v.addColorStop(1,'#06070600');
    c.fillStyle=v;c.fillRect(0,y-120,w,240);
    text(c,!ending?'PAUSED':b.ending==='won'?'CHAT TRIUMPHS':b.ending==='lost'?champ.name.toUpperCase()+' WINS':'FIGHT ENDED',center,y-10,tall?68:80,ivory,'center',w*.94,true);
    if(ending)text(c,count+' OF 3 BELLS RUNG   /   '+(b.kos||0)+' KO   /   BEST COMBO  '+(a?.best||0),center,y+57,tall?27:25,gold);
  }
  if(!ending)text(c,commands(b,t).join('     ·     '),center,h-(tall?57:38),tall?36:32,ivory,'center',w-60);
}
