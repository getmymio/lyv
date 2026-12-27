import {rules as r,basicModes,businesses,credit,event} from './millwater-rules.mjs';
import {allocate,quota,spanOffer,reserveSpan} from './millwater-network.mjs';

const grammar={
  build:businesses, floor:['2','3'], fit:['dynamo','oven'], upgrade:[''],
  mode:['bread','power','bricks'], works:['tram','clock'], cancel:[''], bond:[''],settle:['']
};
export const verbs=Object.keys(grammar);
export const commands=Object.entries(grammar).flatMap(([v,args])=>args.map(a=>'!'+v+(a?' '+a:'')));
export function parseOrder(text){
  const canonical=String(text).trim().toLowerCase().replace(/\s+/g,' ');
  if(!commands.includes(canonical))return null;
  const [verb,arg='']=canonical.slice(1).split(' ');
  return {canonical,verb,arg};
}

const bad=reason=>({ok:false,reason});
const names={bread:'bread',power:'power',bricks:'bricks',access:'street access'};
function handover(w,job){
  const {verb,arg}=job;
  if(verb==='build')Object.assign(w,{business:arg,mode:basicModes[arg],fit:null,upgraded:false});
  if(verb==='fit')w.fit=arg;
  if(verb==='upgrade')w.upgraded=true;
  if(verb==='floor'||verb==='bond')w.floors=verb==='bond'?3:Number(arg);
}

function orderSpecs(s,w,order){
  const ward=s.wards[w.index];
  const {verb,arg}=order;
  switch(verb){
    case 'build':
      if(w.business===arg)return bad('That business is already open.');
      return {cost:r.buildCost};
    case 'floor':
      if(s.census&&!s.census.has(w.n))return bad('Census closed. Supply the town or use !works tram.');
      if(Number(arg)!==w.floors+1)return bad(w.floors===1?'Build !floor 2 first.':'Choose the next unbuilt floor.');
      if(arg==='2')return {cost:r.loftCost};
      if(!s.kiln&&s.t<r.fallback)return bad('Open a kiln or wait for the public brickworks.');
      return {cost:r.terraceCost-(ward.stock.length?r.brickDiscount:0),brickSeat:ward.stock[0]};
    case 'upgrade':
      return w.upgraded?bad('This business is already upgraded.'):{cost:r.upgradeCost};
    case 'fit':
      if(w.fit)return bad('This business already has a fitting.');
      if(arg==='oven'&&w.business!=='kiln')return bad('Only kilns can fit an oven.');
      if(arg==='dynamo'&&w.business!=='mill')return bad('Only mills can fit a dynamo.');
      return {cost:r.fitCost};
    case 'works':
      if(s.t<r.survey)return bad('Track survey opens at 2:00 elapsed.');
      if(arg==='tram')return spanOffer(s,w.n)?{cost:r.spanCost}:bad('Every surveyed span is complete or reserved.');
      if(ward.clock||ward.clockOwner)return bad('This ward already has a clock project.');
      if(!quota(s,ward)||ward.spans<quota(s,ward))return bad('Finish this ward’s tram line first.');
      return {cost:r.clockCost};
    case 'bond':
      if(s.stakes!=='charter')return bad('Bonds are only available in Charter.');
      if(w.borrowed||w.floors!==2||w.job||w.pending)return bad('A bond needs a free queue and an unfinanced loft.');
      if(s.t<r.bondFrom||s.t>=r.bondUntil)return bad('The bond window is 1:30 to 3:00 elapsed.');
      return {cost:0};
    default:
      return bad('Unknown project.');
  }
}

export function quote(s,n,order){
  const w=s.seats.get(n);
  if(!order||!w||w.eliminated||s.ending)return bad('Choose an available project.');
  const {verb,arg,canonical}=order;
  const instant={ok:true,cost:0,readyAt:s.t,instant:true};
  if(verb==='cancel')return w.pending?instant:bad('No unpaid order to cancel.');
  if(verb==='settle')return w.bond?instant:bad('No financed floor to surrender.');
  if(verb==='mode'){
    const alternate=w.fit==='oven'?'bread':w.fit==='dynamo'?'power':null;
    if(!w.business||(arg!==basicModes[w.business]&&arg!==alternate))return bad('Fit the right equipment before switching.');
    if((w.switchTo??w.mode)===arg)return bad('Already set to '+arg+'.');
    return instant;
  }
  if(w.job?.cmd===canonical||w.pending?.canonical===canonical)return bad('That project is already booked.');
  const future=w.job?{...w}:w;
  if(w.job)handover(future,w.job);
  if(!future.business&&verb!=='build')return bad('Choose !build mill, works, kiln or depot first.');
  const spec=orderSpecs(s,future,order);
  if(spec.reason)return spec;
  const duration=future.business?r.job:r.firstJob;
  const grants=Math.max(0,Math.ceil((spec.cost-w.wallet)/r.grant));
  const readyAt=Math.max(w.job?.end??s.t,grants?(Math.floor(s.t/r.grantEvery)+grants)*r.grantEvery:s.t);
  if(readyAt+duration>r.duration)return bad('The last tram will leave before this project finishes.');
  return {...spec,duration,readyAt,ok:true};
}

