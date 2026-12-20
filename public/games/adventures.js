import {caverns} from './caverns.js';
import {crowd,badge} from './cast.js';
// Original layered SVG scenes, in the shared 1200 × 440 landscape.
import {html} from '../ui.js';

const repeat = (n,draw) => Array.from({length:n},(_,i)=>draw(i)).join('');
const g = (x,y,content,scale=1) => `<g transform="translate(${x} ${y}) scale(${scale})">${content}</g>`;
const p = (d,c,stroke='none',w=1) => `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const r = (x,y,w,h,c,radius=0) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${c}"/>`;
const e = (x,y,rx,ry,c) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`;
const t = (x,y,text,size=27,c='#fff7de',weight=750) => `<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="${weight}" text-anchor="middle" fill="${c}">${html(text)}</text>`;
const grad = (id,...colors) => `<linearGradient id="${id}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const glow = (id,c) => `<radialGradient id="${id}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const drift = (poses,seconds=3) => `<animateTransform attributeName="transform" type="translate" values="${poses}" dur="${seconds}s" repeatCount="indefinite"/>`;

const layer = (n,art) => `<g data-depth="${n}">${art}</g>`;
const pop = (id,art) => `<g data-pop="${id}">${art}</g>`;
const fade = (id,a,b,...colors) => grad(id,...colors).replace('x2="0" y2="1"',`x2="${a}" y2="${b}"`);
const fill = id => 'url(#'+id+')';
const jewel = (x,y,s,c) => g(x,y,p('M0-12L2-3L8 0L2 2L0 11L-2 2L-8 0L-2-3Z',c),s);
const stars = (n,h) => repeat(n,i=>{
  const x=17+i*541%1174, y=5+i*61%h;
  return i%12 ? e(x,y,.6+i%3*.55,.6+i%3*.55,'#fffce6bc') : jewel(x,y,.56,'#fff2d3');
});
const pine = (x,y,scale,color) => g(x,y,p('M-3 0V-15L-31-11L-13-39L-27-32L-11-58L-20-55L-6-80L-12-76L0-112L10-82L6-83L21-55L12-60L25-35L12-42L33-12L4-15V0Z',color),scale);
const shine = (id,c) => `<radialGradient id="${id}" cx=".35" cy=".15" r=".9"><stop stop-color="#fffacf"/><stop offset=".38" stop-color="${c}"/><stop offset="1" stop-color="#7c2e47"/></radialGradient>`;
const edge = (x,y,w,h,rad,c) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rad}" fill="none" stroke="${c}" stroke-width="2"/>`;
const antique = id=>grad(id+'board','#4c3a4a','#241f37','#18182e')+
  grad(id+'gold','#fff8b0','#ffc46c','#a65336','#ffca79')+glow(id+'shade','#09061ee0');
function plaque(id,w,h,tone) {
  const x=-w/2,y=-h/2;
  return r(x,y+5,w,h,'#100f2070',16)+r(x,y,w,h,tone||fill(id+'board'),16)+
    edge(x+2,y+2,w-4,h-4,14,fill(id+'gold'))+edge(x+7,y+7,w-14,h-14,10,'#ffdc903b')+
    repeat(2,i=>jewel((i*2-1)*(w/2-11),0,.8,'#ffd488'));
}
function moon(x,y,id,size) {
  return g(x,y,e(0,0,183,183,fill(id+'glow'))+e(0,0,54,54,fill(id+'moon'))+
    e(22,20,13,13,'#d5747b22')+e(-7,37,6,6,'#d5747b26')+e(34,-15,6,6,'#d5747b22')+
    p('M-149 21Q-101 15-64 17Q-31 6 9 21L74 24L-119 25ZM-22-18Q29-25 46-23Q63-32 102-24L163-20Z','#ffdfbf91'),size);
}
function mountains(x) {
  return g(x,0,p('M-30 224L98 102L130 112L208 54L324 160L422 92L521 147L623 66L706 112L776 61L910 162L1060 85L1219 193V317H-30Z','#67588a')+
    p('M-30 241L202 100L150 171L274 92L384 209L456 121L555 227L692 105L767 139L871 53L1011 171L1092 96L1219 217V350H-30Z','#373962')+
    p('M231 132L274 92L342 162L286 135L272 105L264 136L250 121ZM811 102L871 53L944 115L877 75L873 110L853 84Z','#eca6a8')+
    p('M672 197L871 53L853 84L830 85L812 129L781 147L780 171ZM164 202L274 92L264 136L231 166L212 167Z','#9a789f'));
}
function turret(x,y,scale) {
  return g(x,y,p('M-16 87V-24H16V87Z M-21-23L0-82L21-23Z M-1-78V-108L30-98L1-94V-78Z','#25294b')+
    repeat(3,j=>r(-8+j%2*12,j*22-15,4,11,'#ffbf73',2)),scale);
}
const heart = c => p('M0 16L-16 0C-26-16-6-22 0-10C6-22 26-16 16 0Z',c,'#301d42',3);

function hearth(x,y,scale) {
  return g(x,y,`
    <ellipse rx="97" ry="90" fill="url(#du-glow)"><animate attributeName="opacity" values=".9;.4;.7;.9" dur="1.1s" repeatCount="indefinite"/></ellipse>
    <g>${drift('0 0;0 3;0 -2;0 0',.75)}
    <path fill="#ff7946" d="M-14 6Q-25-8-14-22Q-6-13-8-26Q-4-40 4-46Q0-26 14-20Q23-2 14 6Z"/>
    <path fill="#ffe790" d="M-10 6Q-14 0-2-20Q-1-14 7-11L7-17Q16-2 9 6Z"/>
    </g>
    ${p('M-21 7L-14 27H14L21 7Z','#673545','#27192f',3)}
    ${r(-23,4,46,7,'#fda967',2)}
    ${repeat(4,i=>`<circle cx="${-12+i*9}" cy="-29" r="2" fill="#ffda8e"><animate attributeName="cy" values="-20;-80" begin="-${i*.36}s" dur="1.4s" repeatCount="indefinite"/></circle>`)}
  `,scale);
}

function knight() {
  return `
  ${e(0,4,81,11,'#130f33a6')}
  ${r(-36,-27,31,28,'#341f34',8)}${r(0,-27,34,28,'#341f34',8)}
  <g>${drift('0 0;0 -3;0 0',2.2)}
  ${p('M-25-72Q-70-66-87-16L-67-22L-71-7Q-21-12 10-58Z',fill('du-silk'),'#331935',3)}
  ${r(-32,-76,65,57,'#9c97bd',14)}${r(-28,-73,34,46,'#ddd6e0',15)}
  ${r(-35,-42,66,11,'#704153',3)}${r(-8,-44,17,15,'#f6c552',3)}
  ${p('M-7-126Q-41-190-70-136Q-61-140-51-129Q-49-158-26-119Z','#f5535b','#391b3b',3)}
  ${p('M-39-82V-110Q-30-151 14-137Q50-126 44-85L3-69Z',fill('du-iron'),'#241d3d',3)}
  ${p('M-34-108Q-19-141 4-132L-1-109Z','#efe9e4')}
  ${p('M-27-111L43-117L51-93L-8-86Z','#34334e','#c4c3d7',3)}
  ${e(4,-99,4,7,'#ffed8c')}${e(28,-103,4,7,'#ffed8c')}
  ${p('M-39-88Q-6-74 40-85L31-65Q-7-54-35-68Z',fill('du-silk'),'#482035',3)}
  ${p('M-51-74L-14-61Q-13-26-49-10Q-77-25-79-61Z',fill('du-shield'),'#e9aa60',3)}
  ${p('M-50-63L-44-49L-32-45L-43-39L-48-24L-53-39L-66-43L-55-49Z','#ffe492')}
  ${e(42,-56,15,18,'#ddd8d6')}${r(42,-91,6,65,'#7d4652',2)}
  ${p('M-31-113Q-19-135 10-132M-33-73Q-22-61-4-63M-71-58L-52-68L-27-61','none','#fff5ce',3)}
  ${repeat(4,i=>e(-31+7*i,-91+i*.4,2,2,'#52415e'))}
  ${p('M-33-6H-8M8-6H29M34-55L48-57','none','#ffbf7a',3)}
  ${hearth(45,-99,.49)}
  </g>`;
}

