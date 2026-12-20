import {crowd} from './cast.js';
import {html} from '../ui.js';

const repeat=(n,draw)=>Array.from({length:n},(_,i)=>draw(i)).join('');
const g=(x,y,art,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${art}</g>`;
const ink=(name)=>`url(#ferry-${name})`;
const p=(d,fill,stroke='none',width=1)=>`<path d="${d}" fill="${fill}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/>`;
const line=(d,c,w=2)=>p(d,'none',c,w);
const r=(x,y,w,h,c,radius=0,stroke='none',width=1)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${c}" stroke="${stroke}" stroke-width="${width}"/>`;
const e=(x,y,rx,ry,fill,stroke='none',width=1)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" stroke="${stroke}" stroke-width="${width}"/>`;
const label=(x,y,text,size,color='#183c46',weight=730,align='start')=>
  `<text x="${x}" y="${y}" font-family="system-ui,sans-serif" font-size="${size}" font-weight="${weight}" fill="${color}" text-anchor="${align}">${html(text)}</text>`;
const grad=(name,...colors)=>`<linearGradient id="ferry-${name}" x2="0" y2="1">${colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const side=(name,...colors)=>grad(name,...colors).replace('x2="0" y2="1"','x2="1" y2=".25"');
const glow=(name,c)=>`<radialGradient id="ferry-${name}"><stop stop-color="${c}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const plane=(n,art)=>`<g data-depth="${n}">${art}</g>`;
const drift=(path,time)=>`<animateTransform attributeName="transform" type="translate" values="${path}" dur="${time}s" repeatCount="indefinite"/>`;
const brass=ink('brass'), timber=ink('timber'), navy='#163144', parchment='#fff0c9';
const pin=(x,y)=>e(x,y,5,5,brass,'#552c2c',1)+line(`M${x-2} ${y+2}l4 -4`,'#965032',1.4);

const palette=[
  // Sunlit skin, skin, shadow, hair, coat, lining
  ['#fac388','#bd7651','#793e3c','#312438','#b54333','#ff9564'],
  ['#ffebbe','#edab7a','#b86248','#5e2d34','#156567','#5ac5aa'],
  ['#ffcc94','#db8959','#9f4c35','#311f32','#344e7a','#75b9cd'],
  ['#d59069','#975039','#582a36','#241c2d','#8e3555','#e77368'],
  ['#fdbd83','#af6544','#7d3333','#523340','#754051','#f1b34b'],
  ['#ffdeb3','#eb9c69','#ae5141','#8c3d2f','#2d526f','#489199'],
  ['#e4a476','#b46a4f','#793833','#342334','#af5634','#ffc467'],
  ['#ffe0ad','#d99467','#aa543f','#342435','#235565','#49a89c']
];
const defs=`<defs>
  ${grad('sky','#485488','#d96867','#ffab64','#ffe49a')+glow('haze','#ffb960')+glow('sunset','#ffd77c')}
  ${grad('waves','#ffae71','#a17372','#386884','#136278','#154050')+grad('sun','#fff6c9','#ffe275')}
  ${grad('brass','#fff3ae','#ffcd74','#b96330','#8f4125','#ffbd63')+grad('wall','#37576c','#22455a','#142c42')}
  ${grad('timber','#faad62','#98503c','#4f2d37')+side('rail','#502936','#8c4937','#5f3330')}
  ${side('tower','#fffcd5','#fed393','#a46254')+grad('red','#ff8556','#ca352a','#762837')}
  ${side('hair','#e98c56','#9c4c36','#4d2730')+grad('paper','#fff6db','#ffe9ba','#f0ce9b')}
  ${grad('tag','#35747a','#193f51','#1c3447')+grad('case','#db8641','#bd5b32','#783939')+side('strap','#974b32','#6c2926','#552432')}
  ${grad('steel','#f7f5cd','#8abfb5','#3f7b7b','#204755')+grad('dial','#112834','#224f51','#0e343b')}
  ${glow('shadow','#160f24d9')+glow('flush','#ee704aaf')+glow('halo','#ffe8a1de')}
  ${palette.map(([lit,skin,shadow,hair,coat,trim],i)=>side('skin'+i,lit,skin,skin,shadow)+
      side('coat'+i,trim,coat,coat,navy)+grad('locks'+i,hair,'#331d30')).join('')}
</defs>`;

function lighthouse() {
  return g(372,224,`
    ${p('M-63 5L-46-20L-15-27L14-18L32-20L60 7Z','#55364c')}
    ${p('M-22-13L-12-125H12L23-13Z',ink('tower'),'#5d3237',2)}
    ${p('M-14-102H14L16-80H-16ZM-18-56H18L20-36H-20Z',ink('red'))}
    ${r(-5,-37,10,22,'#342744',4)+r(-3,-77,6,14,'#924436',2)}
    ${r(-12,-154,24,31,ink('sun'),2,navy,3)+p('M-21-152L0-170L21-152Z',navy)}
    ${line('M0-171V-181M-19-121V-136H19V-121M-5-135V-121M8-135V-121',navy,2)}
    ${r(-23,-125,46,6,navy,1)+e(0,-144,40,42,ink('halo'))}
  `,.93);
}

function harbour() {
  return plane(1,r(-20,-10,1240,462,ink('sky'))+e(109,128,218,205,ink('haze'))+
    e(108,127,51,51,ink('sun'))+e(108,126,111,111,ink('sunset'))+
    p('M-21 75Q30 65 60 73Q96 53 127 75L175 79H-21ZM49 146L81 136Q103 129 139 136L187 144ZM264 97L327 92L385 95L426 101Z','#fff0b787'))+
    plane(2,p('M-22 184L7 163L35 177L89 156L130 172L159 167L194 132L240 161L283 133L327 166L402 139L476 180V243H-22Z','#aa6170')+
      p('M-22 178L20 157L50 174L81 183L102 205L166 193L215 209L322 165L369 199L404 182L479 198V246H-22Z','#644d70')+
      repeat(16,i=>g(-3+i*29,223,p('M-15 0V-31L0-44L15-32V0Z','#57415c')+r(-7,-23,5,10,'#ffc16d')+r(4,-23,5,10,'#ffb860'),.52+i%3*.22)))+
    plane(3,r(-20,219,1240,235,ink('waves'))+
      repeat(52,i=>e(i*83%466,222+i*47%141,4+i*9%25,.65+i%3*.42,'#ffb49477'))+
      repeat(36,i=>e(104+Math.sin(i)*i*1.74,221+i*4,6+i*7%17,1+i%3*.56,'#ffe798b8')))+
    plane(4,lighthouse()+g(24,214,
      line('M0 4L0-75L76-99L1-54M-18-75H90M81-74V-43M-5-101L-5 0M44-75L-4-99','#392d46',3)+
      line('M15-71V-46H29V-71M78-43Q84-34 85-43','#392d46',2)+
      r(7,-45,31,22,'#984238',1)+r(5,-23,32,22,'#653c43',1)+r(-15,0,97,8,'#39283f')))+
    plane(5,r(-22,307,492,15,'#462f43')+r(-21,305,491,4,'#bf7151')+
      repeat(7,i=>g(i*78-6,279,r(-6,0,12,97,ink('rail'))+e(0,0,6,3,'#f7b56b')+line('M0 7Q39 41 78 7','#765045',4))));
}

function boat(x,y,k) {
  return g(x,y,`
    ${e(0,8,56,8,ink('shadow'))}
    <g>${drift('0 0;0 3;0 0',2+k)}
      ${line('M-1 1V-68',navy,3)}
      ${p('M-6-65L-39-10L-6-15Z','#fff2ca')+p('M4-54L7-11L39-6Z','#ffba72')}
      ${p('M-48-6H50L35 9H-32Z','#412840')+r(-46,-7,93,4,'#ffd286')+p('M0-68L20-63L0-58Z','#e35339')}
    </g>`,k);
}
function marineLife() {
  return `<g>${drift('0 0;22 -2;0 0',14)}${boat(82,264,.81)+boat(316,236,.55)}</g>
    <g>${drift('0 0;28 -8;0 0',8)}
      ${repeat(5,i=>g(67+i*48,48+i*17%43,line('M-18-4Q-8-6 0 4Q8-6 17-5','#523749',3),.46+i%3*.24))}
    </g>
    ${repeat(14,i=>g(i*79%407,222+i*17%78,`<g>
      <animate attributeName="opacity" values="0;1;0" begin="-${i*.24}s" dur="2.1s" repeatCount="indefinite"/>
      ${p('M0-8L2-1L11 0L2 1L0 7L-1 1L-11 0L-2-1Z','#fff4b8')}</g>`))}
  `;
}

function cap(i) {
  if (i===2 || i===5) return `
    ${p('M-70-52Q-74-131-5-128Q62-134 70-53Z',ink('coat'+i),'#442639',3)}
    ${repeat(9,j=>line('M'+(j*15-60)+' -57q0 -51 '+(60-j*15)+' -69','#fff1bb39',2))}
    ${r(-73,-70,146,24,ink('coat'+i),9,'#442639',3)+e(-4,-131,15,14,palette[i][5])}
    ${p('M-71-48Q-17-65 70-47','none','#ffdaa0',3)+r(20,-68,24,19,brass,3)}
  `;
  if (i===1 || i===6) return `
    ${p('M-68-57Q-64-133-7-117Q53-130 61-59Z',ink('coat'+i),'#4e2838',3)}
    ${p('M-62-85Q3-99 57-84L60-67H-66Z','#ffb349')}
    ${p('M-107-55Q-42-97 100-56Q109-42 75-39Q22-67-66-39Q-108-34-107-55Z',ink('coat'+i),'#472437',3)}
    ${line('M-101-53Q-37-93 94-56','#ffd488',3)}
    ${g(40,-78,p('M-8-3L-23-22L-2-12L19-39L9-7Z','#acd29e')+e(0,0,12,12,brass)+e(0,0,5,5,'#ef6446'))}
  `;
  return '';
}

function portrait(id) {
  const i=Number.isInteger(id) && palette[id]?id:0;
  const [lit,skin,shadow,hair,coat,trim]=palette[i];
  const locks=ink('locks'+i);
  const spectacles=i%2===1;
  const curls=[0,3,7].includes(i);
  const braid=[1,4,7].includes(i);
  const fringe=curls ? repeat(7,j=>g(j*18-54,-60-Math.sin(j*.58)*19,
    e(0,0,19,20,locks)+line('M-14-4Q-11-16 0-16','#ffba763b',3))) :
    p('M-70-15Q-81-106-8-98Q66-108 69-19Q48-31 31-68Q3-36-57-34L-62-16Z',locks)+
    line('M-49-43Q-3-54 14-80M-43-52Q-11-65-7-74','#ffc99235',3);
  return g(216,218,`
    ${braid?p('M-78 81Q-108-107-9-111Q97-119 81 80Z',locks):''}
    ${p('M-133 144Q-122 63-57 57L-24 49H28L57 57Q124 61 133 144Z',ink('coat'+i),'#38253b',3)}
    ${line('M-129 138Q-117 78-76 68L-55 62',lit,4)}
    ${p('M-32 33V64L0 108L32 64V32Z',skin)}
    ${p('M-33 32V57Q-5 76 33 57V38Z',shadow)}
    ${repeat(2,j=>`<g transform="scale(${j?1:-1} 1)">
      ${p('M0 93L39 52L69 59L50 91L71 102L25 146H6Z',coat,'#482738',2)}
      ${p('M2 93L34 51L57 57L17 108Z','#fff1c9')}
      ${line('M37 85L55 58M26 139L67 102M93 142L88 114',trim,3)+pin(49,105)}
    </g>`)}
    ${p('M-34 66Q-9 77 32 68L12 93L20 145H-14L-6 95Z',ink('red'))}
    ${p('M-14 82Q0 96 14 82L10 98H-7Z','#ff9459')+pin(0,126)}
    ${braid?repeat(2,j=>g(j*136-68,29,repeat(5,n=>e(Math.sin(n)*5,n*14,14-n,16,locks))+r(-11,65,22,9,trim,4))):''}
    <g>${drift('0 0;0 -2;0 0',3.4)}
      ${e(0,-27,74,76,locks)}
      ${repeat(2,j=>g(j*125-62,1,e(0,0,16,21,skin,shadow,2)+e(0,2,8,10,shadow)+e(0,19,5,5,brass)))}
      ${p('M-62-27Q-62-91-5-88Q63-92 62-29L59 14Q53 53 4 59Q-51 57-58 16Z',ink('skin'+i),'#582834',2.2)}
      ${line('M-57-22Q-59 20-45 30',lit,3)}
      ${repeat(2,j=>g(j*53-26,-8,`
        ${e(0,25,22,12,ink('flush'))}
        ${line('M-14-15Q-4-23 12-16',hair,5)}
        <g><animateTransform attributeName="transform" type="scale" values="1 1;1 1;1 .09;1 1;1 1" keyTimes="0;.68;.70;.72;1" dur="${3.1+i*.21}s" repeatCount="indefinite"/>
          ${e(0,2,10,13,'#fff3d8')+e(2,3,7,10,'#362237')+e(0,-1,3,3,'#fff')}
          ${line('M-11-4Q-4-11 8-7',hair,2.5)}
        </g>
        ${repeat(3,n=>e(n*6-6,22+n%2*4,1.3,1.3,shadow))}
      `))}
      ${p('M0-4L-6 10L6 11Z',shadow)+line('M-6 7L-5 11L3 13',lit,2)}
      ${i%3===0?p('M-19 28Q0 33 20 26Q2 54-19 28Z','#682436')+p('M-13 30L15 29Q7 37-13 30Z','#fff3d8'):
        line('M-14 28Q0 41 17 26','#6c2a2b',4)}
      ${spectacles ? repeat(2,j=>g(j*53-26,-5,e(0,0,21,20,'#9deef31c',navy,4)+line('M-15-6L-8-13','#fff7cfbd',3)))+
        line('M-5-6Q0-10 5-6M-47-6L-64-13M47-6L65-13',navy,4) : ''}
      ${fringe+cap(i)}
    </g>
  `);
}

function cabin() {
  return `
    ${r(428,-2,776,445,ink('wall'))+repeat(10,i=>r(430,i*46,775,3,'#10283d')+r(430,i*46+4,775,2,'#59808165'))}
    ${r(-4,0,25,365,ink('wall'))+r(420,0,25,365,ink('wall'))+r(0,-2,436,16,timber)}
    ${r(13,8,416,354,'none',15,navy,10)+r(17,11,409,350,'none',12,brass,4)}
    ${line('M23 12Q189 63 414 13','#67403d',3)}
    ${repeat(9,i=>g(45+i*43,18+Math.sin(i*.36)*19,p('M-13 0L0 22L14 0Z',['#e8553b','#ffdf87','#167b84'][i%3])))}
    ${repeat(2,i=>r(857+i*319,0,12,359,ink('rail'))+r(860+i*319,0,3,359,'#d79050'))}
    ${r(-3,353,1210,91,ink('rail'))+r(-3,354,1210,22,timber)+r(-3,355,1210,4,'#fbb26d')}
    ${repeat(48,i=>e(i*273%1200,379+i*41%65,15+i%10,1,'#150e2326'))}
    ${r(53,376,327,49,ink('tag'),11,brass,2)+pin(67,400)+pin(366,400)}
    ${label(216,410,'Harbour office',29,parchment,760,'middle')}
  `;
}

const anchor=(color)=>e(0,-18,5,5,'none',color,3)+line('M0-13V20M-10-7H10M-19 3Q-19 23 0 20Q20 23 19 3M-19 3L-12 8M19 3L12 8',color,4);

function ticket(c) {
  const stamp=c.good?'#1c7054':'#a84238';
  return `
    ${r(453,29,397,395,'#160f23a4',17)+r(446,24,397,395,'#bb8657',17)}
    ${r(446,18,397,395,ink('paper'),17)+r(454,26,381,379,'none',11,'#be8f5f',2)}
    ${r(454,26,381,54,ink('tag'),11)}
    ${g(486,53,anchor('#f7c977'),.81)}
    ${label(521,62,'FERRY PASS',26,parchment)+label(810,62,'0'+c.number+' / 05',23,'#f8d489',740,'end')}
    ${label(477,132,c.name,43)}
    ${['Valid through','Port seal','Declared'].map((text,i)=>g(477,184+i*56,
      line('M0-32H333','#d3ae7f')+label(0,3,text,24,'#715344',600)+
      label(334,4,['Day '+c.valid,c.seal,c.kg+' kg'][i],33,'#123e4c',790,'end'))).join('')}
    ${repeat(34,i=>r(462+i*10.6,321,6,2,'#99694399'))}
    ${repeat(2,i=>e(446+i*397,322,9,9,'#212c3a'))}
    ${repeat(43,i=>r(478+i*5.55,344,1+i*17%4,39-i%5,'#8457399c'))}
    ${g(778,362,e(0,0,30,30,'none','#917254',2)+e(0,0,25,25,'none','#a4784b')+anchor('#91634d'))}
    ${c.verdict?`<g data-pop="stamp"><g transform="translate(632 361) rotate(-5)">
      ${r(-145,-30,290,60,stamp,10,parchment,4)+r(-139,-24,278,48,'none',6,'#fff2c497',2)}
      ${label(0,12,c.verdict.toUpperCase(),38,'#fffceb',900,'middle')}
    </g></g>`:''}
  `;
}

function inspection(c) {
  return g(1020,0,`
    ${r(-142,26,284,104,'#091b2b70',17)}
    ${r(-142,21,284,104,ink('tag'),17,brass,3)+pin(-129,74)+pin(129,74)}
    ${label(0,61,'TODAY  /  DAY '+c.day,24,'#aee5db',730,'middle')}
    ${label(0,104,c.port+' pier',38,parchment,790,'middle')}
    ${e(0,411,175,25,ink('shadow'))}
    ${line('M-37 186V159Q-37 148-27 148H26Q37 148 37 159V186',brass,12)}
    ${r(-28,140,56,16,ink('strap'),7)+line('M-23 143H23','#d8955e',2)}
    ${r(-104,171,208,122,ink('case'),14,'#5f2833',3)}
    ${r(-99,176,198,108,'none',11,'#fda65b',2)}
    ${repeat(2,i=>`<g transform="scale(${i?1:-1} 1)">
      ${r(57,171,18,117,ink('strap'),2)+line('M59 175V286','#e29a63',2)}
      ${p('M85 172Q104 170 104 190Q85 191 85 172ZM103 264V288H82Q79 269 103 264Z',brass)}
      ${r(54,209,24,32,brass,5)+r(58,214,16,21,'#824433',3)+r(65,220,3,16,brass)}
      ${pin(66,264)}
    </g>`)}
    ${g(-13,231,e(0,0,32,32,'#226571',parchment,3)+anchor('#ffe8aa'))}
    ${line('M36 155Q58 172 38 189','#ffc773',3)}
    <g transform="translate(39 210) rotate(14)">
      ${p('M-14-16L-2-27L13-16V28H-14Z',ink('paper'),'#974732',2)+e(0,-17,3,3,'#874528')}
      ${line('M-9 5H8M-9 11H8M-9 17H4','#8b6b53')}
    </g>
    ${r(-137,285,274,13,ink('brass'),5)}
    ${p('M-123 298H123L143 399L133 408H-133L-144 399Z',ink('steel'),'#173442',3)}
    ${r(-121,313,242,77,ink('dial'),10,'#e8dfb6',3)}
    ${repeat(21,i=>r(i*10-103,319,2,i%5?4:9,'#c0f5d897'))}
    ${label(0,369,'Scale  '+c.actual+' kg',34,'#caffdb',760,'middle')}
    ${pin(-132,397)+pin(132,397)}
  `);
}

export function ferry(c) {
  if(c.viewport) return inspectionPier(c);
  return defs+harbour()+marineLife()+portrait(c.portrait)+cabin()+ticket(c)+inspection(c);
}
function inspectionPier(s) {
  const {w,h,portrait:v}=s.viewport,top=v?530:412;
  const k=v?1.14:.87;
  const pass=g(v?34:412,v?661:64,g(-446,-18,ticket(s)),k);
  const weigh=g(v?684:951,v?636:49,g(-1020,0,inspection(s)),k);
  const desk=g(v?449:224,top,
    e(0,-161,181,178,ink('haze'))+g(-216,-378,portrait(s.portrait))+
    r(-191,-36,382,48,timber,4)+r(-192,-35,384,6,brass,2)+
    repeat(2,j=>g(j?177:-177,0,r(-8,-396,16,397,timber)+pin(0,-22)))+
    r(-193,-408,386,20,timber,3)+line('M-179-392Q0-295 179-392','#764333',4)+
    repeat(9,i=>g(-152+i*38,-352-((i-4)**2)*2.1,p('M-12 0L0 24L13 0Z',['#ea5637','#ffec99','#1c7385'][i%3])))+
    r(-126,-12,252,41,ink('tag'),9,brass,2)+label(0,16,s.name,23,parchment,700,'middle'),v?1.16:.91);
  const wood=v?604:439;
  const loc=i=>v?[86+(i%10)*81,1192+Math.floor(i/10)*71,1.36]:
    [58+(i%17)*67+(i>=34?32:0),490+Math.floor(i/17)*58,1.11];
  const stalls=s.crew.map((m,i)=>{
    const [x,y,k]=loc(i),kit=s.kits[m.number];
    const scale=r(-11,-6,22,9,ink('steel'),2,brass,1)+r(-6,-4,12,4,'#4adeb6',1)+
      r(-12,-10,24,4,brass,2)+line('M-5-21V-25H5V-21',brass,2)+
      r(-10,-22,20,12,ink('case'),2,'#402438')+line('M-6-22V-10M6-22V-10','#ebbb71');
    const pass=r(-9,-24,18,25,ink('paper'),2,'#874832')+
      line('M-6-19H6M-6-15H6M-6-11H2M-6-6H3','#946555',1.5)+
      e(5,-13,6,6,'#74f0ff94','#145665',3)+line('M10-7L15 1','#28334b',4)+line('M1-15L4-17','#fff');
    const supply=kit===1?scale:kit===2?pass:r(-9,-13,18,14,ink('tag'),3,brass,1)+line('M-9-7H9',brass);
    return g(x,y,e(0,6,27,5,'#341c32ab')+r(-26,-5,53,14,ink('strap'),3)+
      r(-26,-8,53,7,ink('steel'),2)+r(-26,-8,53,2,kit===1?'#ffd679':kit===2?'#78f9ec':'#8bb1ca')+
      line('M-22 3H22','#f5bf7159')+g(12,-9,supply),k);
  }).join('');
  return defs+
    plane(1,r(-22,-8,w+44,h+24,ink('sky'))+e(w*.28,126,245,195,ink('haze'))+
      e(w*.71,106,56,56,'#fff5c3'))+
    plane(2,g(v?368:64,v?95:20,lighthouse())+
      p(`M-30 ${top-128} Q268 ${top-276} 608 ${top-126}T1353 ${top-181} V${h}H-30Z`,'#487588')+
      r(-35,top-110,w+70,h,ink('waves'))+repeat(60,i=>e(i*109%w,top-100+i*113%197,7+i%23,2,'#bbfbff88')))+
    plane(3,r(-19,wood,w+38,h-wood+15,ink('wall'))+
    repeat(v?21:6,j=>g(0,wood+j*52,r(0,0,w,48,timber,3)+r(0,2,w,3,'#fcc67366')+
      repeat(6,i=>pin(31+211*i+(j%2)*48,11)+e(73+i*168,27,16+j%7,2,'#411e244d')))))+
    g(v?26:270,v?76:59,marineLife())+boat(w*.86,top-47,.69)+
    desk+pass+weigh+stalls+
    crowd(s,(m,i)=>{const [x,y,k]=loc(i);return [x-11*k,y-8*k,k]},'sailor');
}
