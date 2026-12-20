import {crowd} from './cast.js';
import {html} from '../ui.js';
import {drawSurvival} from './survival.js';

export const cards={
  party:['Chat Party','Board','Race past the star stall and dodge falling anvils at a rooftop carnival.','#ffc978','Party crew','Save 8 coins and cross tile 6 with !star. Every third round is an anvil dodge.',5],
  estate:['Streamopoly','Board','Run your own shop and buy broadcast properties on a busy island.','#88ebd1','Producers','!shop 4 sets up on tile 4 for 2 coins. Repeat to upgrade. Use !buy for exclusive deeds.',5],
  raid:['Tag-Team Raid Boss','Co-op','Hold the crystal pillars against a beast the host can command.','#ffab84','Defenders','Guard the marked pillar twice, then use !ult for 8 damage. Healing restores 2.',5],
  regiment:['Regiment Captains','Strategy','Outflank a rival banner and plant your standards on the high ground.','#abd9ff','Captains','Control reaches ±3 to capture. Arrows punish a charge. Shield walls restore morale.',5],
  horde:['Endless Horde','Survival','Build a defence drone one evolution at a time and survive the eighth wave.','#6df5c2','Pilots','Blades stop swarms. Chain stops splitters. Beam stops brutes. Rank 3 evolves.',6],
  arena:['Ember Arena','PvP','Duel in a closing ring. Each knockout powers up your next strike.','#ffc977','Gladiators','Guard to block 5 and build charge. Burst costs 2. The storm grows after round 3.',6]
};
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const depth=(n,b)=>`<g data-depth="${n}">${b}</g>`;
const g=(x,y,b,z=1)=>`<g transform="translate(${x} ${y}) scale(${z})">${b}</g>`;
const rect=(x,y,w,h,f,r=0)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${f}"/>`;
const circle=(x,y,r,f,ry=r)=>`<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="${f}"/>`;
const path=(d,f,c='none',w=2)=>`<path d="${d}" fill="${f}" stroke="${c}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"/>`;
const text=(x,y,m,n=20,f='#fff4df',a='middle')=>`<text x="${x}" y="${y}" fill="${f}" font-size="${n}" font-family="Segoe UI, sans-serif" font-weight="750" text-anchor="${a}">${html(m)}</text>`;
const ink='#12182d',gold='#ffda7d',blue='#64ddff',red='#ff8769';
const gradient=(id,a,b)=>`<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient>`;
const panel=(x,y,w,h)=>rect(x,y+5,w,h,'#0b0b2747',15)+rect(x,y,w,h,'#bbdeff77',15)+rect(x+2,y+2,w-4,h-4,'#111931ef',14);
const badge=(x,y,m,w,f=gold,n=21)=>g(x,y,panel(-w/2,-23,w,42)+text(0,6,m,n,f));
const bob=b=>`<g><animateTransform attributeName="transform" type="translate" values="0 0;0 -5;0 0" dur="2.8s" repeatCount="indefinite"/>${b}</g>`;
const points=['#96fdee','#ffa079','#f2bbff','#fff086','#85ceff','#ff94cc','#ccff7b','#77ffe0'];
const jewel=(x,y,colour,z=1)=>g(x,y,path('M0 -18L15 -2L0 19L-15 -2Z',colour,'#fffad9')+path('M-15 -2L0 19V-18Z','#fff6'),z);
const crown=(x,y,z)=>g(x,y,path('M-25 -13L-10 -3L0 -22L10 -3L25 -13L20 13H-20Z',gold,'#834438',3)+
  rect(-20,8,40,6,'#ff923d',2)+jewel(0,0,red,.4),z);
const pawn=(x,y,c,z=1)=>g(x,y,circle(0,5,19,'#1215296f',6)+rect(-15,-24,30,28,c,9)+
  circle(-4,-25,17,c)+rect(-14,-29,27,12,ink,6)+circle(-7,-23,2,'white')+circle(5,-23,2,'white')+
  path('M-13 -7Q1 -2 13 -8','#11173566'),z);

function landmark(id){
  const base=circle(0,46,91,'#00041655',13);
  if(id==='harbour')return base+bob(path('M-69 10H65L49 38H-54Z','#c05653',ink,3)+
    path('M-55 16H56L50 23H-46Z',gold)+rect(-7,-56,6,69,gold)+
    path('M-10 -50Q-55 -31 -62 4H-10Z','#90e1f3',ink,3)+
    path('M0 -43V4H45Z','#fff2c9',ink,3)+path('M-3 -60L35 -50L-3 -40Z',red,ink)+
    seq(3,i=>circle(i*27-29,30,5,blue)))+seq(4,i=>rect(-79+38*i,43+i%2*5,28,5,blue,2));
  if(id==='grove')return base+path('M-24 41L-12 8L-47 -18L-7 -4L-10 -39H10L9 0L46 -24L15 14L26 41Z','#ed9754',ink,2)+
    circle(-35,-18,29,'#52b483')+circle(28,-24,33,'#7cd594')+circle(-2,-42,39,'#c2dc72')+
    seq(7,i=>jewel(i*43%92-47,-58+i*27%50,gold,.43))+circle(0,39,46,'#68be82',8);
  return base+rect(-55,-38,113,80,'#a55152',7)+rect(-45,-31,16,23,blue,2)+rect(28,-31,16,23,blue,2)+
    path('M-71 -34L0 -79L72 -34Z',red,ink,4)+path('M-52 -42L0 -73L50 -42Z',gold)+
    rect(-18,2,36,40,'#2c2340',4)+rect(-66,40,134,9,gold,3)+rect(-69,-10,139,14,'#ffeaa3',3)+
    seq(9,i=>rect(-68+i*15,-8,8,18,red,3))+circle(0,-34,21,ink)+path('M-6 -46L12 -34L-6 -22Z',gold);
}
// Broadcast scenes project the board into each source's own world bounds.
// Flight paths, structures and pieces share a ground coordinate system.
const frame=s=>s.viewport??{w:1200,h:440,portrait:false};
const colour=i=>points[i%points.length];
const fieldId=(id,name)=>'url(#'+id+name+')';
const tile=(x,y,a,b,c,line='none',w=1)=>path(`M${x-a} ${y}l${a} -${b} ${a} ${b} -${a} ${b}Z`,c,line,w);
const use=(name,x,y,z=1)=>`<use href="#${name}" xlink:href="#${name}" xmlns:xlink="http://www.w3.org/1999/xlink" transform="translate(${x} ${y}) scale(${z})"/>`;
const tree=(a,b)=>circle(4,1,17,'#071c3744',6)+rect(-3,-23,6,23,'#574332',2)+
  path('M-20 -11L-12 -26H-17L-8 -42H-12L0 -61L12 -42H8L17 -26H12L20 -11L0 -6Z',a,'#203f3d')+
  path('M-20 -11L-12 -26H-17L-8 -42H-12L0 -61L4 -44L-1 -42L4 -26H-2L3 -12L0 -6Z',b)+
  path('M-12 -42L0 -61L-4 -44L-12 -42Z','#fff5');