function dungeon(s) {
  if(s.viewport)return caverns(s);
  const ended = s.floor===3;
  const win = s.earned >= s.goal;
  const event = s.last?.action;
  const sky = [['#191634','#435190','#fba96e'],['#13264d','#227892','#ebcb89'],['#311a49','#a94773','#ffbc6d']][Math.min(s.floor,2)];

  const stone = ['du-rock','du-block','du-rock','du-block'].map(fill);
  const block = (x,y,w,h,i)=> g(x,y,r(0,0,w,h,stone[i%4],5)+p(`M5 2H${w-9}L9 5L1 ${h-11}V8Z`,'#ffdbb52e')+
    p(`M3 ${h-3}H${w-5}L${w-1} 4L${w-9} ${h-8}Z`,'#100e2975')+e(16,21,5,2,'#18172d48'));
  const defs=`<defs>${antique('du')+grad('du-sky',...sky)+grad('du-earth','#945e63','#533a59','#26203c','#14152c')+glow('du-glow','#ffa141d9')+
    grad('du-moon','#fffee9','#ffe295','#ff9971')+fade('du-rock',.4,1,'#615677','#443c66','#272347')+
    fade('du-block',.7,1,'#48466b','#343056','#191832')+grad('du-silk','#ffac47','#f0493a','#851e46')+
    fade('du-iron',1,.35,'#47467c','#949aca','#fff9d8','#696796','#dbb9b8')+grad('du-shield','#518cbd','#28518e','#1c2956')+
    shine('du-heart','#ff5966')+grad('du-wood','#ffba58','#d15a28','#6c2733','#8a3e31')+grad('du-roof','#fb8a54','#da4733','#8c2834')+
    glow('du-light','#ffaf5cc0')}</defs>`;
  const inn=`  ${pop('inn',g(966,302,`
    ${e(0,1,168,21,fill('dushade'))}
    ${r(-114,-112,228,115,'#642f3b',3)}${repeat(8,j=>r(-110,-94+j*12,220,10,j%2?'#b75f39':'#a95135'))}
    ${p('M45-154V-214H72V-154','#ac5b47','#3d2236',3)}${r(39,-221,39,10,'#ffab65',2)}
    ${p('M-142-92L-5-223L140-92L101-99L101-75H-105L-115-93Z','#512437','#301831',3)}
    ${p('M-148-99L-6-223L143-99L-4-120Z',fill('du-roof'))}
    ${repeat(6,i=>p('M'+(-18-i*19)+' '+(-204+i*16)+'q'+(13+i*19)+' 13 '+(28+39*i)+' 0','none','#6e243b96',3))}
    ${p('M-153-99L-6-226L147-99','none','#ffbc71',5)}
    ${p('M-95-94L-6-185L91-94Z','#e59652','#562336',8)}
    ${p('M-111 0V-99H108V0M-102-91L-33-21M95-91L38-33M-54-97V-130M43-97V-129','none','#612c38',8)}
    ${r(-35,-85,70,87,'#451f32',22)}${r(-27,-76,54,76,'#864338',19)}
    ${repeat(4,i=>r(-18+12*i,-65,3,67,'#542536'))}${e(18,-29,4,4,'#ffd667')}
    ${repeat(2,i=>g(-73+i*146,-54,e(0,0,75,75,fill('du-light'))+r(-23,-27,46,55,'#673037',8)+r(-18,-23,36,45,ended&&!win?'#744c54':fill('du-moon'),5)+r(-2,-23,4,45,'#703844')+r(-18,-3,36,5,'#703844')+r(-28,24,56,6,'#ecab6a',2)))}
    ${e(-5,-131,22,22,'#672536')+e(-5,-131,17,17,'#ffd377')+p('M-5-148V-114M-21-131H11','none','#643a40',4)}
    ${repeat(2,i=>r(-47-i*9,1+i*8,94+i*18,8,'#af7157',3))}
  `))}
  ${repeat(4,i=>`<g>${drift('0 0;26 -54;46 -100',4+i)}${e(1025+i*6,77-i*6,9+i*2,7+i*2,'#efdddd44')}</g>`)}
  ${hearth(848,275,.87)}${hearth(1071,269,.72)}
`;
  const chest=`  ${e(245,252,170,94,'url(#du-glow)')}
  ${e(247,304,122,14,fill('dushade'))}
  ${pop('chest',g(247,255,`
    ${p('M-77 46V-30Q-77-69-44-69H49Q76-69 77-32V46Z',fill('du-wood'),'#2e1737',3)}

    ${repeat(6,i=>r(-69+i*24,-39,2,79,'#6629367a'))}
    ${r(-74,-58,148,15,'#e78737',7)}${r(-72,6,144,19,'#793337',3)}
    ${r(-80,-8,160,12,'#f6c356',3)}${r(-79,37,158,10,'#e3a24a',3)}
    ${repeat(2,i=>r(-59+107*i,-63,13,106,fill('dugold'),4))}
    ${r(-15,-16,30,35,fill('dugold'),6)}${e(0,0,5,8,'#492138')}
    ${repeat(4,i=>e(-53+i%2*107,-49+78*Math.floor(i/2),3,3,'#994530'))}
    ${p('M-64-59H59M-71-5H-18M19-5H73','none','#fff5bd',3)}
    ${jewel(52,-56,1.5,'#fff6c9')+jewel(-52,27,.77,'#fffccc')}
    ${s.lit?e(0,-3,137,115,'url(#du-glow)'):''}
  `))}
  ${hearth(98,225,.83)}${hearth(399,225,.83)}
`;

  return `${defs}
  ${layer(1,r(-20,-8,1240,459,fill('du-sky'))+stars(84,208)+moon(823,48,'du-',.69))}
  ${layer(2,mountains(0)+turret(711,160,.85)+turret(739,155,.55)+turret(755,165,.41)+e(845,224,438,99,fill('du-light')))}
  ${layer(3,repeat(31,i=>pine(438+i*27,319,.72+(i*37%105)/100,i%2?'#343156':'#1c2247'))+
    repeat(7,i=>pine(1111+i*23,312,1.3+i*.28,i%2?'#262042':'#151734')))}
  ${layer(4,p('M-20-7H542L519 77L473 113L451 233L490 326H-20Z','#1b1936')+
    repeat(6,j=>repeat(j<2?8:7,i=>block((j%2)*37+i*74-73,-19+j*56,72,54,i+j)))+
    p('M90 328V209C90 39 402 39 402 209V328Z','#100d25','#15132d',17)+
    repeat(11,i=>`<g transform="translate(245 222) rotate(${i*16-80})">${p('M-17-126L-23-172L23-175L17-126Z',stone[(i+1)%4],'#241c39',3)+p('M-14-128L-20-170L-9-132L13-130Z','#ffdca44a')}</g>`)+
    repeat(3,i=>block(65,206+i*47,57,44,i)+block(369,206+i*47,57,44,i))+
    e(245,246,208,157,fill('du-light'))+p('M-22-9H576L514 14L469 87L478 28L428 45L361 19L176 31L45 64L0 135Z','#19172f')+
    repeat(11,i=>g(29+43*i,-5,p('M-25 0L-8 51L3 19L17 33L19 0Z','#211c39'),.43+(i%5)*.24)))}
  ${layer(5,p('M-22 307Q235 278 476 309T958 286L1222 299V449H-22Z',fill('du-earth'))+
    repeat(47,i=>g(i*461%1240-15,319+i*29%128,p('M-38 1L-28-7H14L35 4L22 11H-14Z',i%2?'#ffba7a10':'#170f2938')+p('M-29-6L14-7L-11-4Z','#ffde9c38')))+
    e(974,302,256,71,fill('du-light'))+e(222,301,206,45,fill('du-light')))}
  ${inn+chest}
  <g data-pop="knight"><g transform="translate(596 330)"><g>
    ${event==='camp'?driftOnce('305 -20;160 -28;0 0',1.6):event==='loot'?driftOnce('-225 -22;-125 -26;0 0',1.7):''}
    ${knight()}
  </g></g></g>
  ${g(600,56,g(0,20,plaque('du',280,115))+t(0,5,ended?'EXPEDITION END':s.vault,28)+
    repeat(4,i=>g(-78+i*52,42,heart(i<s.hp?fill('du-heart'):'#63516d'))))}
  ${s.gearUp?.length?g(600,151,r(-135,-17,270,34,'#171729e8',12)+
    t(0,7,s.gearUp.map(job=>({pick:'Pick',ward:'Ward',rescue:'Rescue'})[job]).join(' · '),20,'#99f8d1')):''}
  ${g(240,377,plaque('du',366,99)+
    t(0,-10,ended?'Gold banked':s.trap+'  +'+s.reward,29,'#ffda74')+
    t(0,27,ended?s.earned+' / '+s.goal:s.cost+' HP cost'+(s.lit?' · lit':s.risky?' · risk':''),25,s.risky&&!ended?'#ff9888':'#fff4d6'))}
  ${g(971,377,plaque('du',354,99)+
    t(0,-10,ended?'The Hearth Inn':'The inn  +'+s.gold,29,'#ffe0a5')+
    t(0,27,ended?(win?'Open again':'Hearth cold'):'Safe · next floor',24,'#92efd8'))}
  ${repeat(3,i=>g(516+i*84,384,r(-38,-26,76,53,i<s.past.length?'#754438':'#2d2644',11)+edge(-37,-25,74,51,10,'#c98e59')+
      t(0,9,i<s.past.length?'+'+s.past[i]:'·',25,'#ffdf8c')))}
  `;
}
const driftOnce = (poses,seconds) => `<animateTransform attributeName="transform" type="translate" values="${poses}" dur="${seconds}s" fill="freeze"/>`;


