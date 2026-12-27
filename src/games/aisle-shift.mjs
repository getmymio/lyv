import {rules as r,batchSize,depts,parseOrder,routine} from './aisle-rules.mjs';
import {openLedger,addLot,credit,receipt,sell,move} from './aisle-ledger.mjs';
import {updateGate,pickBasket,routeAt,scanDuration} from './aisle-traffic.mjs';
import {signal,mark,openCase,caseText,inspect,expireCards,ticket,condition,resolveCard} from './aisle-cards.mjs';

const cover=parseOrder('!cover');
const names={dock:'Receiver',lift:'Driver',stock:'Porter',shelf:'Stocker',prep:'Assistant',till:'Cashier',bag:'Bagger',
  cover:'Relief',label:'Pricing',deal:'Pricing',watch:'Security',verify:'Security',count:'Auditor',trace:'Inspector',clear:'Safety'};
const homes=['t2','B','4','1','gate','A','cold','C','3','5','security','t1','E'];
const online=w=>w.connected&&!w.fired;
const active=(s,w)=>online(w)&&s.t<w.until;
const crew=s=>[...s.workers.values()];
const eligible=s=>crew(s).filter(online);
const current=s=>crew(s).filter(w=>active(s,w));

export function openShift({seed=0,stakes='crew',ticketBase=41,rate=1}={}){
  return {seed,stakes,ticketBase,rate,t:0,started:false,workers:new Map(),lanes:[],lots:[],book:openLedger(),
    requests:[],waiting:[],offers:new Map(),visited:new Set(),notices:[],carry:5,serial:0,lastEvent:null,
    pulse:0,blocked:false,openingBoost:0,census:[],ending:'',winners:[],lastGate:null,completed:0};
}
function census(s){
  const n=current(s).length,old=s.census.at(-1);
  if(old?.at===s.t)old.n=n;
  else if(old?.n!==n)s.census.push({at:s.t,n});
  while(s.census.length>1&&s.census[1].at<=s.t-r.smoothing)s.census.shift();
  return n;
}
function demand(s,n){
  if(s.t<=r.welcome)return n;
  let weight=0;
  const span=Math.min(s.t,r.smoothing);
  for(const [i,c] of s.census.entries())weight+=c.n*((s.census[i+1]?.at??s.t)-Math.max(c.at,s.t-span));
  return Math.min(n,Math.ceil(weight/span));
}
function lanes(s,count){
  const total=Math.ceil(count/r.laneSize);
  while(s.lanes.length<total){
    const id=s.lanes.length+1;
    s.lanes.push({id,bank:id%2?2:1,served:0,queue:[],mode:'oldest',fee:0});
  }
  for(const l of s.lanes){
    l.open=l.id<=total;
    if(!l.open&&l.queue.length)s.waiting.push(...l.queue.splice(0));
  }
}
function makeLot(s,dock,dept,at){
  const id=s.lots.length;
  const lot={id,dock,dept,at,state:'dock',units:addLot(s.book,id,dept),owners:{},readyAt:at+r.forecast};
  s.lots.push(lot);
  return lot;
}
export function employ(s,n){
  const old=s.workers.get(n);
  const zone=homes[(n-1)%homes.length];
  const w=old??{n,zone,from:zone,role:'Relief',startMs:s.t,dueMs:s.t,steps:0,marks:0,rescues:0,
    earned:new Set(),strikes:0,order:cover,renewed:-1,perk:''};
  s.started=true;
  w.connected=true;
  if(!w.fired)w.until=s.t+r.active;
  s.workers.set(n,w);
  if(!s.lots.length){
    const l=makeLot(s,'B','4',0);
    l.state='stocked';
    for(const u of l.units)u.where='shelf';
    for(let i=0;i<6;i++)s.requests.push({lot:0,dept:'4',qty:1,at:i<5?30000:50000,lead:i<5,id:'starter'+i});
  }
  lanes(s,census(s));
  signal(s,'Apron #'+n+' · '+(old?'Back on shift':'Clocked in'),'join',n);
  return w;
}
export function depart(s,n){
  const w=s.workers.get(n);
  if(!w)return;
  w.connected=false;w.rush=null;w.pending=null;w.special=null;w.order=cover;
  if(!s.pulse&&s.booking===n)s.booking=null;
  for(const l of s.lots)if(l.reserved===n&&!l.depart){l.reserved=null;l.long=false;}
  lanes(s,census(s));
}
function forecast(s,n){
  const amount=batchSize(s,demand(s,n),++s.pulse);
  for(let j=0;j<amount;j++){
    const i=s.lots.length-1;
    const l=makeLot(s,['B','A','C'][i%3],['4','1','3','5'][i%4],s.t);
    l.lead=j===0;
    const offsets=s.pulse===r.pulses?[34,40,46,50]:[38,44,50,56];
    let sizes=[1,1,1,3];
    if(!s.crowd&&s.t>=75000){
      s.crowd=s.seed%2?'School rush':'Bowls club';
      sizes=s.seed%2?[1,1,1,1,1,1]:[3,0,0,3];
    }
    sizes.forEach((qty,k)=>{
      if(qty)s.requests.push({lot:l.id,dept:l.dept,qty,id:l.id+'-'+k,at:s.t+1000*(offsets[Math.min(k,3)]+j%8)});
    });
    if(l.lead){
      s.lastGate=l;
      if(i===0&&s.booking){
        l.reserved=s.booking;l.long=true;
      }
      signal(s,'Dock '+l.dock+' → '+l.dept+' · 25s to dispatch');
    }
  }
}
export function canReserve(s,target,n){
  if(!s.pulse)return target==='4'&&(!s.booking||s.booking===n);
  return s.lots.some(x=>x.lead&&x.dept===target&&!x.depart&&(!x.reserved||x.reserved===n));
}
function reserve(s,w,target){
  if(!canReserve(s,target,w.n))return false;
  if(!s.pulse&&target==='4'){
    if(s.booking&&s.booking!==w.n)return false;
    s.booking=w.n;
    return true;
  }
  const l=s.lots.find(x=>x.lead&&x.dept===target&&!x.depart&&x.id&&(!x.reserved||x.reserved===w.n));
  if(!l)return false;
  l.reserved=w.n;l.long=true;
  return true;
}
function renewed(s,w){
  w.until=s.t+r.active;w.renewed=w.steps;w.pulse=s.pulse;
  lanes(s,census(s));
}
export function assign(s,n,o){
  const w=s.workers.get(n),fail=note=>({ok:false,note});
  if(!o||!w||!online(w)||s.ending)return fail('No active apron.');
  const {verb:v,target:d,mode}=o;
  let note='#'+n+' · ';
  if(v==='perk'){
    if(w.steps<r.perk||w.perk)return fail('Choose one perk after three completed jobs.');
    w.perk=d.toLowerCase();
    note+=d+' chosen';
  }else if(v==='rush'){
    if(w.rush||s.ticket?.id!==d)return fail('That rush ticket has closed.');
    w.rush={id:d,end:s.t+r.ticket};s.ticket=null;
    note+='Rush '+d+(w.strikes?' · Last warning':' · 25s');
  }else if(v==='drop'){
    if(w.rush?.id!==d)return fail('No matching rush ticket.');
    w.rush=null;w.fired=++w.strikes>=r.strikes;
    note+=w.fired?'Off shift':'One warning · next drop ends your shift';
    if(w.fired&&!eligible(s).length)finish(s);
  }else if(routine.includes(v)&&!(v==='stock'&&condition(s,o))){
    const solo=eligible(s).length===1;
    if(mode==='long'&&!reserve(s,w,d))return fail('No announced cage for that detour.');
    if(w.lastOrder===o.text&&w.renewed===w.steps&&w.pulse===s.pulse)return fail('Already on that job.');
    if(v==='till'&&solo){
      s.remote=mode??'oldest';
      if(d!=='1'&&mode==='express'&&s.t<30000&&!s.usedBoost){s.usedBoost=true;s.openingBoost=3;}
      note+='Self-checkout · '+s.remote;
    }else{
      const later=w.busy||w.rush||w.special;
      if(later)w.pending=o;
      else w.order=o;
      note+=(later?'Next · ':'')+o.text;
    }
  }else{
    const tx=condition(s,o);
    if(!tx||w.rush||crew(s).some(a=>a.special?.key===tx.key||a.busy?.key===tx.key))return fail('Already covered or resolved.');
    if(w.busy)w.special={...tx,order:o};
    else start(s,w,v,v==='verify'?'security':d,r.fix,{...tx,order:o});
    w.pending=null;
    note+=o.text;
  }
  w.lastOrder=o.text;
  if(!w.fired)renewed(s,w);
  if(!s.ending)signal(s,note,w.fired?'danger':'move',n);
  return {ok:true,note};
}
function start(s,w,verb,zone,ms,job){
  w.from=w.zone;w.zone=zone;w.startMs=s.t;w.dueMs=s.t+ms;
  w.role=names[verb];w.busy={...job,verb};
}
function work(s,w,l,kind){
  const at=l.dock;
  if(kind==='stock'){
    l.depart=s.t;
    l.wheels=w.perk==='wheels';l.state='moving';l.owners.stock=w.n;
    start(s,w,'stock',l.lead?'gate':l.dept,r.wait+r.long,{lot:l.id});
    commitPath(s,l,w);
    return;
  }
  const checked=kind==='dock'&&w.order.mode==='check';
  const duration=kind==='dock'?checked?r.check:r.receive:kind==='lift'?r.lift:kind==='prep'?r.prep:r.shelf;
  if(kind==='prep')l.prepping=true;
  else {l.inUse=true;l.owners[kind]=w.n;}
  const speed=l.prepared&&(kind==='dock'||kind==='shelf');
  if(speed)l.prepared=false;
  start(s,w,kind,kind==='shelf'||kind==='prep'?l.dept:at,duration-(speed?r.prepSave:0),{lot:l.id,checked});
}
function commitPath(s,l,w){
  if(l.trip)return;
  const path=routeAt(l,l.lead&&s.blocked,s.t);
  if(!path)return;
  l.trip=path;w.dueMs=path.arrival;
  if(l.lead){
    s.lastGate=l;
    if(path.route==='short'&&path.start>l.depart){
      const cashier=s.lanes[0]?.lastClerk;
      if(cashier){
        mark(s,cashier,'gate'+l.id,2);mark(s,w.n,'gate'+l.id,2);
        s.rescue='#'+cashier+' cleared the gate for #'+w.n;
        signal(s,s.rescue,'reward',w.n);
      }
    }
  }
}
function complete(s,w){
  const job=w.busy,l=s.lots[job.lot];
  w.busy=null;
  if(job.order)resolveCard(s,w,job.order,job);
  else if(l){
    if(job.verb==='prep'){l.prepping=false;l.prepared=true;}
    else{
      l.inUse=false;
      if(job.verb==='dock'){
        l.state='received';
        if(job.checked&&s.case?.lot===l&&s.case.cause==='short'){
          credit(s.book,s.case.unit);s.case=null;
          signal(s,'Short delivery · £2 credit','reward',w.n);
        }
      }
      if(job.verb==='lift')l.state='ready';
      if(job.verb==='stock')l.state='arrived';
      if(job.verb==='shelf'){
        const held=l.dept==='4'&&s.t-l.depart>r.cold;
        l.state=held?'held':'stocked';
        for(const u of l.units)move(u,'dock',l.state==='held'?'held':'shelf');
        if(held)signal(s,'Chilled stock held · !trace '+l.dock,'danger',w.n);
        else if(l.lead)signal(s,'#'+w.n+' restocked aisle '+l.dept,'reward',w.n);
      }
    }
    mark(s,w.n,job.verb+l.id);
  }
  if(!w.rush&&w.pending){w.order=w.pending;w.pending=null;}
}
function finishScans(s){
  for(const lane of s.lanes){
    const b=lane.scan;
    if(!b||b.end>s.t)continue;
    for(const u of b.units)sell(s.book,u,b.price);
    mark(s,b.clerk,'scan'+b.id);
    if(b.bagger)mark(s,b.bagger,'bag'+b.id);
    lane.served++;lane.lastClerk=b.clerk;
    lane.scan=null;
  }
}
function queueCustomers(s){
  const open=s.lanes.filter(l=>l.open);
  const count=l=>l.queue.length+Number(!!l.scan);
  for(const b of s.requests){
    if(b.at>s.t)continue;
    b.expires=b.at+r.patience;
    s.waiting.push(b);
  }
  s.requests=s.requests.filter(b=>b.at>s.t);
  const expired=b=>{
    if(b.expires>s.t)return false;
    for(const u of b.units??[])move(u,'basket','shelf');
    return true;
  };
  for(const l of open)l.queue=l.queue.filter(b=>!expired(b));
  s.waiting=s.waiting.filter(b=>{
    if(expired(b))return false;
    if(!open.length)return true;
    if(!b.units){
      if(s.notices.some(a=>a.kind==='food'&&a.restricted)&&b.dept==='4')return true;
      const units=[];
      for(const u of s.book.units){
        if(u.dept===b.dept&&u.where==='shelf')units.push(u);
        if(units.length===b.qty)break;
      }
      if(units.length<b.qty)return true;
      b.units=units;
      for(const u of units)u.where='basket';
    }
    const lane=b.lead?open[0]:open.reduce((a,c)=>count(a)<=count(c)?a:c);
    lane.queue.push(b);
    return false;
  });
  s.blocked=updateGate(s.blocked,s.lanes[0]?count(s.lanes[0]):0);
}
function startScans(s,free,alone){
  // Keep committed delivery workers available for their timed handoffs.
  const available=()=>free.filter(w=>!w.busy&&!w.special&&!s.lots.some(l=>l.reserved===w.n&&!l.depart));
  for(const l of s.lanes){
    if(!l.open||l.scan||!l.queue.length)continue;
    const queue=available();
    const clerk=queue.find(w=>w.order.verb==='till'&&w.order.target===String(l.bank))??
      queue.find(w=>w.order.verb==='till'&&!w.order.target)??
      (!alone?queue.find(w=>w.order.verb==='cover'):null);
    l.mode=clerk?.order.mode??(alone?s.remote:null)??'oldest';
    const b=pickBasket(l,l.mode);
    l.queue.splice(l.queue.indexOf(b),1);
    const bagger=b.qty===3&&clerk?queue.find(w=>w!==clerk&&w.order.verb==='till'):null;
    const boost=alone&&s.openingBoost>0&&b.lead;
    if(boost)s.openingBoost--;
    const restricted=s.notices.some(a=>a.kind==='price'&&a.target===b.dept&&a.restricted);
    const duration=scanDuration(b,clerk,bagger,boost,restricted);
    const deal=s.offers.get(b.dept);
    const price=deal&&!deal.fixed&&b.units.some(u=>u.lot===deal.lot)?r.deal:r.price;
    l.scan={...b,start:s.t,end:s.t+duration,clerk:clerk?.n,bagger:bagger?.n,price};
    if(clerk)start(s,clerk,'till','t'+l.bank,duration,{basket:b.id});
    if(bagger)start(s,bagger,'bag','t'+l.bank,duration,{basket:b.id});
  }
}
function distribute(s,workers){
  const free=workers.filter(w=>!w.busy).sort((a,b)=>a.steps-b.steps||a.dueMs-b.dueMs||a.n-b.n);
  for(const w of free){
    if(w.special){
      const job=w.special,v=job.order.verb;
      w.special=null;
      const zone=v==='verify'?'security':job.order.target;
      start(s,w,v,zone,r.fix,job);
    }
  }
  const loads=s.lots.filter(l=>!l.inUse&&['arrived','ready','received','dock'].includes(l.state));
  const jobs=[];
  for(const state of ['arrived','ready','received','dock']){
    for(const l of loads){
      if(l.state!==state||state==='ready'&&s.t<l.readyAt)continue;
      const verb={arrived:'shelf',ready:'stock',received:'lift',dock:'dock'}[state];
      const target=verb==='shelf'||verb==='stock'?l.dept:l.dock;
      const match=w=>!w.busy&&w.order.verb===(verb==='shelf'?'stock':verb)&&(!w.order.target||w.order.target===target);
      const reserved=verb==='stock'&&free.find(w=>!w.busy&&w.n===l.reserved);
      const specialized=free.find(w=>match(w)&&(verb!=='lift'||w.order.mode!=='cold'||l.dept==='4'));
      const w=reserved||specialized;
      if(w)work(s,w,l,verb);
      else jobs.push({l,verb});
    }
  }
  startScans(s,free,workers.length===1);
  for(const {l,verb} of jobs){
    const w=free.find(w=>!w.busy&&w.order.verb==='cover')??free.find(w=>!w.busy);
    if(!w)break;
    work(s,w,l,verb);
  }
  for(const l of loads){
    if(l.prepared||l.prepping||l.owners.prep||l.depart)continue;
    const w=free.find(w=>!w.busy);
    if(!w)break;
    l.owners.prep=w.n;
    work(s,w,l,'prep');
  }
  for(const w of free){
    if(w.busy)continue;
    const {verb,target}=w.order;
    const zone=verb==='till'?'t'+(target??(w.n%2?2:1)):target??w.zone;
    if(zone!==w.zone){w.from=w.zone;w.zone=zone;w.startMs=s.t;w.dueMs=s.t+2000;}
    w.role=names[verb];
  }
}
function finish(s){
  if(s.ending)return;
  const staff=eligible(s),bill=receipt(s.book,s.notices.length,staff.length);
  s.winners=bill.won?staff.filter(w=>w.steps).map(w=>w.n):[];
  s.ending=!staff.length?'No crew left':bill.requested<r.minimum*6?'Incomplete shift':
    s.notices.length?'Branch closed · unresolved notice':bill.profit<=0?'Branch closed · rent unpaid':
    bill.sold<bill.required?'Branch closed · '+(bill.required-bill.sold)+' sales short':'Open tomorrow!';
  s.champion=staff.filter(w=>w.marks).sort((a,b)=>b.marks-a.marks||a.lastMark-b.lastMark||a.n-b.n)[0]?.n;
  signal(s,s.ending,bill.won?'win':'loss');
}
function step(s){
  finishScans(s);
  for(const w of s.workers.values()){
    if(w.rush&&w.rush.end<=s.t){
      mark(s,w.n,w.rush.id,3);w.rush=null;
      if(!w.busy&&w.pending){w.order=w.pending;w.pending=null;}
    }
    if(w.busy&&w.dueMs<=s.t)complete(s,w);
  }
  const n=census(s);
  lanes(s,n);
  if(s.t>=r.shift){finish(s);return;}
  if(s.pulse<r.pulses&&s.t===r.welcome+s.pulse*r.pulse)forecast(s,n);
  if([90000,180000,270000].includes(s.t))ticket(s);
  if(s.t>=120000&&!s.investigated&&n){
    openCase(s);
    if(s.case)s.investigated=true;
  }
  expireCards(s);
  if([180000,255000,300000].includes(s.t)&&n)inspect(s,n);
  queueCustomers(s);
  for(const w of s.workers.values()){
    if(w.busy?.verb==='stock'&&!w.busy.order)commitPath(s,s.lots[w.busy.lot],w);
  }
  distribute(s,current(s));
}
// The loop only visits deadlines and branch seconds, never arbitrary poll times.
export function advance(s,toMs){
  if(!s.started||s.ending||toMs<=s.t)return false;
  const goal=Math.min(toMs,r.shift);
  let changed=false;
  while(s.t<goal){
    let next=(Math.floor(s.t/1000)+1)*1000;
    const earlier=t=>{if(t>s.t&&t<next)next=t;};
    for(const w of s.workers.values()){
      earlier(w.until);earlier(w.rush?.end);
      if(w.busy){
        earlier(w.dueMs);
        if(w.busy.verb==='stock'&&!w.busy.order)earlier(s.lots[w.busy.lot].depart+r.wait);
      }
    }
    for(const l of s.lanes)earlier(l.scan?.end);
    for(const d of s.offers.values())earlier(d.end);
    const delta=Math.min(goal,next)-s.t;
    for(const l of s.lanes)if(l.open||l.scan){
      l.fee+=delta;
      const pay=Math.floor(l.fee/1000)*1000;
      s.book.laneMs+=pay;l.fee-=pay;
    }
    s.t+=delta;
    if(s.t<next)break;
    step(s);changed=true;
  }
  return changed;
}
const clamp=x=>Math.max(0,Math.min(1,x));
export function advice(s){
  if(s.notices.length)return s.notices[0].command;
  if(s.case)return caseText(s).split(' · ')[1];
  if(s.stand)return '!clear E';
  const sign=[...s.offers.values()].find(d=>!d.fixed&&s.t>=d.end);
  if(sign)return '!label '+sign.dept;
  const held=s.lots.find(l=>l.state==='held');
  if(held)return '!trace '+held.dock;
  return '';
}
export function project(s){
  const workers=crew(s).map(w=>({
    n:w.n,zone:w.zone,from:w.from,startMs:w.startMs,dueMs:w.dueMs,role:w.role,
    job:w.busy?.verb??w.order.verb,resting:!active(s,w),fired:!!w.fired,connected:w.connected,
    marks:w.marks,perk:w.perk,strikes:w.strikes,carrying:w.busy?.verb==='stock'||w.busy?.verb==='shelf',
    warning:w.until-s.t<=15000,lotId:w.busy?.lot
  }));
  const tills=s.lanes.filter(l=>l.open||l.scan).map(l=>({
    id:l.id,bank:l.bank,waiting:l.queue.length+Number(!!l.scan),mode:l.mode,staffed:!!l.scan?.clerk,
    progress:l.scan?clamp((s.t-l.scan.start)/(l.scan.end-l.scan.start)):0,
    baskets:[...(l.scan?[l.scan.qty]:[]),...l.queue.slice(0,5).map(b=>b.qty)]
  }));
  const first=tills[0],waiting=first?.waiting??0;
  const l=s.lots.find(x=>x.lead&&x.depart&&(!x.trip||s.t<x.trip.arrival))??
    s.lots.find(x=>x.lead&&!x.depart)??s.lastGate,trip=l?.trip;
  const gate={blocked:s.blocked,waiting,needed:s.blocked?Math.max(0,waiting-r.open):0,
    protected:((s.lanes[0]?.served??0)+1)%r.protect===0&&!!first?.baskets.includes(3),
    mode:first?.mode??'oldest',etaMs:Math.max(0,(l?.readyAt??30000)-s.t),
    route:trip?(s.t<trip.arrival?trip.route:'idle'):l?.depart?'waiting':'forecast',
    progress:trip?clamp((s.t-trip.start)/(trip.arrival-trip.start)):0,lotId:l?.id??1,
    startMs:trip?.start??0,dueMs:trip?.arrival??0,
    dept:l?.dept??'4',dock:l?.dock??'B'};
  const shelfCounts=Object.fromEntries(depts.map(d=>[d,0]));
  for(const u of s.book.units)if(u.where==='shelf')shelfCounts[u.dept]++;
  const bays={A:0,B:0,C:0},lots=[];
  for(const x of s.lots){
    if(['stocked','discarded'].includes(x.state))continue;
    if(['dock','received','ready'].includes(x.state))bays[x.dock]++;
    lots.push({id:x.id,dock:x.dock,dept:x.dept,state:x.state});
  }
  const bill=receipt(s.book,s.notices.length,eligible(s).length);
  const closed=s.t>=r.intake||workers.length>=r.cap||!!s.ending;
  const tip=advice(s);
  const future=s.lots.find(x=>x.lead&&!x.depart&&!x.reserved);
  const route=!s.pulse&&!s.booking?'!stock 4 long':future?'!stock '+future.dept+' long':'!cover';
  const handlers=['!dock '+gate.dock+' check','!lift '+gate.dock+(gate.dept==='4'?' cold':''),'!stock '+gate.dept,'!cover'];
  const commands=[...new Set([closed?'!me':'!join',tip||'!till 2 express',
    s.ticket?'!rush '+s.ticket.id:route,handlers[Math.floor(s.t/18000)%handlers.length],'!me','!help'])];
  // A count reveals the cause. Never send hidden evidence to the broadcast.
  const audit=s.case?{dept:s.case.lot.dept,end:s.case.end,...(s.case.clue?{cause:s.case.cause}:{})}:null;
  const offers=[...s.offers.values()].filter(d=>!d.fixed).map(d=>({dept:d.dept,end:d.end}));
  const relief=crew(s).find(w=>w.rush);
  const coverage=relief?{n:relief.n,...relief.rush}:null;
  return {elapsedMs:s.t,remainingMs:r.shift-s.t,rate:s.rate,stakes:s.stakes,started:s.started,closed,
    audit,offers,display:s.stand||null,coverage,
    workers,tills,gate,shelfCounts,docks:bays,lots,receipt:bill,commands,
    incident:caseText(s)||tip||(s.ticket?'Rush cover · !rush '+s.ticket.id:''),
    notices:s.notices.map(n=>({...n})),lastEvent:s.lastEvent,ending:s.ending,winners:s.winners,
    champion:s.champion,rescue:s.rescue??'',rush:s.ticket?.id};
}
