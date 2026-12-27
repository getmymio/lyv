import {rules,parseOrder,cardFor,saleQuote} from './cork-rules.mjs';
import {openLedger,enrol,settleBell,standings,ready,canReceive,canRecall,eligible} from './cork-ledger.mjs';

const roster=s=>[...s.ledger.stalls.values()];
const seat=(s,p)=>s.people.get(p?.key);
const closed=s=>s.service>rules.LAST_JOIN||s.ledger.stalls.size>=rules.SEATS;
const ticket=s=>s.ledger.ticketBase+s.service-1;
const remaining=s=>s.ledger.done?0:s.start==null?s.window:s.deadline-s.now;
const number=n=>String(n).padStart(2,'0');
const status=m=>m.closed?'closed':m.connected?'ready':'away';
const details=r=>(r.recipe.join(' + ')+' '+r.route+(r.cert?' cert':'')).trim();
const card=s=>cardFor(s.service,s.ledger.campaign);

function create({now=0,round='local',random=Math.random,campaign='europe',pace,ticketBase=41}={}){
  const ledger=openLedger({round,campaign,ticketBase,offset:Math.floor(random()*25)});
  return {now,random,start:null,deadline:null,service:1,ledger,orders:new Map(),people:new Map(),
    window:pace==='relaxed'?rules.RELAXED_MS:rules.WINDOW_MS,lastEvent:null,result:null};
}
function join(s,p,{returning}={}){
  if(seat(s,p)||s.ledger.done||!returning&&closed(s))return;
  const m=returning?s.ledger.stalls.get(returning.n):enrol(s.ledger,s.ledger.stalls.size+1);
  if(!m)return;
  s.start??=s.now;
  s.deadline??=s.now+s.window;
  m.connected=true;
  s.people.set(p.key,m);
}
function leave(s,key){
  const m=s.people.get(key);
  if(!m)return;
  s.people.delete(key);
  m.connected=false;
  s.orders.delete(m.n);
  for(const order of s.orders.values())if(order.intervention?.target===m.n)order.intervention=null;
}

function scoreView(s){
  let best=0;
  const byKey=new Map();
  for(const [key,m] of s.people){
    byKey.set(key,m.silver);
    if(eligible(m))best=Math.max(best,m.silver);
  }
  return {best,byKey};
}

function readOrder(s,text){
  return parseOrder(text,{service:s.service,ticket:ticket(s),campaign:s.ledger.campaign,elapsedMs:s.window-remaining(s)});
}
function issue(s,intent,m){
  if(s.ledger.done||m?.closed)return 'Stall closed.';
  if(!intent)return card(s)?'Try '+menu(s)[0].command+'.':'Check the current ticket with !help.';
  if(intent.kind==='sale'){
    if(intent.cert&&m&&!m.cert)return 'Inspection stamp spent.';
    return null;
  }
  if(!ready(m))return 'Join before offering a remedy.';
  const order=s.orders.get(m.n);
  switch(intent.kind){
    case 'mend': {
      if(!m.pearl)return 'Pearl spent.';
      if(m.n===intent.target&&s.ledger.stalls.size>1)return 'Mend a rival’s bottle.';
      if(!canReceive(s.ledger.stalls.get(intent.target)))return 'No repair due at '+number(intent.target)+'.';
      break;
    }
    case 'recall': if(!canRecall(m))return m.slips?'No recall due.':'No slips left.'; break;
    case 'pass': if(!order?.sale)return 'No sale queued.'; break;
    case 'cancel': if(!order?.intervention)return 'No remedy queued.'; break;
  }
  return null;
}
function parse(s,text,{player,returning}={}){
  const intent=readOrder(s,text);
  const m=seat(s,player)??s.ledger.stalls.get(returning?.n);
  return issue(s,intent,m)?null:text;
}
function orderError(s,text,p){
  const m=seat(s,p),error=issue(s,readOrder(s,text),m);
  if(m&&error){m.feedback=error;m.feedbackUntil=s.now+4000}
  return error;
}

function act(s,text,{player}){
  const intent=readOrder(s,text),m=seat(s,player);
  const error=issue(s,intent,m);
  if(error||!ready(m))return {error:error||'Join a stall first.'};
  const order=s.orders.get(m.n)??{};
  if(intent.kind==='sale')order.sale=intent;
  else if(intent.kind==='pass')order.sale=null;
  else if(intent.kind==='cancel')order.intervention=null;
  else{
    const target=intent.kind==='mend'?s.ledger.stalls.get(intent.target):m;
    order.intervention={...intent,receipt:target.warning.id,solo:s.ledger.stalls.size===1};
  }
  m.feedbackUntil=0;
  s.orders.set(m.n,order);
  return {};
}

