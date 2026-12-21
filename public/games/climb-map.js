// All distances are in the stream's logical pixels. Rows and player numbers
// stay in the same order across both cameras and the low-power SVG renderer.
import {identity,fitName,plateArt} from './nameplates.js';
import {heroFrames,slabs,swatches} from './climb-frames.js';
const file=name=>'/games/'+name;
export const skin=n=>(n-1)%9;
const clamp=(n,a,b)=>Math.min(b,Math.max(a,n));
const smooth=(x,a,b)=>{const u=clamp((x-a)/(b-a),0,1);return u*u*(3-2*u)};
export const mix=(a,b,t)=>a+(b-a)*t;
export const ascentLight=high=>smooth(high,10,13);
export const tileTint={stone:'#ceb283',camp:'#ffb346',spring:'#6fffb7',ice:'#9decff',crystal:'#f4b1ff',summit:'#ffdf83'};

function platform(view,level,side,count,type){
  const {w,portrait,foot,cut,step}=view;
  const sign=side?1:-1;
  const twist=Math.sin(level*1.83+side*3.8)+.48*Math.sin(level*3.17+side*2.08);
  const open=level===0||type==='summit';
  const wanted=open?.375:(portrait?.274:.212)+.036*Math.cos(level*1.73+side*3.7);
  const width=w*clamp(Math.max(wanted,.12+count*(portrait?.064:.046)),.18,.424);
  const reach=clamp(.25+twist*(portrait?.047:.08),width/w*.5+.047,.477-width/w*.5);
  const x=w*(.5+sign*reach),y=foot-(level-cut)*step;
  const height=clamp(width*.123,portrait?36:22,portrait?55:33);
  return {id:level*2+side,x,y,width,height,level,side,type};
}
function arrange(view,units,ledges,start){
  const groups=new Map(),actors=new Map(),pads=new Map();
  for(const u of units){
    const key=u.level*2+u.side;
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(u);
  }
  ledges.forEach((pair,i)=>{
    const level=i+start;
    if(level>view.summit)return;
    for(const side of [0,1]){
      const key=level*2+side;
      const row=groups.get(key)||[],count=row.length;
      const type=level===view.summit?'summit':pair[side];
      const pad=platform(view,level,side,count,type);
      pads.set(key,pad);
      const {x,y,width}=pad;
      // Shorter ranks leave room for every name at the shared starting camp.
      const room=width*.91;
      const maxCols=Math.max(1,Math.floor(room/(view.portrait?26:24)));
      const rows=Math.ceil(count/maxCols)||1,cols=Math.ceil(count/rows)||1;
      // A badge needs its own space above the next row of heads.
      const plate=view.portrait?46:18;
      const size=Math.min(view.portrait?84:43,room/(cols*1.34),
        rows===1?view.step*.73:Math.max(10,(view.step*.88-(rows-1)*plate)/rows));
      const spacing=rows>1?room/cols:Math.min(room/cols,size*2.31);
      const pitch=size+plate;
      row.sort((a,b)=>a.n-b.n).forEach((u,j)=>{
        const rank=Math.floor(j/cols);
        const length=Math.min(cols,count-rank*cols);
        const px=x+(j%cols-(length-1)/2)*spacing;
        const below=groups.has(key-2),above=groups.has(key+2);
        const stagger=view.portrait||rank===0&&!below?'below':
          rank===rows-1&&!above?'above':null;
        actors.set(u.n,{...u,x:px,y:y-rank*pitch,k:size,rank,cols,rows,column:j%cols,length,spacing,stagger});
      });
    }
  });
  return {pads,actors};
}

export function climber(a,s){
  const {w,h,portrait}=s.viewport;
  const replay=(s.realtime||s.present)&&s.replay?.turn===s.turn?s.replay:null;
  const cut=s.cut,high=s.high,foot=h-(portrait?161:86);
  const step=(foot-(portrait?122:65))/(portrait?10:8);
  const view={w,h,portrait,foot,step,cut,high,leader:Math.max(-1,...s.units.map(u=>u.level)),finish:s.finish,summit:s.summit,realtime:s.realtime,now:s.now};
  const {pads,actors}=arrange(view,s.units,s.ledges,cut);
  const old=replay?arrange(view,replay.before,replay.ledges,replay.cut):null;
  const events=new Map(replay?.events.map(e=>[e.n,e]));
  const all=new Map([...(old?.pads||[]),...pads]);
  const platforms=[...all.values()].map(p=>({...p,origin:old?.pads.get(p.id)}));
  const out=[];
  if(old)for(const [n,p] of old.actors){
    if(actors.has(n)||!events.get(n)?.out)continue;
    const e=events.get(n);
    out.push({...p,level:e.level,side:e.side,y:foot+step*(cut-e.level),out:true});
  }
  const beforeHigh=replay?Math.max(replay.cut?replay.cut+7:0,...replay.before.map(m=>m.level)):high;
  a.ground('snow','#0b2034');
  a.backdrop(ascentLight(high)>.5?'climb-heights.webp':'climb-valley.webp',1,1,0,'cover');
  a.encounter({...view,id:'climber',turn:s.turn,replay,platforms,beforeHigh,wind:s.wind,
    landing:s.landing,top:portrait?45:29,bottom:foot+(portrait?70:39),target:s.intent==='push'?s.target:null});
  for(const m of [...actors.values(),...out]){
    const from=old?.actors.get(m.n)||m,e=events.get(m.n);
    const aim=old?.actors.get(e?.target),hit=old?.actors.get(e?.hitBy);
    a.actor(m.n,m.x,m.y,m.k,swatches[skin(m.n)],'climb:'+skin(m.n),0,
      {m,from,e,aim,hit,aimedAt:s.intent==='push'&&s.target===m.n});
  }
}

