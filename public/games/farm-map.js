import {chores,crops,npcs,places} from './farm-data.js';
import {villageBeds,villagers} from './farm-villagers.js';
import {html} from '../ui.js';

// Logical screen coordinates in the two painted valleys. Sites are shared
// by the models, the route destinations, interactive areas and the SVG view.
// [sign X/Y, road X/Y, tap area width/height, optional centre X/Y].
const land={
  bakery:[176,87,223,163,168,125,193,114],market:[438,78,425,168,227,116,445,116],
  inn:[687,80,641,163,210,123,701,116],smith:[903,80,857,165,158,126,922,117],
  chapel:[1104,78,1057,164,141,130,1108,112],
  dairy:[96,213,172,319,282,135,162,265],pasture:[1090,209,924,318,265,141,1035,261],
  coop:[91,380,191,459,286,132,165,404],sty:[1091,375,968,462,274,133,1048,407],
  orchard:[170,528,222,608,287,118,185,558],apiary:[514,523,588,578,200,118,505,569],
  pond:[784,529,698,583,190,126,776,572],mill:[1031,520,975,590,216,133,1030,567],
  field:[600,339,600,339,550,294]
};
const vertical={
  bakery:[127,130,73,291,162,212,128,199],market:[287,123,234,290,145,202,285,201],
  inn:[474,120,415,289,184,208,484,200],smith:[656,132,595,289,158,205,658,204],
  chapel:[813,119,755,284,141,205,813,196],
  dairy:[124,371,287,550,380,225,239,443],pasture:[780,373,606,551,380,224,673,447],
  coop:[129,1059,275,1215,376,190,232,1113],sty:[746,1062,565,1212,394,190,669,1113],
  orchard:[139,1281,238,1416,218,213,125,1371],apiary:[345,1281,401,1435,171,198,336,1363],
  pond:[544,1284,492,1450,171,209,543,1366],mill:[774,1271,700,1473,226,215,754,1367],
  field:[449,788,449,788,790,405]
};
const herds=[
 // name, position in each view, scale, facing
 ['cow',210,249,275,400,1.18,1],['cow',266,266,342,421,1.05,-1],
 ['cow',187,289,363,481,.87,1],['goat',232,295,262,480,1,-1],['goat',276,304,304,509,.79,-1],
 ['horse',947,244,518,418,1.17,1],['horse',994,252,601,434,1.02,-1],
 ['sheep',931,282,500,493,1,1],['sheep',998,285,585,504,1.08,-1],
 ['sheep',1048,299,631,470,.87,-1],['sheep',1090,304,553,473,.78,-1],
 ['rooster',183,398,221,1118,1.23,1],['hen',231,386,305,1087,1.26,-1],
 ['hen',280,399,361,1104,1.22,-1],['hen',207,430,254,1154,1.03,1],
 ['chick',245,411,280,1108,.9,-1],['chick',259,417,265,1105,.92,1],
 ['chick',267,425,253,1091,.93,-1],['hen',159,435,219,1169,1.14,-1],
 ['duck',115,437,179,1154,1.06,1],['duck',281,436,364,1155,1.09,-1],
 ['pig',960,401,536,1118,1.17,1],['pig',1003,433,636,1149,1.14,-1],
 ['pig',1060,443,674,1179,.75,-1],['rabbit',921,428,517,1170,1.06,1],
 ['rabbit',958,434,553,1155,.93,-1],['rabbit',1017,386,590,1085,.98,1],
 ['duck',789,582,543,1368,1.21,-1],['duck',818,607,584,1397,1,1],
 ['bee',475,565,303,1350,.98,1],['bee',506,544,370,1350,1,-1],['bee',540,589,305,1401,1,-1]
];
const tints=['#f77d4a','#56decc','#ffd24f','#9bc8ff','#f58ad4','#c3e671','#ba8bf8','#ff997d'];
const hues={grain:'#f0bf3f',corn:'#ffdf47',carrot:'#ff8529',cabbage:'#a2dd5c',pumpkin:'#ff821a',tomato:'#f44a39',berry:'#f33768'};
const file=name=>'/games/'+name;
const animalJob={
  cow:'dairy',goat:'goat',sheep:'pasture',horse:'horse',rabbit:'rabbit',pig:'sty',
  hen:'coop',chick:'coop',rooster:'coop',duck:'ducks',bee:'apiary'
};
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));