// Unit squares viewed at 45° yaw, atan(1 / sqrt(2)) pitch. Height is in
// world pixels. All contact points, routes and tile faces use this camera.
const tileWidth = 110;
const rise = Math.sqrt(2/3);
const precision = n=>Math.round(n*100)/100;
function project(i,j,h=0) {
  return [precision(600+(i-j)*tileWidth/2), precision(248+(i+j)*tileWidth/(2*Math.sqrt(3))-h*rise)];
}
// Index diagonals from back to front for the painter's algorithm.
const site = (diagonal,row,h=0)=>project((row+diagonal)/2,(row-diagonal)/2,h);
const half = tileWidth/2;
const slant = precision(half/Math.sqrt(3));
const diamond = `M0 ${-slant}L${half} 0L0 ${slant}L${-half} 0Z`;
const trailRows = [0,-1,0,-1,-2,-1,0,-1];

function landSpec() {
  const pieces=[];
  // Moss and stump are raised plateaus. A narrow causeway turns twice over the water.
  const rims = [
    // diagonal, back row, front row, elevation of the back tile
    [0,-4,2,10],[1,-3,1,7],[2,-2,0,3],[3,-3,-1,19],[4,-4,-2,24],
    [5,-3,-1,21],[6,-2,0,10],[7,-3,1,5],[8,-4,0,13],[9,-3,-1,19]
  ];
  for (const [d,back,front,high] of rims) {
    for (let row=back;row<=front;row+=2) {
      for (const sign of d?[-1,1]:[1]) {
        const h = row===back ? high : row > 0 ? -4 : 0;
        pieces.push({d:sign*d,row,h,road:row===trailRows[d]});
      }
    }
  }
  return pieces.sort((a,b)=>a.row-b.row);
}

// Both cliff faces are projected rectangles. The left face catches the sun,
// the right face sits in shadow, with a lip of moss over the soil.
function cliff(height,side) {
  const y=slant, x=half;
  const wall = `M0 0L${x} ${-y}V${height-y}L0 ${height}Z`;
  return `<g transform="translate(0 ${y}) scale(${side} 1)">
    ${p(wall,fill(side===1?'sc-cool':'sc-warm'),'#172c348c',1)}
    ${p(`M0 18L55 ${18-y}V${35-y}L29 16L13 31L0 32Z`,'#361a3250')}
    ${repeat(4,i=>e(9+i*12,26+(i*7%13)-i*7,i%2?2:4,2,'#ffdfa636'))}
    ${p(`M0 0L55 ${-y}V${12-y}L39-10L32-2L25-3L21 3L0 14Z`,side===1?'#346140':'#709139')}
    ${p(`M0 0L55 ${-y}V${5-y}L0 6Z`,side===1?'#70ac3e':'#afe944')}
  </g>`;
}
function tile({d,row,h,road}) {
  const [x,y]=site(d,row,h);
  const top = road ? 'sc-path' : (d+row*2+20)%3 ? 'sc-meadow' : 'sc-upland';
  const grain = repeat(6,n=>{
    const a=(n*17+43+d*13+row*5+190)%67-33;
    const b=(n*11+77+row*8)%19-9;
    return e(a,b,1+n%3,1+n%2,n%2?'#fffac668':'#3d602528');
  });
  return g(x,y,`<use href="#sc-bank${h}"/>`+p(diamond,fill(top),'#d9f3819e',1.3)+
    p(`M-54 0L0 ${-slant}L53 0L0 -27Z`,'#fcffb06e')+grain);
}
const land = landSpec();
const ground = land.map(tile).join('');
const cliffs = [...new Set(land.map(cell=>cell.h))].map(h=>{
  const height = precision((63+h)*rise);
  return `<g id="sc-bank${h}">${cliff(height,-1)+cliff(height,1)}</g>`;
}).join('');
const shade = (x,y,w)=>e(x,y,w,w*.4,fill('scshade'));
const cluster = (x,y,k)=>g(x,y,'<use href="#sc-shrub"/>',k);
const cap=(x,y,k)=>g(x,y,shade(3,3,49)+p('M-15 5Q-6-24-11-64L14-61Q7-24 21 4Q4 13-15 5Z',fill('sc-stem'),'#833d29',2)+
  e(1,-51,51,16,'#ffa85c')+p('M-61-57C-59-91-20-111 2-109C35-106 62-82 62-57C55-25-51-25-61-57Z',fill('sc-cap'),'#913229',2)+
  e(-11,-88,11,8,'#fff6de')+e(33,-67,9,7,'#fff0d5')+e(-32,-59,7,6,'#fff9dc')+e(6,-50,5,5,'#ffd5a7')+
  p('M-49-68Q-46-84-24-96','none','#ffd79b',4),k);
