import {rules,stamps,saleQuote,cardFor} from './cork-rules.mjs';

export function openLedger({round,offset,campaign='europe',ticketBase=41}){
  return {round,offset,campaign,ticketBase,stalls:new Map(),bell:0,done:false};
}
export function enrol(l,n){
  if(l.stalls.has(n))return l.stalls.get(n);
  if(l.done||!Number.isInteger(n)||n<1||n>rules.SEATS)return null;
  const m={n,stamps:stamps(n,l.offset),silver:0,fees:0,citations:0,received:0,pearl:rules.PEARLS,
    slips:rules.SLIPS,connected:true,closed:false,receipts:[],warning:null,cert:l.campaign==='undermine',regular:false,
    markedUntil:0,featured:0,lastAt:0,lastDelta:0};
  l.stalls.set(n,m);
  return m;
}

export const ready=m=>!!m?.connected&&!m.closed;
export const canRecall=m=>ready(m)&&!!m.warning&&m.slips>0&&m.silver>=rules.RECALL_COST;
export const canReceive=m=>ready(m)&&!!m.warning&&m.received<rules.REPAIR_LIMIT&&m.silver>=rules.FEE;

function current(intent,ticket){
  return intent?.ticket==null||intent.ticket===ticket?intent:null;
}

function winners(l,orders,ticket){
  const won=new Map(),size=l.stalls.size;
  // Freeze eligibility before applying any fine. The same merchant may both
  // give and receive, even if a second citation will close their shop.
  for(let i=0;i<size;i++){
    const n=1+(l.bell-1+i)%size;
    const offer=current(orders.get(n)?.intervention,ticket);
    if(offer?.kind!=='mend'||won.has(offer.target))continue;
    const donor=l.stalls.get(n),target=l.stalls.get(offer.target);
    if(!ready(donor)||!donor.pearl||!canReceive(target))continue;
    if(donor===target&&size>1&&!offer.solo)continue;
    if(offer.receipt&&offer.receipt!==target.warning.id)continue;
    won.set(target.n,donor);
  }
  return won;
}

function resolve(m,receipt,donor,offer){
  if(donor){
    donor.pearl--;
    m.received++;
    receipt.helper=donor.n;
    if(donor!==m){
      donor.silver+=rules.FEE;
      donor.fees+=rules.FEE;
    }
    receipt.cost=rules.FEE;
    receipt.status='mend';
  }else if(offer?.kind==='recall'&&canRecall(m)&&(!offer.receipt||offer.receipt===receipt.id)){
    m.slips--;
    receipt.cost=rules.RECALL_COST;
    receipt.status='recall';
  }else{
    m.citations++;
    m.closed=m.citations>=rules.STRIKES;
    receipt.cost=rules.FINE;
    receipt.status=m.closed?'closed':'fine';
  }
  m.silver-=receipt.cost;
  m.warning=null;
}

function issue(l,m,sale){
  const quote=saleQuote(l.bell,sale,m,l.campaign);
  if(!quote)return null;
  const ticket=l.ticketBase+l.bell-1;
  const record={id:[l.round,ticket,m.n].join('/'),ticket,issue:l.bell,recipe:[...sale.recipe],route:sale.route,
    cert:!!sale.cert,...quote,cost:0,helper:null,status:'travelling'};
  if(record.cert)m.cert=false;
  if(record.route==='lower')m.regular=true;
  m.silver+=record.price;
  m.receipts.push(record);
  return record;
}

function reveal(l,m,r,assignment){
  if(m.closed){r.status='void';return;}
  const card=cardFor(r.issue,l.campaign);
  r.job=card.jobs[assignment];
  r.effect=assignment===0?card.standard:card.bold[assignment-1]??card.bold[0];
  if(!r.risks.includes(assignment))r.status='safe';
  else if(r.cert)r.status='cert';
  else if(m.regular){
    m.regular=false;
    r.status='regular';
  }else{
    r.status='warning';
    m.warning=r;
  }
}

export function settleBell(l,{service,orders=new Map(),assignment}){
  if(l.done||service!==l.bell+1)return [];
  if(service>1&&service<=rules.SALES+1&&![0,1,2].includes(assignment))throw new RangeError('Missing guest assignment');
  l.bell=service;
  const roster=[...l.stalls.values()];
  const events=[];
  function emit(m,r,kind,delta){
    events.push({id:r.id+'/'+kind,kind,service,issue:r.issue,n:m.n,target:m.n,helper:r.helper,
      recipe:[...r.recipe],guest:cardFor(r.issue,l.campaign).guest,job:r.job??'',effect:r.effect??r.recipe[0]??'',delta});
  }
  const ticket=l.ticketBase+service-1;
  const won=winners(l,orders,ticket);
  for(const m of roster){
    const r=m.warning;
    if(!r)continue;
    resolve(m,r,won.get(m.n),current(orders.get(m.n)?.intervention,ticket));
    emit(m,r,r.status,-r.cost);
  }
  for(const m of roster){
    const sale=current(orders.get(m.n)?.sale,ticket);
    if(service<=rules.SALES&&ready(m)&&sale){
      const r=issue(l,m,sale);
      if(r)emit(m,r,'sale',r.price);
    }
  }
  for(const m of roster){
    const r=m.receipts.find(x=>x.issue===service-1);
    if(!r)continue;
    reveal(l,m,r,assignment);
    if(!m.closed)emit(m,r,r.status,0);
  }
  if(roster.every(m=>m.closed)||service>rules.SALES&&!roster.some(m=>m.warning)){
    l.done=true;
    for(const m of roster)if(!m.closed&&m.citations)m.silver-=rules.STAIN;
  }
  return events;
}

export const eligible=m=>ready(m)&&m.receipts.length>0;
export function standings(l){
  const rank=(a,b)=>b.silver-a.silver||a.citations-b.citations||b.fees-a.fees;
  const list=[...l.stalls.values()].filter(eligible).sort(rank);
  const score=list[0]?.silver??0;
  if(!l.done)return {end:null,winningSeats:[],score,ending:''};
  const solo=l.stalls.size===1;
  const ending=!list.length?'No warrant':!solo?'Royal warrant':score>=rules.MASTER?'Master':
    score>=rules.WARRANT?'Royal warrant':score>=rules.APPRENTICE?'Apprentice':'No warrant';
  const win=!!list.length&&(!solo||score>=rules.WARRANT);
  return {end:win?'won':'lost',winningSeats:win?list.filter(m=>!rank(m,list[0])).map(m=>m.n):[],score,ending};
}
