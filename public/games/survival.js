import {html} from '../ui.js';
// Both pixel arenas share a fixed 1200 × 440 design grid. The clock is
// cosmetic only. Simulation steps and damage always come from the room.
const ink='#101329',slate='#2b3455',cream='#fff0bf',mint='#72f3c7',blue='#8fb8ff',coral='#ff827a';
const colours=[mint,blue,coral],enemies=['SWARM','SPLITTERS','BRUTES'],weapons=['BLADES','CHAIN','BEAM'];
const sprites=[
 [14,21,31,14,21],[4,14,21,14,4],[17,27,21,31,10],[14,31,21,31,10],[4,14,31,4,4]
];
const tau=Math.PI*2;
// Original tiny crews, monsters and machinery. Atlas cells are cached at
// native pixel size and enlarged without filtering on each camera.
const art={
  gunner:['...++....','..+##+...','.##++###.','.#....##.','.#o..o##.','..###++..','#++####+#','..#xx#...','.xx..xx..'],
  sentinel:['.#.....#.','.+#++##+.','..+###+..','.#######.','.#.+++.#.','.#.....#.','..##x##..','.#xx.xx#.','.++...++.'],
  brute:['.x.....x.','.#x+++x#.','+###+###+','##.....##','##.o.o.##','.#x###x#.','+##.x.##+','.xx...xx.','.#.....#.'],
  wing:['+...#...+','+#..+..#+','##.###.##','.#######.','.##o.o##.','.#x###x#.','...x#x...','..#...#..'],
  spark:['....+....','...+#+...','..+###+..','.###.###.','+#x.o.x#+','.###.###.','..+###+..','...+#+...','....+....'],
  drone:['....+....','....#....','..+###+..','.######+.','.#.....#.', '#.oo.oo.#','##.....##','..x###x..','...+++...'],
  reactor:['...ooo...','.++#x#++.','.##xxx##.','+#...o.#+','##.o+o.##','+#.o...#+','.##xxx##.','.++#x#++.','...ooo...']
};
const cache=new Map();
function character(ctx,kind,x,y,d,tint){
  const key=kind+tint;
  let tile=cache.get(key);
  if(!tile){
    tile=document.createElement('canvas');tile.width=tile.height=11;
    const artboard=tile.getContext('2d'),table={'#':tint,'+':'#fff3d6',x:'#515374',o:'#f3cf4f'};
    for(const pass of [0,1])art[kind].forEach((row,j)=>{
      for(let i=0;i<row.length;i++){
        const paint=table[row[i]];if(!paint)continue;
        artboard.fillStyle=pass?paint:'#080c1b';
        artboard.fillRect(i+pass,j+pass,pass?1:3,pass?1:3);
      }
    });
    cache.set(key,tile);
  }
  const side=Math.round(11*d);
  ctx.drawImage(tile,Math.round(x-side/2),Math.round(y-side/2),side,side);
}
// Map equal distances along the elliptical track. Equal angles would crowd
// all the players together on the narrow ends of a phone screen.
const plans=new WeakMap();
function formation(s){
  if(plans.has(s))return plans.get(s);
  const {w,h,portrait}=s.viewport||{w:1200,h:440,portrait:false};
  const cx=w*.5,cy=h*.5,horde=s.mode==='horde';
  const shrink=horde?1:Math.max(.78,1-s.storm*.037);
  const rx=w*(horde?.34:.415)*shrink,ry=h*(portrait?.34:horde?.30:.32)*shrink;
  const route=[],start=-Math.PI/2;
  let length=0;
  for(let i=0;i<=360;i++){
    const a=start+i*tau/360,x=cx+rx*Math.cos(a),y=cy+ry*Math.sin(a);
    if(i)length+=Math.hypot(x-route[i-1].x,y-route[i-1].y);
    route.push({x,y,length,a});
  }
  const list=horde?s.pilots:s.fighters;
  const crew=s.crew??[],byID=new Map(crew.map(p=>[p.number,p]));
  const order=Array.from(list??[]);
  for(const player of crew) if(!order.some(p=>p.number===player.number))order.push({number:player.number,hp:14});
  if(!order.length&&!horde)order.push(...['YOU','BOLT CPU','PIP CPU','YEW CPU'].map((label,i)=>({label,hp:i>1?17:14,job:i>1?'Iron':'Storm',kills:0})));
  let index=1;
  const cast=order.map((p,i)=>{
    const distance=i*length/order.length;
    while(route[index].length<distance)index++;
    const b=route[index],a=route[index-1],k=(distance-a.length)/(b.length-a.length);
    const m=byID.get(p.number);
    return {...p,m,x:a.x+k*(b.x-a.x),y:a.y+k*(b.y-a.y),a:b.a,
      alive:horde||p.hp>0,lit:!!m&&s.focus===m.number,colour:horde?colours[p.loadout]||mint:p.job==='Iron'?coral:blue};
  });
  const layout={w,h,cx,cy,rx,ry,cast,portrait,horde};
  plans.set(s,layout);
  return layout;
}
export function battleLabels(s){
  const {cast,w,h,portrait}=formation(s);
  let focus='';
  const markers=cast.map(({m,x,y,a,lit,alive,number})=>{
    if(!m)return '';
    const color=alive?lit?cream:m.ready?mint:'#d6e0ff':'#9fabc8';
    const tx=x+Math.cos(a)*30,ty=y+Math.sin(a)*(Math.sin(a)<0?34:27);
    if(lit){
      const n=String(m.name??m.label??number),width=n.length*8.6+20;
      const fx=w*.5,fy=portrait?h-117:h-59;
      focus=`<g transform="translate(${fx} ${fy})"><rect x="${-width/2}" y="-12" width="${width}" height="22" fill="${ink}" stroke="${cream}"/><text fill="${cream}" font-size="14" y="4">${html(n)}</text></g>`;
    }
    return `<g data-player="${number}" transform="translate(${tx} ${ty})"><rect x="-12" y="-10" width="24" height="16" fill="${ink}"/><text y="3" fill="${color}" font-size="13">${number}</text></g>`;
  }).join('');
  return `<g text-anchor="middle" font-family="Consolas,monospace" font-weight="bold">${markers}${focus}</g>`;
}
export function drawSurvival(canvas,s,t){
  const {w,h,cx,cy,rx,ry,cast,portrait,horde}=formation(s);
  const c=canvas.getContext('2d');
  c.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);
  c.imageSmoothingEnabled=false;
  const rect=(x,y,w,h,f)=>{c.fillStyle=f;c.fillRect(Math.round(x),Math.round(y),w,h);};
  const type=(x,y,m,n,f=cream,a='center',max=400)=>{
    c.textAlign=a;c.textBaseline='middle';c.font='bold '+n+'px Consolas,monospace';c.fillStyle=f;c.fillText(m,x,y,max);
  };
  const sprite=(kind,x,y,d,f)=>{
    sprites[kind].forEach((row,i)=>{
      for(let bit=0;bit<5;bit++)if(row&(1<<bit))rect(x+(bit-2.5)*d,y+(i-2.5)*d,d,d,f);
    });
  };
  const orbit=(x,y,dx,dy,f,dash=0,line=2)=>{
    c.strokeStyle=f;c.lineWidth=line;c.beginPath();c.ellipse(x,y,dx,dy,0,0,tau);
    if(dash)c.setLineDash([dash,dash]);
    c.stroke();
    if(dash)c.setLineDash([]);
  };
  const trail=(x,y,a,b,f,offset=0)=>{
    const n=(t*1.12+offset)%1;
    for(let i=0;i<5;i++){
      const u=Math.max(0,n-.034*i);
      c.globalAlpha=1-.18*i;
      rect(x+(a-x)*u,y+(b-y)*u,6-i,6-i,f);
    }
    c.globalAlpha=1;
  };
  const chip=(x,y,label,f,n=18)=>{
    const width=label.length*n*.61+26;
    rect(x-width/2-1,y-n*.8-1,width+2,n*1.6+2,slate);
    rect(x-width/2,y-n*.8,width,n*1.6,ink);
    type(x,y,label,n,f);
  };
  const light=(x,y,r,tint)=>{
    const glow=c.createRadialGradient(x,y,0,x,y,r);
    glow.addColorStop(0,tint+'92');glow.addColorStop(.37,tint+'29');glow.addColorStop(1,tint+'00');
    rect(x-r,y-r,2*r,2*r,glow);
  };
  rect(0,0,w,h,ink);
  // Circuit tracks and alternating industrial floor panels.
  for(let j=0;j<h/48;j++)for(let i=0;i<w/48;i++){
    const x=i*48,y=j*48,seed=i*17+j*43;
    c.globalAlpha=seed%4===0?.64:.38;
    rect(x+1,y+1,46,46,slate);
    rect(x+3,y+3,42,40,ink);
    if(seed%7===2)for(let a=0;a<4;a++)rect(x+11,y+11+a*7,27,3,slate);
    if(seed%5===2)rect(x+2,y+3,3,3,blue);
  }
  c.globalAlpha=1;
  for(const i of [-1,1]){
    for(const j of [-1,1]){
      const x=cx+i*w*.45,y=cy+j*h*.37;
      rect(x-30,y-22,60,44,slate);
      rect(x-26,y-18,52,36,ink);
      for(let k=0;k<6;k++)rect(x-21+k*8,y-13,4,26,k===(Math.floor(t*5)%6)?cream:slate);
    }
  }
  const base=horde?mint:coral;
  // Reactor coolant pipes, inverter coils and metal grilles surround the track.
  for(const side of [-1,1])for(const up of [-1,1]){
    const x=cx+side*w*.36,y=cy+up*h*.365;
    for(let n=0;n<3;n++){
      rect(x-6+11*n,y,8,up*h*.15,slate);
      rect(x-5+11*n,y,3,up*h*.15,n%2?blue:base);
      rect(x,y-6+11*n,side*w*.14,8,slate);
      rect(x,y-5+11*n,side*w*.14,3,n%2?base:blue);
    }
    rect(x-22,y-23,58,58,'#080b1a');
    rect(x-20,y-21,54,54,slate);
    rect(x-18,y-19,50,50,ink);
    light(x+7,y+5,98,base);
    character(c,'reactor',x+7,y+5,4,base);
  }
  if(!horde){
    // Rings of basalt and molten stone outside the playable track.
    c.save();
    c.beginPath();c.rect(0,0,w,h);
    c.ellipse(cx,cy,rx*1.14,ry*1.14,0,0,tau);
    c.clip('evenodd');
    c.globalAlpha=.45;
    rect(0,0,w,h,coral);
    for(let j=0;j<h/32;j++)for(let i=0;i<w/46+1;i++){
      const x=i*46-22*(j%2),y=j*32,v=(j*41+i*19)%7;
      c.globalAlpha=.95;
      rect(x,y,44,31,ink);
      rect(x+3,y+4,37,23,v===4?ink:slate);
      if(v===2){rect(x+4,y+6,35,2,coral);rect(x+11,y+26,16,6,coral);}
      if(v===4){rect(x+5,y+6,16,6,'#b54746');rect(x+12,y+12,20,5,'#d66245');rect(x+24,y+17,12,5,'#e29848');}
    }
    for(let j=0;j<104;j++){
      const x=j*181%w,y=h-((j*29+t*(18+j%20))%h);
      rect(x,y,3,8,j%4?coral:cream);
    }
    for(let i=0;i<36;i++){
      const x=i*157%w,y=i*389%h;
      light(x,y,68+i%3*22,'#ff4814');
      rect(x-21,y-9,42,15,'#241328');
      rect(x-18,y-7,36,5,'#e5714d');
      for(let j=0;j<5;j++)rect(x-15+j*7,y-11,3,18,slate);
    }
    c.restore();
    c.globalAlpha=.32;
    for(let i=0;i<16;i++){
      const a=i*tau/16;
      const x=cx+rx*.81*Math.cos(a),y=cy+ry*.81*Math.sin(a);
      c.strokeStyle=coral;c.lineWidth=3;c.beginPath();c.moveTo(cx,cy);c.lineTo(x,y);c.stroke();
    }
    c.globalAlpha=1;
  }
  for(const l of [1.14,1.1,.89,.85,.68,.59,.4,.25]){
    orbit(cx,cy,rx*l,ry*l,l===1.14?base:slate,l===1.14?6:l===.85?14:0,l===1.1?6:2);
  }
  const scale=Math.min(rx,ry);
  const tone=horde?'#25b5e8':'#fa7744';
  light(cx,cy,scale*.95,tone);
  for(let i=0;i<32;i++){
    const a=i*tau/32;
    const x=cx+Math.cos(a)*rx*.914,y=cy+Math.sin(a)*ry*.914;
    c.save();c.translate(x,y);c.rotate(Math.atan2(Math.sin(a)*rx,Math.cos(a)*ry));
    rect(-8,-6,12,12,ink);rect(-4,-4,7,8,slate);rect(-12,-4,3,8,i%2?base:blue);
    c.restore();
  }
  for(let i=0;i<64;i++){
    const a=i*tau/64+t*.18;
    const x=cx+rx*.72*Math.cos(a),y=cy+ry*.72*Math.sin(a);
    rect(x,y,4,4,i%4===0?base:slate);
    if(i%8===0)rect(cx+rx*.68*Math.cos(a),cy+ry*.68*Math.sin(a),4,4,cream);
  }
  // Tiny debris travels past the safety boundary.
  for(let i=0;i<135;i++){
    const x=i*131%w,y=(i*61+t*(12+i%22))%h;
    rect(x,y,3,3,i%4===0?base:slate);
  }
  if(horde){
    const factor=s.round===7?1.45:1;
    const coreX=cx+Math.cos(t)*18,coreY=cy+Math.sin(t*1.5)*15;
    for(let j=0;j<68;j++){
      const a=j*2.18+t*.08,distance=1.19+((j*43%68)/68+t*.16)%1*.47;
      const x=cx+rx*distance*Math.cos(a),y=cy+ry*distance*Math.sin(a);
      if(x<0||x>w||y<0||y>h)continue;
      character(c,['wing','spark','brute'][s.enemy],x,y,(1.4+j%3*.6)*factor,colours[s.enemy]);
      if(j%5===1)trail(coreX,coreY,x,y,cream,j*.32);
    }
    if(s.round>=7)character(c,'brute',cx+rx*.50,cy+44*Math.sin(t*3),7,coral);
    const k=s.last<0?s.enemy:s.last;
    if(k===0||s.build[0])for(let i=0;i<5;i++){
      const a=i*tau/5+t*3;
      sprite(4,coreX+scale*.36*Math.cos(a),coreY+scale*.33*Math.sin(a),s.build[0]>=3?6:4,mint);
    }
    if(k===1||s.build[1])for(let i=0;i<16;i++)rect(coreX-i*13,coreY-9*(i%3)+Math.sin(t*14)*5,15,5,blue);
    if(k===2||s.build[2])rect(coreX,coreY,165,s.build[2]>=3?10:4,coral);
    light(coreX,coreY,124,blue);character(c,'drone',coreX,coreY,7,cream);
    const titleY=cy-ry*.51;
    chip(cx,titleY,enemies[s.enemy]+'  /  '+weapons[s.enemy],colours[s.enemy],portrait?23:18);
    for(let i=0;i<12;i++)rect(cx-102+i*17,titleY+21,14,8,i<s.hp?mint:slate);
    const stride=portrait?143:158;
    for(let i=0;i<3;i++)chip(cx+(i-1)*stride,cy+ry*.5,weapons[i]+' '+(s.build[i]>=3?'↑':'')+s.build[i],colours[i],portrait?19:16);
    cast.forEach((p,i)=>{
      const a=p.a+t*.014;
      trail(p.x,p.y,cx+rx*1.42*Math.cos(a),cy+ry*1.43*Math.sin(a),p.colour,i*.24);
    });
  }else{
    for(let i=0;i<175;i++){
      const a=i*tau/175;
      const d=1.195+.022*Math.sin(i*5+t*3);
      rect(cx+rx*d*Math.cos(a),cy+ry*d*Math.sin(a),5,5,i%8?coral:cream);
    }
    const alive=cast.filter(p=>p.alive);
    for(const [i,p] of alive.entries()){
      const target=alive[(i+(p.action==='e'&&alive.length>2?2:1))%alive.length];
      if(p===target)continue;
      const x=(p.x+target.x)*.5,y=(p.y+target.y)*.5;
      const midX=x+(cx-x)*.21,midY=y+(cy-y)*.21;
      trail(p.x,p.y,midX,midY,p.colour,i*.19);
      trail(midX,midY,target.x,target.y,p.action==='r'?coral:cream,i*.19+.5);
    }
    const n=portrait?20:17;
    chip(cx,cy-ry*.39,(alive.length>=8?'WARD +2   /   ':'')+(s.storm?'STORM −'+s.storm:'STORM CALM'),blue,n);
    chip(cx,cy+ry*.39,s.feed||'ATTACK CLOCKWISE',mint,n);
    const title=s.winner||(s.leader&&s.leader!=='No KOs'?'KO · '+s.leader:'EMBER ARENA');
    rect(cx-167,cy-20,334,48,ink);
    type(cx,cy+1,title,portrait?29:25,cream,'center',310);
    for(const d of [-1,1])sprite(4,cx+d*173,cy,5,coral);
  }
  // Two pick-ups sit inside the track. A streak links each new activation
  // to its pilot and a coloured diamond stays on their sprite until combat.
  const marks=new Map();
  (s.objects||[]).forEach(({cmd,users},i)=>{
    const sign=i?1:-1,tint=i?mint:cream;
    const x=cx+sign*(portrait?148:rx*.603),y=portrait?cy+ry*.19:cy-20;
    light(x,y,78,tint);
    const targets=users.map(n=>cast.find(p=>p.number===n)).filter(Boolean);
    for(const p of targets)marks.set(p.number,tint);
    if(users.length){
      orbit(x,y,31+2*Math.sin(t*3),30+2*Math.sin(t*3),tint,4);
      for(const p of targets.slice(-3))trail(x,y,p.x,p.y,tint,.1*p.number);
    }
    rect(x-23,y-21,46,42,slate);
    rect(x-20,y-18,40,36,ink);
    if(cmd==='!mine'){
      for(let j=0;j<8;j++)rect(x-4+14*Math.cos(j*tau/8+t),y-4+14*Math.sin(j*tau/8+t),8,8,coral);
      sprite(4,x,y,4,tint);
    }else if(cmd==='!weld'){
      rect(x-5,y-14,10,28,tint);rect(x-14,y-5,28,10,tint);
    }else if(cmd==='!orb'){
      sprite(1,x,y,6,blue);sprite(4,x,y,3,tint);
    }else {
      rect(x-13,y-13,26,20,tint);rect(x-9,y+7,18,4,tint);rect(x-5,y+11,10,4,tint);
      rect(x-9,y-9,18,13,blue);rect(x-4,y-6,8,12,cream);
    }
    chip(x,y+41,cmd+' '+users.length,tint,portrait?18:15);
  });
  const d=cast.length>28?4:6;
  for(const p of cast){
    const {x,y,alive,colour}=p;
    const size=d+Math.min(p.kills||0,horde?0:3)*.55;
    orbit(x,y,18,18,p.lit?cream:p.ward?blue:slate,p.ward?3:0,p.lit||p.ward?3:2);
    rect(x-14,y-13,28,27,ink);
    if(alive){
      const kind=horde?['sentinel','gunner','drone'][p.loadout]||'gunner':p.job==='Iron'?'sentinel':'gunner';
      character(c,kind,x,y,size*.66,colour);
    }else sprite(1,x,y,size,slate);
    if(!alive){rect(x-11,y-2,22,4,coral);continue;}
    if(!horde){
      rect(x-14,y-22,28,4,slate);rect(x-14,y-22,p.hp*28/(p.job==='Iron'?17:14),4,mint);
      if(p.action==='w')rect(x-10,y+8,20,3,blue);
      for(let i=0;i<(p.charge||0);i++)rect(x-7+i*9,y-16,5,4,cream);
    }
    if(marks.has(p.number))sprite(1,x+13,y-11,2,marks.get(p.number));
    if(!p.m&&p.label)type(x,y+26,p.label,13,cream,'center',86);
  }
}
export function createRetro(canvas){
  let scene,frame=0,stopped=true,time=0,last=0;
  const draw=()=>{if(scene)drawSurvival(canvas,scene,time);};
  function loop(now){
    time+=Math.min(50,now-last)*.001;
    last=now;draw();
    if(!stopped)frame=requestAnimationFrame(loop);
  }
  return {
    update(value){scene=value;draw();},
    resize(w,h){canvas.width=w;canvas.height=h;draw();},
    motion(frozen,reduced){
      const next=frozen||reduced;
      if(next===stopped)return;
      stopped=next;
      if(stopped)cancelAnimationFrame(frame);
      else{last=performance.now();frame=requestAnimationFrame(loop);}
    },
    destroy(){stopped=true;cancelAnimationFrame(frame);scene=null;}
  };
}