function start(s,w,order,spec){
  const {canonical:cmd,verb,arg}=order;
  const job={cmd,verb,arg,start:s.t,end:s.t+spec.duration};
  const ward=s.wards[w.index];
  if(verb==='works'&&arg==='tram')job.span=reserveSpan(s,w.n);
  if(verb==='works'&&arg==='clock')ward.clockOwner=w.n;
  if(verb==='bond')w.borrowed=true;
  const brickSeat=spec.brickSeat??job.span?.brickSeat;
  if(brickSeat){
    const source=s.seats.get(brickSeat);
    s.wards[job.span?.ward??w.index].stock.shift();
    source.brickUsed=true;
    credit(source,'brick',r.marksBrick,s.t);
    event(s,source.n,'brick',source.address+' · bricks supplied to '+w.address);
    s.dirty=true;
  }
  w.pending=null;
  w.wallet-=spec.cost;
  w.job=job;
  event(s,w.n,'job',w.address+' · '+cmd.slice(1)+' started');
}

export function issue(s,n,order){
  const spec=quote(s,n,order);
  if(!spec.ok)return {error:spec.reason};
  const w=s.seats.get(n);
  let result;
  if(order.verb==='mode'){
    w.switchTo=order.arg;
    result='Switching to '+names[order.arg];
  }else if(order.verb==='settle'){
    w.floors=2;
    w.bond=null;
    delete w.built[3];
    s.dirty=true;
    result='Financed terrace surrendered';
    event(s,w.n,'bond',w.address+' · '+result);
  }else if(order.verb==='cancel'){
    w.pending=null;
    result='Next project cancelled';
  }else if(spec.readyAt>s.t){
    w.pending=order;
    result=order.canonical.slice(1)+' queued';
  }else{
    start(s,w,order,spec);
    result=order.canonical.slice(1)+' started';
  }
  if(order.verb==='build'){
    if(w.business){
      const used=[...s.grid.assignments.values()].some(row=>row.sources[w.mode]?.n===w.n);
      if(used)result+=' · Replaces active '+names[w.mode]+' supply';
    }else if(s.grid.wards[w.index].annexes.length&&!s.census){
      result+=' · Check civic supply as the ward grows';
    }
  }
  if(s.dirty){s.grid=allocate(s);s.dirty=false;}
  return {note:w.address+' · '+result};
}

export function startPending(s){
  for(const w of s.seats.values()){
    if(w.job||!w.pending||w.eliminated)continue;
    const order=w.pending;
    w.pending=null;
    const spec=quote(s,w.n,order);
    if(!spec.ok){
      event(s,w.n,'job',w.address+' · '+spec.reason);
    }else if(spec.readyAt>s.t)w.pending=order;
    else start(s,w,order,spec);
  }
}

export function finishDue(s,t){
  for(const w of s.seats.values()){
    const job=w.job;
    if(!job||job.end!==t)continue;
    w.job=null;
    const {verb,arg,span}=job;
    if(verb==='build'){
      if(!w.business)s.signedChange=true;
      w.switchTo=null;
      if(arg==='kiln')s.kiln=true;
    }
    handover(w,job);
    if(verb==='floor'||verb==='bond')w.built[w.floors]=t;
    if(verb==='bond')w.bond={missed:0};
    if(span){
      const target=s.wards[span.ward];
      target.reserved-=span.count;
      target.spans+=span.count;
      credit(w,'track',span.count*r.marksSpan,t);
      event(s,w.n,'tram',w.address+' · '+target.letter+' track +'+span.count);
    }else if(verb==='works'){
      s.wards[w.index].clock=true;
      event(s,w.n,'clock',w.address+' · Station clock installed');
    }else event(s,w.n,'build',w.address+' · '+job.cmd.slice(1)+' complete');
    s.dirty=true;
  }
}

export function runModes(s){
  for(const w of s.seats.values()){
    if(!w.switchTo)continue;
    w.mode=w.switchTo; w.switchTo=null;
    event(s,w.n,'switch',w.address+' · Now supplying '+names[w.mode]);
    s.dirty=true;
  }
}

export function collect(s){
  const rescue=s.t===r.rescue;
  if(s.stakes!=='charter'||(!r.repay.includes(s.t)&&!rescue))return;
  for(const w of s.seats.values()){
    if(!w.bond)continue;
    if(!rescue){
      if(w.wallet>0)w.wallet--;
      else w.bond.missed++;
      if(s.t===r.repay[1]&&!w.bond.missed){
        w.bond=null;
        event(s,w.n,'bond',w.address+' · Bond repaid');
      }
      continue;
    }
    const due=w.bond.missed;
    if(w.wallet>=due){
      w.wallet-=due;
      event(s,w.n,'bond',w.address+' · Charter secured');
    }else{
      w.floors=2;
      delete w.built[3];
      if(due===r.repay.length){
        w.eliminated=true;
        w.pending=null; w.switchTo=null;
        // A reserved civic job still belongs to the town.
        if(w.job?.verb!=='works')w.job=null;
      }
      s.dirty=true;
      event(s,w.n,'bond',w.address+(w.eliminated?' · Municipal takeover':' · Terrace returned'));
    }
    w.bond=null;
  }
}

function add(w,amount){w.wallet=Math.min(r.walletCap,w.wallet+amount);}
export function grant(s){
  for(const w of s.seats.values()){
    if(!w.eliminated)add(w,r.grant);
    if(w.mode!=='bricks')continue;
    const stock=s.wards[w.index].stock;
    const units=r.brickYield*(w.upgraded?r.upgradeMultiplier:1);
    for(let i=0;i<units&&stock.length<r.brickCap;i++){
      stock.push(w.n);
      s.dirty=true;
    }
  }
}
export function dividend(s){
  const contributors=new Set();
  for(const assignment of s.grid.assignments.values()){
    for(const source of Object.values(assignment.sources))contributors.add(source.n);
  }
  for(const w of s.seats.values()){
    if(!w.eliminated&&(w.lit>1||w.brickUsed||contributors.has(w.n)))add(w,r.dividend);
    w.brickUsed=false;
  }
}
