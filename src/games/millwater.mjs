import {rules as r,services,businesses,seat} from './millwater-rules.mjs';
import {claim,park,open,closed,advance} from './millwater-time.mjs';
import {parseOrder,commands,verbs,issue,quote} from './millwater-projects.mjs';

const starting=businesses.map(b=>'!build '+b);
const labels={
  '!build mill':'Watermill · bread', '!build works':'Power house · electricity',
  '!build depot':'Depot · access', '!build kiln':'Kiln · bricks',
  '!floor 2':'Add a loft', '!floor 3':'Build a terrace', '!upgrade':'Double production',
  '!fit dynamo':'Fit a generator', '!fit oven':'Fit a grain oven',
  '!mode bread':'Make bread', '!mode power':'Run generator', '!mode bricks':'Fire bricks',
  '!works tram':'Lay public track', '!works clock':'Install station clock',
  '!bond':'Borrow · repay at 3:30 and 4:30', '!settle':'Surrender terrace', '!cancel':'Cancel next project',
  '!me':'Locate my roof', '!help':'Show controls'
};
const loanHelp=' · !bond (pay 1 at 3:30 and 4:30 elapsed) / !settle';
const help='!join or !build mill / works / depot / kiln · !floor 2 then 3 · !upgrade · !fit dynamo / oven · !mode bread / power / bricks · !works tram / clock · !cancel · !me';
const intro='Build a business and add a loft. Keep two floors per owner lit and finish the night tram.';
const choice=cmd=>({cmd,label:labels[cmd]});
const seconds=ms=>Math.max(0,Math.ceil(ms/1000));
const orders=new Map(commands.map(cmd=>[cmd,parseOrder(cmd)]));
function queuedQuote(s,w){
  return w.pending?quote(s,w.n,{...w.pending,canonical:''}):null;
}
function publicSeat(s,w){
  const {n,address,business,mode,floors,lit,missing,upgraded,fit,parked,eliminated,marks,affinity,gold}=w;
  const job=w.job?{cmd:w.job.cmd,start:w.job.start,end:w.job.end}:null;
  const pending=queuedQuote(s,w);
  return {funded:pending?pending.ok&&pending.cost<=w.wallet:null,
    paymentLate:!!w.bond?.missed,n,address,business,mode,floors,lit,missing,upgraded,fit,parked,eliminated,marks,affinity,gold,
    job,queued:w.pending?.canonical??null,bond:!!w.bond,sources:w.sources?{...w.sources}:null};
}
function guidance(s){
  if(s.ending)return {hint:s.reason,commands:[]};
  const owners=[...s.seats.values()].filter(w=>!w.parked&&!w.eliminated);
  if(!s.grid.target&&!owners.some(w=>w.job))return {
    hint:intro,commands:['!join','!build mill','!build works','!build depot','!build kiln']
  };
  const commands=[];
  // Never suggest replacing an existing business or overwriting a queued project.
  function offer(cmd,filter=()=>true){
    if(commands.length>=3||commands.includes(cmd))return;
    const order=orders.get(cmd);
    if(order&&owners.some(w=>(!w.pending||order.verb==='mode')&&filter(w)&&quote(s,w.n,order).ok))
      commands.push(cmd);
  }
  let shortage=0,kind=null,letter='';
  for(const ward of s.grid.wards)for(const k of services)if(ward[k]<shortage){
    shortage=ward[k];kind=k;letter=ward.letter;
  }
  const tram=s.t>=r.survey&&s.grid.spans<s.grid.required;
  const fresh=w=>!w.business&&!w.job;
  if(kind){
    const local=w=>w.address[0]===letter;
    offer('!mode '+kind,local);
    offer('!upgrade',w=>local(w)&&w.mode===kind);
    if(kind==='power')offer('!fit dynamo',local);
    if(kind==='bread')offer('!fit oven',local);
    if(!commands.length)offer('!build '+['mill','works','depot'][services.indexOf(kind)],w=>local(w)&&fresh(w));
  }
  if(tram)offer('!works tram');
  offer('!floor 2');
  offer('!upgrade');
  if(s.stakes==='charter'&&s.t>=r.repay[1])offer('!settle',w=>w.bond?.missed);
  if(!kind)offer('!floor 3');
  if(!tram)offer('!works clock');
  if(!kind&&owners.some(fresh))for(const cmd of starting)offer(cmd,fresh);
  const hint=s.checks.some(c=>c.lit<c.target)?'First inspection missed · finish for best recovery.':
    kind?letter+' needs '+(-shortage)+' '+kind+' · Check your roof with !me.':
    tram?'Link the wards. Two housing checks at 5:45 and 6:00.':
    s.grid.lit<s.grid.target||!s.grid.target?'Open another loft with !floor 2.':
    'Keep the homes lit. The night tram leaves at 6:00.';
  commands.push('!me');
  if(commands.length===1)commands.push('!help');
  return {hint,commands};
}
export function project(s,tips=guidance(s)){
  const {lit,target,spans,required,wards}=s.grid;
  return {started:s.origin!==null,t:s.t,remainingMs:r.duration-s.t,seed:s.seed,stakes:s.stakes,
    ending:s.ending,reason:s.reason,lit,target,spans,required,peak:s.t>=r.peak,
    checks:s.checks.map(x=>({...x})),seats:[...s.seats.values()].map(w=>publicSeat(s,w)),
    wards:wards.map(w=>({...w,annexes:[...w.annexes]})),events:s.events.map(e=>({...e})),
    awards:s.awards.map(a=>({...a})),commands:tips.commands};
}
function view(s){
  const tips=guidance(s),a=project(s,tips);
  const prompt=a.ending?a.reason:!a.started?'Catch the first night tram':a.t<r.freeze?
    'Build homes and connect the wards':'Keep the city lit for both inspections';
  const actions=['!floor 2','!upgrade','!fit dynamo','!fit oven','!works tram','!me'];
  return {scene:{now:s.now,started:a.started,realtime:true,elapsed:s.t,locate:s.locate??0,millwater:a},
    choices:starting.map(choice),actions:actions.map(choice),seconds:0,prompt,hint:tips.hint,
    help:help+(s.stakes==='charter'?loanHelp:''),
    stats:[a.lit+'/'+a.target+' lit',a.spans+'/'+a.required+' track',seconds(a.remainingMs)+'s']};
}