const priority=['closed','warning','mend','recall','fine','regular','cert','sale','safe'];
function caption(e){
  const owner=number(e.n),dose=e.recipe.join(' + ')||'filter';
  switch(e.kind){
    case 'sale': return owner+' sold '+dose+' for '+e.delta+' silver.';
    case 'warning': return owner+' · '+(e.job==='Ring the bell'?'Hush silenced the bell.':e.effect+' blocked “'+e.job+'”.');
    case 'mend': return e.n===e.helper?owner+' spent a pearl and 2 silver.':
      number(e.helper)+' mended '+owner+'’s '+dose+' for 2 silver.';
    case 'recall': return owner+' recalled '+dose+' for 5 silver.';
    case 'fine': return owner+' fined 2 silver. Another citation closes the stall.';
    case 'closed': return owner+' lost the licence after two citations.';
    case 'regular': return 'A regular rescued '+owner+'’s bottle.';
    case 'cert': return 'Inspection saved '+owner+'’s shipment.';
    default: return owner+' · '+e.job+' went well.';
  }
}
function feature(s,events){
  if(!events.length)return;
  const group=priority.map(kind=>events.filter(e=>e.kind===kind)).find(rows=>rows.length);
  const stalls=s.ledger.stalls;
  // Rotate the spotlight. Between equally recent sellers, follow the
  // larger stake so the next job can pay off a story chat saw begin.
  const e=group.sort((a,b)=>stalls.get(a.n).featured-stalls.get(b.n).featured||
    (a.kind==='sale'?b.delta-a.delta:0))[0];
  stalls.get(e.n).featured=s.ledger.bell;
  // Receipt keys contain the private round. Only the ticket, stall and
  // resolved outcome are needed to deduplicate public cues.
  s.lastEvent={...e,id:[s.ledger.ticketBase+e.issue-1,e.n,e.kind].join('-'),count:group.length,at:s.now,text:caption(e)};
}

function ring(s){
  const before=roster(s).map(m=>m.silver);
  const events=[];
  do{
    const service=s.service;
    const assignment=service>1&&service<=rules.SALES+1?Math.floor(s.random()*3):null;
    events.push(...settleBell(s.ledger,{service,orders:s.orders,assignment}));
    s.orders.clear();
    if(!s.ledger.done)s.service++;
    // No one needs a full eleventh window unless the ninth order raised
    // a warning. Still draw the tenth job before announcing the winner.
  }while(!s.ledger.done&&s.service>rules.SALES&&!roster(s).some(m=>m.warning));
  feature(s,events);
  for(const m of roster(s)){
    const delta=m.silver-before[m.n-1];
    if(delta){m.lastAt=s.now;m.lastDelta=delta}
  }
  if(!s.ledger.done){
    s.deadline+=s.window;
    return events.length?s.lastEvent.text:'';
  }
  const result=standings(s.ledger);
  const winners=[...s.people].filter(([,m])=>result.winningSeats.includes(m.n)).map(([key])=>key);
  const label=result.winningSeats.length>4?result.winningSeats.length+' tied':result.winningSeats.map(number).join(' & ');
  s.result={...result,winners,note:[result.ending,label,result.score+' silver'].filter(Boolean).join(' · ')};
  return s.result.note;
}

function tick(s,{now}){
  if(s.ledger.done||!Number.isFinite(now)||now<=s.now)return null;
  if(s.start==null){s.now=now;return null}
  const before=Math.ceil(remaining(s)/1000);
  let note,changed=false;
  while(!s.ledger.done&&s.deadline<=now){
    s.now=s.deadline;
    note=ring(s);
    changed=true;
  }
  if(s.result)return {end:s.result.end,winners:s.result.winners,note:s.result.note};
  s.now=now;
  if(changed||before!==Math.ceil(remaining(s)/1000))return note?{note}:{};
  return null;
}

function menu(s,m){
  const c=card(s);
  if(!c||s.ledger.done)return [];
  const suffix=' '+ticket(s);
  const standard='!brew '+c.standard;
  const bold=c.bold.length===1?'!brew '+c.bold[0]+' back':'!blend '+c.bold.join(' ');
  const commands=[standard+(s.service===1?'':suffix),standard+' back'+suffix,bold+suffix];
  if(s.ledger.campaign==='undermine'&&s.service>=rules.FIRST_BLEND&&(m?.cert??true)){
    commands.push(standard+' back cert'+suffix,bold+' cert'+suffix);
  }
  if(s.ledger.campaign==='zaun'&&s.service===rules.FIRST_BLEND)commands.push('!filter upper'+suffix,'!filter lower'+suffix);
  return commands.map(command=>{
    const sale=readOrder(s,command);
    const offer=saleQuote(s.service,sale,m??{stamps:[],cert:true},s.ledger.campaign);
    return {command,price:offer.price,risk:sale.cert?0:offer.risks.length};
  });
}
const choice=({command,price,risk})=>({cmd:command,label:price+' silver · '+(risk?risk+'/3 risk':'safe')});
const mend=(n,t)=>({cmd:'!mend '+n+' '+t,label:'Spend a pearl on '+number(n)});
const recall=t=>({cmd:'!recall '+t,label:'Reserve a slip · costs 5'});