const pineDefs=id=>'<defs><g id="'+id+'P">'+tree('#215744','#498752')+'</g><g id="'+id+'L">'+tree('#376d47','#8eaf54')+'</g></defs>';
const tinted=(name,a,b,f)=>'<defs>'+gradient(name+'base',a,b)+
  '<radialGradient id="'+name+'sun"><stop stop-color="'+f+'"/><stop offset="1" stop-color="'+f+'" stop-opacity="0"/></radialGradient></defs>';
const short=(x,y,v,n=15,c=cream)=>g(x,y,rect(-v.length*n*.31-8,-n-2,v.length*n*.62+16,n+8,'#121d32ee',6)+text(0,0,v,n,c));
const cream='#fff6de';
function building(colour,n,rows=2){
  const roof=-rows*12-18;
  return circle(4,0,49,'#17243950',13)+path(`M-36 ${roof}V-9L2 9V${roof}Z`,'#f2c483',ink,1.4)+
    path(`M2 ${roof}V9L35 -8V${roof}Z`,'#ac6c59',ink,1.5)+
    seq(rows,j=>seq(3,i=>rect(-30+i*10,-16-j*12+i*4,6,8,'#714f53',1)+rect(-29+i*10,-16-j*12+i*4,4,6,cream)+
       rect(8+i*9,-3-j*12-i*4,5,7,'#654954',1)+rect(9+i*9,-2-j*12-i*4,3,5,j%2?cream:'#9ebfbe')))+
    path(`M-41 ${roof}l33 -24L37 ${roof}L2 ${roof+19}Z`,colour,'#49303c',1.7)+
    path(`M2 ${roof+19}L-8 ${roof-24}L37 ${roof}Z`,'#38254570')+
    path(`M-41 ${roof}l33 -24L37 ${roof}`,'none','#ffe4a5',2)+
    seq(3,i=>path(`M${-32+i*8} ${roof+3+i*4}L-7 ${roof-22}`,'none','#ffd59744'))+
    (n%2?rect(-29,-7,28,5,colour,1)+seq(5,i=>rect(-28+i*5,-6,2,5,cream)):'')+
    rect(-7,-6,7,12,'#56374a',1);
}
function wheel(){
  const seats=seq(12,i=>{
    const x=81*Math.cos(i*Math.PI/6),y=81*Math.sin(i*Math.PI/6);
    return path(`M0 0L${x} ${y}`,'none','#fff8cc',3)+g(x,y,circle(0,0,13,ink)+circle(0,0,11,colour(i))+circle(-3,-3,4,cream));
  });
  return circle(0,73,96,'#17213f52',16)+path('M-62 80L0 -15L62 80H40L0 21L-40 80Z','#fa6059',ink,3)+
    '<g><animateTransform attributeName="transform" type="rotate" from="0" to="360" dur="42s" repeatCount="indefinite"/>'+
    '<circle r="82" fill="#f586a536" stroke="#532c67" stroke-width="9"/><circle r="82" fill="none" stroke="#ffd786" stroke-width="4"/>'+
    seats+'</g>'+circle(0,0,23,'#b74088',18)+crown(0,2,.69);
}
// Staff carry a pennant in the colour of the object they operated. Counts
// update before the vote resolves, without displaying anyone's secret order.
const objectColours=['#ffcb54','#76fff1'];
function operators(s,positions){
  return (s.objects||[]).map(({users},i)=>users.map(n=>{
    const pos=positions.get(n);
    if(!pos)return '';
    const [x,y,k]=pos;
    return g(x,y,path('M6-20L11-28 16-20 11-14Z',objectColours[i],ink,1.5),k);
  }).join('')).join('');
}
function sculpture(cmd,c){
  const stripe=(x,y,w=15,h=5)=>rect(x,y,w,h,cream,2);
  switch(cmd){
    case '!spring':return rect(-22,-5,44,9,'#4c426b',3)+
      path('M-13-5L15-11-14-17 14-23-14-29 13-35','none',cream,4)+
      rect(-25,-39,50,10,red,5)+circle(0,-39,24,c,6)+path('M-8-40L0-44 8-40V-37L0-40 -8-37Z',ink);
    case '!booth':return rect(-20,-30,40,33,'#cd734d',5)+rect(-16,-23,32,18,'#713455',3)+
      path('M-28-27L-16-42H16L27-27Z',c,ink)+seq(5,i=>rect(-27+i*11,-28,11,8,i%2?red:cream,3))+
      jewel(-1,-11,gold,.51)+stripe(-17,-3,34);
    case '!tram':return path('M-17 4H17M-17 9H17M-3-37L-9-45 0-51 9-45 3-37','none',cream,2)+
      rect(-23,-38,46,40,red,8)+rect(-19,-32,38,18,'#22425b',4)+stripe(-1,-32,2,18)+
      rect(-21,-12,42,8,c,2)+circle(-12,-7,3,cream)+circle(12,-7,3,cream);
    case '!shop':return g(0,-1,building(c,3,2),.69)+rect(-25,-16,25,6,'#ffca69',2)+
      seq(4,i=>rect(-24+6*i,-16,4,8,i%2?red:cream,1));
    case '!prism':return rect(-13,-10,26,13,'#76446c',4)+bob(jewel(0,-29,c,1.15))+
      path('M-18-42L-24-47M16-17L23-13M0-46V-53','none',cream,3);
    case '!seal':return circle(0,-19,23,'#614e9a')+circle(0,-22,21,c)+circle(0,-22,17,'#2c344e')+
      path('M-13-30L0-33 13-30 10-18 0-10-10-18Z',c)+path('M-7-22H7M0-29V-15','none','#21485c',4);
    case '!drum':return rect(-22,-26,44,26,'#bb4e4b')+
      path('M-22-24L-11 0 0-24 11 0 22-24','none',c,3)+circle(0,-25,23,gold,10)+circle(0,-25,19,cream,7)+
      path('M-24-48L9-24M25-50L-11-26','none','#a06739',5)+circle(9,-24,4,ink)+circle(-11,-26,4,ink);
    case '!clinic':return path('M-33 0L-10-39H10L33 0Z',cream,'#655643')+path('M-10-38L-4 0H33L9-38Z','#d2dfd7')+
      path('M-7-9V-19H3V-29H12V-19H21V-9H12V0H3V-9Z','#df4946')+rect(-15,-49,28,9,c,3);
    default:return jewel(0,-20,c,1.2);
  }
}
function stationPair(s,anchors,scale,team){
  return (s.objects||[]).map(({cmd,users,teams},i)=>{
    const count=team===undefined?users.length:teams[team];
    const [x,y]=anchors[i],c=objectColours[i];
    const glow=count?`<ellipse rx="34" ry="31" cy="-19" fill="${c}" opacity=".22"><animate attributeName="opacity" values=".1;.4;.1" dur="2s" repeatCount="indefinite"/></ellipse>`:'';
    return `<g data-object="${html(cmd.slice(1))}">${g(x,y,
      circle(0,4,36,'#131b3680',14)+circle(0,1,32,c,11)+circle(0,0,29,'#303852',10)+glow+
      sculpture(cmd,c)+rect(-48,10,96,20,ink,6)+text(0,25,cmd+' '+count,15,c),scale)}</g>`;
  }).join('');
}
// Each district carries its own skyline and the height of its best shop.
// Tall rooftops preserve a clear walkable tile and never cover its player row.
function borough(i,colour,tier,market){
  const n=tier||1;
  const roof=-n*11-32;
  const facade=building(colour,i,n);
  const tower=rect(-2,roof-28,4,26,ink)+circle(0,roof-28,4,red)+
    path(`M-11 ${roof-11}L0 ${roof-26}L11 ${roof-11}Z`,colour,ink,2);
  const sign=path(`M0 ${roof-3}V${roof-29}`,'none',ink,2)+
    path(`M1 ${roof-28}l23 7-23 6Z`,market?gold:red,ink);
  const awning=seq(7,j=>g(-33+5*j,-17+j*2,rect(0,0,6,8,j%2?'#ed7364':cream,2)));
  const deco=i%5===0?sign:i%5===1?tower:i%5===2?g(0,roof-12,crown(0,0,.59)):i%5===3?rect(15,roof-12,10,20,'#78414c',2):'';
  return circle(0,4,62,'#613f493d',16)+
    (n>1?g(34,3,building('#e9765b',1,n-1),.58):'')+
    (n===3?g(-30,5,building('#56c3ca',2,1),.61):'')+
    facade+deco+(market?awning:'')+
    g(-38,6,tree('#247358','#89b855'),.72)+g(37,8,tree('#216650','#64b96d'),.48);
}
function festival(){
  return seq(4,i=>{
    const a=30*i-45;
    return g(a,0,path('M0 2Q18-26 0-49','none','#6d406a',1)+circle(0,-53-i%2*11,14,colour(i+2),19)+
      circle(-6,-60-i%2*11,5,cream)+path('M-3-31L0-36 4-31Z',gold),.9);
  });
}
function board(s){
  const {w,h,portrait:tall}=frame(s),mini=!s.viewport,cx=w/2,cy=h/2;
  const id=s.party?'ctParty':'ctEstate',grove=s.map==='grove',water=s.map==='harbour';
  const dx=(w-42)/10,dy=(h-(mini?12:tall?252:104))/10,unit=mini?.66:tall?1.06:1;
  const pos=i=>{const a=[4,0,0,4,4],b=[4,4,0,0,4],d=i>>2,k=(i%4)/4;
    const p=a[d]*(1-k)+a[d+1]*k,q=b[d]*(1-k)+b[d+1]*k;
    return [cx+(p-q)*dx,cy+(p+q-4)*dy];};
  const fill=grove?'#145f55':water?'#2368a7':s.party?'#6f4eb4':'#157881';
  const land=grove?'#7fc364':water?'#9ad1bb':s.party?'#fe9e94':'#9bc96c';
  const top=water?'#338dc4':s.party?'#7644be':'#2ab3b9';
  const sea=id+'Sea',tileset=id+'Tiles',island=id+'Island',coin=id+'Coin';
  let world=tinted(id,top,fill,'#fff8b3')+pineDefs(id)+
    '<defs>'+gradient(tileset,'#fffef4','#ffe4b4')+gradient(island,s.party?'#ffefa0':'#bbdf82',land)+
    gradient(coin,'#fff295','#fbb134')+
    `<pattern id="${sea}" width="154" height="78" patternUnits="userSpaceOnUse">
       <path d="M8 21q13 -8 30 -2t37 -1m22 34q20 -6 38 1m-72 6h10" stroke="#fbfbea" fill="none" opacity=".28" stroke-width="1.2"/>
       <path d="M5 29l26 -2 33 1 -23 4zM73 71l21 -3 14 3h-33Z" fill="#152c5828"/>
       <ellipse cx="110" cy="16" rx="4" ry="1.5" fill="#fff3be77"/>
     </pattern></defs>`+
    depth(1,rect(0,0,w,h,fieldId(id,'base'))+circle(cx,cy,w*.63,fieldId(id,'sun'),h*.6))+
    depth(2,rect(0,0,w,h,'url(#'+sea+')')+seq(115,i=>path(`M${i*181%w} ${i*83%h}q9 -6 18 0t18 0`,'none','#b9faff59',1+i%3)))+
    depth(3,seq(4,i=>{
      const x=i%2?w-115:115,y=i<2?h*.18:h*.84;
      return g(x,y,circle(0,18,188,'#12486180',92)+circle(0,12,185,'#78eef6b8',90)+
        circle(0,8,176,'#b97751',87)+circle(0,3,172,'#fedc8d',85)+circle(0,0,166,'url(#'+island+')',82)+
        seq(12,j=>circle((j*47%217)-105,(j*31%87)-44,12+j%7,'#fffcc933',7))+
        seq(10,j=>g((j-5)*24,67-Math.abs(j-5)*5,tree('#366f4f','#a7ca5a'),.41+j%4*.12))+
        g(i%2?-107:106,60,seq(9,j=>rect(-11,j*6,22,5,j%2?'#be7047':'#c98c52'))+
          path('M-10-5V57M10-5V57','none','#925338',2))+
        (s.party?g(76,3,festival(),.87):'')+
        seq(11,j=>use(id+(j%3?'P':'L'),(j*67%253)-135,(j*49%120)-57,.65+j%4*.14))+
        path('M-166 -14l154 13 106 -52M-74 64L5 3L144 43','none','#bb9966',12)+
        seq(5,j=>g(-85+j*45,17*Math.sin(j*4)+4,building(colour(i+j),i+j,1+(i+j)%3),.7))+
        (water?landmark('harbour'):grove?landmark('grove'):building(colour(i),i,2+i%3)),mini?.67:tall?1.25:.99);
    }))+
    depth(4,seq(140,i=>circle(i*73%w,i*167%h,1+i%3,'#fff5ea88'))+
      seq(6,i=>g(i*w*.22-41,9+Math.cos(i*3.1)*14,
        circle(0,5,85,'#e1f3ff66',16)+circle(-19,-2,41,'#fff9df66',28)+circle(32,1,29,'#fff9df88',23),tall?1.19:.66)))+
    depth(5,seq(9,i=>g(i%2?w-30-i*7:24+i*10,(i*219)%h,
      circle(0,17,20,'#1637597f',5)+path('M-20 6H20L11 15H-14Z',red,ink)+path('M0 -19V4H-18Z',cream,ink)+path('M3 -16V4H15Z',gold,ink),.72+i%3*.13)));
  const district=tile(cx,cy+15,dx*5,dy*5,'#153548','#082942',5)+tile(cx,cy+8,dx*5,dy*5,'#c38c56')+
    tile(cx,cy,dx*5,dy*5,land,'#fcdf92',5)+tile(cx,cy,dx*3.05,dy*3.05,'#457644',cream,5)+
    tile(cx,cy,dx*2.95,dy*2.95,s.party?land:'#60ae63')+tile(cx,cy,dx*2.7,dy*2.7,s.party?'#fcf7cf58':'#91cc76')+
    seq(11,i=>{
      const a=(i-5)/2,xx=dx*(2.8-Math.abs(a)),yy=dy*(2.8-Math.abs(a));
      return path(`M${cx+dx*a} ${cy-yy}L${cx+xx} ${cy-dy*a}M${cx-dx*a} ${cy-yy}L${cx-xx} ${cy-dy*a}`,'none','#fcfcee66',2);
    })+
    circle(cx,cy,tall?139:192,'#5a59254a',tall?199:55)+circle(cx,cy,tall?123:168,'#fff1b05e',tall?175:46)+
    seq(48,i=>{
      const a=i*Math.PI/24,x=cx+(tall?157:209)*Math.cos(a),y=cy+(tall?193:57)*Math.sin(a);
      return g(x,y,circle(0,1,4,'#74563c55',2)+circle(0,-2,3,s.party?colour(i):i%4?cream:gold));
    });
  const members=s.crew??[];
  const bySeat=new Map(s.pawns.map(p=>[p.number,p]));
  const groups=Array.from({length:16},()=>[]);
  members.forEach(m=>groups[bySeat.get(m.number)?.pos??0].push(m));
  const placement=new Map(),plazas=new Set();
  let extras='';
  function placeTeam(i,x,y){
    const team=groups[i];
    const count=Math.min(team.length,10);
    for(let j=0;j<count;j++){
      const row=j>=6?1:0,n=row?count-6:Math.min(count,6);
      placement.set(team[j].number,[x+(j%6-(n-1)/2)*(tall?21:23),y+(row?(tall?25:18):(tall?-8:-8))*unit,(tall?.84:.80)]);
    }
    if(team.length<=10)return;
    // Overflow stays on numbered piers with a matching pennant for each tile.
    const corners=[0,1,2,3].filter(a=>!plazas.has(a)).map(a=>({a,x:a%2?w-148:148,y:a<2?(tall?237:141):h-(tall?237:153)}));
    const p=corners.sort((a,b)=>Math.hypot(a.x-x,a.y-y)-Math.hypot(b.x-x,b.y-y))[0];
    if(!p)return;
    plazas.add(p.a);
    const qty=team.length-10,cols=Math.min(10,qty),rows=Math.ceil(qty/cols),width=cols*23+15,height=rows*29+24;
    extras+=g(p.x,p.y,rect(-width/2,-height/2+6,width,height,'#714e42',9)+rect(-width/2,-height/2,width,height,'#e6b785',9)+
        seq(rows,j=>rect(4-width/2,j*29-height/2+10,width-8,28,'#c79069',4))+
        short(0,-height/2+4,'#'+i+'   '+team.length+' players',14,colour(i)));
    for(let j=0;j<qty;j++)placement.set(team[j+10].number,[p.x+(j%cols-(cols-1)/2)*23,p.y+Math.floor(j/cols)*29-height/2+35,.79]);
  }
  let structures='';
  const tiles=s.tiles.map((name,i)=>{
    const [x,y]=pos(i),owner=s.owners[i],shop=['Studio','Shop','Stage','Cafe','Hub','Tower'].includes(name);
    placeTeam(i,x,y);
    const accent=owner?'#89f3ac':name==='Red'?'#ff8c78':name==='Blue'?'#75dafa':name==='Perk'?'#e6aeff':gold;
    const title=owner?owner.slice(0,6):name==='Blue'?'+2':name==='Red'?'−1':name==='Star'?'★ 8':name==='Start'?'GO':name;
    const token=name==='Star'?crown(0,0,.8):name==='Perk'?jewel(0,0,accent,.86):shop?building(accent,i,1):
      name==='Start'?path('M-22 -7H1V-16L24 0L1 16V7H-22Z','#ed654e',ink):name==='Gate'?landmark('studio'):
      circle(0,5,27,'#773f5844',9)+circle(0,1,20,'#a56134')+circle(0,-3,19,'url(#'+coin+')')+circle(-6,-12,4,cream)+text(0,4,name==='Red'?'−':'+',23,'#9d5521');
    const market=s.markets?.[i],open=market?.shops.length;
    const ownerShop=market?.shops.find(o=>o.number===s.focus);
    const taken=groups[i].length>0;
    const side=x>cx?-1:1;
    const visible=taken&&(open||shop);
    const storefront=shop||open?borough(i,open?colour(market.shops[0].number):colour(i+3),open?market.tier:owner?3:1+(i%2),open):'';
    const model=storefront||token;
    const shopName=ownerShop?' · MY '+ownerShop.level:open?' · ×'+open:'';
    const sign='#'+i+' '+title+shopName;
    const shift=visible&&!tall?side*82:0;
    structures+=g(x+shift,y-3*unit-(visible&&tall?40:0),
      taken&&!visible?'':g(0,0,model,storefront?(visible?(tall?.47:.41):tall?.96:.72):name==='Gate'?.32:.8),unit)+
      short(x,y+dy*.65,sign,mini?11:sign.length>13?12:tall?16:14,ownerShop?gold:groups[i].length>10?colour(i):accent);
    return tile(x,y+6,dx,dy,'#886749',ink,2)+tile(x,y,dx,dy,accent,ink,2.4)+
      tile(x,y,dx*.94,dy*.94,'url(#'+tileset+')','#fffbea',2)+tile(x,y,dx*.81,dy*.81,accent+(s.party?'80':'33'))+
      tile(x,y,dx*.715,dy*.715,'none','#b9854663',1)+
      (i%4===0?tile(x,y,dx*.82,dy*.82,'none',cream,3):'');
  }).join('');
  const face=s.roll===1?[[0,0]]:s.roll===2?[[-19,0],[19,0]]:
    s.roll===3?[[-16,-8],[0,0],[16,8]]:[[-18,0],[0,-10],[18,0],[0,10]];
  const die=circle(3,12,50,'#3c753959',17)+
    path('M-41-16L0 6V42L-41 21Z','#ebbd90','#5a4e5c',2)+
    path('M0 6L41-16V21L0 42Z','#c79169','#5a4e5c',2)+
    tile(0,-16,41,22,'#fff7e2','#674c51',2)+
    seq(2,j=>circle(-30+j*19,3+j*17,3.6,'#633943',5))+
    seq(3,j=>circle(10+j*10,22-j*7,3.6,'#633943',5))+
    face.map(([x,y])=>circle(x,y-16,5.6,'#b9343b',4)).join('');
  const lane=n=>g((n-2)*91,0,rect(-40,-17,80,49,s.safe===n?'#89ffcb':red,12)+
    text(0,15,'Lane '+n,17,ink)+(s.safe===n?jewel(0,-42,'#75ffd9'):bob(path('M-33 -71H31V-60L14 -53V-43L24 -37H-21L-12 -45V-54L-33 -61Z','#adb2cb',ink,3))));
  const gardens=g(cx,cy,seq(16,i=>use(id+(i%3?'P':'L'),(tall?169:247)*Math.cos(i*Math.PI/8),(tall?200:57)*Math.sin(i*Math.PI/8),.55+i%3*.11)),unit);
  const centre=g(cx,cy,
    (s.dodge?[1,2,3].map(lane).join(''):'<g class="gm-drawn">'+
      g(0,-(tall?114:8),s.party?wheel():g(0,-8,die,1.37),tall?1.17:.87)+
      g(tall?-87:-111,tall?59:0,s.party?die:building('#db6052',1,3))+'</g>'+
      g(tall?74:111,tall?42:0,landmark(s.map),.53))+
    short(0,tall?222:81,s.dodge?'ANVIL ALLEY':s.bonus,17)+
    short(0,tall?260:111,s.party?'★ GATE · #6':'DEED 4  /  SHOP 2',14,gold),unit);
  const bot=s.pawns.find(p=>p.bot);
  const ai=bot?g(...pos(bot.pos),pawn(39,-9,red,.63)+text(39,-37,'CPU',12,ink)):'';
  const machines=stationPair(s,tall?[[cx-102,cy+157],[cx+102,cy+157]]:[[cx-211,cy+7],[cx+211,cy+7]],tall?1.20:unit);
  return world+depth(6,district+tiles+gardens)+centre+machines+structures+extras+ai+
    crowd(s,m=>placement.get(m.number)??[cx,cy,.7],water?'sailor':grove?'farmer':'worker')+operators(s,placement);
}
function raid(s){
  const scales=seq(3,j=>seq(7,i=>g(-95-22*i-(j%2?10:0),11+j*14+(i-2)*(i-2)*.8,
    path('M-12 -2Q0 2 12-2L0 11Z',i%2?'#6d3059':'#52244d','#ff8a6b83',1.2),.91)));
  const wing=path('M-60 15C-158-55-239-87-357-51Q-291-13-301 47Q-257 26-225 83Q-180 62-118 117Z',fieldId('ctRaid','membrane'),'#321733',5)+
    scales+path('M-58 23Q-188-58-347-51L-306-36Q-148-14-82 61Z','#5b2140','#241a3d',4)+
    path('M-68 20Q-169-47-343-50Q-206-72-68 20Z','#ffb174')+
    path('M-287-39L-314-83-278-61-267-39Z','#ffdc93','#4d2849',3)+
    path('M-295-45Q-280 7-301 47L-271 0Q-250 33-225 83Q-241 33-249-12Q-166 20-118 117L-167 1Z','#843252','#612346',2)+
    path('M-313-34L-284-11-293 19M-268-19L-244 3-234 37M-208 14L-153 64M-217 34L-173 58','none','#ff9361',3)+
    seq(5,i=>g(-289+i*34,-45+i*i*1.15,jewel(0,0,'#ffd06f',.39)))+
    path('M-259-39L-249-66-233-39Z','#f37857','#612346',2);
  const horns=path('M-75-15Q-140-2-176-99Q-170 13-94 26L-67 75L-17 19Z',fieldId('ctRaid','tusk'),'#391d35',5)+
    path('M-174-94Q-136 3-92-13L-102-2Q-149-6-174-94Z','#fff6ae')+
    seq(5,i=>path(`M${-104-i*12} ${9-i*i*2}l-6 7`,'none','#8f4455',2))+
    path('M-117-7L-139-63-93-27Z','#ed885d','#491936',3);
  const head=horns+
    path('M-36-42L-104-62-73 8-132-5-84 47-65 78-46 98 0 109V-50Z',fieldId('ctRaid','mask'),'#221d38',5)+
    path('M-69-51L-35-104 0-57-4-31Z','#843a62','#351939',4)+
    path('M-91-51L-3-39 0 22-53 6Z','#947e9c')+
    path('M-106 8L-73 23-48 55-56 69Z','#665882')+
    path('M-86-10L-7 10-47 35-75 25Z','#241533')+
    path('M-76 3L-12 22L-42 27Z','#fff188','#ff8743',5)+
    path('M-42 13L-36 22-41 27-45 20Z',ink)+
    path('M-51 40L-4 43-4 74-31 87Z','#2a213e')+
    seq(3,i=>path(`M${-53+i*15} 67l13 4-9 16Z`,'#ddbc92'))+
    path('M-42 71L-20 81-41 116Z','#fff6e3')+
    path('M-54 25L-87 54-65 57-39 41Z','#ac7297','#311e38')+
    seq(3,i=>path(`M${-53+i*9} ${-26-i*3}l7 0 13 21 -10 -4Z`,'#fff2c177'));
  const mirror=b=>b+'<g transform="scale(-1 1)">'+b+'</g>';
  const {w,h,portrait:tall}=frame(s),mini=!s.viewport,cx=w/2,id='ctRaid';
  const base=tall?918:mini?306:431,headY=tall?350:mini?86:138,zoom=tall?1.3:mini?.63:.98;
  const necklace=seq(5,i=>g(0,76+i*16,path('M-43 0L0 19 43 0 36-23 0-7-36-23Z',i%2?'#42244f':'#693d68','#23122d',3),1-i*.112));
  const giant=bob(g(cx,headY,mirror('<g><animateTransform attributeName="transform" type="rotate" values="-2;4;-2" dur="3.6s" repeatCount="indefinite"/>'+wing+'</g>')+
    necklace+mirror(head)+circle(0,-32,41,fieldId(id,'sun'))+jewel(0,-37,'#ff774e',1.35)+
    path('M-31 52Q0 45 31 52L20 66H-20Z','#bd7380',ink,4)+circle(-13,56,5,ink)+circle(13,56,5,ink),zoom));
  const pedestal=x=>w*(x+.5)/3;
  const mountain=i=>g(i*w/10-103,h*.53,path('M-96 100L0 -216L60 -123L109 -80L159 172Z','#612041')+
    path('M0 -216L76 15L59 -104L99 -80L55 -156Z','#913852')+path('M-63 -31L-10 -174L-31 -82L-13 -97Z','#dc5252'),tall?1.7:1);
  const stage=tinted(id,'#190e39','#e55b4b','#ffbb57')+
    '<defs>'+gradient(id+'membrane','#883e5a','#f07448')+gradient(id+'tusk','#fffcd5','#af5845')+
      gradient(id+'mask','#695975','#291332')+gradient(id+'altar','#987aa0','#372341')+
      gradient(id+'floor','#e14a34','#661c46')+gradient(id+'stone','#554461','#241f41')+
      '<g id="ctCrag">'+path('M-38 37L-26 -55L7 -112L26 -33L43 51L0 83Z','#2a1c42')+
      path('M-26 -55L7 -112L-4 -24L-17 41Z','#674461')+path('M7 -112L26 -33L12 -24Z','#ff724c')+'</g></defs>'+
    depth(1,rect(0,0,w,h,fieldId(id,'base'))+circle(cx,h*.21,cx*.9,fieldId(id,'sun'),h*.38)+circle(cx,h*.25,127,'#ffc16955'))+
    depth(2,seq(24,i=>g(cx,h*.24,'<g transform="rotate('+i*15+')">'+path('M0 0L-18 -480H19Z','#ffb67418')+'</g>'))+
      seq(14,mountain)+seq(40,i=>g((i*67)%w,h*.43,rect(-11,-(i*13%112),22,120,'#361735')+
      seq(3,j=>rect(-7+j*6,-(i*13%112)+12,3,5,'#ff986354')))))+
    depth(3,rect(0,h*.52,w,h*.52,fieldId(id,'floor'))+seq(125,i=>path(`M${i*73%w} ${h*.52+i*49%(h*.48)}l12 4 17 -5 28 3`,'none',i%2?'#ffe271aa':'#ffb04bab',1+i%3))+
      seq(36,i=>use('ctCrag',w*i/35,h*.48+Math.cos(i*2.1)*h*.06,.6+i%6*.1)))+
    depth(4,seq(19,j=>g((j%2?w:0)+(j%2?-1:1)*(j*8%52),j*h/18,use('ctCrag',0,0,.72+j%5*.29))))+
    depth(5,seq(204,i=>circle(i*79%w,i*19%h,i%3+1,'#ffde87a8'))+
      seq(16,i=>g(w*i/16,h*.5,
        '<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;26 -188" dur="4s" begin="-'+(i*.69)+'s" repeatCount="indefinite"/>'+
        jewel(0,0,i%3?'#ffb376':'#ff5649',.25+i%4*.051))));
  const heroFooter=tall?1436:mini?410:612;
  const teams=[[],[],[]],spots=new Map();
  const assignments=new Map((s.defenders||[]).map(p=>[p.number,p.station]));
  (s.crew||[]).forEach((m,i)=>teams[assignments.get(m.number)??i%3].push(m));
  const minY=base+(tall?112:54);
  const islands=s.pillars.map((v,i)=>{
    const marked=i===s.target&&v&&s.hp;
    const x=pedestal(i),r=w/6-19,k=tall?1.23:mini?.74:1;
    const mates=teams[i];
    const rows=Math.ceil(mates.length/(tall?8:11));
    const size=tall?1.12:rows>4?.79:.95;
    const gap=tall?52:rows>4?30:38;
    const front=base+(tall?177:84),seats=tall?8:11;
    for(let j=0;j<mates.length;j++){
      const inRow=Math.min(seats,mates.length-seats*Math.floor(j/seats));
      const seat=(j%seats-(inRow-1)/2)*(tall?32:31);
      const y=Math.min(front,heroFooter-18-gap*(rows-1))+Math.floor(j/seats)*gap;
      spots.set(mates[j].number,[x+seat,y+12*Math.cos(seat/150),size]);
    }
    const b=marked?'#ffb556':'#ccb2e7',bright=marked?'#ff754d':'#61fff5';
    const label='#'+(i+1)+'   '+(!v?'FALLEN':(marked?'SLAM   ':'')+v+' / 4');
    return g(x,base,
      circle(0,6,r+5,'#321935',r*.39)+circle(0,-10,r,'#937798',r*.38)+circle(0,-10,r-10,fieldId(id,'stone'),r*.35)+
      seq(16,j=>g((r-24)*Math.cos(j*Math.PI/8),(r-24)*.32*Math.sin(j*Math.PI/8)-10,tile(0,0,6,4,b)))+
      (marked?path('M0 -215L-'+r+' 0H'+r+'Z','#ff84584a')+circle(0,-12,r*.76,'#ff704f88',r*.24):'')+
      seq(2,n=>g(n?93:-93,-12,
        circle(0,-2,23,'#23182f',9)+rect(-12,-43,24,38,'#65435e',3)+rect(-16,-49,32,10,b,2)+
        (v?circle(1,-58,27,fieldId(id,'sun'))+bob(jewel(0,-56,bright,.67)):''),k*.8))+
      g(0,-14,rect(-69,-25,138,29,'#82718e',6)+rect(-54,-38,108,22,'#5a4d70',5)+
        (v?rect(-37,-86,74,53,fieldId(id,'altar'))+seq(3,j=>rect(j*22-28,-83,11,42,'#462b51')+rect(j*22-23,-79,3,34,bright))+
          rect(-48,-93,96,17,'#b38ead',4)+rect(-55,-101,110,13,'#f0cfb0',4)+
          seq(4,j=>jewel(j*22-33,-87,j<v?bright:'#70335a',.4))+
          circle(0,-122,69,fieldId(id,'sun'))+bob(jewel(0,-130,bright,1.98)+path('M0-165L0-95 27-132Z','#fffdcb74')):use('ctCrag',0,-32,.44)),k)+
      short(0,23,label,tall?21:16,bright)
    );
  }).join('');
  const beam=s.hp?path(`M${cx} ${headY+93*zoom}Q${(cx+pedestal(s.target))/2} ${base+10} ${pedestal(s.target)} ${base-140*zoom}`,'none','#ff765591',12):'';
  const camp=rect(0,base+38,w,h-base,fieldId(id,'stone'))+seq(10,i=>path(`M0 ${base+66+i*52}H${w}`,'none','#1b142d88',3))+
    seq(170,i=>tile(i*97%w,base+60+(i*71)%(h-base-60),13,5,i%2?'#c28fa725':'#120f2b44'));
  const banner=tall?117:mini?41:75;
  const roots=seq(3,i=>g(pedestal(i),heroFooter-24,
    circle(0,0,149,'#120e3640',tall?185:49)+
    seq(24,j=>tile(137*Math.cos(j*Math.PI/12),(tall?175:43)*Math.sin(j*Math.PI/12),7,4,
      i===s.target?'#fa9a6c':'#ac80dc'))+
    seq(5,j=>g(j*58-112,tall?-175:24,
      '<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 -'+(tall?412:142)+'" begin="-'+j*.36+'s" dur="2.3s" repeatCount="indefinite"/>'+
      jewel(0,0,i===s.target?'#ffb26e':'#73c8fe',.35)))));
  return stage+camp+roots+beam+giant+islands+
    badge(tall?161:174,banner,'BOSS    '+s.hp+' / 28',236,red,20)+
    rect((tall?161:174)-111,banner+27,222,10,ink,4)+rect((tall?161:174)-111,banner+27,222*s.hp/28,10,red,5)+
    badge(w-169,banner,s.last?s.last.guards+'/'+s.last.needed+' guards  ·  −'+s.last.dealt:'Defend the crystals',256,gold,18)+
    (tall?short(cx,742,'PILLAR '+(s.target+1)+'   /   GUARD TOGETHER',23,gold):'')+
    stationPair(s,[[w*.115,tall?612:h*.32],[w*.885,tall?612:h*.32]],tall?1.45:zoom)+
    crowd(s,m=>spots.get(m.number)??[cx,minY,.8],'knight')+operators(s,spots);
}

