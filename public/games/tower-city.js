// Static plates at half broadcast resolution, moving weather on top.
// Separate seeds for the city and each apartment keep the lights still on join.
export function noise(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
export function plate(w,h){
  const image=document.createElement('canvas');
  image.width=Math.round(w); image.height=Math.round(h);
  const ctx=image.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  return ctx;
}
export function ink(c){
  const rect=(x,y,w,h,color)=>{
    c.fillStyle=color;
    c.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(h));
  };
  const line=(x,y,u,v,color,size=1)=>{
    const n=Math.ceil(Math.max(Math.abs(u-x),Math.abs(v-y),1));
    c.fillStyle=color;
    for(let i=0;i<=n;i++)c.fillRect(Math.round(x+(u-x)*i/n),Math.round(y+(v-y)*i/n),size,size);
  };
  const grad=(x,y,w,h,...colors)=>{
    const g=c.createLinearGradient(0,y,0,y+h);
    colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s));
    rect(x,y,w,h,g);
  };
  const glow=(x,y,r,color,ratio=1)=>{
    c.save(); c.translate(x,y); c.scale(1,ratio);
    const g=c.createRadialGradient(0,0,0,0,0,r);
    g.addColorStop(0,color); g.addColorStop(1,color.slice(0,7)+'00');
    rect(-r,-r,r*2,r*2,g);
    c.restore();
  };
  const oval=(x,y,w,h,color)=>{
    for(let i=-h;i<=h;i++){
      const a=Math.round(w*Math.sqrt(1-(i/h)**2));
      rect(x-a,y+i,a*2+1,1,color);
    }
  };
  return {rect,line,grad,glow,oval};
}

function skyline(c,w,h,l){
  const r=noise(965),{rect,line,grad,glow,oval}=ink(c);
  const roof=l.y/2, side=l.x/2;
  const moon=Math.min(43,side*.57,roof*.38),mx=w-side*.68,my=roof*.75+moon*.38;
  grad(0,0,w,h,'#070d20','#234b68','#4a99a8','#566682','#17283d');
  glow(w*.24,h*.4,w*.66,'#44a8c777');
  glow(mx,my,moon*4.7,'#89ffe592');
  glow(mx,my,moon*1.9,'#ffdca484');
  oval(mx,my,Math.round(moon),Math.round(moon),'#ffedbb');
  for(let i=0;i<63;i++){
    const a=r()*6.28,d=r()*moon*.86;
    oval(mx+d*Math.cos(a),my+d*Math.sin(a),Math.ceil(r()*4),Math.ceil(r()*3),'#e6a68734');
  }
  // Strips of sea fog break the moon and the distant window lights.
  for(let i=0;i<w*.4;i++){
    const x=r()*w,y=r()*h*.43;
    for(let k=0;k<6;k++)rect(x+r()*45,y+r()*6,5+r()*40,1+r()*4,i%4?'#111d391b':'#bae8ff0e');
  }
  for(let depth=0;depth<4;depth++){
    const tone=['#304562','#22324f','#121e37','#0a142a'][depth];
    for(let x=-30;x<w;){
      const b=18+Math.floor(r()*44)+depth*6;
      const y=Math.floor(h*(.2+.143*depth+(r()-.45)*.26)),k=3+depth*2;
      rect(x,y,b,h-y,tone);
      rect(x,y,b,1,'#8ed5da51');
      rect(x+b*.7,y,b*.3,h-y,'#05061b49');
      rect(x+b*.14,y-5,b*.53,5,tone);
      const mast=9+r()*27;
      rect(x+7,y-mast,1,mast,tone);
      if(r()<.55){
        rect(x+7,y-mast,1,1,'#ffb290');
        glow(x+7,y-mast,4,'#ff382875');
      }
      const neon=r()<.34;
      if(neon)rect(x+2,y+3,1,r()*86,'#69f4fd93');
      for(let yy=y+5;yy<h;yy+=k+3){
        for(let xx=x+3;xx<x+b-5;xx+=k+1){
          const light=r();
          if(light>.33)continue;
          rect(xx,yy,k-1,Math.ceil(k*.53),light<.09?'#ffa459a6':light<.16?'#88e8f2ac':'#4b759488');
          if(light<.053)rect(xx,yy+k,k-1,1,'#f5914393');
        }
      }
      x+=b+Math.floor(r()*7);
    }
    if(depth<3)grad(0,0,w,h,'#22587500','#63b1ca23','#15294680');
  }
  // Tangled overhead wires outside the building.
  for(const flip of [false,true]){
    c.save();
    if(flip){c.translate(w,0);c.scale(-1,1);}
    for(let j=0;j<4;j++){
      const length=side+12+r()*30,begin=roof-23+r()*60;
      for(let x=0;x<length;x++){
        const p=x/length;
        rect(x,begin*(1-p)+(roof-7)*p+Math.sin(p*Math.PI)*22,1,1,'#060e1c');
      }
    }
    const tx=Math.floor(side*.25),ty=roof+.31*h;
    rect(tx,ty,4,h,'#080e1e');
    for(let i=0;i<3;i++){
      rect(tx-12,ty+i*9,29,2,'#0c1425');
      for(const d of [-8,9])rect(tx+d,ty+i*9-3,3,4,'#0b1021');
    }
    line(tx,ty+3,side,ty+40,'#091124');
    c.restore();
  }
}