function grow(a,cell,crowd){
  const {x,y,width:b,height:d,item,stage,watered,quality,ripe}=cell;
  const soil=watered?'#563521':quality?'#653816':'#975634';
  a.box(x,y,b,d,1.8,'#653c28',.25);
  a.box(x,y,b-3,d-3,1.4,soil,2);
  const rows=d>110?4:d>70?3:2,cols=b>110?5:b>87?4:3;
  const k=Math.min(2.36,(b-6)/cols/12.2,(d-4)/rows/11.1);
  for(let i=0;i<rows;i++){
    const py=y+((i+.5)/rows-.5)*(d-6);
    a.box(x,py,b-7,d/rows*.55,1.35,watered?'#6c3e28':'#ac6336',3.4);
    for(let j=0;j<cols;j++){
      const px=x+((j+.5)/cols-.5)*(b-7),sy=py+Math.sin(j*31+i)*1.4;
      if(item)a.prop('farm:'+item,px,sy+3*k,k,hues[item]||'#87ca52',4.7,j*.057,{growth:stage});
      else a.ball(px,sy,1.35*k,'#633617',4.9,.6);
    }
  }
  if(ripe)a.glow(x,y,Math.min(b,d)*.43,'#ffca3b',6);
  if(!cell.seed&&!cell.community){
    const lane=y+d/2-1;
    if(item){
      const len=Math.max(1,b*stage);
      a.box(x,lane,b,3,1,'#412419',4);
      a.box(x+(len-b)*.5,lane,len,2.4,1,ripe?'#ffce47':watered?'#46d0ff':'#9bd451',5);
    }
    if(quality&&!crowd)a.prop('crate',x+b*.43,y-d*.42,.29,'#db944f',5);
  }
}

