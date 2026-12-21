import {html} from '../ui.js';

// Both orientations use the same table geometry. All numbers are final combat
// totals. Only honors, MVP and the group of rows in view can change.
const gold='#ffdc8c',white='#fffaf0',pale='#bdd0d9';
const teams=['Ruby','Azure'],accent=['#ff8e83','#79d8ff'],tone=['#892e40','#155282'];
const columns=[210,253,296,375,458,528];
const label=(x,y,value,size,color=white,anchor='middle',weight=650,extra='')=>
  `<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${anchor}" font-weight="${weight}" ${extra}>${html(value)}</text>`;
const line=(x,y,w,color,opacity=1)=>`<path d="M${x} ${y}h${w}" stroke="${color}" opacity="${opacity}"/>`;
const diamond=(x,y,r,color)=>`<path d="M${x} ${y-r}l${r} ${r} -${r} ${r} -${r} -${r}Z" fill="${color}"/>`;
const roman='font-family="Georgia,serif" letter-spacing="1"';
const count=n=>n.toLocaleString('en-US');
function name(x,y,text,width,size,color){
  const chars=Array.from(text);
  const units=chars.reduce((n,c)=>n+(/[ilj1.]/.test(c)?.34:/[mwMW]|[^\x00-\x7F]/.test(c)?1:.66),0);
  const length=units*size>width?`textLength="${width}" lengthAdjust="spacingAndGlyphs"`:'';
  return label(x,y,text,size,color,'start',700,length);
}
function gem(team){
  return `<g transform="translate(27 25)">
    <path d="M-19 -12L0 -20 19 -12 15 7 0 21 -15 7Z" fill="#071826" stroke="${accent[team]}" stroke-width="1.6"/>
    <path d="M0 -15L11 -4 0 15 -11 -4Z" fill="${accent[team]}"/>
    <path d="M0 -15L11 -4H0Z" fill="#fff5da"/><path d="M-11 -4H0V15Z" fill="${tone[team]}"/>
    <path d="M0 -15V15L11 -4Z" fill="white" opacity=".23"/></g>`;
}
function crown(x,y,k=1){
  return `<g transform="translate(${x} ${y}) scale(${k})" fill="${gold}">
    <path d="M-16 -9L-8 -2 0 -13 8 -2 16 -9 12 7H-12ZM-12 9H12V12H-12Z"/>
    <path d="M-12 7L0 1 12 7Z" fill="#cc914a"/>${diamond(0,-1,3,'#704f20')}
    <circle cx="-16" cy="-10" r="2"/><circle cx="16" cy="-10" r="2"/><circle cy="-14" r="2"/></g>`;
}
function figures(row,y,total,mvp){
  const value=[row.kills,row.deaths,row.assists,count(row.damage),row.kda.toFixed(2),row.honors];
  return columns.map((x,i)=>label(x,y,value[i],(total?19:17)-(String(value[i]).length>6?3:0),
    i===5&&row.honors?gold:mvp?gold:total||i===0||i===4?white:pale,'middle',total||i===4?750:550)).join('');
}
function roster(results,team,x,y,k,slots){
  const rows=results.rows.filter(r=>r.team===team).slice(results.page*10,results.page*10+10);
  const color=accent[team],height=78+slots*38;
  let svg=`<g transform="translate(${x} ${y}) scale(${k})" data-result-team="${team}">
    <path d="M0 10L10 0H550L560 10V${height-8}l-8 8H8l-8 -8Z" fill="#061421" fill-opacity=".93" stroke="#78939f" stroke-opacity=".54"/>
    <path d="M0 10L10 0H550L560 10V50H0Z" fill="url(#result-team-${team})"/>
    ${line(10,0,540,color)}${line(0,50,560,color,.6)}${gem(team)}
    ${label(55,33,teams[team].toUpperCase(),21,white,'start',700,roman)}${figures(results.teams[team],32,true)}
    ${label(13,69,'#',13,pale,'start')}${label(45,69,'PLAYER',13,pale,'start',700,'letter-spacing="1.6"')}
    ${columns.map((x,i)=>label(x,69,['K','D','A','DAMAGE','KDA','HONOR'][i],13,i===5?gold:pale)).join('')}`;
  rows.forEach((r,i)=>{
    const mvp=r.n===results.mvp,base=78+i*38;
    svg+=`<g data-result-seat="${r.n}" ${r.bot?'':`data-nameplate="${r.n}"`} transform="translate(0 ${base})">
      <rect x="1" width="558" height="37" fill="${mvp?'url(#result-gold)':i%2?'#abc9e008':'#abc9e01a'}"/>
      <path d="M0 0v37" stroke="${mvp?gold:color}" stroke-width="${mvp?4:2}" opacity="${mvp?1:.58}"/>
      ${label(20,24,r.bot?'–':r.n,14,mvp?gold:color)}
      ${mvp?crown(51,19,.5):''}${name(mvp?66:43,25,r.label,mvp?117:140,17,mvp?gold:white)}
      ${figures(r,25,false,mvp)}</g>`;
  });
  if(!rows.length)svg+=label(280,113,'No more players',16,pale);
  return svg+line(9,height,542,color,.75)+'</g>';
}
function header(s,w,v,y){
  const r=s.results,m=r.rows.find(p=>p.n===r.mvp),win=teams[s.winner];
  const sec=Math.floor(s.elapsed/1000),time=Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
  const title=win?win.toUpperCase()+' VICTORY':s.winner===-1?'DRAW':'MATCH CLOSED';
  const color=win?accent[s.winner]:gold;
  const center=w/2,badge=center+64;
  return `<g transform="translate(0 ${y})">
    ${label(center-38,29,'THE LEAGUE OF CHATTERS   ·   '+time,v?17:14,pale,'end',650,'letter-spacing="2"')}
    ${label(center-38,73,title,v?38:41,color,'end',700,roman)}
    <path d="M${center} 6v78" stroke="${gold}" opacity=".56"/>${diamond(center,45,7,gold)}${diamond(center,45,4,'#774e2a')}
    ${m?`<g data-mvp="${m.n}">${crown(badge,46,1.38)}
      ${label(badge+39,22,r.left?'MVP LEADER':'MATCH MVP',v?17:14,gold,'start',750,'letter-spacing="2.5"')}
      ${name(badge+38,54,m.label,center-138,31,white)}
      ${label(badge+39,79,m.kda.toFixed(2)+' KDA   ·   '+m.honors+' honor'+(m.honors===1?'':'s')+'   ·   '+m.score.toFixed(2)+' pts',v?18:16,pale,'start',600)}</g>`:''}
  </g>`;
}
function footer(r,w,v,y){
  const mid=w/2,open=r.left>0;
  const pages=r.pages>1?'    ·    Page '+(r.page+1)+' / '+r.pages:'';
  return `<g transform="translate(0 ${y})">
    ${label(mid,30,open?'!honor @username   or   !honor #number     ·     '+r.left+'s':r.seconds?'HONORS CLOSED':'MATCH COMPLETE',v?27:22,gold,'middle',700,open?'':roman)}
    ${label(mid,v?65:57,'MVP score = KDA + 2 per honor'+pages,v?22:16,pale,'middle',550)}
    ${open?`<rect x="${mid-236}" y="${v?86:72}" width="472" height="3" fill="#9fbfd44a"/>
      <rect x="${mid-236}" y="${v?86:72}" width="${472*r.left/r.seconds}" height="3" fill="${gold}"/>`:''}
  </g>`;
}
export function leagueScoreboard({encounter:s,portrait:v,w,h}){
  const r=s.results,k=v?1.49:1,slots=Math.min(10,Math.max(1,...[0,1].map(t=>r.rows.filter(p=>p.team===t).length)));
  const height=(78+slots*38)*k,top=(h-(v?2*height+24:height))/2;
  const x=(w-560*k)/2;
  return `<g data-scoreboard="${r.left?'open':'final'}" font-family="Segoe UI,system-ui,sans-serif" style="font-variant-numeric:tabular-nums">
    <defs>
      ${tone.map((t,i)=>`<linearGradient id="result-team-${i}"><stop stop-color="${t}"/><stop offset="1" stop-color="${i?'#122d4d':'#482433'}"/></linearGradient>`).join('')}
      <linearGradient id="result-gold"><stop stop-color="#71512b"/><stop offset="1" stop-color="#332c22"/></linearGradient>
      <linearGradient id="result-bg" x2="0" y2="100%"><stop stop-color="#020b18" stop-opacity=".97"/><stop offset=".5" stop-color="#03121f" stop-opacity=".38"/><stop offset="1" stop-color="#020b18" stop-opacity=".97"/></linearGradient>
    </defs>
    <rect width="${w}" height="${h}" fill="url(#result-bg)"/>
    ${header(s,w,v,top-98)}
    ${roster(r,0,v?x:28,top,k,slots)}${roster(r,1,v?x:w-588,v?top+height+24:top,k,slots)}
    ${footer(r,w,v,h-top+6)}</g>`;
}
