// Screen coordinates are shared by the WebGL models, board labels and SVG fallback.
import {html} from '../ui.js';
export const cards={
  aram:['Minion MOBA · ARAM Chaos','Tactics','Meet on a single frozen bridge. Smash the tower and expose the enemy heart.','#8ae0ff','Minions','Shield beats Bolt, Bolt beats Siege, Siege beats Shield. Earn 40g for a kit.',3],
  corners:['Corner Wave Wars','Strategy','Hold your corner against three armies. Spend on troops or stronger future waves.','#ffc483','Marshals','Patrols move clockwise. Flanking hits the other neighbour. Mend before a heavy attack.',3],
  doom:['Minion MOBA · Doom Bots','Co-op','Defend the last beacon from four mechanical giants in eight waves.','#ff9d91','Defenders','Use one counter per four orders. Pair with bolts to break the boss quickly.',3],
  rift:['Minion MOBA · Classic Rift','Tactics','Open one of three gates or leave your lane to fight for the river shrine.','#87e6b7','Vanguard','Add top, mid or bot. Claim the pit to gain +2 on occupied lanes next wave.',3],
};
export const hues=['#49ddff','#ff765f','#82efa4','#d399ff'];
const team=['Azure','Ember','Jade','Orchid'];
export const palettes={
  rift:['#142f33','#597253','#829364','#a69469','#425646','#275847','#4a9270'],
  aram:['#15263d','#4b6e84','#7aa4bd','#839cad','#596b83','#315065','#83c7d5'],
  doom:['#281c37','#544060','#745673','#8e6767','#513b57','#412c4a','#a54869'],
  corners:['#342333','#885a38','#a27548','#d29a5c','#845032','#664328','#c97836']
};
const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const badge=(x,y,w,label,c='#f4f6f8',size=19)=>`<g transform="translate(${x} ${y})">
  <rect x="${-w/2}" y="-18" width="${w}" height="36" rx="10" fill="#0f1729" fill-opacity=".95" stroke="${c}" stroke-opacity=".5" stroke-width="1.5"/>
  <text y="7" text-anchor="middle" fill="${c}" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="750">${html(String(label))}</text></g>`;
