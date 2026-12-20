import {crowd} from './cast.js';
import {html} from '../ui.js';

export const cards={
  habitat:['Who Lives Here?','Puzzle','Three tracks at the pond point to a new visitor. Build its perfect home.','#b8ed99','Rangers','Follow the tracks in order. Undo is free. Only calling dusk spends a sunset.',5],
  post:['The Neighbourhood Post','Puzzle','Restore a quiet street with three gifts and collect an invitation.','#ffbc95','Posties','Read the letters before delivering. A returned parcel rules out that address.',5],
  cart:['The Last Grain Cart','Strategy','Race the raiders to bring five sacks through the gates for three nights.','#ffcf83','Wardens','A barn starts with a sack. With a tower, opening a fourth cart risks three sacks.',5],
  lift:['Lantern Lift','Rescue','Rescue seven villagers before the rising mist swallows four branches.','#ffd88d','Lamp crew','Pick the ladder on a single-seat floor. Spend its beacon on both paths next.',5],
  orchard:['Orchard Apprentices','Cosy','Teach Pip and Moss to fill the market crate in seven shifts.','#d0ec8d','Growers','Teach Pip to sort and Moss to pack, then pick. Each helper acts once per shift.',5],
  merchant:['Dungeon Merchant Tycoon','Trade','Supply four expeditions. Finish with three relics and twelve gold.','#eca8fa','Traders','Match the hazard and check their purse. A loan pays four if the party succeeds.',5]
};