// Use one clock across the rig, hit flash, camera and name tags. Push targets
// are locked to pre-jump positions. The line moves only after the exchange.
export function cameraBeat(view,time){
  const {cut,replay,step,high,beforeHigh}=view;
  const travel=smooth(time,.35,1.23);
  return {travel,shift:replay?(replay.cut-cut)*step*(1-travel):0,peak:mix(beforeHigh,high,travel)};
}
const pulse=(t,a,b,c)=>smooth(t,a,b)*(1-smooth(t,b,c));
export function actorBeat({m,from,e,aim,hit},view,camera,time){
  const moving=e&&time<2.35,turn=e?.action==='turn',shove=e?.action==='push';
  const struck=e?.hitBy!=null;
  const climb=e&&!(view.realtime&&e.result==='dodged')&&['hop','vault','dash','turn'].includes(e.move||e.action)&&!struck&&e.result!=='exhausted';
  const launch=turn?.05:.29,land=turn?.9:1.19;
  const t=clamp((time-launch)/(land-launch),0,1);
  const fly=climb?4*t*(1-t):0;
  const phase=struck?smooth(time,.61,1.39):climb?smooth(t,0,1):!e&&view.realtime?smooth(time,0,.45):smooth(time,.9,1.52);
  const windup=moving?pulse(time,.01,shove?.31:launch,shove?.5:launch+.16):0;
  const charge=shove&&aim?pulse(time,.26,.58,1.2):0;
  const shield=e?.action==='brace'?pulse(time,.03,.43,1.31):0;
  const tumble=struck?pulse(time,.58,.96,1.48):0;
  const bounce=struck?pulse(time,1.31,1.42,1.65):climb?pulse(time,land-.04,land+.05,land+.29):0;
  const dx=aim?aim.x-from.x:0;
  const facing=shove&&dx?Math.sign(dx):hit?Math.sign(hit.x-from.x)||1:m.side?-1:1;
  const k=mix(from.k,m.k,phase);
  const spring=climb&&e.tile==='spring'?pulse(time,.91,1.19,1.54):0;
  let x=mix(from.x,m.x,phase),y=mix(from.y,m.y,phase)+camera.shift;
  if(aim&&charge){
    x+=charge*(dx-facing*(from.k+aim.k)*.29);
    y+=charge*(aim.y-from.y)-Math.sin(Math.PI*charge)*from.k*.36;
  }
  if(struck){
    const recoil=pulse(time,.58,.82,1.44);
    x-=facing*recoil*Math.min(k*1.38,view.w*.055);
    y-=recoil*k*.66;
  }
  if(fly)y-=fly*view.step*(turn?.8:e.move==='dash'?.95:.69);
  y-=spring*view.step*.55;
  if(fly||spring)y=Math.max(y,k+(view.portrait?20:11));
  return {x,y,k,facing,fly,windup,charge,shield,tumble,bounce,spring,visible:!m.out||moving&&y<view.bottom+k*.52};
}

function image(name,bounds,x,y,w,h){
  const [a,b,c,d]=bounds;
  return `<svg x="${x}" y="${y}" width="${w}" height="${h}" viewBox="${a} ${b} ${c-a} ${d-b}" preserveAspectRatio="none" overflow="hidden"><image href="${file(name)}" width="1254" height="1254"/></svg>`;
}
export function climbArt(plan){
  const {w,h,units,encounter:v}=plan;
  const background=`<image href="${file(plan.backdrop.name)}" width="${w}" height="${h}" preserveAspectRatio="xMidYMid slice"/><rect width="${w}" height="${h}" fill="#08112a" opacity=".24"/>`;
  const rock=v.platforms.filter(p=>p.level>=v.cut&&p.y>=v.top).map(p=>{
    const [bounds,line]=slabs[p.type];
    return image('climb-stone.webp',bounds,p.x-p.width/2,p.y-line*p.height,p.width,p.height);
  });
  const players=units.filter(u=>!u.motion.m.out).map(({motion:{m}})=>{
    const frame=heroFrames[skin(m.n)],width=m.k*(frame[2]-frame[0])/(frame[3]-frame[1]);
    return `<g transform="translate(${m.x} ${m.y}) scale(${m.side?-1:1} 1)">${image('climb-guardians.webp',frame,-width/2,-m.k,width,m.k)}</g>`;
  });
  return background+rock.join('')+players.join('');
}