function roofline(c,l){
  const {rect,line,glow,oval,grad}=ink(c);
  const left=l.x/2,top=l.y/2,w=l.w/2,h=l.h/2;
  const r=noise(813);
  c.save(); c.translate(Math.round(left),Math.round(top));
  // The steel lattice broadcasting aerial and two smaller TV aerials.
  const base='#0b1424',rim='#5891a0',rust='#523a42';
  const antenna=Math.max(23,Math.min(top-(l.tall?75:48),104));
  const ax=Math.floor(w*.69);
  for(let i=0;i<antenna;i++){
    const a=Math.ceil(12*(1-i/antenna));
    rect(ax-a,-i,2,1,base);rect(ax+a,-i,2,1,base);
    rect(ax+a+2,-i,1,1,rim);
    if(i%10===0&&a>2){
      line(ax-a,-i,ax+a-1,-i-9,base);
      line(ax+a,-i,ax-a+1,-i-9,base);
    }
  }
  rect(ax,-antenna-6,1,antenna,base);
  for(const dx of [-1,1]){
    line(ax,-antenna*.78,ax+dx*antenna,0,base);
    for(let i=0;i<3;i++)rect(ax+dx*4,-antenna*.72+i*5,dx*7,1,base);
  }
  for(const x of [w*.075,w*.89]){
    rect(x,-38,2,35,base);rect(x-7,-34,19,1,base);rect(x-4,-30,12,1,base);
    line(x-7,-38,x+2,-28,base);
  }
  // Rooftop water tower on a cross-braced stand.
  const tank=Math.round(w*.18),hh=Math.floor(Math.min(44,top*.42));
  for(const d of [-14,13]){
    rect(tank+d,-hh+5,3,hh,base);
    line(tank+d,-20,tank-d,0,base,2);
  }
  rect(tank-20,-hh-15,40,hh-3,base);
  for(let j=-19;j<19;j+=3)rect(tank+j,-hh-12,2,hh-6,j>10?'#315463':j>0?'#1e3444':'#122031');
  for(let j=-hh-12;j<-16;j+=8)rect(tank-21,j,42,2,base);
  for(let i=0;i<10;i++)rect(tank-22+i*2,-hh-15-i,45-i*4,1,base);
  line(tank+22,-hh-15,tank,-hh-25,rim);
  for(let i=0;i<w/36;i++){
    const x=r()*(w-32),a=6+Math.floor(r()*14);
    rect(x,-a,24,a,base);rect(x,-a,24,1,rim);
    rect(x+3,-a+3,17,a-4,'#263748');
    for(let j=4;j<a;j+=3)rect(x+3,-a+j,17,2,base);
  }
  for(let x=0;x<w;x+=18)rect(x,-14,1,12,base);
  rect(0,-14,w,1,base);
  for(let i=0;i<42;i++){
    const x=i*2;
    rect(w*.36+x,-15+Math.sin(i*.07)*5,1,1,base);
  }
  // Off-axis receiver dish.
  c.save(); c.translate(w*.47,-14); c.rotate(-.59);
  oval(0,-2,16,5,base);oval(0,-4,15,3,'#334c5b');
  line(0,0,0,-17,base,2);line(-15,-4,0,-16,base);
  rect(-2,-18,6,3,base);c.restore();
  rect(-10,-7,w+20,12,base);rect(-9,-7,w+18,2,rim);
  rect(-8,-4,w+16,2,'#263947');
  rect(-6,0,w+12,h+70,base);
  // Service shafts frame a short penthouse row on both sides.
  const gap=Math.round((l.cells[(l.rows-1)*l.cols].x-l.x)/2);
  const fh=Math.round(h/l.rows);
  if(gap>0)for(const x of [0,w-gap]){
    grad(x,0,gap,fh,'#283144','#0a1323');
    for(let i=4;i<gap-1;i+=6)rect(x+i,1,2,fh-2,'#354559');
    for(const j of [5,fh-8]){
      rect(x,j,gap,4,'#111927');rect(x,j,gap,1,'#be7547');
    }
    const fan=Math.min(13,Math.floor(.22*Math.min(fh,gap)));
    for(let i=0;i<2;i++){
      const px=x+(i+.5)*gap*.5,py=fh*.5;
      oval(px,py,fan+1,fan+1,'#55607a');oval(px,py,fan,fan,'#080d1b');
      for(let n=0;n<6;n++)line(px,py,px+Math.sin(n*Math.PI/3)*(fan-2),py+Math.cos(n*Math.PI/3)*(fan-2),'#2e4058',2);
      oval(px,py,2,2,'#60778b');
    }
    rect(x+gap*.372,fh-7,gap*.25,2,'#ff7543');glow(x+gap/2,fh-6,14,'#ff441756');
  }
  for(const flip of [true,false]){
    c.save();
    if(flip){c.translate(w,0);c.scale(-1,1);}
    const ledge=Math.min(25,Math.floor(left*.63));
    grad(-9,0,10,h,'#314850','#192537','#080d1a');
    rect(-8,0,2,h,rust);rect(-6,0,1,h,'#bc7257');
    rect(-2,0,2,h,base);
    for(let i=0;i<l.rows;i++){
      const y=Math.round((i+1)*h/l.rows)-1;
      rect(-ledge,y-2,ledge,4,base);
      rect(-ledge,y-3,ledge,1,rim);
      line(-ledge,y,-4,y+11,base,2);
      rect(-ledge,y-15,ledge,1,base);
      for(let j=0;j<ledge-1;j+=5)rect(j-ledge,y-14,1,13,base);
      for(let j=-18;j<-6;j+=4)rect(j,y-9,2,2,'#428490');
      rect(-9,y-14,6,3,'#131729');
      if(!flip&&i%3===0){
        rect(-13,y-22,6,3,'#ffc891');glow(-10,y-21,13,'#e453287e');
      }
      if(i%2)continue;
      for(const j of [-ledge+2,-ledge+7])rect(j,y-h/l.rows,1,h/l.rows,base);
      for(let j=y-h/l.rows;j<y;j+=5)rect(-ledge+2,j,6,1,base);
    }
    c.restore();
  }
  rect(-9,h,w+18,3,'#395063');rect(-11,h+3,w+22,6,'#0d111f');
  for(let x=0;x<w;x+=21)rect(x,h+4,10,2,rust);
  c.restore();
  return {x:Math.round(left)+ax,y:Math.round(top)-antenna-5};
}

