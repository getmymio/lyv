// 1,200 × 440 viewports. The host provides the outer SVG, HUD and reduced-motion controls.
import {artists} from './artists.js';
const safe = v=>String(v).replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const repeat = (n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const g=(x,y,inner,scale=1)=>'<g transform="translate('+x+' '+y+') scale('+scale+')">'+inner+'</g>';
const r=(x,y,w,h,color,radius=0)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+radius+'" fill="'+color+'"/>';
const c=(x,y,rad,fill)=>'<circle cx="'+x+'" cy="'+y+'" r="'+rad+'" fill="'+fill+'"/>';
const p=(d,fill,line='none',width=1)=>'<path d="'+d+'" fill="'+fill+'" stroke="'+line+'" stroke-width="'+width+'"/>';
const t=(x,y,text,size=22,fill='#fff',anchor='start',weight=700)=>
  '<text x="'+x+'" y="'+y+'" text-anchor="'+anchor+'" fill="'+fill+'" font-family="Segoe UI, sans-serif" font-size="'+size+'" font-weight="'+weight+'">'+safe(text)+'</text>';
const gradient=(id,...colors)=>'<linearGradient id="'+id+'" x1="0" y1="0" x2="0" y2="1">'+colors.map((color,i)=>'<stop offset="'+i/(colors.length-1)+'" stop-color="'+color+'"/>').join('')+'</linearGradient>';
const dark='#17263b', light='#fff6d2';
const star=(x,y,scale,color)=>g(x,y,p('M0 -9L2 -2 9 0 2 2 0 9 -2 2 -9 0 -2 -2Z',color),scale);
const paint=id=>'url(#'+id+')';
const oval=(x,y,w,h,fill)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+w+'" ry="'+h+'" fill="'+fill+'"/>';
const glow=(id,col,opacity=1)=>'<radialGradient id="'+id+'"><stop stop-color="'+col+'" stop-opacity="'+opacity+'"/><stop offset="1" stop-color="'+col+'" stop-opacity="0"/></radialGradient>';
const depth=(level,inner)=>'<g data-depth="'+level+'">'+inner+'</g>';
const pop=(name,inner)=>'<g data-pop="'+name+'">'+inner+'</g>';
const sky=(id)=>r(-28,-8,1256,456,paint(id));
const turn=(deg,inner)=>'<g transform="rotate('+deg+')">'+inner+'</g>';
const pine=(x,y,size,fill,shine)=>g(x,y,
  p('M0 0Q5 20 18 30L9 27Q15 42 31 49L18 48Q27 62 41 67L22 66Q31 81 51 87L29 87Q39 102 60 108L5 105V123H-5V105L-55 108Q-33 96 -27 85L-46 88Q-31 76 -21 65L-38 67Q-20 53 -15 45L-27 48Q-12 33 -9 26L-16 28Z',fill)+
  p('M0 0L-3 20 -15 28 -8 26 -25 46 -4 33 -13 46 -37 66 -15 60 -27 74 -45 86 -12 76 -20 89 -51 106 -28 91 -45 87 -20 65 -37 67 -15 46 -26 48 -9 26 -16 28Z',shine),size);
const pane=(x,y,w,h,base,edge)=>g(x,y,r(1,4,w,h,'#08102663',16)+r(0,0,w,h,edge,16)+r(1.5,1.5,w-3,h-3,base,15));
const dust=(n,h,color)=>repeat(n,i=>star(i*137%1200,(i*53+21)%h,.13+.09*(i%6),color));
const colours=['#ffa24c','#e16473','#54e0da','#c5a2ff','#f7d45c'];
function climberSprite(hue) {
  return oval(0,-1,25,5,'#28466a33')+
    r(-13,-13,12,13,dark,5)+r(4,-11,14,11,dark,5)+
    p('M-22 -35Q-31 -35 -28 -11L-16 -8 -10 -32Z','#ad5945',dark,2.5)+
    r(-29,-37,20,10,'#c48652',5)+c(-24,-32,4,'#92573e')+c(-24,-32,2,'#fbc47b')+
    r(-16,-33,30,25,dark,10)+r(-14,-32,26,21,hue,9)+r(-10,-19,21,6,'#541b392b',3)+
    p('M10 -32Q-11 -29 -26 -37T-50 -29L-36 -30 -40 -24Q-29 -30 -18 -25T12 -23Z','#e84c56','#712441',2)+
    p('M-48 -30Q-39 -40 -25 -35L-14 -30Q-34 -37 -48 -30','#ffae84')+
    r(-20,-61,40,38,dark,18)+r(-18,-59,36,34,hue,16)+
    p('M-17 -41Q-16 -64 9 -57L-6 -52Z','#fff5b5b2')+
    r(-8,-52,31,24,'#fff0be',11)+r(-6,-50,28,20,paint('rcGlass'),9)+
    p('M-4 -39Q0 -54 17 -47Q1 -45 -4 -39','#76c7de')+
    c(5,-39,2.3,light)+c(16,-39,2.3,light)+r(-20,-45,9,13,'#8f5246',4)+
    r(-18,-44,5,8,'#fed990',2)+r(-8,-26,16,14,dark,7)+r(-6,-24,12,10,'#ffe2a4',5);
}

function mountain(x,y,k,sunny) {
  return g(x,y,
    p('M-277 222L-154 125 -119 117 -82 74 -64 69 -26 22 -18 21 0 0 52 42 73 74 83 73 146 131 170 134 261 222Z',paint('rcPeak'))+
    p('M-277 222L-154 125 -119 117 -82 74 -64 69 -26 22 -18 21 0 0 -14 53 -3 44 -27 98 -19 95 -38 154 -91 222Z',paint('rcSlope'))+
    p('M0 0L-18 21 -26 22 -64 69 -82 74 -154 143 -100 103 -133 151 -62 89 -52 95 -26 57 -38 103 -18 66 -13 80 3 27 31 62 25 40 61 79 56 65 108 103 83 73 73 74 52 42Z',sunny?'#fff2d4':'#fbd6c3')+
    p('M0 0L3 27 37 80 25 40 70 95 53 63 81 88 40 37 17 25ZM7 65L19 111 63 155 39 116 53 121ZM-5 89L-21 153 15 184Z','#caafd5')+
    p('M-115 145L-69 115 -55 83 -67 91ZM-94 162L-41 114 -67 163ZM-36 54L-16 24 -21 45 -50 81Z','#b779986b'),k);
}
function frostline() {
  return '<defs>'+gradient('rcSky','#324479','#826ba0','#ed908c','#ffc08c','#ffe3ae','#e39a9e')+
    gradient('rcStone','#7397bc','#3e638a','#203955','#142839')+gradient('rcSlope','#fff0cf','#f4aea1','#9a7495','#71688a')+
    gradient('rcPeak','#9a85b6','#72669b','#4d5887')+gradient('rcGlass','#317293','#1c3755','#13233d')+
    gradient('rcIce','#fffdf4','#c4f5ff','#64bce0')+gradient('rcHud','#173356','#111d38')+
    glow('rcHalo','#ffdc9b')+glow('rcFog','#ffcdb1',.6)+'</defs>'+
    depth(1,sky('rcSky')+dust(52,130,'#fff3c6b0')+oval(620,142,457,259,paint('rcHalo'))+
      c(620,144,99,'#ffedbd1c')+c(620,144,82,'#ffefca27')+c(620,144,68,'#fffbd7')+
      repeat(10,i=>g(i*141-90,78+(i*47)%125,p('M-90 7Q-40 5 2 3Q28 -7 52 1Q78 -2 140 5Z','#ffdfb964'),.45+i%4*.34)))+
    depth(2,mountain(52,89,1.28,false)+mountain(376,95,1.3,true)+mountain(846,51,1.6,true)+mountain(1183,13,1.55,true)+
      oval(578,286,981,95,paint('rcFog')))+
    depth(3,mountain(219,152,1.36,true)+mountain(493,162,1.3,true)+mountain(735,188,1.34,false)+mountain(1048,112,1.65,false)+
      oval(623,315,900,82,paint('rcFog'))+
      repeat(5,i=>g(497+i*16,118-Math.sin(i*2)*9,p('M0 0q5 -2 8 4q2 -6 9 -7','none','#4c476c',2),.68+i*.08)))+
    depth(4,p('M-40 296Q98 311 225 330T662 341T1230 253V460H-40Z','#37557a')+
      repeat(86,i=>pine(-28+i*15,227+58*Math.sin(i/26)+(i*32)%27,.48+i%3*.09,'#405e83','#597197')))+
    depth(5,p('M-40 391Q410 442 790 401T1240 363V460H-40Z','#152f4c')+
      repeat(37,i=>pine(-40+i*36,261+67*Math.sin(i/10)-i%3*25,.78+i%3*.33,'#1d3b58','#325270'))+
      repeat(11,i=>pine(i<6?20+i*68:1240-(i-6)*67,288+(i*37)%94,1.4+(i%3)*.45,'#10283e','#213d55')));
}
const arcPath=a=>'M'+a.x+' '+a.y+' Q'+a.controlX+' '+a.controlY+' '+a.endX+' '+a.endY;
// Screen-space UI shared by Three.js and the fallback. All moving geometry
// uses world coordinates and one common vertical scroll.
export function climbCast({players,attempt,pads,animating,lost}) {
  const recent=new Set(animating?attempt?.fallen:[]);
  const actors=players.filter(p=>!p.eliminated||recent.has(p.number));
  const cast=actors.length?actors:[{number:-1,level:0,label:lost?'No survivors':'Scout',facing:'right',tries:0,checkpoint:0,eliminated:lost}];
  const focus=cast.find(p=>p.number===attempt?.number)||cast.reduce((a,b)=>a.level>=b.level?a:b);
  const crowd=new Map();
  return cast.map(player=>{
    const {number,level}=player,pad=pads[level],main=number===focus.number;
    let offset=0;
    if(!main){
      const index=crowd.get(level)||0;
      crowd.set(level,index+1);
      offset=(level===0?[-39,39,-73,73]:[-26,26,-44,44])[index]??null;
    }
    return {...player,main,x:pad.x+offset,y:pad.y,visible:offset!==null&&(!player.eliminated||recent.has(number)),coat:colours[Math.max(0,number)%colours.length]};
  });
}
const short=(text,n=12)=>Array.from(String(text)).slice(0,n).join('');
function nameplate(x,y,player,size,maxWidth,anchor='start'){
  const name=short(player,14);
  const text=t(x,y,name,size,'#fff',anchor);
  return name.length*size*.68>maxWidth?
    text.replace('<text ','<text textLength="'+maxWidth+'" lengthAdjust="spacingAndGlyphs" '):text;
}
function track(scene,inner){
  const {scroll,previousScroll,animating,attempt}=scene;
  const delta=previousScroll-scroll;
  const move=animating&&delta&&attempt?
    '<animateTransform attributeName="transform" type="translate" values="0 '+delta+';0 '+delta+';0 0;0 0" keyTimes="0;.18;.91;1" dur="1.19s" fill="freeze"/>':'';
  return g(0,scroll,'<g>'+move+inner+'</g>');
}
function routeLine(pads) {
  return pads.slice(1).map(({x,y},i)=>{
    const from=pads[i];
    return '<g stroke-dasharray="4 9" stroke-linecap="round">'+
      p('M'+from.x+' '+from.y+'L'+x+' '+y,'none','#12284982',4)+'</g>';
  }).join('');
}
// Both cameras share the same world-space loss line. A tall screen reveals
// more of the route above it, never another ledge below a knocked-out player.
export function climbView({viewport:{w,h,portrait}}){
  const scale=portrait?1.12:1.04,cut=h-(portrait?89:41);
  return {scale,cut,x:w/2-600*scale,y:cut-440*scale};
}
function climbingKit(kit,x,y,k=1){
  if(!kit)return '';
  const rope=kit===1;
  return g(x,y,c(0,0,7,'#09243f')+(rope?
    p('M3-2Q6 3 0 4Q-5 4-4-1Q-4-5 1-4Q5-4 3 0Q1 3-1 0Q-1-2 1-1M-3 3L-5 6','none','#ffcc60',1.8):
    p('M-5-4H5V0L3 5L1 0L-1 5L-3 0L-5 4ZM-4-5H5','#7af5f5')),k);
}
function towerNames(scene) {
  const {pads,attempt,viewport:{w,h,portrait:v},players,animating}=scene;
  const {x,y,scale,cut}=climbView(scene);
  const lead=climbCast(scene).find(p=>p.main),active=lead.number;
  const seat=p=>p.seat||p.number+1;
  const px=a=>x+a*scale;
  const rails=[],bodies=[];
  let label='';
  const tags=pads.map((pad,level)=>{
    const u=px(pad.x),f=pad.y*scale,lit=level===lead.level+1;
    const group=players.filter(a=>a.level===level&&!a.eliminated&&a.number!==active);
    const spacing=v?(group.length>44?24:26):32;
    const cols=Array.from({length:Math.floor((w-20)/spacing)},(_,j)=>26+j*spacing)
      .filter(at=>Math.abs(at-u)>Math.max(59,pad.width*scale*.5+11)).sort((a,b)=>Math.abs(a-u)-Math.abs(b-u));
    const upper=cols.slice().sort((a,b)=>{
      const rank=x=>Math.abs(x-u)+(Math.abs(x-px(pads[level+1]?.x??-500))<60?w:0);
      return rank(a)-rank(b);
    });
    const n=Math.min(group.length,cols.length*2);
    for(let i=0;i<n;i++) {
      const player=group[i],high=i>=cols.length;
      const a=high?upper[i-cols.length]:cols[i],b=f-(high?41:0);
      const gear=scene.kits?.[seat(player)];
      if(seat(player)===scene.focus){
        const near=pads[level+1];
        const safe=cols.filter(z=>z>72&&z<w-72&&Math.abs(z-u)>164&&
          (!near||Math.abs(px(near.x)-z)>130)).sort((a1,b1)=>Math.abs(a1-a)-Math.abs(b1-a));
        const lx=safe[0]??Math.min(w-73,Math.max(73,a));
        const ly=f-(group.length>cols.length?84:46);
        label=p('M'+a+' '+(b-32)+'L'+lx+' '+ly,'none','#ffe08e',1.4)+
          g(lx,ly,r(-68,-15,136,21,'#11233bee',8)+nameplate(0,0,player.label,14,123,'middle'));
      }
      const coat=colours[player.number%colours.length];
      rails.push(g(a,b,(high?p('M-8 2V41M8 2V41M-8 5L8 39','none','#452b3a',2):'')+
        r(-spacing/2,0,spacing,6,'#562833')+r(-spacing/2,-1,spacing-1,3,'#e1fbff')+
        p('M-10 3L0 10L10 3','none','#483d58',2)+r(-10,1,3,4,'#da9d49')+r(7,1,3,4,'#da9d49')));
      const jump=scene.flights?.find(item=>item.number===player.number)?.arc;
      const motion=jump&&!jump.turn?`<animateMotion dur="1.18s" fill="freeze" path="M${px(jump.x)-a} ${jump.y*scale-b} Q${px(jump.controlX)-a} ${jump.controlY*scale-b} ${px(jump.endX)-a} ${jump.endY*scale-b} L0 0"/>`:'';
      bodies.push(`<g data-player="${seat(player)}">${motion}${g(a,b,
        g(0,0,climberSprite(coat),v?.42:.48)+r(-9,-12,18,12,'#102039',4)+
        t(0,-2,seat(player),10,'#fff','middle')+climbingKit(gear,8,-23,.81))}</g>`);
    }
    if(n){
      const low=Math.min(u,...cols.slice(0,n)),high=Math.max(u,...cols.slice(0,n));
      rails.unshift(p(`M${low} ${f+3}H${high}`,'none','#805044',3));
    }
    return g(u,f,(lit?r(-pad.width/2,-4,pad.width,5,'#93ffe5',3):'')+
      r(-15,10,30,24,'#192c48ed',6)+t(0,28,level||'S',16,lit?'#a3ffce':'#fff','middle')+
      (pad.checkpoint&&level?g(37,0,r(-2,-51,4,50,'#533549')+p('M0-52L33-46L24-39L31-30L0-34Z','#f64056')+star(12,-42,.63,'white')):''));
  }).join('');
  const a=attempt?.arc;
  const trace=animating&&a&&!a.turn?g(x,0,'<g stroke-dasharray="4 9">'+p(arcPath(a),'none',a.miss?'#ff896b':'#fff1b4',3)+'</g>',scale):'';
  const leadName=active>=0&&!lead.eliminated?`<g data-player="${seat(lead)}">${g(px(lead.x),lead.y*scale-84,
    r(-70,-16,140,23,'#13263ee6',9)+nameplate(0,1,'#'+seat(lead)+' '+lead.label,14,126,'middle')+
    climbingKit(scene.kits?.[seat(lead)],-74,-5,1.42))}</g>`:'';
  const follow={...scene,scroll:scene.scroll*scale,previousScroll:scene.previousScroll*scale};
  return '<defs><clipPath id="climb-view">'+r(0,0,w,cut,'#fff')+'</clipPath></defs><g clip-path="url(#climb-view)">'+
    g(0,y,track(follow,trace+tags+rails.join('')+bodies.join('')+leadName+label))+'</g>'+
    r(0,cut,w,h-cut,'#101f36f2')+r(0,cut-3,w,3,'#ff8666')+
    repeat(23,i=>p('M'+i*w/22+' '+(cut-3)+'l12 -7 -5 7Z','#ffa694'));
}
function mountainRange(scene) {
  const {viewport:{w,h,portrait:v}}=scene;
  const base=frostline(),defs=base.slice(0,base.indexOf('</defs>')+7);
  const k=v?1.89:1.52;
  const sun=v?h*.62:h*.34;
  return defs+'<defs>'+gradient('rcDawn','#112543','#283761','#8d6b92','#df8585','#ffa970','#bc7690')+
    glow('rcSunset','#ffa856',.9)+glow('rcRibbon','#52ddcf',.39)+'</defs>'+
    depth(1,r(-10,-10,w+20,h+20,paint('rcDawn'))+dust(171,h*.48,'#fffeea')+
      oval(w*.48,sun,w*.48,h*.47,paint('rcSunset'))+oval(w*.47,sun,212,187,paint('rcHalo'))+
      c(w*.47,sun,v?58:49,'#fff9de')+
      repeat(16,i=>g((i*131)%w,sun+80*Math.sin(7*i),oval(0,0,159,4+i%4,paint('rcFog')),.38+.06*i))+
      (v?repeat(3,q=>g(0,162+q*95,repeat(116,i=>g(i*8,-61*Math.sin(i*.041+q*2.6)+32*Math.sin(i*.10),
        oval(0,0,12,39+34*Math.sin(i*.31),paint('rcRibbon')))))):''))+
    '<g class="gm-flat">'+g(w/2-k*600,h-k*440,base.slice(defs.length).replace(/<rect x="-28"[^>]*\/>/,'').replaceAll('data-depth=','data-range='),k)+'</g>'+
    repeat(89,i=>'<g>'+c(i*97%w,i*163%h,.6+i%4*.37,'#fffdeebd')+
      '<animateTransform attributeName="transform" type="translate" values="0 0;9 24;0 0" dur="'+(3+i%7)+'s" repeatCount="indefinite"/></g>');
}

export function frostLabels(scene) {
  if(scene.viewport) return towerNames(scene);
  const {pads,players,attempt,animating}=scene,cast=climbCast(scene),main=cast.find(p=>p.main);
  const focus=scene.lost?scene.high:main.level,a=attempt?.arc,next=scene.lost?null:pads[focus+1],pad=pads[focus];
  const badges=pads.map(({x,y,width:w,checkpoint},i)=>{
    const target=!scene.lost&&i===focus+1,accent=i===focus?'#ffe386':target?'#99ffe3':'#bdedff';
    const body=g(x,y,
      (target?r(-w/2,-5,w,6,'#76ffd9',3):'')+
      p('M-18 16H18V42L0 50 -18 42Z','#112545',accent,2)+t(0,39,i||'S',21,accent,'middle')+
      (i&&checkpoint?g(w/2-7,0,r(-2,-69,5,66,'#442e4b')+c(0,-70,4,'#ffd37a')+
        p('M2 -68 Q22 -72 40 -61 L28 -53 35 -41 Q22 -42 2 -48Z',i===12?'#ffba47':'#ec4555','#9b3a4c',1.5)+
        star(16,-56,.94,'#fff')):''));
    return i===focus?pop('ledge',body):body;
  }).join('');
  const hint=scene.lost?'Climb over':main.eliminated?'Eliminated':next?'!'+next.move+' '+next.side:'Summit reached';
  const face=main.facing==='right'?'Right →':'← Left';
  const save=pads[main.checkpoint].y+scene.scroll>=440?'No save':main.checkpoint?'Flag '+main.checkpoint:'Base';
  const left=g(15,16,pane(0,0,236,205,'#122640f2','#9abacf')+
    t(16,29,'FROSTLINE   /   '+focus+' OF 12',17,'#acdcff')+
    nameplate(16,61,scene.lost?'No survivors':players.length?main.label:'Base camp',24,202)+
    t(16,92,scene.lost?'Top ledge '+scene.high:main.tries+(main.tries===1?' jump':' jumps')+' · '+save,18,'#d1eafb')+
    r(14,107,208,1,'#5f778e')+t(16,137,scene.lost?'Below the cutoff':'Facing '+face,19,main.coat)+
    r(12,150,212,42,'#0a1a30',10)+t(118,178,hint,22,'#99ffe3','middle')+
    (next&&!main.eliminated?g(0,214,pane(0,0,236,68,'#112641ee','#738aa3')+
      t(16,26,'NEXT LEDGE',16,'#bddeed')+
      t(16,53,Math.abs(next.x-pad.x)+' across · '+(pad.y-next.y)+' up',19,light)):''));
  // Keep the current climber pinned. Cycle companions with play, not with a
  // wall-clock timer that keeps going while the streamer has paused the race.
  const ranked=players.slice().sort((a,b)=>Number(a.eliminated)-Number(b.eliminated)||b.level-a.level||a.number-b.number);
  const pages=Math.max(1,Math.ceil((players.length-1)/23));
  const page=(Math.floor((scene.turn||0)/2)+pages-1)%pages;
  const group=pages===1||main.number<0?ranked.slice(page*23,page*23+24):[main,...ranked.filter(p=>p.number!==main.number).slice(page*23,(page+1)*23)];
  const compressed=pages>1||group.length>11,row=compressed?30:33,columns=compressed?2:1;
  const height=group.length?48+Math.ceil(group.length/columns)*row:111;
  const team=g(949,16,pane(0,0,236,height,'#122640f2','#9abacf')+
    t(16,28,'RACE ORDER',17,'#acdcff')+
    (pages>1?t(220,28,(page+1)+' / '+pages,16,light,'end'):'')+
    (group.length?group.map((person,k)=>{
      const compact=compressed?111:218;
      const colour=person.eliminated?'#b5b5cf':colours[person.number%colours.length];
      return g(9+compact*(k%columns),51+Math.floor(k/columns)*row,
        (person.number===main.number?r(0,-14,compact-3,28,'#49749380',8):'')+
        c(13,0,10,colour)+r(8,-5,14,9,'#18324a',5)+c(12,0,1.45,light)+c(18,0,1.45,light)+
        nameplate(30,6,compressed?short(person.label,5):person.label,compressed?14:18,compact-65)+
        t(compact-8,6,person.spectator?'VIEW':person.eliminated?'OUT':person.level,
          compressed?13:17,person.eliminated&&!person.spectator?'#ff958a':colour,'end'));
    }).join(''):t(16,62,'Join with !join',20,light)+t(16,90,'Then type !hop',18,'#a6efdc')));
  const callout=main.eliminated?'':g(pad.x,pad.y,
    '<g>'+(animating&&a&&!a.turn?'<animate attributeName="opacity" values="0;0;1" keyTimes="0;.84;1" dur="1.15s" fill="freeze"/>':'')+
    r(-83,-118,166,29,'#10243fef',12)+nameplate(0,-97,main.label,18,151,'middle')+'</g>');
  const trace=a&&!a.turn&&animating?'<g stroke-dasharray="4 10" stroke-linecap="round">'+p(arcPath(a),'none',a.miss?'#ed5b54':'#fff3ab',4)+'</g>':'';
  const cutoff=r(0,436,1200,4,'#ff8067')+
    repeat(23,i=>p('M'+(i*56)+' 436l13 -7 -5 7Z','#ffa694'));
  const info=scene.lost?'No survivors':scene.closed?
    (scene.alive+' alive · Base closed'):'Stay above the red line';
  const banner=g(16,374,r(0,0,236,45,'#231c32ee',12)+t(118,29,info,17,'#ffc7ac','middle'));
  return track(scene,trace+badges+callout)+'<g class="gm-tower-sides">'+left+team+banner+'</g>'+cutoff;
}
function climber(scene) {
  const {pads,attempt,animating}=scene,a=attempt?.arc;
  const terrain=pads.map(({x,y,width:w})=>g(x,y,
    '<g transform="scale('+w/100+' 1)">'+
    p('M-49 0H50L35 41 12 55 0 72 -17 48 -38 40Z',paint('rcStone'),'#152c48',2)+
    p('M-47 8L-37 38 -28 33 -17 49 -27 16Z','#99b9cc')+
    p('M-50 6Q-46 17 -35 16L-30 37 -24 16 -7 21 2 14 12 28 19 16 31 39 35 18Q54 15 49 6Z',paint('rcIce'))+
    p('M-51 6Q-53 0 -47 -2L-21 -5 -2 -3Q16 -7 48 -3Q55 2 49 7Q44 10 36 8Q28 14 19 9Q0 15 -15 8Q-35 12 -51 6Z','#fffcf1')+'</g>')).join('');
  const hikers=climbCast(scene).filter(o=>o.visible&&(!scene.viewport||o.main)).sort((a,b)=>Number(a.main)-Number(b.main)).map(person=>{
    const hero='<g transform="scale('+(person.facing==='left'?-1:1)+' 1)">'+climberSprite(person.coat)+'</g>';
    if(person.main&&animating&&a&&!a.turn){
      const d=arcPath(a)+'L'+person.x+' '+person.y;
      return '<g>'+hero+'<animateMotion path="'+d+'" dur="1.15s" fill="freeze"/></g>';
    }
    return g(person.x,person.y-2,hero,scene.viewport?.78:person.main?1.24:.75);
  }).join('');
  if(scene.viewport){
    const {x,y,scale}=climbView(scene);
    return mountainRange(scene)+g(x,y,track(scene,routeLine(pads)),scale)+
      '<g class="gm-flat">'+g(x,y,track(scene,terrain+hikers),scale)+towerNames(scene)+'</g>';
  }
  return frostline()+track(scene,routeLine(pads))+
    repeat(24,i=>'<g>'+c((i*73)%1198,(i*179)%420,.7+i%3*.5,'#fffdeea0')+
      '<animateTransform attributeName="transform" type="translate" values="0 0;12 16;0 0" dur="'+(4+i%5)+'s" repeatCount="indefinite"/></g>')+
    '<g class="gm-flat">'+track(scene,terrain+hikers)+frostLabels(scene)+'</g>';
}

const paper='#fff4d8', teal='#155e63', ink='#253743';
function shoreDesk() {
  const shell=(x,y,k,a)=>g(x,y,turn(a,oval(2,3,28,27,'#48292144')+
    p('M-8 25Q-38 -5 -24 -13Q-21 -23 -12 -20Q0 -35 12 -20Q23 -23 24 -12Q38 -4 8 25Z',paint('nnShell'),'#9e694c',1.7)+
    repeat(7,i=>p('M0 22Q'+(i-3)*7+' 0 '+(i-3)*7+' '+(-22+Math.abs(i-3)*4),'none','#c76c5c99',2))+
    p('M-11 21Q0 17 11 21L8 27H-8Z','#fff0cc')),k);
  const sprig=(x,y,k,a)=>g(x,y,turn(a,
    p('M0 0Q5 -65 42 -121','none','#688347',4)+repeat(8,i=>g(i*4,-i*12-11,turn(i%2?63:-52,
       p('M0 0Q-16 -26 0 -48Q22 -20 0 0',paint('nnLeaf'),'#24564b',1)+p('M0 0V-39Q13 -13 0 0','#fef5a941'))))),k);
  return '<defs>'+gradient('nnSea','#0b646f','#219b9c','#9cded2','#fff1b5')+
    gradient('nnWood','#d68c53','#b36c42','#8e553f')+gradient('nnLeaf','#c6df72','#458c59','#256759')+
    gradient('nnPage','#fffce6','#fff4d5','#f3dfa9')+gradient('nnShell','#fffae2','#f8bb8c','#eb8270')+
    gradient('nnBoard','#175568','#093f48','#102f39')+gradient('nnGem','#b8fff1','#53e4c6','#18afae','#0d8999')+
    gradient('nnTile','#fffbea','#e8e4ce','#c6ccba')+gradient('nnGold','#ffef81','#ffbb47','#e08426')+
    glow('nnShade','#2c2426',.58)+'</defs>'+
    depth(1,sky('nnSea')+repeat(53,i=>oval((i*79)%1213,(i*23)%161,i%5*9+7,i%3*.8+1,'#fffbd770')))+
    depth(2,p('M-30 42L39 22 79 26 96 18 148 51 205 68 230 87H-30ZM960 96L997 77 1023 78 1097 44 1128 52 1177 18 1234 16V110Z','#2d7b72')+
      repeat(15,i=>pine(i<8?i*17:1079+(i-8)*20,13+i%4*8,.4,'#256362','#659a66'))+
      repeat(34,i=>star((i*113)%1210,57+(i*19)%90,.25+.09*(i%5),'#fdf9ce')))+
    depth(3,repeat(5,i=>g(-31,83+i*84,
      r(0,0,1263,87,'#553e36')+r(0,2,1263,80,paint('nnWood'),4)+r(0,2,1263,4,'#ffca7e8a')+
      repeat(8,j=>p('M0 '+(9+j*9)+'q88 '+(i+j)+' 190 0t290 0t305 0t190 0t370 0','none',j%2?'#642e2526':'#fed5922d',2))+
      repeat(3,j=>oval(50+j*492+i*37,29+i*9,37,5,'#6f361e4d')))))+
    depth(4,sprig(-18,154,1.33,14)+sprig(1154,157,1.47,-24)+sprig(1147,157,1.3,4)+
      oval(207,274,260,241,paint('nnShade'))+oval(987,269,289,236,paint('nnShade'))+
      shell(41,403,1.6,34)+shell(1171,400,1.4,-48)+shell(93,424,.82,44)+
      g(120,419,turn(-9,r(0,0,190,13,'#ab4e31',4)+r(0,1,184,6,'#fbb859',3)+p('M190 0L215 6 190 13Z','#fdebbe')+p('M208 4L215 6 208 9Z',ink))));
}
function nonogram(s) {
  const {clues,cells,last,complete,title,collection}=s;
  const board=repeat(5,i=>{
    const x=452+i*61,y=107+i*61;
    return r(x,48,58,49,complete[5+i]?'#a6edc1':paper,10)+t(x+29,81,clues[5+i],22,ink,'middle')+
      t(x+29,36,'ABCDE'[i],24,light,'middle',800)+r(377,y,65,58,complete[i]?'#a6edc1':paper,10)+
      t(409,y+37,clues[i],22,ink,'middle')+t(352,y+37,i+1,24,light,'middle')+
      repeat(5,j=>{
        const id=i*5+j,cell=cells[id];
        const tile=g(452+j*61,y,
          r(0,1,58,58,'#06212d',8)+r(0,0,58,57,paint(cell===1?(title?'nnGold':'nnGem'):'nnTile'),8)+
          (cell===1?p('M4 6Q8 0 17 2H55L47 10H11L7 44Z','#ffffff66')+p('M4 48L13 43 43 43 51 14 54 47 49 52 10 52Z','#064f732b')+
            star(14,15,.56,'#ffffffda'):
          cell===-1?p('M17 17l24 24m0 -24L17 41','none','#617776',5):c(29,29,2,'#bfb8ac'))+
          (id===last?'<rect x="1" y="1" width="56" height="56" stroke="#fc6843" stroke-width="5" rx="8" fill="none"/>':''));
        return id===last?pop('cell',tile):tile;
      });
  });
  const album=collection.slice(-3);
  if(s.viewport) {
    const {w,h,portrait:v}=s.viewport,k=v?1.88:1.34;
    const backdrop=shoreDesk();
    return backdrop.slice(0,backdrop.indexOf('</defs>')+7)+r(0,0,w,h,'#0e1429')+
      g(w/2-k*550,h/2-k*218,pane(311,3,479,432,paint('nnBoard'),'#efcd83')+board,k)+artists(s);
  }
  return shoreDesk()+
    pane(311,3,479,432,paint('nnBoard'),'#efcd83')+
    r(447,102,311,311,'#0b2631',12)+board+
    repeat(4,i=>g(i%2?776:325,i<2?19:418,c(0,0,5,'#cfa85e')+p('M-2 2L2 -2','none','#705645',1.5)))+
    g(22,62,turn(-4,r(0,0,262,312,'#ead09a',9)))+
    g(24,54,r(0,6,262,316,'#65433766',12)+r(0,0,262,316,paint('nnPage'),12)+repeat(9,i=>r(13,47+i*30,236,1,'#63877a32'))+
      r(75,-10,114,26,'#eeb65b',5)+r(79,-8,106,7,'#fff4b976',3)+c(132,3,8,'#aa493e')+c(131,1,6,'#f9775c')+
      t(22,57,'Pattern guide',29,ink)+
      t(22,99,'3  =  three in a row',23,teal)+
      repeat(5,i=>r(23+i*44,116,40,39,i===0||i===4?'#d6d1bf':teal,6))+
      t(22,194,'1  1  =  leave a gap',23,teal)+
      repeat(5,i=>r(23+i*44,209,40,39,i===1||i===3?teal:'#d6d1bf',6))+
      p('M124 222l14 14m0 -14l-14 14','none','#948d7d',4)+
      t(22,288,'0  =  keep it empty',22,ink))+
    pane(807,23,377,393,paint('nnBoard'),'#d9b470')+
    g(823,35,p('M0 42H342M0 343H342','none','#e1c4876e',2)+
      repeat(3,i=>star(273+25*i,21,i===1?1.28:.69,'#fce894'))+t(0,34,title?'Picture found':'Field journal',33,light)+
      r(0,58,344,94,'#0f383f',16)+
      t(18,96,last<0?'First move':('ABCDE'[last%5]+(1+Math.floor(last/5))+'  ·  '+(cells[last]===1?'Painted':cells[last]===-1?'Marked':'Cleared')),25,'#84e4cf')+
      t(18,132,title|| (last<0?'Look for a 5 or a 0':complete.filter(Boolean).length+' matching lines'),24,paper)+
      t(0,202,'Discovered pictures',23,paper)+
      repeat(3,i=>g(i*115,224,r(0,5,106,102,'#1a5657',10)+r(0,0,106,102,paint('nnPage'),10)+
        r(11,10,84,58,album[i]?paint('nnGold'):'#dad5bd',5)+
        (album[i]?star(53,39,2,teal):t(53,51,'?',33,'#949785','middle'))+
        t(53,91,album[i]||'Hidden',16,ink,'middle')))+
      t(0,364,'A–E across  •  1–5 down',22,'#edf8dc'))+
    (title?repeat(11,i=>star(356+(i*81)%421,24+(i*271)%401,1.3,'#fff19f')):'');
}

function watchtower(x,y,k) {
  return g(x,y,
    p('M-26 0H26L30 156H-32Z',paint('wbTower'))+
    p('M-26 0H-8L-11 156H-32Z','#ab80b33d')+
    p('M-34 1L-19 -12 0 -76 17 -14 34 1Z','#221c44')+
    p('M-32 0L-17 -13 0 -76 -7 -10Z','#615483')+
    p('M0 -73V-100','none','#2a2249',3)+p('M1 -100Q15 -104 30 -93L24 -85 35 -79 1 -85Z','#b05079')+
    repeat(6,i=>g(-16+i%3*15,16+Math.floor(i/3)*36,
      r(-4,0,7,16,i%3?'#ffca78':'#171834',4)+oval(1,6,17,21,paint('wbAmber'))))+
    repeat(3,i=>r(-31,5+i*41,62,4,'#171735',2)),k);
}
function vigil() {
  return '<defs>'+gradient('wbSky','#171939','#463270','#a65d92','#fe9872','#f4ab71')+
    gradient('wbFloor','#794a73','#413666','#231a3f')+
    gradient('wbTower','#443167','#291e4d','#151730')+gradient('wbHud','#33284d','#16132e')+
    gradient('wbMoon','#ffffeb','#ffdeb4','#ffbb91')+gradient('wbDisc','#672f65','#2c1b42')+
    gradient('wbTileA','#846eaa','#655c8d','#534a78')+gradient('wbTileB','#62558e','#494176','#433963')+
    gradient('wbMetal','#fff5bd','#fac578','#b87049')+gradient('wbBlade','#eeffff','#96d6ed','#4161a6')+
    gradient('wbHero0','#d6ffff','#66dbd5','#297197')+gradient('wbHero1','#fff7be','#ffc452','#ad4c49')+
    gradient('wbHero2','#ffe4fe','#cf8df4','#6754b1')+
    gradient('wbKing','#ff9f81','#e84b75','#891c53')+gradient('wbImp','#ffe076','#fa6f4e','#9a2345')+
    gradient('wbOwl','#f6caff','#b684fd','#5647b6')+gradient('wbMoss','#f2f997','#8fbf57','#38665a')+
    glow('wbPink','#ffaf92',.6)+glow('wbAura','#ff6b93',.7)+glow('wbAmber','#ffb54e',.39)+
    glow('wbShadow','#10091f',.87)+'</defs>'+
    depth(1,sky('wbSky')+dust(97,147,'#fff1c8')+
      oval(653,80,266,198,paint('wbPink'))+c(653,80,78,'#ffe8c61c')+c(653,80,62,'#ffeabd34')+
      c(653,80,55,paint('wbMoon'))+c(629,62,12,'#e5b09b46')+c(671,53,8,'#d7928b2c')+
      repeat(8,i=>g(i*166-50,42+i*17%63,p('M-97 6Q-55 0 -18 1Q5 -11 23 -2Q38 -5 65 2L119 6Z','#ffc5c352'),1.25)))+
    depth(2,p('M-41 113L85 57 125 62 222 27 296 101 353 79 471 139 544 87 637 123 757 46 791 52 836 83 971 43 1133 55 1250 13V320H-41Z','#573c76')+
      p('M637 123L757 46 723 88 741 86 711 118 760 97 691 139ZM353 79L316 114 320 101 270 127Z','#bf749a')+
      watchtower(526,84,.69)+watchtower(563,98,.46)+watchtower(350,110,.6)+watchtower(1137,56,.65)+watchtower(1005,88,.85)+
      p('M354 94L497 78 544 98V151H354Z','#362656')+
      repeat(8,i=>r(356+i*15,108,5,11,'#ffd383',3)))+
    depth(3,repeat(45,i=>pine(-30+i*29,99+(i*41)%28,.46+i%3*.12,'#30224a','#56346a'))+
      p('M-32 141Q283 155 605 137T1232 126V453H-32Z',paint('wbFloor'))+
      oval(660,156,555,76,paint('wbPink'))+
      repeat(12,i=>p('M'+(i*115-31)+' 145L'+(i*260-798)+' 462','none','#301b443b',2))+
      repeat(9,i=>r(-31,154+6*i+i*i*3,1262,2,'#d789bc25')))+
    depth(4,repeat(13,i=>g(i*103-25,127+(i*7)%12,
      r(-22,0,45,22,'#261b41',3)+r(-25,-4,51,8,'#56315d',2)+r(-23,-4,47,2,'#bc7085')))+
      [19,590,1174].map(x=>g(x,149,
        r(-9,-37,18,41,paint('wbTower'),3)+p('M-7 -28L-16 -44H16L7 -28Z','#352347','#db9490',2)+
        oval(0,-55,55,55,paint('wbPink'))+
        p('M-9 -45Q-17 -55 -8 -67L-6 -57Q4 -70 0 -84Q17 -69 8 -56L13 -60Q16 -47 8 -44Z','#ff854e')+
        p('M-7 -44Q0 -51 -3 -69Q10 -56 6 -44Z','#fff699'))).join(''))+
    depth(5,oval(330,274,434,169,paint('wbShadow'))+oval(909,323,300,111,paint('wbShadow'))+
      repeat(18,i=>pine(-40+i*78,389+i%5*12,.74,'#14122d','#3f2851')));
}

function soldier(type,elite) {
  const coat=paint('wbHero'+type);
  const helmet=type===0?p('M-20 -43V-58Q-14 -77 5 -75Q23 -73 23 -52H-5L-7 -37Z',coat)+
      p('M-20 -58L-27 -72 1 -68 -4 -58Z','#a6fafa')+p('M-4 -73Q-6 -92 -25 -83Q-37 -80 -39 -57Q-24 -80 -9 -65Z','#ca4255','#541f45',2)+p('M-17 -55H23L18 -51H-17Z',paint('wbMetal')):
    type===1?p('M-21 -43Q-30 -64 -8 -76L-14 -90 14 -73 23 -54Q1 -68 -11 -34Z',coat):
      p('M-32 -53L-13 -64 9 -95 19 -68 29 -54Z',coat)+r(-8,-67,23,7,light,3)+star(-4,-61,.72,'#9652b4');
  const gear=type===0?p('M-18 -32l20 -8 14 6 -2 19L1 -2 -15 -14Z','#256577',light,3)+p('M0 -35V-6L-12 -17 -14 -30Z','#3898aa')+star(0,-22,.99,'#fcdb69'):
    type===1?p('M20 -51Q53 -34 20 -6Z','none','#def5ff',3)+p('M0 -30H45l-7 -4v8L45 -30','none','#ffd67f',3):
      p('M25 -7V-44','none',light,5)+c(25,-47,10,'#56d2a5')+p('M25 -54v14M18 -47h14','none','#fff',4);
  return p('M-13 -35Q-20 -20 -34 -16L-9 -9L13 -20 8 -34Z',coat)+
    r(-14,-11,12,12,dark,4)+r(5,-11,12,12,dark,4)+r(-14,-39,27,28,coat,7)+
    r(-17,-63,38,30,'#19132c',10)+r(-16,-36,33,6,paint('wbMetal'),3)+c(6,-48,2.6,light)+c(15,-48,2.6,light)+helmet+p('M-19 -47L-4 -40 -17 -38 -25 -23 -29 -30Z',coat)+gear+
    (elite?star(-10,-91,1.65,'#fffca0'):'');
}

function titan(foe) {
  const king=foe.name==='Thorn king',fly=foe.style!=='front';
  const hue=paint(king?'wbKing':fly?'wbOwl':foe.name==='Moss brute'?'wbMoss':'wbImp');
  const mirror=shape=>shape+'<g transform="scale(-1 1)">'+shape+'</g>';
  if (foe.name==='Mist wisp') {
    return oval(0,-98,153,126,paint('wbAura'))+
      repeat(4,i=>g(-106+63*i,-74-i%2*86,c(0,0,13,paint('wbOwl'))+star(-2,-2,.82,light)))+
      p('M-53 -31C-21 -43 -98 -72 -57 -137Q-57 -110 -43 -111Q-32 -160 -1 -184Q-4 -142 11 -142Q33 -143 31 -167C101 -98 32 -94 74 -61Q52 -59 43 -68Q19 -28 67 -22Q31 -2 9 -30Q-27 -55 -53 -31Z',hue,'#ffc7fd',3)+
      p('M-44 -111Q-12 -92 33 -121Q42 -78 17 -74Q-10 -65 -31 -82Z','#321943')+
      p('M-35 -103L-18 -96 -21 -83 -30 -91ZM-2 -95L21 -105Q19 -87 -1 -84Z','#f3edff')+
      star(-3,-57,1.6,'#ffc5fb')+star(40,-118,.94,light);
  }
  if (foe.name==='Dusk owl') {
    return mirror(p('M8 -89Q78 -183 162 -173Q144 -145 103 -128Q125 -134 137 -131Q109 -82 64 -79L94 -71Q68 -47 19 -52Z',hue,'#291942',3)+
      p('M56 -112L134 -161 91 -123 117 -123 74 -96 82 -94 50 -82Z','#fdd9f9'))+
      oval(0,-82,55,69,paint('wbTower'))+
      mirror(p('M5 -126L68 -176Q54 -132 60 -103Q59 -76 16 -56L0 -38 -5 -111Z',hue,'#2e2244',3)+
        p('M3 -107L45 -128 59 -137 48 -112Q47 -73 15 -85Z','#272039')+
        c(26,-103,13,paint('wbMetal'))+c(26,-105,7,'#2c1844')+c(23,-108,3,light)+
        p('M5 -42L17 -52 30 -39 28 -16 17 -27 9 -20Z',paint('wbMetal')))+
      p('M-12 -86L0 -93 12 -86 0 -64Z',paint('wbMetal'),'#382345',2)+star(0,-127,1.42,'#ffdfaf');
  }
  if (foe.name==='Cinder imp') {
    return g(-4,-6,p('M29 -38C81 -10 111 -56 86 -85','none','#451637',15)+
      p('M29 -38C81 -10 111 -56 86 -85','none','#fd7752',9)+
      p('M83 -68Q62 -86 84 -109Q96 -119 91 -147Q132 -119 110 -89Q106 -65 83 -68Z',hue,'#66213b',3)+
      p('M88 -73Q74 -86 99 -113Q109 -87 88 -73','#fff3ae')+
      r(-40,-28,29,26,'#362443',10)+r(12,-28,29,26,'#362443',10)+
      oval(0,-52,47,41,hue)+oval(0,-45,27,24,'#95233b')+star(-1,-45,1.6,'#ffd166')+
      mirror(p('M19 -129Q65 -143 89 -177Q87 -141 55 -101Z',paint('wbMetal'),'#411931',3)+
        p('M39 -83Q74 -70 62 -40L47 -43 34 -56Z',hue,'#451637',3))+
      p('M-56 -78Q-78 -136 -24 -145L-44 -174 -12 -158 -13 -185Q14 -177 22 -143Q64 -144 66 -84Q17 -43 -56 -78Z',hue,'#471735',3)+
      p('M-55 -121L-19 -108 21 -128 38 -89Q13 -70 -39 -85Z','#34162d')+
      p('M-50 -111L-31 -102 -40 -93ZM-12 -100L14 -115 7 -96 -10 -93Z','#ffeb84')+
      p('M-34 -85L-20 -62 -18 -82 6 -84 -1 -65 -6 -82Z',light)+
      p('M-54 -124Q-45 -147 -11 -139L-28 -153 -11 -143 -5 -169Q3 -156 4 -135Z','#ffec9666'),.93);
  }
  const half=flip=>g(0,0,'<g transform="scale('+flip+' 1)">'+
    r(48,-91,47,78,'#412747',20)+p('M51 -93l32 -24 23 30 -9 28 -44 -5Z',hue,'#201733',3)+
    p('M62 -96L82 -110 96 -89 79 -100Z','#fff0cd91')+
    r(51,-44,47,37,hue,13)+p('M62 -6V-21M75 -6V-21M88 -6V-21','none','#401c3b7d',3)+
    (king?p('M12 -123L79 -183 70 -129 57 -101Z',hue,'#231c39',3)+p('M53 -138L72 -168 65 -138Z','#ffdaa6'):
      p('M27 -120L61 -153 55 -181 72 -163 91 -177 79 -146 110 -143 91 -132 71 -135 52 -101Z','#7a453b','#2f2635',3)+
      p('M66 -148Q80 -187 115 -179Q103 -154 66 -148M54 -154Q22 -153 23 -183Q48 -178 54 -154',hue))+
    '</g>');
  return half(1)+half(-1)+r(-49,-43,35,42,'#181934',10)+r(14,-43,35,42,'#181934',10)+
    p('M-47 -104L48 -104 60 -46 0 -16 -60 -46Z',hue,dark,7)+
    p('M-51 -127L-13 -146 50 -130 63 -102 36 -68 0 -58 -58 -87Z',hue,'#271c39',6)+
    p('M-51 -127L-13 -146 50 -130 20 -129 -14 -137 -49 -116Z','#fff1cb91')+p('M-57 -114L-28 -97 8 -112 33 -99 22 -76 -37 -83Z','#20162a')+
    oval(-22,-96,58,25,paint('wbAmber'))+p('M-51 -106l15 8 -7 9 -8 -9ZM-22 -94l24 -11 -5 15 -17 4Z','#ffec86')+
    p('M-39 -83L-25 -51 -19 -80 9 -77 -1 -54 -10 -78Z',light)+star(1,-46,1.65,'#eedfe0')+
    (king?p('M-55 -132L-66 -177 -28 -157 -9 -196 10 -152 44 -181 31 -138Z',paint('wbMetal'),'#271c39',3)+star(-10,-161,1.1,'#fff8bc'):'');
}

import {crowd} from './cast.js';

// Keep the 3D models, the fallback silhouettes and all labels on the same board.
export function chessBoard(s) {
  const {w,h,portrait}=s.viewport||{w:1200,h:440};
  const cell=portrait?100:h<500?55:81;
  const dy=portrait?101:cell*.79;
  const mid=w/2,cy=h/2;
  const at=(col,row)=>[mid+(col-3.5)*cell,cy+(row-3.5)*dy];
  const slots=s.units.map(({column,row,type},i)=>{
    const [left,top]=at(column??(i+2),row??(4+type));
    return {left,top};
  });
  const [bx,by]=at(3.5,1.92);
  // Fold the stands across the short axis. Late joiners fill both ends evenly.
  const rows=Math.max(13,Math.ceil((s.crew?.length||0)/4));
  const seats=Array.from({length:rows*4},(_,i)=>{
    const side=i%2?1:-1,rank=Math.floor(i/2)%2;
    const n=(Math.floor(i/4)-(rows-1)/2)/rows;
    return portrait?[mid+800*n,cy+side*(512+rank*90),Math.min(1.45,22/rows)]:
      [mid+side*(429+rank*79),cy+(h-156)*n-8,Math.min(1.1,(h-156)/rows/37)];
  });
  return {w,h,portrait,mid,cy,cell,dy,at,bx,by,slots,seats};
}

export function chessLabels(s) {
  const {units,foe,style,battle,animating,cards,win}=s;
  const {w,h,mid,slots,seats,portrait,cy,dy,cell}=chessBoard(s);
  const frames=battle?.turns||[],step=.68,small=h<500;
  const meter=(x,y,width,n,max,color)=>r(x,y,width,8,'#0a1528',4)+r(x+2,y+2,(width-4)*Math.min(1,n/max),4,color,2);
  const deckY=small?h-33:portrait?h-160:h-82;
  const header=small?4:portrait?cy-4*dy-64:44;
  const box=(x,y,width,height,color)=>r(x-1,y-1,width+2,height+2,color,10)+r(x,y,width,height,'#0c172bef',9);
  function read(turn,i) {
    const hp=turn?.hp??foe.hp;
    return g(mid,header,box(-193,0,386,35,'#cf6c86')+
      t(-180,20,foe.name,16,'#fff4d3')+t(4,20,style+' · '+foe.attack,15,'#ffb7c5','middle')+
      t(180,20,hp+' HP',16,'#fff4d3','end')+meter(-182,24,364,hp,foe.hp,'#ff7094'))+
      slots.map(({left,top},j)=>{
        const hp=turn?.team[j]??units[j].max;
        return hp?meter(left-26,top+12,52,hp,units[j].max,'#5ff2d7'):'';
      }).join('')+
      (turn?g(mid,deckY,box(-282,0,564,32,'#9aafa4')+
        t(-268,22,'Volley '+(i+1)+' / '+frames.length+'     ·     '+turn.strike+' damage     ·     '+turn.restore+' restored     ·     '+battle.shield+' shield',16)+
        t(268,22,hp===0?(win?'VICTORY':'CLEARED'):i===frames.length-1?'DEFEAT':'FIGHT',16,'#ffd898','end')):'');
  }
  const workshops=(s.stations||[]).map(({cmd,workers,boost},i)=>{
    const tint=i?'#75f7ff':'#ffc264';
    const icon=i?p('M-22 -29Q-6-31 0-38Q6-31 22-29Q23-7 0 9Q-23-7-22-29Z','#324660',tint,3)+
      p('M0-33 L0 3Q19-10 18-25Z','#67ccdb')+p('M0-22L-7-14 0-6 7-14Z','#ffe9bf'):
      p('M-26-19H23Q19-7 7-8L5 2H13V8H-15V2H-8L-11-8Q-22-9-26-19Z','#614856',tint,2)+
      p('M2-33L19-14','none','#c7895e',6)+p('M-10-31L3-44 13-34 0-21Z','#dfc4b9','#3d2e46',2);
    return g(mid+(i?1:-1)*cell*2.85,cy-dy*1.59,
      oval(0,4,42,18,'#152239')+oval(0,2,40,16,tint)+oval(0,1,36,13,'#243554')+
      (boost?`<ellipse cy="-12" rx="40" ry="38" fill="${tint}" opacity=".26"><animate attributeName="opacity" values=".2;.5;.2" dur="2s" repeatCount="indefinite"/></ellipse>`:'')+
      icon+box(-52,20,104,36,tint)+t(0,36,cmd+' +'+boost,15,tint,'middle')+
      t(0,50,workers.length+(i?' · shield':' · opener'),12,'white','middle'),
      portrait?1.37:small?.74:1);
  }).join('');
  const badges=(s.crew||[]).map((player,n)=>{
    const job=s.stations?.findIndex(o=>o.workers.includes(player.number))??-1;
    if(job<0)return '';
    const [x,y,k]=seats[n];
    return g(x,y,p('M9-20L15-27 21-20 15-14Z',job?'#85ffed':'#ffd581','#14223a',1.3),k);
  }).join('');
  const active=s.crew?.findIndex(m=>m.number===s.focus)??-1;
  const supporter=s.crew?.[active];
  const spot=supporter?g(seats[active][0],seats[active][1],
    oval(0,0,16,6,'#ffdc68')+oval(0,0,13,4,'#855e2b'),seats[active][2]):'';
  return workshops+spot+crowd({...s,focus:null},(_,i)=>seats[i],'knight')+badges+
    (supporter?g(portrait?mid:129,portrait?98:h-66,box(-79,-10,158,21,'#f8c96e')+
      t(0,5,supporter.number+' · '+String(supporter.name||supporter.label||'').slice(0,13),13,'#ffe9a7','middle')):'')+
    (battle?'':cards.map(({name,hp,attack},i)=>{
      const color=['#5feded','#ffba4b','#dd9aff'][i];
      return g(mid-348+i*235,deckY,box(0,0,226,32,color)+t(10,22,name,16,color)+
        t(217,22,hp+' HP  /  '+attack+' ATK'+(i===2?'  +3 ♥':''),15,'#eaf1f7','end'));
    }).join(''))+
    (battle&&animating?frames.map((frame,i)=>
      '<g visibility="'+(i?'hidden':'visible')+'">'+
      (i?'<set attributeName="visibility" to="visible" begin="'+(i*step)+'s" fill="freeze"/>':'')+
      (i<frames.length-1?'<set attributeName="visibility" to="hidden" begin="'+((i+1)*step)+'s" fill="freeze"/>':'')+
      read(frame,i)+'</g>').join(''):read(frames.at(-1),frames.length-1));
}

function battler(s) {
  const {w,h,cell,dy,slots,bx,by,at,seats}=chessBoard(s);
  const frames=s.battle?.turns||[],k=cell/85;
  const onStage=(shape,hp)=>!s.animating&&!hp?'':'<g>'+shape+
    (s.animating&&!hp?'<set attributeName="visibility" to="hidden" begin="'+(.68*frames.length)+'s" fill="freeze"/>':'')+'</g>';
  return '<g transform="scale('+w/1200+' '+h/440+')">'+vigil()+'</g>'+
    repeat(8,j=>repeat(8,i=>{
      const [x,y]=at(i,j);
      return g(x,y,r(-cell/2,-dy/2,cell,dy,'#1f2537',4)+r(2-cell/2,2-dy/2,cell-4,dy-4,paint((j+i)%2?'wbTileA':'wbTileB'),4)+
        p('M-14 -8L0 -16 14 -8 0 0Z','#e0bdce28'));
    }))+seats.map(([x,y,k])=>g(x,y,oval(0,0,16,7,'#48415e'),k)).join('')+
    g(bx,by,oval(0,0,111,58,paint('wbMetal'))+oval(0,0,108,55,paint('wbDisc'))+
      onStage(g(0,0,titan(s.foe),.47),frames.at(-1)?.hp??1),k)+
    slots.map(({left,top},i)=>g(left,top,onStage(
      oval(0,1,31,10,'#1f183777')+g(0,0,soldier(s.units[i].type,s.units[i].elite),s.units[i].elite?.89:.72)+
      (s.animating?repeat(frames.length,j=>'<animateTransform attributeName="transform" type="translate" values="0 0;0 -18;0 0" dur=".38s" begin="'+(j*.68)+'s"/>'):''),frames.at(-1)?.team[i]??1),k)).join('')+
    chessLabels(s);
}
export const scenes={climber,battler,nonogram};
