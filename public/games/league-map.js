import {html} from '../ui.js';
import {leagueScoreboard} from './league-scoreboard.js';
import {identity,locatePlate,plateArt} from './nameplates.js';

// Distances are measured along each painted road. The simulation owns lane and
// progress, so switching orientation never changes range or arrival times.
const wide=[
 [[94,827],[91,688],[96,242],[110,158],[138,119],[173,102],[807,100],[907,148]],
 [[94,827],[384,604],[482,469],[524,455],[907,148]],
 [[94,827],[226,895],[845,894],[891,850],[914,758],[914,312],[907,148]]
];
const tall=[
 [[132,891],[62,758],[56,188],[75,137],[143,110],[702,111],[857,96]],
 [[132,891],[456,494],[507,436],[857,96]],
 [[132,891],[261,877],[792,873],[898,849],[929,777],[923,241],[901,181],[857,96]]
];
const pocket=[[[431,260],[352,528],[756,530]],[[508,283],[759,399],[434,746]]];
const tint=['#ff7569','#5ddcff'],ink=['#501d2c','#0e3657'],gold='#ffda88';
const clamp=(v,l=0,h=1)=>Math.min(h,Math.max(l,v));
const lerp=(a,b,t)=>a+(b-a)*t;
function paths(src,w,h){
  const xy=([x,y])=>({x:x*w/1000,y:y*h/1000});
  const routes=src.map(arr=>{
    const pts=arr.map(xy);
    let len=0;
    pts[0].d=0;
    for(let i=1;i<pts.length;i++){
      const a=pts[i-1],b=pts[i];
      len+=Math.hypot(b.x-a.x,b.y-a.y);
      b.d=len;
    }
    return {pts,len};
  });
  const at=(lane,p)=>{
    const {pts,len}=routes[lane],d=clamp(p)*len;
    let i=1;
    while(i<pts.length-1&&pts[i].d<d)i++;
    const a=pts[i-1],b=pts[i],n=b.d-a.d,t=(d-a.d)/n;
    return {x:lerp(a.x,b.x,t),y:lerp(a.y,b.y,t),dx:(b.x-a.x)/n,dy:(b.y-a.y)/n};
  };
  return {routes,at,camps:pocket[Number(src===tall)].map(xy)};
}
const charts=[paths(wide,1200,675),paths(tall,900,1600)];
export function laneAt(u,v,portrait){
  const x=u*(portrait?900:1200),y=v*(portrait?1600:675);
  let lane=0,best=Infinity;
  charts[+!!portrait].routes.forEach(({pts},i)=>{
    for(let j=1;j<pts.length;j++){
      const a=pts[j-1],b=pts[j],dx=b.x-a.x,dy=b.y-a.y;
      const t=clamp(((x-a.x)*dx+(y-a.y)*dy)/(dx*dx+dy*dy));
      const d=Math.hypot(x-a.x-t*dx,y-a.y-t*dy);
      if(d<best){lane=i;best=d}
    }
  });
  return best<(portrait?59:41)?lane:-1;
}
export function mapOrder(u,v,portrait){
  const x=u*(portrait?900:1200),y=v*(portrait?1600:675),k=portrait?1.38:1;
  const camp=charts[+!!portrait].camps.findIndex(p=>Math.hypot(x-p.x,y-p.y+14*k)<35*k);
  const i=camp>=0?camp:laneAt(u,v,portrait);
  return i===-1?null:(camp>=0?'!hunt ':'!gank ')+['top','mid','bot'][i];
}
function through(road,m){
  if(!m.route)return road.at(m.lane,m.p);
  const r=m.route,point=road.camps[r.to],u=r.progress;
  const src=road.at(r.lane,r.p),dst=road.at(r.to,r.landingP??m.p);
  const a=u<.5?src:point,b=u<.5?point:dst,f=clamp(u<.5?2*u:2*u-1);
  const dist=Math.hypot(b.x-a.x,b.y-a.y)||1;
  return {x:lerp(a.x,b.x,f),y:lerp(a.y,b.y,f),dx:(b.x-a.x)/dist,dy:(b.y-a.y)/dist};
}
export function leagueBoard(a,s){
  const {portrait:v,w,h}=s.viewport,road=charts[+v],scale=v?1.38:1;
  const file='league-grove'+(v?'-tall':'')+'.webp';
  const pins=[],taken=[],points={};
  const object=(type,m,pos,k)=>{
    const o={...m,...pos,type,k};pins.push(o);points[o.id]=o;
    if(m.hp>0)taken.push({x:o.x,y:o.y-.24*k,k:k*.97});
  };
  s.cores.forEach((hp,team)=>object('core',{id:'core'+team,team,hp,maxHp:s.coreMax},road.at(1,team),scale*67));
  for(const m of s.towers)object('tower',m,road.at(m.lane,m.p),scale*47);
  for(const m of s.camps)object('camp',m,road.camps[m.lane],scale*39);
  // Rank-and-file keep to the center of the paving. Champions take the
  // front and flanks. Do not hide an allied melee character under a caster.
  const troops=[],count=s.heroes.length;
  const k=scale*(count>55?22:count>30?26:count>12?32:36);
  const cap=v?75:47;
  function place(m,creep){
    const dir=m.team&&!m.route?-1:1,r=m.respawn>0;
    const pos=r?road.at(m.lane,m.team?.955:.045):through(road,m);
    const n=creep?scale*(count>38?12:15.2):k;
    let x=pos.x,y=pos.y,best=Infinity;
    // Search a small formation along the actual bend instead of stacking at
    // the same pixel when units clash or when an entire chat joins together.
    const gap=n*(creep?.88:1.14);
    const side=(Number(m.n||m.id.slice(1))%2)?-1:1;
    for(let i=0;i<(creep?58:184);i++){
      const row=i%5,col=Math.floor(i/5);
      const shift=(row%2?1:-1)*Math.ceil(row/2)*side*(creep?.67:.81)*gap;
      const ahead=(col%2?1:-1)*Math.ceil(col/2)*gap*dir;
      const p=(r?(m.team?.955:.045):m.p)+ahead/road.routes[m.lane].len;
      const base=m.route?pos:road.at(m.lane,p);
      const xx=base.x-base.dy*shift+(m.route?base.dx*ahead:0);
      const yy=base.y+base.dx*shift+(m.route?base.dy*ahead:0);
      if(xx<n*.66||xx>w-n*.66||yy<cap+n*.55||yy>h-cap)continue;
      let cost=Math.abs(ahead)*(col%2?1.38:1)+Math.abs(shift)*(creep?1.14:.93);
      if(cost>=best)continue;
      for(const q of taken){
        const ratio=(q.k+n)*(creep?.388:.448);
        const d=Math.hypot(xx-q.x,(yy-q.y)*1.34);
        if(d<ratio)cost+=(ratio-d)*18;
        if(cost>=best)break;
      }
      if(cost<best){best=cost;x=xx;y=yy}
      if(best<.1||Math.abs(ahead)>best+gap)break;
    }
    const heading=Math.atan2(pos.dx*dir,pos.dy*dir/.735);
    const obj={...m,x,y,k:n,heading,creep};
    points[m.id]=obj;
    taken.push(obj);
    if(creep||m.bot)troops.push(obj);
    else a.actor(m.n,x,y,n,tint[m.team],'champion',0,obj);
  }
  for(const m of s.heroes)place(m,false);
  for(const m of s.minions)place(m,true);
  const anchors={};
  for(const e of s.events)for(const p of [e.from,e.to]){
    // A defeated fighter has already been assigned a respawn position.
    // Keep the killing blow in the lane where it landed.
    if((!points[p.id]||points[p.id].respawn)&&Number.isFinite(p.p)&&road.routes[p.lane]){
      const q=road.at(p.lane,p.p);
      anchors[p.id]={px:q.x,py:q.y,k:p.id.startsWith('h')?k:15*scale};
    }
  }
  a.ground('grass','#32837b');a.backdrop(file,1,1,0,'stretch');
  a.encounter({...s,file,id:'rift',pins,troops,points,anchors});
}
const path=(d,f,stroke='none',width=1)=>`<path d="${d}" fill="${f}" stroke="${stroke}" stroke-width="${width}"/>`;
const txt=(x,y,str,f,c='#fff8e9',attr='')=>`<text x="${x}" y="${y}" font-size="${f}" fill="${c}" ${attr}>${html(String(str))}</text>`;
const slab=(x,y,b,d,t='#957b4a',fill='#071426f5',s=6)=>path(`M${x+s} ${y}h${b-2*s}l${s} ${d/2} -${s} ${d/2}H${x+s}l-${s} -${d/2}Z`,fill,t);
function meter(x,y,w,h,p,c){
  const u=x-w/2;
  return path(`M${u} ${y}h${w}v${h}h-${w}Z`,'#040f20','#091327',2)+path(`M${u} ${y}h${clamp(p)*w}v${h}H${u}Z`,c);
}
function score(s,w,h,v){
  const sec=Math.ceil(s.remaining/1000);
  const t=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  const k=v?1.44:1;
  let header=slab(-47,4,94,33,gold)+txt(0,26,t,18,s.final?'#ffa37b':gold);
  for(const team of [0,1]){
    const dir=team?1:-1,x=dir*114,c=tint[team];
    header+=slab(x-72,6,144,26,c,ink[team]+'f2')+txt(x+dir*8,23,team?'AZURE':'RUBY',11.4,'#fff')+
      txt(dir*63,24,s.kills[team],15,c)+meter(x+dir*4,29,120,3,s.cores[team]/s.coreMax,c);
    for(let i=0;i<3;i++){
      const q=s.towers.find(a=>a.team===team&&a.lane===i),xx=dir*(151+8*i);
      header+=path(`M${xx} 14l3 5 -3 5 -3 -5Z`,q?.hp?gold:'#091425');
    }
  }
  let out=`<g transform="translate(${w/2} 0) scale(${k})">${header}</g>`;
  if(s.winner!=null||s.outcome)return out;
  const top=s.heroes.reduce((n,p)=>Math.max(n,p.level),1);
  const cmds=s.started?['!push','!cut','!guard','!gank top','!hunt','!siege',...(top>=2?['!skill']:[]),...(top>=3?['!dash']:[]),...(top>=4?['!ult']:[]),...(top>=5?['!rally']:[])]:['!join','!class ranger','!push','!gank mid','!league'];
  const f=v?(top>=5?17.5:18.4):13.3,y=h-(v?32:21),d=f*2.05;
  const lengths=cmds.map(t=>(t.length*.566+1.72)*f),total=lengths.reduce((a,b)=>a+b,0);
  let x=(w-total)/2;
  out+=slab(x-6,y-d/2,total+12,d,'#be9654');
  cmds.forEach((cmd,i)=>{
    if(i)out+=path(`M${x} ${y-f*.43}v${f*.86}`,'none','#7a735f');
    out+=txt(x+lengths[i]/2,y+f*.33,cmd,f,i>5?gold:'#fff8eb');
    x+=lengths[i];
  });
  if(s.started&&s.alert)out+=txt(w/2,y-f*1.58,s.alert,f*.94,gold,'paint-order="stroke" stroke="#061323" stroke-width="3.5"');
  if(!s.started)out+=txt(w/2,y-f*1.65,'Escort your wave and destroy the enemy core',f,gold,'paint-order="stroke" stroke="#061323" stroke-width="4"');
  return out;
}
export function leagueLabels(plan){
  if(plan.encounter.results)return leagueScoreboard(plan);
  const {units,encounter:s,focus,w,h,portrait:v}=plan;
  const k=v?1.38:1,used=[],bars=[],lines=[],plates=[];
  const bodies=units.map(m=>({x:m.x,y:m.y-m.k*.54,b:m.k*.93,d:m.k*1.08}));
  const surface={w,h,cap:v?62:40,bodies,used};
  for(const pin of s.pins){
    if(!pin.hp&&pin.type!=='camp')continue;
    const {x,y,type,team}=pin,b=(type==='core'?57:type==='camp'?32:37)*k;
    const u=y-pin.k*(type==='tower'?1.17:1.06);
    const py=u<(v?69:42)?y+pin.k*.46:u;
    const c=type==='camp'?['#ffbd52','#a4f574','#dc9dff'][pin.lane]:tint[team];
    if(type==='camp'&&pin.hp&&(!s.started||s.elapsed<2800)){
      bars.push(txt(x,y+pin.k*.39,['TOP','MID','BOT'][pin.lane],11*k,'#fff3cb','paint-order="stroke" stroke="#071524" stroke-width="3"'));
    }
    if(pin.hp)bars.push(meter(x,py,b,k*3.4,pin.hp/pin.maxHp,c));
    else bars.push(txt(x,py+k*6,Math.ceil(pin.respawn/1000)+'s',k*10,gold,'paint-order="stroke" stroke="#061323" stroke-width="3"'));
    used.push({x,y:py,b:b+2,d:k*6});
    if(type==='core')used.push({x,y:y-pin.k*.32,b:pin.k*1.21,d:pin.k*1.29});
    if(type==='tower')used.push({x,y:y-pin.k*.40,b:pin.k*.65,d:pin.k*1.05});
  }
  for(const m of s.troops){
    if(m.bot)bars.push(txt(m.x,m.y-m.k*1.35,'CPU',k*12,tint[m.team],'paint-order="stroke" stroke="#071524" stroke-width="4"'));
    if(m.hp<m.maxHp||m.bot)bars.push(meter(m.x,m.y-m.k*1.17,m.k*.91,k*1.8,m.hp/m.maxHp,tint[m.team]));
  }
  const kills=new Set(s.events.filter(e=>e.kind==='death'&&e.from.id.startsWith('h')).map(e=>e.from.id));
  for(const [i,m] of units.entries()){
    const {n,p,x,y,k:size,motion:hero}=m;
    const f=k*(units.length>55?9.5:units.length>29?10.2:11.7),c=tint[hero.team],active=focus===n;
    const box=locatePlate(identity(n,p),f,bodies[i],{},surface);
    if(!box)continue;
    const {x:u,y:q,b,d}=box;
    used.push({...box,y:q+(hero.respawn?f*.54:k*1.5),d:d+(hero.respawn?f*1.2:k*4)});
    const base=q+d/2;
    if(Math.abs(u-x)>size*.6||Math.abs(y-q)>size*1.9)
      lines.push(path(`M${x} ${y-size*.6}L${u} ${q}`,'none','#041326ba',1.3*k));
    const health=hero.respawn?txt(u,base+f,Math.ceil(hero.respawn/1000)+'s',f,'#ffffff','paint-order="stroke" stroke="#041327" stroke-width="3"'):meter(u,base+.6*k,b-2*k,2.75*k,hero.hp/hero.maxHp,hero.shield?'#fff8b3':c);
    const rank=!hero.respawn&&hero.level>1?'◆'+hero.level:'';
    const ko=kills.has(hero.id)&&!hero.respawn;
    const badge=rank||ko?txt(x,y+f*.76,ko?('KO'+(hero.streak>1?' ×'+hero.streak:'')):rank,f*(ko?1.15:.91),hero.respawn?'#ffffff':gold,'paint-order="stroke" stroke="#0a1424" stroke-width="3"'):'';
    plates.push(`<g data-player="${n}" opacity="${hero.respawn?.87:1}">${plateArt(box,u,q,c,active,ink[hero.team])}${health}${badge}</g>`);
  }
  return `<g font-family="Segoe UI,system-ui,sans-serif" font-weight="700" text-anchor="middle" font-variant-numeric="tabular-nums">${lines.join('')}${bars.join('')}${plates.join('')}${score(s,w,h,v)}</g>`;
}
export function leagueFlat(plan){
  const {encounter:s,w,h}=plan;
  const url='/games/'+s.file;
  let out=`<image width="${w}" height="${h}" href="${url}" preserveAspectRatio="none"/>`;
  for(const o of Object.values(s.points)){
    const c=tint[o.team]||'#db96ff';
    if(!o.hp)continue;
    const body=o.type?'M0-35L12-16 9-7 13-2H-13L-9-7 -12-16Z':'M-10 0L-7-16 -10-20 1-32 11-18 7-13 12 0Z';
    out+=`<g transform="translate(${o.x} ${o.y}) scale(${o.k/32})"><ellipse rx="13" ry="5" fill="#07162999"/>${path(body,c,'#081328',2)}${path('M-6-19h12l-3 7h-6Z','#071522')}${path('M-4-16h8','none','#fff',2)}</g>`;
  }
  return out;
}