const bar=(x,y,w,hp,max,c)=>`<rect x="${x-w/2-3}" y="${y-3}" width="${w+6}" height="14" rx="6" fill="#121728"/><rect x="${x-w/2}" y="${y}" width="${w*hp/max}" height="8" rx="4" fill="${c}"/>`;
// Lanes are expressed along the long axis of the canvas. The portrait
// battlefield grows north, but the camera pitch and all text stay upright.
export function positions(s){
  const {w,h,portrait}=s.viewport||{w:1200,h:440,portrait:false};
  const L=portrait?h:w,W=portrait?w:h;
  const k=portrait?1.34:h<500?.72:1;
  const fort=s.mode==='corners',doom=s.mode==='doom',rift=s.mode==='rift';
  const xy=(u,v)=>portrait?[v*W,h-u*L]:[u*L,v*W];
  const towers=[],fighters=[],paths=[],groups=[],crew=s.crew||[];
  const memberSide=m=>m.team??(doom?0:(m.number-1)%(fort?4:2));
  const armies=Array.from({length:fort?4:2},(_,side)=>crew.filter(m=>memberSide(m)===side));
  const addTower=(side,u,v,lane=-1)=>{
    const [x,y]=xy(u,v);
    towers.push({team:side,x,y,lane,core:lane<0,hp:lane<0?s.hp[side]:s.gates[side][lane]});
  };
  const road=(a,b,width)=>paths.push([...xy(...a),...xy(...b),width*k]);
  const deploy=(team,lane,start,end,width,members,population)=>{
    const [x,y]=xy(...start),[tx,ty]=xy(...end);
    const angle=Math.atan2(ty-y,tx-x);
    const length=Math.hypot(tx-x,ty-y);
    const history=s.army.filter(m=>m.team===team&&m.lane===lane);
    const count=Math.max(population,members.length);
    if(!count)return;
    const rows=Math.max(1,Math.round(Math.sqrt(count*width*k/length)));
    const cols=Math.ceil(count/rows);
    const step=Math.min(length/cols,k*61);
    const across=Math.min(width*k/rows,k*57);
    const scale=Math.min(k*.61,step/67,across/76);
    groups.push({team,lane,x,y,tx,ty,angle});
    for(let i=0;i<count;i++){
      const m=members[i];
      const row=i%rows,col=Math.floor(i/rows);
      const longitudinal=length-(col+.5)*step;
      const lateral=(row-(Math.min(rows,count-col*rows)-1)/2)*across;
      const unit=m?.unit||history[i%history.length]?.unit||['shield','bolt','siege','heal','bolt'][i%5];
      fighters.push({team,lane,i,unit,angle,m,scale,dead:fort&&!s.hp[team],
        x:x+longitudinal*Math.cos(angle)-lateral*Math.sin(angle),
        y:y+longitudinal*Math.sin(angle)+lateral*Math.cos(angle)});
    }
  };
  let shrine=null;
  const [bx,by]=xy(.788-.009*s.round,.41);
  if(fort){
    const edge=portrait?.125:.105;
    const bases=[[edge,.215],[1-edge,.215],[1-edge,.785],[edge,.785]];
    bases.forEach(([u,v],i)=>addTower(i,u,v));
    bases.forEach(([x,y],i)=>{
      const next=(i+1)%4;
      const [a,b]=bases[next];
      const at=t=>[x+(a-x)*t,y+(b-y)*t];
      const horizontal=y===b;
      road([x,y],[a,b],horizontal?133:180);
      deploy(i,0,at(horizontal?.095:.18),at(horizontal?.90:.835),horizontal?114:168,armies[i],s.hp[i]?horizontal?10:6:0);
    });
  }else if(rift){
    const azure=[.083,.782],ember=[.917,.218];
    addTower(0,...azure);addTower(1,...ember);
    const routes=[
      [azure,[.094,.40],[.142,.212],[.243,.19],[.75,.19],ember],
      [azure,[.235,.62],[.765,.38],ember],
      [azure,[.25,.81],[.757,.81],[.858,.788],[.906,.60],ember]
    ];
    shrine=xy(.50,.344);
    routes.forEach((path,lane)=>{
      for(let j=1;j<path.length;j++)road(path[j-1],path[j],124);
      const at=u=>[u,lane===0?.19:lane===2?.81:.5+(.5-u)*.453];
      for(let side=0;side<2;side++){
        const row=armies[side].filter((m,i)=>(m.lane??[1,0,2][i%3])===lane);
        const mirror=u=>side?1-u:u;
        addTower(side,...at(mirror(.224)),lane);
        deploy(side,lane,at(mirror(portrait?.283:.266)),at(mirror(.497)),112,row,4);
      }
    });
  }else{
    const at=u=>[u,.5+(.5-u)*(doom?.31:.405)];
    addTower(0,...at(.09));
    if(!doom)addTower(1,...at(.91));
    road(at(.033),at(.967),doom?332:302);
    for(const side of doom?[0]:[0,1]){
      const mirror=u=>side?1-u:u;
      if(!doom)addTower(side,...at(mirror(.195)),0);
      deploy(side,0,at(mirror(doom?.17:.245)),at(mirror(doom?.595:.495)),doom?295:267,armies[side],doom?18:12);
    }
  }
  return {w,h,portrait,k,towers,paths,groups,fighters,shrine,bx,by};
}
const tag=(x,y,width,title,c,k)=>`<g transform="translate(${x} ${y}) scale(${k})">${badge(0,0,width,title,c,16)}</g>`;
// Each icon is a physical station with lit charge cells rather than a vote tally.
// Stage coordinates stay clear of the unit formations on both cameras.
function outposts(s,{w,h,k,portrait}){
  if(!s.works)return '';
  const docks={
    aram:portrait?[[.19,.804],[.81,.179]]:[[.4,.155],[.61,.86]],
    rift:portrait?[[.41,.82],[.59,.103]]:[[.23,.38],[.755,.639]],
    doom:portrait?[[.823,.238]]:[[.404,.148]],
    corners:portrait?[[.5,.293],[.5,.40],[.5,.61],[.5,.72]]:[[.335,.415],[.665,.415],[.665,.584],[.335,.584]]
  };
  const names={aram:['ballista','wall'],rift:['camp','ward'],doom:['lens','crystal'],corners:['catapult','mortar']};
  const icons={
    ballista:'<path d="M-9 0L-1-20 8 0M-17-22L0-11 15-22M0-3V-28" stroke="#f8bd65" stroke-width="4"/><path d="M-6-26L0-37 6-26Z" fill="#ecebda"/>',
    wall:'<path d="M-16 0L-18-20-8-15-2-31 5-17 16-26 14-2Z" fill="#68a7df"/><path d="M-8-15-2-31 3-3M6-16L16-26 9-1" fill="#c2ffff"/>',
    camp:'<path d="M-19-3L-3-30 19-2 1 5Z" fill="#cb784d"/><path d="M-4-27L1 5 19-2Z" fill="#ffd198"/><path d="M-12 0L-5-15-2 3Z" fill="#35212e"/>',
    ward:'<path d="M-9 1L-5-17H5L9 1Z" fill="#9477a1"/><path d="M-18-21Q0-38 18-21Q0-4-18-21" fill="#f8c656"/><circle cy="-21" r="8" fill="#5d307e"/><circle cy="-21" r="4" fill="#c2ffff"/>',
    catapult:'<path d="M-16-5H16M10-3L-12-31M-6-8L0-19" stroke="#db9459" stroke-width="5"/><circle cx="-11" cy="-29" r="7" fill="#adaac6"/><circle cy="-2" r="6" fill="#f9ce91"/>',
    mortar:'<path d="M-17-10H16V0H-17ZM-12-11V-21H10V-11" fill="#ec9462"/><path d="M-5-27L8-16 16-31Z" fill="#dce8ff"/>',
    lens:'<path d="M-10 0L0-20 10 0Z" fill="#ce9849"/><circle cy="-21" r="13" fill="#ffcf64"/><circle cy="-21" r="9" fill="#f57a41"/><circle cx="-3" cy="-24" r="4" fill="#fff5b8"/>',
    crystal:'<path d="M-13-19L0-37 13-19 0-1Z" fill="#55bcef"/><path d="M0-37L13-19 0-1Z" fill="#88f8fa"/>'
  };
  return s.works.map((set,team)=>{
    const [u,v]=docks[s.mode][team];
    if(!s.hp[team])return '';
    return set.map(({power,staff},i)=>{
      const name=names[s.mode][i],c=hues[team];
      const steps=Math.max(...power);
      const tally=s.mode==='rift'?power.join('·'):'+'+steps;
      return `<g data-object="${name}" transform="translate(${u*w+(i-.5)*100*k} ${v*h}) scale(${k})">
        <ellipse rx="24" ry="10" fill="#12172d" stroke="${c}" stroke-width="2"/>
        ${staff?`<ellipse cy="-16" rx="25" ry="28" fill="${c}" opacity=".35"><animate attributeName="opacity" values=".15;.45;.15" dur="2.1s" repeatCount="indefinite"/></ellipse>`:''}
        <g stroke="#20314a" stroke-width="1.3">${icons[name]}</g>
        <rect x="-47" y="9" width="94" height="19" rx="6" fill="#071423ef"/>
        <text y="22" text-anchor="middle" fill="${c}" font-family="Segoe UI,sans-serif" font-size="13" font-weight="700">!${name} ${tally}</text>
        ${staff?`<circle cx="21" cy="-26" r="12" fill="#12172d" stroke="${c}"/><text x="21" y="-22" fill="white" font-size="12" font-family="Segoe UI" font-weight="700" text-anchor="middle">${staff}</text>`:''}</g>`;
    }).join('');
  }).join('');
}
export function battleLabels(s){
  const {w,h,k,towers,fighters,bx,by,portrait}=positions(s);
  const fort=s.mode==='corners',doom=s.mode==='doom',rift=s.mode==='rift';
  const mid=(n,l,r)=>Math.max(l,Math.min(r,n));
  const badges=towers.map(t=>{
    const side=t.team,col=hues[side];
    const limit=fort?36:t.core?12:rift?4:6;
    const width=t.core?134:rift?71:83;
    const title=t.core?team[side]+'  '+t.hp+' HP':(rift?['Top','Mid','Bot'][t.lane]:'Gate')+' · '+t.hp;
    const x=mid(t.x,k*(width/2+4),w-k*(width/2+4));
    const y=mid(t.y+32*k,55*k,h-75*k);
    return `<g transform="translate(${x} ${y}) scale(${k})">${badge(0,0,width,title,col,15)}${bar(0,16,width-8,t.hp,limit,col)}</g>`;
  }).join('');
  const title=rift?(s.buff==null?'Shrine · !pit':team[s.buff]+' · River +2'):
    fort?'Clockwise patrols':doom?(s.phase===4?'Beacon secure':s.forecast[1]):
    s.wave>=s.limit-1?'Exposed cores':s.wave%3===0?'Siege bonus +2':s.wave%2===0?'Medic bonus +1':'Frost bridge';
  let heading='';
  if(fort)heading=tag(w/2,h/2,192,title,'#ffdea2',k);
  else if(doom){
    const x=mid(bx,144*k,w-144*k),y=Math.max(portrait?86:63,by-(portrait?149:175)*k);
    heading=tag(x,y,228,s.forecast[0]+' · '+s.foe+' HP','#ffcfad',k)+
      bar(x,y+22*k,211*k,s.foe,s.phase===3?12:10,'#ff5575')+
      tag(x,by+89*k,275,s.phase===4?title:'!'+s.forecast[2]+' · 1 per 4 orders','#ffc98a',k);
  }else{
    const pos=rift?(portrait?[w*.53,h*.2]:[w*.84,h*.51]):(portrait?[w*.25,h*.16]:[w*.21,h*.16]);
    heading=tag(...pos,180,title,'#ffe3a6',k);
    for(const i of [0,1])if(!s.seats[i])heading+=tag(
      portrait?w*(i?.80:.19):w*(i?.1:.9),portrait?h*(i?.21:.79):h*(i?.17:.83),
      140,'CPU · '+s.forecast[i],hues[i],k);
  }
  const players=fighters.filter(f=>f.m).sort((a,b)=>Number(a.m.number===s.focus)-Number(b.m.number===s.focus)).map(f=>{
    const active=f.m.number===s.focus;
    const work=s.works?.[f.team]?.findIndex(o=>o.workers.includes(f.m.number))??-1;
    const color=f.dead?'#ffb4a9':f.m.ready?'#fcdf87':hues[f.team];
    const scale=Math.min(k,f.scale*1.82);
    const width=f.m.number>99?36:25;
    const x=mid(f.x,width*.52*scale,w-width*.52*scale),y=f.y-34*f.scale-8*scale;
    return `<g data-player="${f.m.number}" transform="translate(${x} ${y}) scale(${scale})">
     <rect x="${-width/2}" y="-9" width="${width}" height="17" rx="6" fill="${active?'#ffe992':'#060e1de8'}" stroke="${active?'#fff7cf':color}"/>
     ${work<0?'':`<path d="M12-8l5-6 5 6-5 6Z" fill="${work?'#9defff':'#ffbd65'}" stroke="#242140"/>`}
     <text fill="${active?'#14243e':color}" text-anchor="middle" y="4" font-family="Segoe UI,sans-serif" font-size="13" font-weight="800">${f.m.number}</text></g>`;
  }).join('');
  const focus=fighters.find(f=>f.m&&f.m.number===s.focus);
  let callout='';
  if(focus?.m.name) {
    // A long Twitch name never hides the ID of a neighbouring unit.
    const [x,y]=fort?[.50,.58]:rift?(portrait?[.38,.89]:[.374,.348]):
      doom?(portrait?[.21,.894]:[.59,.88]):portrait?[.18,.865]:[.77,.865];
    const name=String(focus.m.name);
    callout=tag(w*x,h*y,198,focus.m.number+' · '+(name.length>12?name.slice(0,11)+'…':name),'#ffe992',k*.82);
  }
  return outposts(s,{w,h,k,portrait})+badges+heading+players+callout;
}

