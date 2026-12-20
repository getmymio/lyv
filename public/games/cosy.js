import {crowd} from './cast.js';
import {html} from '../ui.js';

const repeat=(n,paint)=>Array.from({length:n},(_,i)=>paint(i)).join('');
const place=(x,y,body,scale=1)=>`<g transform="translate(${x} ${y}) scale(${scale})">${body}</g>`;
const rect=(x,y,w,h,fill,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const oval=(cx,cy,rx,ry,fill)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
const dot=(x,y,r,c)=>oval(x,y,r,r,c);
const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
const line=(color,w,d)=>`<path fill="none" stroke="${color}" stroke-linecap="round" stroke-linejoin="round" stroke-width="${w}" d="${d}"/>`;
const text=(x,y,msg,size=23,fill='#ffefd1')=>`<text x="${x}" y="${y}" fill="${fill}" text-anchor="middle" font-family="Segoe UI, sans-serif" font-size="${size}" font-weight="750">${html(msg)}</text>`;
const label=(x,y,msg,width=164,fill='#142638',ink='#fff2da')=>place(x,y,
  rect(-width/2-2,-30,width+4,46,'#17092b48',16)+rect(-width/2,-30,width,42,fill,15)+
  `<rect x="${-width/2+3}" y="-27" width="${width-6}" height="36" rx="12" fill="none" stroke="${ink}" stroke-opacity=".29" stroke-width="1.5"/>`+
  text(0,-1,msg,Array.from(msg).length>=11?19:22,ink));
const depth=(n,body)=>`<g data-depth="${n}">${body}</g>`;
const pop=(key,body)=>`<g data-pop="${key}">${body}</g>`;
const paint=id=>`url(#${id})`;
const diagonal=(id,...colors)=>`<linearGradient id="${id}" x1="0" y1="0" x2=".65" y2="1">${stops(colors)}</linearGradient>`;
const halo=(x,y,w,h,id)=>oval(x,y,w,h,paint(id));
const lightbeam=(id,color)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${color}" stop-opacity=".42"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></linearGradient>`;
const stops=colors=>colors.map((c,i)=>`<stop offset="${i/(colors.length-1)}" stop-color="${c}"/>`).join('');
const gradient=(id,...colors)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${stops(colors)}</linearGradient>`;
const light=(id,c)=>`<radialGradient id="${id}"><stop stop-color="${c}" stop-opacity=".56"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`;
const drift=(values,seconds,offset=0)=>`<animateTransform attributeName="transform" type="translate" values="${values}" dur="${seconds}s" begin="-${offset}s" repeatCount="indefinite"/>`;
const float=(body,values,seconds,offset)=>`<g>${drift(values,seconds,offset)}${body}</g>`;
const enter=(body,from,duration=.6)=>`<g><animateTransform attributeName="transform" type="translate" from="${from}" to="0 0" dur="${duration}s" fill="freeze"/>${body}</g>`;
const short=label=>Array.from(label??'').slice(0,12).join('');
const star=(x,y,r,c)=>place(x,y,path(c,'M0 -10 Q1 -1 8 0 Q1 1 0 10 Q-1 1 -8 0 Q-1 -1 0 -10Z'),r/10);

// Underwater garden. Six swimmers at most carry labels. The rest of the
// occupants remain in the server roster and can visit the foreground again.
function swimmer(kind){
  const [base,fins,stripe]=[
    [paint('aqGolden'),'#ff7044','#fff3b9'],[paint('aqBlue'),'#398cb9','#163f70'],[paint('aqRuby'),'#ce376b','#ffe8cc']
  ][kind];
  return `<g>
    <g><animateTransform attributeName="transform" type="rotate" values="-12 30 0;12 30 0;-12 30 0" dur="1s" repeatCount="indefinite"/>
    ${path(fins,'M26 0 Q40 -18 60 -20 Q53 -4 59 19 Q42 14 26 0Z')}
    ${line(base,2,'M42 -2L52 -12 M42 3L52 11')}</g>
    ${path(fins,kind===1?'M-19 -13 Q-12 -30 21 -42 L14 -20 L27 -14 M-10 16 L15 36 L22 10':'M-18 -14 Q0 -38 23 -13 M-9 11 L17 27 L22 8')}
    ${line('#14295872',3,'M-44 2 C-43 -23 -2 -33 37 0 C6 31 -36 23 -44 2Z')}
    ${path(base,'M-44 2 C-43 -23 -2 -33 37 0 C6 31 -36 23 -44 2Z')}
    ${path(stripe,kind===1?'M-14 -19 L-8 18 L1 17 L-1 -19Z M9 -16 L13 13 L21 9 L18 -12Z':'M-9 -20 Q-4 0 -8 18 L3 17 Q6 1 1 -19Z M14 -13 Q19 0 13 13 L21 9 Q24 -2 21 -10Z')}
    ${line('#fff0c7',2,'M-31 -12 Q-22 -19 -15 -18')}
    ${oval(-27,-3,7.3,8,'#fffce3')+dot(-28,-3,4.8,'#132738')+dot(-30,-5,1.7,'white')}
    ${repeat(8,i=>dot(-4+i%4*6,-12+Math.floor(i/4)*5,1.4,'#ffffff80'))}
    ${line('#ffffff98',2,'M-40 8 Q-18 27 16 11')}
    ${oval(-28,6,5,2.8,'#f56d6c95')+path(fins,'M-7 4 Q1 1 7 10 Q-3 16 -7 4Z')}
    ${line('#692933',2,'M-42 3Q-39 7 -35 4')}</g>`;
}
function kelp(x,y,h,c,sign=1){
  return place(x,y,`<g transform="scale(${sign} 1)">
    <animateTransform attributeName="transform" additive="sum" type="rotate" values="-4;4;-4" dur="${3+x%4}s" repeatCount="indefinite"/>
    ${path(c,'M0 5C-41 -49 25 -92 5 -133 C-3 -160 -35 -187 -2 -226 Q-10 -184 22 -151 C53 -112 -6 -74 8 -46 L21 5Z')}
    ${line('#9cf1b650',3,'M8 0 Q-9 -42 12 -92 T4 -163')}</g>`,h/226);
}
function coral(x,y,color,scale){
  const d='M0 5 Q-4 -47 1 -87 Q-12 -96 -13 -127 M-1 -53 Q27 -64 28 -92 L27 -115 M29 -87 Q54 -84 51 -113 M-2 -37 Q-51 -49 -45 -103 M-44 -68 Q-71 -73 -68 -92 M-4 -74 L-23 -95 M0 -14 Q47 -20 52 -67';
  return place(x,y,line('#241c4144',24,d)+line(color,17,d)+line('#fff3b24a',5,d),scale);
}
function ray(kind){
  return `<g>
    ${line('#d9bffe',4,'M40 3 Q90 -20 107 1T164 0')}
    ${path(paint('aqRay'+kind),'M-95 -14 Q-78 -28 -44 -27 Q-21 -41 36 -65 L12 -27 Q47 -7 56 0 Q39 6 10 22 L28 61 Q-16 39 -51 27 Q-84 22 -95 -14Z')}
    ${line('#ffebf5aa',2,'M-88 -16Q-62 -30 -41 -22L29 -58M-32 5Q0 26 21 52')}
    ${path('#f6ffea','M-95 -14 Q-65 9 -40 2 L37 8 Q-74 53 -95 -14')}
    ${oval(-69,-10,7,9,'#203654')+dot(-72,-13,2,'white')}
    ${repeat(9,i=>star(-43+(i%3)*18,-17+Math.floor(i/3)*13,3+i%4,'#fff1a3'))}
  </g>`;
}
// Broken arches fade into the blue. Texture stays in the cached scenery.
function oceanFloor() {
  const spire=(x,y,h)=>place(x,y,
    path('#0f4973','M-32 0L-37 -94L-32 -137L-20 -155L-11 -119L0 -131L24 -100L33 0Z')+
    path('#2c7f91','M-32 -137L-20 -155L-24 -102L-20 -43Z')+
    line('#219492',7,'M-36 -105L-41 -113M-35 -97L-24 -101M-30 -117L-23 -114'),h/155);
  const pebble=(x,y,w)=>place(x,y,
    oval(5,7,37,9,'#432f593d')+path(paint('aqRock'),'M-35 3Q-24 -28 -4 -27L15 -23Q29 -19 36 3Q0 18 -35 3Z')+
    line('#8bbed783',3,'M-22 -15Q-9 -29 12 -21'),w/70);
  return `<defs>
    ${gradient('aqSea','#57e7db','#1795a6','#175881','#142d56','#241b45')}
    ${gradient('aqSand','#ffe699','#dc9587','#8c6790','#30366a')}
    ${diagonal('aqRay0','#effaff','#999bff','#744eb5')}
    ${diagonal('aqRay1','#ffea9c','#ff9a65','#e14246')}
    ${diagonal('aqRay2','#ffc6ff','#ef6bc5','#9441b1')}
    ${gradient('aqRock','#6899b4','#42568c','#1d305a','#1c1d3b')}
    ${gradient('aqGolden','#fffc88','#ff9f24','#fc5c34')}
    ${gradient('aqBlue','#a3fef2','#55bce0','#3670b4')}
    ${gradient('aqRuby','#ffc69a','#ff6a86','#b7377f')}
    ${diagonal('aqBlade','#48ffd4','#1cacc5','#06466e','#151a43')}
    ${diagonal('aqFan','#ffe1a2','#fb765d','#c63376','#542671')}
    ${light('aqHalo','#9ffae2')+light('aqSurface','#fbffde')+light('aqShadow','#1c103b')}
    ${lightbeam('aqBeam','#cbfff3')}
  </defs>`+
  depth(1,rect(-20,-8,1240,456,paint('aqSea'))+halo(438,-4,520,215,'aqSurface')+
    repeat(46,i=>oval(i*149%1240-20,i*43%33,17+i*17%88,2+i%5,'#e1ffea43'))+
    repeat(9,i=>path(paint('aqBeam'),`M${-90+i*165} -8h${22+i%3*20}l-102 368h-200Z`)))+
  depth(2,repeat(17,i=>spire(5+i*85,408,105+(i*157)%149))+
    path('#0a4163','M-24 400V164Q81 139 136 207T278 286Q444 348 639 292T1010 266L1116 189L1227 163V434Z')+
    repeat(17,i=>place(352+(i*197)%530,97+(i*79)%152,path('#93f2f651','M-11 0Q0 -8 9 -1L15 -5L14 5L9 1Q-2 8 -11 0'),.39+i%5*.18)))+
  depth(3,repeat(10,i=>place(70+i*122,402,path('#082e52','M0 0Q-58 -62 -33 -129Q-32 -57 9 -38Q-22 -89 33 -151Q2 -76 21 0'),.45+i%3*.22))+
    path(paint('aqSand'),'M-22 309 Q232 391 415 351T851 351 Q1089 306 1226 333 V450 H-22Z')+
    repeat(80,i=>oval(i*123%1200,365+(i*97)%80,2+i%5,2,'#ffdaa451'))+
    repeat(7,i=>line('#ffe9bc56',3,`M${174*i} ${363+i%3*13}q38 8 88 -2t52 0`)))+
  depth(4,halo(1061,393,216,48,'aqShadow')+halo(115,409,214,44,'aqShadow')+
    repeat(13,i=>`<g transform="translate(1036 367) rotate(${i*14-84})">
      ${rect(-16,-141,32,54,paint('aqRock'),5)+line('#94cfcb78',3,'M-12 -137H12')+
      dot(-3,-120,6,'#1f37655b')+dot(5,-127,3,'#18275450')}</g>`)+
    repeat(11,i=>pebble(i%2?1192-i*14:12+i*23,374+(i*11)%19,41+(i*37)%49))+
    repeat(9,i=>place(925+i*28,295-i%5*13,oval(0,0,24,7,'#68cbb6')+oval(0,-2,18,4,'#238e91'),.6+i%3*.23)))+
  depth(5,repeat(15,i=>pebble(i%2?1180-i*21:13+i*21,436-(i*11)%26,48+(i*27)%75))+
    repeat(13,i=>place(i%2?1142+i*7:6+i*9,416+(i*33)%31,
      rect(-14,-51,28,57,paint('aqFan'),12)+oval(0,-47,14,8,'#fc9c9b')+oval(0,-47,10,5,'#912d69'),.6+i%5*.26)));
}
function aquarium(s) {
  const spots=s.visitor!==null
    ? [[450,129],[183,94],[697,78],[207,255],[697,238],[451,289]]
    : [[573,131],[249,104],[905,106],[293,262],[915,260],[578,288]];
  const current=s.last==='bubbles';
  return `${oceanFloor()}
  ${repeat(30,i=>float(dot((i*125)%1200,70+(i*123)%270,1+i%3,'#c9ffeb85'),'0 0;4 -16;0 0',4+i%4,i*.46))}
  ${repeat(9,i=>kelp(1170+(i%4-2)*29,400,155+(i*153)%245,i%2?paint('aqBlade'):'#0d566d',i%2?1:-1))}
  ${repeat(8,i=>kelp(i*24,409,295-i*45%200,i%2?paint('aqBlade'):'#164867',i%3?-1:1))}
  ${coral(162,414,s.reefs?paint('aqFan'):'#8277ae',1.15)}
  ${coral(1111,406,s.reefs>1?'#c68cf2':'#283954',.85)}
  ${repeat(9,i=>place(i%2?1185-i*16:11+i*16,433+(i*19)%18,repeat(6,j=>`<g transform="rotate(${j*32-80})">${path(paint('aqBlade'),'M0 0Q-24 -19 -9 -53Q18 -34 0 0')}</g>`),.72+i%3*.24))}
  ${repeat(2,i=>coral(25+i*1150,440,i?'#ce6286':'#a85286',.65))}
  ${repeat(current?38:13,i=>`<g>${drift('0 0;12 -228;-5 -446',3.6+i%2,i*.421)}
    <circle cx="${current?148+i*85%892:170+(i%2)*894+i*31%66}" cy="451" r="${3+i%7}" stroke="#cdfff697" fill="#cdffff11" stroke-width="2"/></g>`)}
  ${repeat(8,i=>float(star(87+i*71%154,302+i*39%77,5+i%3,'#a4fff1b8'),'0 0;4 -17;0 0',4,i*.71))}
  ${s.last==='feed'?repeat(14,i=>enter(dot(397+(i*93)%391,93+(i*49)%60,4,'#ffe5a1'),'0 -180',.8+i*.1)):''}
  ${!s.school.length ? repeat(5,i=>place(249+168*i,201+Math.sin(i*4)*47,float(`<g transform="scale(${i<2?-1:1} 1)">${swimmer(i%3)}</g>`,'0 0;21 -10;0 0',5+i%3,i),i%2?.99:1.43)):''}
  ${s.school.map((p,i)=>{
    const [x,y]=spots[i];
    const trick=i===0&&s.last==='train'?p.trick:null;
    const sprite=swimmer(p.kind);
    const act=trick==='Twirl'?`<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.2s"/>${sprite}</g>`:
      trick==='Leap'?float(sprite,'0 0;10 -42;20 0;0 0',3,0):
      trick==='Dash'?float(sprite,'0 0;-88 -15;0 0',2,0):sprite;
    const body=(i===0?oval(0,0,139,95,'url(#aqHalo)'):'')+
      `<g transform="scale(${x<540?-1:1} 1)">${act}</g>`+
      label(0,51,short(p.label),174,i?'#103450bf':'#ffefc3',i?'#fffde7':'#0d425e')+
      rect(-59,61,118,20,'#0a3044f2',8)+text(0,76,'L'+p.level+' · '+(p.trick||'Bond '+p.bond),14,'#adeeda')+
      (p.level>=2?star(0,-38,11,'#ffe98b'):'');
    const driftPath=current?'0 0;16 -36;-17 -4;0 0':'0 0;26 -6;0 0';
    const fish=place(x,y,enter(float(body,driftPath,5+i%3,i),s.last==='feed'?`${(x-575)*.25} 44`:i?'0 0':'0 27'),i?.88:1.19);
    return i?fish:pop('fish',fish);
  }).join('')}
  ${s.visitor!==null?pop('reef',enter(place(950,186,float(ray(s.visitor),'0 0;14 -18;0 0',4),1.2),'365 0',1.5)):''}
  ${pop('shells',place(603,405,rect(-140,-36,280,64,'#fff1ce86',27)+rect(-138,-34,276,60,'#132641ed',26)+repeat(3,i=>place(i*82-82,0,
    path(i<s.shells?paint('aqGolden'):'#587595','M-5 12Q-37 -7 -15 -18 Q-9 -23 0 -17 Q10 -24 18 -16 Q35 -3 6 12 L9 16H-9Z')+
    line('#15294666',2.5,'M-14 -11L-5 8 M0 -12V8 M14 -11L5 8')))))}
  ${label(338,413,s.food+' food · '+(s.shells-s.food)+' bubbles',247,'#102a48ea')}
  ${label(859,413,s.trained+' trained',166,'#102a48ea')}
  ${s.reefs?repeat(3,i=>s.album&(1<<i)?place(970+76*i,45,ray(i),.28):''):''}
  `;
}

// Watermill and allotments. Crops grow in pairs while the forecast advances.
function flower(x,y,color){
  return place(x,y,line('#447343',2,'M1 9L0 0')+repeat(5,i=>dot(Math.sin(i*1.256)*4,Math.cos(i*1.256)*4,3.4,color))+dot(0,0,2.8,'#8e552d'));
}
function leaves(x,y,scale=1){
  return place(x,y,path(paint('fmLeaf'),'M0 0 Q2 -27 -33 -28 Q-29 -2 0 0 M0 -3 Q-8 -36 32 -34Q28 -4 0 -3')+
    line('#82ae51',2,'M-23 -21L0 0L23 -26'),scale);
}
function stalk(crop,growth){
  if(!growth)return leaves(0,0,.57);
  const stem=line('#337d4f',6,'M0 0V-55')+leaves(0,0)+leaves(0,-24,.71);
  if(growth===1)return stem;
  if(crop==='pumpkin')return stem+repeat(3,i=>oval(14*i-14,-27,i===1?13:15,21+i%2*6,i===1?'#ffbe44':'#e6782c'));
  if(crop==='corn')return stem+rect(-12,-77,24,55,paint('fmKernels'),12)+
    repeat(4,i=>repeat(3,j=>dot((j-1)*6,i*7-65,2.4,'#fff4a4')))+leaves(0,-16);
  if(crop==='berries')return stem+repeat(3,i=>dot((i-1)*17,-40-i%2*16,13,paint('fmBerries'))+dot((i-1)*17-3,-44-i%2*16,3.5,'#ff9684'));
  return stem+line('#99c54f',13,'M-17 -55Q-25 -21 -15 -26 M8 -60Q24 -28 17 -31')+
    line('#d6ef74',3,'M-18 -55Q-24 -30 -16 -27 M8 -60Q22 -30 16 -32');
}
// Orthographic camera at 45° yaw and atan(1 / sqrt(2)) elevation.
// A unit of ground projects to (±1, 1/√3), a unit up to (0, -2/√3).
const pitch=1/Math.sqrt(3);
const iso=(i,j,h=0)=>[i-j,(i+j-2*h)*pitch];
const face=(color,...corners)=>path(color,'M'+corners.map(p=>iso(...p).join(' ')).join('L')+'Z');
const edge=(color,w,...points)=>line(color,w,'M'+points.map(p=>iso(...p).join(' ')).join('L'));
const surface=(color,i,j,size,h)=>face(color,[i,j,h],[i+size,j,h],[i+size,j+size,h],[i,j+size,h]);
const onGround=(i,j,h,art,size=1)=>place(...iso(i,j,h),art,size);
function wall(i,j,h,right,art){
  const [x,y]=iso(i,j,h);
  return `<g transform="matrix(1 ${right?-pitch:pitch} 0 ${2*pitch} ${x} ${y})">${art}</g>`;
}
function box(i,j,h,w,d,t,top,left,right) {
  return face(left,[i,j+d,h],[i+w,j+d,h],[i+w,j+d,h+t],[i,j+d,h+t])+
    face(right,[i+w,j+d,h],[i+w,j,h],[i+w,j,h+t],[i+w,j+d,h+t])+
    face(top,[i,j,h+t],[i+w,j,h+t],[i+w,j+d,h+t],[i,j+d,h+t]);
}
function island(size,lit) {
  const r=size/2;
  return halo(3,37,size*1.16,size*.68,'fmDark')+
    halo(0,44,size*1.07,size*.58,'fmDark')+
    box(-r,-r,-32,size,size,28,'#713e41',paint('fmLoam'),paint('fmShade'))+
    repeat(2,k=>wall(k?r:-r,r,-11,k,repeat(13,j=>
      oval((j+.33)*size/13,3+(j*5)%14,1.5+j%4,1+j%2,j%2?'#1b152d55':'#ffd27b47'))))+
    box(-r,-r,-10,size,size,10,paint('fmGrass'),'#86a039','#3d7648')+
    edge('#b0dc4e',3,[-r,r], [r,r],[r,-r])+
    edge('#efff9a',3,[-r,r],[-r,-r],[r,-r])+
    (lit?`<g class="farm-glow">${edge('#fff38c',4,[-r,r],[-r,-r],[r,-r],[r,r],[-r,r])}
      <animate attributeName="opacity" values=".38;1;.38" dur="1.8s" repeatCount="indefinite"/></g>`:'');
}
function rotor(running){
  const wheel=(paddles)=>`<g>
    ${running?'<animateTransform attributeName="transform" type="rotate" values="0;360" dur="8s" repeatCount="indefinite"/>':''}
    ${repeat(12,i=>`<g transform="rotate(${i*30})">
      ${rect(-3,-46,6,46,'#5d3131')+rect(-2,-39,3,32,'#b4683d')}
      ${paddles?rect(-9,-53,18,10,paint('fmWood'),2):''}</g>`)}
    <circle r="41" fill="none" stroke="#572c31" stroke-width="11"/>
    <circle r="41" fill="none" stroke="#be7139" stroke-width="5"/>
    ${repeat(12,i=>dot(41*Math.cos(i*Math.PI/6),41*Math.sin(i*Math.PI/6),2,'#ffe299'))}
    ${dot(0,0,15,'#5a2d30')+dot(0,0,11,paint('fmWood'))+dot(0,0,6,'#ffcd73')}
  </g>`;
  return wall(61,6,45,true,dot(0,0,54,'#381e344d')+wheel(false))+
    wall(79,6,45,true,wheel(true));
}
function mill(running,flags) {
  function pane(x,y,w,h){
    return place(x,y,rect(-4,-4,w+8,h+8,'#603038',3)+
      rect(0,0,w,h,running?paint('fmFire'):paint('fmGlass'))+
      line('#773530',3,`M${w/2} 0v${h}M0 ${h/2}h${w}`)+
      rect(-6,h+2,w+12,4,'#d27743',2)+
      (running?halo(w/2,h/2,w*2,h*1.8,'fmGlow'):''));
  }
  const roof=(i,j)=>[i,j,147-60*i/70];
  return place(248,250,island(204,running)+
    face(paint('fmStream'),[45,-102],[100,-102],[100,102],[45,102])+
    wall(45,102,0,false,rect(0,0,55,33,paint('fmWaterfall'))+
      repeat(9,i=>rect(i*6,0,1+i%3,15+(i*7)%16,'#ecffed98')))+
    repeat(19,i=>onGround(45+i*17%49,-99+i*37%196,0,line('#ddfff6be',2,'M-6 3.4L6 -3.4')))+
    repeat(6,i=>onGround(48+i*9,103,-32,oval(0,0,12,5,'#aff8e9bc')))+
    // The door path and the rear hedge sit behind the mill.
    repeat(6,i=>onGround(-94,-66+i*21,0,dot(0,-12,15+i%3*4,paint('fmTree'))))+
    face('#1c193344',[-67,-65],[51,-65],[90,13],[70,49],[-67,35])+
    halo(-14,-6,157,75,'fmDark')+
    repeat(4,i=>box(-51+(i%2)*2,39+i*14,0,31,11,3,paint('fmStone'),'#ad834f','#77594f'))+
    repeat(6,i=>onGround(43,4+i*17,0,oval(0,0,10,6,paint('fmStone'))))+
    repeat(3,i=>onGround(-88+i*8,53+i*3,0,dot(0,-8,11+i%2*5,paint('fmTree'))))+
    onGround(65,12,0,halo(0,1,72,35,'fmDark'))+
    onGround(-8,-15,0,
      box(-59,-50,0,118,100,91,paint('fmRoof'),paint('fmStucco'),'#a85942')+
      wall(-59,50,0,false,
        path(paint('fmStucco'),'M0 -91L59 -147L118 -91Z')+
        line('#833932',6,'M2 -2V-91L59 -147L116 -91V-2M2 -82H116M59 -90V-141M4 -8H116')+
        repeat(5,i=>rect(5+i*22,-13,20,12,'#b77b5f',2))+
        rect(15,-58,34,59,'#552f36',4)+rect(19,-54,26,55,paint('fmWood'),3)+
        line('#5b3033',2,'M25 -51V-2 M37 -51V-2 M20 -37H45M20 -11H45')+dot(39,-25,2.6,'#ffe197')+
        rect(6,-79,104,5,'#ffbb654d')+
        line('#93412c',4,'M10 -81L29 -96M106 -81L84 -96')+
        pane(66,-59,34,27)+
        dot(59,-104,14,'#743732')+dot(59,-104,10,running?'#ffdb6e':'#72cfd9')+
        line('#743833',3,'M59 -114V-94 M49 -104H69'))+
      wall(59,50,0,true,
        rect(0,-93,100,24,'#62303488')+
        line('#673333',6,'M4 0V-90 M96 0V-91 M0 -75H100 M0 -8H100')+
        pane(14,-65,17,23)+pane(71,-65,15,23))+
      face('#6f2d36',[0,62,144],[71,62,84],[71,-62,84],[0,-62,144])+
      face(paint('fmRoof'),roof(0,62),roof(70,62),roof(70,-62),roof(0,-62))+
      repeat(7,i=>edge('#a93f35',2,roof(10*i,62),roof(10*i,-62))+
        edge('#ffac65',1.5,roof(10*i+1,62),roof(10*i+1,-62))+
        repeat(5,j=>edge('#8f3a314f',1.5,roof(i*10,-53+j*24+i%2*9),roof(i*10+10,-53+j*24+i%2*9))))+
      edge('#8e3631',9,[-70,62,86],roof(0,62),roof(70,62))+
      edge('#ffcf78',4,[-70,62,89],roof(0,62),roof(70,62))+
      edge('#ffc36a',4,roof(0,62),roof(0,-62))+
      face('#51203643',roof(22,-40),roof(39,-40),roof(61,-8),roof(44,-8))+
      face('#f5843630',roof(0,62),roof(30,62),roof(0,-34))+
      box(22,-40,107,17,18,50,'#683137','#c96648','#904039')+
      wall(22,-22,107,false,line('#833a32',2,'M0 -36H17 M0 -29H17 M0 -22H17 M0 -15H17 M0 -8H17 M10 -36V-29 M5 -29V-22 M10 -22V-15'))+
      box(20,-42,153,21,22,6,'#673135','#ffe097','#b45e44')+
      surface('#3c1933',24,-38,13,159)+
      (flags?onGround(0,40,148,line('#733333',3,'M0 0V-39')+
        path('#e75537','M0 -40H43L31 -29L43 -19H0Z')+star(15,-29,8,'#fff3a7')):'')+
      rotor(running))+
    repeat(7,i=>onGround(-16+i*8,50+(i*13)%16,0,leaves(0,0,.5)+flower(4,-9,i%2?'#fff9a7':'#ff8764')))+
    repeat(7,i=>onGround(i<3?-92+i*11:-57+i*14,83+(i*13)%16,0,oval(0,3,14,5,'#34542d5c')+
      leaves(0,0,.42+i%3*.12)+flower(4,-8,i%2?'#fff6bb':'#ff985e')))+
    (running?halo(-61,-54,108,91,'fmGlow')+
      repeat(9,i=>onGround(67+i*14%20,-22+i*17%83,0,float(dot(0,0,2+i%3,'#edfffeab'),'0 0;7 -14;0 0',.8,i*.21))):''));
}
function bunting(){
  return line('#ac6343',3,'M365 0Q565 108 816 0')+
    repeat(13,i=>{
      const t=(i+1)/14,x=365*(1-t)**2+1130*(1-t)*t+816*t*t,y=216*t*(1-t);
      return place(x,y,path(['#eb8c49','#ec6050','#ffc545','#478f80'][i%4],'M-13 -3H13L0 25Z'));
    });
}
function valley(rain){
  function pine(i){
    const dark=i%3===1;
    return place(i*29-18,181-i*13%27,
      path(dark?'#216665':'#468476','M0 -64L15 -30L8 -32L20 -13L12 -15L25 3H-23L-12 -13L-20 -12L-9 -32L-14 -29Z')+
      path(dark?'#498273':'#719f70','M0 -64L0 1H-23L-12 -13L-20 -12L-9 -32L-14 -29Z'),.48+i*7%13*.034);
  }
  function orchard(x,y,size){
    return place(x,y,
      path('#623e47','M-15 9L-7 -44L-31 -76L-4 -54L13 -92L8 -50L38 -77L8 -37L12 8Z')+
      repeat(14,i=>dot(Math.sin(i*2.5)*52,-96+Math.cos(i*2.5)*28,24+i%4*6,paint('fmTree')))+
      repeat(36,i=>oval(Math.sin(i*3.75)*69,-97+Math.cos(i*4.2)*47,3+i%3,2.7,i%5?'#fff2a344':'#ffb24e')),size);
  }
  function mountain(x,y,size) {
    return place(x,y,
      path(paint('fmPeak'),'M-160 164L-98 78L-68 67L-51 41L-33 38L0 0L32 23L52 53L77 55L152 156Z')+
      path('#60829a76','M0 0L32 23L52 53L77 55L152 156L30 135L-6 79L8 73L-1 51L9 46L-10 38Z')+
      path('#fff5da','M-60 55L-51 41L-33 38L0 0L32 23L52 53L31 38L26 47L5 17L-17 48L-17 35L-33 48L-30 42Z'),size);
  }
  return `<defs>
    ${gradient('fmLoam','#633735','#ab6344','#784437','#59323a')}
    ${gradient('fmShade','#412843','#713c3c','#49293b')}
    ${gradient('fmWaterfall','#eefbef','#60dbdd','#327bb2')}
    ${gradient('fmFire','#ff8c20','#fff396','#fff9d0')}
    ${gradient('fmGlass','#2e566a','#69c6c1','#b3efd4')}
    ${diagonal('fmGrass','#fff38b','#a7cf41','#5a9b38')}
    ${diagonal('fmSoil','#dda163','#b46537','#9a442d')}
    ${diagonal('fmWet','#a86a49','#753d30','#552c2d')}
    ${light('fmGlow','#ffb337')}
    ${gradient('fmSky',rain?'#32678d':'#4a97bf',rain?'#88b3c7':'#91d8df',rain?'#bbd7d0':'#ffe6a4','#ffe897')}
    ${gradient('fmPeak','#678eaf','#92b3bf','#9eceaa')}
    ${gradient('fmField','#e4da65','#b6c84c','#8dc246','#398458')}
    ${gradient('fmStream','#9feac5','#53c7c1','#238292','#275681')}
    ${diagonal('fmTree','#c4d957','#73aa47','#398555','#285953')}
    ${diagonal('fmLeaf','#cfee64','#59ac43','#13714d','#154e45')}
    ${diagonal('fmStone','#ebdb9c','#ac8c73','#595367')}
    ${diagonal('fmKernels','#fff399','#f5c336','#dd6831')}
    ${diagonal('fmBerries','#ff9f9f','#d3275e','#87154e')}
    ${diagonal('fmFlour','#fff7c2','#ffd481','#c47136')}
    ${gradient('fmRoof','#ffaf58','#ce4b34','#873432')}
    ${gradient('fmStucco','#ffcb7b','#fff3bf','#f2c687','#ac664e')}
    ${gradient('fmCloud','#fffce4','#ffecd481')}
    ${diagonal('fmWood','#f8bd69','#97503b','#663d37')}
    ${light('fmSun','#fff0a2')+light('fmDark','#25203c')+lightbeam('fmLight','#fff799')}
  </defs>`+
  depth(1,rect(-20,-8,1240,456,paint('fmSky'))+
    halo(434,79,321,190,'fmSun')+dot(434,79,43,rain?'#d5e5df':'#fffedc')+
    repeat(7,i=>place(i*183,28+i*37%62,
      path(paint('fmCloud'),'M-89 0Q-74 -17 -48 -11Q-43 -38 -13 -29Q15 -63 35 -24Q56 -30 58 -9Q80 -10 101 -1Q-1 10 -89 0Z'),.46+i%3*.23)))+
  depth(2,mountain(-25,48,1.28)+mountain(310,71,1.24)+mountain(591,54,1.04)+mountain(790,16,1.29)+mountain(955,81,.85)+mountain(1146,52,1.2)+
    path('#82b591','M-21 144Q242 74 426 153Q531 192 707 129T1220 141V246H-21Z')+
    repeat(45,pine)+
    halo(487,122,318,88,'fmSun'))+
  depth(3,path(paint('fmField'),'M-20 146Q263 213 574 163T1220 153V448H-20Z')+
    path('#e1ad60','M789 157Q632 248 742 290T807 450H987Q878 338 774 289T802 157Z')+
    path('#ffd476','M785 171Q668 231 765 295T841 450H936Q852 331 762 279T785 171Z')+
    repeat(8,i=>orchard([16,100,323,702,645,1053,1110,1201][i],182+(i*13)%38,.49+i%4*.22))+
    path(paint('fmLight'),'M401 0H443L654 351H305Z'))+
  depth(4,repeat(210,i=>place(i*87%1231-17,196+i*71%248,
      path(i%2?'#b3de565e':'#26604a41','M0 0L-9 -9L-2 -5L0 -14L3 -5L10 -8L6 0Z'),.45+i%5*.2))+
    repeat(17,i=>place(10+i*75,170,
      rect(-11,-20,78,10,paint('fmWood'))+rect(-11,-24,78,4,'#ffe19c')+
      rect(-8,-32,16,43,paint('fmWood'),5)+rect(-8,-31,14,6,'#fac473',4)+dot(0,-18,3,'#53343c'))))+
  depth(5,repeat(7,i=>place(i%2? i*6:1210-i*6,283+i*31,
      dot(0,0,30+i%4*6,paint('fmTree'))+leaves(0,11,.66)))+
    repeat(41,i=>flower(i%2?(i*127)%142:1112+(i*133)%88,355+(i*37)%78,i%2?'#fff2a3':'#fdac88')));
}
function allotment(s,crop,index,embedded=false){
  const planted=s.plots.find(a=>a.crop===crop);
  const title=crop[0].toUpperCase()+crop.slice(1);
  const selected=!planted || s.target===crop || s.last==='rain' || s.done;
  const wet=['water','rain'].includes(s.last);
  // Paint the rows from the far tip of the diamond towards the viewer.
  const beds=Array.from({length:9},(_,i)=>[i%3-1, Math.floor(i/3)-1])
    .sort(([a,b],[c,d])=>a+b-c-d);
  const soil=beds.map(([x,y],j)=>onGround(47*x,47*y,0,
    box(-22,-22,0,45,45,4,paint(wet?'fmWet':'fmSoil'),'#753934','#5b2933')+
    edge('#ffc47e8a',2,[-22,23,4],[-22,-22,4],[23,-22,4])+
    repeat(9,i=>onGround(-17+(i*13+j*3)%36,-16+(i*7+j*9)%34,4,
      oval(0,0,1+i%3,1.3,i%2?'#ffdc926d':'#36173090')))+
    halo(1,-3,30,12,'fmDark'))).join('');
  const sprouts=planted?.harvested?onGround(0,0,0,box(-28,-28,0,56,56,21,'#ffdb6c','#b46d36','#854432')+text(0,-12,'Packed',15,'#472632')):beds.map(([x,y],j)=>onGround(47*x,47*y,4,planted?
    float(stalk(crop,planted.growth===4?2:planted.growth>=2?1:0),'0 0;0 -2;0 0',2,j*.4):
    oval(0,0,12,6,'#582a2c')+line('#f2a15f',2,'M-10 4Q0 11 10 4'),.87)).join('');
  return pop('plot'+index,place(618+index*340,263,
    island(162,selected)+surface('#532b2c',-71,-71,142,0)+
    repeat(4,i=>box(i<2?-75:67,i%2?-75:67,0,8,8,14,'#ffd481','#c56c38','#86402d'))+
    soil+sprouts+
    (selected?repeat(12,i=>float(star((i*141)%230-115,22-i*71%103,3+i%4,'#fff5ae'),
      '0 0;13 -14;0 0',3,i*.58)):'')+
    (embedded?'':((planted?'':path('#523331','M-9 -128H9L0 -114Z'))+
    label(0,-138,planted?title+(planted.harvested?' ✓':' · '+planted.growth+'/4'):'Plant '+crop,204,planted?'#254131':'#653628')+
    (planted?label(0,149,short(planted.label),188,'#234339'):'')))));
}
// Workers return to a worksite, with their previous position as the walk origin.
// Reserve the closest spaces first. A crowded field uses a denser second row.
const sites={
  mill:[[355,261],[159,304],[77,237],[272,325],[55,330],[307,196]],
  left:[[516,299],[709,302],[510,220],[706,214],[608,348],[607,248]],
  right:[[857,299],[1046,302],[847,220],[1060,214],[955,348],[957,248]],
  grove:[[413,195],[1141,220],[410,332],[1143,334],[71,151],[390,104]],
};
function farmhand(w) {
  const shirt=['#f25c4e','#458bd5','#3ea584','#ab6adf','#ef932e','#c53673'][w.look%6];
  const skin=['#ffd490','#ad6348','#de9961','#f5bb89'][w.look%4];
  const hair=['#603349','#321f38','#a54e31'][w.look%3];
  const step=side=>`<g><animateTransform attributeName="transform" type="rotate" values="-18;18;-18" dur=".74s" begin="${side?0:-.37}s" repeatCount="indefinite"/>
    ${rect(-4,-2,8,14,'#30445a',4)+rect(-4,7,11,6,'#4e2a36',3)}</g>`;
  const tool=w.job==='water'?rect(9,-20,16,11,'#66d4e8',3)+line('#2a6582',3,'M23 -14L32 -21M13 -19V-26H20V-19'):
    w.job==='forage'||w.job==='mulch'?leaves(18,-12,.45):
    ['deliver','harvest'].includes(w.job)?rect(6,-22,23,16,'#dd8c42',2)+line('#8d5037',3,'M7 -17H28M7 -12H28'):
    line('#724339',4,'M20 -33L14 -4')+path('#b5c6cd','M14 -10L20 -5L13 2L9 -9Z');
  return oval(2,0,22,6,'#16132b61')+place(-6,-13,step(0))+place(5,-13,step(1))+
    float(
      rect(-13,-32,26,22,shirt,8)+rect(-10,-23,20,14,'#2c5073',5)+
      line('#2c5073',4,'M-7 -29V-19M7 -29V-19')+dot(-7,-21,1.8,'#ffd481')+dot(7,-21,1.8,'#ffd481')+
      dot(-12,-18,4,skin)+tool+dot(12,-19,4,skin)+
      oval(0,-39,16,15,hair)+oval(1,-38,14,12,skin)+
      oval(-4,-39,1.9,3,'#231f33')+oval(7,-39,1.9,3,'#231f33')+line('#7f443c',1.5,'M-1 -33Q3 -30 5 -33')+
      oval(0,-48,21,5,'#804933')+rect(-12,-60,24,14,'#ffcc65',7)+rect(-12,-53,24,6,shirt,3)+
      oval(0,-49,20,3,'#ffe195')+star(0,-54,4,'#fffbbc'),
      '0 0;0 -2;0 0',.74,w.look*.21);
}
function workforce(s) {
  const n=s.workers.length;
  const taken=new Set();
  const reserve=station=>{
    const all=[sites[station],...Object.values(sites)].flat();
    const slot=all.find(p=>!taken.has(p));
    taken.add(slot);
    return slot;
  };
  const crew=s.workers.slice().sort((a,b)=>Number(b.active)-Number(a.active));
  const cols=Math.ceil(Math.sqrt(Math.max(n,1)*4)), rows=Math.ceil(n/cols);
  return crew.map((w,i)=>{
    const packed=n>24;
    const [x,y]=packed?[28+1144*(i%cols)/(cols-1),168+216*Math.floor(i/cols)/(rows-1)]:reserve(w.station);
    const [u,v]=sites[w.from][0];
    const size=packed?Math.min(.68,3.2/rows):n>10?.73:w.active?1.06:.9;
    const tag=Array.from(w.label).slice(0,14).join('');
    const name=place(0,17,
      rect(-57,-14,114,31,w.active?'#ffdc81':'#142d36ed',8)+
      text(0,-2,tag,tag.length>11?11:13,w.active?'#362031':'#ffffff')+
      repeat(w.seeds,j=>oval(49,-8+j*8,3,4,'#ee8b32'))+
      text(0,12,w.role+' · L'+w.level,11,w.active?'#754123':'#c3edd7'),packed?.82:1);
    const walking=w.active?enter(farmhand(w),`${(u-x)/size} ${(v-y)/size}`,.85):farmhand(w);
    const person=place(x,y,
      float(walking,'0 0;7 -4;0 0',4,w.look*.37)+name,size);
    return w.active?pop('worker',person):person;
  }).reverse().join('');
}
function farm(s) {
  const rain=s.forecast==='Rain'&&!s.done;
  const plots=s.needed.map((crop,index)=>allotment(s,crop,index)).join('');
  return `${valley(rain)}
  ${repeat(3,i=>float(line('#535772',2.5,`M${486+i*18} ${76-i%2*8}q5 -4 9 1q5 -5 10 -2`),'0 0;66 -16;0 0',12,i))}
  ${repeat(6,i=>float(oval(321,53,13+i*1.5,7+i,'#fff7ee54'),'0 0;6 -33;24 -67',4,i*.62))}
  ${pop('mill',mill(s.done||s.days>0,s.days>0))}
  ${repeat(16,i=>place((i*73)%134,436+i*19%29,leaves(0,0,.7+i%3*.23)))}
  ${s.days>2 || s.done&&s.goal==='fair'?bunting():''}
  ${s.days>1 || s.done&&s.goal==='bakery' ? place(118,283,
    rect(-39,-27,76,84,'#a65c37',8)+line('#e8aa57',4,'M-43 -21H39M-43 50H39')+
    repeat(3,i=>place((i-1)*19,8-i%2*12,rect(-8,-59,17,44,'#ffbf62',8)+line('#e48f39',3,'M-4 -46L4 -51 M-4 -36L4 -41')))+
    rect(-37,-16,74,34,'#a65c37',5)+text(0,14,'LOAF',18),.76):''}
  ${plots}
  ${repeat(12,i=>place(1224-(i*17)%100,401+(i*33)%51,leaves(0,0,1+i%3*.2)))}
  ${rain&&!s.done?repeat(56,i=>float(line('#caffff97',2,'M0 0l-4 16'),`${(i*71)%1233} -30;${(i*71)%1233-74} 455`,1.2,(i%13)/10)):''}
  ${!rain?repeat(26,i=>float(dot(37+i*171%1143,211+i*31%181,1+i%3,'#ffeda677'),
      '0 0;9 -21;0 0',4+i%3,i*.46)):''}
  ${s.last==='water' ? repeat(31,i=>enter(dot(515+i%15*38+i%2*37,269+i*49%73,4,'#5ce1fb'),'30 -124',.8+i%5*.12)):''}
  ${workforce(s)}
  ${label(248,418,s.done?'Delivered':s.goal[0].toUpperCase()+s.goal.slice(1)+' · '+s.crates+' crates',208,'#283f37')}
  ${pop('forecast',label(854,48,s.done?'Harvest day':'Now · '+s.forecast,211,'#203c46'))}
  ${!s.done ? label(1060,48,'Next · '+s.weather[(s.steps+1)%3],159,'#203c46e6'):''}
  ${s.done?enter(place(412,315,
    halo(15,17,82,29,'fmDark')+
    box(-16,-31,-11,48,48,11,'#db8843','#9c5739','#713432')+
    repeat(3,i=>place(16+i%2*23-(i===2?22:0),i===2?10:i?-2:-17,
    path(paint('fmFlour'),'M-16 -61H14L10 -47 Q41 6 0 5Q-39 4 -10 -47Z')+
    line('#b57448',5,'M-12 -46H12')+star(0,-18,13,'#ae6e3e'),.86))),'0 -30'):''}
  `;
}

// Hearthside inn at dusk. An otter, a fox and a dark cat rotate through the seats.
function guest(kind,served,baker) {
  const fur=['tvFox','tvCat','tvOtter'].map(paint)[kind], scarf=['#58a5a1','#e1ac51','#eb776d'][kind];
  const ear=kind===2?oval(41,-62,16,20,fur)+dot(39,-63,9,'#803f40'):
    path(fur,'M16 -64L47 -99L47 -30Z')+path('#e8a292','M26 -60L41 -82L42 -47Z');
  return `<g>
    ${path('#31213f','M-62 70Q-64 -17 0 -12Q63 -17 62 70Z')}
    ${path(scarf,'M-52 68V28Q0 -14 52 28V68Z')}
    ${rect(-11,18,22,49,'#ffdda0',5)+dot(0,53,4,'#945438')}
    ${rect(17,24,15,37,'#18203445',6)+rect(13,22,15,37,scarf,6)+line('#fff3bf7d',3,'M15 50H26M15 44H26')}
    ${oval(0,18,52,16,scarf)+oval(0,19,45,12,'#2211323b')+dot(0,23,9,paint('tvGold'))+star(0,22,7,'#fff7a7')}
    ${repeat(2,i=>place(i?43:-43,57,oval(0,0,16,11,fur)+line('#86424a',2,'M-4 6V2 M3 6V2')))}

    ${float(ear+`<g transform="scale(-1 1)">${ear}</g>`+
    oval(0,-32,58,53,'#251534aa')+oval(0,-33,56,52,fur)+
    path('#ffecae66','M-48 -54Q-29 -87 12 -80Q-23 -76 -48 -54')+
    (kind===1?path('#35274d86','M-18 -81L-7 -55L-5 -83L1 -48L8 -84L10 -56L22 -80Z'):'')+
    path(kind===1?'#ac9db7':'#ffdda1','M-52 -35Q-11 -24 0 0Q12 -24 52 -35Q49 17 0 21Q-48 18 -52 -35Z')+
    repeat(2,i=>place(i===0?-24:24,-36,served ? line('#362037',4,'M-6 0 Q0 -6 6 0') :
      oval(0,0,7,10,'#fff6cc')+oval(0,-1,6,9,'#291a3b')+dot(1,-4,2.8,'#fff')+dot(-1,4,1.4,'#ffdeb3')))+
    repeat(2,i=>place(i?-31:31,-21,oval(0,0,11,5,'#ef896889')+line('#a05854',1.6,'M-4 0L-2 -2 M3 0L5 -2')))+
    line('#fff6bcb0',2,'M-41 -16L-63 -20 M-44 -12L-64 -8 M41 -16L63 -20 M44 -12L64 -8')+
    line('#401e35',3,'M-31 -54Q-24 -58 -19 -54 M19 -54Q24 -58 31 -54')+
    oval(0,-13,9,6,'#332137')+line('#372036',3,'M0 -9Q-6 3 -12 -6M0 -9Q6 3 12 -6')+
    (baker?rect(-35,-86,70,22,'#fde6bf',6)+repeat(3,i=>oval(-28+i*28,-93-(i%2)*9,24,19,'#fff4d6')):
      line('#f3b679',5,'M-10 -83L-20 -93 M-5 -81L-6 -96')),
    '0 0;0 4;0 0',3,kind*.9)}
  </g>`;
}
function cup() {
  return line('#ffdfa4',8,'M22 -40Q48 -43 39 -25Q35 -18 22 -16')+
    rect(-26,-46,52,46,paint('tvMug'),11)+rect(-26,-46,52,15,'#ffd798',6)+
    oval(0,-43,21,5,'#8f3642')+star(0,-16,10,'#ffcd68')+
    repeat(2,i=>float(line('#fff9eb94',3,`M${i*16-8} -53Q-15 -58 ${i*5} -70`),'0 0;2 -7;0 0',2,i));
}
function pie() {
  return oval(0,-5,60,14,'#ffd499')+path('#a44d33','M-39 -28H39L33 -6Q0 7 -33 -6Z')+
    oval(0,-27,42,17,'#f4ab4e')+
    line('#ffdf8e',6,'M-35 -18Q0 -8 35 -18')+
    line('#a45938',3,'M-17 -28l3 -6 M-2 -26l3 -7 M13 -28l3 -6');
}
function bottle(x,y,c,size=1) {
  return place(x,y,rect(-12,-33,24,33,c,7)+rect(-6,-51,12,26,c)+rect(-8,-52,16,7,'#c39862',2)+
    rect(-12,-24,24,13,'#ffcf93aa')+line('#fff4bf70',3,'M-7 -29V-10'),size);
}
function fire(lit){
  return place(178,300,
    path('#322232','M-127 26V-82Q-121 -218 0 -200Q120 -219 127 -82V26Z')+
    path('#170f20','M-100 20V-91Q-87 -170 0 -168Q92 -166 100 -91V20Z')+
    repeat(11,i=>`<g transform="translate(0 -63) rotate(${(i-5)*17})">${rect(-16,-141,32,42,paint('tvBrick'),4)}</g>`)+
    repeat(3,i=>rect(-136,-67+i*32,36,30,paint('tvBrick'),4)+rect(100,-67+i*32,36,30,paint('tvBrick'),4))+
    (lit?oval(0,-72,225,196,'url(#tvHeat)'):'')+
    line(paint('tvTimber'),32,'M-66 -18L64 10 M-58 7L59 -18')+
    oval(-59,7,14,14,'#935036')+
    (lit?repeat(3,i=>place((i-1)*33,-6,float(path(i===1?'#ffe185':'#fa7f38',
      'M0 3Q-49 -8 -18 -63L-10 -40Q6 -52 -6 -112Q22 -94 21 -62L30 -78Q67 -5 0 3Z')+
      path('#fff5a4','M0 0 Q-22 -8 0 -54 Q26 -11 0 0Z'),'0 0;3 -12;0 0',.66,i*.4),i%2?1:.72)):
      label(0,-61,'Unlit',123,'#362536','#ebbe91'))+
    (lit?repeat(11,i=>float(dot(-42+i*13%95,-13,2+i%2,'#ffc551bb'),'0 0;9 -58;-5 -107',1.7,i*.41)):'')+
    rect(-154,20,308,28,paint('tvTimber'),6)+rect(-171,18,342,9,'#bf6b44',5));
}
function inn() {
  const ivy=(x,y,turns)=>place(x,y,repeat(turns,i=>place(Math.sin(i*.67)*11,i*12,
    line('#644032',3,'M0 0L-4 14')+
    path(paint('tvIvy'),i%2?'M0 0Q28 -7 27 21Q0 25 0 0':'M0 0Q-21 -8 -27 18Q-6 23 0 0')+
    line('#f7d77b6b',1.7,i%2?'M0 0L20 15':'M1 0L-15 13')+
    (i%4===1?dot(-3,6,4,'#dc5046')+dot(1,10,4,'#eb7945'):''))));
  const books=(x,y)=>place(x,y,repeat(5,i=>place(i*21-8,0,rect(0,-49-i%3*9,19,51+i%3*9,['#6c3a48','#764034','#325357'][i%3],3)+line('#d79b56',2,'M3 -12H17M3 -8H17M3 -42H17')+star(10,-25,6,'#fac276'))));
  return `<defs>
    ${gradient('tvWall','#291635','#79333a','#9e4938','#401930')}
    ${gradient('tvFloor','#f49a52','#9d4838','#6f3033','#2e182c')}
    ${gradient('tvNight','#1a204a','#414780','#a5a9c9')}
    ${gradient('tvBrick','#9f5343','#78373a','#4b2336')}
    ${gradient('tvTimber','#a1553e','#743832','#301630')}
    ${gradient('tvVelvet','#b43943','#7a2841','#431e3b')}
    ${gradient('tvChair','#a43442','#561935','#37162e')}
    ${gradient('tvMug','#f8b24d','#e17544','#912c3e')}
    ${diagonal('tvGold','#ffdd9a','#dc8842','#955039')}
    ${diagonal('tvFox','#ffe3a0','#de7842','#b4372c')}
    ${diagonal('tvCat','#b7a1c8','#67548a','#3b305d')}
    ${diagonal('tvOtter','#df9b6a','#ae6547','#773337')}
    ${diagonal('tvIvy','#b3be54','#548449','#24404a')}
    ${light('tvHeat','#ffb337')+light('tvShadow','#120621')+light('tvMoon','#a5c9ff')}
    ${lightbeam('tvLight','#ffc669')}
  </defs>`+
  depth(1,rect(-20,-8,1240,456,paint('tvWall'))+
    rect(895,81,272,225,'#301528',54)+rect(910,97,242,203,paint('tvNight'),45)+
    halo(1067,140,99,100,'tvMoon')+dot(1067,140,22,'#ffeeaa')+
    repeat(13,i=>dot(948+(i*117)%173,110+(i*137)%82,1.6,'#f5e3ccbb'))+
    path('#282752','M910 280V211L942 180L972 198L1000 192L1040 232L1070 210L1085 221L1127 186L1152 232V280Z')+
    repeat(11,i=>place(921+i*22,245+i*13%25,rect(-11,-31,22,58,'#181834')+path('#12172d','M-15 -26L2 -50L15 -26Z')+rect(-4,-15,7,10,i%4?'#ffbd69':'#71689e'))))+
  depth(2,repeat(12,i=>rect(i*74,-8,6,330,'#361c316e'))+
    rect(-18,-8,1240,33,'#27182b')+rect(-18,20,1240,9,'#71363d')+
    repeat(2,i=>place(332+i*420,0,line('#492439',33,'M-154 8L0 124L154 8M0 0V342')+line('#a75940',6,'M-161 19L0 140L161 19M-10 122V300')))+
    rect(-20,-9,352,397,'#3b1c32')+
    repeat(9,i=>repeat(4,j=>rect(j*114-(i%2?74:38),i*42,108,38,paint('tvBrick'),5)))+
    rect(-20,0,358,65,paint('tvTimber'))+rect(-20,63,373,24,paint('tvTimber'),5)+rect(-20,62,376,5,'#ca7643',4)+
    line('#542438',10,'M1032 94V292M910 205H1153M926 103L1032 205L1137 103')+
    line('#ee9c53',3,'M1038 97V290M925 212H1151'))+
  depth(3,repeat(2,i=>place(348,130+i*82,
    rect(-2,0,538,16,paint('tvTimber'),5)+rect(-2,0,538,4,'#cf7748',3)+
    repeat(10,j=>bottle(30+j*41,0,['#b9664c','#5e8f76','#6c668e'][j%3],.8+((j*7+i)%6)*.12))+
    books(435,0)))+
    repeat(5,i=>bottle(84+i*43,63,i%2?'#5e816b':'#d0774c',.75+(i%3)*.21))+
    path(paint('tvVelvet'),'M883 -7H1224V365H1129L1146 237Q1102 198 1127 97Q1033 145 949 96Q961 184 927 226L946 313H873Z')+
    line('#cc7937',4,'M902 57Q1023 177 1165 61M891 193L940 199M1134 195L1187 183')+
    line('#4c19326e',9,'M897 87Q922 120 901 172M919 104Q940 141 918 181M1148 89Q1133 141 1153 173M1173 84Q1154 140 1172 171'))+
  depth(4,ivy(5,-20,15)+ivy(37,-12,7)+ivy(296,-44,9)+ivy(376,-11,6)+ivy(863,-30,11)+ivy(1186,-18,20)+ivy(1153,-21,10)+
    repeat(3,i=>place(337+i*278,0,
      halo(0,126,147,178,'tvHeat')+
      path(paint('tvLight'),'M-12 132H12L105 327H-96Z')+
      repeat(9,j=>oval(0,j*10,3,6,'#2c152b')+dot(0,j*10,1,'#d1784d'))+
      rect(-22,83,44,68,'#362032',9)+rect(-16,92,32,52,paint('tvGold'),8)+oval(0,121,9,19,'#fff7bf')+
      halo(0,127,73,76,'tvHeat')+path('#442033','M-23 91L-5 75H5L23 91Z')+
      line('#442033',6,'M-24 91H24M-22 144H22')+line('#db8844',3,'M-23 88H23M-22 142H22'))))+
  depth(5,rect(-20,293,1240,156,paint('tvTimber'))+
    repeat(10,i=>line('#35193588',3,`M${i*133} 301l${i*27-150} 152`))+
    repeat(3,i=>place([484,748,1029][i],268,
      rect(-82,-92,164,149,paint('tvTimber'),70)+rect(-75,-85,150,139,paint('tvChair'),65)+
      repeat(13,j=>place(Math.cos(j*.26)*71,-24-Math.sin(j*.26)*60,dot(0,0,3,paint('tvGold'))))+
      star(0,-27,28,'#f19052a8'))));
}
function tavern(s){
  const lit=Boolean(s.round||s.shifts);
  const served=(j)=>s.done.includes(j);
  const chairs=[484,748,1029];
  return `${inn()}
  ${pop('hearth',fire(lit))}
  ${repeat(20,i=>float(line('#cae1ff6b',2,'M0 0L-4 12'),`${958+i*39%176} 115;${929+i*39%176} 172`,.56,i*.15))}
  ${repeat(2,i=>place(chairs[i],260,
    halo(0,-24,96,114,'tvShadow')+guest((s.shifts+i+s.round)%3,served(i?'cook':'brew'),s.round===1 && i===1)))}
  ${path('url(#tvFloor)','M312 313H1200V440H226Z')}
  ${repeat(5,i=>line('#663237',4,`M${306-i*18} ${325+i*28}H1200`))}
  ${line('#eba55d',8,'M267 368H1200')}
  ${repeat(19,i=>line('#ffdb842f',2,`M${293+i*133%793} ${319+i*17%48}q28 -6 99 0t44 1`))}
  ${repeat(3,i=>pop(['brew','cook','clean'][i],place(chairs[i],343,
    halo(0,5,133,23,'tvShadow')+oval(0,0,87,16,'#43213584')+oval(0,0,76,13,'#ef994e75')+
    (served(['brew','cook','clean'][i])?
      enter(i===0?cup():i===1?pie():star(0,-9,16,'#fff494')+star(22,-26,10,'#fff494'),'-88 0'):
      i===2?oval(0,-6,58,15,'#ffeac2')+oval(0,-7,45,9,'#b87353')+repeat(10,j=>dot(-72+j*15,-19+j*51%30,4,'#ffb84c')):oval(0,0,55,8,'#f2b87369')))))}
  ${s.last==='clean'?enter(place(1104,336,path('#68a4ac','M-21 -8L17 -20L43 9L-13 16Z')+line('#a7debe',5,'M-11 -7L3 10')),'-155 0',.8):''}
  ${repeat(3,i=>{
    const job=['brew','cook','clean'][i],done=served(job),hot=s.priority===job;
    return place(chairs[i],63,
      path(done?'#29564a':hot?'#ffd27b':'#fff0cd','M-12 13L0 29L12 13Z')+
      label(0,0,done?'Done':s.labels[job]+(s.prepared.includes(job)?' +':''),208,done?'#29564a':hot?'#ffd27b':'#fff0cd',done?'#ceffd8':'#43253b')+
      (hot?star(-84,-9,14,'#ac522f'):'')+
      label(0,349,i<2?s.names[i]:'Table 3',156,'#401f34'));
  })}
  ${repeat(17,i=>float(dot(96+i*291%831,280-i*137%154,1+i%2,'#ffcf8366'),'0 0;-13 -26;0 0',6,i*.6))}
  ${s.staff?pop('staff',place(1029,244,
    label(0,0,short(s.staff.label),188,'#512433')+
    text(0,35,s.staff.role+' · Lv '+s.staff.level,17,'#ffdf92'))):''}
  ${label(180,47,s.stars>=3?'Golden menu':'Menu ★ '+s.stars+' / 3',177,'#452338')}
  ${s.last==='hearth'?enter(label(179,265,'Welcome!',174,'#382131'),'0 20'):''}
  ${repeat(3,i=>place(86+88*i,388,dot(0,0,26,'#472235')+dot(0,0,19,i<s.done.length?'#ffbe48':'#8d5051')+star(0,0,15,i<s.done.length?'#ffefb4':'#522d40')))}
  `;
}


// Full bleed OBS layouts. The 440-unit versions above remain lightweight library cards.
const waterMark=(x,y,content,w=176)=>place(x,y,
  rect(-w/2,-16,w,32,'#162839dd',10)+rect(-w/2+10,-16,w-20,2,'#ffeeadbb',1)+text(0,6,content,17,'#fff2bc'));
const origin=(x,y,k,dx,dy,body)=>place(x,y,place(-dx,-dy,body),k);

function deepReef(s){
  const {w,h,portrait:up}=s.viewport,feed=s.last==='feed';
  const actors=s.crew||[],n=Math.max(actors.length,6);
  const cols=Math.max(3,Math.ceil(Math.sqrt(n*(up?.43:1.65)))),rows=Math.ceil(n/cols);
  const fishScale=Math.min(up?1.36:1.19,(w-145)/cols/116,(h-270)/rows/93);
  // Each participant really is a fish. Spread the school between the reef pinnacles.
  const shoal=Array.from({length:actors.length||6},(_,i)=>{
    const m=actors[i],hero=m&&m.number===s.focus;
    const row=Math.floor(i/cols),used=Math.min(cols,n-row*cols);
    const x=w/2+((i%cols)-(used-1)*.5)*(w-130)/cols+Math.sin(row*2.7)*(up?38:24);
    const y=112+(row+.5)*(h-(s.visitor!==null?400:288))/rows+Math.sin(i*23)*9;
    const type=m?Math.max(0,['Sun barb','Blue sail','Rosefin'].indexOf(m.role)):i%3;
    const size=hero?fishScale*1.13:fishScale;
    const sprite=place(0,0,'<g transform="scale('+(x<w/2?-1:1)+' 1)">'+swimmer(type)+'</g>',size);
    const motion=hero&&s.last==='train'?
      (type===1?'<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="1.3s"/>'+sprite+'</g>':
      float(sprite,type===0?'0 0;0 -24;0 0':'0 0;37 0;0 0',2,0)):sprite;
    const fish=(hero?halo(0,0,96,65,'aqHalo'):'')+motion+
      (m?place(0,30*size+9,rect(-16,-10,32,20,hero?'#ffe08a':'#112741dc',10)+
        text(0,5,m.number,14,hero?'#18354d':'#d8ffff')+
        (hero?place(0,28,waterMark(0,0,short(m.name),148),.9):'')):'');
    const side=i%2?1:-1;
    const home=m?place(side*(size*40+6),30*size+7,reefHome(s.habitats?.[i],i),size):'';
    const body=home+float(fish,'0 0;12 -9;-9 -5;0 0',5+i%4,i*.37);
    return place(x,y,m?`<g data-player="${m.number}">${body}</g>`:body);
  }).join('');
  const ridgeY=h-148;
  return oceanFloor().split('</defs>')[0]+'</defs>'+
    depth(1,rect(-30,-15,w+60,h+40,paint('aqSea'))+halo(w*.38,6,w*.63,h*.62,'aqSurface')+
      repeat(93,i=>oval(i*317%w,i*19%68,8+i*23%81,2+i%6,'#e4fffc42'))+
      repeat(12,i=>path(paint('aqBeam'),`M${i*110+47} -18h${15+i%4*11}l-178 ${h*.7}h-190Z`)))+
    depth(2,repeat(39,i=>place(37*i-41,h*.75+Math.sin(i)*71,
      path('#14528085','M-68 156V-132L-46 -151L-32 -228L-25 -134L-10 -195L-6 -82L47 -126L71 -49V157Z'),up?1.74:1.08))+
      repeat(70,i=>place(i*379%w,160+i*97%(h-286),
        path('#aaeade4f','M-11 0Q0 -8 9 -1L15 -5L14 5L9 1Q-2 8 -11 0'),.32+i%5*.12)))+
    depth(3,path(paint('aqSand'),`M-30 ${ridgeY}q180 -32 363 -6t402 -9t521 -8v321H-30Z`)+
      repeat(160,i=>oval(i*127%w,h-148+i*59%152,2+i%7,1+i%3,'#fff1bb36'))+
      repeat(6,j=>place(j%2?w-j*15:j*19,h-150-(j%3)*112,
        repeat(13,i=>`<g transform="rotate(${i*14-84})">${rect(-16,-141,32,54,paint('aqRock'),5)+line('#94cfcb78',3,'M-12 -137H12')}</g>`),1.11-j*.08)))+
    depth(4,repeat(37,i=>place(i%2?w-(i*39)%303:(i*37)%303,h-42-i*71%109,
      path(paint('aqRock'),'M-35 3Q-24 -28 -4 -27L15 -23Q29 -19 36 3Q0 18 -35 3Z'),.7+i%5*.37))+
      repeat(17,i=>place(i%2?w-i*17:i*17,h-85+i*37%48,
        rect(-14,-51,28,57,paint('aqFan'),12)+oval(0,-47,14,8,'#fc9c9b')+oval(0,-47,10,5,'#912d69'),.7+i%5*.26)))+
    repeat(21,i=>kelp(i%2?w-i*8:i*8,h-46,126+i*127%244,i%3?paint('aqBlade'):'#095476',i%2?-1:1))+
    repeat(8,i=>coral(i%2?w-18-i*31:32+i*32,h-32-i*41%97,i%3?'#e16691':'#a568c1',.4+(8-i)*.18))+
    repeat(37,i=>`<g>${drift(`0 0;12 ${-h*.55};-9 ${-h-10}`,5+i%4,i*.882)}<circle cx="${i*233%w}" cy="${h}" r="${2+i%7}" stroke="#cdfff697" fill="#cdffff11" stroke-width="2"/></g>`)+
    (feed?repeat(20,i=>enter(dot(106+i*137%(w-212),142+i*71%(h-272),4,'#ffcf7e'),'0 -640',1+i*.1)):'')+
    shoal+(s.visitor!==null?pop('reef',enter(place(w/2,h-236,float(ray(s.visitor),'0 0;14 -18;0 0',4),1.2),'365 0',1.5)):'')+
    place(w/2,h-104,rect(-175,-31,350,61,'#092141de',22)+
      text(0,-7,s.shells+'/'+s.target+' shells    ·    '+s.trained+' tricks',20,'#fff5be')+
      repeat(3,i=>place(84*i-84,13,path(i<Math.ceil(s.shells*3/s.target)?paint('aqGolden'):'#587595','M-5 12Q-37 -7 -15 -18Q-9 -23 0 -17Q10 -24 18 -16Q35 -3 6 12L9 16H-9Z')+
        line('#15294666',2.5,'M-14 -11L-5 8 M0 -12V8 M14 -11L5 8'),.65)));
}

function orchardTree(x,y,k){
  return place(x,y,oval(12,9,54,15,'#24472e4a')+path('#553437','M-8 4L-2 -23L-23 -53L0 -38L13 -73L8 -31L29 -56L9 -22L10 5Z')+
    repeat(8,i=>dot(Math.sin(i*2.5)*26,-68+Math.cos(i*2.5)*21,20+i%4*3,paint('fmTree')))+
    repeat(7,i=>dot(Math.sin(i*3.8)*39,-70+Math.cos(i*4.1)*28,5,'#ff8542')+dot(Math.sin(i*3.8)*39-1,-72+Math.cos(i*4.1)*28,2,'#fde871')),k);
}
function farmCritter(x,y,cow){
  const fleece=cow?'#fff1c6':'#ffda91';
  return place(x,y,oval(3,8,24,9,'#183f3042')+repeat(2,i=>rect(i*23-12,-7,5,16,'#733639',2))+
    oval(0,-9,22,13,fleece)+(cow?oval(7,-11,8,10,'#633c46')+dot(-8,-5,6,'#633c46'):'')+
    float(oval(-16,-15,17,5,'#66393b')+dot(-16,-13,11,fleece)+
      oval(-19,-7,8,5,'#f68d84')+dot(-20,-15,2,'#442332')+dot(-12,-14,2,'#442332'),
      '0 0;0 5;0 0',2.7,x*.22),cow?1.15:.87);
}
function fence(x,y,n,k=1){
  return place(x,y,repeat(n,i=>place(i*41,i*4,
    line('#7a4435',8,'M0 -15L42 -11M0 -5L42 -1')+line('#f2be76',3,'M0 -17L42 -13M0 -7L42 -3')+
    rect(-3,-21,8,27,paint('fmWood'),2)+dot(0,-19,3,'#ffc879'))),k);
}


// Hand-drawn surface details are tiled once per scene, keeping 50 individual
// stations affordable on OBS. The falloff is tied to the actual canvas aspect.
function finish(id,s,body){
  const {w,h}=s.viewport;
  const palette={
    farm:['#ffe198','#143427'],tavern:['#ffb955','#24142f'],aquarium:['#8ffff8','#060c33']
  }[id];
  const noise=id+'-flecks',wash=id+'-wash';
  const grain=repeat(55,i=>rect(i*73%139,i*49%91,1+i%3,.75,i%3?'#fffbe224':'#0e07302b'));
  const defs='<defs><pattern id="'+noise+'" patternUnits="userSpaceOnUse" width="139" height="91">'+grain+'</pattern>'+
    '<radialGradient id="'+wash+'" cx=".45" cy=".35" r=".7"><stop stop-color="'+palette[0]+'" stop-opacity=".07"/>'+
    '<stop offset=".43" stop-color="'+palette[0]+'" stop-opacity="0"/>'+
    '<stop offset="1" stop-color="'+palette[1]+'" stop-opacity=".45"/></radialGradient></defs>';
  return defs+body+rect(0,0,w,h,paint(noise))+rect(0,0,w,h,paint(wash));
}
function furrows(w,stations,cols,rows,dy){
  const ground=repeat(rows,i=>{
    const {y}=stations[i*cols];
    const a=y+dy*.39;
    const lane='M-30 '+a+'q'+w*.22+' -17 '+w*.51+' 0t'+w*.56+' -5';
    return line('#80542d49',24,lane)+line('#ffdb9d',19,lane)+line('#d89f60',13,lane)+
      '<g stroke-dasharray="12 29 5 8">'+line('#ffeabe',6,lane)+'</g>'+
      (i%2===0?'':line('#7b542c',9,lane)+line('#40babc',6,lane)+
        '<g stroke-dasharray="17 92">'+line('#a7fff0',3,lane)+'<animate attributeName="stroke-dashoffset" from="0" to="109" dur="6s" repeatCount="indefinite"/></g>');
  });
  return ground+stations.map(({x,y},i)=>{
    const j=(i*4697)%127;
    const verge=place(-33,14,oval(10,3,22,6,'#31442360')+
      repeat(j%4+3,n=>place(3+n*5,2-Math.sin(n)*4,path(n%2?'#457f34':'#92ac3e','M0 3L-7 -6L-2 -4L0 -10L3 -5L8 -4L4 4Z')+
        (n%3?'':dot(1,-7,3,j%2?'#fff8a9':'#ffa690')))),.88);
    return place(x,y,oval(1,-4,54,30,j%2?'#3f7b3a40':'#ffe62515')+oval(-6,-11,37,11,'#e7d76350')+
      place(0,3,verge)+
      (j%7===1?place(39,-21,rect(-6,-25,6,33,'#83442a',2)+rect(-11,-25,24,10,'#ffbf57')+
        line('#a06c37',2,'M-6 -20h12m-4 -2l4 2 -4 2')):
        j%6===2?place(47,-10,rect(-9,-17,16,27,'#a36137',5)+
          repeat(2,n=>rect(-10,-14+n*14,18,3,'#654747'))+oval(-1,-17,8,3,'#ffcc71')):''));
  }).join('');
}

export function bedLayout(s){
  const {w,h,portrait:up}=s.viewport,crew=s.crew||[];
  const cols=Math.min(up?5:10,Math.max(3,Math.ceil(Math.sqrt(crew.length*(up?.46:2))))),rows=Math.ceil(crew.length/cols);
  const top=up?439:250,space=h-top-(up?168:96);
  const dx=(w-(up?140:110))/cols,dy=Math.min(up?151:104,space/Math.max(1,rows-1));
  const size=Math.min(up?1.74:1.27,dx/99,dy/69);
  const stations=crew.map((m,i)=>{
    const row=Math.floor(i/cols),used=Math.min(cols,crew.length-row*cols);
    const u=i%cols-(used-1)/2;
    const x=w*.5+u*dx+Math.sign(u)*(up?8:10)+Math.sin(row*2.2)*(up?33:22)+Math.cos(i)*4;
    const y=top+row*dy+Math.sin(i*1.78)*7+Math.cos(i*.61)*5+(space-(rows-1)*dy)*.41;
    return {x,y,c:s.workers.find(a=>a.label===m.name)||s.workers[i],active:s.focus===m.number};
  });
  return {w,stations,cols,rows,dy,size};
}
function kitchenGardens(s){
  const {w,stations,cols,rows,dy,size}=bedLayout(s);
  const defs='<defs>'+s.needed.map((crop,j)=>repeat(3,i=>'<g id="bed-'+j+'-'+i+'">'+stalk(crop,i)+'</g>')).join('')+'</defs>';
  const lanes=furrows(w,stations,cols,rows,dy);
  const beds=stations.map(({x,y,c,active},i)=>{
    const kind=c?.bed===s.needed[1]?1:0,stage=c?.stage||0;
    const crop=(k,n)=>place(k,0,'<use href="#bed-'+kind+'-'+n+'"/>',n===2?.51:n===1?.47:.54);
    return place(x,y,'<g class="gm-drawn">'+oval(6,15,47,12,'#32432764')+
      path('#79422f','M-45 -9L-5 -25L44 -13V-2L5 24L-45 1Z')+
      path(kind?'#b8663f':'#a64f2c','M-45 -9L4 13L44 -13V-2L5 24L-45 1Z')+
      repeat(3,j=>line('#754332',1.5,'M'+(-34+j*12)+' '+(-5+j*6)+'l0 9'))+
      path(active?'#fff093':'#ffc874','M-46 -11L-5 -29L45 -14L4 15Z')+
      path(stage===2?'#5a2a24':kind?'#684638':'#8b4635','M-41 -11L-5 -26L38 -13L3 10Z')+
      repeat(4,j=>line('#ac633a',3,'M'+(-32+j*9)+' '+(-8+j*4)+'l26 -14'))+
      (stage===0?
        repeat(3,j=>oval(-4+j*9,-7-j*3,4,2,kind?'#d2ee73':'#ffd04f'))+
        line('#75482b',4,'M10 -4L26 -29')+line('#c6f3ff',5,'M19 -34L31 -24'):
        place(3,-10,crop(-7,stage)+place(10,4,crop(1,stage),.85)))+
      (stage===1?
        place(22,-3,rect(-6,-13,14,16,'#398db4',4)+line('#a2f0f9',2,'M-5 -13Q3 -27 7 -13M-5 -6L-12 -15')+
          float(dot(-12,-8,2,'#91efff'),'0 0;0 7;0 0',1,i*.17)):'')+
      (stage===2?place(26,-6,rect(-10,-15,20,20,'#a9512e',2)+
        repeat(3,j=>oval(-6+j*6,-17+j%2*3,4,7,kind?'#8ed340':'#ffd243'))+
        rect(-11,-13,22,5,'#ffd770',1)+line('#f4ac49',2,'M-7 -7l13 9')):'')+
      '</g>'+rect(-4,13,32,9,'#372f35',4)+repeat(2,j=>rect(-1+14*j,15,12,5,stage>j?'#ffe867':'#b48c60',2))+
      (active?repeat(5,j=>float(star(j*9-15,-27,4,'#fff89b'),'0 0;-4 -25;0 0',1,j*.18)):'')+
      '<g class="gm-drawn">'+(kind?oval(-14,-5,5,7,'#94db36'):oval(-14,-5,5,7,'#ffcd4e'))+'</g>',size);
  }).join('');
  return defs+depth(5,lanes)+beds+crowd(s,(_,i)=>[stations[i].x-30*size,stations[i].y+12*size,size],'farmer');
}

function homestead(s){
  const {w,h,portrait:up}=s.viewport;
  const wet=s.forecast==='Rain'&&!s.done;
  const horizon=up?204:173;
  const personal=(s.crew||[]).length>0;
  const stations=personal?(up?[[186,283],[469,277],[730,277]]:[[204,149],[553,131],[872,131]]):
    up?[[261,411],[598,773],[306,1190]]:[[220,311],[625,335],[993,335]];
  const river=personal?(up?'M308 143Q367 264 110 289Q-16 301 8 513L-8 1630':'M311 127Q290 187 108 195Q-11 202 26 340L-4 728'):up?'M353 162Q630 284 322 547T394 938T455 1321L759 1649':'M357 161Q510 204 324 415T304 720';
  const road=personal?(up?'M-56 286Q408 213 937 340':'M1244 191Q610 169 -63 211'):up?'M775 162Q632 322 731 409T431 672T502 996T518 1350L355 1600':'M1089 147Q813 272 1027 420T621 499T87 687';
  const occupancy=[0,0,0];
  const crew=personal?kitchenGardens(s):crowd(s,(m,i)=>{
    const worker=s.workers.find(a=>a.label===m.name);
    const preferred=worker?.role==='Farmhand'?i%3:({mill:0,grove:0,left:1,right:2}[worker?.station]??i%3);
    const spare=occupancy.indexOf(Math.min(...occupancy));
    const n=occupancy[preferred]>=18?spare:preferred,j=occupancy[n]++,[x,y]=stations[n];
    const col=j%6,row=Math.floor(j/6),k=up?1.14:.88;
    const [u,v]=[col*49-123+(row%2?12:0),100+48*row-9*Math.abs(col-2.5)];
    return [x+u*k,y+v*k,k];
  },'farmer');
  const patch=([x,y],i)=>{
    const crop=s.needed[i],plot=s.plots.find(q=>q.crop===crop);
    const scaled={...s,plots:s.plots.map(q=>({...q,growth:Math.floor(4*q.growth/s.growthTarget)}))};
    return origin(x,y,personal?(up?.77:.52):up?1.41:1.02,618+i*340,263,allotment(scaled,crop,i,true))+
      waterMark(x,personal?y+(up?90:64):y-(up?205:139),plot?(plot.harvested?'Packed':crop+' · '+plot.growth+'/'+s.growthTarget):'Plant '+crop,184);
  };
  const fauna=up?[[615,376],[756,464],[141,803],[261,911],[672,1103],[757,1211]]:[[826,519],[909,545],[1029,550],[964,494]];
  return valley(wet).split('</defs>')[0]+'</defs>'+
    depth(1,rect(-25,-20,w+50,h+40,paint('fmSky'))+halo(w*.37,92,w*.52,160,'fmSun')+dot(w*.37,84,39,wet?'#d8ded8':'#fffcd8')+
      repeat(12,i=>place(i*127-41,54+i*37%63,path(paint('fmCloud'),'M-89 0Q-74 -17 -48 -11Q-43 -38 -13 -29Q15 -63 35 -24Q56 -30 58 -9Q80 -10 101 -1Q-1 10 -89 0Z'),.47+i%4*.19)))+
    depth(2,repeat(10,i=>place(i*143-38,18+i*47%66,
      path(paint('fmPeak'),'M-152 200L-75 70L-47 61L0 0L35 36L68 56L151 200Z')+
      path('#5d889875','M0 0L35 36L68 56L151 200L10 188L27 63L8 72Z')+
      path('#fff6df','M-53 62L0 0L35 36L64 54L27 46L8 25L3 44L-11 32L-28 54Z')))+
      path('#38765c',`M-30 ${horizon}Q154 87 425 139T1220 97V382H-30Z`)+
      rect(-30,horizon-8,w+60,h-horizon+40,paint('fmField')))+
    depth(3,repeat(up?430:254,i=>place(i*179%w,horizon+i*123%(h-horizon),
      path(i%2?'#c4de6666':'#366f3357','M0 0L-8 -7L-2 -4L0 -10L3 -5L10 -8L6 0Z'),.42+i%6*.14))+
      line('#5c8739',personal?54:102,river)+line('#edd16e',personal?49:91,river)+line('#168a8f',personal?42:80,river)+line('#38b8bc',personal?36:68,river)+line('#52d8c4',personal?24:43,river)+
      line('#bf844a88',92,road)+line('#f3c271',84,road)+line('#ffda8e',63,road)+
      repeat(30,i=>orchardTree(i*49-6,horizon+12-i*37%42,.35+i%4*.12))+
      repeat(up?19:10,i=>orchardTree(i%2?w-14:22,horizon+84+i*(up?70:49),.72+i%4*.15)))+
    depth(4,repeat(up?76:43,i=>flower(22+i*141%(w-44),horizon+34+i*127%(h-horizon-41),i%3?'#fff2ac':'#ff9260'))+
      (up?fence(521,576,7)+fence(35,982,6)+fence(568,1309,7):fence(714,572,10)+fence(25,517,4))+
      repeat(up?10:8,i=>orchardTree((up?176:409)+i*59,h-26+(i%3)*20,.59+i%3*.29)))+
    '<g stroke-dasharray="16 64">'+line('#c0fff474',3,river)+'<animate attributeName="stroke-dashoffset" from="80" to="0" dur="3s" repeatCount="indefinite"/></g>'+
    (personal?(up?farmCritter(319,351,true):farmCritter(1054,173,true)+farmCritter(412,145,false)):fauna.map(([x,y],i)=>farmCritter(x,y,i%3!==1)).join(''))+
    '<g class="gm-drawn">'+pop('mill',origin(...stations[0],personal?(up?.73:.47):up?1.12:1,248,250,mill(true,s.days>0)))+'</g>'+
    stations.slice(1).map(patch).join('')+
    waterMark(stations[0][0],personal?(up?366:195):stations[0][1]-(up?252:235),s.goal+' · '+s.crates+' crates',183)+
    waterMark(w-138,up?113:81,s.forecast+' → '+s.weather[(s.steps+1)%3],211)+
    crew+(wet?repeat(59,i=>float(line('#caffff97',2,'M0 0l-5 17'),`${i*71%w} -30;${i*71%w-74} ${h+30}`,up?3:1.5,i*.11)):'');
}


function cookery(s,y){
  const {w,h,portrait:up}=s.viewport,crew=s.crew||[];
  const cols=up?5:10,rows=Math.ceil(crew.length/cols),dx=(w-65)/cols;
  const room=h-y-(up?222:121),dy=Math.min(up?123:71,room/Math.max(1,rows-1)),k=up?1.38:1.02;
  const tables=crew.map((m,i)=>{
    const row=Math.floor(i/cols),used=Math.min(cols,crew.length-row*cols);
    return [w/2+(i%cols-(used-1)/2)*dx+Math.cos(row*2.3)*13,
      y+(up?103:53)+(room-dy*(rows-1))*.5+row*dy+Math.sin(i*1.2)*4];
  });
  const dishes=tables.map(([x,y],i)=>{
    const q=s.cookers?.[i],heat=q?.charge||0,tea=q?.dish?q.dish==='tea':i%2===0;
    return place(x,y,oval(0,9,51,14,'#2314298f')+
      oval(0,2,47,15,'#472134')+oval(0,0,46,14,'#a85831')+
      repeat(3,j=>line(j%2?'#763d32':'#e0874b',2,'M-40 '+(j*5-4)+'q27 -3 42 0t37 -1'))+
      (i%3?place(-38,-20,rect(0,-13,5,17,'#fff2c2')+dot(2,-16,4,'#fff559')+halo(2,-16,24,24,'tvHeat')):'')+
      rect(-17,-13,55,25,'#52263a',7)+oval(10,-10,34,13,paint('tvTimber'))+
      rect(0,-4,25,15,heat?'#e9622b':'#3b1d2d',5)+
      (heat?halo(10,0,41,37,'tvHeat')+float(oval(10,3,4,8,'#fff6b0'),'0 0;-1 -4;0 0',.6,i*.4):'')+
      (tea?place(10,-15,cup(),.4):oval(10,-22,22,14,'#40283f')+
        oval(10,-29,22,7,'#fbd78c')+oval(10,-29,18,5,heat?'#ff6436':'#7a4237')+
        repeat(3,j=>dot(1+j*8,-29+j%2*2,3,j%2?'#a7c453':'#ffd560')))+
      (heat?float(line('#ffefa685',2,'M4 -37q-7 -5 0 -13M13 -38q7 -6 2 -11'),'0 3;4 -3;0 3',1.43,i*.6):'')+
      rect(-6,9,31,9,'#351d31',4)+repeat(2,j=>rect(-3+13*j,11,12,5,j<heat?'#ffdc53':'#8e5f52',2))+
      (heat===2?star(32,-37,11,'#fff980'):'')+
      (i%3===0?bottle(38,-7,'#29b598',.42):''),k);
  }).join('');
  return dishes+crowd(s,(_,i)=>[tables[i][0]-28*k,tables[i][1]+5*k,k],'chef');
}
function reefHome(q,i){
  const charge=q?.charge||0,plant=q?.habitat?q.habitat==='Kelp':i%2===0;
  const home=plant?repeat(4,j=>place(j*9-14,-1,path(j%2?'#77f0b5':'#32a8a9',
    'M0 0Q-14 -14 -4 -31Q15 -21 0 0Z'),.37+.14*(j%2)+.28*charge)):
    path('#d880b8','M0 2Q-31 -22 -8 -22Q4 -31 9 -21Q32 -15 0 2Z')+
    line('#ffe6cf',2,'M0 -3L-8 -16M0 -3V-20M0 -3L9 -15')+
    (charge===2?halo(0,-9,17,13,'aqHalo')+dot(0,-9,8,'#fff7e0'):'');
  return oval(1,5,28,7,'#13395886')+oval(0,2,25,7,'#24628b')+home+
    repeat(2,j=>dot(-5+j*11,6,3.5,j<charge?'#ffea8c':'#738ca4'));
}

function banquet(s){
  const {w,h,portrait:up}=s.viewport;
  const shrunk=!up&&s.crew?.length>12;
  const k=w/1200,y=up?89:42,bar=y+Math.round((shrunk?282:382)*k);
  const back=inn(),defs=back.slice(0,back.indexOf('</defs>')+7);
  const fired=s.round||s.shifts,round=s.round+1;
  const service=['brew','cook','clean'];
  const table=(x,y,index,k=1)=>{
    const job=service[index%3],served=s.done.includes(job),scale=served?.82:.72;
    return place(x,y,
      halo(9,31,128,57,'tvShadow')+
      repeat(2,j=>place(j*112-56,21,rect(-7,-34,14,61,'#472338',4)+rect(-5,-22,5,42,'#aa5f43')))+
      place(-8,-47,guest((s.shifts+s.round+index)%3,served,index%3===2),.51)+
      oval(0,0,98,35,'#3a1a34')+oval(0,-9,98,34,paint('tvTimber'))+
      oval(0,-10,92,29,'#bd6542')+oval(0,-11,87,25,'#8d4138')+
      repeat(3,j=>line('#ffc16c59',2,`M-61 ${-19+j*8}Q-31 ${-29+j*7} 12 ${-18+j*8}T71 ${-17+j*6}`))+
      oval(0,-8,42,14,'#ffe3b5')+oval(0,-11,35,11,'#bc6746')+
      (served?place(0,-8,job==='brew'?cup():job==='cook'?pie():star(0,0,24,'#fff1a0'),scale):'')+
      bottle(61,-14,'#31726d',.65)+
      rect(-73,-39,9,29,'#ffd98d',4)+halo(-69,-44,62,62,'tvHeat')+
      float(oval(-69,-43,5,9,'#fffac2'),'0 0;1 -2;0 0',.61,index),k);
  };
  const guests=cookery(s,bar);
  return defs+
    depth(1,rect(-20,-15,w+40,h+30,paint('tvWall'))+
      rect(0,bar-13,w,h-bar+36,paint('tvFloor'))+
      repeat(up?29:12,i=>place(0,bar+i*42,
        rect(0,0,w,4,'#411e3266')+rect(0,4,w,2,'#ffbb5b44')+
        repeat(8,j=>place(j*171-i%2*88,0,line('#5527386e',2,'M0 0V44')+
          line('#ffb9752f',2,'M24 19Q57 24 70 17T142 18')+dot(8,8,2,'#502433'))))))+
    depth(2,repeat(up?2:3,i=>place(up?145+i*611:194+i*406,up?bar+530:bar+82,
      oval(0,0,166,up?504:83,'#49193188')+
      oval(0,0,163,up?488:79,'#c17b47')+oval(0,0,155,up?475:74,'#852e45')+
      repeat(up?16:4,j=>star((j%2-.5)*108,up?j*52-377:j*26-37,20,'#ef985944')))))+
    (shrunk?'<g transform="scale(1 .74)">':'')+place(0,y,back.slice(defs.length)+pop('hearth',fire(fired))+
      repeat(3,i=>place([484,748,1029][i],258,guest((s.shifts+i+s.round)%3,s.done.includes(service[i]),!!s.round&&i===1)))+
      rect(0,319,1200,86,paint('tvTimber'))+rect(0,319,1200,5,'#eba562')+
      repeat(3,i=>place([484,748,1029][i],313,
        oval(0,3,95,17,'#2e142d7a')+oval(0,0,78,15,'#d78951')+
        (s.done.includes(service[i])?pop(service[i],i===0?cup():i===1?pie():star(0,-18,18,'#fff3a2')):'')+
        waterMark(0,45,s.done.includes(service[i])?'Served ✓':(s.priority===service[i]?'★ ':'')+s.labels[service[i]],203)))+
      waterMark(162,360,`Service ${round}/${s.services}   ·   ${s.tips} tips`,246),k)+
    (shrunk?'</g>':'')+
    (s.crew?.length?'':up?repeat(3,i=>table(263,bar+133+i*320,2*i,1.15)+table(637,bar+133+i*320,2*i+1,1.15)):
      repeat(4,i=>table(51+i*366,bar+150,i,.66)))+
    repeat(up?8:2,i=>place(i%2?w-23:23,up?bar+116+Math.floor(i/2)*295:bar+76,
      rect(-9,-80,18,103,paint('tvTimber'),6)+rect(-12,-44,24,43,paint('tvGold'),7)+halo(0,-25,93,92,'tvHeat')+oval(0,-24,5,15,'#fff3bc')))+
    repeat(42,i=>float(dot(29+i*199%(w-62),202+i*127%(h-260),1+i%2,'#ffd4828d'),'0 0;7 -21;0 0',6,i*.51))+
    guests+
    repeat(up?10:7,i=>place((i+.5)*w/(up?10:7),h-(up?76:29)+Math.sin(i*3.7)*10,halo(0,-18,96,57,'tvHeat')+
      rect(-38,-11,76,25,paint('tvTimber'),8)+oval(0,-17,36,11,'#935140')+oval(0,-19,28,9,'#ffd3a0')+
      (i%2?place(0,-18,pie(),.46):place(0,-18,cup(),.42))));
}
export const scenes={
  tavern:s=>s.viewport?finish('tavern',s,banquet(s)):tavern(s),
  aquarium:s=>s.viewport?finish('aquarium',s,deepReef(s)):aquarium(s),
  farm:s=>s.viewport?finish('farm',s,homestead(s)):farm(s)
};
