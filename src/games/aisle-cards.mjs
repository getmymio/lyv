import {rules as r} from './aisle-rules.mjs';
import {credit,move} from './aisle-ledger.mjs';

export function signal(s,text,kind='move',n=0){
  s.lastEvent={id:++s.serial,text,kind,n};
}
export function mark(s,n,id,bonus=0){
  const w=s.workers.get(n);
  if(!w||w.earned.has(id))return;
  w.earned.add(id);
  w.marks+=bonus||1;w.lastMark=s.t;
  if(!bonus)w.steps++;
  if(bonus===2)w.rescues++;
}

const names={price:'Price check',exit:'Fire exit',food:'Cold chain'};
function hazards(s){
  return [
    ...s.lots.filter(l=>l.state==='held').map(l=>({kind:'food',target:l.dock,lot:l.id,command:'!trace '+l.dock})),
    ...[...s.offers.values()].filter(d=>!d.fixed&&d.end<=s.t).map(d=>({kind:'price',target:d.dept,command:'!label '+d.dept})),
    ...(s.stand?[{kind:'exit',target:'E',command:'!clear E'}]:[])
  ];
}
export function inspect(s,count){
  if(count<20&&(s.t===300000||s.notices.length))return;
  const issue=hazards(s).find(x=>!s.visited.has(x.kind));
  const kind=issue?.kind??Object.keys(names).find(x=>!s.visited.has(x));
  if(!kind)return;
  s.visited.add(kind);
  if(!issue){signal(s,names[kind]+' passed','reward');return;}
  s.notices.push({...issue,dueMs:s.t+r.grace,restricted:false});
  signal(s,names[kind]+' · '+issue.command,'danger');
}

export function openCase(s){
  const stocked=s.lots.find(l=>l.units.some(u=>u.where==='shelf'));
  const incoming=s.lots.find(l=>l.state==='dock'&&!l.inUse);
  const causes=['misplaced','short','theft'];
  let cause=causes[s.seed%3];
  if(!incoming&&cause==='short')cause='misplaced';
  if(!stocked)cause='short';
  const lot=cause==='short'?incoming:stocked;
  if(!lot)return;
  const u=lot.units.find(u=>u.where===(cause==='short'?'dock':'shelf'));
  u.where=cause;
  s.case={id:'K'+(7+s.seed%83),lot,unit:u,cause,end:s.t+r.mystery,clue:false};
  signal(s,'Stock missing in aisle '+lot.dept+' · !count '+lot.dept,'danger');
}
export function caseText(s){
  const c=s.case;
  if(!c)return '';
  const d=c.lot.dept;
  if(!c.clue)return 'Missing stock · !count '+d;
  if(c.cause==='short')return 'Short shipment · !trace '+c.lot.dock;
  if(c.cause==='misplaced')return 'Stray case · !stock '+d;
  return 'Unpaid basket · !verify '+c.id;
}
export function expireCards(s){
  const c=s.case;
  if(c&&s.t>=c.end){
    if(c.cause==='theft')c.unit.where='stolen';
    s.case=null;
    signal(s,'Stock check closed · '+c.lot.dept);
  }
  if(s.ticket&&s.ticket.end<=s.t)s.ticket=null;
  for(const a of s.notices){
    if(!a.restricted&&s.t>=a.dueMs){
      a.restricted=true;
      signal(s,names[a.kind]+' restricted · '+a.command,'danger');
    }
  }
  for(const d of s.offers.values())if(!d.fixed&&!d.expired&&s.t>=d.end){
    d.expired=true;
    signal(s,'Old price in aisle '+d.dept+' · !label '+d.dept,'danger');
  }
}
export function ticket(s){
  if(s.stakes!=='high')return;
  const id='R'+(s.ticketBase+s.t/90000-1);
  s.ticket={id,end:s.t+r.take};
  signal(s,'Rush cover · !rush '+id);
}
export function condition(s,o){
  const {verb:v,target:d}=o,c=s.case;
  if(v==='deal'){
    const l=s.lots.find(l=>l.dept===d&&l.units.some(u=>u.where==='shelf')&&s.requests.some(b=>b.lot===l.id&&b.qty===1));
    return !s.offers.has(d)&&l?{lot:l.id,key:'deal'+d}:null;
  }
  if(v==='label')return s.offers.get(d)?.end<=s.t&&!s.offers.get(d).fixed?{key:'label'+d}:null;
  if(v==='clear')return s.stand?{key:'exit'}:null;
  if(v==='trace'){
    const l=s.lots.find(x=>x.dock===d&&x.state==='held');
    if(l)return {lot:l.id,key:'trace'+l.id};
    if(c?.clue&&c.cause==='short'&&c.lot.dock===d)return {key:'case'};
  }
  if(!c)return null;
  if((v==='count'||v==='watch')&&c.lot.dept===d&&!c.clue)return {key:'clue'};
  if(c.clue&&(v==='verify'&&c.id===d&&c.cause==='theft'||v==='stock'&&c.cause==='misplaced'&&c.lot.dept===d))return {key:'case'};
  return null;
}

export function resolveCard(s,w,o,job){
  const tx=condition(s,o);
  if(!tx||tx.key!==job.key)return;
  const {verb:v,target:d}=o,c=s.case;
  if(tx.key==='clue'){
    c.clue=true;c.helper=w.n;
    signal(s,caseText(s),'move',w.n);
  }else if(tx.key==='case'){
    if(c.cause==='short')credit(s.book,c.unit);
    else c.unit.where='shelf';
    mark(s,c.helper,'solve'+c.id,2);
    mark(s,w.n,'solve'+c.id,2);
    signal(s,c.cause==='short'?'Supplier credit received':'Stock recovered · #'+w.n,'reward',w.n);
    s.case=null;
  }else if(v==='deal'){
    const lot=s.lots[tx.lot],b=s.requests.find(b=>b.lot===lot.id&&b.qty===1);
    const stand=s.t>=155000&&s.t<185000&&!s.stand&&!s.notices.some(n=>n.kind==='exit'&&n.restricted);
    b.at=stand?s.t:Math.max(s.t,b.at-10000);
    s.offers.set(d,{dept:d,lot:lot.id,end:s.t+r.offer});
    if(stand)s.stand=d;
    signal(s,'£2 offer · aisle '+d,'reward',w.n);
  }else{
    if(v==='clear'){s.offers.get(s.stand).end=s.t;s.stand=null;}
    if(v==='label')s.offers.get(d).fixed=true;
    if(v==='trace'){
      const lot=s.lots[tx.lot];
      lot.state='discarded';
      for(const u of lot.units)move(u,'held','waste');
    }
    const active=hazards(s);
    const before=s.notices.length;
    s.notices=s.notices.filter(a=>active.some(h=>h.kind===a.kind&&h.target===a.target&&h.lot===a.lot));
    if(before!==s.notices.length)mark(s,w.n,'remedy'+job.key,2);
    signal(s,v==='clear'?'Exit E open':v==='trace'?'Batch isolated':'Price verified · '+d,'reward',w.n);
  }
  mark(s,w.n,job.key);
}