const jobStatus=w=>w.eliminated?'Municipal':w.job?w.job.cmd.slice(1):w.business??'Cottage';
function recommendations(s,w){
  const type=['mill','works','depot'][services.indexOf(w.affinity)];
  const ward=s.wards[w.index];
  const upgrade=w.mode===ward.peak?'!upgrade':null;
  return [!w.business&&!w.job?'!build '+type:null,
    '!floor 2',upgrade,'!works tram','!upgrade','!floor 3','!works clock',
    w.business==='mill'?'!fit dynamo':'!fit oven'];
}
function next(s,p){
  const w=seat(s,p);
  if(!w||w.eliminated||s.ending||w.pending)return null;
  const cmd=recommendations(s,w).find(c=>c&&quote(s,w.n,orders.get(c)).ok);
  return cmd?choice(cmd):null;
}
function playerChoices(s,p){
  const w=seat(s,p);
  if(!w||s.ending||w.eliminated)return [];
  const list=commands.filter(cmd=>quote(s,w.n,orders.get(cmd)).ok);
  const opts=[...new Set([next(s,p)?.cmd,...list,'!me'].filter(Boolean))];
  return opts.map(cmd=>{
    const spec=quote(s,w.n,orders.get(cmd));
    return spec.cost?{cmd,label:labels[cmd]+' · '+spec.cost+' cr'}:choice(cmd);
  });
}

function query(s,p,text){
  if(text==='!help')return help+(s.stakes==='charter'?loanHelp:'');
  if(!['!me','!score'].includes(text))return null;
  const w=seat(s,p);
  if(!w)return closed(s)?'Entry closed. Reclaim your address with !join.':intro;
  return [w.address,jobStatus(w),w.lit+'/'+w.floors+' lit',w.missing?'needs '+w.missing:'',
    w.marks+' marks',next(s,p)?.cmd??''].filter(Boolean).join(' · ');
}

