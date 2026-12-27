// Pennybridge Co-op, Saturday afternoon. The floor is drawn once per aspect.
export const ink='#102f31',pine='#006248',cream='#fff9dc',gold='#ffd458',red='#aa311f';
const tau=Math.PI*2;
export function tile(c,x,y,w,h,r,fill,edge='',line=1){
  c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=fill;c.fill();
  if(edge){c.strokeStyle=edge;c.lineWidth=line;c.stroke()}
}
export function ellipse(c,x,y,w,h,color){
  c.fillStyle=color;c.beginPath();c.ellipse(x,y,w,h,0,0,tau);c.fill();
}
export function polygon(c,points,fill,stroke='',width=1){
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
export function line(c,points,stroke,width,dash=[]){
  c.save();c.strokeStyle=stroke;c.lineWidth=width;c.setLineDash(dash);
  c.beginPath();for(const [x,y] of points)c.lineTo(x,y);
  c.stroke();c.restore();
}
export function words(c,s,x,y,size,color,maxWidth=600,align='center',family='"Segoe UI",Arial,sans-serif',weight=900){
  c.fillStyle=color;c.font=weight+' '+size+'px '+family;c.textBaseline='middle';c.textAlign=align;
  c.fillText(s,x,y,maxWidth);
}
export function gradient(c,y,h,...colors){
  const fill=c.createLinearGradient(0,y,0,y+h);
  colors.forEach((color,i)=>fill.addColorStop(i/(colors.length-1),color));
  return fill;
}
function shade(c,x,y,w,h,opacity=.48){
  c.save();c.translate(x,y);c.scale(w,h);
  const fill=c.createRadialGradient(0,0,.01,0,0,1);
  fill.addColorStop(0,'rgba(36,26,32,'+opacity+')');
  fill.addColorStop(.6,'rgba(40,32,33,'+(opacity*.6)+')');fill.addColorStop(1,'#38272900');
  c.fillStyle=fill;c.fillRect(-1,-1,2,2);c.restore();
}
function random(seed){
  return ()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296};
}
function hedge(c,x,y,r,rng){
  shade(c,x+12,y+20,r*1.6,r*.95,.6);
  ellipse(c,x,y+4,r*.95,r*.74,'#153a35');
  for(let i=0;i<35;i++){
    const a=i*2.396,d=Math.sqrt(rng())*r*.84;
    const u=d*Math.cos(a),v=d*Math.sin(a);
    const bright=1-(v+u*.64+r)*.52/r;
    const color=['#1f5644','#2a7650','#439440','#79a949','#b4c95d'][Math.min(4,Math.max(0,Math.floor(bright*5)))];
    const radius=r*(.16+.18*rng());
    ellipse(c,x+u,y+v*.74,radius,radius*.86,color);
    ellipse(c,x+u-radius*.36,y+v*.74-radius*.46,radius*.48,radius*.19,'#fff2a342');
  }
}
function surroundings(c,l,rng){
  const {width:w,height:h,portrait}=l;
  c.fillStyle=gradient(c,0,h,'#173d3e','#537c5c','#144138');c.fillRect(0,0,w,h);
  c.lineCap='round';c.lineJoin='round';
  for(const left of [false,true]){
    c.save();
    if(!left){c.translate(w,0);c.scale(-1,1)}
    line(c,[[-160,102],[426,415]],'#bd9a69',218);
    line(c,[[-160,102],[426,415]],'#486064',196);
    line(c,[[-160,102],[426,415]],'#f4de97',6,[32,20]);
    for(let i=0;i<24;i++){
      const y=rng()*h;
      hedge(c,(rng()-.53)*(portrait?176:245),y,38+rng()*56,rng);
    }
    for(let i=0;i<21;i++){
      hedge(c,rng()*w*.53,h-rng()*89,46+rng()*57,rng);
      hedge(c,rng()*w*.53,14+rng()*110,57+rng()*55,rng);
    }
    c.restore();
  }
}
function stockFloor(c,l,rng){
  const {width:w,height:h,rx,ry,zones,portrait}=l;
  const edge=portrait?30:58,top=portrait?135:117,bottom=portrait?1818:989;
  const bevel=portrait?238:258,rise=bevel*ry/rx;
  const outline=[[edge,top+rise],[edge+bevel,top],[w-edge-bevel,top],[w-edge,top+rise],
    [w-edge,bottom-rise],[w-edge-bevel,bottom],[edge+bevel,bottom],[edge,bottom-rise]];
  const shift=(d)=>outline.map(([x,y])=>[x,y+d]);
  c.lineJoin='round';
  polygon(c,shift(36),'#132e34','#142f30',19);
  polygon(c,shift(22),'#28826a','#28826a',19);
  polygon(c,shift(12),'#ce9561','#ce9561',17);
  polygon(c,shift(5),'#ffdfa0','#ffe5af',14);
  polygon(c,outline,'#e8d6ae','#693d26',4);
  c.save();c.clip();
  c.fillStyle=gradient(c,top,bottom-top,'#adb9b1','#e5d9b5','#e6d4a4');c.fillRect(0,0,w,h);
  const end=zones.B.y-52;
  c.fillStyle='#a2b3b5';c.fillRect(0,0,w,end);
  polygon(c,zones.B.hull,'#adbfb8');
  polygon(c,zones['4'].hull,'#c6ddd6');
  for(const id of ['t1','t2','security','E'])polygon(c,zones[id].hull,'#e1ca9f');
  const u=rx/9,v=ry/9;
  for(let i=-32;i<=32;i++)for(let j=-52;j<=52;j++){
    if((i+j)%2)continue;
    const x=w/2+i*u,y=zones.gate.y+j*v;
    if(x<-u||x>w+u||y<top-v||y>bottom+v)continue;
    const bright=((i+j)/2)%2===0;
    const alpha=.05+rng()*.09;
    polygon(c,[[x-u,y],[x,y-v],[x+u,y],[x,y+v]],bright?'rgba(255,255,250,'+(alpha+.08)+')':'rgba(126,97,72,'+alpha*.42+')','#60532e24',1);
    line(c,[[x-u+3,y+1],[x,y-v+2],[x+u-3,y+1]],'#fffffa48',1.4);
  }
  for(let i=0;i<6;i++){
    const x=w*.17*i;
    polygon(c,[[x-22,top],[x+52,top],[x+544,bottom],[x+303,bottom]],'#fff6ce25');
  }
  c.fillStyle=gradient(c,top,83,'#1b333c72','#1b333c00');c.fillRect(0,top,w,83);
  line(c,[[edge,end],[zones.B.x-rx*.5,end]],'#f7c037',12);
  line(c,[[zones.B.x+rx*.5,end],[w-edge,end]],'#f7c037',12);
  for(const d of [-1,1]){
    const x=zones.B.x+d*rx*.5;
    line(c,[[x,end],[x+d*rx*.5,end]],'#413e35',10,[8,12]);
  }
  c.restore();
  // Cutaway walls, glazed strip lights and shutter rails.
  for(let i=0;i<3;i++){
    const [x,y]=outline[i],[xx,yy]=outline[i+1];
    const length=xx-x,height=portrait?60:53;
    c.save();c.transform(1,(yy-y)/length,0,1,x,y);
    c.fillStyle=gradient(c,-height,height,'#347f70','#165849','#103f35');c.fillRect(0,-height,length,height);
    c.fillStyle='#fef4d9';c.fillRect(0,-height+9,length,5);
    c.fillStyle='#b8d7ba';c.fillRect(0,-height,length,3);
    const n=Math.max(1,Math.round(length/91));
    for(let j=0;j<n;j++){
      const left=j*length/n;
      tile(c,left+3,-height+16,length/n-6,height-20,2,'#64938b','#16463d',2);
      tile(c,left+5,-height+17,length/n-11,4,1,'#c2f9ed');
      tile(c,left+6,-height+23,3,height-30,1,'#bcd9bd');
      line(c,[[left+14,-6],[left+29,-height+19]],'#e4f4ea66',8);
    }
    c.restore();
  }
  // Bunting threaded through the clerestory for the Saturday fête.
  for(const side of [1,-1]){
    const x=side===1?edge:w-edge;
    const pennants=[];
    for(let i=0;i<=14;i++){
      const u=i/14,dx=bevel*u;
      const y=top+rise*(1-u)-42+Math.sin(u*Math.PI)*25;
      pennants.push([x+side*dx,y]);
    }
    line(c,pennants,'#4a5434',3);
    for(let i=0;i<14;i++){
      const [a,b]=pennants[i],[d,e]=pennants[i+1];
      polygon(c,[[a,b],[d,e],[(a+d)/2,e+26]],[gold,'#42cd9c',cream,'#ff6541'][i%4]);
    }
  }
  for(const i of [edge,w-edge]){
    tile(c,i-8,top+rise-58,16,bottom-rise-top-rise+55,4,'#567e60','#2f483a',3);
    tile(c,i-6,top+rise-58,9,bottom-rise-top-rise+55,4,'#bcc586');
  }
  for(const j of [4,5,6]){
    const [x,y]=outline[j],[X,Y]=outline[j+1];
    line(c,[[x,y],[X,Y]],'#7a5b36',7);
    line(c,[[x,y-5],[X,Y-5]],'#fff7cf',4);
    for(let i=0;i<10;i++){
      const t=(i+.5)/10;
      tile(c,x+(X-x)*t-4,y+(Y-y)*t+5,9,16,1,'#267160');
    }
  }
}

