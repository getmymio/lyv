// Broadcast effects follow rendered targets in both orientations.
// Each cue specifies a target, world position, material, delay and radius.
export function cues({id,scene:s,end}) {
  switch (id) {
    case 'aram':
    case 'rift':
      return s.strikes.map(a=>['gate',a.target?(id==='rift'?880:935):(id==='rift'?320:265),
        id==='rift'?[96,218,333][a.lane]:212,a.side?'rose':'bubble',610,.83]);
    case 'corners':
      return s.strikes.map(a=>['fort',[208,992,992,208][a.target],a.target<2?125:337,'gold',620,.62]);
    case 'doom':
      return [['giant',875-s.round*11,205,'gold',610,.95],...(s.strikes[0]?.damage?
        [['beacon',99,246,'rose',480,.9]]:[['shield',437,218,'bubble',190,.74]])];
    case 'habitat':return s.placed.length?[['object',200+400*(s.placed.length-1),239,'leaf',90,.61]]:[];
    case 'post':return s.homes.flatMap((house,i)=>house.delivered?[['parcel',204+i*397,248,'gold',160,.48]]:[]);
    case 'cart':return [['sacks',598,261,'gold',85,.56]];
    case 'lift':return [['lift',860,189,'snow',220,.52]];
    case 'orchard':return [['fruit',s.last==='pack'?1035:s.last==='sort'?745:460,187,'leaf',110,.5]];
    case 'merchant':return [['gear',s.last?930:380,208,s.last==='Wrong gear'?'rose':'gold',120,.72]];
    case 'trade':return [['ship',s.sailed?(s.port?941:250):598,247,'bubble',180,.68]];
    case 'water':return [['stream',{mills:248,baths:951,tank:600}[s.last]??600,267,'bubble',135,.74]];
    case 'village':return [['stock',{hunter:600,farmer:207,forester:992,herbalist:600}[s.last]??600,234,'snow',145,.7]];
    case 'metro':
    case 'temple': {
      const city=id==='metro',n=(city?s.lots:s.tiles).length-1;
      const u=n%3-1,v=Math.floor(n/3)-(city?.5:1),step=city?111:97;
      return [['build',600+(u-v)*step,219+(u+v)*step/Math.sqrt(3),'gold',180,.7]];
    }
    case 'food':return s.results.slice(0,2).map((sale,i)=>['cart',sale.type?958:246,253,'gold',150+i*190,.76]);
    case 'party':
    case 'estate':
      return [...new Set(s.pawns.map(p=>p.pos))].map((n,i)=>{
        const [x,y]=n<=5?[97+143*n,73]:n<=7?[812,73+97*(n-5)]:
          n<=13?[812-143*(n-8),364]:[97,364-97*(n-13)];
        return ['pawn',x,y,'gold',130+i*60,.43];
      });
    case 'raid':return s.last?[['pillar',216+384*s.last.target,286,s.last.saved?'bubble':'rose',240,.86],
      ['beast',600,140,'gold',640,.71]]:[];
    case 'regiment':return s.hills.map((h,i)=>['hill',212+388*i,231,h<0?'rose':'snow',325+i*110,.57]);
    case 'checkpoint':
      return [['stamp',632,361,s.good?'mint':'rose',120,.85]];
    case 'climber': {
      if(!s.attempt||s.attempt.arc?.turn||s.attempt.arc?.miss) return [];
      const landing=s.pads[s.attempt.to];
      return [['ledge',landing.x,landing.y+(s.scroll||0)-6,'snow',980,.72]];
    }
    case 'nonogram':
      return s.last<0?[]:[['cell',481+61*(s.last%5),136+61*Math.floor(s.last/5),
        s.cells[s.last]===1?'mint':'snow',0,.35]];
    case 'battler':
      return (s.battle?.turns||[]).map((hit,i)=>['boss',875,219,hit.hp?'rose':'gold',235+i*680,hit.hp ? .54 : 1.2]);
    case 'tavern':
      return [[s.last,...({brew:[484,318],cook:[748,318],clean:[1029,318],hearth:[178,239]}[s.last]||[1029,244]),'gold',110,.72]];
    case 'aquarium':
      return s.last==='reef'?[['reef',950,186,'bubble',450,1.15]]:
        [['fish',573,130,'bubble',70,.7],...(s.last==='adopt'?[]:[['shells',603,400,'gold',260,.46]])];
    case 'farm':
      if(s.last==='forage') return [];
      if(s.done) return [['mill',248,200,'gold',130,1.2]];
      return [0,1].filter(i=>s.last==='rain'||s.needed[i]===s.target).map(i=>
        ['plot'+i,i?958:618,263,s.last==='rain'||s.last==='water'?'bubble':'leaf',60,.7]);
    case 'trails': {
      const trip=s.trips.at(-1);
      if(!trip) return [];
      const route=trip.moss?['moss',164,145]:['stump',1030,157];
      return [[...route,trip.food?'leaf':'rose',90,.8],
        ...(trip.food?[['nursery',600,385,'gold',end?340:2200,.65]]:[])];
    }
    case 'train': {
      const served=s.stamps.at(-1);
      const cars=s.last?.startsWith('!swap ')?s.last.split(' ').slice(1):[];
      return [...cars.map(n=>['car'+n,109+245*(n-1),167,'snow',930,.58]),
        ['stamp'+s.stamps.length,203+397*(s.stamps.length-1),381,served?'mint':'rose',end?50:1110,.66]];
    }
    case 'dungeon':
      if(s.last?.action==='fall'||end==='lost') return [['knight',596,236,'rose',50,.94]];
      return s.last?.action==='camp'||end==='won'?[['inn',963,224,'gold',130,1.15]]:[['chest',238,230,'gold',90,1]];
    default: return [];
  }
}