function fields(a,s,sites){
  const people=s.assets,small=people.length<=5;
  if(!people.length){
    const beds=villageBeds(sites.field);
    for(const cell of beds)grow(a,cell,false);
    return beds;
  }
  const [cx,cy,,,w,h]=sites.field;
  const n=people.length<=1?8:small?12:Math.max(20,people.length);
  const cols=small?4:Math.max(5,Math.ceil(Math.sqrt(n*1.21)));
  const rows=Math.ceil(n/cols),dx=w/cols,dy=h/rows;
  const cells=[],nursery=Object.keys(crops);
  const choices=small?[5,6,9,10,1]:[];
  const assigned=new Map(people.map((p,i)=>[small?choices[i]:i,p]));
  let seeds=0;
  for(let i=0;i<cols*rows;i++){
    const p=assigned.get(i),r=Math.floor(i/cols),j=i%cols;
    const x=cx+(j-(cols-1)/2)*dx,y=cy+(r-(rows-1)/2)*dy+2;
    const seed=!p&&seeds<nursery.length?nursery[seeds++]:null;
    const item=p?.crop||seed;
    const cell={x,y,width:dx*.87,height:dy*.77,n:p?.n,seed,item,
      ripe:p?.ripe,stage:p?.growth??(seed?1:0),bonus:p?.bonus,watered:p?.watered,
      quality:p?.quality,away:p?.place!=='field'};
    if(!p&&!seed){
      // Keep unclaimed ground visibly distinct from a ready harvest.
      if(small){
        a.prop('crate',x-9,y+5,.71,'#a1703a',0,.35);
        a.prop('barrel',x+12,y-3,.8,'#a56b34',0,-.23);
      }
      continue;
    }
    cells.push(cell);
    grow(a,cell,n>32);
  }
  return cells;
}
export function farmBoard(a,s){
  const tall=s.viewport.portrait,sites=tall?vertical:land,k=tall?1.48:1;
  const name=tall?'farm-greenway-tall.webp':'farm-greenway.webp';
  a.ground('grass','#718847');a.backdrop(name,1,1,0,'stretch');
  const cells=fields(a,s,sites);
  const pins=[],barriers=[],animals=[];
  for(const [id,site] of Object.entries(sites)){
    if(id==='field')continue;
    const [x,y]=site,who=Object.entries(npcs).find(([,p])=>p.place===id);
    const jobs=(s.chores||[]).filter(q=>q.place===id).sort((p,q)=>q.reward-p.reward);
    const best=jobs[0];
    const caption=who?who[1].name:places[id];
    const font=tall?17:12.4;
    const b=Math.ceil(caption.length*font*.55+font*(who?2.2:3.32));
    const pin={id,x,y,b,d:font*1.75,font,caption,who:who?.[0],best};
    pins.push(pin);barriers.push(pin);

  }
  for(const [type,x,y,u,v,size,face] of herds){
    const tx=tall?u:x,ty=tall?v:y;
    const pond=type==='duck'&&ty>(tall?1300:530);
    const scale=k*size*(['rooster','hen','duck','bee','rabbit'].includes(type)?1.4:type==='chick'?1.15:1.22);
    a.prop('farm:'+type,tx,ty,scale,'#ffdead',type==='bee'?7:0,face<0?Math.PI:0);
    if(pond)a.ring(tx,ty+2,12*scale,'#c4f4db',1,.86);
    const wide=['cow','horse','sheep','goat','pig'].includes(type);
    animals.push({x:tx,y:ty-7*scale,job:pond?'pond':animalJob[type],w:scale*(wide?35:21),h:scale*(wide?26:22)});
  }
  for(const p of cells){
    if(p.seed||p.away)barriers.push({x:p.x,y:p.y+p.height*.26,b:(p.seed?66:24)*k,d:14*k});
  }
  const groups=new Map();
  for(const [i,p] of s.assets.entries()){
    const n=p.n??s.crew[i]?.number;
    if(n==null)continue;
    const place=sites[p.place]?p.place:'field';
    if(!groups.has(place))groups.set(place,[]);
    groups.get(place).push({...p,n});
  }
  const people=s.assets.length;
  for(const [place,list] of groups){
    const [signX,,cx,cy]=sites[place],size=list.length;
    const inTown=pins.some(pin=>pin.id===place&&pin.who);
    const columns=Math.ceil(Math.sqrt(size*1.55)),rows=Math.ceil(size/columns);
    const capacity=tall?5:4;
    const zoom=Math.min(1,capacity/columns);
    const dx=42*k*zoom,dy=32*k*zoom;
    const townX=[];
    if(inTown&&size>1){
      // Fan out either side of the resident. Skip any column outside the
      // frame so people at an edge shop keep separate places in the queue.
      const px=place==='market'&&!tall?390:signX,side=Math.sign(cx-px);
      const margin=16*k*Math.max(.54,zoom)*1.04+6;
      for(let i=0;i<columns;i++){
        const offset=Math.max(k*28,dx*.86)+i*dx;
        for(const x of [px+side*offset,px-side*offset]){
          if(x>=margin&&x<=s.viewport.w-margin)townX.push(x);
        }
      }
    }
    for(const [i,p] of list.entries()){
      const plot=cells.find(c=>c.n===p.n);
      if(!plot)continue;
      const home={x:plot.x-plot.width*.33,y:plot.y+plot.height*.43,z:5};
      let x,y,scale;
      if(place==='field'){
        scale=Math.min(k*1.25,plot.height/43,plot.width/45);
        x=home.x;y=home.y;
      }else{
        const row=Math.floor(i/columns);
        const width=Math.min(columns,size-row*columns);
        x=townX[i%columns]??cx+(i%columns-(width-1)/2)*dx;
        const spread=(rows-1)*dy/2;
        const anchorY=Math.min(cy,s.viewport.h-(tall?112:48)-spread);
        y=anchorY+row*dy-spread;
        scale=k*Math.max(.54,zoom)*1.04;
        if(inTown)y+=k*5;
      }
      const half=scale*16;
      x=clamp(x,half+6,s.viewport.w-half-6);
      y=clamp(y,half+65,s.viewport.h-(tall?112:48));
      if(p.n===s.focus)a.ring(x,y,scale*15,'#ffda53',5,2.5);
      a.actor(p.n,x,y,scale,tints[(p.n-1)%tints.length],'farm:farmer',place==='field'?5:0,
        {place,action:p.action,at:p.at,earned:p.earned,home});
    }
  }
  const hands=villagers(s.now,tall,sites,s.assets);
  for(const hand of hands)barriers.push({x:hand.x,y:hand.y-hand.k*15,b:hand.k*26,d:hand.k*32});
  const message=s.notice;
  if(message)barriers.push({x:s.viewport.w/2,y:tall?78:50,b:tall?700:572,d:tall?32:24});
  a.encounter({id:'farm',tall,sites,name,pins,barriers,animals,cells,message,people,hands,now:s.now});
}

