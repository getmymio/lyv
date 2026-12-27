import {identity,locatePlate,plateArt} from './nameplates.js';
import {html} from '../ui.js';

// The two paintings share station IDs and sightlines. Coordinates are
// percent of screen space, measured at the walkable approach to each door.
const wide={
  forest:[32.5,31,18],tower:[44,31,13],mine:[70,34,17],
  lodge:[32,56,17],clinic:[69,55,19],hearth:[50,63,19],
  lake:[40.9,66,12],kitchen:[57,73,11]
};
const tall={
  forest:[21,29,27],tower:[44,31,24],mine:[79,30,26],
  lodge:[21,51,29],clinic:[79,51,28],hearth:[50,56,25],
  lake:[31,60.4,33],kitchen:[69,60,32]
};
const clamp=(n,a,b)=>Math.min(b,Math.max(n,a));
// Keep feet off the furnace, shoreline, roof edges and stacks.
// Leave snow-covered trails open for overflow.
function walkable(x,y,tall){
  if(tall){
    if(y>.30&&y<.408&&x>.452&&x<.59)return false;
    if(y>=.408&&y<.525&&x>.34&&x<.66)return false;
    if(y>.345&&y<.482&&(x<.34||x>.665))return false;
    if(y>.61&&(x<.47||x>.59))return false;
    return y>.265&&y<.819;
  }
  if(y>.29&&y<.58&&Math.abs(x-.5)<(y<.37?.055:.094))return false;
  if(y>.34&&y<.548&&(x<.32||x>.695))return false;
  if(y>.665&&x<.39)return false;
  if(y>.63&&(x<.356||x>.621))return false;
  if(y>.722&&x<.468)return false;
  return y>.264&&y<.87;
}
const teams={forest:'#efc477',lake:'#99e0fa',mine:'#c5c8fd',lodge:'#bce9cc',clinic:'#ffacad',hearth:'#ffba75',tower:'#ffd675',kitchen:'#ffbc9f'};
export function winterBoard(a,s){
  const {w,h,portrait:v}=s.viewport,sites=v?tall:wide,list=s.assets||[];
  const file=v?'winter-pass-tall.webp':'winter-pass.webp';
  a.ground('snow','#91acbf');
  a.backdrop(file,1,1,0,'stretch');
  a.encounter({id:'village',...s,sites,file});
  const groups=new Map();
  for(const person of list){
    const key=sites[person.place]?person.place:'lodge';
    if(!groups.has(key))groups.set(key,[]);
    groups.get(key).push(person);
  }
  const used=[];
  // Snowfields absorb overflow from a rush to a single job. Reserve the
  // closest pavement first so crowded names do not hide neighbouring crews.
  const clearing=v?[[.14,.46,.28,.316],[.3,.7,.32,.4],[.65,.89,.29,.332],[.1,.28,.49,.548],[.72,.9,.49,.548],[.32,.68,.54,.617],[.48,.84,.74,.808]]:
    [[.28,.7,.298,.345],[.29,.417,.36,.548],[.58,.71,.36,.548],[.215,.61,.558,.612],[.418,.63,.628,.71],[.65,.855,.558,.595],[.63,.73,.86,.9]];
  for(const [id,members] of [...groups.entries()].sort((a,b)=>a[1].length-b[1].length)){
    const [u,t,breadth]=sites[id],n=members.length;
    const high=n>13||list.length>37;
    const k=(v?1.42:1)*(n>40?19:high?25:list.length>12?32:38);
    const dx=k*(high?1.47:1.95),dy=k*(high?1.27:1.54);
    const cols=Math.min(n,Math.max(2,Math.floor(breadth*w/100/dx)+1));
    const rows=Math.ceil(n/cols),tx=u*w/100,ty=t*h/100;
    const options=[];
    if(n>cols*2){
      for(const [x1,x2,y1,y2] of clearing)
        for(let y=y1*h;y<=y2*h+1;y+=dy)
          for(let x=x1*w;x<=x2*w+1;x+=dx)options.push({x,y,d:Math.hypot(x-tx,y-ty)});
      options.sort((a,b)=>a.d-b.d);
    }
    const free=(x,y)=>walkable(x/w,y/h,v)&&!used.some(q=>Math.abs(x-q.x)<(k+q.k)*.58&&Math.abs(y-q.y)<(k+q.k)*.56);
    for(const [i,p] of members.entries()){
      const row=Math.floor(i/cols),width=Math.min(cols,n-row*cols);
      let x=tx+((i%cols)-(width-1)/2)*dx,y=ty+(row-(rows-1)/2)*dy;
      if(options.length){
        const spot=options.find(pt=>free(pt.x,pt.y));
        if(spot){x=spot.x;y=spot.y;}
      }
      x=clamp(x,k,w-k);y=clamp(y+Math.sin(p.n*2.4)*.112*k,k*2.15,h-k*2.5);
      if(!free(x,y)){
        let best=Infinity,ax=x,ay=y;
        for(let u=k;u<w-k;u+=dx*.7)for(let t=k*2.2;t<h-k*2;t+=dy*.75){
          const d=Math.abs(x-u)+Math.abs(y-t);
          if(d<best&&free(u,t)){best=d;ax=u;ay=t;}
        }
        x=ax;y=ay;
      }
      used.push({x,y,k});
      a.actor(p.n,x,y,k,teams[id],'winter:'+p.action,0,p);
    }
  }
}