export function city(w,h,l){
  const c=plate(w/2,h/2),{rect,glow,grad}=ink(c);
  skyline(c,w/2,h/2,l);
  const beacon=roofline(c,l),r=noise(731);
  const street=(l.y+l.h)/2;
  const road=h/2-20;
  grad(0,street+6,w/2,road-street,'#182737','#080c19');
  for(let i=0;i<28;i++){
    const x=r()*w/2,y=street+7+r()*(road-street-8);
    rect(x,y,r()*26,1,'#5e83a03b');
  }
  for(const x of [l.x/2,w/2-l.x/2]){
    glow(x,street+6,80,'#ef381f60',.55);
    for(let i=0;i<12;i++)rect(x-30+r()*48,street+7+r()*32,3+r()*11,1,'#fe78564c');
  }
  return {image:c.canvas,beacon};
}

// Use closed-form drop trajectories. No mutable particle list on reconnect.
export function weather(c,l,beacon,t,signal){
  const {width:w,height:h}=c.canvas;
  const {glow,rect,grad}=ink(c);
  const x=beacon.x*2,y=beacon.y*2;
  const beat=Math.pow((Math.sin(t*5)+1)*.5,3);
  glow(x,y,22+25*beat,'#ff3b2896');
  rect(x-3,y-3,7,7,beat>.68?'#fff8d3':'#ff4934');
  if(signal>0){
    for(const dir of [0,Math.PI])for(let n=0;n<3;n++){
      const p=(t*.52+n/3)%1;
      c.strokeStyle='rgba(128,255,232,'+((1-p)*.83)+')';c.lineWidth=3;
      c.beginPath();c.arc(x,y,9+48*p,dir-.64,dir+.64);c.stroke();
    }
  }
  for(let layer=0;layer<2;layer++){
    c.strokeStyle=layer?'#a6d9ff48':'#9dd9fb32';
    c.lineWidth=layer?1.6:1;
    c.beginPath();
    for(let i=0;i<(layer?154:620);i++){
      const speed=450+(i*237%560)+layer*610;
      const xx=(i*397.4-t*speed*.161)%(w+18),xx2=xx<0?xx+w+18:xx;
      const inside=xx2>l.x-8&&xx2<l.x+l.w+8;
      const yy=(i*113.73+t*speed)%h;
      if(inside&&yy>l.y-11&&yy<l.y+l.h)continue;
      const len=6+layer*12;
      c.moveTo(xx2,yy);c.lineTo(xx2+len*.161,yy-len);
      if(inside&&yy<l.y-10&&yy>l.y-27){
        c.moveTo(xx2-4,l.y-16);c.lineTo(xx2,l.y-13);c.lineTo(xx2+5,l.y-18);
      }
    }
    c.stroke();
  }
  const flash=t%17;
  if(flash<.32){
    c.globalAlpha=(.32-flash)*.38;
    grad(0,0,w,h*.7,'#acdeff','#c2f4ff00');
    c.globalAlpha=1;
  }
}
