import {crowd} from './cast.js';
import {html} from '../ui.js';

const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('');
const c=(x,y,r,f)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${f}"/>`;
const g=(x,y,body,k=1)=>`<g transform="translate(${x} ${y}) scale(${k})">${body}</g>`;
const use=(id,x,y,k)=>g(x,y,`<use href="#du-${id}"/>`,k);
const layer=(n,body)=>`<g data-depth="${n}">${body}</g>`;
const text=(x,y,str,col='#fff4cb',size=18)=>`<text x="${x}" y="${y}" text-anchor="middle" font-family="Segoe UI,sans-serif" font-size="${size}" font-weight="bold" fill="${col}">${html(str)}</text>`;
const panel=(x,y,msg,tint)=>g(x,y,`<rect x="${-msg.length*5.3-13}" y="-17" rx="8" width="${msg.length*10.6+26}" height="33" fill="#171120ed" stroke="#efb2518c"/>`+text(0,6,msg,tint,17));
const defs=`<defs>
  <radialGradient id="du-pool"><stop stop-color="#408798"/><stop offset=".66" stop-color="#25495d"/><stop offset="1" stop-color="#0f1526"/></radialGradient>
  <radialGradient id="du-soil"><stop stop-color="#96684a"/><stop offset=".74" stop-color="#684534"/><stop offset="1" stop-color="#301e28"/></radialGradient>
  <radialGradient id="du-torch"><stop stop-color="#fff08c"/><stop offset=".11" stop-color="#ffae45" stop-opacity=".79"/><stop offset=".44" stop-color="#ffa527" stop-opacity=".21"/><stop offset="1" stop-color="#f97915" stop-opacity="0"/></radialGradient>
  <pattern id="du-bricks" width="59" height="37" patternUnits="userSpaceOnUse">
   <path fill="#f7a86415" stroke="#1e142833" d="M1 2h34v15H1ZM37 2h21v15H37ZM1 19h15v16H1ZM18 19h40v16H18Z"/>
   <path stroke="#fff1b72b" d="M4 4h18M19 21h21M41 5h6M3 22h8"/>
  </pattern>
  <g id="du-stone"><path fill="#110f1f" d="M-24 6l4-20 28-6 18 9 1 23-8 7-37 1Z"/><path fill="#443853" d="M-23-2l7-15 27-2 13 6-3 23-31 4-10-3Z"/><path fill="#79617a" d="M-19-8l6-10 28 1 8 6-7 5-28 4Z"/><path fill="#b38b84" d="M-14-14l16-2 6 4-17 2Z"/><path fill="#292239" d="M-18-1l8 13-9-2ZM14-4l2 13-14 3Z"/></g>
  <g id="du-fire"><circle r="116" fill="url(#du-torch)"/><path fill="#311e27" d="M-7-3H8L3 24H-3Z"/><path fill="#ff783c" d="M-8 0L-14-14L-8-12L-2-35L7-17L11-21L10-4L5 0Z"/><path fill="#fff4a2" d="M-6 0L-3-16L2-10L5-17L6-3L3 0Z"/><path stroke="#ffd162" stroke-width="3" d="M-7 4H7M-4 11H4"/></g>
  <g id="du-vein"><ellipse rx="23" ry="9" fill="#211926a0"/>
    <path fill="#143043" d="M-19-3L-16-17L-6-21L12-22L19-10L16-1L2 5Z"/>
    <path fill="#16bbce" d="M-14-2L-22-25L-15-31L-3-8L-2-34L6-42L11-33L7-7L18-22L23-15L16-3Z"/>
    <path fill="#affaf4" d="M-14-5L-21-25L-16-29ZM0-12L0-32L6-39L4-30ZM11-5L17-20L20-15Z"/></g>
  <g id="du-gold"><ellipse rx="21" ry="7" fill="#20152199"/>
    ${seq(8,i=>g((i%3)*12-13,-Math.floor(i/3)*6,'<ellipse rx="8" ry="5" fill="#b65d17"/><ellipse cy="-3" rx="8" ry="4" fill="#ffcb47" stroke="#ffe987" stroke-width="1.6"/>'))}
    <path fill="#fff9bb" d="M0-33L3-24L11-22L3-19L0-12L-2-19L-9-22L-2-24Z"/></g>
  <g id="du-foe"><path d="M-5-14Q-27-39-32-15L-25-17L-22-9L-15-13L-7-4H7L15-13L22-9L25-17L32-15Q27-39 5-14Z" fill="#884480" stroke="#271734" stroke-width="3"/><path d="M-13-25L-2-18L14-26L12-6L0 4L-13-6Z" fill="#3c2349" stroke="#1f152e" stroke-width="3"/><path stroke="#ff8563" stroke-width="4" d="M-8-12L-3-10M9-12L4-10"/></g>
  <g id="du-bones"><path d="M-17-2l35-7m-32-1l31 11" stroke="#ebcc9a" stroke-width="5"/><path fill="#f6deba" stroke="#493541" d="M-6-4V-8Q-19-24 0-25Q17-25 7-9V-4Z"/>
  <path d="M-6-14h4m4 0h4" stroke="#281d29" stroke-width="5"/></g>
  <g id="du-box"><path fill="#522634" stroke="#261520" stroke-width="4" d="M-42 0V-47H42V0Z"/><path fill="#c66039" stroke="#ffa841" stroke-width="5" d="M-41-21V-43Q-41-57-27-57H30Q41-57 41-42V-21Z"/><path stroke="#ffc34e" stroke-width="5" d="M-29-56V0M29-56V0M-41-2H41"/><rect x="-9" y="-31" width="18" height="19" rx="4" fill="#ffda6d"/><circle cy="-21" r="4" fill="#703939"/></g>
</defs>`;

