import {bow,benches,corkLayout} from './cork-layout.js';
import {surface,tool,words,uniform,brewer,disc,light,cream,ink,gold,num} from './cork-art.js';

const rand=(n)=>{const m=Math.sin(194.923*n+32.142)*16631.11;return m-Math.floor(m)};
const clamp=(x,min,max)=>Math.max(min,Math.min(max,x));
export function room(c,images,s){
  const w=c.canvas.width,h=c.canvas.height,tall=h>w;
  c.fillStyle='#bc8959';c.fillRect(0,0,w,h);
  const pic=images[s.campaign]||images.europe,seed=s.variation||0;
  if(pic){
    const zoom=1+(seed%3)*.042;
    const dh=tall?Math.min(1640,1120+(s.slots.length<=4?335:0)):h;
    const dw=dh*pic.width/pic.height*zoom;
    c.drawImage(pic,(w-dw)*.5+(tall?60:10)*Math.sin(seed),tall?100:12,dw,dh*zoom);
  }
  const shade=c.createLinearGradient(0,0,0,h);
  shade.addColorStop(0,'#351c0d5a');shade.addColorStop(.28,'#551a1000');
  shade.addColorStop(.54,'#58241508');shade.addColorStop(1,'#220c09ac');
  c.fillStyle=shade;c.fillRect(0,0,w,h);
}

// Cut the oak sheets along a shallow arc once per layout. A single fascia
// spans all players on a tier and carries the seating order and silver.
function joinery(c,img,b,y,t,offset,depth,band,from=0,to=c.canvas.width){
  const [top,height]=[[154,147],[390,245],[717,199]][band];
  const w=c.canvas.width;
  const period=band===2?415:band===1?805:964;
  for(let x=from;x<to;x+=4){
    const v=Math.round(y+offset+bow(b,x));
    c.fillStyle=['#a56432','#401c14','#9d5f2f'][band];
    c.fillRect(x,v,4,depth);
    if(img)c.drawImage(img,16+((x+t)%period)/period*1495,top,4/period*1495,height,x,v,4,depth);
  }
}
function fit(b){
  const compact=b.pitch<145;
  const plate=compact?50:clamp(Math.floor(b.step*.2),40,84);
  const depth=clamp(Math.round(b.step*.073),10,42);
  const y=b.mid+b.height/2-plate-depth*.54;
  return {plate,depth,y,compact};
}
export function workshop(w,h,s,images){
  const roomSize=Math.max(1,...s.slots.map(m=>m.n));
  const rows=benches(w,h,roomSize);
  const layout=corkLayout(w,h,s.slots.length?s.slots:[{n:1}]);
  const seed=s.variation||0;
  return rows.map(b=>{
    const {plate,depth,y,compact}=fit(b);
    const people=layout.filter(a=>a.row===b.row).map(rect=>{
      const {x,n}=rect;
      const u=uniform(n,seed);
      const scale=Math.min((rect.height-plate-depth*.38)/93,b.pitch*.0109,4.35);
      return {n,x,y:y+bow(b,x),scale,u,face:u.group?-1:1,rect};
    });
    const top=Math.floor(y-b.rise-Math.abs(b.slope)-depth-7);
    const floor=surface(w,Math.min(h-top,Math.ceil(b.step+2*b.rise+130)));
    const c=floor.getContext('2d'),base=y-top;
    const tone=c.createLinearGradient(0,base,0,base+b.step);
    tone.addColorStop(0,'#180e0a');tone.addColorStop(.74,'#814329');tone.addColorStop(1,'#381910');
    c.fillStyle=tone;c.beginPath();c.moveTo(0,floor.height);
    for(let x=0;x<=w;x+=4)c.lineTo(x,base+bow(b,x)+depth*.26);
    c.lineTo(w,floor.height);c.fill();
    for(let i=0;i<28;i++){
      const x=i*w/27;
      c.fillStyle='#38201799';c.fillRect(x,base+plate,4,b.step);
      c.fillStyle='#b878474d';c.fillRect(x+5,base+plate,3,b.step);
    }
    const underside=base+depth*.5+plate;
    const trim=clamp(Math.floor(b.step*.072),8,36);
    if(!compact){
      // Beneath the upper gallery are the apothecary's stock shelves.
      const d=b.step*.30;
      for(let x=31,i=0;x<w;x+=d*(.51+.55*rand(i+seed*7)),i++){
        const r=rand(51+i+b.row*481+seed*34);
        const item=[9,8,10,2,4,3,1,5][Math.floor(r*8)];
        tool(c,images,item,x,underside+d+bow(b,x),d*(.41+.43*rand(i+98)));
      }
      joinery(c,images.oak,b,underside,0,d,d*.24,1);
    }
    joinery(c,images.oak,b,base,seed*34,-depth*.38,depth+4,0);
    joinery(c,images.oak,b,base,0,depth*.5,plate+2,1);
    joinery(c,images.oak,b,underside,0,0,trim,2);
    const halfGap=w/2-b.radius;
    const props=[];
    const scale=people[0]?.scale||1;
    for(const side of [-1,1]){
      const space=halfGap-side*(b.cx-w/2);
      if(space<57)continue;
      const x=side>0?w-space*.46:space*.46;
      const id=side>0?7:b.row===0?6:8;
      props.push({id,x,y:y+bow(b,x)+depth*.29,size:Math.min(b.step*.78,space*.9)});
      if(space>420){
        const x2=x-side*space*.33;
        props.push({id:side<0?8:9,x:x2,y:y+bow(b,x2)+depth*.29,size:scale*33});
      }
    }
    return {b,people,props,floor,top,plate,depth,compact};
  });
}