const blossom=(x,y,k)=>g(x,y,repeat(5,i=>`<g transform="rotate(${72*i})">${e(0,-7,4,7,'#fff8c7')}</g>`)+e(0,0,6,6,'#ffb735'),k);
const crumb=(x,y,k=1)=>g(x,y,p('M-9 6L-13-12L-1-21L12-11L10 6L-2 11Z',fill('sc-egg'),'#ae5726',2)+p('M-11-10L-1-17L8-11L-3-4Z','#fff9bd'),k);

function ant(cargo) {
  return `${e(-1,6,18,5,'#48202845')}
    <g>${drift('0 0;0 -1;0 0',.32)}
    ${p('M-3 1L-11-5L-17 7M-1 1L-4-2L-5 8M3 1L8-3L14 7M12-2L16-12L21-14M11-2L12-13L8-16','none','#38192b',2)}
    ${e(-11,-1,9,6,'#382434')+e(-13,-4,4,1.6,'#ea8650')}
    ${e(0,0,5,5,'#923035')+e(10,-2,7,7,'#48192d')+e(12,-4,1.8,2,'#fffac8')}
    ${cargo?crumb(-5,-13,.73):''}</g>`;
}

const leaf = (x,y,angle,scale,fill) => `<g transform="translate(${x},${y}) rotate(${angle}) scale(${scale})">
  ${p('M0 0Q-54-47 0-113Q52-51 0 0Z',fill)}
  ${p('M0 0L0-90M0-35L13-54M0-47L-17-65','none','#ffe69250',3)}</g>`;


function grove() {
  return layer(1,r(-18,-8,1236,460,fill('sc-sky'))+e(515,65,426,186,fill('sc-sun'))+
    repeat(44,i=>e(i*517%1220,i*173%146,4+i%6*3,4+i%6*3,'#fffcbc48')))+
  layer(2,repeat(13,i=>g(12+i*101,-9,p('M-44 0Q-6 75-72 164H72Q11 79 33 0Z',i%2?'#21766a5c':'#25575754')+
    p('M-27 71L-117 10L-33 84L60 56L100 -3L41 38Z','#115d582b'),.88+i%4*.21))+
    repeat(28,i=>e(i*46,123,80,26+i*67%44,i%2?'#387b6b':'#408672')))+
  layer(3,p('M-22-8H108L87 54L197 7L101 91L57 178H-22ZM1222-8H1115L1135 56L946-8L1135 94L1118 174H1222Z','#105047')+
    repeat(25,i=>leaf(i*56,144,((i*43)%98)-56,.29+((i*43)%7)/16,fill(i%2?'sc-leaf':'sc-bud')))+
    p('M303-7H430L218 165H109ZM487-7H550L342 165H286ZM663-7H765L519 165H426ZM851-7H879L642 165H608Z','#fffabd40')+
    repeat(24,i=>e(i*54,-6,68,22+i*29%52,i%2?'#256943':'#206952'))+
    e(588,115,688,80,fill('sc-mist')))+
  layer(4,p('M-22 111Q118 92 268 110T551 113Q777 90 912 107T1222 99V458H-22Z',fill('sc-water'))+
    e(517,124,534,100,fill('sc-mist'))+
    repeat(123,i=>e((i*173)%1230-15,120+(i*57)%307,7+i*17%37,.7+i%3*.43,i%3?'#dbffdf40':'#0c465b35')))+
  layer(5,repeat(14,i=>g(i*116,444,p('M-93 13C-87-56-18-104 78 19Z','#07505683'),.6+i%4*.38))+
    repeat(23,i=>leaf(i*58,479,i*37%113-55,.4+(i%5)*.13,'#10504994')));
}

function pathFor(sign) {
  const points=trailRows.map((row,i)=>site(i*sign,row));
  return points;
}
function march(points,sign,food,active) {
  const route='M'+points.join('L');
  const inbound='M'+points.slice().reverse().join('L');
  const count=active ? 4 : 2;
  const seconds=active?3:5;
  return repeat(count,i=>`
    <g><animateMotion path="${route}" dur="${seconds}s" begin="-${(i+.34)*seconds/count}s" repeatCount="indefinite"/>
      <g transform="translate(0 -5) scale(${sign*.82} .82)">${ant(false)}</g></g>
    <g><animateMotion path="${inbound}" dur="${seconds}s" begin="-${(i+.74)*seconds/count}s" repeatCount="indefinite"/>
      <g transform="translate(0 10) scale(${-sign*.89} .89)">${ant(food)}</g></g>`);
}
function lane(points,sign,selected) {
  const path='M'+points.join('L');
  const high = sign===-1 ? '#99f692':'#ffd070';
  return `<g>
    ${selected?p(path,'none',high,51):''}
    ${p(path,'none','#9e663996',40)+p(path,'none',selected?'#fff5a4':'#f2bd65',36)}
    <path d="${path}" stroke="${selected?'#fff':'#ffeca5'}" fill="none" stroke-width="${selected?7:4}" stroke-linecap="round" stroke-dasharray="8 18">
      <animate attributeName="stroke-dashoffset" from="0" to="-52" dur="${selected ? .85 : 2.8}s" repeatCount="indefinite"/>
    </path>
    <path d="${path}" fill="none" stroke="${high}" stroke-width="50" stroke-linejoin="round" stroke-linecap="round" stroke-opacity="0">
      <set attributeName="stroke-opacity" to=".32" begin="mouseover" end="mouseout"/>
    </path>
    ${selected?points.slice(1).map(([x,y])=>e(x,y,54,32,fill('sc-glint'))).join(''):''}
  </g>`;
}

function nest(hatched) {
  return g(600,205,`
    ${shade(0,7,130)}
    ${p('M-87 1L-77-44Q-60-89-14-90Q60-100 80-50L88 0C78 40-76 42-87 1Z',fill('sc-bark'),'#523a25',2)}
    ${p('M-84-11Q-74-1-56-2L-48 17L-74 9ZM51-9Q74-6 83-23L77 0L56 14Z','#a3542a')}
    ${p('M-49 24Q-55-48 0-49Q59-51 46 24Q2 42-49 24Z','#52243a','#eb9950',6)}
    ${p('M-39 27Q-40-41 0-39Q43-42 38 25Z',fill('sc-hole'))}
    ${p('M-41 27Q-13 14 37 27L9 44H-9Z','#f2bd65')}
    ${e(0,-65,82,34,fill('sc-moss'))}
    ${repeat(10,i=>e(-73+16*i,-64+(i%3)*6,14,12+(i%3)*3,fill('sc-moss')))}
    ${cluster(-44,-64,.86)+cluster(50,-64,.89)+blossom(-46,-76,.65)+blossom(38,-73,.57)}
    ${cluster(73,7,.64)+cluster(-74,12,.66)}
    ${e(0,-63,36,17,'#527c2c')}
    <g>${drift('0 0;0 -4;0 0',2.4)}
    ${p('M-17-88Q-23-110-43-115M17-88Q24-111 42-115','none','#3b253c',4)}
    ${e(-43,-115,5,5,'#461a31')+e(42,-115,5,5,'#461a31')}
    ${e(0,-80,32,24,fill('sc-queen'))}
    ${repeat(2,i=>g(i*28-14,-80,e(0,0,8,10,'#fff5d7')+e(0,3,5,7,'#271929')+e(-1,1,2,2,'#fff')+e(0,18,9,6,'#6e2734')))}
    ${p('M-5-68Q0-63 5-68','none','#ffedb2',2)}
    </g>
    ${repeat(Math.min(3,hatched),i=>g(-72+i*69,-33+i%2*6,blossom(0,0,.62)))}
  `);
}