function playerChoices(s,p){
  const m=seat(s,p);
  if(!ready(m)||s.ledger.done)return [];
  const choices=menu(s,m).map(choice);
  const t=ticket(s),order=s.orders.get(m.n);
  if(canRecall(m))choices.push(recall(t));
  if(m.pearl){
    const targets=roster(s).filter(x=>canReceive(x)&&(x!==m||s.ledger.stalls.size===1));
    for(const x of targets.slice(0,4))choices.push(mend(x.n,t));
  }
  if(order?.sale)choices.push({cmd:'!pass '+t,label:'Withdraw this sale'});
  if(order?.intervention)choices.push({cmd:'!cancel '+t,label:'Withdraw this remedy'});
  return [...choices,{cmd:'!me',label:'Find my stall'},{cmd:'!help',label:'Show commands'}];
}
function next(s,p){
  const m=seat(s,p);
  if(!ready(m)||s.ledger.done)return null;
  const choices=playerChoices(s,p);
  const mend=choices.find(c=>c.cmd.startsWith('!mend'));
  const recall=choices.find(c=>c.cmd.startsWith('!recall'));
  const aid=s.ledger.stalls.size===1?mend??recall:recall??mend;
  if(aid&&!s.orders.get(m.n)?.intervention)return aid;
  if(!card(s))return null;
  return choices[m.stamps.includes(s.service)?0:m.n%3];
}
function query(s,p,text){
  if(text==='!help')return view(s).help;
  if(!['!me','!score'].includes(text))return null;
  const m=seat(s,p);
  if(!m)return 'Type !join to claim a stall.';
  if(text==='!me')m.markedUntil=s.now+rules.MARK_MS;
  return '#'+number(m.n)+' · '+m.silver+' silver · '+(m.closed?'Closed':m.citations+'/2 citations');
}
function member(s,p){
  const m=seat(s,p);
  return {role:m.closed?'Shuttered':'Brewer',detail:'Stall '+number(m.n)+' · '+m.silver+' silver',level:m.receipts.length+1};
}
function stats(s,p){
  const m=seat(s,p),order=s.orders.get(m.n);
  const latest=m.receipts.at(-1),warning=m.warning;
  const personal={
    Stall:number(m.n),Purse:m.silver+' silver','Queued dose':order?.sale?details(order.sale):'None',
    Remedy:order?.intervention?(order.intervention.kind==='recall'?'Recall':'Mend '+number(order.intervention.target)):'None',
    'Last receipt':latest?details(latest)+' · '+latest.price+' · '+latest.status:'None',
    Liability:warning?details(warning)+' · '+warning.job:latest?.status==='travelling'&&latest.risks.length?'Return pending':'None',
    'Warning deadline':warning?'Ticket '+ticket(s)+' · '+Math.ceil(remaining(s)/1000)+'s':null,
    'Recall slips':m.slips,Pearl:m.pearl,'Mends received':m.received,'Fees earned':m.fees,
    Commissions:m.stamps.join(' & '),Citations:m.citations+'/2',
    Inspection:s.ledger.campaign==='undermine'?(m.cert?'Available from service 6':'Spent'):null,
    Regular:s.ledger.campaign==='zaun'?(m.regular?'On call':'None'):null,
    'Next step':next(s,p)?.cmd,Ending:s.result?.ending,
  };
  for(const r of m.receipts.toReversed()){
    const helper=r.helper&&r.helper!==m.n?' by '+number(r.helper):'';
    personal['Bottle '+r.ticket]=details(r)+' · '+r.status+helper+' · '+(r.price-r.cost)+' silver';
  }
  if(s.ledger.done&&m.citations&&!m.closed)personal['Closing deduction']='−'+rules.STAIN+' silver';
  return {personal,shared:{Service:s.service>rules.SALES?'Closing':s.service+'/10',Ticket:ticket(s),
    Stalls:s.ledger.stalls.size,Goal:s.ledger.stalls.size>1?'Most silver':'55 silver'}};
}

// Only settled amounts belong on the broadcast. Never send the receipt log
// or a maker's active recipe to either output.
function closingReport(s){
  if(s.ledger.done){
    const stalls=roster(s),sales=stalls.flatMap(m=>m.receipts);
    const count=status=>sales.filter(r=>r.status===status).length;
    return {leader:null,tally:{sold:sales.length,mended:count('mend'),recalled:count('recall'),
      closed:stalls.filter(m=>m.closed).length}};
  }
  if(s.service<=rules.LAST_JOIN)return {leader:null};
  const licensed=roster(s).filter(eligible);
  if(!licensed.length)return {leader:null};
  const silver=Math.max(...licensed.map(m=>m.silver));
  const leaders=licensed.filter(m=>m.silver===silver);
  const pending=licensed.reduce((n,m)=>n+Number(!!m.warning)+m.receipts.filter(r=>r.status==='travelling'&&r.risks.length>0&&!r.cert).length,0);
  return {leader:{number:leaders.length===1?leaders[0].n:null,silver,tied:leaders.length,pending}};
}