function marker(view,pad){
  const {w,leader,cut,portrait}=view;
  const {level,y}=pad,lead=leader===level&&level>0;
  const special=level===view.summit,accent=special||lead?'#ffdc84':'#cfe6f5';
  const s=portrait?1.47:1;
  return `<g data-rung="${level}" transform="translate(${w/2} ${y+2})" opacity="${level<cut||y<view.top?0:1}">
   <g transform="scale(${s})">
    <path d="M-15 0L-9-11H9L15 0 9 11H-9Z" stroke="${lead?'#ffca58':'#a4b7c4'}" stroke-width="1.2" fill="${lead?'#6d4321':'#12233a'}"/>
    <text y="4.6" font-size="13" fill="${accent}">${level}</text>
    ${lead&&!special?'<path d="M-8-19L-3-16 0-21 3-16 8-19 6-13H-6Z" fill="#ffcd50" stroke="#6e4127" stroke-width="1"/>':''}
   </g>
  </g>`;
}
function badge(unit,view,focus){
  const {m,aimedAt,e}=unit.motion,n=m.n;
  const id=identity(n,unit.p);
  // Alternate rows where the next ledge is empty. Portrait has room for
  // two tiers below each rank even when both adjacent ledges are full.
  const tall=view.portrait;
  const crowded=m.length>1&&m.spacing<(tall?105:78);
  const stagger=id.name&&crowded&&m.stagger;
  const nominal=stagger?(tall&&m.spacing>32?13:10):crowded?(tall?11:10):clamp(m.k*.34,tall?11:9,tall?19:13);
  const range=Math.min(m.x,view.w-m.x,Math.abs(view.w/2-m.x)-(tall?26:18));
  const width=Math.min(m.length===1?Infinity:m.spacing*(stagger?2:1)-4,nominal*10,range*2-3);
  const size=Math.min(nominal,(width-3)/(2.25+.58*String(n).length));
  const box=fitName(id,size,width);
  const {b:w,d:h}=box;
  const offset=stagger&&m.column%2?(stagger==='above'?-m.k-h-3:h+4):0;
  const champion=view.finish?.n===n;
  const selected=n===focus||aimedAt||champion;
  const tint=aimedAt?'#ff7658':selected?'#ffda78':unit.c;
  const bg=aimedAt?'#82251a':n===focus||champion?'#74471c':'#09172b';
  const stamina=(energy)=>Array.from({length:6},(_,i)=>
    `<rect x="${-w/2+i*w/6}" y="${h-1}" width="${w/6-.65}" height="${size*.19}" rx=".35" fill="${i>=energy?'#3d4954':energy>=2?'#8befaf':'#ff9371'}"/>`).join('');
  const guard=m.braced||m.dodging||m.protected?`<g transform="translate(${w/2} -1) scale(${size/14})" stroke="#091c32" stroke-width="1.5">
    ${m.braced?'<path d="M0-8L6-6V-1Q6 3 0 6Q-6 3-6-1V-6Z" fill="#82fff3"/>':m.dodging?
      '<path d="M-6-7L0-1-6 5H1L7-1 1-7Z" fill="#aaff8b"/>':
      '<path d="M-4-2V-5A4 4 0 0 1 4-5V-2M-6-3H6V6H-6Z" fill="#bbe2ff"/>'}
    </g>`:'';
  const medal=champion?`<g data-champion="" transform="translate(0 ${-m.k-6}) scale(${view.portrait?1.7:1})">
    <path d="M-13-12L-5-7 0-16 5-7 13-12 10 0H-10Z" fill="#ffd270" stroke="#693713" stroke-width="2"/>
    <path d="M-9-3H9" stroke="#fff0b4" stroke-width="2"/>
    <circle cy="-7" r="2.3" fill="#c14a21"/>
  </g>`:'';
  const result=e?.result==='shoved'?e.drop?'−'+e.drop:'HIT':e?.action==='turn'&&e.result==='dodged'?'DODGE':
      e?.action==='brace'&&e.counter!=null?'BLOCK':e?.action==='push'&&e.pushResult==='countered'?(e.drop?'−1':'BLOCKED'):'';
  const tone=result==='BLOCK'?'#82f4ff':result==='DODGE'?'#bfff91':'#ffca8c';
  return `<g data-player="${n}" data-climb-size="${m.k}" data-climb-x="${m.x}" data-climb-y="${m.y}" transform="translate(${m.x} ${m.y})" visibility="${m.out?'hidden':'visible'}">
    ${medal}
    <title>#${n} · ${m.energy} stamina · ${m.gear?'Spikes':'Rope'}</title>
    <rect data-body="" x="${-m.k*.56}" y="${-m.k}" width="${m.k*1.12}" height="${m.k}" fill="transparent"/>
    ${offset>0?`<rect data-link="" x="-4" width="8" height="${offset}" fill="transparent"/><path d="M0 0V${offset}" stroke="#101d30" stroke-width="3"/><path d="M0 0V${offset}" stroke="${tint}" stroke-width="1.4"/>`:''}
    <g transform="translate(0 ${offset-1})">
      ${plateArt(box,0,h/2,tint,selected&&!aimedAt,bg,true)}
      <g data-vital="">${stamina(m.energy)}${guard}</g>
      ${e&&(unit.motion.from.energy!==m.energy||m.protected)?`<g data-prior="" visibility="hidden">${stamina(unit.motion.from.energy)}</g>`:''}
    </g>
    ${result?`<text data-contact="" y="${-m.k-2}" font-size="${size*1.16}" paint-order="stroke" stroke="#140f23" stroke-width="3" fill="${tone}">${result}</text>`:''}
    ${!view.replay&&unit.p?.ready?`<circle cx="${w/2}" cy="${offset-2}" r="3.5" fill="#89ffb6" stroke="#112132"/>`:''}
  </g>`;
}
// Only the local practice controller supplies a forecast. The stream
// must never show a player's intended move before orders resolve.
function forecast(v,units,focus){
  const p=v.landing;
  if(p?.result!=='climbed'||v.replay&&!v.realtime)return '';
  const m=units.find(u=>u.n===focus)?.motion.m;
  if(!m)return '';
  const pad=v.platforms.find(q=>q.side===p.side&&q.level===p.level);
  const x=pad?.x??v.w*(p.side?.75:.25),y=Math.max(v.top+12,pad?.y??0);
  const sx=m.x,sy=m.y-m.k*.5,r=v.portrait?1.45:1;
  const peak=Math.max(0,Math.min(sy,y)-v.step*.82);
  const arc=`M${sx} ${sy}Q${(sx+x)/2+Math.sign(x-sx||1)*v.step*.55} ${peak} ${x} ${y}`;
  return `<g pointer-events="none" fill="none">
    <path d="${arc}" stroke="#302032" stroke-width="4" opacity=".55"/>
    <path d="${arc}" stroke="#ffdf86" stroke-width="3" stroke-dasharray="3 5"/>
    <g transform="translate(${x} ${y}) scale(${r})" stroke="#ffda6e" stroke-width="2">
      <ellipse rx="24" ry="5" fill="#ffce5426"/>
      ${!pad||pad.y<v.top?`<path d="M-8-7L0-14 8-7"/><text y="4" fill="#ffe790" font-size="12" stroke-width="3" stroke="#141e30" paint-order="stroke">${p.level}</text>`:''}
    </g>
  </g>`;
}
export function climbLabels(plan){
  const {encounter:v,units,w,h,focus}=plan;
  const y=v.bottom,s=v.portrait?1.35:1,lethal=v.cut>0;
  const badges=units.map(u=>badge(u,v,focus)).join('');
  const rungs=v.platforms.filter(p=>!p.side).map(p=>marker(v,p)).join('');
  return `<g text-anchor="middle" font-family="Segoe UI,sans-serif" font-weight="800">
    <path d="M${w/2} 0V${y}" stroke="#132439" stroke-width="4" opacity=".55"/>
    <path d="M${w/2} 0V${y}" stroke="#f9dab0" stroke-dasharray="2 4" stroke-width="1.5" opacity=".85"/>
    ${forecast(v,units,focus)}${rungs}${badges}
    <rect y="${y}" width="${w}" height="${h-y}" fill="#130e20" opacity=".72"/>
    <path d="M0 ${y}H${w}" stroke="#ed3c29" stroke-width="6" opacity=".54"/>
    <path d="M0 ${y}H${w}" stroke="#ffa489" stroke-width="1.7"/>
    <g transform="translate(${w/2} ${y}) scale(${s})">
      <path d="M-56 0L-47-10H47L56 0 47 10H-47Z" fill="#431828" stroke="#ff9478"/>
      <text data-barrier="" fill="#ffbea1" font-size="11" letter-spacing="1.1" y="4">${lethal?'OUT &lt; '+v.cut:'FALL LINE'}</text>
    </g>
  </g>`;
}
