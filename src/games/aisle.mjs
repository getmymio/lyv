import {openShift,employ,depart,advance,assign,project,advice,canReserve} from './aisle-shift.mjs';
import {parseOrder,routine,rules as r,verbs} from './aisle-rules.mjs';
import {condition} from './aisle-cards.mjs';

const money=p=>(p<0?'−':'')+'£'+(Math.abs(p)/100).toFixed(2);
const seat=(s,p)=>s.workers.get(s.people.get(p?.key));
const closed=s=>s.workers.size>=r.cap||s.t>=r.intake;
const choice=cmd=>({cmd,label:cmd.slice(1)});
function create({now=0,pace,random=Math.random,stakes,ticketBase}={}){
  return {...openShift({seed:Math.floor(random()*100000),rate:pace==='relaxed'?r.pace:1,stakes,ticketBase}),
    now,people:new Map(),origin:null};
}
function join(s,p,{returning}={}){
  s.origin??=s.now;
  const n=returning?.n??s.workers.size+1;
  employ(s,n);
  s.people.set(p.key,n);
}
function leave(s,key){
  const n=s.people.get(key);
  if(n)depart(s,n);
  s.people.delete(key);
}
function scoreView(s){
  const byKey=new Map();
  for(const [key,n] of s.people)byKey.set(key,s.workers.get(n).marks);
  return {best:Math.max(0,...byKey.values()),byKey};
}
function entryError(s,cmd,p,returning){
  const o=parseOrder(cmd);
  if(s.workers.get(returning?.n)?.fired)return 'Your shift has ended.';
  if(o?.mode==='long'&&!canReserve(s,o.target,returning?.n))return 'No matching detour available.';
  if(!o||!routine.includes(o.verb)&&!condition(s,o))return 'Type !join to take an apron.';
  return null;
}
function settle(s){
  const {receipt:b}=project(s);
  const winners=[...s.people].filter(([,n])=>s.winners.includes(n)).map(([key])=>key);
  return {end:b.won?'won':'lost',winners,note:s.ending+' · '+b.sold+'/'+b.requested+' sold · '+money(b.profit)};
}
function act(s,text,{player}){
  const result=assign(s,seat(s,player).n,parseOrder(text));
  if(!result.ok)return {error:result.note};
  return s.ending?settle(s):{note:result.note};
}
function tick(s,{now}){
  if(s.ending||now<=s.now)return null;
  s.now=now;
  if(s.origin===null)return null;
  const changed=advance(s,Math.floor((now-s.origin)*s.rate));
  if(s.ending)return settle(s);
  return changed?{}:null;
}