const text=(x,y,value,size,c='#fff8dc')=>`<text x="${x}" y="${y}" font-size="${size}" fill="${c}">${html(value)}</text>`;
function pinArt(pin){
  const {x,y,id,who,b,d,font:f,caption,best}=pin;
  const rich=best?.bonus>=2;
  const trim=who?'#ffe08c':rich?'#ffe979':'#e5e3ab';
  const face=who?'#462917':rich?'#704116':'#173b30';
  const lead=who?-f*.59:-f*1.04;
  const badge=who?`<path d="M0 -8L6 -1 0 7 -6 -1Z" transform="translate(${b/2-f} 0) scale(${f/13})" fill="#ffce54" stroke="#ffe6a7"/>${text(b/2-f,.21*f,'!',f*.82,'#593205')}`:
    `<circle cx="${b/2-f*2.06}" r="${.42*f}" stroke="#ffec8d" stroke-width="1.1" fill="#ec9c26"/><path d="M${b/2-f*2.06} ${-f*.23}l0 ${f*.46}" stroke="#a04a0a" stroke-width="1.5"/>${text(b/2-f*.9,f*.32,best?.reward??'–',f,'#ffe185')}`;
  const hint=who?'!talk '+caption:'!chore '+(best?.id||id);
  return `<g data-farm-place="${id}" transform="translate(${x} ${y})" aria-label="${html(hint)}">
   <title>${html(hint)}</title>
   <path d="M-5 ${d/2-1}L0 ${d/2+5} 5 ${d/2-1}" fill="${trim}"/>
   <rect x="${-b/2}" y="${-d/2}" width="${b}" height="${d}" rx="${f*.52}" fill="${face}" stroke="${trim}" stroke-width="1.3"/>
   ${text(lead,f*.32,caption,f)}${badge}</g>`;
}
// One short coin receipt follows the person who actually earned it.
export function farmReceipt({x,y,k,motion},now){
  if(!motion?.earned||now-motion.at>=1950)return '';
  const scale=Math.min(1.45,Math.max(.86,k));
  return `<g text-anchor="middle" font-weight="800" font-family="Segoe UI,sans-serif" pointer-events="none" transform="translate(${x+16*scale} ${y-9*scale}) scale(${scale})">
    <circle r="10" fill="#ffbd39" stroke="#613212" stroke-width="1.4"/>
    ${text(0,3.3,'+'+motion.earned,motion.earned>9?8.6:10,'#442304')}</g>`;
}
// Village names use unnumbered green labels. Once chat joins, keep the
// space above the pens free for viewer nameplates and task prices.
function handLabel({name,trade,x,y,k,motion},tall){
  const f=tall?16:12,w=Math.ceil(f*(name.length*.57+1.3));
  const role=places[motion.place];
  return `<g data-farm-npc="${trade}" pointer-events="none">
    <title>${html(name+' · '+role)}</title>
    <g transform="translate(${x} ${y-38*k})">
      <rect x="${-w/2}" y="${-f*.74}" width="${w}" height="${f*1.48}" rx="${f*.58}" fill="#133b2fe8" stroke="#c1ecab"/>
      ${text(0,f*.32,name,f,'#fff9de')}
    </g></g>`;
}
export function farmHud(plan){
  const {tall,pins,sites,cells,animals,message,people,hands}=plan.encounter;
  const f=tall?16:11,hit=(id,x,y,w,h,attr='')=>`<rect data-farm-place="${id}" ${attr} x="${x-w/2}" y="${y-h/2}" width="${w}" height="${h}" rx="8" fill="transparent"/>`;
  if(!people){
    const shopSigns=pins.filter(p=>p.who).map(pinArt).join('');
    const labels=hands.filter(p=>p.kit==='farm:farmer').map(p=>handLabel(p,tall)).join('');
    return `<g class="gm-farm" font-family="Segoe UI,sans-serif" text-anchor="middle" font-weight="750">${shopSigns}${labels}</g>`;
  }
  const zones=Object.entries(sites).map(([id,[x,y,,,b,d,u=x,v=y]])=>hit(id,u,v,b,d)).join('');
  const pens=animals.map(({x,y,w,h,job})=>hit(chores[job].place,x,y,w,h,'data-farm-task="'+job+'"')).join('');
  const beds=cells.map(({seed,x,y,n,away,ripe,width:b,height:d,bonus})=>{
    const tag=seed?crops[seed].name:away?'#'+n:'';
    const size=seed?f:people>32?f*.86:f;
    const w=Math.max(22,tag.length*size*.61+10);
    const key=seed?`data-farm-seed="${seed}"`:`data-plot="${n}"`;
    return `<g ${key} data-farm-place="field">
      <rect x="${x-b/2}" y="${y-d/2}" width="${b}" height="${d}" rx="8" fill="transparent"/>
      ${tag?`<rect x="${x-w*.5}" y="${y+d*.33-size*.72}" width="${w}" height="${size*1.4}" rx="4" fill="#3b2514e0"/>${text(x,y+d*.33+size*.34,tag,size)}`:''}
      ${ripe?`<circle cx="${x+b*.38}" cy="${y-d*.35}" r="${f*.7}" fill="#ffdc5c" stroke="#68390b" stroke-width="1.5"/>${text(x+b*.38,y-d*.35+f*.3,bonus?'+'+bonus:'✓',f*.84,'#492b10')}`:''}
     </g>`;
  }).join('');
  const chat=message?`<g transform="translate(${plan.w/2} ${tall?78:50})" pointer-events="none">
     <rect x="${tall?-350:-286}" y="${tall?-16:-12}" width="${tall?700:572}" height="${tall?32:24}" rx="9" fill="#2c2218f0" stroke="#ffdc8b"/>
     ${text(0,tall?5:4,'#'+message.n+'  ·  '+message.text,Math.min(tall?16:13,(tall?1050:890)/(message.text.length+7)),'#ffefbc')}</g>`:'';
  return `<g class="gm-farm" font-family="Segoe UI,sans-serif" text-anchor="middle" font-weight="750">${zones}${beds}${pens}${pins.map(pinArt).join('')}${chat}</g>`;
}

