import {crowd} from './cast.js';
import {html} from '../ui.js';

export const cards={
  water:['Water for the City','Strategy','Open hillside sluices before the rains flood the old quarter.','#79eadf','Keepers','At four units, store water first. The cistern releases it in the dry season.',4],
  trade:['Archipelago Trade','Strategy','Carry three orders across the straits before the monsoon.','#ffd175','Sailors','The canal opens at high tide. Spend two silver to sail the coast without waiting.',4],
  temple:['City of the Pantheon','Strategy','Build three hilltop sanctuaries to welcome the festival.','#ffe4a0','Citizens','Each district needs a temple and either an offering or a hero before the quake.',4],
  village:['Forest Village','Survival','Help a mountain village survive eight days and two storms.','#aff1d6','Settlers','A herbalist protects the next storm. Every second shift in your trade adds one supply.',4],
  metro:['Twitch Metropolis','Strategy','Fit a whole working city on six lots without losing power.','#72efff','Planners','Reserve space for solar and a park. Building both homes and jobs earns bonus XP.',4],
  food:['Rival Food Truck Street','Rivalry','Win the lunch rush at the park or on the waterfront.','#ffcc94','Vendors','You share orders with rivals at your stop. A $4 menu attracts twice the share.',5]
};
const rep=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const g=(x,y,b,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${b}</g>`;
const r=(x,y,w,h,c,a=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${a}" fill="${c}"/>`;
const o=(x,y,a,b,c)=>`<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${c}"/>`;
const p=(d,c,w=0,l='none')=>`<path d="${d}" fill="${c}" stroke="${l}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
const t=(x,y,s,k=22,c='#fff9e5')=>`<text x="${x}" y="${y}" fill="${c}" text-anchor="middle" font-size="${k}" font-weight="750" font-family="Segoe UI, sans-serif">${html(s)}</text>`;
const drift=(x,y,d)=>`<animateTransform attributeName="transform" type="translate" values="0 0;${x} ${y};0 0" dur="${d}s" repeatCount="indefinite"/>`;
const depth=(n,b)=>`<g data-depth="${n}">${b}</g>`;
const gold='#ffdc82',mint='#8af9dc',ink='#12263bf2',shadow='#201b4347';
const chip=(x,y,w,s,c='#fff8df',sz=22)=>g(x,y,r(-w/2,4,w,45,shadow,15)+r(-w/2,0,w,44,ink,14)+r(7-w/2,0,w-14,2,c+'77')+t(0,30,s,sz,c));
const gleam=(x,y)=>g(x,y,o(0,0,21,21,'#ffd97c36')+o(0,0,10,10,'#ffca5645')+o(0,0,4,4,'#ffec91'));
const panel=(x,y,title,rows,c=gold)=>g(x,y,r(-127,5,254,54+rows.length*36,shadow,22)+r(-127,0,254,54+rows.length*36,ink,19)+
  t(0,33,title,21,c)+r(-102,46,204,2,'#ffffff28')+rows.map((a,i)=>t(0,74+i*36,a,20)).join(''));
const gradient=(name,colours)=>`<linearGradient id="${name}" x2="0" y2="1">${colours.map((c,i)=>`<stop offset="${i/(colours.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const fill=id=>'url(#'+id+')';
const sky={
  water:['#337da3','#91ded7','#fff2ae','#78855f','#36534b'],
  village:['#3b456f','#da8390','#ffeccf','#527793','#193151'],
  trade:['#4a9dc3','#74d8da','#ffdf9b','#36bfc1','#195c8c'],
  metro:['#201a52','#bc5186','#ff9d78','#473e79','#171f4a'],
  temple:['#84639a','#ffb178','#ffebad','#c47956','#74334e'],
  food:['#52b8d0','#ffcc9e','#ffeda5','#e78470','#5c4766']
};
function backdrop(id,urban=false){
  const [top,mid,horizon,a,b]=sky[id],city=id==='metro';
  const sun=city?910:250;
  return '<defs>'+gradient(id+'h',[top,mid,horizon])+gradient(id+'g',[a,b])+'</defs>'+
    depth(1,r(-25,-15,1250,460,fill(id+'h'))+rep(4,i=>o(sun,92,68+i*25,68+i*25,i?'#fff1a423':'#ffefad'))+
      rep(20,i=>r((i*247)%1300-60,46+(i*83)%113,42+i%4*48,5,'#fff9dd55',4)))+
    depth(2,urban?rep(26,i=>g(i*51-15,160-i*37%103,r(0,0,52,200,a,2)+r(8,-8,33,10,a)+rep(10,j=>r(7+22*(j%2),8+Math.floor(j/2)*16,12,6,'#fff6af88')))):
      rep(12,i=>g(121*i-90,54+i*71%90,p('M-193 189L0 0L179 188Z',a)+p('M0 0L25 125L179 188Z',b+'77')+p('M-52 51L0 0L50 52L20 39L12 47L0 35L-27 53L-19 36Z','#fffdda94'))))+
    depth(3,p('M-20 160Q150 114 326 176T670 178T987 145T1224 166V460H-20Z',b)+
      r(-25,182,1250,280,fill(id+'g')))+
    depth(4,rep(65,i=>r(i*277%1230-30,187+i*71%249,12+i*53%109,city?5:3,i%2?'#ffdb9655':'#fff7cb40',2)));
}
const dust=(snow=false)=>'<g>'+drift(10,snow?52:-32,8)+rep(snow?75:30,i=>o((i*79)%1210,(i*219)%479-35,1+i%3,1+i%3,snow?'#fffeffb9':'#ffe89091'))+'</g>';

// Orthographic projection, yaw 45° and pitch arcsin(1 / sqrt(3)).
const ratio=1/Math.sqrt(3);
const project=(u,v,k)=>[(u-v)*k,(u+v)*k*ratio];
function block(w,h,top,light='#cd9469',dark='#88556a'){
  const d=w*ratio;
  return p(`M${-w} 0L0 ${d}v${h}l${-w} ${-d}Z`,light)+
    p(`M${w} 0L0 ${d}v${h}l${w} ${-d}Z`,dark)+p(`M${-w} 0L0 ${-d}L${w} 0L0 ${d}Z`,top);
}
function tile(x,y,size,top,b,focus=false){
  const d=size*ratio;
  const line=p(`M${-size} 0L0 ${-d}L${size} 0L0 ${d}Z`,'transparent',5,mint);
  return g(x,y,'<g class="bu-tile">'+o(14,28,size,d,shadow)+block(size,22,top)+
    (focus?line+o(0,0,size*.25,d*.27,'#ffeed0aa'):'')+
    '<g opacity="0">'+line+'<set attributeName="opacity" to="1" begin="mouseover" end="mouseout"/></g>'+
    o(14,9,size*.57,d*.45,shadow)+b+'</g>');
}
function pine(x,y,k=1,snow=false){
  return g(x,y,o(8,0,23,9,shadow)+r(-5,-35,10,36,'#714145')+rep(3,i=>g(0,-11-i*16,
    p('M-24 0L0 -48L24 0L0 10Z','#205255')+p('M-24 0L0 -48L-3 5Z',snow?'#d0eff6':'#88c94d')+
    p('M0 -48L24 0L-3 5Z',snow?'#79aec8':'#389362'),1-i*.14)),k);
}
function roof(x,y,k=1,snow=false){
  return g(x,y,g(0,-41,block(39,41,'#fbcea3','#f6b674','#8b5155'))+
    p('M-47 -42L0 -91L48 -42L0 -15Z',snow?'#83bcd3':'#9d3940')+
    p('M-47 -42L0 -91V-15Z',snow?'#e1ffff':'#f47d48')+
    p('M-47 -42L0 -15L48 -42','none',5,snow?'#fff7f5':'#ffb557')+
    p('M-26 6V-19L-11 -11V15Z','#603846')+r(11,-10,12,14,'#ffdb70',2)+gleam(17,-4)+
    r(15,-86,9,32,'#743c4c')+r(13,-87,13,5,'#fdcda1')+
    '<g>'+drift(6,-5,4)+o(17,-96,7,6,'#ffedd683')+o(7,-109,11,8,'#ffecc863')+'</g>',k);
}
function colonnade(){
  return g(0,-12,block(46,12,'#ffefc1','#f9bd85','#ac6155'))+
    [-1,1].map(m=>rep(4,i=>g(m*(i*13+1),13-i*7.5,r(-5,-51,10,51,'#fff6c7')+r(1,-49,4,49,'#e09866')+r(-6,-5,12,6,'#ffdda2')))).join('')+
    g(0,-69,block(49,8,'#ff9253','#fde4a5','#c57357'))+p('M-49 -69L-24 -104L0 -41Z','#fff5cf')+
    p('M-24 -104L23 -129L49 -69L0 -41Z','#ce4940')+o(-25,-74,7,8,gold);
}
function temple(s){
  const models={market:()=>roof(0,0,.78),homes:()=>roof(-15,0,.56)+roof(14,7,.62),
    temple:colonnade,hero:()=>g(0,-12,block(26,16,gold))+r(-5,-90,9,91,'#844442')+
      p('M-1 -89L30 -89L19 -74L30 -61L-1 -61Z','#ee5659',2,gold),
    offer:()=>g(0,-23,block(25,25,'#ff8054','#fbd494'))+g(0,-32,gleam(0,0),2)+p('M0 -22Q-20 -37 7 -68Q4 -54 11 -45Q23 -27 0 -22Z',gold)};
  let town='';
  for(let i=0;i<9;i++){
    const row=Math.floor(i/3),[x,y]=project(i%3-1,row-1,97),building=s.tiles[i],lost=s.ruined.includes(row);
    const model=lost?g(0,-8,block(25,12,'#bc957c')):building?models[building]():
      t(0,7,i+1,26,'#7c3b3b');
    town+=tile(600+x,241+y,95,lost?'#b68d79':row===s.day?'#ffd985':'#c7b575',model,s.tiles.length===i);
  }
  return backdrop('temple')+rep(14,i=>pine(i<7?i*43:930+(i-7)*42,278+i%3*50,1.2+i%2*.65))+
    town+panel(155,29,s.deity.toUpperCase()+' DISTRICT',['Plots '+(s.tiles.length-s.day*3)+'/3',s.safe?'Shield active':'Exposed to quake','Goods '+s.goods])+
    panel(1044,28,'FESTIVAL',[s.shrines+'/3 sanctuaries',s.festivals+' past feasts'],mint)+dust();
}
function tower(floors,color){
  const height=12+floors*17;
  return g(0,-height,block(43,height,'#b0c8e1','#5360a3','#2c335f')+
    rep(floors,i=>rep(4,j=>[-1,1].map(m=>g(m*(6+10*j),22-j*5.77+17*i,p('M-3 0l6 '+(-m*3.4)+'v9l-6 '+(m*3.4)+'Z',(i+j)%4?color:'#292648'))).join('')))+
    g(0,-6,block(45,6,'#7f8ed2',color,color))+g(0,-14,block(20,10,'#c0d7ff','#7b7ec3','#56599a'))+r(-2,-39,4,24,color)+gleam(0,-39));
}
function metro(s){
  const models={Homes:()=>tower(4,'#90f2f9'),Jobs:()=>tower(6,'#f797df'),Park:()=>pine(-14,5)+pine(16,-4,.78),
    Solar:()=>rep(3,i=>g(i*25-27,i*14-10,r(0,-30,5,30,'#638fb2')+p('M-9 -18L7 -56L30 -43L14 -5Z','#3837a7',3,'#94e8ff')+p('M2 -12L18 -49M-1 -37l22 13','none',2,'#899aff')))};
  let blocks='';
  for(let i=0;i<6;i++){
    const [x,y]=project(i%3-1,Math.floor(i/3)-.5,111),lot=s.lots[i];
    blocks+=tile(602+x,248+y,108,'#6273a5',lot?models[lot]():t(0,9,i+1,28),s.lots.length===i);
  }
  return backdrop('metro',true)+rep(10,i=>g(i<5?20+52*i:951+55*(i-5),403-i%3*36,tower(5+i%4,'#86dedf'),.97))+
    panel(158,24,'DISTRICT '+s.district,['Homes '+s.homes+'/6','Jobs '+s.jobs+'/6',s.blackouts+' blackouts'],mint)+
    panel(1040,24,'SERVICES',['Grid '+s.power,'Road '+Math.max(0,s.traffic)+'/4'],s.power<0?'#ff8877':gold)+blocks+dust();
}
function boat(x,y,back,k){
  return g(x,y,'<g>'+drift(0,4,2.4)+'<g transform="scale('+(back?-1:1)+' 1)">'+
    o(0,13,87,11,'#16426780')+p('M-77 -6L79 -13L55 16H-51Z','#743347',4,'#ffca79')+
    rep(6,i=>o(-42+i*18,3,4,4,gold))+r(-3,-126,6,116,'#783748')+
    p('M5 -112Q36 -108 38 -91L4 -95Z','#f46063')+
    p('M6 -95Q66 -60 57 -26Q22 -33 6 -21Z','#fff2c0')+
    p('M-8 -88L-61 -20Q-27 -35 -8 -23Z','#ffba74')+
    p('M11 -79Q42 -59 48 -38','none',6,'#f78855')+'</g></g>',k);
}
function trade(s){
  const pos=s.port?775:425;
  const channel=p('M300 256Q590 71 907 254','none',8,s.high?mint:'#ffae86')+
    '<g stroke-dasharray="10 15">'+p('M304 295Q600 445 906 295','none',6,gold)+'</g>';
  return backdrop('trade')+channel+
    [0,1].map(i=>{
      const x=i?995:205;
      return tile(x,247,180,'#ffe69b',
        pine(-73,-18,1.36)+pine(-45,0,.9)+roof(26,-5,1.27)+roof(71,14,.75)+
        r(-28,6,60,51,'#8d5e44',5)+rep(6,j=>r(-33,8+j*9,70,6,'#ffc57b')),i!==s.port)+
        chip(x,354,223,i?'Palm Quay':'Pearl Cay',i===s.port?gold:mint);
    }).join('')+
    chip(600,24,332,s.loaded?'Cargo · '+s.loaded:'Hold empty')+
    chip(600,81,312,s.high?'High tide · Canal':'Low tide · Wait',s.high?mint:gold)+
    chip(s.port?205:995,34,247,'Order · '+s.order,gold)+
    '<g>'+(s.sailed?'<animateMotion path="M'+(s.port?-350:350)+' 0Q'+(s.port?-175:175)+' '+(s.last==='coast'?122:-122)+' 0 0" dur="1.25s" fill="freeze"/>':'')+
    boat(pos,292,s.port,1.07)+'</g>'+
    chip(600,380,304,'Coast · 2 silver',gold);
}
function wheel(x,y,moving){
  return g(x,y,'<g>'+(moving?'<animateTransform attributeName="transform" type="rotate" values="0;360" dur="5s" repeatCount="indefinite"/>':'')+
    rep(10,i=>`<g transform="rotate(${i*36})">${r(-3,-48,6,48,'#6d3540')+r(-15,-49,30,12,'#9d4c38',2)+r(-12,-48,23,4,gold)}</g>`)+
    o(0,0,12,12,'#662e33')+o(0,0,6,6,gold)+'</g>');
}
function water(s){
  return backdrop('water')+rep(24,i=>pine(i*58-38,178+i%4*61,1.34))+
    [0,1].map(i=>{
      const d=i?'M625 158L906 295':'M575 158L294 295',flow=s.last===(i?'baths':'mills');
      return p(d,'none',61,'#905545')+p(d,'none',51,'#eac281')+p(d,'none',37,flow?'#58e7fd':'#217997')+
       '<g stroke-dasharray="12 42">'+p(d,'none',5,'#aff4ee')+
       '<animate attributeName="stroke-dashoffset" from="54" to="0" dur="1s" repeatCount="indefinite"/></g>';
    }).join('')+
    tile(600,143,154,'#85bb55',block(123,10,'#49bcd7','#5f95c4','#3682ad')+
      rep(s.units,i=>o(-63+i*42,0,14,14,'#fff2cf')+o(-63+i*42,-3,10,10,'#46ebf7')),s.danger)+
    tile(248,297,159,'#9bbf62',roof(-26,-12,1.52)+wheel(36,0,s.mills>0),s.last==='mills')+
    tile(951,297,159,'#96c372',colonnade()+g(0,43,block(49,8,'#5eeee4')),s.last==='baths')+
    tile(600,326,81,'#e3b063',g(0,-34,block(47,39,s.tank?'#48eaff':'#97524b','#a57455')),s.last==='tank')+
    chip(600,17,287,(s.danger?'Overflow':'Reservoir')+' · '+s.units,s.danger?'#ff906f':mint)+
    chip(212,56,274,s.spillway?'Spillway open':'Floods · '+s.floods)+
    chip(989,56,276,s.next?'Next rain · '+s.next:'Final season')+
    chip(248,375,258,'Mills · '+s.mills+'/5',gold)+chip(951,375,258,'Baths · '+s.baths+'/3',mint)+chip(600,375,229,'Reserve · '+s.tank)+dust();
}
function village(s){
  const names=['Food','Coats','Fuel'];
  const piles=[0,1,2].map((i)=>{
    const x=204+i*395,y=i===1?268:311;
    return tile(x,y,173,'#d8e9f4',pine(72,-17,1.48,true)+pine(-84,3,.99,true)+roof(-18,-9,1.42,true)+
      g(39,-16,[
        wheel(3,-3,!!s.stock[0]),
        p('M-15 -63L-42 -45L-33 -28L-22 -34L-22 3H22V-34L33 -28L42 -45L15 -63Z','#c34152',4,'#ffe5ce')+
          p('M-12 -61Q0 -45 12 -61M0 -51V-2','none',4,'#ffdaa2'),
        rep(3,j=>g(5*j,-j*16,r(-22,-12,53,16,'#884643',6)+o(-18,-4,8,8,'#ffc575')+o(-18,-4,4,4,'#c76a4b')))
      ][i],.77)+
      rep(Math.min(9,s.stock[i]),j=>g(9+(j%3)*22,54-Math.floor(j/3)*18,
        r(-11,-19,21,23,['#feaa4b','#a375b0','#87464c'][i],6)+r(-11,-16,21,4,'#fff1c3'))),
      i===s.risk&&!s.ward)+chip(x,373,239,names[i]+' · '+s.stock[i]+'/'+(i===1?4:6),i===s.risk&&!s.ward?'#ffad9e':mint);
  }).join('');
  return backdrop('village')+rep(34,i=>pine(i*38-19,225+i%3*31,1+i%5*.26,true))+
    piles+dust(true)+chip(603,33,329,s.ward?'Shelters ready':'At risk · '+names[s.risk],s.ward?mint:'#ffbcaf')+
    chip(201,61,231,'Day '+Math.min(8,s.turn+1)+' of 8')+chip(999,61,231,'Crests · '+s.crests,gold);
}
function van(x,i,y=320){
  const base=i?'#7147a6':'#bd3434',tint=i?'#c299ea':'#fc9155';
  return g(x,y,o(0,8,183,21,shadow)+r(-159,-142,251,143,base,17)+r(66,-106,88,110,tint,22)+r(101,-95,48,53,'#28496a',13)+
    r(-159,-141,250,123,tint,15)+r(-129,-116,187,81,'#713247',6)+
    rep(7,j=>g(-118+j*23,-44,r(-3,-23,7,10,gold)+r(-7,-16,14,17,['#bcec89','#ffb655','#fa8d7b'][j%3],3)))+
    r(-140,-47,208,11,'#fff0bd',5)+rep(10,j=>r(-150+j*23,-135,23,35,j%2?base:'#fff3d3',8))+
    [-102,95].map(w=>o(w,0,29,29,'#372c45')+o(w,0,17,17,'#727381')+o(w,0,8,8,'#edeae6')).join('')+
    r(-127,-191,182,58,base,22)+t(-36,-153,i?'BOBA':'TACO',31)+
    (i?r(70,-207,53,68,'#fff1dc',11)+r(77,-193,40,48,'#efb170',10)+p('M89 -233L99 -162','none',7,'#50305d')+
      rep(6,j=>o(86+10*(j%3),-153-10*Math.floor(j/3),4,4,'#442342')):
      p('M48 -150Q102 -252 146 -150Z','#ffaf36',6,'#fcea8a')+rep(6,j=>o(62+j*14,-157,9,8,j%2?'#e85442':'#69ab6b'))));
}
function food(s){
  return backdrop('food',true)+depth(5,r(-12,300,1224,160,'#4d3b5d')+r(-12,293,1224,13,'#ffc083')+rep(22,i=>r(i*59,390,29,4,'#e8c6a4')))+
    van(204,0)+van(998,1)+chip(204,14,264,'Park · '+s.taco+'/10',gold)+chip(998,14,264,'Pier · '+(10-s.taco)+'/10',mint)+
    panel(600,33,s.done?'FINAL':'RUSH '+(s.n+1),['Budget $'+s.budget,'Unit cost $2'],gold)+
    rep(10,i=>g(410+40*i,315+(i%3)*17,'<g>'+drift(i<s.taco?-22:22,-4,1+i%3*.4)+
      o(0,5,20,7,shadow)+r(-13,-39,26,42,i<s.taco?'#ffd97f':'#8eedd8',12)+o(0,-47,17,16,i%3?'#ffd198':'#c47f5d')+
      r(-18,-66,36,13,'#532c43',7)+o(i<s.taco?-8:8,-47,3,4,'#472643')+'</g>'))+
    (s.results.length?s.results.map((c,i)=>chip(312+576*i,367,557,c.label+' · '+(c.price?(c.type?'Boba':'Taco')+' $'+c.price+' × '+c.sold:'Closed')+' · Total $'+c.xp,i?mint:gold)).join(''):
      chip(600,368,540,'Three rushes · Highest profit wins',gold));
}

// Broadcast maps share architectural symbols, while retaining independent play areas.
// The same projection as the desktop cards keeps streets and tiles at 45° yaw.
function world(s,id,colours,models){
  const {w,h,portrait}=s.viewport;
  const idOf=key=>'bd-'+id+'-'+key;
  const stamp=(key,x,y,k=1)=>g(x,y,'<use href="#'+idOf(key)+'"/>',k);
  const defs='<defs>'+gradient(idOf('base'),colours)+Object.entries(models)
    .map(([name,b])=>'<g id="'+idOf(name)+'">'+b+'</g>').join('')+'</defs>';
  const marker=(x,y,title,c=gold,width=170)=>g(x,y,r(-width/2,-15,width,31,ink,9)+
    r(9-width/2,-15,width-18,2,c)+t(0,6,title,17,c));
  const campaign=s.campaign?marker(w/2,h-(portrait?129:77),s.campaign.unit+' '+s.campaign.n+'/'+s.campaign.total+'   ·   '+s.campaign.cleared+' won',mint,236):'';
  return {w,h,up:portrait,stamp,marker,campaign,defs,
    base:rectMap(w,h,fill(idOf('base')))};
}
const rectMap=(w,h,c)=>r(-22,-22,w+44,h+44,c);

// Every worksite owns its production meter. Seat order stays independent of
// latest action, rank and skill, keeping each person's landmark easy to find.
function industrialModel(id,line,active){
  const c=line?mint:gold;
  const smoke=active?'<g>'+drift(6,-10,1.4)+o(-4,-45,6,6,'#fff7d6bc')+o(3,-50,4,5,'#fffefd7b')+'</g>':'';
  if(id==='trade')return '<g>'+drift(0,2,2.6)+
    p('M-62 8Q-16 17 35 7M-51 13Q-38 17 -24 16','none',2,'#acf2e6')+
    p('M-52 -4L37 -8L24 10H-32Z','#764044',3,'#ffc071')+r(-3,-60,3,56,'#593246')+
    p('M0 -58Q31 -35 29 -17L0 -13Z',line?'#fff4c6':'#ff967a',2,c)+
    p('M1 -53L23 -21L1 -17Z',line?'#4c9fa2':'#b54d4b')+
    p('M-4 -60L-22 -54L-4 -49Z',line?'#5afddf':'#ffd35c')+
    (active?g(13,-11,block(10,6,c)):'')+'</g>';
  const base=o(2,5,41,13,'#2b23494a')+g(-5,-2,block(36,8,id==='metro'?'#526489':id==='village'?'#e3f7fe':'#e0b56c',
      id==='metro'?'#394575':'#a87657',id==='metro'?'#202745':'#684758'));
  if(id==='water')return base+g(1,-15,block(28,16,line?'#48e0e8':'#f2d7ad','#daa06d','#c78253'))+
    p('M-32 -15L-8 -42L23 -53L30 -19L5 -5Z',line?'#e8c898':'#d7553c')+
    p('M-32 -15L-8 -42L5 -5Z','#ffeab7')+
    (line?g(6,-3,block(25,8,active?'#70faff':'#3eacc0'))+rep(2,i=>p('M'+(i*13-5)+' -1q4 -17 9 -6','none',3,'#ccfff2')):
      g(6,-4,wheel(11,-9,active),.39));
  if(id==='village')return base+
    r(-18,-30,27,35,'#bd7653')+r(-11,-48,8,24,'#774348')+
    p('M-25 -24L-6 -40L14 -30L18 -21Z','#dbc2a2',4,'#effcff')+
    r(-12,-17,13,15,active?'#ffd875':'#522f39',3)+smoke+
    (line?rep(3,j=>g(17-j*3,8-j*9,r(-11,-12,25,12,'#8e5143',5)+o(-10,-6,5,6,'#f1c276'))):
      r(5,-20,22,23,'#914844')+rep(3,j=>o(9+j*6,-21,4,9,j%2?'#b1e0e5':'#afdfd1')));
  if(id==='temple')return base+g(3,-15,block(22,17,'#ffdb99','#edaf6e','#ae6053'))+
    (line?r(-9,-41,21,24,'#f9edcf',4)+o(1,-47,9,10,'#fff7d8')+r(-15,-39,30,9,'#edab70',3):
      rep(3,j=>g(-10+j*11,-15,o(0,-7,9,13,j%2?'#e38543':'#b6582e')+o(0,-18,6,3,'#ffe1a2')+r(-8,-11,16,4,c))))+
    (active?gleam(0,-41):'');
  if(id==='food')return o(0,2,38,10,shadow)+
    r(-24,-32,53,36,line?'#674283':'#be4554',6)+rep(2,j=>r(-19+j*38,-56,4,31,'#52334f'))+
    rep(5,i=>r(-26+i*11,-54,11,13,i%2?'#ffeab7':line?'#bf8aff':'#ff7363',3))+
    r(-24,-30,55,6,'#ffe39a',3)+rep(3,j=>g(-13+j*15,-29,line?
      r(-4,-11,9,10,mint,2)+r(-1,-15,2,6,'#f6f6c3'):
      p('M-7 0Q-7 -15 7 -3V0Z','#ffd76b',1,'#eb9b45')))+
    (active?smoke:'');
  return base+(line?
    r(-20,-34,46,29,'#ed7486',7)+r(-17,-31,40,12,'#152f56',5)+
      rep(2,j=>o(-11+27*j,-3,5,6,'#212743')+r(-14+j*27,-15,6,4,mint))+
      p('M0 -35L9 -41L0 -46L-8 -41Z','none',2,'#efb6c4'):
    g(-5,-20,block(25,20,'#99d4f3','#517cca','#343878'))+
      p('M-21 -11L-8 -43L26 -28L13 4Z','#24388b',2,mint)+
      p('M-17 -19l34 15M-13 -31l34 15M8 -35L-5 -4','none',1.8,'#93d5ff'))+(active?gleam(6,-27):'');
}

function evening(s,id,body){
  const {w,h}=s.viewport;
  const cold=['village','metro','trade'].includes(id);
  const night=['metro','food','village'].includes(id);
  const key=id+'-grit',shade=id+'-shade',ray=id+'-ray';
  const overlay=rep(92,i=>o(i*37%141,i*73%97,.55+i%3,.65,i%3?'#fff3cc2a':'#120e322f'));
  const defs='<defs><pattern id="'+key+'" patternUnits="userSpaceOnUse" width="141" height="97">'+overlay+'</pattern>'+
    '<radialGradient id="'+shade+'" cx=".48" cy=".42" r=".69"><stop stop-color="#fffdb8" stop-opacity=".04"/>'+
    '<stop offset=".57" stop-color="#fff5ce" stop-opacity="0"/>'+
    '<stop offset="1" stop-color="'+(cold?'#0c1538':'#46223a')+'" stop-opacity="'+(night?.64:.33)+'"/></radialGradient>'+
    '<linearGradient id="'+ray+'" x2=".3" y2=".85"><stop stop-color="'+(cold?'#a2e8ff':'#ffe197')+'" stop-opacity=".18"/>'+
    '<stop offset=".7" stop-color="#fff1a2" stop-opacity="0"/></linearGradient></defs>';
  return defs+body+rectMap(w,h,fill(key))+rectMap(w,h,fill(shade))+
    (night?'':rep(3,i=>g(26+i*125,0,p('M-156 0H3L389 562H211Z',fill(ray)))));
}
// Small neighbourhood props vary across occupations and districts.
function yardProps(id,variant){
  const night=id==='metro',market=id==='food',winter=id==='village';
  if(id==='trade')return p('M-61 5Q-32 18 34 6M-57 11Q-34 20 -24 16','none',1.5,'#b4fff7ad');
  const lamp=r(-2,-32,4,33,'#482e39')+r(-5,-34,10,14,'#f9bc65',3)+
    r(-3,-32,6,9,'#fffce0',3)+o(0,-27,19,19,'#ffb55340')+o(0,-27,30,30,'#ffc44f1c');
  const stone=rep(5,j=>o(-18+j*8,j%2*5,6,4,winter?'#83a5c6':'#a99674'));
  const forest=winter?pine(0,0,.46,true):shrub(0,0,.45);
  const banners=r(-1,-36,3,40,'#713b38')+p('M0 -37L19 -28L2 -20Z',variant%2?'#ff6658':'#f4b741');
  const marketTable=rep(2,j=>g(9*j,-8*j,r(-9,-9,18,13,'#ad5a3d')+r(-7,-8,16,3,'#e79556')+r(-4,-14,6,6,'#ffe393')));
  const prop=market?[banners,lamp,marketTable][variant%3]:night?[lamp,forest,marketTable,banners][variant%4]:
    [forest,lamp,banners,marketTable,forest][variant%5];
  return (night?'':g(1,15,stone,.83))+g(variant%2?31:-32,-9,prop,variant%3===0?.72:.93);
}
function roadLights(w,h,snow){
  return rep(Math.ceil(h/88),i=>g((i%2?w-78:86)+Math.sin(i*1.9)*19,230+i*84,
    snow?g(0,0,pine(0,0,1,true)+pine(36,9,.74,true)+o(12,11,43,9,'#16255150')):
      rep(3,j=>g(j*31-37,j%2*17,mansion(j%2?'#bb462f':'#d4573e',false),.59))));
}
function warmingLight(s,x,y){
  const intensity=s.heat===2?1:s.heat===1?.83:.57;
  return g(x,y,'<defs><radialGradient id="hearthlight"><stop stop-color="#ff9f32" stop-opacity=".79"/>'+
    '<stop offset=".36" stop-color="#ff7622" stop-opacity=".5"/><stop offset="1" stop-color="#ff881f" stop-opacity="0"/></radialGradient></defs>'+
    '<g><animate attributeName="opacity" values=".88;1;.95;.91;1;.88" dur="2.55s" repeatCount="indefinite"/>'+
    o(0,0,310,195,'url(#hearthlight)')+'</g>',intensity);
}
function coastRoad(w,h,snow,spots){
  const [x,y]=spots[snow?1:0];
  return rep(snow?7:4,i=>{
    const u=w*.5+Math.cos(i*(snow?.94:1.65))*w*.65,v=Math.max(h>800?330:226,h*.55+Math.sin(i*(snow?.94:1.65))*h*.58);
    const d='M'+x+' '+y+'Q'+(x*.3+u*.7)+' '+(v*.34+y*.66)+' '+u+' '+v;
    return lane(d,snow?'#3d5576':'#cbac80',snow?18:17,snow?'#97a8c7':'#a48358')+
      '<g stroke-dasharray="6 13 5 14">'+p(d,'none',10,snow?'#7089aa':'#ecd296')+'</g>';
  });
}
function promenade(w,h,up){
  return rep(up?5:4,i=>g(0,up?522+i*205:284+i*81,
    r(-10,-12,w+20,26,'#371d405c')+r(-10,-12,w+20,3,'#ffd6a342')+
    rep(Math.ceil(w/55),j=>r(55*j-4,-9,53,18,j%3?'#b9686a64':'#85475788',4))));
}

function workyard(s,id,places,theme,k,marker){
  if(!s.crew?.length)return '';
  const prefix='ws-'+id;
  const defs='<defs>'+rep(10,i=>'<g id="'+prefix+'yard'+i+'">'+yardProps(id,i)+'</g>')+rep(4,i=>'<g id="'+prefix+i+'">'+industrialModel(id,i%2,i>1)+'</g>')+'</defs>';
  const sites=s.crew.map((m,i)=>{
    const [x,y]=places[i%places.length],b=s.worksites?.[i]||{},n=b.line>=0?b.line:i%2;
    const tone=n?mint:gold;
    const charge=b.charge||0,ready=m.number===s.focus;
    const rod=charge===2?'#84f7ad':tone;
    const emblem=b.produced||0;
    return g(x,y,'<use href="#'+prefix+'yard'+((i*47+Math.floor(i/3))%10)+'"/>'+
      (id==='trade'?'':p('M-24 11L22 -8L53 12L12 24Z','#15132a3a'))+
      (ready?o(0,-7,47,26,'#ffe4705c'):'')+'<use '+(id==='trade'?'class="gm-drawn" ':'')+'href="#'+prefix+(n+(charge?2:0))+'"/>'+
      r(-13,8,42,10,ink,5)+rep(2,j=>r(-10+j*19,10,17,6,j<charge?rod:'#7c7880',3))+
      (charge===2||emblem?g(24,-23,o(0,0,11,11,ink)+t(0,5,charge===2?'✓':emblem,13,tone)):'')+
      (ready&&charge?'<g>'+drift(2,-7,1.75)+rep(6,j=>o(17*Math.sin(j),-34-13*Math.cos(j),1+j%2,1+j%2,tone))+'</g>':''),k);
  }).join('');
  const crew=crowd(s,(_,i)=>{
    const [x,y]=places[i%places.length];
    return [x-27*k,y+(id==='trade'?-6:10)*k,k*1.02];
  },theme);
  const stats=(s.workshop||[]).map((b,j)=>marker(s.viewport.w/2+((j-.5)*154),s.viewport.portrait?105:76,
    b.item+'  '+b.n+'/'+b.target,j?mint:gold,147)).join('');
  return defs+sites+crew+stats;
}
function sitePool(s,list){
  const n=s.crew?.length||0;
  if(!n)return [];
  return Array.from({length:n},(_,i)=>list[Math.floor((i+.5)*list.length/n)]);
}
const shrub=(x,y,k=1)=>g(x,y,o(5,1,25,9,'#15354450')+r(-4,-37,8,38,'#6f473a')+
  o(0,-39,28,31,'#2e6951')+o(-6,-48,24,25,'#6fae4e')+o(-15,-51,13,14,'#bed864')+
  o(5,-63,13,11,'#8fc655')+o(12,-44,12,10,'#478c49'),k);
const lane=(d,tone,width,ink)=>p(d,'none',width+6,ink)+p(d,'none',width,tone);
function mansion(color,night){
  const roofline=night?'#97c3d8':'#ffe9b4';
  return g(0,-31,block(41,38,roofline,night?'#485776':'#ffe8b7',night?'#222b58':'#bb8159'))+
    p('M-44 -31L-17 -69L24 -92L44 -31L0 -6Z',color)+
    p('M-44 -31L-17 -69L0 -6Z',roofline)+
    p('M-17 -69L24 -92L44 -31L0 -6Z','#341c462f')+
    rep(5,i=>p('M'+(-12+i*4)+' '+(-56+i*11)+'l39 -22','none',2,'#ffffff4f'))+
    p('M-39 -32L-18 -66L0 -6L44 -31','none',4,night?mint:'#ffc382')+
    rep(4,i=>g(7+i*9,11-i*5,r(-3,-13,6,13,'#603950')+r(-2,-12,4,9,night?gold:'#93384d')))+
    r(-24,-17,12,22,'#65413d',4)+o(-19,-32,5,6,gold)+
    p('M-19 4L-43 18L-30 27L-10 11Z','#ad9569')+shrub(-48,8,.45);
}

function urban(s,greek){
  const id=greek?'temple':'metro',lots=greek?s.tiles:s.lots;
  const {w,h,up,defs,base,stamp,marker,campaign}=world(s,id,greek?['#fcbe72','#c4b855','#798c45']:['#384669','#433e72','#1b254d'],{
    oak:shrub(0,0),house:mansion(greek?'#cf4b34':'#4893a4',!greek),
    block:greek?mansion('#bf7234',false):tower(4,'#63daf0'),hall:greek?colonnade():tower(7,'#e88fea'),
    lamp:r(-2,-34,4,35,'#603743')+r(-6,-39,12,14,gold,4)+gleam(0,-34)
  });
  const a=s.crew?.length?(up?106:81):up?121:greek?117:134,rows=greek?3:2,mid=(rows-1)/2,cx=w/2,cy=h*.53;
  const xy=(u,v)=>{const [x,y]=project(u,v,a);return [x+cx,y+cy];};
  const path=(u,v,x,y)=>'M'+xy(u,v).join(' ')+'L'+xy(x,y).join(' ');
  let streets='',town='',central='',light='';
  for(let j=-8;j<=8;j++){
    const d=path(j+.5,-11,j+.5,11)+path(-11,j-mid+.5,11,j-mid+.5);
    streets+=lane(d,greek?'#e9c68e':'#22304d',up?41:33,greek?'#ac8558':'#7080ab')+
      '<g stroke-dasharray="5 17">'+p(d,'none',greek?4:2,greek?'#bc945875':'#ffd99c')+'</g>';
  }
  const plots=[];
  for(let z=-15;z<16;z++)for(let i=-10;i<11;i++){
    const j=z-i,[x,y]=xy(i,j-mid);
    if(x>54&&x<w-54&&y>(up?182:122)&&y<h-(up?184:104)&&(i< -1||i>1||j<0||j>=rows))plots.push([x,y]);
  }
  const seats=sitePool(s,plots);
  for(let z=-15;z<16;z++)for(let i=-10;i<11;i++){
    const j=z-i,[x,y]=xy(i,j-mid);
    if(x< -a||x>w+a||y< -100||y>h+180)continue;
    const code=Math.abs(i*23+j*37+711);
    if(i< -1||i>1||j<0||j>=rows){
      if(seats.some(([u,v])=>x===u&&y===v)){
        town+=g(x,y,block(a-24,7,greek?['#d49b59','#d3b356','#ce9955','#a5af4a'][code%4]:
          ['#57527e','#4f6182','#564a7b','#3b6776'][code%4],greek?'#dd8a5b':'#403973',greek?'#9b5638':'#2c2153')+
          rep(6,q=>g(Math.sin(q+code)*27,Math.cos(q+code)*15,o(0,0,6,2,greek?'#ffdda1':'#6c77a5')))+
          (code%5===2?stamp('lamp',-39,0,.55):''));
        continue;
      }
      town+=g(x,y,block(a-38,6,greek?['#9cbf5c','#c59e62','#8caa53'][code%3]:['#55598b','#635d8d','#577189'][code%3],
        greek?'#97694a':'#283459',greek?'#ad8358':'#26304c')+
        (code%7===0?rep(5,z=>stamp('oak',Math.sin(z*2.6)*30,Math.cos(z*2.6)*17,.73)):
          stamp(['house','hall','block','oak'][code%4],0,1,(greek?1.17:.83)*Math.min(1,a/128))+stamp('oak',36,10,.54))+
        stamp('lamp',-46,14,.82));
      continue;
    }
    const spot=3*j+i+1,lot=lots[spot],quake=greek&&s.ruined.includes(j);
    const objects=greek?{
      temple:stamp('hall',0,5,1.18),
      market:stamp('house',0,3,1.02)+rep(3,q=>r(12+q*12,-7-q*6,11,10,q%2?gold:'#ff8867')),
      offer:g(0,-12,block(31,20,'#f37146'))+g(0,-42,gleam(0,0),2.6)+p('M0 -18Q-29 -41 5 -79Q3 -49 14 -47Q24 -27 0 -18Z',gold),
      hero:r(-3,-104,6,103,'#493743')+p('M2 -103H46L32 -86L46 -65H2Z','#cd3446',3,gold),
      homes:stamp('house',-19,-4,.76)+stamp('block',17,10,.69)
    }:{
      Homes:stamp('block',-22,-2,.92)+stamp('house',21,20,.77),
      Jobs:stamp('hall',0,1,1),Park:stamp('oak',-15,-2)+stamp('oak',13,14,.89)+stamp('oak',31,-17,.6),
      Solar:rep(3,z=>g(z*26-27,z*15-8,r(0,-32,5,33,'#6dafc9')+p('M-13 -14L5 -58L29 -43L11 -1Z','#27308e',3,mint)+p('M0 -8L17 -51M-4 -37l22 13','none',2,'#91eaff')))
    };
    const active=lots.length===spot;
    const building=quake?g(0,-5,block(33,11,'#9f7b6b')):objects[lot]||t(0,8,spot+1,24,greek?'#7b4b34':'#ecf9ff');
    central+=g(x,y,block(a-34,9,quake?'#a77757':active?greek?'#ffed9a':'#4d98a8':greek?'#f1cf80':'#64699c',greek?'#e5874d':'#45567b',greek?'#a15841':'#29365c')+
      o(10,8,36,11,shadow)+g(0,0,building,Math.min(1,a/120)));
    if(active){
      const b=a-36;
      light+=g(x,y,'<g><animate attributeName="opacity" values=".42;1;.42" dur="1.75s" repeatCount="indefinite"/>'+
        p(`M${-b} 0L0 ${-b*ratio}L${b} 0L0 ${b*ratio}Z`,'none',6,greek?'#fffce0':mint)+'</g>');
    }
  }
  const left=greek?s.deity+' · '+(s.safe?'Protected':'Quake risk'):'Homes '+s.homes+'/6   Jobs '+s.jobs+'/6';
  const right=greek?s.shrines+'/3 safe   ·   '+s.goods+' goods':'Power '+s.power+'   Traffic '+Math.max(0,s.traffic)+'/4';
  const y=up?105:76;
  return defs+depth(1,base)+depth(2,streets)+depth(3,town)+central+light+
    workyard(s,id,seats,greek?'roman':'worker',up?1.25:1.04,marker)+
    marker(146,y,left,greek?gold:mint,240)+marker(w-146,y,right,greek?gold:mint,240)+campaign;
}
function mountains(w,h,snow){
  return rep(Math.ceil(w/127)+2,i=>g(i*127-31,70+i*67%87,
    p('M-194 236L-56 78L-38 76L0 0L41 42L55 44L221 226Z',snow?'#5c779c':'#689a8d')+
    p('M0 0L41 42L55 44L221 226L21 207L51 131L2 42L-35 89Z',snow?'#364f72':'#528373')+
    p('M-62 86L-38 76L0 0L41 42L55 44L103 98L52 70L43 92L23 45L7 64L0 35L-22 81L-37 80L-42 97Z',snow?'#fbf3ee':'#e4f3db'),1+i%3*.22));
}

function furnace(heat=0){
  const lit=heat>0;
  const glow=lit?'#ff8a3d53':'#ffa25218';
  return o(0,-36,112,104,glow)+o(0,-37,82,74,glow)+
    rep(3,j=>g((j-1)*26,0,r(-9,-88-j%2*16,18,76,'#27374c',3)+
      rep(4,i=>r(-10,-81+15*i-j%2*16,20,5,'#ac7456',2))+
      '<g>'+drift(10,-15,2.5+j)+o(-2,-100-j%2*14,11,11,lit?'#f4d4ac91':'#c9d5e74d')+'</g>'))+
    p('M-47 5L-34 -44L-21 -64H23L37 -42L46 4Z','#253951',3,'#b26c49')+
    r(-24,-52,48,59,'#121e37',14)+r(-20,-48,40,53,lit?'#ff7b34':'#ac4933',12)+
    (lit?'<g>'+drift(0,-4,.73)+p('M-18 4Q-23 -9 -9 -28L-6 -12Q9 -25 8 -39Q28 -14 16 4Z','#fff16d')+'</g>':'')+
    rep(3,i=>r(-12+i*12,-46,3,53,'#42243a',2))+
    r(-46,-5,92,12,'#4b5365',4)+rep(2,i=>o(-12+i*24,1,5,5,heat>i?'#ffdb5d':'#101d37'));
}

function alpine(s,snow){
  const id=snow?'village':'water';
  const {w,h,up,defs,base,stamp,marker,campaign}=world(s,id,snow?['#41416b','#f49e90','#ffe6bd','#cadaee']:['#4cb4c3','#9adfdb','#ffedbd','#77b26d'],{
    tree:snow?pine(0,0,1,true):shrub(0,0),cabin:roof(0,0,1,snow),
    stock:snow?mansion('#8caed2',false):mansion('#f27940',false),
    shrine:colonnade()
  });
  const horizon=up?301:189,tone=snow?'#7598bd':'#a8cd69';
  const spots=up?
    (snow?[[274,461],[612,876],[275,1250]]:[[456,334],[226,842],[705,1131],[296,1255]]):
    (snow?[[198,366],[600,309],[987,363]]:[[600,213],[232,402],[970,402],[600,456]]);
  const trail=up?'M521 214Q191 407 435 573T474 882T304 1257T490 1690':
    'M-32 491Q276 533 459 435T814 466T1273 491';
  const terrain=p('M-30 '+horizon+'Q216 '+(horizon+50)+' 491 '+horizon+'T1241 '+horizon+'v1520H-30Z',tone)+
    rep(160,i=>o(i*279%w,horizon+(i*73)%(h-horizon),i%7+3,2,snow?'#79caef52':'#63844a52'))+
    lane(trail,snow?'#374c73':'#f2c478',73,snow?'#506084':'#bd9963')+
    '<g stroke-dasharray="15 13">'+p(trail,'none',4,snow?'#d1e5fb6a':'#efdb9e')+'</g>';
  let flow='',stations='',labels='',particles='';
  if(!snow){
    for(const [idx,activity] of ['mills','baths','tank'].entries()){
      const [srcX,srcY]=spots[0],[x,y]=spots[idx+1];
      const waterline='M'+srcX+' '+srcY+'Q'+x+' '+(srcY+50)+' '+x+' '+y;
      flow+=lane(waterline,'#e2b888',69,'#8f625a')+p(waterline,'none',47,s.last===activity?'#5dfbee':'#28a5b6')+
        '<g stroke-dasharray="11 25">'+p(waterline,'none',4,'#edffe9a1')+
        '<animate attributeName="stroke-dashoffset" from="36" to="0" dur="1s" repeatCount="indefinite"/></g>';
    }
  }
  spots.forEach(([x,y],i)=>{
    const size=up?181:snow?149:137;
    const focus=snow?i===s.risk&&!s.ward:i===0?s.danger:s.last===['','mills','baths','tank'][i];
    let building,info;
    if(snow){
      const target=[6,4,6][i];
      info=['Food','Coats','Fuel'][i]+' · '+s.stock[i]+'/'+target+(i===1?'  Heat '+s.heat:'');
      const industry=[
        wheel(31,-10,!!s.stock[0]),
        g(37,-6,p('M-15 -63L-42 -45L-33 -28L-22 -34L-22 3H22V-34L33 -28L42 -45L15 -63Z','#c34152',4,'#ffe5ce')+
          p('M-12 -61Q0 -45 12 -61M0 -51V-2','none',4,'#ffdaa2'),.8),
        rep(3,j=>g(47+4*j,-j*16,r(-22,-12,53,16,'#884643',6)+o(-18,-4,8,8,'#ffc575')+o(-18,-4,4,4,'#c76a4b')))
      ][i];
      building=i===1?furnace(s.heat)+g(72,32,industry,.72):stamp('tree',85,-14,1.25)+stamp('tree',-79,9,.84)+stamp('cabin',-23,6,1.29)+industry+
        rep(Math.min(10,s.stock[i]),j=>g(-39+j%5*21,53-Math.floor(j/5)*17,
          r(-10,-18,20,22,['#feaa4b','#a375b0','#87464c'][i],6)+r(-9,-16,18,4,'#fff1c3')));
    }else{
      info=['Lake · '+s.units+' units','Mills · '+s.mills+'/5','Baths · '+s.baths+'/3','Reserve · '+s.tank+'/1'][i];
      building=[
        block(size*.86,10,'#4ecde0','#5f95c4','#3682ad')+rep(s.units,k=>o((k-(s.units-1)/2)*36,0,14,14,'#fff2cf')+
          o((k-(s.units-1)/2)*36,-3,10,10,'#46ebf7')),
        stamp('cabin',-16,0,1.23)+wheel(39,0,s.mills>0),
        stamp('shrine',0,-5,.97)+g(0,39,block(42,8,'#5eeee4')),
        g(0,-38,block(76,44,s.tank?'#58efff':'#967060','#cf995a','#704339'))+
          rep(3,j=>stamp('tree',-47+j*47,23-j%2*19,.46))
      ][i];
    }
    stations+=g(x,y,o(10,31,size,ratio*size,shadow)+block(size,20,tone,snow?'#a4b4cf':'#ce9963',snow?'#6f7a9b':'#8f6152')+
      (focus?p(`M${-size} 0L0 ${-size*ratio}L${size} 0L0 ${size*ratio}Z`,'none',5,snow?'#ff8763':mint):'')+
      o(14,13,size*.56,size*.19,shadow)+g(0,0,building,up?1.12:.98));
    labels+=marker(x,y-(snow?(up?174:142):i===0?89:i===3?103:143),info,focus?'#ffb784':gold,174);
  });
  const blocks=[];
  for(let j=0;j<(up?13:7);j++)for(let i=0;i<(up?8:15);i++){
    const x=up?72+i*107+j%2*12:53+i*78+j%2*8,y=up?297+j*91:215+j*58;
    if(spots.some(([u,v])=>Math.abs(x-u)<(up?166:127)&&y>v-(up?200:152)&&y<v+(up?98:72)))continue;
    blocks.push([x,y+Math.sin(i*.85+j*1.91)*4]);
  }
  const seats=sitePool(s,blocks);
  const waterways=seats.map(([x,y],i)=>{
    const line=s.worksites?.[i]?.line;
    if(line!==0&&line!==1)return '';
    const focused=s.crew[i].number===s.focus;
    if(!focused&&i%4!==1)return '';
    const [u,v]=spots[snow?2*line:line+1];
    const d='M'+x+' '+y+'Q'+(u*.36+x*.64)+' '+v+' '+u+' '+v;
    return p(d,'none',snow?7:9,snow?'#3c527c':'#ba9663')+
      p(d,'none',snow?4:5,snow?'#536d95':'#46d1db')+
      (snow?g(x+25,y-24,r(-1,-23,3,27,'#223443')+o(0,-26,23,23,'#ffa84226')+o(0,-26,14,14,'#ff923948')+r(-3,-31,7,10,'#ffdfa1',3)):'');
  }).join('');
  const attrs=snow?(s.ward?'Storm protection active':'At risk · '+['Food','Coats','Fuel'][s.risk]):s.danger?'Overflow · Store first':s.next?'Next rain · '+s.next:'Last season';
  if(snow)particles='<g>'+drift(16,37,6)+rep(148,i=>o((i*157)%w,i*211%h-32,1+i%3,1+i%3,'#fffefaba'))+'</g>';
  return defs+depth(1,base+o(w*.68,127,87,87,'#ffefa157')+o(w*.68,127,54,54,'#fff1b7'))+
    depth(2,mountains(w,h,snow)+terrain)+
    depth(3,rep(Math.ceil(w/27)+3,i=>stamp('tree',i*27-10,horizon+24-i%5*12,.6+i%4*.14))+
      rep(up?48:18,i=>stamp('tree',i%2?w-18:25,horizon+i*(up?27:26),1+i%4*.17))+
      rep(up?11:8,i=>stamp('stock',up?90+(i%2)*(w-184):83+i*146,up?302+112*i:265+i%3*15,.61+i%3*.17))+
      rep(Math.ceil(w/42)+1,j=>stamp('tree',j*43,h-5+j%2*17,1.12+j%5*.18)))+
    depth(4,rep(up?8:3,i=>g(i%2?w-87:96,horizon+48+i*(up?143:99),
      o(0,0,53,12,shadow)+rep(5,j=>stamp('tree',-48+24*j,8*Math.sin(j*2),.34+((i+j)%4)*.16))+
      rep(6,j=>o(j*17-42,9+Math.sin(j)*4,9-j,4,snow?'#f5f9fe':'#5e974b')))))+
    coastRoad(w,h,snow,spots)+roadLights(w,h,snow)+
    (snow?rectMap(w,h,'#08184962')+warmingLight(s,...spots[1]):'')+flow+waterways+stations+particles+
    workyard(s,id,seats,snow?'farmer':'roman',up?1.18:.91,marker)+labels+
    marker(173,up?112:73,attrs,mint,264)+campaign;
}


// A single berth map keeps Three.js models aligned with SVG crews and fallback boats.
export function tradeLayout(s){
  const {w,portrait:up}=s.viewport;
  const towns=up?[[209,377],[678,1190]]:[[152,321],[1041,344]];
  const anchor=up?[[444,683],[487,879]]:[[483,367],[717,367]];
  const boats=[];
  for(let j=0;j<(up?14:8);j++)for(let i=0;i<(up?8:15);i++){
    const x=up?57+i*110+j%2*9:47+i*79+j%2*10,y=up?205+j*93:150+j*62;
    if(towns.some(([u,v])=>Math.abs(x-u)<(up?224:157)&&Math.abs(y-v)<(up?215:153)))continue;
    if(Math.abs(x-w/2)<134&&(up?(y>527&&y<934):y<224||y>489))continue;
    if(Math.abs(x-anchor[s.port][0])<91&&y>anchor[s.port][1]-132&&y<anchor[s.port][1]+65)continue;
    boats.push([x,y+Math.cos(i+j*2)*6]);
  }
  return {anchor,berths:sitePool(s,boats)};
}
function seaport(s){
  const {w,h,up,defs,base,stamp,marker,campaign}=world(s,'trade',['#277591','#34bac3','#44cace','#0e6d92','#12476c'],{
    palms:g(0,0,p('M-7 0Q10 -35 -3 -72H3Q25 -43 6 4Z','#76483e')+
      rep(6,i=>`<g transform="translate(0 -64) rotate(${i*60})">${p('M0 0Q27 -29 49 -2Q26 -10 0 7Z',i%2?'#3d9d67':'#82cd56')}</g>`)),
    hut:mansion('#cd4d3d',false),warehouse:mansion('#28889c',false),
    box:g(0,-17,block(16,19,'#ffc26a','#c47743','#743947'))+p('M-13 -16L0 -8L13 -16','none',2,'#995436'),
    boat:boat(0,0,false,.46)
  });
  const towns=up?[[209,377],[678,1190]]:[[152,321],[1041,344]];
  const {anchor,berths}=tradeLayout(s);
  const islands=towns.map(([x,y],i)=>{
    const size=up?272:201;
    return g(x,y,
      o(0,3,size+68,size*.7+31,'#7ef2cd52')+o(4,0,size+32,size*.67,'#72decfbd')+
      o(3,3,size+14,size*.66,'#ffe397')+o(0,-14,size,size*.58,'#8fc954')+
      r(-size,-10+size*.27,size*2,up?226:165,'#5d3c47',6)+
      rep(up?16:12,j=>r(-size+4,-7+size*.27+14*j,size*2-8,12,j%2?'#c6773e':'#b9713e',3))+
      rep(5,j=>g((j%2?1:-1)*(size-42-j*8),size*.36+17*j,rep(3,k=>stamp('box',k*28,k%2*19,.81+k*.12))))+
      rep(2,j=>g(-30+j*70,size*.55,r(-22,-6,40,65,'#804443')+rep(4,k=>r(-22,k*14,40,5,'#f2ac63'))+
        r(-19,7,11,39,'#593447')+o(0,-2,23,7,'#c88751')))+
      rep(8,j=>o(-size+12+((size*2-24)/7)*j,-11+size*.27,7,5,'#ffe1a0'))+
      rep(8,j=>stamp('palms',Math.sin(j*2.4)*size*.88,-31-Math.cos(j*2.4)*61,.8+j%3*.13))+
      stamp('warehouse',-51,-48,1.24)+stamp('hut',38,-55,1.19)+
      stamp(i?'warehouse':'hut',0,16,1.24)+
      rep(6,j=>stamp('box',-116+42*j,38+j%2*15,.86))+
      rep(2,j=>g((j?1:-1)*(up?144:110),39,r(-27,-18,54,20,'#8d493c')+
        rep(5,m=>r(-28+11*m,-63,12,24,(i+j+m)%2?'#fd6240':'#ffecb5',3))+
        r(-24,-39,4,27,'#aa6639')+r(21,-39,4,27,'#aa6639')+
        rep(6,m=>o(-20+8*m,-21-m%2*6,5,6,j?'#ff9a35':'#91d14d')),.89)),up?.75:.63)+
      marker(x,y-(up?169:123),i?'Palm Quay':'Pearl Cay',s.port===i?gold:mint,194);
  }).join('');
  const [x,y]=anchor[s.port],[fromX,fromY]=anchor[1-s.port],arrow=p(up?'M444 683Q235 717 487 879':'M483 367Q579 191 717 367','none',6,mint)+
    p(up?'M444 683Q792 817 487 879':'M483 367Q519 594 717 367','none',6,gold);
  const shipMotion=s.sailed?`<animateMotion path="M${fromX-x} ${fromY-y} Q${(fromX-x)/2+(up?(s.last==='coast'?212:-166):0)} ${(fromY-y)/2+(up?0:s.last==='coast'?170:-148)} 0 0" dur="1.6s" fill="freeze"/>`:'';
  return defs+depth(1,base+rep(up?186:123,i=>p(`M${i*127%w-22} ${i*139%h}q24 -8 39 0t28 0`,'none',2,'#acf4ef70')))+
    depth(2,rep(16,i=>g(i%2?w-41:49,24+i*h/16,o(0,0,82,41,'#d9e78c88')+
      o(0,0,72,36,'#94bf4e')+stamp('palms',0,2,1.1)+stamp('palms',23,-18,.65),.62+i%4*.11))+
      rep(6,i=>stamp('boat',up?170+i%2*567:411+i%3*228,up?184+227*i:i%2?572:135,.65+i%3*.29)))+
    depth(3,'<g stroke-dasharray="8 17">'+arrow+'<animate attributeName="stroke-dashoffset" from="25" to="0" dur="1.6s" repeatCount="indefinite"/></g>')+
    islands+'<g class="gm-drawn">'+shipMotion+boat(x,y,s.port,up?1.21:1.07)+'</g>'+
    workyard(s,'trade',berths,'sailor',up?1.09:.84,marker)+
    marker(w/2-(up?284:381),up?112:73,s.loaded?'Hold · '+s.loaded:'Schooner · Empty',gold,235)+
    marker(w/2,up?734:186,'Order · '+s.order,mint)+
    marker(w/2,up?788:525,s.high?'Canal open':'Low tide · Escort $2',s.high?mint:gold,224)+campaign;
}

function street(s){
  const {w,h,up,base,defs,marker}=world(s,'food',['#66376a','#ff9487','#ffca74','#6c4886'],{});
  const start=up?278:202,split=up?599:0;
  const stops=up?[[286,470],[598,1045]]:[[259,328],[928,328]];
  const deck=(x,y,k)=>g(x,y,p('M-51 6L-47 -49H46L54 6Z','#9f562d')+r(-55,-55,110,14,'#ffcc71',4)+
    rep(5,i=>r(-42+i*19,-68,8,13,i%2?mint:'#ffd887'))+
    rep(2,i=>r(-48+i*91,-132,6,91,'#5a343c'))+
    rep(7,i=>r(-62+i*18,-146,18,33,i%2?'#df4d47':'#ffeeac',4)),k);
  const stalls=stops.map(([x,y],i)=>{
    const px=i?175:w-166;
    return (up?van(x,i,y):g(x,239,van(0,i,0),.69))+
      marker(x,y-244,(i?'Pier · Boba ':'Park · Taco ')+(i?10-s.taco:s.taco)+'/10',i?mint:gold,242)+
      (up?deck(px,y,.93):deck(i?714:490,238,.8));
  }).join('');
  const road=(y)=>r(-12,y,w+24,14,'#f5b274')+r(-12,y+16,w+24,up?340:248,'#723e56')+
    rep(10,k=>r(k*w/10+12,y+24,w/16,5,'#ffce8f97',3));
  const boards=s.results.map((row,i)=>marker(up?450:304+i*592,up?1415+42*i:601,
    row.label+' · '+(row.price?(row.type?'Boba':'Taco')+' $'+row.price+' × '+row.sold:'Closed')+' · $'+row.xp,
    i?mint:gold,455)).join('');
  const seats=sitePool(s,Array.from({length:60},(_,i)=>{
    const n=i%30,zone=Math.floor(i/30),j=n%6,k=Math.floor(n/6),wave=Math.sin(i*1.31)*4;
    return up?[99+j*137+(k%2)*28+Math.sin(k*3+j)*15,561+zone*split+k*55+wave]:[66+zone*583+j*95+(k%2)*19,309+k*63+wave];
  }));
  return defs+depth(1,base+o(w*.68,132,74,74,'#ffdf8c'))+
    depth(2,rep(21,i=>g(i*62-10,start-i*83%134,r(0,0,63,282,i%2?'#71446e':'#583963')+
      r(9,-24,32,24,'#623866')+rep(16,m=>r(7+(m%3)*17,9+Math.floor(m/3)*20,9,14,m%5?'#ffa570':'#9c6387')))))+
    depth(3,r(-16,start+66,w+32,h-start,'#51324d')+
      rep(48,i=>r(i*67%w,start+93+i*139%(h-start),31,3,'#d994966a'))+
      (up?road(533)+road(1112):road(357)))+
    depth(4,rep(up?2:1,j=>g(0,start-88+j*split,
      rep(4,i=>g(0,i*8,p('M0 0Q'+w*.25+' 115 '+w*.5+' 18T'+w+' 0','none',1,'#402641')))+
      rep(28,i=>g(i*w/28,17+48*Math.sin(i*Math.PI/14),r(-4,-6,8,21,'#f6b252',4)+o(0,12,15,22,i%3?'#ffd68c92':'#ec7173c7')+o(0,7,5,9,'#fff0ae'))))))+
    promenade(w,h,up)+stalls+rep(10,i=>g((up?66:105)+i*(w-(up?132:210))/9,up?807:243,
      '<g>'+drift(i<s.taco?-15:15,-4,1+i%3*.4)+o(0,5,20,7,shadow)+
      r(-13,-39,26,42,i<s.taco?'#ffd97f':'#8eedd8',12)+o(0,-47,17,16,i%3?'#ffd198':'#c47f5d')+
      r(-18,-66,36,13,'#532c43',7)+o(i<s.taco?-8:8,-47,3,4,'#472643')+'</g>',up?1:.64))+
    workyard(s,'food',seats,'chef',.94,marker)+
    marker(w/2,up?107:73,'Rush '+(s.n+1)+' · Budget $'+s.budget,gold,223)+boards;
}

export const scenes={
  water:s=>s.viewport?evening(s,'water',alpine(s,false)):water(s),
  village:s=>s.viewport?evening(s,'village',alpine(s,true)):village(s),
  metro:s=>s.viewport?evening(s,'metro',urban(s,false)):metro(s),
  temple:s=>s.viewport?evening(s,'temple',urban(s,true)):temple(s),
  trade:s=>s.viewport?evening(s,'trade',seaport(s)):trade(s),
  food:s=>s.viewport?evening(s,'food',street(s)):food(s)
};