function stats(s,p){
  const w=seat(s,p),ward=s.wards[w.index],g=s.grid;
  const debt=w.bond?('Missed '+w.bond.missed+' · '+(s.t<r.repay[0]?'Pay 1 at 3:30':s.t<r.repay[1]?'Pay 1 at 4:30':'Rescue by 5:15')):'None';
  const project=w.job?w.job.cmd+' · '+seconds(w.job.end-s.t)+'s':'Free';
  const pending=w.pending?.canonical;
  const forecast=queuedQuote(s,w);
  return {
    personal:{Plot:w.address,Credits:w.wallet,Business:w.business??'Cottage',Output:w.mode??'None',
      Homes:w.lit+'/'+w.floors,Needs:w.missing??'None',Project:project,
      Queue:pending?pending+(forecast.ok?' · '+forecast.cost+' cr · '+seconds(forecast.readyAt-s.t)+'s':''):'Free',
      Fitting:w.fit??'None',Upgraded:w.upgraded?'Yes':'No',Advantage:w.affinity,
      ...(s.stakes==='charter'?{Bond:debt}:{}),Marks:w.marks},
    shared:{Housing:g.lit+'/'+g.target,Track:g.spans+'/'+g.required,'Night load':ward.peak,
      'Ward bricks':ward.stock.length,Time:seconds(r.duration-s.t)+'s'}
  };
}
function scoreView(s){
  const byKey=new Map();
  for(const [key,n] of s.people)byKey.set(key,s.seats.get(n).marks);
  return {best:Math.max(0,...byKey.values()),byKey};
}
export function millwaterBulletin(scene,end,seen){
  const a=scene.millwater;
  if(!a.started)return null;
  // Warn before inspection and leave a full 20-second gap for the result.
  if(!end&&a.remainingMs<20000)return null;
  const id=end?'end':a.remainingMs<=30000?'inspection':a.peak?'night':a.t>=r.freeze?'census':
    a.t>=r.survey?'track':a.t>=r.preview?'lofts':'open';
  if(seen.has(id))return null;
  const tips={
    open:'Build your block with !build mill, !build works or !build depot. Use !me to find your roof.',
    lofts:'!floor 2 adds a loft. Bread, power and street access keep it lit.',
    track:'The tram survey is open. Use !works tram or !upgrade your business.',
    census:'Census locked at '+a.target+' floors. Prepare for the night load with !upgrade.',
    night:'Night load · '+a.lit+'/'+a.target+' lit · '+a.spans+'/'+a.required+' track · '+a.commands.join(' '),
    inspection:'Two housing checks left. Keep '+a.target+' floors lit at 0:15 and 0:00 on the timer. Finish the tram line!',
    end:a.reason+' · '+a.lit+'/'+a.target+' lit · '+a.spans+'/'+a.required+' track'
  };
  return {id,text:tips[id]};
}

export const millwater={
  realtime:true,individual:true,keepProgress:true,capacity:r.maxOwners,
  verbs:[...verbs,'me','help'],interactions:['!build','!floor','!upgrade','!works','!fit','!mode'],
  create:open,join:(s,p,{now,returning}={})=>claim(s,p.key,now,returning?.n),leave:park,closed,
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  canMove:(s,p)=>!!seat(s,p)&&!seat(s,p).eliminated&&!s.ending,
  entryError(s,cmd,p,returning){
    if(!returning)return starting.includes(cmd)?null:'Type !join or choose !build mill, works, depot or kiln.';
    const q=quote(s,returning.n,parseOrder(cmd));
    return q.ok?null:q.reason;
  },
  parse:(_s,text)=>parseOrder(text)?.canonical??null,
  act:(s,text,{player})=>issue(s,seat(s,player)?.n,parseOrder(text)),
  tick:(s,{now})=>advance(s,now),view,playerChoices,query,next,scoreView,stats,
  member(s,p){
    const w=seat(s,p);
    return w&&{role:w.address+' · '+(w.business??'Cottage'),level:w.floors,detail:w.lit+'/'+w.floors+' lit · '+jobStatus(w)};
  }
};