// Retain the same clickable sites and occupied plots if WebGL is unavailable.
export function farmFlat(plan){
  const {cells,name,hands}=plan.encounter;
  const base=`<image href="${file(name)}" width="${plan.w}" height="${plan.h}" preserveAspectRatio="none"/>`;
  const plot=cells.map(({x,y,width:b,height:d,watered,ripe,item,stage})=>{
    const rows=Array.from({length:3},(_,i)=>`<path d="M4 ${d*(i+.5)/3}h${b-8}" stroke="#e59b5c" stroke-opacity=".35" stroke-width="${d/6}" stroke-linecap="round"/>`).join('');
    const cover=!item?'':Array.from({length:12},(_,i)=>{
      const k=Math.min(b/75,d/50)*(.43+.56*stage);
      return `<g transform="translate(${(i%4+.5)*b/4} ${(Math.floor(i/4)+.54)*d/3}) scale(${k})">
        <ellipse rx="7" ry="4" fill="#3b271f88"/><path d="M0 1Q-9 0-7-7Q-1-7 0-3Q2-10 7-9Q8 1 0 1" fill="#7ac044" stroke="#284d28"/>
        <circle cy="-2" r="4" fill="${stage>.6?hues[item]:'#94ce5b'}" stroke="#2d4222" stroke-width=".8"/></g>`;
    }).join('');
    return `<g transform="translate(${x-b/2} ${y-d/2})"><rect width="${b}" height="${d}" rx="6" fill="${watered?'#593626':'#965438'}" stroke="${ripe?'#ffdc5c':'#603717'}" stroke-width="3"/>${rows}${cover}</g>`;
  }).join('');
  function figure(x,y,k,c,kind){
    const worker=kind==='farmer'||npcs[kind];
    const coat={cow:'#fff6e6',horse:'#a4522c',goat:'#ddc293',sheep:'#fff9e0',pig:'#ffa49b',rabbit:'#d9c2b7',duck:'#fff',bee:'#ffd44c',hen:'#f7d29a',rooster:'#b04224',chick:'#ffe452'}[kind];
    if(!worker&&!coat)return '';
    if(['chick','bee','hen','duck','rabbit','rooster'].includes(kind))k*=.64;
    return `<g transform="translate(${x} ${y}) scale(${k})" stroke="#472e23" stroke-width="1.15">
      <ellipse rx="13" ry="4" fill="#36231365" stroke="none"/>
      ${worker?`<path d="M-4-9V0M4-9V0" stroke-width="5"/><rect x="-8" y="-19" width="16" height="14" rx="6" fill="${c}"/>
        <circle cy="-21" r="8" fill="#ffba82"/><circle cx="-3" cy="-21" r="1"/><circle cx="3" cy="-21" r="1"/>
        <path d="M-13-24L-7-27L-6-32H6L7-27L13-24Q0-19-13-24" fill="${worker===true?'#ffd668':c}"/>`:
        `<path d="M-7-7V0M6-7V0" stroke-width="4"/><ellipse cy="-10" rx="13" ry="8" fill="${coat}"/>
        <circle cx="9" cy="-13" r="7" fill="${coat}"/><circle cx="11" cy="-14" r="1.2"/><ellipse cx="14" cy="-10" rx="4" ry="2" fill="#f5af77"/>
        ${kind==='cow'?'<circle cx="-5" cy="-11" r="4" fill="#332839"/>':''}
        ${kind==='rabbit'?'<path d="M6-18L3-30L10-19L15-30L13-17" fill="#efc1ba"/>':''}`}
      </g>`;
  }
  const fauna=plan.marks.filter(m=>m.kind==='prop').map(m=>figure(m.x,m.y,m.k,m.c,m.type.slice(5))).join('');
  return base+plot+fauna+hands.map(m=>figure(m.x,m.y,m.k,m.c,m.kit.slice(5))).join('')+
    plan.units.map(m=>`<g data-worker="${m.n}">${figure(m.x,m.y,m.k,m.c,'farmer')}</g>`).join('');
}