function stump(s) {
  const blocked=s.forecast==='blocked';
  const risk=s.forecast==='risk';
  return pop('stump',g(...site(8,-2),`
    ${shade(0,0,106)}
    ${p('M-81 4Q-54-16-53-65L54-65Q48-20 80 6L50 10L21 28L-11 21L-51 30L-40 12Z',fill('sc-bark'),'#573527',2.5)}
    ${repeat(5,i=>p('M'+(i*21-43)+' -47l4 29l-9 31','none','#582d29aa',3))}
    ${e(0,-62,56,34,'#6f3627')+e(-1,-65,54,31,fill('sc-ring'))}
    ${repeat(3,i=>`<ellipse cx="-2" cy="-65" rx="${15+14*i}" ry="${8+8*i}" fill="none" stroke="#b56830" stroke-width="2"/>`)}
    ${cluster(56,16,.86)+cluster(-55,-7,.53)+cap(37,19,.37)+cap(58,24,.26)}
    ${repeat(3,i=>crumb(-35+i*21,23-7*(i%2),.91))}
    ${g(blocked?-72:risk?-116:4,blocked?51:risk?-14:-62,`
      ${shade(0,6,54)}
      <g>${drift('0 0;6 -3;0 0',2)}
      <g transform="scale(-1 1)">
        ${p('M-28 1L-46-15L-57 10M-15 4L-8-14L-3 18M8 3L29-9L36 17M28-10L54-41M23-12L25-41','none','#362233',5)}
        ${e(-10,-10,35,24,'#24213b')+e(-15,-17,29,22,fill(blocked?'sc-red':'sc-shell'))}
        ${p('M-37-19Q-26-43-3-32','none','#fff4be',5)+e(19,-11,19,16,'#2e2342')}
        ${e(26,-15,5,6,'#fff2a8')+e(28,-14,2,4,'#32203b')}
      </g></g>`,blocked ? .94 : .75)}
  `));
}
function mushrooms() {
  return pop('moss',g(...site(-8,-2),shade(0,1,112)+
    cluster(14,-17,1.32)+cluster(65,-11,1.19)+
    cap(-11,-3,.92)+cap(39,4,.74)+cap(-53,16,.49)+
    cluster(-51,23,.62)+cluster(16,21,.6)+blossom(-41,14,.79)+blossom(26,11,.54)+crumb(58,29,1.1)));
}

function signAt(x,text,active,tone,w) {
  return g(x,42,`<g>${active?drift('0 0;0 -4;0 0',1.4):''}
    ${active?e(0,0,w*.73,81,fill('sc-glint')):''}
    ${p('M-15 24L0 44L15 24Z',active?tone:'#143b3a')}
    ${r(-w/2,-27,w,58,'#102d38bc',22)+r(-w/2,-30,w,56,active?tone:'#143b3a',21)}
    ${edge(-w/2+1,-29,w-2,54,20,active?'#fff9d9':tone)}
    ${t(0,8,text,27,active?'#173238':tone)}
  </g>`);
}
function nursery(s) {
  const complete=s.step===5;
  return pop('nursery',g(600,386,`
    ${r(-510,-37,1020,83,'#1021289c',39)+r(-510,-41,1020,80,fill('sc-sign'),39)}
    ${edge(-507,-38,1014,74,36,'#9abf88')}
    ${repeat(8,i=>g(-174+i*50,0,
      e(0,0,21,28,'#5a8272')+e(0,-2,21,28,'#122d33')+e(0,-1,17,23,i<s.food?fill('sc-egg'):'#25494a')+
      e(-5,-9,5,8,i<s.food?'#fffad0':'#406361')))}
    ${t(-335,-8,'NURSERY',18,'#a6dca6')+t(-335,23,s.food+' / 8 crumbs',26)}
    ${t(335,-8,complete?'TRIPS COMPLETE':'ALL MOSS FINISH',18,'#a6dca6')+
      t(335,23,complete?(s.food>=8?'Hatched!':'Try again'):s.safe+' crumbs',26)}
  `));
}

function trails(s) {
  const last=s.trips.at(-1);
  const complete=s.step===5;
  const title={clear:'+3 clear',risk:s.decoy?'1 in 6 risk':'1 in 3 risk',blocked:'Blocked',home:'Home'}[s.forecast];
  const moss=s.leading==='!trail moss', log=s.leading==='!trail stump';
  const left=pathFor(-1),right=pathFor(1);
  const defs=`<defs>${cliffs}
    <g id="sc-shrub">${shade(0,0,45)+repeat(5,j=>leaf(j*5-10,j%3*4,j*31-65,.41+j%3*.09,fill(j%2?'sc-leaf':'sc-bud')))}</g>
    ${grad('sc-sky','#1c7481','#a8dd9f','#ffef9b')+glow('sc-sun','#fffcaf')+glow('scshade','#112334dd')+
    glow('sc-mist','#eefdadce')+glow('sc-glint','#fcff9f98')+grad('sc-water','#84e3be','#329c99','#1d7176','#154860','#112e42')+
    grad('sc-warm','#d08236','#9a4c30','#552b34')+grad('sc-cool','#883e31','#672e38','#282134')+
    fade('sc-bark',1,.2,'#65352c','#c37733','#804027','#512735')+grad('sc-ring','#fff0a7','#df8842')+
    grad('sc-hole','#301e30','#431f2f','#f68c36')+grad('sc-queen','#cf5b35','#722434','#30182a')+
    grad('sc-leaf','#cff569','#589f40','#0b4d42')+grad('sc-bud','#61d886','#0f855d','#124137')+
    fade('sc-cap',.3,1,'#ffbd66','#fd542b','#b72836')+grad('sc-stem','#ac4b2d','#ffcd89','#fffbbb')+
    shine('sc-egg','#ffce49')+shine('sc-shell','#22bfd6')+shine('sc-red','#ff3b29')+
    grad('sc-moss','#dcf376','#98c841','#478535')+grad('sc-meadow','#6db23f','#bafe55','#7cb835')+
    grad('sc-upland','#aed950','#e3fa70','#92c433')+grad('sc-path','#a4cc42','#dfe75b','#8cbb39')+
    grad('sc-sign','#235345','#0e3034')}</defs>`;
  if(s.viewport) return woodland(s,defs,title);
  return `${defs}
    ${grove()}
    ${repeat(2,i=>shade(184+i*832,267,209))+shade(600,301,253)}
    ${[[43,304],[69,335],[364,308],[817,303],[1160,326],[1179,249]].map(([x,y],i)=>
      g(x,y,shade(2,3,37)+p('M0 0L-17-11C8-27 45-4 24 10C0 25-41 10-26-7Z',fill('sc-bud'),'#7bc97d',1.4)+
        (i%2?'':blossom(5,-4,.86)),.59+(i%3)*.24)).join('')}
    ${ground}
    ${[-1,1].map(d=>
      cluster(...site(d*9,-1),.78)+cluster(...site(d*6,-2),.84)+cluster(...site(d*3,-3,17),.6)+
      cluster(...site(d*5,-3,20),.63)+cluster(...site(d*7,1),.51)+cluster(...site(d*2,-2),.72)+
      blossom(...site(d*5,-3,29),.7)+blossom(...site(d*2,-2,12),.86)+blossom(...site(d*7,1,6),.59)+
      cluster(...site(d,1),.46)).join('')}
    ${lane(left,-1,moss)+lane(right,1,log)}
    ${nest(s.hatched)+mushrooms()+stump(s)}
    ${march(left,-1,last?.moss&&last.load,last?.moss||moss)}
    ${march(right,1,last&&!last.moss&&last.load,last&&!last.moss||log)}
    ${s.food>=8?g(600,308,ant(false),1.57):''}
    ${repeat(23,i=>`<g>${drift('0 0;11 -23;0 0',2+i%4)}${jewel(i*731%1200,i*91%321,.34+i%3*.19,'#fff9be')}</g>`)}
    ${signAt(164,complete?'Moss trail':'Moss · +1 safe',moss,'#d4ff95',264)}
    ${signAt(1032,complete?'Stump trail':'Stump · '+title,log,s.forecast==='blocked'?'#ffaf8d':'#ffd67c',302)}
    ${!complete&&s.digs?g(381,36,r(-63,-20,126,40,'#123832ef',19)+t(0,7,s.digs===2?'Spare +1':'Dig 1/2',20,'#fff3a0')):''}
    ${s.next?g(807,36,r(-72,-20,144,40,'#123832ef',19)+t(0,7,'Next '+s.next,19,'#fff3a0')):''}
    ${g(600,36,r(-133,-25,266,50,'#123832ee',25)+repeat(5,i=>e(i*49-98,0,19,19,i<s.step?fill('sc-egg'):'#386351')+t(i*49-98,8,i<s.step?'+'+s.trips[i].food:'·',20,i<s.step?'#401f24':'#fff')))}
    ${nursery(s)}
  `;
}