const hint='!join to work · !till 2 express clears baskets · !stock 4 long books a detour · !me finds your apron.';
function view(s){
  const a=project(s),b=a.receipt,lead=a.gate;
  const prompt=s.ending||a.incident||(!s.started?'Clock in for the Saturday shift':lead.blocked?
    'Till 2 · '+lead.needed+' baskets block the milk route':'Sell 75%, clear inspections and finish in profit.');
  const choices=['!stock 4','!till 2 express','!dock B check','!lift B','!cover'].map(choice);
  const actions=[...new Set([advice(s),'!till 1 big','!dock A','!stock 1','!lift B cold'].filter(Boolean))].map(choice);
  const help=[prompt,a.closed?'!me for your apron':'!join or type a job',
    '!dock B check · !lift B cold · !stock 4 · !till 2 express · !cover',
    'After three jobs use !perk scan, eye or wheels. Try !deal 4 on stocked shelves.',
    'Follow alerts with !count, !verify, !trace, !label or !clear E. !me finds your apron.'].join(' · ');
  return {scene:{now:s.now,started:s.started,elapsed:s.t,realtime:true,locate:s.locate??0,aisle:a},
    seconds:0,choices,actions,prompt,hint,help,stats:[b.sold+'/'+b.required+' sold',money(b.profit),s.notices.length+' notices']};
}
function query(s,p,text){
  if(text==='!help')return view(s).help;
  if(text!=='!me'&&text!=='!score')return null;
  const w=seat(s,p);
  return w?'Apron #'+w.n+' · '+w.role+' · '+w.marks+' marks · '+(w.fired?'Off shift':advice(s)||'!cover for relief'):
    'Type !join to clock in.';
}
function member(s,p){
  const w=seat(s,p);
  if(!w)return null;
  return {role:w.fired?'Off shift':w.role,detail:'#'+w.n+' · '+w.steps+' jobs · '+w.marks+' marks',level:1+Number(!!w.perk)};
}
function next(s,p){
  const w=seat(s,p);
  if(!w||w.fired||s.ending)return null;
  // A rehearsal crowd can cover the same shop without making paid decisions.
  const orders=['!cover','!till 2 express','!stock 4','!dock B check','!lift B','!till 1 big'];
  const offset=(w.n+s.pulse)%orders.length;
  const cmd=orders[offset];
  return choice(cmd===w.order.text?orders[(offset+1)%orders.length]:cmd);
}
function playerChoices(s,p){
  const w=seat(s,p);
  if(!w||w.fired||s.ending)return [];
  const actions=[advice(s),next(s,p)?.cmd,'!till 2 express','!stock 4','!dock B check','!lift B cold','!cover'];
  const nextLot=s.lots.find(x=>x.lead&&!x.depart&&!x.reserved);
  if(!s.pulse||nextLot)actions.push('!stock '+(nextLot?.dept??'4')+' long');
  if(!w.perk&&w.steps>=r.perk)actions.push('!perk wheels','!perk scan','!perk eye');
  if(s.ticket&&!w.rush)actions.push('!rush '+s.ticket.id);
  for(const d of ['1','3','4','5'])if(condition(s,parseOrder('!deal '+d)))actions.push('!deal '+d);
  return [...new Set(actions.filter(Boolean)),'!me','!help'].map(choice);
}
function stats(s,p,v){
  const w=seat(s,p),a=v.scene.aisle,b=a.receipt;
  return {personal:{
    Apron:'#'+w.n,Job:w.fired?'Off shift':w.role,Next:w.pending?.text??w.order.text,
    Lot:w.busy?.lot??'—',Handoff:w.busy?Math.ceil(Math.max(0,w.dueMs-s.t)/1000/a.rate)+'s':'Ready',
    Steps:w.steps,Rescues:w.rescues,Perk:w.perk|| (w.steps>=r.perk?'Choose a perk':'Three jobs to unlock'),
    Evidence:w.perk==='eye'&&s.case?({short:'Check the seal · dock '+s.case.lot.dock,misplaced:'Check the display',theft:'Check the exit'})[s.case.cause]:null,
    Warnings:w.strikes+'/2',Rush:w.rush?'!drop '+w.rush.id+(w.strikes?' ends your shift':' costs one warning'):'None',
    'Next order':w.fired||s.ending?'Shift finished':advice(s)||next(s,p)?.cmd
  },shared:{Sold:b.sold+'/'+b.required,Profit:money(b.profit),Notices:s.notices.length,Shift:Math.ceil(a.remainingMs/1000/a.rate)+'s'}};
}
export function aisleBulletin(scene,end,seen){
  const a=scene.aisle;
  if(!a.started)return null;
  const id=end?'end':a.notices[0]?.command??(a.incident|| (a.gate.blocked?'gate-'+a.gate.lotId:'start'));
  if(seen.has(id))return null;
  return {id,text:end?a.ending+' · '+a.receipt.sold+' sold · '+money(a.receipt.profit):
    [a.incident|| (a.gate.blocked?'Till 2 blocked':'Aisle 99 · Saturday shift'),...a.commands].join(' · ')};
}

export const aisle={
  realtime:true,individual:true,keepProgress:true,capacity:r.cap,verbs,interactions:['!till','!dock','!lift','!stock','!cover'],
  create,join,leave,scoreView,closed,entryError,act,tick,view,member,stats,next,query,playerChoices,
  parse:(s,text)=>parseOrder(text)?.text??null,
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,canMove:(s,p)=>!seat(s,p)?.fired,
};