function fixture(c,paint,id,x,y,k=1,flip=false){
  const span=id==='van'?154:id==='plant'?47:id.startsWith('pallet')?81:92;
  shade(c,x+9,y+5,span*k,span*.46*k,.42);
  shade(c,x+3,y+1,span*.71*k,span*.30*k,.38);
  paint(c,id,x,y,k,flip);
}

export function branch(l,paint){
  const floor=document.createElement('canvas');
  floor.width=l.width;floor.height=l.height;
  const c=floor.getContext('2d',{alpha:false}),rng=random(99);
  surroundings(c,l,rng);stockFloor(c,l,rng);
  const {zones,portrait}=l;
  const k=portrait?.86:1;
  const cartY=portrait?zones.t1.y:zones.t1.y+41;
  for(const d of [-1,1]){
    const origin=zones.t1.x+d*(portrait?320:334);
    const axis=d===-1?1:-1;
    for(let i=0;i<4;i++){
      const x=origin+axis*i*20,y=cartY+i*10;
      shade(c,x,y+4,34,16,.46);
      paint(c,'cart',x,y,.88,d===-1);
    }
  }
  // Warehouse perimeter rails and recessed bays.
  for(const side of [1,-1]){
    const x0=side===1?zones.A.x:zones.C.x;
    const y=zones.A.y;
    const x1=x0+side*128,x2=x1+side*146;
    line(c,[[x1,y-53],[x2,y-53]],'#3546397a',10);
    for(const x of [x1,(x1+x2)*.5,x2]){
      line(c,[[x,y-53],[x,y-79]],'#8c641c',9);
      line(c,[[x-2,y-57],[x-2,y-79]],'#ffca34',6);
    }
    line(c,[[x1,y-82],[x2,y-82]],'#895720',10);
    line(c,[[x1,y-84],[x2,y-84]],'#ffc533',8);
    line(c,[[x1,y-86],[x2,y-86]],'#ffe98c',3);
  }
  for(const id of ['A','C','B','cold','1','3','4','5','t1','t2','security','E']){
    const {x,y}=zones[id],mirror=id==='C'||id==='E';
    const set=(what,dx,dy,scale=1,flip=false)=>fixture(c,paint,what,x+(mirror?-dx:dx)*k,y+dy*k,scale*k,mirror?!flip:flip);
    if(id==='A'||id==='C'){
      set('van',-48,14,.96);
      set('pallet2',108,-13,.77,true);
      set('pallet1',78,42,.82);
    }else if(id==='B'){
      set('pallet3',-100,6,.84);
      set('pallet2',-37,38,.68);
      set('pallet1',63,-38,.58,true);
    }else if(id==='cold'){
      set('cold',-99,18,.94,true);set('cold',0,-29,.94);
      set('cold',99,18,.94);set('plant',-146,41,.55);
    }else if(id==='t1'||id==='t2'){
      set('till0',-77,-5,1.07);set('till0',30,43,.9);
    }else if(id==='security'){
      set('plant',-137,-1,.91);set('till1',-21,12,1.1);
      set('plant',119,8,.74);
      for(let j=0;j<3;j++){
        const xx=x+k*(j*39-75),yy=y-37+17*j;
        tile(c,xx+12*k,yy+19*k,8*k,8*k,1,ink);
        tile(c,xx,yy-2,32*k,23*k,3,'#233c41','#426572',2);
        tile(c,xx+3,yy+3,26*k,15*k,2,'#70c1b8');
        line(c,[[xx+4,yy+7],[xx+18,yy+7]],cream,2);
      }
    }else if(id==='E'){
      set('plant',119,-3,.84);set('door',0,12,1.15);
      set('plant',-130,12,1.05);
    }else{
      const style={1:'fruit0',3:'bread',4:'milk',5:'food'}[id];
      const flip=id==='3'||id==='5';
      set(style,-89,9,.95,flip);
      set(style,8,-29,.94,!flip);
      set(id==='1'?'fruit1':style,97,19,.93,!flip);
      if(id==='1')set('plant',-150,34,.7);
    }
  }
  // Lush, round silhouettes along the exposed ends of the sales floor.
  for(const side of [1,-1]){
    const x=side===1?0:l.width;
    for(let j=0;j<3;j++){
      const y=zones.gate.y+(j-1)*l.ry*1.18;
      fixture(c,paint,j===1?'plant':'pallet2',x+side*(portrait?85:139),y,.74,side<0);
    }
  }
  for(const side of [1,-1]){
    const x=side===1?0:l.width;
    const pos=x+side*(portrait?108:126);
    const y=portrait?zones['3'].y:zones['3'].y-124;
    fixture(c,paint,'flowers',pos,y,.89,side<0);
    if(!portrait)fixture(c,paint,'flowers',pos+side*47,y+28,.84,side<0);
    if(!portrait)fixture(c,paint,'flowers',x+side*174,zones.E.y+14,.88);
    if(portrait)fixture(c,paint,'flowers',pos,zones['5'].y,.8,side<0);
  }
  // Late afternoon light through the bay doors. Keep the refrigerated wall cool.
  const glow=c.createRadialGradient(zones.E.x,zones.E.y,25,zones.E.x,zones.E.y,410);
  glow.addColorStop(0,'#ffb73f38');glow.addColorStop(1,'#ffb73f00');
  c.fillStyle=glow;c.fillRect(0,0,l.width,l.height);
  return floor;
}