function view(s){
  const {campaign,done}=s.ledger;
  const c=done?null:card(s);
  const t=ticket(s),remainingMs=remaining(s);
  const phase=done?'ended':s.start==null?'waiting':!c?'closing':remainingMs<=rules.DEPART_MS?'depart':'orders';
  const warnings=[],options=menu(s);
  const slots=roster(s).map(m=>{
    const {n,silver,citations,markedUntil,pearl,slips,lastAt,lastDelta,regular}=m;
    const order=s.orders.get(n),r=m.warning;
    const canMend=canReceive(m);
    if(r)warnings.push({n,recipe:[...r.recipe],job:r.job,effect:r.effect,guest:cardFor(r.issue,campaign).guest,
      canRecall:canRecall(m),canMend});
    return {n,silver,status:status(m),stamped:!!c&&m.stamps.includes(s.service),citations,markedUntil,pearl,slips,lastAt,lastDelta,
      regular,cert:m.cert&&s.service>=rules.FIRST_BLEND,saleQueued:!!order?.sale,interventionQueued:!!order?.intervention,
      warning:!!r,canMend,canRecall:canRecall(m),feedback:m.feedbackUntil>s.now?m.feedback:'',feedbackUntil:m.feedbackUntil??0};
  });
  const actions=[];
  const donors=slots.filter(m=>m.pearl&&m.status==='ready');
  for(const warning of warnings){
    warning.canMend&&=donors.some(m=>m.n!==warning.n||slots.length===1);
  }
  if(warnings.some(w=>w.canRecall))actions.push(recall(t));
  const target=warnings.find(w=>w.canMend);
  if(target)actions.push(mend(target.n,t));
  const scene={now:s.now,started:s.start!=null,realtime:true,elapsed:s.start==null?0:s.now-s.start,cork:{
    ...closingReport(s),transitMs:rules.DEPART_MS,
    // Reuse the public commission rotation for scenery. No extra gameplay
    // random draw or private order information reaches either browser.
    variation:s.ledger.offset,campaign,service:s.service,ticket:t,remainingMs,phase,closed:closed(s)||done,cardId:c?.id??0,guest:c?.guest??'',
    request:c?.request??'',standard:c?.standard??'',bold:[...c?.bold??[]],jobs:[...c?.jobs??[]],options,slots,warnings,
    lastEvent:s.lastEvent?{...s.lastEvent,recipe:[...s.lastEvent.recipe]}:null,
    winners:[...s.result?.winningSeats??[]],ending:s.result?.ending??'',
  }};
  const hint='!me finds your stall. Most silver wins. Solo needs 55. Two citations close your stall.';
  const choices=options.map(choice);
  const help='Ticket '+t+' · '+[...choices,...actions].map(x=>x.cmd).join(' / ')+'. '+hint;
  return {scene,seconds:0,choices,actions,hint,help,prompt:s.result?.note??(c?c.guest+' · '+c.request:'Final returns'),
    stats:['Ticket '+t,'Stalls '+slots.length,'Warnings '+warnings.length,Math.ceil(remainingMs/1000)+'s']};
}

export function corkBulletin(scene,end,seen){
  if(!scene.started)return null;
  const c=scene.cork;
  const id=end?'end':c.lastEvent?.id??'start';
  if(seen.has(id))return null;
  const warning=c.warnings.find(w=>w.canRecall||w.canMend);
  const remedy=warning?[warning.canRecall?'!recall '+c.ticket:'',warning.canMend?'!mend '+warning.n+' '+c.ticket:''].filter(Boolean).join(' or '):'';
  const text=end?c.ending+' · '+(c.winners.length?'Stalls '+c.winners.join(', '):'Night over.'):
    [c.lastEvent?.text??'The Crooked Cork',remedy,c.options[0]?.command,'!me finds your stall.'].filter(Boolean).join(' · ');
  return {id,text};
}

export const cork={
  realtime:true,individual:true,keepProgress:true,capacity:rules.SEATS,
  verbs:['brew','blend','recall','mend','pass','cancel','filter','me','help'],
  interactions:['!mend','!recall','!brew','!blend','!filter'],
  create,join,leave,closed,parse,act,tick,view,orderError,member,scoreView,query,next,stats,playerChoices,
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  canMove:(s,p)=>ready(seat(s,p)),
};
