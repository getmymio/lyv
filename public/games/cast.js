import {html} from '../ui.js';

// A seat number belongs to the current round. Do not derive it from chat IDs,
// ranking, a viewer's private order or their position in the activity feed.
const jackets=['#41d9c9','#ef806a','#99c668','#ba93fc','#ffc456','#74bffa','#fc9ed0','#edaf81'];
const faces=['#ffc48f','#ab6041','#edac76','#ffd6af','#cb8353'];
const hats={
  farmer:'<path d="M-8-23Q-7-34 0-33Q8-33 8-23" fill="#ebaf54"/><path d="M-8-26H8V-23H-8" stroke="none" fill="currentColor"/><ellipse cy="-23" rx="12" ry="2" fill="#ffe295"/>',
  sailor:'<path d="M-8-23L-10-29Q0-33 10-29L8-23Z" fill="#fff7df"/><path d="M-7-25H7" stroke="#5183b3" stroke-width="2"/>',
  roman:'<path d="M-4-27Q-7-37 3-35L8-32L4-29Z" fill="#fa6553"/><path d="M-9-21Q-10-30 0-30T9-21H3L0-18L-3-21Z" fill="#f3c167"/>',
  chef:'<path d="M-8-23L-8-26C-15-28-10-35-5-33C-3-38 3-38 5-33C11-35 15-28 8-26V-23Z" fill="#fffbdf"/>',
  knight:'<path d="M-9-16V-23C-8-33 8-33 9-23V-16H6V-21H-6V-16Z" fill="#b5cce1"/><path d="M0-29V-22" stroke="#efffff" stroke-width="2"/>',
  worker:'<path d="M-9-22Q-9-30 0-30T9-23L11-22L9-21H-9Z" fill="currentColor"/><path d="M-6-26Q-3-29 1-28" fill="none" stroke="#fff9" stroke-width="2"/>'
};
export function badge(x,y,name,v) {
  const width=Math.min(146,Math.max(44,Array.from(name||'').length*8+18));
  x=Math.min(v.w-width/2-5,Math.max(width/2+5,x));
  y=Math.max(v.portrait?76:54,y);
  return `<g transform="translate(${x} ${y})"><rect x="${-width/2}" y="-13" width="${width}" height="21" rx="8" fill="#0e1d2bed" stroke="#ffeaa6"/><text fill="#fffce6" text-anchor="middle" y="2" font-family="Segoe UI,sans-serif" font-weight="700" font-size="13">${html(name)}</text></g>`;
}
export function crowd(s,position,theme='worker'){
  const members=s.crew||[];
  const figures=members.map((m,i)=>{
    const [x,y,k=1,hat=theme]=position(m,i,members.length);
    return {m,x,y,k,hat};
  }).sort((a,b)=>a.y-b.y);
  let focus='';
  return figures.map(({m,x,y,k,hat})=>{
    const n=m.number,lit=n===s.focus,color=jackets[(n*7)%jackets.length];
    const name=m.name||m.label||'#'+n;
    if(lit) focus=badge(x,y-48*k,name,s.viewport);
    return `<g data-player="${n}" transform="translate(${x} ${y}) scale(${k})" color="${color}">
      <title>${html(name)} · #${n}</title>
      <ellipse rx="13" ry="4.4" fill="#1720325a" stroke="${lit?'#ffef8b':m.ready?'#82ffcd':'none'}" stroke-width="2"/>
      <g class="gm-actor" style="animation-delay:-${n%23*.17}s" stroke="#292235" stroke-width="1.2" stroke-linejoin="round">
      <path d="M-4-5v4M4-5v4" stroke-width="5" stroke-linecap="round"/>
      <path d="M-6-13Q-11-13-10-7L-7-7V-2H7V-7L10-7Q11-13 6-13Z" fill="currentColor"/>
      <rect x="-8" y="-25" width="16" height="13" rx="6" fill="${faces[n%5]}"/>
      <path d="M-3-20v2M3-20v2" stroke-width="2" stroke-linecap="round"/>${hats[hat]||hats.worker}
      <text y="-3.6" text-anchor="middle" font-size="${n>99?7:9}" font-family="Segoe UI,sans-serif" font-weight="900" fill="#101b2d" stroke="none">${n}</text></g></g>`;
  }).join('')+focus;
}