function delivery(c,paint,l,b,t,motion,time){
  const {gate:g,t2}=l.zones,{blocked,waiting,route}=b.gate;
  const {rx,ry}=l;
  const color=blocked?red:'#056960';
  const {x:cx,y:cy,path}=l.cargo;
  const queue=[[t2.x+rx*.19,t2.y-ry*.19],[g.x+rx*.49,g.y-ry*.49]];
  c.save();c.lineCap='round';c.lineJoin='round';
  line(c,queue,'#93552366',47);
  line(c,queue,'#f4ce79',39);
  line(c,queue,'#875d31',3,[9,15]);

  line(c,path,'#44372f44',32);
  line(c,path,'#fff9df',27);
  c.lineDashOffset=-t*23;
  line(c,path,'#098192',13,[20,16]);
  c.restore();
  for(const [x,y] of [path[0],path.at(-1)]){
    polygon(c,[[x+12,y+7],[x-15,y+9],[x-6,y-13]],'#016a73',cream,2);
  }
  if(b.started){
    const show=Math.min(5,waiting);
    const bank=b.tills.find(v=>v.bank===2);
    for(let i=show-1;i>=0;i--){
      const a=(i-2.95)*.165;
      const x=g.x+rx*a,y=g.y-ry*a;
      const frame=6+(i%4);
      shade(c,x,y,25,11,.42);
      paint(c,'person'+frame+'-0',x,y,.78,true);
      if(bank?.baskets[i]===3)paint(c,'cart',x-19,y+6,.52,true);
    }
    if(!show&&b.elapsedMs<30000){
      const u=Math.min(1,time/30000);
      for(let i=4;i>=0;i--){
        const a=(i-2.95)*.165+(1-u)*1.28;
        const x=g.x+a*rx,y=g.y-a*ry;
        shade(c,x,y,24,11,.45);
        paint(c,'person'+(6+i%4)+'-'+(motion?1+Math.round((t*3+i)%1):0),x,y,.72,true);
      }
    }
  }
  if(blocked){
    ellipse(c,g.x,g.y,21,21,cream);ellipse(c,g.x,g.y,18,18,red);
    for(const d of [-1,1])line(c,[[g.x+8,g.y+d*8],[g.x-8,g.y-d*8]],cream,5);
  }else{
    ellipse(c,g.x,g.y,19,19,cream);ellipse(c,g.x,g.y,16,16,color);
    line(c,[[g.x-9,g.y-1],[g.x-3,g.y+7],[g.x+9,g.y-7]],cream,5);
  }
  const waitingAtGate=route==='waiting'||route==='forecast';
  for(const id of ['A','B','C']){
    const driver=b.workers.find(w=>w.job==='lift'&&w.zone===id&&w.dueMs>time);
    if(!driver&&id!=='B')continue;
    const dock=l.zones[id],flip=id==='C';
    const output=driver&&motion?Math.min(1,Math.max(0,(time-driver.startMs)/(driver.dueMs-driver.startMs))):.66;
    const x=dock.x+(flip?-1:1)*(id==='B'?-4+70*output:12+85*output);
    const y=dock.y+(id==='B'?-8:22)+33*output;
    fixture(c,paint,'lift',x,y,.8,flip);
    if(driver)ellipse(c,x+(flip?13:-13),y-68,4,4,Math.cos(t*4)>0?gold:red);
  }
  if(route==='idle'||!b.gate.lotId||!b.started)return;
  shade(c,cx,cy,40,16,.48);
  paint(c,'cage',cx,cy,.99);
  tile(c,cx-17,cy-40,34,24,3,'#075a85',cream,2);words(c,b.gate.dock||'B',cx,cy-28,21,cream);
  for(const dx of [-12,12]){
    const r=t*6*(waitingAtGate?0:1);
    ellipse(c,cx+dx,cy-3,6,6,ink);
    ellipse(c,cx+dx+Math.sin(r)*2,cy-3+Math.cos(r)*2,2,2,cream);
  }
}