export function chamberLayout(v){
  const chambers= v?[[202,310],[700,325],[216,787],[690,807],[220,1253],[681,1284]]:
    [[201,180],[596,170],[999,188],[215,487],[618,489],[989,489]];
  const rw=v?190:166,rh=v?186:113;
  return {chambers,rw,rh};
}
export function caverns(s) {
  const {w,h,portrait:v}=s.viewport, counts=[1,2].map(n=>Object.values(s.kits).filter(k=>k===n).length);
  const {chambers,rw,rh}=chamberLayout(v);
  const halls=chambers.map(([x,y],i)=>g(x,y,`<rect x="${-rw}" y="${-rh}" width="${rw*2}" height="${rh*2}" rx="57" fill="url(#du-soil)"/>
    <rect x="${-rw}" y="${-rh}" width="${rw*2}" height="${rh*2}" rx="57" fill="url(#du-bricks)"/>`+
    seq(27,n=>g((n*179%(rw*2-36))-rw+16,(n*71%(rh*2-35))-rh+15,
      '<path d="M-4-1l6-3 8 4H-7Z" fill="#210e2259"/><path d="M-5-3h9" stroke="#ffd59044"/>'))+
    seq(2,j=>seq(8,k=>Math.abs(k-3.5)<1?'':use('stone',(k-3.5)*rw/4,(j?1:-1)*rh+4*Math.sin(k*i),.92+k%3*.1)))+
    seq(2,j=>seq(v?10:6,k=>Math.abs(k-(v?4.5:2.5))<1?'':use('stone',(j?1:-1)*rw+(k%3)*4,-rh+18+36*k,.9)))+
    use('fire',-rw+35,-rh+31,.77)+use('fire',rw-36,rh-46,.7))).join('');
  const links=chambers.slice(0,5).map(([x,y],i)=>{
    if((i+1)%(v?2:3)===0)return '';
    const [a,b]=chambers[i+1];
    return `M${x} ${y}L${a} ${b}`;
  }).join('')+seq(v?4:3,i=>`M${chambers[i].join(' ')}L${chambers[i+(v?2:3)].join(' ')}`);
  const stations=chambers.slice(0,5);
  const point=i=>{
    const [x,y]=stations[i%5],j=Math.floor(i/5);
    return v?[x+(j%3-1)*89+(j===9?84:0),y+Math.floor(j/3)*72-76]:
      [x+(j%4-1.5)*69+(j>7?68:0),y+Math.floor(j/4)*51-28];
  };
  const slots=seq(Math.max(10,s.crew.length),i=>{
    const [x,y]=point(i),kit=s.kits[s.crew[i]?.number];
    return use(kit===1?'gold':kit===2?'bones':i%2?'vein':'foe',x+15,y-6,v?.92:.72);
  });
  const [tx,ty]=chambers[5];
  return defs+layer(1,`<rect x="-15" y="-14" width="${w+35}" height="${h+36}" fill="url(#du-pool)"/>`+
    seq(v?420:234,i=>use('stone',i*281%w,i*149%h,.46+i%5*.19)))+
    layer(2,`<path d="${links}" stroke="#211524" stroke-width="94"/><path d="${links}" stroke="#7a5444" stroke-width="63"/><path d="${links}" stroke="#a77b54" stroke-dasharray="5 7" stroke-width="48"/>`+halls)+
    chambers.slice(0,5).map(([x,y],i)=>panel(x,y-rh+19,[s.vault,'Veins  '+counts[0]+'/'+s.quota,'Hunt  '+counts[1]+'/'+s.quota,s.hp+' hearts',s.gold+'g to bank'][i])).join('')+
    g(tx,ty,'<g class="gm-drawn">'+use('fire',0,-21,1.55)+'</g>'+`<g class="gm-drawn" data-pop="chest">${use('box',0,12,1.18)}</g>`+
      panel(0,-rh+19,s.trap)+panel(0,54,'+'+(s.reward)+'g · '+s.cost+' HP'))+
    slots+crowd(s,(m,i)=>{const [x,y]=point(i);return [x-14,y,v?1.14:.96]},'knight');
}