function ellipsis(c,name,max){
  if(c.measureText(name).width<=max)return name;
  const letters=Array.from(name);
  while(letters.length>2&&c.measureText(letters.join('')+'…').width>max)letters.pop();
  return letters.join('')+'…';
}
function wax(c,x,y,letter,color,k){
  disc(c,x,y+2,k*1.07,k*1.07,'#341307');disc(c,x,y,k,k,color);
  c.strokeStyle='#ffce7b';c.lineWidth=1.7;c.beginPath();c.arc(x,y,k*.81,0,Math.PI*2);c.stroke();
  words(c,letter,x,y+1,k*1.27,cream,1.25*k,'center',true);
}
function inscription(c,row,p,m,name,win,marked){
  const {x,y}=p,span=row.b.pitch-10,close=row.compact;
  const mid=y+row.depth*.5+row.plate*.5;
  const stacked=!close&&span<304&&row.plate>=55;
  const size=close?17:stacked?clamp(Math.round(span/7.4),20,25):clamp(Math.min(span/8.7,row.plate*.38),17,29);
  const color=marked?'#aeffef':win?gold:m.warning?'#ffb6a2':cream;
  const coins=m.status==='closed'?'Out':m.status==='away'?'Away':String(m.silver);
  const code=num(p.n);
  const show=name&&name!=='Player '+m.n?name:'Brewer';
  c.font='bold '+Math.round(size)+'px "Segoe UI",Arial,sans-serif';
  if(stacked){
    const margin=size*1.45;
    words(c,code,x-span*.5+margin*.48,mid-row.plate*.146,size,gold,margin);
    words(c,ellipsis(c,show,(span-margin-5)*1.08),x+margin*.5,mid-row.plate*.146,size,color,span-margin-5);
    const award=m.stamped&&m.status==='ready'?'   ·   seal':m.regular?'   ·   regular':'';
    words(c,coins+(m.status==='ready'?' silver':'')+award,x,mid+row.plate*.17,size*.83,gold,span-4);
  }else if(close){
    words(c,code+' · '+coins,x,mid-9,size,gold,span);
    words(c,ellipsis(c,show,span),x,mid+10,size,color,span);
  }else{
    const slot=size*1.54,label=Math.max(36,span-slot*2.23);
    words(c,code,x-span*.5+slot*.49,mid,size,gold,slot);
    words(c,ellipsis(c,show,label),x-size*.1,mid,size,color,label);
    disc(c,x+span*.5-slot*.87,mid,size*.29,size*.29,'#dcdacc');
    words(c,coins,x+span*.5-slot*.31,mid,size,cream,slot*.64);
  }
}
export function drawTier(c,row,images,states,names,winners,now,t,preview){
  const {people,depth,props,compact}=row;
  for(const p of people){
    const m=states.get(p.n)||{status:'ready',n:p.n};
    const marked=m.markedUntil>now;
    const win=winners.includes(m.n);
    if(win||marked||m.warning){
      light(c,p.x,p.y-p.scale*61,p.scale*86,win?'#ffd14ffe':marked?'#85f7f8fa':'#ff2918ef');
    }
    brewer(c,images,p,m,p.u,t,p.face,p.scale);
  }
  c.drawImage(row.floor,0,row.top);
  for(const {id,x,y,size} of props)tool(c,images,id,x,y,size);
  for(const p of people){
    const {n,x,y,face,scale:k}=p;
    const m=states.get(n)||{n,status:'ready',silver:0};
    const marked=m.markedUntil>now,win=winners.includes(n);
    const foot=y+depth*.47;
    const idle=m.status!=='ready';
    const q=foot-2;
    disc(c,x,q,42*k,k*3.5,'#2a110b73');
    if(idle){
      tool(c,images,m.status==='away'?9:5,x,q,k*42);
    }else{
      const pot=m.interventionQueued||n%3!==1?0:1;
      const cx=x+13*k*face;
      tool(c,images,pot,cx,q,k*(pot?34:29));
      if(!pot){
        const py=q-k*23;
        disc(c,cx,py,11.8*k,2.7*k,m.warning?'#f77344':m.saleQueued?'#78e5b8':'#928741');
        if(m.saleQueued)light(c,cx,py,21*k,'#abffafa6');
      }
      const id=m.warning?4:m.interventionQueued?3:m.saleQueued?2:[10,5,8,9,3,4][(n+p.u.index)%6];
      const height=k*(id===5?16:id>=8?27:29);
      tool(c,images,id,x-face*26*k,q,height);
      if(k>=1.5)tool(c,images,n%4===1?11:4,x+face*39*k,q,k*18);
    }
    if(preview)continue;
    inscription(c,row,p,m,names.get(n),win,marked);
    const medal=win?'★':m.warning?'!':marked?num(n):m.citations?'×':m.interventionQueued?'+':m.stamped?'6':m.regular?'R':'';
    const left=x-face*k*34,top=y-k*72;
    if(medal&&!idle)wax(c,left,top,medal,m.warning||m.citations&&!marked?'#a92c18':marked?'#14615b':win?'#a9741c':'#704121',clamp(9.7*k,12,35));
    const age=now-m.lastAt;
    if(m.lastAt&&age>=0&&age<2100&&m.lastDelta&&t){
      const px=x+face*k*33,py=y-k*50-17*age/2100;
      c.save();c.globalAlpha=Math.min(1,(2100-age)/550);
      wax(c,px,py,(m.lastDelta>0?'+':'')+m.lastDelta,m.lastDelta>0?'#266441':'#a93819',compact?14:19);
      c.restore();
    }
    if(m.feedback&&m.feedbackUntil>now){
      const w=Math.min(row.b.pitch-5,410);
      c.fillStyle='#451912ed';c.fillRect(x-w/2,y-58,w,34);
      words(c,m.feedback,x,y-40,19,cream,w-9);
    }
  }
}