// Communicate incidents through the object that needs attention.
function incidents(c,paint,l,b,time,k,motion){
  const {E,security}=l.zones;
  if(b.display){
    fixture(c,paint,'pallet2',E.x-35*k,E.y+36*k,.9*k);
    line(c,[[E.x-96*k,E.y+10*k],[E.x+26*k,E.y+51*k]],cream,10);
    line(c,[[E.x-96*k,E.y+10*k],[E.x+26*k,E.y+51*k]],red,9,[13,12]);
  }
  for(const offer of b.offers||[]){
    const {x,y}=l.zones[offer.dept],expired=time>=offer.end;
    tile(c,x-31,y-55,62,28,4,expired?red:gold,cream,2);
    words(c,expired?'£2 ?':'£2',x,y-42,20,expired?cream:ink,55);
  }
  if(b.audit){
    const {x,y}=l.zones[b.audit.dept];
    ellipse(c,x-42,y+4,17,17,ink);
    words(c,'?',x-42,y+3,24,gold);
    if(b.audit.cause==='theft'){
      const p=Math.min(1,Math.max(0,1-(b.audit.end-time)/30000));
      const x=E.x-110+75*p,y=E.y+49-11*p;
      shade(c,x,y,24,12);
      paint(c,'person9-'+(motion?1+Math.round(time%600/600):0),x,y,.76);
      line(c,[[security.x-14,security.y-22],[security.x+13,security.y-22]],red,11);
    }else if(b.audit.cause==='misplaced')fixture(c,paint,'pallet1',x-66,y+36,.64*k);
  }
}