// Compact software fallback uses the same projection as the WebGL encounter.
function diorama(s){
  const [sky,field,grass,path,edge,wood,leaf]=palettes[s.mode];
  const {w,h,k,towers,paths,fighters,bx,by}=positions(s);
  const group=(x,y,body,z=1)=>`<g transform="translate(${x} ${y}) scale(${z})">${body}</g>`;
  const orb=(x,y,r,c)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const track=(c,d)=>paths.map(([x,y,a,b,width])=>`<path d="M${x} ${y}L${a} ${b}" stroke="${c}" stroke-width="${width+d}" stroke-linecap="round"/>`).join('');
  const scenery=`<defs><linearGradient id="${s.mode}ground" x2="0" y2="1"><stop stop-color="${grass}"/><stop offset="1" stop-color="${sky}"/></linearGradient></defs>
    <rect width="${w}" height="${h}" fill="url(#${s.mode}ground)"/>
    ${repeat(220,i=>group((i*577)%w,(i*191)%h,`<path d="M-29 20L0 -47L29 20Z" fill="${wood}"/><path d="M-24 1L0 -48L20 1Z" fill="${leaf}"/>`,k*(.53+(i%9)*.07)))}
    ${track(edge,15)}${track(path,0)}<g opacity=".42" stroke-dasharray="4 36">${track(field,-2)}</g>`;
  const forts=towers.map(t=>group(t.x,t.y,`<ellipse cy="6" rx="46" ry="18" fill="#10172966"/><path d="M-36 3L-24 -46H26L36 3L0 18Z" fill="#383855"/>
    ${t.hp?`<path d="M-37 -58L-19 -68L0 -53L23 -68L37 -58L30 -30L0 -21L-30 -30Z" fill="${hues[t.team]}"/>
    <path d="M-12 -62L0 -99L13 -64L0 -46Z" stroke="#fff" fill="${hues[t.team]}" stroke-width="3"/>`:''}`,k*(t.core?.83:.58))).join('');
  const troops=fighters.map(({x,y,team,i,scale})=>group(x,y,`<ellipse rx="23" ry="8" fill="#10172988"/><path d="M-19 1L-11 -27H11L19 1Z" fill="${hues[team]}"/>
    ${orb(0,-31,18,hues[team])}${orb(0,-30,13,sky)}${orb(-5,-30,3,'#fff')}${orb(5,-30,3,'#fff')}
    <path d="M-16 -41L-11 -58L0 -45L12 -57L17 -40Z" fill="${i%2?'#ffcb6b':hues[team]}"/>`,scale*.86)).join('');
  const boss=s.mode==='doom'?group(bx,by-28*k,`<path d="M-119 -90L-67 -57L0 -116L73 -57L121 -90L78 40L0 92L-75 40Z" fill="#492640" stroke="#f09075" stroke-width="11"/>
    ${orb(0,-13,58,'#ed5e4c')}${orb(0,-13,31,'#ffe684')}${orb(0,-13,19,'#fff5d6')}`,.77*k):'';
  return scenery+forts+troops+boss+battleLabels(s);
}
export const scenes=Object.fromEntries(Object.keys(cards).map(id=>[id,diorama]));