function regiment(s){
  const flag=(x,y,c)=>g(x,y,rect(-3,-69,6,80,ink,2)+path('M0 -67L58 -58L41 -44L59 -24L0 -31Z',c,ink,3)+jewel(19,-48,'#fffbdd',.55));
  const troop=(x,y,c)=>g(x,y,circle(0,7,15,'#13182c4d',6)+
    path('M-7 0L-15 -31','none',ink,3)+path('M-17 -40L-20 -28L-11 -31Z','#e2d8c9',ink)+
    rect(-9,-16,20,23,ink,4)+circle(1,-21,11,ink)+circle(0,-23,9,'#e3e4df')+
    rect(-11,-23,24,5,ink,2)+path('M-8 -12H10V1L1 7L-8 2Z',c,ink)+rect(0,-10,3,11,'#fff7db'));
  const {w,h,portrait:tall}=frame(s),mini=!s.viewport,id='ctHill';
  const cx=w/2,base=tall?791:mini?224:339;
  const hills=[0,1,2].map(i=>[cx+(i-1)*w*.32,base+(i===1?-1:1)*(tall?126:mini?20:49)]);
  const pathAcross=`M-40 ${base-38}Q${cx*.4} ${base+(tall?400:143)} ${cx} ${base-48}T${w+40} ${base+19}`;
  const keep=(x,y,team)=>g(x,y,circle(0,10,49,'#27263255',16)+
    rect(-26,-23,52,31,'#8e7064',3)+rect(-21,-11,42,19,'#695659')+
    seq(2,i=>g(i?25:-25,5,rect(-13,-36,26,38,'#ab8a72',4)+rect(-16,-41,32,8,'#ead9ae',3)+
      path('M-18-41L0-67 18-41Z',team,'#53403d')+rect(-5,-24,10,17,'#644a4a',3)+
      rect(-2,-21,4,10,'#ffdf91',2)))+
    path('M-8 8V-8Q0-18 8-8V8Z','#352e38')+g(0,-20,flag(0,0,team),.62),tall?1.02:.81);
  const cart=side=>g(side*.29*w,0,
    seq(2,i=>g(i*30-15,0,circle(0,0,11,'#643c2d')+circle(0,0,8,'#d59e57')+
      path('M-6-5L6 5M6-5L-6 5','none','#603228',2)))+
    rect(-22,-13,44,7,'#a56f3f',2)+
    path('M-16-11L10-39 16-11','none','#563a25',4)+circle(10,-39,7,'#382e38'),tall?.89:.8);
  const scenery=tinted(id,'#306646','#264536','#c6da68')+pineDefs(id)+
    '<defs>'+gradient(id+'edge','#9e9761','#533f29')+gradient(id+'lawn','#cfd56b','#6d9a39')+
    `<pattern id="ctGrass" width="120" height="111" patternUnits="userSpaceOnUse">
      <path d="M2 8L60 42 19 32 87 69 71 67Z" fill="#fffad118"/>
      <path d="M28 86l4 7 3-10 2 12m46-62l4 8 6-13m-13 62l4 6 4-11" fill="none" stroke="#26463266" stroke-width="1.5"/>
      <ellipse cx="95" cy="55" rx="4" ry="1.6" fill="#fffabc9c"/>
      <ellipse cx="98" cy="60" rx="2" ry="1.5" fill="#fed686"/>
      <ellipse cx="100" cy="62" rx="3" ry="1.6" fill="#ffffc8"/>
    </pattern></defs>`+
    depth(1,rect(0,0,w,h,fieldId(id,'base'))+circle(cx,base,cx,fieldId(id,'sun'),base*.96))+
    depth(2,seq(88,i=>circle(i*173%w,i*227%h,44+i%61,i%2?'#d8d87e24':'#283d2425',33+i%46))+
      seq(350,i=>circle(i*141%w,i*129%h,2+i%6,'#ffe79566',2)))+
    rect(0,0,w,h,'url(#ctGrass)')+
    depth(3,path(pathAcross,'none','#536847',66)+path(pathAcross,'none','#a0c0a2',52)+
      path(pathAcross,'none','#286786',43)+path(pathAcross,'none','#45a9b6',30)+
      `<path d="${pathAcross}" fill="none" stroke="#b9f8eb" stroke-width="3" stroke-dasharray="12 16 7 26">
        <animate attributeName="stroke-dashoffset" from="0" to="-61" dur="4s" repeatCount="indefinite"/></path>`+
      path(`M${cx-106} 0Q${cx+31} ${base} ${cx+92} ${h}`,'none','#c5ad79',21)+
      seq(9,i=>rect(cx-40,base-88+i*11,84,9,i%2?'#b78758':'#946140')))+
    depth(4,seq(54,i=>use(id+(i%2?'P':'L'),i%2?w-(i*73%90):i*57%95,i*91%h,.7+i%4*.22))+
      seq(67,i=>use(id+'P',i*123%w,i%2?h-i*71%95:i*69%117,.5+i%6*.13)))+
    depth(5,seq(115,i=>circle(i*47%w,i*37%h,3+i%9,'#ffeaba40',3))+
      seq(28,i=>g(i%2?w-23:23,i*149%h,
        circle(0,3,31,'#161a2438',11)+circle(0,-3,19,'#24503a')+circle(-6,-9,12,'#508039')+
        circle(9,-2,12,'#35623a')+circle(-10,-15,4,'#d5f582')))+
      [0,1].map(n=>[-1,1].map(d=>keep(cx+w*.46*d,n?h-(tall?193:90):tall?185:113,n?red:blue)).join('')).join(''));
  const teams=[[],[]],bySeat=new Map((s.captains||[]).map(p=>[p.number,p]));
  for(const [i,m] of (s.crew||[]).entries()) teams[bySeat.get(m.number)?.team??i%2].push(m);
  const positions=new Map();
  const bases=teams.map((team,side)=>{
    const c=side?red:blue,home=side?h-(tall?243:mini?60:110):tall?236:mini?65:114;
    const banner=side?'EMBER':'LAKE';
    const dir=side?-1:1;
    const deployment=[[],[],[]];
    for(const [j,m] of team.entries())deployment[bySeat.get(m.number)?.lane??j%3].push(m);
    return g(cx,home,
      seq(2,j=>g((j?-1:1)*w*.33,-dir*28,
        seq(4,i=>g((i-1.5)*43,(i%2)*13,path('M-26 21L0 -17L26 21Z','#ecd3a6','#574138',2)+
          path('M-5 21L0 -14L19 21Z',c)+circle(-4,22,31,'#18254433',6)))+flag(0,3,c),mini?.65:.83))+
      (tall?'':cart(-1)+cart(1))+
      stationPair(s,[[-248,0],[248,0]],tall?1.15:mini?.72:1,side)+
      panel(-174,-29,348,49)+text(0,-6,banner+'   '+s.morale[side]+' / 8'+(s.cpu===side?' CPU  '+s.plan:''),18,c)+
      seq(8,i=>rect(-119+30*i,2,27,8,i<s.morale[side]?c:'#423e49',2)))+
      deployment.map((squad,i)=>{
        const [x,y]=hills[i],columns=tall?7:9,rows=Math.ceil(squad.length/columns);
        const size=tall?1.05:rows>2?.77:.9;
        const origin=side?Math.min(h-126,y+(tall?214:99)):Math.max(135,y-(tall?178:65));
        for(const [j,m] of squad.entries()){
          const row=Math.floor(j/columns),n=Math.min(columns,squad.length-row*columns);
          const py=origin-dir*row*(tall?44:31);
          positions.set(m.number,[x+(j%columns-(n-1)/2)*(tall?31:29),py,size]);
        }
        const rush=(s.last[side]||[]).some(n=>n===i||n===3);
        const rank=seq(8,j=>troop((j%4-1.5)*30,Math.floor(j/4)*28,c));
        const arms=s.last[side]?.includes(4)?seq(3,j=>g((side?1:-1)*(52+j*21),0,
          '<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 '+dir*107+'" begin="-'+j*.4+'s" dur="1.75s" repeatCount="indefinite"/>'+
          path('M0 0v'+dir*26,'none','#fff6c2',2)+circle(0,dir*26,5,red))):'';
        const march=rush?'<animateTransform attributeName="transform" type="translate" additive="sum" values="0 0;0 '+dir*12+';0 0" dur="1.4s" repeatCount="indefinite"/>':'';
        return g(x+(side?1:-1)*(tall?65:112),y-dir*(tall?64:19),march+rank+arms,tall?.93:rush?.74:.65);
      }).join('');
  }).join('');
  const grounds=s.hills.map((n,i)=>{
    const [x,y]=hills[i],c=n>0?blue:n<0?red:cream;
    return g(x,y,circle(0,15,w*.145,'#29372d6f',73)+circle(0,9,w*.139,fieldId(id,'edge'),69)+
      seq(14,j=>{
        const a=j*Math.PI/13;
        return g(w*.131*Math.cos(a),11+60*Math.sin(a),path('M-12 1L-4-8 12-5 14 5 3 10-11 8Z',j%3?'#8e7751':'#c8b77e','#755c40',1));
      })+
      circle(0,-4,w*.134,'#567b39',65)+circle(0,-11,w*.131,fieldId(id,'lawn'),61)+circle(0,-11,w*.13,'url(#ctGrass)',60)+
      seq(21,j=>{
        const a=Math.PI+j*Math.PI/20;
        return g(w*.116*Math.cos(a),57*Math.sin(a)-4,path('M-3 7V-10L0-15 3-10V8Z','#d9a161','#785238',1.4));
      })+
      flag(-12,-12,Math.abs(n)===3?c:cream)+short(0,9,['WEST','CENTRE','EAST'][i]+' '+(n>0?'+':'')+n,tall?21:16,c)+
      rect(-86,21,172,9,ink,5)+circle(26*n,25,7,c)+
      (s.objects?.[0].lanes[i]?.some(Boolean)?short(0,51,'DRUMS '+s.objects[0].lanes[i].join(' / '),13):''));
  }).join('');
  return scenery+grounds+bases+crowd(s,m=>positions.get(m.number)??[cx,base,.86],'roman')+operators(s,positions);
}

function retro(s){
  if(typeof document==='undefined')return rect(0,0,1200,440,ink);
  const image=document.createElement('canvas');
  const {w,h}=frame(s);
  image.width=w;image.height=h;
  drawSurvival(image,s,0);
  return '<image width="'+w+'" height="'+h+'" href="'+image.toDataURL()+'"/>';
}
export const scenes={party:board,estate:board,raid,regiment,horde:retro,arena:retro};