export function action(c,paint,l,b,time,motion){
  const t=motion?time*.001:0;
  const k=l.portrait?.86:1;
  for(const [id,count] of Object.entries(b.shelfCounts)){
    const {x,y}=l.zones[id];
    if(count>0)fixture(c,paint,'pallet'+Math.min(3,Math.ceil(count/5)),x-10,y+36,.58*k);
  }
  for(const {id,x,y} of [l.zones.t1,l.zones.t2]){
    const bank=b.tills.filter(v=>'t'+v.bank===id);
    if(bank.some(v=>v.staffed)){
      paint(c,'till1',x-k*77,y-k*5,k*1.07);
      const progress=bank.find(v=>v.progress>0)?.progress||0;
      if(progress>0)ellipse(c,x-68*k,y-40*k,6,4,'#fd3c33');
    }
    if(id==='t1'){
      const n=bank.reduce((a,t)=>a+t.waiting,0);
      for(let i=0;i<Math.min(n,4);i++){
        const xx=x+64*k+i*32*k,yy=y+4-i*9;
        shade(c,xx,yy,22,9,.42);
        paint(c,'person'+(6+i)+'-0',xx,yy,.68,true);
      }
    }
  }
  delivery(c,paint,l,b,t,motion,time);
  incidents(c,paint,l,b,time,k,motion);
  if(!b.started){
    for(const id of ['A','B','C']){
      const {x,y}=l.zones[id];
      for(let j=0;j<6;j++)tile(c,x-57,y-58+j*11,114,11,1,j%2?'#708783':'#8ba09b',ink,1);
      tile(c,x-46,y-42,92,32,3,red,cream,2);words(c,'CLOSED',x,y-25,18,cream,82);
    }
  }
  const scale=l.workers.length>55?.70:.88;
  for(const p of [...l.workers].sort((a,b)=>a.y-b.y)){
    const {x,y,n,moving,worker:m}=p;
    const dark=m.fired||m.resting||m.connected===false;
    const step=t*(moving?9:3.5)+n;
    const frame=motion&&moving&&!dark?(Math.sin(step)>0?1:2):0;
    const flip=moving?p.direction<0:x>l.width*.5;
    const height=motion&&!dark?Math.sin(step*1.54)*1.45:0;
    shade(c,x+3,y,30,12,.46);
    c.save();
    if(dark)c.globalAlpha=.66;
    const carry=m.carrying&&!p.porter&&!dark;
    paint(c,'person'+(n%6)+'-'+(frame+(carry?3:0)),x,y+height,scale,flip);
    if(!carry&&m.job&&m.job!=='cover'&&!p.porter&&!moving&&!dark){
      const xx=x+(flip?-13:13),yy=y-19+height;
      const lift=Math.cos(step)*3;
      if(/till|bag|cashier/i.test(m.role)){
        tile(c,xx-7,yy-5+lift,16,11,2,ink);
        line(c,[[xx-5,yy+lift],[xx+6,yy+lift]],'#fa554a',2);
      }else{
        tile(c,xx-7,yy-7+lift,14,14,2,'#df8744','#965525',1);
        tile(c,xx-2,yy-7+lift,4,7,0,cream);
      }
    }
    c.restore();
  }
}