const colors={
  gold:['#fff8c8','#ffbf43','#ffed81','#ff9652'],
  mint:['#e2fffc','#6ceac1','#b8f9b8','#f6e197'],
  rose:['#ffe4d1','#ff735f','#ffc16f','#ff9896'],
  snow:['#f6feff','#8cd6ff','#bdefff','#caf4ec'],
  bubble:['#e4ffff','#78dcfb','#adfbff','#9cfcf9'],
  leaf:['#faf8b5','#8fce47','#e4f574','#65b563'],
};

export function createEffects(canvas){
  const ctx=canvas.getContext('2d');
  if(!ctx) return {resize(){},motion(){},react(){},destroy(){}};
  const star=new Path2D('M0 -1.4 Q.14 -.18 1 0 Q.15 .17 0 1.4 Q-.13 .2 -1 0 Q-.14 -.18 0 -1.4Z');
  const leaf=new Path2D('M0 1 Q-1.45 -.4 0 -1.2 Q1.5 -.5 0 1Z');
  let list=[],raf=0,asleep=false,since=0,w=1200,h=675;
  function add(x,y,kind,at,scale,count=19) {
    const parts=[];
    for(let i=0;i<count;i++){
      const angle=i/count*Math.PI*2+Math.random()*.25;
      const speed=(40+Math.random()*93)*scale;
      parts.push({vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed-(kind==='bubble'?85:42)*scale,
        r:scale*(3+Math.random()*6),spin:Math.random()*6,color:colors[kind][i%4]});
    }
    list.push({x,y,kind,at,scale,parts});
  }
  function draw(b,t) {
    const {x,y,scale,kind}=b;
    const u=1-(1-t)**2;
    ctx.save();
    ctx.translate(x,y);
    if(t<.42){
      const r=(12+86*u)*scale;
      const glow=ctx.createRadialGradient(0,0,0,0,0,r);
      glow.addColorStop(0,colors[kind][0]+'b0');
      glow.addColorStop(.68,colors[kind][1]+'40');
      glow.addColorStop(1,colors[kind][1]+'00');
      ctx.globalAlpha=1-t/.42;
      ctx.fillStyle=glow;
      ctx.fillRect(-r,-r,r*2,r*2);
      ctx.strokeStyle=colors[kind][0];
      ctx.lineWidth=2.6*scale;
      ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.stroke();
    }
    ctx.globalAlpha=Math.min(1,(1-t)*2.4);
    for(const [i,p] of b.parts.entries()){
      const px=p.vx*u, py=p.vy*u+(kind==='bubble'?-34:89)*scale*t*t;
      const radius=Math.max(.1,p.r*(1-t*t));
      ctx.save();
      ctx.translate(px,py);
      ctx.rotate(p.spin+u*4);
      ctx.fillStyle=p.color;
      if(kind==='bubble' && i%3){
        ctx.strokeStyle=p.color;
        ctx.lineWidth=1.7*scale;
        ctx.beginPath(); ctx.arc(0,0,radius,0,Math.PI*2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0,0,radius*.57,2,3); ctx.stroke();
      } else if(kind==='leaf'||i%3===0){
        ctx.scale(radius,radius);
        ctx.fill(kind==='leaf'?leaf:star);
      } else if(kind==='gold' && i%2) {
        ctx.strokeStyle='#99501d'; ctx.lineWidth=1.5*scale;
        ctx.beginPath(); ctx.ellipse(0,0,radius*.67,radius,0,0,Math.PI*2); ctx.fill(); ctx.stroke();
      } else {
        ctx.fillRect(-radius*.45,-radius,radius*.9,radius*2);
      }
      ctx.restore();
    }
    ctx.restore();
  }
  function clear(){
    ctx.clearRect(0,0,w,h);
  }
  function frame(now){
    raf=0;
    clear();
    list=list.filter(b=>now-b.at<870);
    for(const b of list) if(now>=b.at) draw(b,(now-b.at)/870);
    if(list.length && !asleep) raf=requestAnimationFrame(frame);
  }
  function motion(freeze,reduce){
    if(reduce) { list=[]; clear(); }
    if(asleep===freeze) return;
    asleep=freeze;
    const now=performance.now();
    if(freeze){
      since=now;
      cancelAnimationFrame(raf); raf=0;
    } else if(list.length) {
      for(const b of list) b.at+=now-since;
      raf=requestAnimationFrame(frame);
    }
  }
  function react(v,root){
    const now=performance.now();
    const popped=new Set();
    for(const [target,x,y,kind,delay,scale] of cues(v)) {
      let left=x,top=y;
      if(v.scene.viewport) {
        const view=canvas.getBoundingClientRect();
        if(!view.width||!view.height) continue;
        const point=selector=>[...root.querySelectorAll(selector)].map(el=>el.getBoundingClientRect()).find(box=>box.width&&box.height);
        const box=point('[data-pop="'+target+'"]')||point('[data-player="'+v.focus+'"]');
        if(!box) continue;
        left=(box.x+box.width/2-view.x)*w/view.width;
        top=(box.y+box.height/2-view.y)*h/view.height;
      }
      add(left,top,kind,now+delay,scale*.72);
      if(target && !popped.has(target)){
        for(const node of root.querySelectorAll('[data-pop="'+target+'"]')){
          node.style.animationDelay=delay+'ms';
          node.classList.add('gm-pop');
        }
        popped.add(target);
      }
    }
    if(v.end==='won') for(const x of [85,w-85]) add(x,h*.56,'gold',now+420,1.5,28);
    list=list.slice(-12);
    if(!asleep && !raf && list.length) raf=requestAnimationFrame(frame);
  }
  return {react,motion,resize(width,height){
    canvas.width=width; canvas.height=height;
    const portrait=height>width;
    w=portrait?900:1200;
    h=portrait?1600:675;
    list=[];
    ctx.setTransform(width/w,0,0,height/h,0,0);
  },destroy(){cancelAnimationFrame(raf);list=[];}};
}