function coachIcon(name) {
  switch (name) {
    case 'Boiler': return p('M-3-35Q-1-19-23-2Q-31 26-2 31Q32 32 22 0Q19 9 11 7Q18-20-3-35Z','#ff844b')+p('M-5 29Q-19 22-11 9L0-6L7 10Q17 28-5 29Z','#ffe08b');
    case 'Clinic': return r(-10,-29,20,58,'#ffccb9',4)+r(-29,-10,58,20,'#ffccb9',4);
    case 'Workshop': return repeat(8,i=>`<g transform="rotate(${i*45})">${r(-6,-30,12,15,'#fbdb99',2)}</g>`)+e(0,0,23,23,'#ffdd9f')+e(0,0,10,10,'#202438');
    case 'Kitchen': return p('M-25 3H25Q22 29 0 29Q-22 29-25 3Z','#ffdc97')+r(-30,-2,60,7,'#fcbd66',3)+repeat(3,i=>g(-13+i*13,-12,p('M0 0Q7-5 1-10Q-4-14 2-20','none','#fff8ce',4)));
    case 'Pantry': return repeat(3,i=>g((i-1)*20,10,e(0,-3,15,17,i===1?'#f78367':'#ffbc68')+leaf(2,-18,40,.15,'#a0d378')))+p('M-36-1H36L27 26H-27Z','#cb824c','#ffcf81',4)+r(-31,8,62,6,'#ffdb98');
  }
}

const finishes = {
  Boiler:['#c45c46','#763443'],Clinic:['#277f83','#254666'],Workshop:['#96674a','#603649'],
  Kitchen:['#b78937','#885733'],Pantry:['#598955','#235c5b'],
};
const source = name => name==='Kitchen'?'Pantry':'Boiler';
function served(line,name) {
  return Math.abs(line.indexOf(name)-line.indexOf(source(name)))===1;
}
function carriage(name,index,active,startedAt,selected) {
  const [,trim]=finishes[name];
  return pop('car'+(index+1),g(109+index*245,191,`<g>
    ${startedAt===index?'':driftOnce(((startedAt-index)*245)+' 0;0 0',1)}
    ${e(0,111,108,11,'#181724c7')}
    ${r(-115,49,242,20,'#241f36',4)}
    ${repeat(2,j=>g(-67+j*134,80,
      e(0,0,32,32,'#171629')+e(0,0,27,27,fill('trgold'))+e(0,0,21,21,'#303049')+
      `<g><animateTransform attributeName="transform" type="rotate" values="0;360" dur="2s" repeatCount="indefinite"/>${repeat(3,k=>`<g transform="rotate(${60*k})">${r(-2,-22,4,44,'#c6966e')}</g>`)}</g>`+e(0,0,8,8,'#ffd79b')))}

    ${r(-98,66,196,11,'#1c1935',5)+r(-93,69,186,3,'#976745')+repeat(2,i=>r(-124+i*233,50,15,14,'#966a4a',2))}
    ${r(-107,-60,214,132,'#110e26',9)}
    ${r(-103,-59,206,129,fill('tr-'+name),8)}${edge(-99,-52,198,114,6,'#ffd18c9c')}${r(-104,53,208,9,fill('trgold'))}

    ${repeat(16,j=>r(-94+12*j,-48,2,65,'#0f0f241e'))}
    ${repeat(2,j=>g(j*198-99,0,r(-3,-42,6,94,fill('trgold'),1)+repeat(7,k=>e(0,k*14-37,1.5,1.5,'#753725'))))}
    ${repeat(2,j=>g(-67+j*134,78,r(-22,-9,44,11,'#3b2332',3)+r(-14,-8,28,6,'#dca46a',3)))}
    ${repeat(2,i=>g(-70+i*140,-49,p('M-24 0V-22H-28V-28H-7V-22H-10V0Z',fill('tr-rim'),'#232039',2)))}
    ${r(-109,-61,218,16,fill('tr-rim'),6)}
    ${r(-109,-69,218,16,fill('tr-rim'),6)}
${r(-105,-71,210,9,active?'#f9e881':'#b4b9cd',4)}
    ${repeat(2,i=>g(i*138-69,-25,
      e(0,0,43,40,fill('tr-glow'))+r(-22,-17,44,48,fill('trgold'),8)+r(-19,-14,38,42,'#442634',7)+r(-16,-11,32,36,fill('tr-moon'),4)+r(-2,-13,4,40,trim)+r(-17,1,34,4,trim)+r(-24,29,48,5,fill('trgold'),2)))}
    ${r(-90,16,180,35,'#171327a8',6)}
    ${repeat(2,i=>e(-83+i*166,33,3,3,'#ffd48c'))}
    ${e(0,-23,43,43,fill('trgold'))+e(0,-23,39,39,fill('trboard'))}${coachIconAt(name)}
    ${t(0,46,name,26,active?'#fff6b7':'#fff9ea')}
    ${e(0,-91,29,29,'#17182d')+e(0,-91,26,26,selected?'#94f4f5':active?'#ffeb98':'#edf0ff')}${t(0,-80,index+1,27,'#261d34')}
  </g>`));
}
const coachIconAt = name => g(0,-23,coachIcon(name));
function train(s) {
  const display = s.preview || s.line;
  const done = s.stamps.length===3;
  const focus = s.current || 'Workshop';
  const index = s.line.indexOf(focus);
  const adjacent = served(display,focus) || s.linkedByWire;
  const other = s.line.indexOf(source(focus));
  const markSwap = s.leading?.startsWith('!swap ');
  const link = markSwap ? s.leading.split(' ').slice(1).map(n=>n-1) : [index,other];
  const prev = s.line.slice();
  if (!s.preview && s.last?.startsWith('!swap ')) {
    const [,a,b] = s.last.split(' ');
    [prev[a-1],prev[b-1]] = [prev[b-1],prev[a-1]];
  }

  const defs=`<defs>${antique('tr')+grad('tr-sky','#070e33','#244580','#a85883','#ff9d66','#ffc674')+glow('tr-glow','#ffb252b3')+
      grad('tr-moon','#fffceb','#ffe4a0','#ff9a4f')+grad('tr-rim','#c7c2d4','#434162','#1b1d39','#554663')+
      grad('tr-earth','#573949','#281a33','#15152c')+
      Object.entries(finishes).map(([key,[paint,trim]])=>grad('tr-'+key,paint,paint,trim,paint,trim)).join('')}</defs>`;
  if(s.viewport) return railTown(s,defs);
  return `${defs}
    ${layer(1,r(-21,-8,1242,458,fill('tr-sky'))+stars(117,174)+moon(1013,58,'tr-',.85)+
      p('M-22 96Q29 75 88 86Q144 64 179 90L253 97ZM697 104L864 86L834 99L964 113Z','#d0b6de53'))}
    ${layer(2,mountains(0)+e(995,149,360,144,fill('tr-glow')))}
    ${layer(3,repeat(32,i=>pine(-15+i*41,247,.67+(i*67%114)/100,'#25254b'))+
      repeat(2,i=>g(19+1158*i,0,p('M-9-8H5L12 238H-11Z M-37 28H36V36H-37Z','#201c35')))+
      p('M-21 26Q95 90 246 32T552 26T876 25T1221 20M-21 29Q145 117 318 21M875 21Q1090 135 1220 21','none','#262039',2))}
    ${layer(4,repeat(29,i=>pine(i*47,291,.5+i*47%111/100,'#171933'))+r(-22,214,1244,246,fill('tr-earth'))+
      repeat(46,i=>e(i*367%1220,276+i*13%54,6+i%14,4,i%2?'#92624b60':'#1a143066')))}
    ${layer(5,r(-22,322,1244,128,fill('tr-earth'))+repeat(32,i=>r(-12+i*40,329,37,122,'#55375034',3)))}
    <g>${drift('0 0;-64 0',.55)}${repeat(21,k=>r(k*64,300,41,21,'#855242',3)+r(k*64,313,41,4,'#c67b4a',1))}</g>
    ${r(-10,298,1220,13,fill('tr-rim'))}
    ${g(600,40,plaque('tr',695,62)+t(0,10,
      done?'Midnight • '+s.stamps.filter(Boolean).length+' stops served':
      s.preview?'Vote preview  '+s.leading+'   ·   '+(s.linkedByWire?'Bridged':adjacent?'Connected':'Not connected'):focus+' needs '+source(focus)+' next door',28,
      s.preview?(adjacent?'#adf6d8':'#ffb199'):'#fff2db'))}
    ${!done?g(1080,37,r(-102,-22,204,44,'#18162fef',16)+
      t(0,8,s.bridged?'Bridge spent':s.linkedByWire?'Bridge linked':'Bridge ready',22,s.bridged?'#ddbac7':'#ffdc91')):''}
    ${s.wired?.length?g(125,37,r(-99,-22,198,44,'#18162fef',16)+
      t(0,8,s.wired.length+' wired',22,'#9bf6bb')):''}
    ${!done ? p('M'+(109+245*link[0])+' 106 V82 H'+(109+245*link[1])+'V106','none',markSwap?'#94f4f5':adjacent?'#9bf6bb':'#ffc56a',5):''}
    ${s.line.map((car,i)=>carriage(car,i,!done&&(i===index||i===other),prev.indexOf(car),markSwap&&link.includes(i))).join('')}
    ${(s.wired||[]).map(wire=>{
      const [a,b]=wire.split(' ').map(n=>109+245*(n-1));
      const hue=b-a===245?'#8debd1':'#ffca67';
      return p('M'+a+' 308V'+(b-a===245?315:324)+'H'+b+'V308','none',hue,4)+
        e(a,307,5,5,hue)+e(b,307,5,5,hue);
    }).join('')}
    ${s.stops.map((name,i)=>{
      const called = i<s.stamps.length;
      const bridged=!called&&i===s.stamps.length&&s.linkedByWire;
      const lit = called ? s.stamps[i] : served(display,name)||bridged;
      const tone = called ? (lit?'#99f7cb':'#ffb198') : i===s.stamps.length?'#ffdb86':'#adabc4';
      const tag = called ? (lit?'STAMPED':'MISSED') : bridged?'BRIDGE':lit?'READY':'APART';
      return pop('stamp'+(i+1),g(203+397*i,381,
        plaque('tr',372,96,called?'#282340':i===s.stamps.length?'#503146':null)+
        t(0,-11,'0'+(i+1)+'   '+name+'   ·   '+tag,22,tone)+
        t(0,29,name+' + '+source(name),25,'#fff9f0')));
    }).join('')}
  `;
}

