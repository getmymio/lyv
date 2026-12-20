import {badge} from './cast.js';

const inks=['#82f6cd','#ff927e','#aabfff','#fff0bd'];
const center=(x,y,text,size,fill)=>`<text text-anchor="middle" font-family="Consolas,monospace" font-weight="700" font-size="${size}" fill="${fill}" x="${x}" y="${y}">${text}</text>`;
export function artists(s) {
  const {w,h,portrait:v}=s.viewport;
  let focus='';
  const occupied=new Set();
  const members=s.crew.map((m,i)=>{
    // Mirror the two banks by tile, even if players leave halfway through.
    const rank=m.number-1,j=rank%25,row=Math.floor(j/5);
    let slot=rank%50;
    if(occupied.has(slot))slot=(slot+25)%50;
    if(occupied.has(slot))slot=Array.from({length:50},(_,n)=>n).find(n=>!occupied.has(n))??i%50;
    occupied.add(slot);
    const x=v?124+slot%5*163:43+Math.floor(slot/25)*905+(slot%5)*57;
    const y=v?88+Math.floor(slot/25)*1152+Math.floor((slot%25)/5)*59:145+Math.floor((slot%25)/5)*94;
    const kit=s.kits?.[m.number],value=s.cells[j]||[0,1,-1][kit||0];
    const c=value===1?inks[0]:value===-1?inks[1]:inks[2];
    const label='ABCDE'[j%5]+(row+1);
    const shift=v?-41:0;
    if(s.focus===m.number)focus=badge(x,y-41,m.label,s.viewport);
    return `<g data-player="${m.number}" transform="translate(${x} ${y})">
      <path d="M0-46V46M-${v?83:29} 0H${v?83:29}" stroke="#355372" stroke-width="3"/>
      <rect x="${v?-74:-25}" y="${v?-26:-39}" width="${v?148:50}" height="${v?52:79}" rx="6" fill="#080f24" stroke="${value?c:'#445476'}" stroke-width="2"/>
      <rect x="${v?-69:-21}" y="${v?-21:-35}" width="${v?138:42}" height="${v?42:70}" rx="4" fill="#223253"/>
      <g transform="translate(${shift} ${v?0:-12})">
       <g class="gm-actor" style="animation-delay:-${m.number*.13}s">
        <path fill="${c}" d="M-9-17H9V-13H15V6H11V11H5V6H-5V11H-11V6H-15V-13H-9Z"/>
        <path fill="#0e1429" d="M-12-12H12V3H-12Z"/>
        ${center(0,0,m.number,14,c)}
       </g>
      </g>
      <g transform="translate(${v?22:0} ${v?0:21})">
        ${center(-8,5,label,v?21:13,'#f6f6e5')}
        <g transform="translate(${v?27:13} 0) scale(${v?1.45:.93})">
        <rect x="-7" y="-7" width="14" height="14" fill="${value===1?c:'#0a142d'}" stroke="${c}"/>
        ${value===-1?'<path d="M-5-5L5 5M-5 5L5-5" stroke="#ff927e" stroke-width="3"/>':''}
        </g>
      </g>
      ${kit?'<rect x="-4" y="'+(v?-25:-38)+'" width="8" height="4" fill="#fff0bd"/>':''}
    </g>`;
  }).join('');
  const owners=(s.authors||[]).map((n,i)=>{
    const k=v?1.88:1.34,x=w/2+(481+i%5*61-580)*k,y=h/2+(136+Math.floor(i/5)*61-218)*k;
    return n?center(x-15*k,y+19*k,n,11*k,s.cells[i]===1?'#0e1429':'#aabfff'):'';
  }).join('');
  return members+owners+focus;
}