const ink='#172439',cream='#fff5d7',gold='#ffd377',mint='#95f1c4',red='#eb6448';
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const g=(x,y,v,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${v}</g>`;
const d=(n,v)=>`<g data-depth="${n}">${v}</g>`;
const r=(x,y,w,h,c,b=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${b}" fill="${c}"/>`;
const e=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const o=(x,y,a,c)=>e(x,y,a,a,c);
const p=(path,c,w=0)=>`<path d="${path}" fill="${w?'none':c}" stroke="${w?c:'none'}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const txt=(x,y,msg,z=24,c=cream)=>`<text text-anchor="middle" x="${x}" y="${y}" font-family="Segoe UI,sans-serif" font-size="${z}" font-weight="750" fill="${c}">${html(msg)}</text>`;
const box=(x,y,w,h,c=ink)=>r(x-w/2,y-h/2+4,w,h,'#14112252',16)+r(x-w/2,y-h/2,w,h,c,16)+r(x-w/2+7,y-h/2+1,w-14,3,'#ffffff35',2);
const tag=(x,y,w,msg,c=cream,z=24)=>box(x,y,w,44)+txt(x,y+8,msg,z,c);
const shadow=(x,y,l)=>e(x,y,l,l*.22,'#1e173843')+e(x,y,l*.72,l*.13,'#1e17385b');
const hover=(v,h=4,t=2.4)=>`<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -${h};0 0" dur="${t}s" repeatCount="indefinite"/>${v}</g>`;
const pop=v=>`<g class="gm-pop">${v}</g>`;
const shade=(id,a,b)=>`<linearGradient id="${id}" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const use=id=>'url(#'+id+')';
const trunk=(x,y,k,a,b)=>g(x,y,r(-6,-97,12,101,'#654044',4)+e(-14,-91,35,40,b)+e(12,-102,37,49,b)+o(-1,-128,33,a)+o(25,-111,25,a)+o(-25,-107,24,a)+e(-15,-140,11,6,'#ffffff40'),k);
const star=(x,y,k,c)=>g(x,y,p('M0 -12Q1 -2 8 0Q1 2 0 12Q-2 2 -8 0Q-1 -2 0 -12',c),k);
const specks=()=>rep(23,i=>hover(star(25+(i*127)%1170,60+i*107%352,.37+i%4*.13,'#fffecdbd'),5+i%10,2+i%3));
const palettes={
  pond:['#568ee6','#faeab4','#779cab','#297f71','#90ca61','#488e63'],
  town:['#767dde','#ffcb95','#ce8693','#874e7b','#efbc78','#a86066'],
  dusk:['#74467b','#ffb565','#a3525c','#653951','#b07a57','#51364c'],
  tree:['#111937','#76599e','#483970','#262752','#38616b','#203048'],
  garden:['#55adc6','#ffedaa','#70ab97','#438472','#b7d962','#457641'],
  mine:['#201732','#855892','#482856','#2c2044','#5e3852','#291929']
};
function world(id,extra='',skyline=''){
  const [sky,light,far,mid,lightGrass,grass]=palettes[id];
  const night=id==='tree'||id==='mine';
  const defs=shade(id+'s',sky,light)+shade(id+'g',lightGrass,grass)+shade(id+'wood','#bc7144','#633043')+
    shade(id+'item','#fff293','#e87d35')+extra+
    `<radialGradient id="${id}glow"><stop stop-color="#ffdb70" stop-opacity=".89"/><stop offset="1" stop-color="#ffae33" stop-opacity="0"/></radialGradient>`;
  return '<defs>'+defs+'</defs>'+
    d(1,r(-30,-20,1260,500,use(id+'s'))+o(850,130,186,use(id+'glow'))+o(850,130,64,night?'#cbdbff':cream))+
    d(2,night?rep(68,i=>o((i*71)%1220,(i*109)%309,1+i%3,'#fdf3cb90')):rep(7,i=>g(i*204-60,52+i*73%117,
      e(24,5,78,14,'#fff6dc78')+e(-10,-9,26,21,'#fff6dc78')+o(22,-9,17,'#fff6dc78'))))+
    d(3,p('M-30 132Q100 92 300 217L532 110L750 214L934 129L1030 179L1250 90V480H-30Z',far)+skyline)+
    d(4,p('M-20 255Q130 141 441 258T1230 199V460H-20Z',mid)+rep(36,i=>trunk(i*38-30,299+i%3*10,.36+i%5*.09,mid,mid)))+
    d(5,p('M-30 310Q254 246 625 292T1240 264V490H-30Z',use(id+'g'))+rep(65,i=>e(i*53%1210,327+i*67%120,i%6+2,2,'#fff2a351')));
}
function pal(x,y,coat,k=1,person=false){
  const head=person?'#ffcf9d':coat;
  return g(x,y,shadow(0,0,39)+r(-20,-19,12,19,ink,6)+r(8,-19,12,19,ink,6)+
    hover(e(0,-31,25,22,coat)+e(0,-28,14,16,cream)+
      (person?'':p('M-28 -71L-29 -99L-4 -80M28 -71L29 -99L4 -80',coat))+
      e(0,-62,35,29,head)+e(0,-57,30,20,person?'#f8bc85':cream)+
      o(-13,-59,4,ink)+o(13,-59,4,ink)+e(-22,-52,5,3,'#ef797588')+e(22,-52,5,3,'#ef797588')+
      p('M-5 -54Q0 -47 5 -54',ink,3)+r(-28,-43,56,9,red,6)+
      (person?e(0,-85,36,15,coat)+r(-38,-83,74,9,coat,4)+o(0,-102,6,gold):'')+
      e(-24,-29,9,7,head)+e(24,-29,9,7,head),2),k);
}
const status=(s,x,y,t)=>tag(x,y,300,s.active||t,s.active?gold:cream);
function objectsForPond(){
  return {
    log:()=>r(-60,-54,120,60,'#9c5739',16)+p('M-40 -43H25M-38 -16H10','#65323b',6)+e(43,-24,24,30,gold)+e(43,-24,15,20,ink),
    den:()=>p('M-67 0L-44 -50L0 -79L45 -59L69 0Z','#697598')+p('M-44 -50L0 -79L45 -59L11 -47Z','#c7cae7')+p('M-27 1Q-25 -76 28 1Z',ink),
    fern:()=>rep(7,i=>g(0,0,`<g transform="rotate(${i*25-75})"><ellipse cy="-45" rx="15" ry="54" fill="${i%2?'#2caf64':'#2b854f'}"/>${p('M0 0V-80','#98dc66',3)}</g>`)),
    reeds:()=>rep(6,i=>g(-39+i*15,0,r(0,-67-i%3*10,5,88,'#6f922a')+r(-4,-90-i%3*10,13,34,'#a35423',8))),
    stream:()=>e(0,-15,70,24,'#44bedd')+e(0,-22,50,11,'#9aedfc')+p('M-52 -38Q-12 -62 52 -30',cream,4),
    berry:()=>rep(5,i=>g(Math.cos(i*2.51)*32,-37+Math.sin(i*2.51)*24,o(0,0,24,'#2e8755')+o(0,0,14,'#c13f71')+o(-5,-5,5,'#ff9cac')))
  };
}
function habitat(s){
  if(s.viewport) return gardenPond(s);
  const objects=objectsForPond();
  return world('pond',shade('waterHome','#3fcbd7','#166ea6'))+
    trunk(125,319,1.57,'#5cb454','#32814e')+trunk(1103,298,1.23,'#58b65d','#23734a')+
    e(594,324,514,93,'#d6df8d')+e(594,332,498,86,use('waterHome'))+
    rep(26,i=>e(175+i*139%839,316+i*107%78,14,2,'#b5faff84'))+
    rep(3,i=>g(226+i*374,310,e(0,0,141,48,'#98614a')+e(0,-9,141,47,'#d1f18d')+e(0,-3,132,36,'#80c558')+
      (s.placed[i]?pop(shadow(0,4,71)+objects[s.placed[i]]()):rep(3,k=>g(k*32-38,-10-k%2*15,o(0,0,9,ink)+rep(3,n=>o(n*10-10,-13,4,ink)),.86)))+
      tag(0,-257,326,(i+1)+'  ·  '+s.clues[i],s.placed[i]?mint:cream)+tag(0,77,196,s.placed[i]?.toUpperCase()||'Empty',s.placed[i]?gold:cream)))+
    (s.visitor?pal(593,257,['#e68b36','#a67cf2','#f2968c','#5ad5d6'][s.album.length%4],1.45)+tag(595,109,256,s.visitor,mint):
      s.reveal?tag(595,111,311,'Try '+s.reveal,gold):status(s,598,111,'Field notebook'))+specks();
}

function giftsForStreet(){
  return {
    rug:r(-68,-16,136,28,'#ba3154',7)+r(-58,-10,116,16,gold,5)+rep(4,i=>o(i*24-36,-2,6,red)),
    lamp:r(-5,-64,10,64,ink)+p('M-26 -54L-15 -85H15L26 -54Z',gold)+o(0,-56,69,use('townglow')),
    bell:r(-6,-106,12,107,ink)+o(0,-47,10,ink)+p('M-30 -53Q-20 -105 0 -103Q20 -105 30 -53Z',gold),
    kite:p('M5 0Q-15 -77 0 -90',cream,3)+p('M0 -73L-26 -108L0 -129L26 -108Z',red)+p('M0 -73V-129L26 -108Z',gold),
    scarf:r(-49,-58,92,15,'#b7ebff',10)+r(24,-50,17,40,'#86d1ef',4),
    seed:p('M-26 -42H26L17 0H-17Z','#c75d3e')+r(-3,-78,6,41,'#49954c')+rep(7,i=>o(15*Math.cos(i),-85+15*Math.sin(i),11,red))+o(0,-85,13,gold)
  };
}
function post(s){
  if(s.viewport) return street(s);
  const gifts=giftsForStreet();
  return world('town')+r(0,326,1200,114,'#9c625c')+rep(38,i=>r(64*(i%19)-Math.floor(i/19)*24,334+54*Math.floor(i/19),53,46,'#cb8573',8))+
    s.homes.map(({letter,delivered,wrong},i)=>g(204+396*i,319,
      shadow(0,-4,175)+r(-133,-125,266,127,cream,10)+r(-135,-134,270,24,'#874931')+
      p('M-160 -132L-84 -202H76L160 -132Z',[red,'#367b9d','#6f579e'][i])+
      p('M-159 -133H159','#492d45',11)+r(-38,-99,76,101,'#62394e',27)+o(22,-41,5,gold)+
      [-89,89].map(x=>g(x,-69,box(0,0,57,63)+r(-22,-26,44,52,gold,7)+p('M0 -24V26M-20 0H20',ink,5))).join('')+
      o(0,-160,26,ink)+txt(0,-150,i+1,30)+pal(-66,9,['#fbaf43','#b790ff','#70c7c9'][i],.79,true)+
      (delivered?pop(g(70,12,gifts[delivered])):g(79,0,r(-5,-49,10,52,ink)+r(-24,-68,48,29,red,8)+p('M16 -60V-90H27',gold,5)))+
      tag(0,69,372,delivered?'Thanks for the '+delivered+'!':letter,delivered?mint:wrong?'#ff9470':cream,22)
    )).join('')+tag(208,48,350,'Parcel · '+(s.gift||'All delivered'),gold)+status(s,597,48,'Willow Street')+tag(991,48,368,s.invitation||'Waiting for a reply',mint)+specks();
}

const sack=(x,y,k=1)=>g(x,y,p('M-20 -9Q-29 -23 -8 -42L-15 -54H14L8 -42Q29 -18 18 -7Q9 1 -11 -3Z','#ecac58')+
  e(-6,-22,8,13,gold)+r(-15,-44,30,5,ink,3),k);
function cart(s){
  if(s.viewport) return pass(s);
  const danger=s.taken>=s.limit;
  const fort=x=>g(x,101,r(-61,0,122,216,'#684256')+r(-55,0,91,208,'#b07765')+
    rep(8,i=>p('M-56 '+(i*25)+'H35','#825050',3))+
    rep(4,i=>r(i*32-62,-20,26,43,'#d4956b',2))+r(-66,16,132,12,ink)+
    r(-19,49,27,57,ink,12)+r(-15,55,14,41,gold,6)+o(-7,68,60,use('duskglow')));
  const wagons=s.carts.map(({gate,load,empty},i)=>g(171+i*858,318,
    tag(0,-183,251,gate.toUpperCase()+' · '+(empty?'Empty':'+'+load+(load===1?' sack':' sacks')))+
    (empty?'':pop(shadow(0,7,99)+sack(-30,-74,1.3)+rep(load-1,n=>sack(n*39+15,-70,1.21))+
      r(-90,-90,180,63,use('duskwood'),7)+r(-94,-88,188,8,gold,5)+
      rep(2,n=>g(n*111-57,-25,o(0,0,36,ink)+o(0,0,28,'#945238')+p('M-24 0H24M0 -24V24',gold,5)+o(0,0,7,cream))))))).join('');
  return world('dusk')+
    r(357,148,486,163,'#895255')+rep(7,i=>r(370,158+i*23,450,15,'#965c5a',4))+
    rep(10,n=>r(376+n*47,129,32,37,'#c28971'))+fort(374)+fort(826)+
    p('M468 312V234C468 114 732 114 732 234V312Z',ink)+
    rep(Math.min(9,s.grain),n=>sack(530+46*(n%4),310-42*Math.floor(n/4),1.12))+
    (s.building?pop(g(600,118,s.building==='tower'?
      r(-54,-75,108,73,'#dbc6a5')+p('M-78 -64L0 -105L78 -64Z','#1a3d5c')+r(-37,-50,74,27,ink,5):
      r(-79,-63,158,70,red)+p('M-95 -51L0 -109L95 -51Z','#4a324b')+r(-32,-54,64,57,'#aa362a')+p('M-31 -50L32 0M31 -50L-32 0',cream,7))):'')+
    tag(600,123,257,s.building?.toUpperCase()||'Choose a build',gold)+wagons+
    tag(600,343,315,s.grain+(s.grain===1?' sack · ':' sacks · ')+s.loss+' at risk',s.loss?'#ff9172':mint)+
    box(600,397,730,51)+txt(385,405,'Safe trips',24)+
    rep(s.limit,i=>r(482+i*69,386,58,22,i<s.taken?'#77555c':mint,10))+
    g(811,396,txt(0,9,s.taken>s.limit?'Raid!':danger?'Raid next':'Raiders',23,danger?'#ff9276':gold))+
    g(920,395,hover(p('M0 -19L18 -4L14 18H-14L-18 -4Z',red)+r(-12,-3,24,7,ink),3))+
    status(s,183,47,'Amber Pass');
}

const lamp=(x,y,k=1)=>g(x,y,o(0,0,68,use('treeglow'))+r(-16,-30,32,59,ink,10)+r(-10,-20,20,38,gold,5)+e(0,-2,6,14,cream),k);
function lift(s){
  if(s.viewport) return canopy(s);
  const cabin=346-81*Math.min(s.step,4);
  return world('tree',shade('mist','#9fb9d32c','#bbc9f3f0'))+
    p('M590 461Q509 321 634 -10H840Q714 237 833 461Z','#362542')+
    p('M674 447Q588 315 750 -8M703 438Q653 304 775 0','#573351',8)+
    rep(4,n=>{const i=3-n;return g(660,398-81*i,
      r(-219,-12,407,23,use('treewood'),9)+p('M-204 2L-142 34L-31 4M128 7L157 33L188 0','#543047',10)+
      (i<s.step?txt(0,-36,s.log[i].toUpperCase(),23,gold):
        rep(s.route[i],j=>pal(-133+j*55,-11,[mint,gold][j],.59,true))+pal(120,-11,'#78bdff',.58,true))+
      lamp(-32,-41,i===s.step?1.13:.52)+
      tag(-492,-38,291,i<s.step?'Mist':('B'+(i+1)+' · Lift '+s.route[i]+' + scout'),i===s.step?gold:cream));})+
    p('M357 0V429M433 0V429M866 100V449M945 100V449','#c07652',7)+
    rep(13,i=>r(866,110+i*25,78,9,gold,3))+
    g(395,cabin,p('M-49 -14L0 -46L49 -14Z',red)+r(-47,-12,94,58,ink,8)+r(-40,-4,80,43,'#b77b36',6)+
      r(-57,36,114,12,gold,4)+lamp(0,13,.71))+
    r(0,416-s.step*81,1200,366,use('mist'))+rep(13,i=>hover(e(i*96+28,454-s.step*81,105,44,'#c2d9ff64'),12,i%4+2))+
    box(597,40,488,68)+txt(599,32,'SAFE IN THE CANOPY',18,mint)+
    rep(8,i=>o(443+44*i,54,11,s.safe>i?gold:'#344262'))+
    tag(1066,158,211,'Ladder',mint)+tag(1066,229,211,s.beacon?'Both ready':'Scout +1',gold)+
    status(s,170,52,'Cloudwick')+specks();
}

function orchard(s){
  if(s.viewport) return groves(s);
  const fruit=(x,y,k)=>g(x,y,o(0,0,15,({Apple:red,Pear:gold,Plum:'#a458b8'})[s.fruit])+o(-6,-4,4,cream)+e(6,-16,7,4,'#34854a'),k);
  return world('garden')+rep(4,i=>trunk(i<2?i*263+53:843+i*92,296,1.45,'#93c64b','#609844'))+
    rep(29,i=>fruit((i%2?16:823)+i*79%347,70+i*83%153,.61+i%4*.12))+
    rep(4,i=>g(159+i*294,295,
      shadow(0,5,121)+r(-98,-75,196,77,use('gardenwood'),8)+
      rep(2,j=>r(-99,-52+32*j,198,5,'#764c35'))+rep(2,j=>r(-91+j*165,-75,14,78,gold,4))+
      rep(s.bins[i],j=>fruit(-48+j*46,-88-j%2*21,1.77))+
      r(-109,-78,218,16,'#e2ac5b',4)+tag(0,-19,119,s.bins[i]+' / 3',cream)+
      tag(0,-240,231,['On tree','Picked','Sorted','Packed'][i],i===['pick','sort','pack'].indexOf(s.last)+1?gold:cream)))+
    rep(3,i=>txt(304+295*i,252,'➜',40,cream))+
    rep(2,i=>g(224+i*729,413,pal(-98,1,i?'#bcd55a':'#ffc057',.98)+tag(56,-45,221,['Pip','Moss'][i]+' · '+(s.skills[i]||'Idle'),mint)))+
    tag(600,368,336,s.active?'Coach · '+s.active:'Market crew',gold,21)+specks();
}

function shopGoods(){
  return [
    o(0,0,37,cream)+r(-13,-52,26,45,cream,5)+o(0,0,31,red)+r(-20,-60,40,16,'#cc9657',5)+p('M-15 0H15M0 -15V15',cream,8),
    r(-12,-21,24,68,use('minewood'),9)+r(-20,-26,40,22,ink,4)+hover(o(0,-34,94,use('mineglow'))+p('M-11 -12Q-38 -25 -24 -63L-11 -51Q-12 -89 12 -82Q-2 -69 22 -55Q41 -33 10 -12Z','#ff7d36')+e(0,-32,13,23,gold)),
    p('M-43 -43L0 -56L43 -43V2Q42 38 0 55Q-42 38 -43 2Z',gold)+p('M-33 -36L0 -45L33 -36V1Q32 29 0 43Q-32 29 -33 1Z','#4177ac')+star(0,-8,2.4,cream)];
}
function merchant(s){
  if(s.viewport) return bazaar(s);
  const inventory=shopGoods();
  return world('mine')+
    p('M672 440V170C714 -48 1152 -59 1219 178V440Z','#341c3a')+
    p('M753 440V181C785 -16 1100 -9 1144 190V440Z',ink)+
    rep(10,i=>g(774+i*41,315+i*41%80,p('M-30 42L0 -65L29 42Z',i%2?'#5369b0':'#634e9c')+p('M0 -65L0 15L29 42Z','#33376b'),.62))+
    r(52,52,598,254,'#30182d',15)+r(31,275,650,101,use('minewood'),12)+
    rep(9,i=>r(45+i*69,275,10,98,ink,4))+
    rep(8,i=>g(42+78*i,20,r(0,0,81,84,i%2?'#b24964':'#f6cc86',26)))+
    rep(3,i=>g(160+192*i,208,r(-76,-93,152,150,'#472847',23)+o(0,-13,80,use('mineglow'))+
      pop(g(0,-9,inventory[i]))+tag(0,84,176,['Health','Torch','Shield'][i]+' ×'+s.stock[i],gold,22)))+
    tag(351,392,574,'Craft 3   ·   Sell '+s.price+'   ·   Loan 4',gold)+
    pal(978,339,s.buyer==='Knight'?'#7fb1d6':'#b2d459',1.64,true)+
    box(931,75,424,108)+txt(931,67,s.buyer+' · '+s.budget+' gold',28)+txt(931,106,'Hazard · '+s.hazard,25,'#ffaf78')+
    tag(942,391,386,s.last||'Awaiting supplies',mint)+specks();
}
export const scenes={habitat,post,cart,lift,orchard,merchant};

// Broadcast artwork uses the corners for distant geography and the foreground
// for active crews. Keep the small library postcards independent of the camera.
const sign=(x,y,msg,color=cream,size=18)=>g(x,y,tag(0,0,Math.max(104,Array.from(msg).length*13+36),msg,color,22),size/22);
const useSprite=(id,x,y,k=1)=>g(Math.round(x),Math.round(y),`<use href="#${id}"/>`,k);
function meadow(s,id){
  const {w,h,portrait:v}=s.viewport;
  const [sky,sun,far,mid,a,b]=palettes[id],night=id==='mine'||id==='tree';
  const y=Math.floor(h*(v?.14:.26));
  const brush=night?'#5e6a9c':id==='dusk'?'#b06850':id==='town'?'#df8c67':'#82b74b';
  const leaf=night?'#414178':id==='town'?'#f3b358':id==='dusk'?'#e58642':'#abdb60';
  const shrub=shadow(3,0,44)+p('M-6 0L-8-46L-24-65L-4-54L0-83L9-53L28-61L8-40L9 0Z','#573749')+
    e(1,-79,40,48,mid)+e(0,-89,38,36,brush)+rep(8,i=>g(Math.cos(i*2.4)*31,-84+Math.sin(i*2.4)*24,
      o(0,0,19,brush)+e(-4,-7,14,10,leaf)+e(-8,-8,8,4,'#fff79465')))+o(-2,-94,19,leaf)+e(-5,-101,10,6,'#ffffff52');
  const defs=shade(id+'s',sky,sun)+shade(id+'g',a,b)+shade(id+'wood','#b97448','#653241')+
    shade('mist','#96a8da22','#bdccf3eb')+shade('waterHome','#75e1d1','#248db0')+
    `<radialGradient id="${id}glow"><stop stop-color="#ffdb70" stop-opacity=".88"/><stop offset="1" stop-color="#ffae33" stop-opacity="0"/></radialGradient>
    <g id="nb-leaf">${shrub}</g>
    <g id="nb-tuft">${p('M-7 0L-14-8L-3-3L0-13L4-3L12-7L9 0',mid)+e(0,0,10,2,brush)}</g>
    <g id="nb-bloom">${rep(4,i=>o(4*Math.cos(i*1.57),4*Math.sin(i*1.57),3,cream))+o(0,0,2.3,gold)}</g>`;
  const trees=rep(28,i=>useSprite('nb-leaf',i*49-23,y+i%3*12,.35+i%4*.08));
  return '<defs>'+defs+'</defs>'+
    d(1,r(-30,-20,w+60,h+60,use(id+'s'))+o(w*.74,98,182,use(id+'glow'))+o(w*.74,98,51,night?'#cbdfff':cream))+
    d(2,night?rep(87,i=>o(i*113%w,i*79%y,1+i%2,'#fcf2cc')):rep(6,i=>g(i*248-50,26+i*39%95,
      e(14,8,87,7,'#fff2cd99')+e(0,-3,35,16,'#ffedc8aa')+e(33,-1,23,10,'#fff4dfba')))+
      rep(5,i=>g(i*263-10,y,p('M-160 0L-68-64L-54-64L0-125L75-55L85-61L174 0Z',far)+p('M-40-79L0-125L51-78L12-90L7-73L-13-92Z','#fff6d391'),.62+i%3*.29)))+
    d(3,r(-25,y-4,w+50,h-y+40,use(id+'g'))+trees+
      rep(v?250:160,i=>g((i*73)%w,y+(i*211)%(h-y),e(0,0,3+i%12,1.6,'#ffefaa55')+(i%3?'':useSprite('nb-tuft',0,0,.53+i%4*.17)))) )+
    d(4,rep(v?38:16,i=>g(i%2?w-18-i%5*9:12+i%5*7,y+i*(v?76:67),
       useSprite('nb-leaf',0,0,.62+i%4*.15)+useSprite('nb-bloom',i%2?-37:37,0,.78))));
}
// Each slot has a ground anchor in the world, a working side and room for a
// hand tool. Seat numbers survive another player leaving or joining.
const array=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const paint=['#e76653','#7d67b8','#3da2aa','#f2ac44','#de6585','#4686a7'];
const flip=(body,dir)=>dir<0?'<g transform="scale(-1 1)">'+body+'</g>':body;
const pulse=(body,i)=>'<g><animateTransform attributeName="transform" type="rotate" values="-18;9;-18" begin="-'+(i%7*.21)+'s" dur="'+(1.5+i%4*.2)+'s" repeatCount="indefinite"/>'+body+'</g>';
const projectSigns=s=>{
  const {w,portrait:v}=s.viewport,y=s.log?(v?1490:642):v?101:67;
  return (s.projects||[]).map((label,i)=>{
    const [name,amount]=label.split(' '),[done,goal]=amount.split('/').map(Number);
    const x=i?w-(v?127:115):(v?127:115);
    return g(x,y,r(-91,-15,182,31,'#12243be8',12)+r(-75,12,150,4,'#1b2d49',2)+
      r(-75,12,150*Math.min(1,done/goal),4,done>=goal?mint:gold,2)+
      txt(0,5,'!'+name+'  '+(done>=goal?'✓':amount),16,done>=goal?mint:cream),v?1.23:1);
  }).join('');
};
function workshops(s,slots,draw,hat,tool){
  const crew=s.crew||[];
  const groups=Math.max(1,Math.ceil(crew.length/slots.length)),cols=Math.ceil(Math.sqrt(groups));
  const rows=Math.ceil(groups/cols);
  const used=new Set(),seats=[];
  const plots=rep(Math.max(8,crew.length),i=>{
    const m=crew[i],number=m?.number||i+1;
    let id=(number*17)%slots.length;
    while(used.has(id))id=(id+1)%slots.length;
    used.add(id);
    if(used.size===slots.length)used.clear();
    const [x,base,k=1]=slots[id],side=number%3?-1:1;
    const state=s.jobs?.[number]||0,lit=m&&number===s.focus;
    const section=Math.floor(i/slots.length),scale=k/cols;
    const ox=x+scale*68*(section%cols-(cols-1)/2);
    const y=base+scale*64*(Math.floor(section/cols)-(rows-1)/2);
    const ax=ox+side*23*scale,ay=y+5*scale;
    seats[i]=[ax,ay,scale*1.12];
    const piece=draw(state,number);
    const sparks=state?hover(star(-15,-32,.53,gold)+star(14,-41,.44,cream),4,2+number%4*.38):'';
    const marker=lit?e(0,0,33,10,'#fff29e')+e(0,0,30,8,'#70503d'):'';
    const hand=m?g(9,-8,pulse(tool(state,number),number)+o(0,0,2.8,'#ffcc95')):'';
    return '<g '+(m?'data-station="'+number+'" data-job="'+state+'"':'')+'>'+
      g(ox,y,flip(g(11,0,marker+piece+sparks)+g(-23,5,hand),-side),scale)+'</g>';
  });
  return plots+evening(s)+crowd(s,(_,i)=>seats[i],hat)+projectSigns(s);
}
// Soft, off-centre light plus a fine stipple over the painted surfaces. Keep
// number badges and labels in front of the tint in both orientations.
function evening(s){
  const {w,h}=s.viewport;
  const night=s.log||s.hazard;
  return '<defs><radialGradient id="wash" cx=".39" cy=".34" r=".81">'+
    '<stop stop-color="'+(night?'#fbb58a':'#fcf97b')+'" stop-opacity=".11"/>'+
    '<stop offset=".58" stop-color="#6b617200"/><stop offset="1" stop-color="#070728" stop-opacity=".42"/>'+
    '</radialGradient><pattern id="fleck" patternUnits="userSpaceOnUse" width="101" height="73">'+
    rep(48,i=>e(i*43%101,i*31%73,1.4+i%3,.57,i%2?'#200e2120':'#ffeeb014'))+
    '</pattern></defs>'+r(0,0,w,h,use('fleck'))+r(0,0,w,h,use('wash'));
}
function hedge(x,y,k=1){
  return g(x,y,shadow(0,1,56)+rep(6,i=>g(-48+i*19,-i%3*6,
    o(1,-4,17,'#38734a')+e(-2,-8,16,13,'#6baa3e')+e(-6,-13,9,6,'#b7db5d')+
    o(-2,-18,3,i%2?'#ffcf4e':'#f997aa')+o(6,-10,2,cream))),k);
}
function fish(x,y,i){
  return g(x,y,hover(flip(
    e(0,6,19,6,'#12467947')+p('M-10 0L-21-7L-21 7Z','#ffd9a9')+
    e(1,0,15,6,i%2?'#f88049':'#eaecc0')+e(-4,0,3,6,i%2?'#f3efc7':'#ee7135')+
    o(10,-1,1.3,ink)+p('M-24-5q-4 4 0 9M15-7l10-4','#d9ffef9f',1.5),i%2?1:-1),4,2+i%4),.84+i%4*.11);
}
function bank(s){
  const {w,h,portrait:v}=s.viewport;
  return rep(v?34:14,i=>g(i%2?w-16:14,(v?310:242)+Math.floor(i/2)*(v?70:59),
    rep(4,j=>g(Math.cos(j*2.7)*15,Math.sin(j*2.7)*11,e(0,0,14,10,'#395650')+e(0,-4,13,9,'#7a9c8b')+
      e(-4,-8,6,3,'#d7d9a5')))+g(0,0,objectsForPond().reeds(),.42)+useSprite('nb-bloom',14,0,.79)))+
    rep(v?19:12,i=>fish(70+i*205%(w-138),(v?315:255)+i*73%(h-(v?434:352)),i))+
    rep(v?14:8,i=>hedge(26+i*176,h-27-i%3*16,.83))+
    rep(v?11:6,i=>g(i*157%w,h-17,useSprite('nb-leaf',9,44,.66)));
}
const wheel=(x,y,k=1)=>g(x,y,o(0,0,12,'#352434')+o(0,0,9,'#8a523b')+p('M-8 0H8M0-8V8M-6-6L6 6M-6 6L6-6','#efb956',2)+o(0,0,3,cream),k);
const hammer=()=>p('M-2 6L9-15','#693b29',3.5)+p('M5-17L14-12','#b4d0e9',6);
const signboard=(x,y,text,color=cream,k=1)=>g(x,y,sign(0,0,text,color,17),k);
function terrace(s,waterfall=false){
  const {w,portrait:v}=s.viewport,y=v?206:144;
  return r(0,y-48,w,72,'#946551')+
    rep(2,row=>rep(17,i=>g((i-row*.5)*82,y-34+row*36,
      r(-37,-17,80,35,row%2?'#b98b63':'#cd996a',8)+r(-36,-13,70,6,'#f1bd85',3)+e(-17,4,8,2,'#986151'))))+
    r(0,y-68,w,26,'#bcdc64')+rep(30,i=>e(i*43,y-46,26,9+i%6,'#94c452'))+
    rep(15,i=>g(i*92,y-44,useSprite('nb-leaf',0,0,.69)+rep(4,j=>o(-20+(j*13)%38,-62+j*37%19,4,j%2?red:gold))))+
    (waterfall?rep(2,i=>g(i?w*.68:w*.32,y-41,
      e(0,0,56,13,'#bcffff')+p('M-41 0Q-34 36-57 113H55Q28 29 42 0Z','#79dbf1')+
      rep(7,j=>p('M'+(-29+j*10)+' 2q'+(-5+j*2)+' 23 '+(j*4-12)+' 91',j%2?'#abf5ff':'#defeff',3))+
      rep(6,j=>hover(o(-46+j*18,93+j%2*7,17,'#e8ffff'),4,2+j%3)))):'');
}
function gardenPond(s){
  const {w,h,portrait:v}=s.viewport;
  const islands=v?[[450,348],[444,806],[450,1261]]:[[203,340],[600,363],[997,340]];
  const slots=islands.flatMap(([x,y],i)=>array(16,j=>{
    const a=j*Math.PI/8+(i===1?.12:0);
    const dx=Math.cos(a)*(v?317:148),dy=Math.sin(a)*(v?168:210);
    return [x+dx,y+dy+(j%2?12:-10),v?1.28:.96];
  }));
  slots.push(...(v?[[119,580,1.3],[777,1043,1.3]]:[[406,575],[794,575]]));
  const patch=(state,n)=>{
    const color=paint[n%6];
    const house=r(-14,-30,28,27,'#9b5535',3)+r(-16,-33,31,26,'#eab563',3)+
      p('M-20-31L0-48L20-31Z',color)+p('M-20-31L0-48L20-31','#ffe4a6',3)+o(0,-23,6,ink)+r(-5,-16,11,3,'#734029',2);
    const nest=rep(2,i=>g(i*12-8,-23-i*6,o(0,0,9,i?'#ffb638':'#ffcc62')+o(3,-2,1.7,ink)+p('M7-1L13 2L7 3Z',red)))+
      rep(3,i=>e(0,-12+i*4,21-i*3,6,i%2?'#a46232':'#d9a453'))+p('M-19-12L-11-7L-4-11L5-5L16-12','#ffdf9e',2);
    const berries=rep(4,j=>g(j*10-15,-9-(j%2)*11,o(0,0,12,'#267861')+o(-3,-2,6,'#ee516e')+o(-4,-4,2,cream)))+
      hover(g(-7,-40,e(-4,0,4,7,gold)+e(4,0,4,7,'#ff985e')+r(-1,-3,2,8,ink)),5);
    return shadow(-9,6,38)+e(-10,0,37,13,'#427252')+e(-10,-5,37,12,'#b1d95b')+
      useSprite('nb-bloom',-17,-8,.7)+(state===1?nest:state===2?berries:house);
  };
  const twig=()=>p('M-2 4L12-15L18-16M12-15V-22','#7c542f',2.8)+e(16,-20,6,3,'#91de57');
  return meadow(s,'pond')+d(5,terrace(s,true)+
    r(17,v?255:201,w-34,h-(v?325:252),'#ceec82',72)+r(20,v?269:212,w-40,h-(v?352:276),use('waterHome'),67))+
    rep(v?129:87,i=>g(47+i*137%(w-93),(v?315:255)+i*83%(h-(v?443:355)),
      e(0,0,18,2,'#d5fffc95')+(i%4?'':e(0,-5,16,7,'#439065')+useSprite('nb-bloom',0,-9,.83))))+
    bank(s)+islands.map(([x,y],i)=>g(x,y,shadow(0,20,95)+e(0,0,91,47,'#78533a')+e(0,-10,93,47,'#e7ed97')+e(0,-14,85,40,'#8dc967')+
      rep(5,j=>useSprite(j%3?'nb-tuft':'nb-bloom',Math.cos(j*2.4)*69,Math.sin(j*2.4)*25-7,.76))+
      (s.placed[i]?'<g data-pop="object">'+shadow(0,-8,54)+g(0,-12,objectsForPond()[s.placed[i]](),.78)+'</g>':
        rep(3,j=>g(j*39-36,-12-j%2*14,o(0,0,10,'#365443')+rep(3,n=>o(n*10-10,-14,4,'#365443')),.76)))+
      sign(0,v?-80:-104,(i+1)+' · '+s.clues[i],s.placed[i]?mint:cream,v?19:15)+
      (s.placed[i]?sign(0,50,s.placed[i],gold,16):''),v?1.19:1)).join('')+
    (s.visitor?pal(w/2,v?842:379,gold,1.04)+sign(w/2,v?905:433,s.visitor):s.reveal?sign(w/2,v?100:70,'Try '+s.reveal,gold):'')+
    workshops(s,slots,patch,'farmer',twig);
}

const envelope=(x,y,c=cream)=>g(x,y,r(-11,-7,22,14,c,2)+p('M-10-5L0 1L10-5','#b77562',1.6)+o(0,1,2.4,red));
function street(s){
  const {w,h,portrait:v}=s.viewport;
  const sites=v?[[205,384],[678,832],[216,1272]]:[[202,253],[600,230],[998,253]];
  const slots=[],roads=[];
  if(v){
    for(let i=0;i<3;i++){
      const side=i%2?-1:1,ox=side===1?64:836,y=230+i*445;
      for(let j=0;j<4;j++){
        const n=j<3?4:5;
        const row=array(n,k=>[ox+side*((j<3?354:12)+k*(j<3?132:185)),y+j*107+13*Math.sin(j+k*1.45),1.32]);
        roads.push(row);
        slots.push(...row);
      }
    }
    slots.pop();
  }else{
    for(let j=0;j<4;j++){
      const row=array(j%2?12:13,i=>{
        const x=65+89*i+(j%2)*45;
        return [x,373+71*j+20*Math.sin(x/115+.2),1.04];
      });
      roads.push(row);
      slots.push(...row);
    }
  }
  const blocks=roads.map((row,j)=>{
    const [x,y]=row[0];
    const line='M'+x+' '+y+' '+row.slice(1).map(([xx,yy])=>'L'+xx+' '+yy).join('');
    return p(line,'#ae8654',46)+p(line,'#ffe2a0',39)+
      '<path d="'+line+'" stroke="#d7a061" fill="none" stroke-dasharray="10 19" stroke-width="3"/>'+
      rep(row.length,i=>useSprite(i%4?'nb-tuft':'nb-bloom',row[i][0]-15,row[i][1]+(j%2?-32:23),.77));
  }).join('');
  const mailbox=(state,n)=>{
    const color=paint[n%6];
    return shadow(0,3,27)+
      (state===2?r(-17,-37,34,39,'#5d3740',6)+rep(3,i=>g(0,-29+12*i,r(-14,-5,28,10,'#db915a',2)+g(0,0,envelope(0,0),.62)))+
        p('M-21-34L0-49L21-34Z',color):r(-4,-26,9,29,'#804735',3)+r(-18,-35,35,24,color,7)+r(-17,-33,21,21,'#633046',6)+
        (state?g(-7,-20,envelope(0,0),.86):r(-14,-28,15,3,cream,2))+
        p(state?'M10-20V-48H20V-42H10':'M10-20H19',state?gold:'#fff6dd',3))+
      (state===1?g(12,-3,r(-9,-12,18,14,'#af7139',2)+r(-10,-12,20,4,gold,2)+r(-2,-12,5,15,cream)):useSprite('nb-bloom',14,1,.73));
  };
  return meadow(s,'town')+d(5,r(0,130,w,h,'#a1cc68')+terrace(s))+
    rep(v?200:130,i=>useSprite(i%5?'nb-tuft':'nb-bloom',i*113%w,171+i*97%(h-164),.49+i%3*.28))+
    sites.map(([x,y],i)=>g(x,y,p(v?'M0 0V195':'M0 0V375','#deaa74',77)+p(v?'M0 0V195':'M0 0V375','#ffe5ac',69))).join('')+
    rep(v?18:11,i=>hedge(28+i*(v?58:117),h-33-i%2*18,.97))+
    blocks+
    sites.map(([x,y],i)=>g(x,y,rep(2,j=>g(j?140:-140,9,hedge(0,0,.91)+
      g(3,-6,useSprite('nb-leaf',0,0,.8+(i%2)*.17)+rep(6,z=>o(-18+z*13%34,-58-z*3,4,j?red:gold)))+
      r(-47,-26,85,7,'#caa674')+rep(6,z=>g(-38+z*14,0,p('M-5-32L0-39L5-32V-1H-5Z','#fff9de')+
        o(0,-23,1,'#c4a07b'))))))).join('')+
    sites.map(([x,y],i)=>{
      const {letter,delivered,wrong}=s.homes[i],roof=[red,'#397c9d','#7158a4'][i];
      return g(x,y,shadow(0,0,174)+
        r(-128,-131,244,133,'#87465a',5)+r(-137,-136,241,129,cream,4)+r(-141,-38,249,30,'#dfaf7e')+
        r(56,-218,27,84,'#ab5b4d')+r(53,-223,33,8,ink)+
        p('M-160-132L-85-199H73L147-132Z',roof)+rep(4,k=>p('M'+(-142+k*15)+' '+(-145-k*14)+'h'+(265-k*30),'#fffbca50',3))+
        p('M-160-131H148',ink,8)+p('M-138-124H102L91-111H-128Z','#c28a63')+
        r(-46,-105,67,98,'#784143',24)+o(10,-48,5,gold)+
        p('M-51-18H24M-58-14H32','#ba7356',5)+
        [-87,62].map(a=>g(a,-68,box(0,0,51,54)+r(-19,-21,38,42,gold,5)+p('M0-23V24M-23 0H23',ink,4))).join('')+
        rep(2,j=>g(j?61:-89,-30,r(-25,-9,51,10,'#b9764b',2)+rep(5,z=>useSprite('nb-bloom',-20+z*10,-12-z%2*6,.86))))+
        o(-10,-161,22,ink)+txt(-10,-153,i+1,22)+pal(-63,12,['#ed9247','#a783e6','#53b9bc'][i],.61,true)+
        (delivered?'<g data-pop="parcel">'+g(79,14,giftsForStreet()[delivered],.75)+'</g>':
          g(91,13,r(-4,-45,8,52,ink)+r(-23,-68,46,29,red,8)+p('M16-60V-90H27',gold,5)))+
        sign(0,48,delivered?'Delivered '+delivered:letter,delivered?mint:wrong?'#ff9f8b':cream,21),v?.97:.74);
    }).join('')+sign(w/2,v?105:65,'Parcel · '+(s.gift||'Delivered')+(s.address?' → '+s.address:''),gold,v?24:17)+
    workshops(s,slots,mailbox,'sailor',()=>g(5,-5,envelope(0,0),.62));
}

// Amber Pass. Alternating half rows keep the cart tracks continuous while
// leaving a broad square for the gatehouse and the two actual wagons.
function snowHouse(state,n){
  const roof=['#5776ac','#804870','#477997','#a3524d','#444b79'][n%5];
  const base=shadow(0,6,34)+p('M-29 0L-6-11L32-3L8 10Z','#dcf5ff');
  if(state===2)return base+
    p('M-18 0V-35L4-28V5Z','#7788ac')+p('M4 5V-28L21-36V-2Z','#4d5771')+
    rep(4,i=>p('M-18 '+(-6-i*7)+'l21 5 17-8','#4f607c',1.3))+
    r(-8,-21,5,11,ink,2)+r(-7,-19,3,7,gold,1)+
    p('M-22-36L-4-43L24-37L3-28Z','#e8fafe')+
    rep(4,i=>g(-19+i*12,-38+i%3*3,r(-3,-4,8,11,'#9cadcc')+r(-4,-6,10,4,cream)))+
    p('M0-38V-64',ink,2)+p('M1-63L24-59L17-54L22-49L1-51Z',roof)+star(9,-56,.36,gold);
  return base+
    p('M-24-28L3-23V5L-24 0Z','#f9d5ab')+p('M3 5V-25L25-32V-4Z','#975945')+
    p('M-24 0V-25M2-26V5M-24-16L3-10L23-17M-22-5L-6-16M-18-20L-1-3','#663743',2.4)+
    p('M-30-28L-9-48L14-44L30-28L4-20Z',roof)+
    p('M5-20L14-44L30-28Z','#3f405c')+p('M-30-28L4-20L14-44L-9-48Z','#effbff')+
    p('M-13-24L-6-30L2-26L8-32L5-21','#b6d6e9')+
    r(-15,-18,11,17,'#683649',2)+r(-12,-15,5,8,gold,2)+
    p('M10-17L19-22V-10L10-6Z',gold)+p('M15-20V-9M10-11L20-16',ink,1.5)+
    (state===1?g(4,-33,'<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="'+(6+n%5)+'s" repeatCount="indefinite"/>'+
      rep(4,i=>'<g transform="rotate('+i*90+')">'+p('M0 0V-28','#532b39',3)+r(0,-28,7,17,'#ffe7a2',1)+p('M0-19H7M0-23H7','#b26f37',1.4)+'</g>')+'</g>'+o(0,0,5,ink)+o(0,0,3,gold)):
      r(-16,-53,7,13,'#975446')+r(-18,-54,11,3,cream)+hover(o(-10,-61,4,'#ffffff9c')+o(-6,-68,6,'#fff9'),6));
}
const pine=(x,y,k)=>g(x,y,shadow(0,1,19)+r(-3,-29,6,31,'#663f46')+
  rep(3,i=>g(0,-16*i,p('M-23-11L0-49L24-11Q2 0-23-11Z','#34647a')+p('M-19-17L0-52L21-14L7-19L-1-14L-11-20Z','#efffff'),1-i*.12)),k);
// Both the 3D figures and the fallback share the same attachment points.
export function wagonLayout({viewport:{w,portrait}}){
  return [-1,1].map(side=>({x:w/2+side*(portrait?123:155),y:portrait?1030:464,k:portrait?.92:.76}));
}
function pass(s){
  const {w,h,portrait:v}=s.viewport;
  const cx=w/2,cy=v?638:313,dx=v?110:90,dy=v?138:88;
  const slots=[],skip=v?[0,1,4,5,4,3,4,3,0,1]:[3,4,5,8,5,0];
  const k=v?1.23:1;
  skip.forEach((removed,j)=>{
    const cols=(v?8:13)-j%2;
    for(let i=0;i<cols;i++){
      const x=cx+dx*(i-(cols-1)/2);
      if(Math.abs(x-cx)<removed*dx/2)continue;
      slots.push([x,(v?208:157)+j*dy,k]);
    }
  });
  const routes=rep(v?17:10,i=>rep(2,j=>{
    const x=(v?0:10),y=-630+i*dy*2,d='M'+x+' '+(y+(j?w*dy/(1.5*dx):0))+'l'+w+' '+((j?-1:1)*w*dy/(1.5*dx));
    return p(d,'#769bc4',25)+p(d,'#b1cee4',21)+
      '<path d="'+d+'" fill="none" stroke="#8daccb" stroke-dasharray="6 8" stroke-width="3"/>';
  }));
  const gate=x=>g(x,-8,
    r(-34,-110,68,110,'#63738e')+r(-29,-110,46,112,'#98aacf')+
    rep(6,i=>p('M-28 '+(-105+i*19)+'h45','#808eaf',2))+
    r(-18,-76,17,36,ink,9)+r(-14,-70,9,23,gold,5)+o(-9,-62,46,use('snowlight'))+
    r(-39,-117,78,18,'#423650',4)+p('M-45-113L0-180L44-113Z','#3d577e')+
    p('M-45-113L0-180L32-131L9-140L-6-121L-12-129Z','#f4fbff')+
    p('M0-178V-218',ink,3)+p('M0-215L47-210L37-198L47-187L0-191Z','#ed5d50')+star(14,-201,.83,gold));
  const gatehouse=g(cx,cy,
    shadow(0,0,178)+
    rep(5,i=>g(-90+i*44,-136,snowHouse(0,i+1),.91+i%3*.19))+
    r(-119,-120,238,121,'#6e809c')+
    rep(6,i=>r(-114,-115+i*19,227,15,'#879bb8',3))+
    rep(9,i=>g(-113+26*i,-131,r(0,0,18,22,'#9fb7cd')+r(-2,-4,21,8,cream,3)))+
    p('M-73 1V-39C-78-121 79-121 73-39V0Z',ink)+
    rep(7,i=>g(-59+i*20,-79+(i-3)**2*2,p('M-4-1H4L0 22Z','#71748c')+p('M0 21V0','#adb3c5',1)))+
    rep(2,j=>g(j?90:-90,-43,r(-5,-25,11,35,'#774c48',3)+
      hover(o(0,-27,49,use('snowlight'))+p('M0-22Q-12-33-1-46Q-4-32 7-41Q10-29 0-22Z','#ef782f')+e(0,-30,3,6,'#fff1ae'),2)))+
    rep(Math.min(8,s.grain),i=>sack(-47+32*(i%4),-36*Math.floor(i/4),.74))+
    gate(-124)+gate(124)+
    (s.building?sign(0,-121,s.building.toUpperCase(),gold,16):'')+
    sign(0,15,s.grain+(s.grain===1?' sack · ':' sacks · ')+s.loss+' at risk',s.loss?'#ffac8f':mint,16),v?1.26:1);
  const wagons=wagonLayout(s).map(({x,y,k},i)=>{
    const {gate,load,empty}=s.carts[i];
    return g(x,y,'<g class="gm-drawn">'+
    (!empty?rep(load,n=>sack(-44+45*n,-71,1.13)):'')+
    r(-90,-90,180,63,use('roadwood'),7)+r(-94,-88,188,8,gold,5)+
    rep(3,j=>r(-65+j*61,-89,10,60,'#653139'))+wheel(55,-25,2.6)+wheel(-55,-25,2.6)+'</g>'+
    sign(v?(i?-24:24):0,-155,gate+' · '+(empty?'Empty':'+'+load),cream,v?20:23),k);
  }).join('');
  return '<defs>'+shade('snow','#bde6ff','#7cadd5')+shade('roadwood','#ba7946','#8c4036')+
    '<clipPath id="pass-floor">'+r(0,87,w,h,'#fff')+'</clipPath>'+
    '<radialGradient id="snowlight"><stop stop-color="#ffad48aa"/><stop offset="1" stop-color="#ffce3a00"/></radialGradient></defs>'+
    d(1,r(-10,-10,w+20,h+20,use('snow')))+
    d(2,rep(11,i=>g(i*127,112,p('M-108-4L0-121L149 6Z','#6593ba')+p('M-76-40L0-121L79-55L39-62L32-48L8-73L-2-48L-29-62Z','#deebf3'))))+
    d(3,r(0,87,w,h,'#d6edfa')+rep(55,i=>e(i*127%w,141+i*181%(h-140),49,11,'#b2d5f1'))+
      '<g clip-path="url(#pass-floor)">'+routes+'</g>'+
      rep(v?84:53,i=>g(42+i*197%(w-88),114+i*89%(h-130),shadow(0,0,23)+
        e(0,0,23,6,'#e8f8ff')+rep(3,j=>g(j*8-12,j%2*5,e(0,0,7,4,'#6986a2')+e(0,-3,6,4,'#fffeff'))))))+
    d(4,rep(v?72:37,i=>pine(i*37-24,116+i*17%29,.63+i%4*.12))+
      rep(v?48:22,i=>pine(i%2?12:w-17,126+i*69,.7+i%5*.1)))+
    rep(v?34:16,i=>g(i%2?w-66-i%3*75:41+i%3*72,(v?275:201)+Math.floor(i/2)*(v?74:58),
      pine(-13,1,.57+i%2*.23)+pine(8,3,.45)+pine(19,6,.34)))+
    rep(2,i=>g(cx+(i?1:-1)*(v?189:293),v?1114:454,
      pine(0,7,.68)+pine(14,9,.44)+sack(-12,11,.56)+sack(-32,12,.47)))+
    d(5,wagonLayout(s).map(({x,y,k})=>g(x,y,shadow(0,0,105),k)).join(''))+
    gatehouse+wagons+
    signboard(cx,v?795:484,s.taken>s.limit?'Raid!':s.taken===s.limit?'Raid next':(s.limit-s.taken)+' safe trips',gold,v?1.24:.94)+
    rep(110,i=>hover(o(i*73%w,i*79%h,1.6+i%2,'#fffd'),9,3+i%3))+
    workshops(s,slots,snowHouse,'knight',hammer);
}

const glow=(id,light,edge=light)=>'<radialGradient id="'+id+'"><stop stop-color="'+light+'" stop-opacity=".92"/><stop offset=".36" stop-color="'+edge+'" stop-opacity=".42"/><stop offset="1" stop-color="'+edge+'" stop-opacity="0"/></radialGradient>';
function canopy(s){
  const {w,h,portrait:v}=s.viewport,step=v?350:145,cx=w/2;
  const y=i=>h-(v?256:107)-i*step;
  const slots=[],lines=[];
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    const row=array(i%2===(side>0?1:0)&&i<2?7:6,j=>{
      const dx=v?218+j%2*119+(j===6?6:0):223+j*51;
      const dy=v?(-149+j*46):((i+j)%2?30:-40);
      return [cx+side*dx,y(i)+dy+13*Math.cos(i+j),v?1.32:1.05];
    });
    slots.push(...row);
    lines.push(...row.map(([x,yy,k])=>{
      const start='M'+x+' '+yy,drop=86*k;
      return p(start+'l-15 -'+drop+'m15 '+drop+'l18 -'+drop,'#a8867a',1.5)+
        p(start+'l0 -'+(drop+74)+'l'+(cx-x)+' -30','#4c3645',3)+
        wheel(x,yy-drop,.75);
    }));
  }
  const cabin=(state,n)=>shadow(-10,5,37)+
    r(-44,0,73,10,use('treewood'),4)+r(-45,-2,75,4,'#f1c680',2)+
    p('M-40-1V-15M24-1V-15M-39-10H22','#915441',3)+
    (state===2?g(0,-18,r(-13,-12,27,31,'#563449',3)+
      '<g><animateTransform attributeName="transform" type="rotate" from="0" to="-360" dur="6s" repeatCount="indefinite"/>'+
      wheel(0,0,1.22)+o(9,0,4,cream)+'</g>')+lamp(20,-30,.34):
      g(0,-29,p('M0-23V-48','#dfac66',2)+
        o(0,0,68,use(state?'treeglow':'mauve'))+
        r(-12,-18,24,38,ink,7)+r(-9,-14,18,28,state?gold:'#9172ef',5)+o(0,-1,6,state?cream:'#d4a3ff')+
        p('M-17-13L0-28L17-13Z',state?red:paint[n%6])+p('M-12 17H12',gold,3)));
  const bark=p('M-73 1800Q-112 1204-98 970T-114 324L-69-30H104Q81 198 116 572T91 1304L177 1750Z','#25172e')+
    rep(9,i=>p('M'+(-69+i*18)+' -35q-43 214-1 390t-8 408t9 438t-16 501',i%2?'#362136':'#4f2c42',7+i%5))+
    rep(4,i=>rep(2,j=>g(j?50:-53,y(i),flip(
      p('M0 3Q108 17 160-48T448-156L411-121Q290-118 216-40T0 56Z','#25182d')+
      p('M0 26Q94 51 208-48T422-141','#563148',8),j?1:-1))));
  const safeY=y(Math.min(3,s.step));
  return meadow(s,'tree')+'<defs>'+glow('mauve','#ffabff','#843fff')+shade('velvet','#321e56','#17233a')+'</defs>'+
    d(3,r(-10,0,w+20,h+30,use('velvet'))+o(cx+140,158,310,use('mauve'))+o(cx+140,158,61,'#ccc1fa')+
      rep(18,i=>g(i*81,0,p('M0 1650Q-76 1224-23 639T-30-100','#1a123466',19+i%6*8)+
        p('M-24 1650Q-114 1032-54 700T-41-90','#8170a74d',5))))+
    d(5,rep(68,i=>g(i*179%w,i*293%h,o(0,0,81,'#171935')+o(0,-23,68,'#222043')+e(-12,-31,48,25,'#342958')+
      rep(4,j=>o(-12+j*11,-24-j*7,2.6,'#d285fb'))))+
    g(cx,0,bark))+lines.join('')+
    rep(4,i=>g(cx,y(i),p('M-59-7V-67Q0-176 59-67V-7Z','#17132a')+
      p('M-59-4V-67Q0-176 59-67V-4','#6d4057',6)+
      p('M-51-8V-62Q0-156 51-62V-8','#34254d',5)+
      o(0,-60,86,use('mauve'))+
      rep(2,j=>g(j?84:-84,0,rep(4,n=>g(n%2*17-9,-107+n*18,e(0,0,14,5,'#442046')+e(0,-3,13,4,'#925795')+
        e(-5,-4,5,3,'#e492df')))))))+
    rep(35,i=>g(i%2?w-15:11,i*97%h,rep(3,j=>g(0,j*14,e(0,0,34,13,'#151126')+
      e(i%2?-8:8,-5,25,10,'#3c285e')+o(4,1,7,use('mauve'))))))+
    rep(4,i=>g(cx,y(i),p('M-147 6L-69 54L-20 6M30 8L84 52L151 6','#784055',13)+
      r(-159,-7,318,23,use('treewood'),6)+r(-160,-8,320,4,'#ffd99d',2)+
      rep(11,j=>p('M'+(-149+j*28)+'-4l5 15','#442135',2))+
      lamp(-125,-42,i===s.step?.81:.49)+
      g(134,-8,p('M0-39V0M-3-34L11-22L2-10','#ad6c4e',4)+wheel(-2,-35,.83))+
      rep(5,j=>g(-70+j*31,19,p('M0 0v10','#986b58',1.8)+o(0,12,11,use('treeglow'))+o(0,12,3,gold)))+
      (i<s.step?sign(0,-42,s.log[i].toUpperCase(),gold,16):
        rep(s.route[i],j=>pal(-40+41*j,-9,[mint,gold][j],.49,true))+pal(86,-9,'#88c8ff',.51,true))+
      (i===s.step?sign(0,-80,'Lift '+s.route[i]+(s.beacon?' · both ready':' · Scout +1'),gold,v?21:16):'')))+
    r(0,safeY+47,w,h-safeY+50,use('mist'))+rep(14,i=>hover(e(i*97,safeY+100,94,40,'#c3deff57'),13,3+i%3))+
    rep(88,i=>hover(g(i*73%w,i*349%h,o(0,0,20,use('mauve'))+o(0,0,2.4,'#ffc8ff')),4+i%12,3+i%3))+
    workshops(s,slots,cabin,'worker',()=>r(0,-14,5,18,gold,2)+o(3,-14,13,use('treeglow'))+o(3,-14,3,cream));
}

function groves(s){
  const {w,h,portrait:v}=s.viewport,cx=w/2;
  const slots=[],rows=[],bridges=[];
  const fruit=(x,y,k,c)=>g(x,y,o(0,0,13,'#8b4a39')+o(0,-1,12,c||({Apple:red,Pear:gold,Plum:'#974aac'})[s.fruit])+
    o(-5,-5,3,cream)+p('M0-10L2-18','#51282a',2)+e(7,-15,6,4,'#30833e'),k);
  for(const side of [-1,1]){
    for(let i=0;i<(v?2:5);i++){
      const n=v?(i?13:12):5;
      const col=array(n,j=>[cx+side*((v?211:176)+i*(v?137:91)+9*Math.cos(j)),(v?200:173)+j*(v?104:99)+(i%2)*(v?5:30)+7*Math.sin(i+j),v?1.37:1.05]);
      slots.push(...col);
      const x=col[0][0];
      rows.push(g(x,v?151:137,
        p('M0 0V'+(v?1315:456),'#689138',v?111:78)+p('M0 0V'+(v?1315:456),'#a2c956',v?98:71)+
        rep(v?48:26,j=>g(Math.sin(j*3.45)*23,j*(v?27:18),p('M-7 1Q-4 6 11 0','#58863254',2.6)+
          e(-4,-5,8,2,'#f2fc9c61')))+
        rep(v?43:21,j=>g((j%2?1:-1)*34,16+j*(v?30:22),useSprite(j%5?'nb-tuft':'nb-bloom',0,0,.68)))));
    }
  }
  const patch=(state,n)=>{
    const tree=state===2;
    const leaf=tree?'#df953d':'#6fa933';
    const fruitCount=tree?6:state?4:1;
    return shadow(-8,6,29)+p('M-25 0L-6-18L25-9L7 11Z','#8f543a')+
      p('M-24-4L-6-20L26-11L6 7Z','#b57740')+
      p('M-1 0L0-23L-15-38M0-16L12-30M0-14L2-43','#703e24',5)+
      rep(6,i=>g(Math.cos(i*5)*14,-34+Math.sin(i*5)*10,o(0,0,12,leaf)+
        e(-3,-4,10,7,tree?'#ffc148':'#96d342')+o(-6,-7,3,'#ffffff60')))+
      rep(fruitCount,j=>fruit((j*13+n*7)%34-15,-28-(j*17+n*11)%23,.4+j%2*.06,tree&&j%2?'#a63a74':''))+
      (state===1?g(-12,-3,r(-8,-10,16,12,'#2f8fa2',3)+r(-10,-11,20,4,'#7cd6db',2)+
        p('M6-6L13-14M-7-9Q-19-14-11-2','#25929d',3)+hover(e(16,-10,2,4,'#7eeaff'),4)):
        useSprite('nb-bloom',-15,4,.82));
  };
  const spillway='M'+cx+' 12q-32 215 0 399t3 492t-1 822';
  for(let i=0;i<4;i++){
    const y=(v?308:170)+i*(v?269:106);
    bridges.push(g(cx,y,
      r(-141,-21,282,54,'#693b34',9)+rep(17,j=>r(-141+j*16.5,-25+(j%3),16,51,'#bb7941',4))+
      rep(2,j=>g(j?123:-123,12,r(-8,-47,17,58,'#6e4334',5)+e(0,-46,9,4,gold)+e(0,-46,5,2,'#be6330')))+
      shadow(0,16,105)+r(-80,-36,160,60,use('gardenwood'),5)+r(-77,-35,154,8,gold,3)+
      rep(2,j=>r(-71+j*130,-34,11,60,'#fdad55',3))+
      '<g data-pop="fruit">'+rep(s.bins[i],j=>fruit(-38+j*40,-47-j%2*6,1.18))+'</g>'+
      sign(0,-5,['On tree','Picked','Sorted','Packed'][i]+'  '+s.bins[i],
        ['pick','sort','pack'].indexOf(s.last)===i-1?gold:cream,17),v?1.21:1));
  }
  return meadow(s,'garden')+'<defs>'+shade('field','#f1d277','#a1bc57')+glow('dew','#fff6b5','#f7dd5a')+'</defs>'+
    d(5,r(0,99,w,h,use('field'))+terrace(s)+
    rep(2,i=>rep(v?5:8,j=>g(i?w/2+123+j*59:26+j*59,128,hedge(4,0,.92)+
      p('M0 5V-36','#8d4f35',6)+p('M-4-31H56','#a25e36',4)+p('M-4-33H56','#ffe1ad',1.5)+
      p('M10-30H32L21-13Z',paint[j%6]))))+
    '')+d(6,p(spillway,'#53734e',196)+p(spillway,'#eca653',182)+p(spillway,use('waterHome'),167))+
    rep(v?77:42,i=>g(cx+i*71%128-73,i*113%h,e(0,0,17,2,'#e2ffff8c')+(i%5?'':useSprite('nb-bloom',3,2,.87))))+
    rows.join('')+rep(2,i=>rep(v?23:12,j=>g(i?w-17:16,154+59*j,r(-4,-44,8,56,'#965c3a',3)+r(-9,-41,18,36,'#c98140',4)+e(0,-41,10,4,gold))))+
    rep(33,i=>useSprite('nb-bloom',i*197%w,120+i*41%(h-180),.57+i%4*.14))+
    rep(v?19:9,i=>fish(cx-55+i*31%104,127+i*107%(h-182),i))+
    bridges.join('')+
    rep(v?19:11,i=>g(i*137%w,124+i*83%(h-137),hover(e(-4,-4,4,6,cream)+e(5,-5,4,6,cream)+
      e(0,0,7,4,'#ffce22')+r(-2,-4,3,8,ink)+o(5,0,2,ink),8)))+
    rep(13,i=>hedge(i*95,h-7-i%4*9,.97))+
    rep(2,i=>g(cx+(i?75:-75),v?1330:602,pal(0,-13,i?'#9fc756':'#ffbc51',.59)+
      sign(0,0,['Pip','Moss'][i]+' · '+(s.skills[i]||'Idle'),mint,14),v?1.35:1))+
    workshops(s,slots,patch,'farmer',state=>state===2?p('M0 6L6-9L10-14M6-9V-17','#654b3f',3):
      r(0,-9,12,11,'#5badd0',2)+p('M11-7L16-12','#60c1da',3));
}

function crystal(x,y,k,c){
  return g(x,y,p('M-13-8L-2-37L11-30L14-4L2 2Z',c)+
    p('M-2-37L-3-13L10-29Z','#fff9')+p('M-3-13L11-30L14-4L2 2Z','#24163255')+
    p('M-12-9L-3-13L9-29M-3-13L1-1','#fff6',1.4),k);
}
function balance(x,y,k){
  return g(x,y,shadow(0,0,40)+p('M-15 0Q-2-9-4-34L0-51L6-34Q2-8 14 0Z','#a36736')+
    p('M0-4V-47M-21-35L24-40',gold,3)+o(0,-45,6,'#faf0a6')+o(0,-45,3,'#bb542e')+
    rep(2,j=>g(j?22:-21,j?-40:-35,p('M-11 19L0 0L11 19','#dfa558',1.8)+
      p('M-13 18Q-3 39 13 18Z','#e4a550')+p('M-12 18H12','#ffdd8b',3)))+
    r(-14,-4,28,5,gold,3),k);
}
export function merchantLayout({viewport:{w,portrait:v}}){
  const top=v?780:345,cx=w/2,k=v?.93:1.01;
  return {cx,top,k,scales:{x:cx-120*k,y:top+18*k,k},
    chest:v?{x:cx,y:1336,k:1.81}:{x:cx+121*k,y:top+14*k,k:1.03}};
}
function bazaar(s){
  const {w,h,portrait:v}=s.viewport,{cx,top,k}=merchantLayout(s);
  const goods=shopGoods();
  const slots=[],tunnels=[];
  for(const side of [-1,1]){
    for(let j=0;j<(v?13:7);j++){
      const count=v?(j===6?1:2):(j===1||j===3||j===5?3:4);
      const row=array(count,i=>[cx+side*((v?363:537)-i*(v?126:91)-(j%2?17:0)),(v?199:140)+j*(v?105:77)+14*Math.cos(.5*j+i*1.5),v?1.32:1]);
      slots.push(...row);
      const d='M'+(cx+side*620)+' '+row[0][1]+' '+row.map(([x,y])=>'L'+x+' '+y).join('');
      tunnels.push(p(d,'#352234',66)+p(d,'#885546',56)+p(d,'#5c3542',46)+
        '<path d="'+d+'" stroke="#a3765e" stroke-width="36" stroke-dasharray="27 4" fill="none"/>');
    }
  }
  const seam=(state,n)=>{
    const gems=['#67e9f2','#ad92ff','#67ecad','#f76b93'];
    const c=gems[n%4];
    const ore=crystal(-11,0,.77,c)+crystal(0,-2,1.3,c)+crystal(12,-3,.69,c);
    const coins=rep(3,j=>rep(j+2,i=>g(10*j-9,-i*6-3,e(0,1,8,4,'#a55f33')+e(0,-2,8,4,gold)+e(0,-3,5,2,'#ffe698'))));
    return o(0,-13,46,use('mineglow'))+shadow(-6,6,30)+
      rep(3,i=>g(8*i-13,i%2*5,e(0,0,7,3,'#a8642e')+e(0,-2,6,3,gold)))+
      (state===2?balance(0,0,.95)+crystal(-17,-19,.32,c):state===1?
        r(-18,-23,39,24,'#492345',4)+r(-19,-25,41,6,gold,3)+coins+r(-20,-8,42,12,'#a5533b',2)+
        r(-19,-8,40,3,gold)+r(-5,-9,10,12,gold,2)+o(0,-3,2,ink):ore);
  };
  const backing=g(cx,top,shadow(0,168,211)+
    p('M-213 169V-90C-185-277 172-277 209-91V169Z','#311933')+
    p('M-200 169V-84C-175-266 172-266 197-85V169Z','#49303f')+
    rep(12,i=>g(-169+i*31,-160,r(-8,0,30,292,'#311b2b',5)+r(-4,0,4,281,'#664539')))+
    rep(2,i=>g(i?193:-193,0,r(-12,-169,24,321,'#7d4133',5)+r(-8,-160,7,311,'#d98a46')+
      rep(3,j=>r(-15,-96+j*115,30,10,gold,3))))+
    rep(11,i=>g(-208+i*38,-194,p('M0 0H38V49Q19 80 0 49Z',i%2?'#ae3e49':'#ffd69b')+p('M0 45Q19 67 38 45','#f9ad62',3)))+
    rep(2,i=>g(i?123:-123,-83,r(-48,22,94,7,'#b56e32',3)+
      rep(5,j=>g(-36+j*18,-j%2*6,r(-4,-3,8,19,'#d8c2b5',2)+r(-5,-5,10,5,'#af6742',3)+
        o(0,13,9,paint[(i+j)%6])+o(-3,11,3,'#fff8'))))),k);
  const stall=g(cx,top,
    sign(0,-170,s.buyer+' · '+s.budget+' gold',gold,19)+
    sign(0,-112,'Hazard · '+s.hazard,'#ffaf90',18)+
    o(0,-4,127,use('mineglow'))+pal(0,23,'#82aba3',.95,true)+
    g(0,-51,p('M-33-7Q-18-57 18-45Q43-38 35-7Z','#bb5744')+
      p('M-32-6Q28-21 28-37L35-7Z','#f9b53d')+r(-36,-8,71,8,'#ffdb8d',4)+o(1,-12,7,'#83e4e3'))+
    '<g class="gm-drawn">'+balance(-120,21,1.8)+'</g>'+
    (v?'':'<g class="gm-drawn">')+rep(3,j=>crystal(87+j*26,19,1.2+j%2*.7,['#50efe7','#c077f7','#ea9c3e'][j]))+(v?'':'</g>')+
    r(-215,18,430,148,use('parchment'),13)+p('M-200 30H201V154H-201Z','#8d5437',3)+
    rep(2,i=>g(i?212:-212,93,r(-8,-82,16,166,'#88522f',8)+r(-6,-82,9,166,gold,7)+
      rep(2,j=>g(0,j?81:-81,o(0,0,10,'#934428')+o(0,0,7,gold)+o(-2,-2,3,cream)))))+
    rep(3,i=>g(-132+132*i,91,o(0,-12,43,'#5d3443')+o(0,-12,41,'#472338')+
      g(0,-12,goods[i],.51)+txt(0,51,['Health','Torch','Shield'][i]+' ×'+s.stock[i],18,'#53282d')))+
    sign(0,198,'Craft 3 · Sell '+s.price+' · Loan 4',gold,18),k);
  return '<defs>'+shade('minewood','#aa7340','#714539')+glow('mineglow','#ffd25d','#e98735')+
    shade('parchment','#ffe4ab','#d8a164')+shade('cavern','#130f24','#552441')+glow('opal','#a9f6ff','#843fe7')+'</defs>'+
    d(1,r(-20,-20,w+40,h+50,use('cavern')))+
    d(2,rep(120,i=>g(i*193%w,i*137%h,p('M-53 32L-24-39L15-58L54-24L71 25Z','#2b1932')+
      p('M-53 32L-24-39L15-58L-11-7L31-12Z','#542d43'),1+i%4*.19)))+
    d(3,tunnels.join(''))+
    d(4,rep(v?44:25,i=>g(i*59%w,h-20-i%2*11,crystal(0,0,.83+i%4*.55,'#704aa4')+o(0,-45,54,use('opal'))))+
      rep(v?25:15,i=>g(i*83-12,0,p('M-47-2H51L27 36L11 129L-31 57Z','#26142a')+p('M11 129L4 41L31 0H51L27 36Z','#532943'))))+
    d(5,rep(2,i=>g(cx+(i?1:-1)*(v?179:236),0,
      rep(v?12:6,j=>g(j%2?18:-16,79+j*121,o(0,0,46,use('opal'))+crystal(7,0,.67,'#6ccdd7')+
        crystal(-6,1,.55,'#ab93f9')))))+
    g(cx,v?512:142,
      p('M-106 0V-65A106 106 0 0 1 106-65V0Z','#190c28')+
      rep(11,i=>'<g transform="translate(0 -60) rotate('+(i*18-90)+')">'+
        r(-17,-125,34,42,'#735979',5)+r(-15,-125,29,29,'#98728c',5)+star(0,-109,.64,'#fbd2b9')+'</g>')+
      o(0,-65,101,use('opal'))+p('M-61 0V-65A61 61 0 0 1 61-65V0Z','#ce9dec87')+
      rep(9,j=>hover(star(j*47%110-53,-j*51%122,.54,cream),8)),v?1.22:.5)+backing+
      (v?g(cx,1291,shadow(0,45,140)+rep(2,j=>g(j?104:-99,32,crystal(-22,0,1.86,'#b47ce9')+
      crystal(20,0,1.45,'#7acced')))):'') )+
    (v?g(cx,1291,'<g class="gm-drawn">'+
      r(-78,-99,156,144,'#6b3440',18)+r(-67,-86,133,106,'#24112b',13)+
      rep(24,j=>g(j*39%119-53,-j*27%57,e(0,1,12,6,'#b47138')+e(0,-2,12,6,gold)+e(0,-4,6,3,'#ffed98')))+
      r(-74,-5,149,53,'#7d362f',6)+r(-76,-4,154,10,gold)+
      r(-11,-4,22,31,gold,3)+o(0,9,5,ink)+hover(star(5,-43,1.8,cream),4)+'</g>'):'')+
    stall+workshops(s,slots,seam,'knight',hammer);
}
