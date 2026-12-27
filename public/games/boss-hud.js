import {ink,cream,paper,mint,aqua,pink,gold,danger,shade} from './boss-ink.js';
import {clamp,zones} from './boss-layout.js';

const seconds=ms=>Math.max(0,Math.ceil(ms/1000));
const timer=ms=>Math.floor(seconds(ms)/60)+':'+String(seconds(ms)%60).padStart(2,'0');
const upper=s=>String(s??'').toUpperCase();
const fighter=(b,n)=>b.seats.find(a=>a.n===n)?.label||'#'+n;
const title={high:'Helmet',mid:'Belt',low:'Boot'};
function eventText(e,b){
  const who=fighter(b,e.n);
  if(e.ring)return who+' rang the '+title[e.zone]+'!';
  if(e.out)return who+' is out!';
  if(e.save)return fighter(b,e.save)+' saved '+who;
  if(e.protected)return who+' tied a net for #'+e.protected;
  if(e.loader)return fighter(b,e.loader)+' fired '+who;
  if(e.reason==='closed')return who+' landed safely';
  if(e.reason==='hook')return who+' pulled the glove back!';
  if(e.reason==='rubber')return who+' bounced back!';
  if(e.reason==='fuse')return who+' stuck the fuse!';
  return who+(e.applied?' hit the '+title[e.zone]:' was blocked');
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
export function status(d,f,b,phase,focus){
  const {rect,text,line,dot,begin,end,star}=d;
  const {w,h,tall,center,header,footer,t}=f;
  const elapsed=clamp(t,0,180000);
  const count=Object.values(b.bells).filter(v=>v>=3).length;
  const g=b.guard??{},sweep=g.sweep;
  const liveSweep=sweep&&t<sweep.until;
  const guard=g.mode==='open'?'OPEN':upper(g.mode)+' '+upper(g.zone);
  const reply=upper(g.reply||'cannon');
  const pending=g.pending??g.pendingReply;
  let guardTitle=guard+'  /  '+reply;
  let detail='BOSS  ·  GUARD / RETURN';
  if(g.tiredUntil>t)guardTitle='TIRED '+seconds(g.tiredUntil-t)+'s  /  '+reply;
  if(pending){
    const next=pending.mode?pending.mode+' '+pending.zone:'return '+pending.reply;
    detail='NEXT   '+upper(next)+'   '+seconds(pending.at-t)+'s';
  }
  const left=tall?25:36;
  rect(0,0,w,header,ink);
  rect(0,header-4,w,4,b.final?danger:mint);
  text('RING ALL 3 BELLS',left,header*.36,tall?29:30,gold,300,'left',true);
  text(count+' / 3  RUNG    ·    '+b.seats.length+' / 99 PLAYERS',left,header*.75,tall?20:19,cream,306,'left');
  const clock=phase==='paused'?'PAUSED':b.loadInMs?'READY':timer(180000-elapsed);
  const box=tall?196:220;
  begin(center,0);
  rect(-box/2,-14,box,header+23,b.final?danger:shade,5,18,ink);
  for(const side of [-1,1])star(side*(box/2+31),header*.5,13,gold,.28);
  text(clock,0,header*.53,tall?47:45,paper,box-22);end();
  text(guardTitle,w-left,header*.36,tall?28:30,aqua,tall?347:550,'right',true);
  text(detail,w-left,header*.75,20,paper,tall?347:550,'right');

  for(const {key,x,anchor:y} of f.badges){
    const rung=b.bells[key]>=3;
    const dangerHere=liveSweep&&sweep.zone===key,active=dangerHere&&sweep.at<=t;
    const shield=g.zone===key&&g.mode!=='open';
    begin(x,y);
    const fill=clamp(b.bells[key]/3);
    rect(-73,-29,146,59,ink,4,12,rung?mint:shield?pink:cream);
    text(rung?'RUNG':upper(key),0,-7,27,rung?mint:gold,134,'center',true);
    rect(-58,11,116,9,shade,0,4);
    if(fill)rect(-58,11,116*fill,9,rung?mint:gold,0,4);
    for(const at of [-19,19])line(at,9,at,22,ink,2);
    if(dangerHere){
      rect(-94,32,188,38,danger,4,8);
      text((active?'SWEEP ':'IN ')+seconds((active?sweep.until:sweep.at)-t)+'s · SLING',0,52,21,paper,176);
    }else if(shield&&!rung){
      rect(-58,30,116,31,ink,0,8);
      text(upper(g.mode),0,46,19,pink,108);
    }
    end();
  }

  rect(0,h-footer,w,footer,ink);
  if(b.ending){
    const a=b.awards??{};
    const winner=b.ending==='won'?'CHAT WINS!':'BOSS WINS!';
    const winners=[];
    if(a.decisive){
      const {n,loader}=a.decisive;
      winners.push((b.ending==='won'?'Last bell · ':'Last block · ')+fighter(b,n)+(loader?' + '+fighter(b,loader):''));
    }
    if(a.rescue)winners.push('Rescue · '+fighter(b,a.rescue.n));
    if(a.reversal)winners.push('Reversal · '+fighter(b,a.reversal.n));
    text(winner,center,h-footer*.69,tall?42:35,gold,w*.9,'center',true);
    text(winners.join('     /     ')||count+' of 3 bells rung',center,h-footer*.24,tall?29:23,cream,w-60);
    return;
  }
  const order=commands(b,t);
  const gap=tall?26:61,size=tall?35:36;
  const lengths=order.map(cmd=>cmd.length*.545*size);
  const total=lengths.reduce((n,v)=>n+v,0)+gap*(order.length-1);
  const k=Math.min(1,(w-60)/total);
  let start=center-total*k/2;
  for(const [i,cmd] of order.entries()){
    const y=h-footer*(tall ? .36 : .46);
    const length=lengths[i]*k;
    text(cmd,start+length/2,y,size,i===0?mint:cream,length);
    start+=length+gap*k;
    if(i<order.length-1)dot(start-gap*k/2,y,4,shade);
  }

  const event=[...(b.events??[])].reverse().filter(e=>t-e.at<2300&&e.at<=t);
  const best=event.find(e=>e.ring||e.out||e.save||e.loader||['hook','rubber','fuse'].includes(e.reason))??event[0];
  const subject=b.seats.find(a=>a.n===focus);
  let message='';
  if(subject){
    const next=subject.eliminated?'OUT':subject.active?
      upper(subject.body)+' · '+upper(subject.launcher)+' '+upper(subject.target??subject.zone)
      +(subject.nextAt!=null?' · '+seconds(subject.nextAt-t)+'s':''):'!again';
    message='#'+subject.n+' '+subject.label+'    '+next+(subject.last?'   /   '+subject.last:'');
  }else if(!b.started)message='TYPE !JOIN TO CHALLENGE THE BOSS';
  else if(liveSweep)message='SWEEP '+upper(sweep.zone)+'  ·  USE !SLING '+upper(sweep.zone);
  else if(b.final&&(!best||t%7000<3300))message='LAST 30s   ·   BLOCKED SOLO SHOTS ARE OUT';
  else if(best)message=eventText(best,b);
  else if(!b.seats.some(a=>a.active))message='TYPE !AGAIN TO REJOIN THE FIGHT';
  else if(tall)message='!again renews four flights';
  if(message){
    if(tall)text(message,center,h-footer+27,28,b.final?gold:paper,w-54);
    else{
      const width=clamp(33+message.length*15,252,420);
      const x=center-384,y=header/2;
      rect(x-width/2,y-20,width,40,shade,2,12,cream);
      text(message,x,y+1,23,b.final?gold:paper,width-20);
    }
  }
}

// Reserve label space independently of geometry. Numbers are never culled,
// long names fit their box and a locate request outranks automatic callouts.
export function names(d,f,b,focus){
  const busy=f.markers.map(p=>({x:p.x,y:p.y,w:31*p.size,h:54*p.size}));
  for(const tag of f.badges)busy.push({x:tag.x,y:tag.y,w:tag.rx*2,h:tag.ry*2});
  const queue=f.markers.filter(p=>p.n===focus||p.shot||b.seats.length<=24)
    .sort((a,z)=>(z.n===focus)-(a.n===focus)||Number(!!z.shot)-Number(!!a.shot));
  for(const [i,p] of queue.entries()){
    if(b.seats.length>24&&i>=3)break;
    const a=b.seats.find(s=>s.n===p.n);
    const size=f.tall||p.shot?21:18;
    const label=(p.shot?'#'+p.n+' ':'')+(a.label||'#'+p.n);
    const lane=f.stations[p.index];
    const width=clamp(22+label.length*size*.62,64,p.shot?250:Math.min(158,lane.bank/lane.count-6));
    const height=size+10;
    const candidates=[[0,-33*p.size-height*.61]];
    if(p.shot||focus===p.n){
      const side=p.x<f.center?-1:1;
      const shift=side*(width*.5+24*p.size+8);
      candidates.push([shift,0],[-shift,0],[0,28*p.size+height*.61]);
    }
    const point=candidates.map(([dx,dy])=>({x:clamp(p.x+dx,width/2+8,f.w-width/2-8),y:p.y+dy}))
      .find(({x,y})=>y>=f.header+height&&y<=f.h-f.footer-height&&
        busy.every(q=>2*Math.abs(q.x-x)>=width+q.w+2||2*Math.abs(q.y-y)>=height+q.h+2));
    if(!point)continue;
    const {x,y}=point,box={x,y,w:width,h:height};
    busy.push(box);
    d.rect(x-width/2,y-height/2,width,height,ink,1,8);
    d.text(label,x,y+1,size,p.n===focus||p.shot?aqua:cream,width-12);
  }
}
