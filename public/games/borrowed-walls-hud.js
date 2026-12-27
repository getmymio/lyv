import {houses,colors,cloth,title,clamp} from './borrowed-walls-layout.js';
const ink='#130f0cea',gold='#f0d29a',ivory='#fff4d4';
function pen(c,x,y,s,px,color=ivory,width=220,serif=false){
  c.textAlign='center';c.textBaseline='middle';
  c.font=serif?'bold '+px+'px Georgia,serif':'600 '+px+'px "Segoe UI",Arial,sans-serif';
  c.fillStyle=color;c.shadowColor='#0e0803';c.shadowBlur=4;c.shadowOffsetY=2;
  c.fillText(s,x,y,width);c.shadowBlur=0;c.shadowOffsetY=0;
}
function banner(c,x,y,w,h,tint=gold){
  const a=w/2,b=h/2;
  c.save();c.translate(x,y);c.beginPath();
  c.moveTo(-a,0);c.lineTo(9-a,-b);c.lineTo(a-9,-b);c.lineTo(a,0);c.lineTo(a-9,b);c.lineTo(9-a,b);c.closePath();
  c.fillStyle=ink;c.fill();c.strokeStyle=tint;c.lineWidth=1.3;c.stroke();c.restore();
}
// Crown counts at the top and local influence below each gate use the same
// heraldic order. Names remain visible without relying on the colours.
function placard(c,site,tall){
  const {lx:x,ly:y,leader,bribes,exposed}=site;
  const tone=colors[leader]||gold;
  const width=tall?364:304;
  banner(c,x,y,width,tall?77:65,tone);
  pen(c,x,y-(tall?17:14),title(site.id)+'   /   '+(leader?title(leader):'Contested'),tall?27:23,tone,width-36,true);
  for(const [i,h] of houses.entries()){
    pen(c,x+(i-1)*(tall?111:91),y+(tall?17:14),title(h)+' '+(site.influence?.[h]||0),tall?22:19,colors[h],tall?102:83);
  }
  if(bribes||exposed){
    banner(c,x,y-(tall?55:48),tall?232:188,30);
    pen(c,x,y-(tall?55:48),exposed?'Exposed':bribes+' paid',tall?21:18,exposed?'#ffd1ad':gold);
  }
}
export function riderTag(c,p,focus){
  const {x,y,seat:s,n,scale:k}=p;
  const team=colors[s.house],name=(s.label||'').slice(0,18);
  const full=focus||p.names&&!p.riding&&name&&name!=='#'+n;
  const v=full?n+' '+name:String(n);
  const px=focus?23:Math.round(clamp(k*17,14,20));
  const width=focus?192:full?Math.min(140,p.width-2):Math.max(24,px+11);
  const h=px+6,top=p.labelY??(y-60*k-h*.5-1);
  const left=clamp(p.labelX??x,width/2+3,(p.max||1920)-width/2-3);
  c.fillStyle=focus?gold:ink;c.fillRect(left-width/2,top-h/2,width,h);
  c.fillStyle=cloth[s.house];c.fillRect(left-width/2,top+h/2-3,width,3);
  pen(c,left,top-1,v,px,focus?'#170f08':team,width-5);
  if(s.pact&&!p.riding&&k>.74)pen(c,x,y+11,'↔ '+s.pact,15,gold,65);
}
export function drawHud(c,map,w,t,phase){
  const {width:W,height:H,tall}=map,X=W/2;
  for(const site of map.sites)placard(c,site,tall);
  const secs=Math.ceil(Math.max(0,w.duskAt-t)/1000);
  const ruler=w.winner&&title(w.winner);
  const y=tall?44:39;
  pen(c,tall?140:182,y,'Day '+w.day+' / 5',tall?33:34,ivory,230,true);
  for(const [i,house] of houses.entries()){
    const x=X+(i-1)*(tall?180:235);
    pen(c,x,y,title(house)+'  '+w.crowns[house],tall?32:35,colors[house],tall?170:205,true);
  }
  pen(c,tall?W-138:W-185,y,w.ending?'Final council':w.started?'Dusk in '+secs+'s':'Awaiting chat',tall?29:31,secs<=9?'#ffc18b':gold,tall?252:286,true);
  const barY=tall?80:75;
  c.fillStyle='#e0c59665';c.fillRect(36,barY,W-72,2);
  c.fillStyle=gold;c.fillRect(36,barY,(W-72)*clamp((w.duskAt-t)/42000),3);
  pen(c,X,barY+24,'Crowns',tall?21:19,gold);
  const base=H-(tall?171:117);
  const last=w.chronicle.at(-1);
  const recap=last&&t-(w.day-1)*42000<4200;
  const headline=recap?(last.winner?title(last.winner)+' wins the crown':'Split council. No crown'):w.card.title;
  const detail=recap?'Yesterday’s council   /   Day '+last.day:w.card.detail;
  pen(c,X,base,headline,tall?38:33,gold,W-100,true);
  pen(c,X,base+(tall?43:33),detail,tall?27:24,ivory,W-80);
  const foot=w.started?[...(!w.closed?['!join']:[]),...w.commands.filter(cmd=>cmd!=='!join'),'!me'].filter((a,i,l)=>l.indexOf(a)===i).slice(0,6):['!join   Claim your horse','!help   Orders'];
  const n=foot.length,span=Math.min((W-42)/n,tall?255:305);
  if(!w.ending)for(const [i,s] of foot.entries())pen(c,X+(i-(n-1)*.5)*span,H-(tall?53:35),s,tall?28:26,ivory,span-16);
  const pause=phase==='paused';
  if(pause||w.ending||!w.started){
    const y=H*(tall?.51:.66);
    const head=pause?'Council paused':!w.started?'The Empty Saddle':ruler?'House '+ruler+' takes the saddle':'A divided realm';
    const second=!w.started?'The duke is missing. Win the most estates at dusk.':
      ruler?w.crowns[w.winner]+' crowns    /    '+w.totals[w.winner]+' estates won across five days':w.reason;
    const mvp=w.seats.find(s=>s.n===w.mvp),shared=w.honours?.length>1;
    banner(c,X,y,Math.min(W-84,1030),mvp||shared?225:172);
    pen(c,X,y-(mvp||shared?53:26),head,tall?54:62,ivory,Math.min(W-172,942),true);
    pen(c,X,y+(mvp||shared?8:43),pause?'Waiting for the host':second,tall?26:25,gold,Math.min(W-180,941));
    if(shared)pen(c,X,y+65,'Top renown shared by '+w.honours.length+' envoys   /   '+w.honours.slice(0,5).map(n=>'#'+n).join('  ')+(w.honours.length>5?' …':''),27,ivory,W-160,true);
    if(mvp)pen(c,X,y+64,'Top envoy    '+(mvp.label||'#'+mvp.n)+'    /    '+mvp.points+' renown',tall?30:29,colors[mvp.house],W-180,true);
  }else{
    const mark=w.locator;
    const best=map.seats.reduce((lead,p)=>p.seat.points>(lead?.points||0)?p.seat:lead,null);
    const data=mark&&t<mark.until?w.seats.find(s=>s.n===mark.n):best;
    if(w.bid&&!(mark&&t<mark.until))pen(c,W-(tall?220:250),tall?139:102,
      'Council backs '+title(w.bid.house)+' at '+title(w.bid.site)+'  +'+w.bid.strength,22,colors[w.bid.house],409);
    if(data){
      const compact=tall?125:88;
      pen(c,tall?230:250,compact+14,(mark&&data.n===mark.n?'#'+data.n:'Top')+'   '+(data.label||'#'+data.n)+'   /   '+data.points+' renown',tall?23:22,ivory,tall?400:448);
      if(mark&&data.n===mark.n)pen(c,W-(tall?220:256),compact+14,title(data.house)+'   /   '+title(data.site)+'   /   '+data.coins+' coins',22,colors[data.house],420);
    }
  }
}