function writing(x,y,value,size,color='#fff7e4',weight=700){
  return `<text x="${x}" y="${y}" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="middle">${html(String(value))}</text>`;
}
const ink='#091927',ice='#bbdef0',gold='#ffce7e';
function plate(x,y,w,h,stroke='#94b9d0',fill=ink){
  return `<path d="M${x+5} ${y}h${w-10}l5 5v${h-10}l-5 5H${x+5}l-5-5V${y+5}Z" stroke="${stroke}" stroke-opacity=".65" fill="${fill}" fill-opacity=".91"/>`;
}
const motifs={
  heat:'M10 1C12 8 3 9 7 15Q7 12 11 10Q16 14 11 19C23 15 16 6 10 1Z',
  food:'M1 10H19Q17 18 10 18Q3 18 1 10M5 8Q2 4 7 1Q5 4 8 8M12 8Q9 4 14 1Q12 4 15 8',
  hope:'M10 18L2 10C-2 3 7 0 10 6C14 0 22 3 18 10Z',
  wood:'M2 10l11-8q7 0 5 7L7 18q-7 1-5-8M4 11q-2 4 2 5q3-1 2-4t-4-1',
  meat:'M7 12C3 4 12 0 17 4s0 13-7 10l-4 4q-5 2-4-3Z',
  coal:'M1 12L5 4L13 2L19 10L16 17L6 18Z'
};
function icon(key,x,y,b,c){
  return `<path d="${motifs[key]}" transform="translate(${x} ${y}) scale(${b/20})" fill-rule="evenodd" fill="${c}"/>`;
}
function status(s){
  const {w,h,portrait:v}=s.viewport,k=v?1.35:1;
  const done=s.elapsed>=s.duration||!s.hope;
  const ttl=done?(s.hope?'Thaw':'Winter lost'):s.started?(s.storm?'Blizzard ':'Day ')+s.night+' / 3':'3 nights';
  const time=done?s.rescued+' saved':s.started?Math.ceil(s.nextIn/1000)+'s to '+(s.storm?s.night===3?'thaw':'dawn':'storm'):'Until thaw';
  // Keep the same left-to-right scan in portrait without a second row over the tower.
  const left=(w-622*k)/2;
  let out=`<g transform="translate(${left} 8) scale(${k})">`+plate(0,0,622,28)+
    writing(50,18,ttl,12.7)+writing(123,18,s.temperature+'°C',13.5,s.storm?'#9adcff':ice)+writing(193,18,time,12.5,gold);
  for(const [i,key] of ['wood','coal','meat'].entries()){
    const x=255+56*i;
    out+=icon(key,x,6,16,[gold,ice,'#ffaaa1'][i])+writing(x+33,18,s[key],13);
  }
  for(const [i,key] of ['heat','food','hope'].entries()){
    const x=424+i*65,c=s[key]<28?'#ff816d':[gold,'#bfe794','#ffa7a6'][i];
    out+=icon(key,x,6,16,c)+writing(x+38,18,s[key]+'%',12.6,c);
  }
  out+='</g>';
  if(done)return out;
  const commands=!s.started?['!fell','!hunt','!mine','!winter']:['!fell','!mine','!stoke','!hunt','!cook',
    ...(s.project?['!build '+s.project]:[]),...(s.rescueReady?['!rescue']:[]),'!tend','!rest','!winter'];
  const font=v?(s.project?18:20):14,pad=v?(s.project?14:17):22;
  const widths=commands.map(c=>c.length*font*.56+pad);
  const total=widths.reduce((a,b)=>a+b,0);
  let x=(w-total)/2;
  const cy=h-(v?37:23);
  out+=plate(x-8,cy-font*1.03,total+16,font*2.06,'#ffd690');
  commands.forEach((cmd,i)=>{
    const len=widths[i];
    if(i)out+=`<path d="M${x} ${cy-font*.5}v${font}" stroke="#688497" stroke-width="1"/>`;
    out+=writing(x+len/2,cy+font*.31,cmd,font,cmd==='!rescue'||s.alert?.includes(cmd)?gold:'#fcf9eb');
    x+=len;
  });
  // The relevant orders are already highlighted below the warning.
  const alert=s.alert?.split(' · !')[0];
  const warning=alert?(s.alert.includes('!rescue')&&s.rescueLeft>0?alert+' · '+Math.ceil(s.rescueLeft/1000)+'s':alert):
    s.started?'':'Choose a job in chat · Jobs repeat every 6s';
  if(warning){
    const size=v?19:13,b=size*(warning.length*.55+2.9),y=cy-font*2.25;
    out+=plate((w-b)/2,y-size,b,size*1.86,s.rescueReady?'#ffa57b':ice)+writing(w/2,y+size*.26,warning,size,gold);
  }
  return out;
}
function badges(plan){
  const {portrait:v,units,focus,w,h}=plan,used=[];
  const bodies=units.map(({x,y,k})=>({x,y:y-.4*k,b:.72*k,d:k}));
  const surface={w,h,bodies,used,cap:v?101:48};
  const lines=[],parts=[];
  for(const [i,p] of units.entries()){
    const {n,x,y,k,motion:m}=p,active=n===focus;
    const f=(v?1.38:1)*(units.length>35?10.2:11.6);
    const risk=m.cold>=70;
    const box=locatePlate(identity(n,p.p),f,bodies[i],{},surface);
    if(!box)continue;
    const {x:px,y:py,b,d}=box;
    used.push(box);
    const dx=px-x,dy=py-bodies[i].y;
    const c=risk?'#96deff':active||m.held?gold:p.c;
    const progress=m.working?clamp(((plan.encounter.now-m.at)%6000)/6000,0,1):0;
    if(Math.abs(dx)>k*.48||Math.abs(dy)>k*1.35){
      const endX=clamp(x,px-b/2+3,px+b/2-3),endY=clamp(bodies[i].y,py-d/2+2,py+d/2-2);
      lines.push(`<path d="M${x} ${bodies[i].y}L${endX} ${endY}" stroke="#0a192a" stroke-width="1.35" opacity=".76"/>`);
    }
    const hold=m.held?`<path d="M${x-2} ${y-3}v6m4-6v6" stroke="#ffde87" stroke-width="2.5"/>`:'';
    parts.push(`<g data-player="${n}">${plateArt(box,px,py,c,active,active?'#432915':ink)}${progress?`<path d="M${px-b/2+4} ${py+d/2-1}h${(b-8)*progress}" stroke="${c}" stroke-width="1.7"/>`:''}${hold}${risk?writing(px+b/2+5,py+f*.34,'❄',1.2*f,c):''}</g>`);
  }
  return lines.join('')+parts.join('');
}
export function winterLabels(plan){
  return `<g font-family="Segoe UI,system-ui,sans-serif" font-variant-numeric="tabular-nums">${badges(plan)}${status(plan.encounter)}</g>`;
}
export function winterFlat(plan){
  const {w,h,encounter:s}=plan;
  const url='/games/'+s.file;
  return `<image href="${url}" width="${w}" height="${h}" preserveAspectRatio="none"/>${s.storm?`<rect width="${w}" height="${h}" fill="#18375b" opacity=".32"/>`:''}`+
    plan.units.map(({x,y,k,c})=>`<g transform="translate(${x} ${y}) scale(${k/30})"><ellipse rx="10" ry="4" fill="#0e243a66"/><path d="M-5-7v7M5-7v7" stroke="#231e20" stroke-width="6"/><path d="M-8-5Q-11-24 0-23Q11-24 8-5Z" fill="${c}" stroke="#332528" stroke-width="2"/><circle cy="-21" r="8" fill="#372831" stroke="#edcd97" stroke-width="3"/><path d="M-4-21h8" stroke="#ffc583" stroke-width="3"/></g>`).join('');
}