export const scenes = {dungeon,trails,train};

function marker(x,y,label,colour='#ffda83',k=1){
  const w=label.length*10+38;
  return g(x,y,r(-w/2,-18,w,36,'#11172be8',13)+edge(-w/2,-18,w,36,13,'#fff4cd52')+t(0,6,label,17,colour),k);
}
function railTown(s,defs){
  const {w,h,portrait:v}=s.viewport;
  const line=s.preview||s.line,focus=s.current,need=source(focus);
  const trackY=v?410:390;
  const row=i=>v?Math.floor(i/2):0;
  const loc=i=>[v?(i===4?450:240+420*(i%2)):135+i*232,trackY+row(i)*445];
  const night=repeat(v?3:1,j=>g(0,trackY+j*445,
    repeat(26,i=>g(i*58-32,0,
      r(0,-61-(i%4)*20,56,139,'#352842')+p(`M-5 ${-60-i%4*20}l34-30l32 30Z`,'#281e3d')+
      repeat(3,k=>r(11+13*k,-51-(i%4)*20,7,12,k===i%3?'#876371':'#ffaf78',2))))+
    r(-20,-3,w+40,v?260:305,fill('tr-earth'))+repeat(42,i=>r(i*33-12,1,20,16,'#805043',3))+
    r(-10,-5,w+20,11,fill('tr-rim'))+r(0,-6,w,3,'#ffde9a')+
    repeat(18,i=>g(78*i,33,r(0,0,77,65,'#604357')+r(0,67,77,65,'#674955')+r(0,134,77,65,'#55394d')+e(11,14,4,2,'#211a38')))));
  const train=line.map((name,i)=>{
    const [x,y]=loc(i),scale=v?1.04:.92;
    return g(x,y,g(-109-245*i,-302,carriage(name,i,name===focus||name===need,i,s.leading?.split(' ').includes(String(i+1)))),scale);
  }).join('');
  const seats=i=>{
    const [x,y]=loc(i%5),j=Math.floor(i/5);
    return [x+((j%5)-2)*(v?68:42),y+(v?70:79)+Math.floor(j/5)*(v?76:86),v?1.13:.97];
  };
  const iron=fill('tr-rim');
  const steam=g(0,0,e(2,-11,23,24,fill('tr-glow'))+
    p('M-9 0Q-16-11-7-17L-6-12L1-28L5-16L11-21Q15-5 8 0Z','#ff612d')+
    p('M-6 0Q-7-8 0-15Q9-7 5 0Z','#fff3a2'));
  const wheel=e(0,0,12,12,iron)+e(0,0,9,9,'#50b7b6')+
    '<g><animateTransform attributeName="transform" type="rotate" dur="6s" values="0;360" repeatCount="indefinite"/>'+
    p('M-9 0H9M0-9V9M-7-7L7 7M7-7L-7 7','none','#b0ede2',2)+'</g>'+e(0,0,4,4,'#26465a');
  const decks=line.map((name,i)=>{
    const [x,y]=loc(i),a=v?183:111;
    return g(x,y+13,r(-a,0,a*2,185,'#101122',6)+r(-a,0,a*2,7,iron)+
      repeat(2,k=>g(0,k*(v?76:86),
        r(-a+9,8,a*2-18,70,fill('tr-'+name),6)+r(-a+9,8,a*2-18,70,'#14192bab',6)+
        r(-a+7,17,a*2-14,6,'#bd7549')+r(-a+7,18,a*2-14,1.5,'#ffca71')+
        r(-a+7,71,a*2-14,11,iron,2)+r(-a+7,71,a*2-14,2,'#ffa556',2)+
        repeat(5,n=>g(-a+22+n*(a*2-44)/4,15,r(-4,-3,8,15,iron,2)+e(0,1,1.5,1.5,'#fff6ac')))))+
      repeat(2,k=>g(k?a-4:-a+4,4,r(-5,0,10,179,iron)+repeat(7,n=>e(0,8+n*26,2,2,'#fed294')))));
  }).join('');
  const benches=s.crew.map((m,i)=>{
    const [x,y,k]=seats(i),kit=s.kits[m.number];
    return g(x+10,y-4,r(-7,-26,22,23,iron,3)+r(-6,-23,20,17,'#14152c',2)+
      (kit===1?g(4,-3,steam,.86):kit===2?g(4,-14,wheel):e(4,-14,5,5,'#56627d'))+
      r(-9,-3,25,5,fill('trgold'),2),k);
  }).join('');
  const work=tool=>Object.values(s.kits).filter(m=>m===tool).length;
  return defs+layer(1,r(-22,-9,w+44,h+28,fill('tr-sky'))+stars(144,255)+moon(w*.86,106,'tr-',.98))+
    layer(2,repeat(19,i=>g(i*76,340,p('M-142 0L0-179L162 0Z','#4d4374')+p('M-44-124L0-179L41-134L13-146L-6-131L-17-149Z','#dcbdce'),.5+(i%5)*.18)))+
    layer(3,repeat(46,i=>pine(i*31-13,338,.73+i%4*.26,'#1c2145'))+night)+train+
    (focus?marker(w/2,v?99:82,focus+'  ↔  '+need,served(line,focus)||s.linkedByWire?'#8affdc':'#ffdf90',v?1.4:1.18):'')+
    (s.next?marker(w/2,v?157:129,'Next · '+s.next,'#dad4ff',v?1.05:.86):'')+
    decks+benches+
    marker(v?127:230,v?96:119,'Steam '+work(1)+'/'+s.quota,'#ffd98e')+
    marker(v?w-127:w-230,v?96:119,s.backup?'Backup used':'Weld '+work(2)+'/'+s.quota,'#86ffe5')+
    crowd(s,(m,i)=>{const [x,y,k]=seats(i);return [x-8,y,k]},'sailor');
}
function woodland(s,defs,title){
  const {w,h,portrait:v}=s.viewport;
  const dx=v?66:71,dy=dx*.52,cx=w/2;
  const hex='M-.5-1 L.5-1 L1 0 L.5 1 L-.5 1 L-1 0 L-.5-1Z';
  const tile=(x,y,i,j)=>{
    const shore=(i*i+j*31)%9===2||x<0||x>w;
    const high=(Math.abs(i*11+j*5))%8<3;
    const grass=fill(shore?'sc-water':high?'sc-upland':j%2?'sc-moss':'sc-meadow');
    const rock=`<g transform="scale(${dx*.99} ${dy*.98})">${p(hex,'#79522b')+'<g transform="translate(0 -.14)">'+p(hex,grass)+'</g>'}</g>`;
    const grove=repeat(3,q=>g((q-1)*20,(q%2)*9,shade(0,0,21)+pine(0,0,.49+((q+i+j)%4)*.04,'#175a45')+
      pine(-3,-6,.4+((q+i+j)%4)*.04,fill('sc-leaf'))));
    return g(x,y,rock+(shore?repeat(4,k=>e(15*k-25,12*Math.cos(i*k+j),9,1.8,'#ccffed88')):
      high?grove:(i+j)%3===0?cap(-14,6,.26)+cluster(10,1,.48)+blossom(14,9,.68):
      repeat(5,k=>blossom(Math.sin(k*12+i)*36,Math.cos(k*16+j)*14,.3+(k%3)*.1))));
  };
  const rows=v?30:15;
  const origin=[cx,h-(v?208:117)],targets=v?[[222,350],[675,350]]:[[196,224],[1003,224]];
  const route=(i,t)=>{
    const [x,y]=targets[i],side=i?1:-1;
    return [cx+(x-cx)*t+side*(v?72:23)*Math.sin(t*Math.PI*1.9),origin[1]+(y-origin[1])*t];
  };
  const path=i=>'M'+repPath(i).join('L');
  function repPath(i){return Array.from({length:25},(_,j)=>route(i,j/24).join(' '));}
  let name='';
  const actors=s.crew.map((m,i)=>{
    const lane=i%2,j=Math.floor(i/2),distance=(Math.floor(j/3)+1)/11;
    const [ox,y]=route(lane,distance);
    const x=cx+(lane?1:-1)*Math.max(v?84:93,Math.abs(ox-cx))+(j%3-1)*(v?45:34);
    const py=y+(v?0:(j%3-1)*(lane?27:-27));
    const supply=s.kits[m.number];
    const loot=supply===1?leaf(1,-7,42,.22,fill('sc-bud')):supply===2?e(-5,-14,6,8,fill('sc-egg'))+e(-7,-16,2,2,'white'):'';
    if(m.number===s.focus)name=badge(x,py-44,m.label,s.viewport);
    return `<g data-player="${m.number}">${g(x,py,g(0,0,ant(false)+loot,v?1.14:.82)+
      t(0,22,m.number,13,'#3a2230',900))}</g>`;
  }).join('');
  const amount=k=>Object.values(s.kits).filter(a=>a===k).length;
  const stores=g(cx,v?520:241,
    g(-63,0,shade(0,8,48)+repeat(7,i=>leaf(i*6-24,10,10*i-42,.55,fill('sc-bud'))))+
    g(63,0,shade(0,10,46)+repeat(8,i=>e(Math.sin(i*7)*21,-9+i%4*4,11,14,fill('sc-egg'))))+
    marker(0,44,'Leaves '+amount(1)+' · Nectar '+amount(2)));
  const home=g(...origin,e(0,3,119,59,fill('sc-bark'))+e(0,-9,96,47,fill('sc-hole'))+
    repeat(8,i=>e(i*20-70,-9+i%2*21,9,13,fill(i<s.food?'sc-egg':'sc-warm'))));
  return defs+layer(1,r(-25,-20,w+50,h+50,fill('sc-water'))+
    repeat(rows,j=>repeat(15,i=>tile(cx+(i-7)*dx*1.5,(j-2)*dy*2+(i%2)*dy,i,j))))+
    layer(2,[0,1].map(i=>p(path(i),'none','#715231',126)+p(path(i),'none','#e3ae62',119)+
      p(path(i),'none',s.leading===['!trail moss','!trail stump'][i]?'#ffea95':'#ebb86c',99)).join(''))+
    stores+home+targets.map(([x,y],i)=>{
      const [a,b]=site(i?8:-8,-2);
      return g(x-a,y-b,i?stump(s):mushrooms())+marker(x,y-148,i?'Stump · '+title:'Moss · +1 safe',i?'#ffc987':'#bdffaa',v?1.22:1);
    }).join('')+actors+name+
    (s.next?marker(cx,v?724:149,'Next · '+s.next):'')+(s.digs?marker(cx,v?864:206,'Dig '+s.digs+'/2'):'');
}
