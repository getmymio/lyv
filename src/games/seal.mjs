// Two rival courts, one siege. A seal is decided after a 25s crossing and
// a 25s assault. Only the room clock moves the battle, never chat volume.
const pulse=25000,capacity=99,offerWindow=5000;
const courts=['Stag','Raven'];
const routes={
  europe:['Mainz','Trier','Cologne','Prague','Heidelberg','Wittenberg','Brandenburg'],
  ironforge:['High Seat','Gryphon Roost','Great Forge','Hall of Arms','Mystic Ward','Deep Tram','Iron Gate'],
  demacia:['High Silvermere','Fossbarrow','Dawns Hold','Whitecliff','Petricite Grove','Highgate','Great City']
};
const jobs=['guard','escort','flank'];
const titles={guard:'Hold the gate',escort:'Deliver grain',flank:'Strike the camp',ransom:'Rescue a captain',
  lift:'Reopen the supply lift',magic:'Heal at the cost of favour',court:'Check the battle',me:'Find my banner'};
const pick=(verb,id)=>({cmd:'!'+verb+(id?' '+id:''),label:titles[verb]+(id?' #'+id:'')});
const hint='!join a court and win four seals. !guard the gate, !escort wagons or !flank the camp. !me finds your banner.';
const empty=()=>({guard:0,escort:0,flank:0});
const roster=s=>[...s.people.values()];
const elapsed=s=>s.start==null?0:s.now-s.start;
const city=s=>routes[s.campaign][s.battle-1];
const impact=s=>s.start==null?pulse:s.start+((s.battle-1)*2+s.half+1)*pulse-s.now;
const playing=m=>m.status==='ready'||m.status==='wounded';
const idle=(s,m)=>s.now-m.active>=115000;
const idleIn=(s,m)=>playing(m)&&s.winner==null&&s.now-m.active>=90000?
  Math.max(0,Math.ceil((m.active+115000-s.now)/1000)):null;
const flag=(s,m,effect,feedback)=>Object.assign(m,{effect,at:s.now,feedback});
const event=(s,text)=>{s.event=text;s.eventAt=s.now;};
const remaining=(s,m)=>m.status==='captive'?Math.max(0,Math.ceil((m.until-s.now)/1000)):0;
const lost=m=>m.status==='out';
const teamName=t=>courts[t]||'Neither court';
const isClosed=s=>s.battle===7||s.winner!=null;
const tieWinner=s=>s.rescues[0]===s.rescues[1]?s.favor:Number(s.rescues[1]>s.rescues[0]);

function create({now=0,campaign,random}={}){
  const firstFavor=Number((random?.()??0)>=.5);
  return {campaign:Object.hasOwn(routes,campaign)?campaign:'europe',people:new Map(),start:null,now:Math.floor(now),
    turn:0,battle:1,half:0,points:[0,0],seals:[0,0],history:[],rescues:[0,0],firstFavor,favor:firstFavor,
    event:'',eventAt:0,winner:null,champion:0,contested:false,stock:[0,0],lift:[false,false]};
}

function join(s,p,{returning}={}){
  if(s.people.has(p.key)||s.people.size>=capacity||s.winner!=null||(!returning&&isClosed(s)))return;
  s.start??=s.now;
  const members=roster(s).filter(m=>!lost(m));
  const team=Number(members.filter(m=>m.team===0).length>members.length/2);
  const m=returning??{team,job:'guard',score:0,markedUntil:0,rescues:0,pardon:true,debt:null,
    status:'ready',saved:false,joined:s.now,active:s.now};
  Object.assign(m,{key:p.key,n:Number(p.key)});
  if(m.status==='captive'&&m.until<=s.now)m.status='out';
  flag(s,m,'join',lost(m)?'Eliminated this match.':teamName(m.team)+' · !'+m.job);
  s.people.set(p.key,m);
  if(!lost(m)&&members.some(x=>x.team!==m.team))s.contested=true;
}

function leave(s,key){
  const m=s.people.get(key);
  if(!m)return;
  s.people.delete(key);
  // A pending offer cannot follow a vacated number or consume a pardon.
  for(const p of s.people.values())if(p.offer===m)p.offer=null;
  m.offer=null;
  m.resolveAt=null;
  if(!s.people.size&&s.winner==null)return finish(s,-1);
}

// First teach the crossing, then introduce flanking. The first order in
// each pair is the main threat. Small courts have a single critical job.
const campaignPlan=[
  ['escort','guard'],['guard','flank'],['flank','escort'],['escort','flank'],
  ['flank','guard'],['guard','escort'],['escort','guard']
];
function orders(s){
  const pair=campaignPlan[s.battle-1];
  return [pair[s.half],pair[1-s.half]];
}
// A command typed as the clock reaches five will land on the far side
// of the impact. Advise the next post without advancing the live state.
function forecast(s){
  if(s.winner!=null||impact(s)>5000||s.battle===7&&s.half)return s;
  return {...s,battle:s.battle+s.half,half:1-s.half};
}
function assignments(s,team){
  const ready=roster(s).filter(m=>m.team===team&&playing(m)&&!idle(s,m)).sort((a,b)=>a.n-b.n);
  const [main,support]=orders(s),need=empty(),assigned=new Map();
  // Distinct advice for captains on the same front avoids a stampede.
  const offset=(s.battle-1)*2+s.half;
  for(let i=0;i<ready.length;i++){
    // Never ask a single escort to feed three guards, or a single guard to
    // pin the cavalry for three flanking companies. Round support upward.
    const job=i%3===1||i>0&&i===ready.length-1&&i%3===0?support:main;
    const m=ready[(i+offset)%ready.length];
    assigned.set(m,job);
    need[job]++;
  }
  return {ready,assigned,need};
}

function summary(s){
  const count=empty(),need=empty(),priority=orders(s)[0];
  for(const team of [0,1]){
    const a=assignments(s,team);
    for(const job of jobs)need[job]+=a.need[job];
    for(const m of a.ready)count[m.job]++;
  }
  if(!need[priority])need[priority]=1;
  return {count,need,priority};
}
function validTarget(s,m,id){
  const q=s.people.get(String(id));
  return q&&q!==m&&q.status==='captive'&&q.until>s.now?q:null;
}
function invalid(s,cmd,m){
  if(s.winner!=null)return 'The election has ended.';
  if(m&&lost(m))return 'Your banner has fallen. Join the next election.';
  if(m?.status==='captive')return 'Captive · another captain can send !ransom '+m.n+'.';
  if(jobs.includes(cmd.slice(1))&&cmd.startsWith('!'))return '';
  if(cmd==='!magic'&&s.campaign==='demacia')
    return m?.status==='wounded'&&!m.magic?'':'Magic heals one wound once per match.';
  if(cmd==='!lift'&&s.campaign==='ironforge'){
    if(!m?.pardon||m.offer)return 'Keep a free pardon for the lift.';
    return s.half||s.lift[m.team]?'The lift is only needed once at the crossing.':'';
  }
  const target=/^!ransom #?([1-9]\d*)$/.exec(cmd);
  if(!target)return 'Try !guard, !escort, !flank or !ransom with a captive number.';
  if(!m?.pardon||m.offer)return 'You need an unused pardon.';
  return validTarget(s,m,target[1])?'':'Only a captive can be ransomed.';
}
function parse(s,cmd,{player,returning}={}){
  return invalid(s,cmd,s.people.get(player?.key)??returning)?null:cmd.replace(' #',' ');
}
function act(s,cmd,{player}){
  const m=s.people.get(player.key);
  if(!m)return {error:'Join a court first.'};
  const error=invalid(s,cmd,m);
  if(error)return {error};
  m.active=s.now;
  const [verb,id]=cmd.slice(1).split(' ');
  if(verb==='ransom'){
    const target=validTarget(s,m,id.replace('#',''));
    m.offer=target;
    target.resolveAt??=Math.min(s.now+offerWindow,target.until);
    flag(s,m,'offer','Pardon offered to #'+target.n+'.');
  }else if(verb==='lift'){
    m.pardon=false;
    s.lift[m.team]=true;
    flag(s,m,'lift','Lift restored · one extra wagon.');
    event(s,'#'+m.n+' reopened the supply lift');
  }else if(verb==='magic'){
    m.magic=true;
    m.status='ready';
    s.favor=1-m.team;
    flag(s,m,'magic','Healed · '+teamName(s.favor)+' holds favour.');
    event(s,'#'+m.n+' healed · '+teamName(s.favor)+' gains favour');
  }else{
    m.job=verb;
    flag(s,m,'move',titles[verb]+'.');
  }
  s.turn++;
  return {note:'#'+m.n+' · '+m.feedback};
}

function resolve(s,target){
  const offers=roster(s).filter(m=>m.offer===target);
  target.resolveAt=null;
  for(const m of offers)m.offer=null;
  // Batch competing offers. Friends first, then the lowest service score.
  const donor=offers.filter(m=>playing(m)&&m.pardon).sort((a,b)=>
    Number(b.team===target.team)-Number(a.team===target.team)||a.score-b.score||a.n-b.n)[0];
  if(!donor)return;
  donor.pardon=false;
  donor.rescues++;
  s.rescues[donor.team]++;
  target.status='wounded';
  target.saved=true;
  target.debt=donor;
  target.active=s.now;
  target.grace=s.now+10000;
  flag(s,donor,'ransom','Paid #'+target.n+'’s ransom.');
  flag(s,target,'rescue','Next point pledged to '+teamName(donor.team)+'.');
  event(s,'#'+donor.n+' rescued #'+target.n+' · next point to '+teamName(donor.team));
}
function rout(s,m){
  if(m.status==='ready'){
    m.status='wounded';
    flag(s,m,'wound','Routed once. Follow the next call.');
  }else if(m.saved){
    m.status='out';
    flag(s,m,'out','Third rout. Banner fallen.');
  }else if(!s.contested&&m.pardon){
    m.pardon=false;
    m.saved=true;
    flag(s,m,'rescue','Treasury paid your ransom. One life left.');
  }else{
    m.status='captive';
    m.until=s.now+pulse;
    flag(s,m,'captive','Captive for 25s. Ask for !ransom '+m.n+'.');
  }
}
function finish(s,winner){
  s.winner=winner;
  const winners=roster(s).filter(m=>m.team===winner&&!lost(m)).sort((a,b)=>
    b.score-a.score||b.rescues-a.rescues||a.n-b.n);
  s.champion=winners[0]?.n??0;
  const note=winner===-1?'The throne stays vacant.':teamName(winner)+' wins'+
    (s.champion?' · #'+s.champion+' takes the throne.':' · the rival court prevails.');
  event(s,note);
  return {end:winner===-1?'draw':winners.length?'won':'lost',winners:winners.map(m=>m.key),note};
}

function checkDefeat(s){
  const left=roster(s).filter(m=>!lost(m));
  if(!left.length)return finish(s,s.contested?-1:1);
  if(s.contested&&left.every(m=>m.team===left[0].team))return finish(s,left[0].team);
}

// Unstaffed jobs cannot win points. Reserves protect against a breach only
// at their own post. Grain sustains two guards, a guard pins two flankers.
// Small raids get a garrison for duties the court cannot cover itself.
function battle(s,paid){
  const plans=[assignments(s,0),assignments(s,1)];
  const effects=[];
  for(const team of [0,1]){
    const {ready,assigned,need}=plans[team];
    const counts=empty();
    for(const m of ready)counts[m.job]++;
    const slots={...need};
    const carts=counts.escort+s.stock[team]+Number(!s.half&&s.lift[team]);
    if(need.escort)slots.guard=Math.min(need.guard,carts*2);
    if(need.guard)slots.flank=Math.min(need.flank,Math.min(counts.guard,slots.guard)*2);
    if(!s.half)s.stock[team]=Math.min(need.escort,counts.escort)+Number(s.lift[team]);
    const priority=orders(s)[0];
    const breach=counts[priority]<need[priority]&&slots[priority]>=counts[priority];
    // The assigned regiment takes precedence over a reserve. Within a tie
    // share scarce duty with the lowest scoring captain, never the fastest.
    const rank=m=>Number(assigned.get(m)!==m.job);
    for(const m of ready.sort((a,b)=>rank(a)-rank(b)||a.score-b.score||a.n-b.n)){
      if(slots[m.job]>0){
        slots[m.job]--;
        const pledge=m.debt;
        s.points[pledge?.team??team]++;
        m.score++;
        paid.set(m.key,(paid.get(m.key)||0)+1);
        if(pledge){
          m.debt=null;
          effects.unshift('#'+m.n+' repaid #'+pledge.n+' · +1 '+courts[pledge.team]);
          flag(s,m,'repay','Debt paid · +1 '+courts[pledge.team]+'.');
        }else flag(s,m,'score',titles[m.job]+' · +1 '+courts[team]+'.');
      }else if((!need[m.job]||breach||counts[m.job]<=need[m.job])&&s.now>=Math.max(m.joined+10000,m.grace??0)){
        rout(s,m);
        if(m.status==='captive')effects.push('Captive #'+m.n+' · !ransom '+m.n);
      }else flag(s,m,'reserve','Held in reserve. Choose an open post.');
    }
  }
  // The odd-man garrison covers one vacant place per pulse. It cannot
  // replace casualties or active captains who chose the wrong order.
  const seats=roster(s);
  const sizes=[0,1].map(team=>seats.filter(m=>m.team===team).length);
  if(!s.contested){
    if(s.half)s.points[1]++; // Solo rival earns one point per full siege.
  }else if(Math.abs(sizes[0]-sizes[1])===1&&Math.min(...sizes)>0){
    s.points[Number(sizes[1]<sizes[0])]++;
  }
  const outcome=checkDefeat(s);
  if(outcome)return outcome;
  if(!s.half){
    s.half=1;
    event(s,effects[0]??'Convoy crossed · '+s.points.join(' – '));
    return;
  }
  const lead=s.points[0]-s.points[1];
  const winner=lead===0?tieWinner(s):Number(lead<0);
  s.history.push(winner);
  s.seals[winner]++;
  s.lastSeal={city:city(s),winner,points:[...s.points],reason:lead?'service':s.rescues[0]!==s.rescues[1]?'rescues':'favour',
    event:effects[0]??''};
  if(s.seals[winner]===4)return finish(s,winner);
  event(s,courts[winner]+' won '+city(s)+' '+s.points.join('–')+(effects.length?' · '+effects[0]:''));
  s.battle++;
  s.half=0;
  s.favor=(s.firstFavor+s.battle-1)%2;
  s.points=[0,0];
  s.rescues=[0,0];
  s.stock=[0,0];
  s.lift=[false,false];
}

// Process missed boundaries in chronological order, including one-shot
// ransoms placed just before expiry. A paused room never advances this clock.
function tick(s,{now}){
  now=Math.floor(now);
  if(s.winner!=null||!Number.isFinite(now)||now<=s.now)return null;
  if(s.start==null){s.now=now;return null;}
  const before=Math.floor(elapsed(s)/1000),paid=new Map();
  let result,changed=false;
  while(s.now<now){
    const next=s.now+impact(s);
    const captives=roster(s).filter(m=>m.status==='captive');
    s.now=Math.min(now,next,...captives.map(m=>m.resolveAt??m.until));
    for(const m of captives){
      if(m.resolveAt&&s.now>=m.resolveAt){resolve(s,m);changed=true;}
      if(m.status==='captive'&&m.until<=s.now){
        m.status='out';
        flag(s,m,'out','The ransom expired.');
        changed=true;
      }
    }
    if(s.now===next){
      result=battle(s,paid);
      changed=true;
    }else if(changed)result=checkDefeat(s);
    if(result?.end)break;
  }
  if(!changed&&before===Math.floor(elapsed(s)/1000))return null;
  const awards=Array.from(paid,([key,points])=>({key,points}));
  return {awards,points:awards.reduce((sum,a)=>sum+a.points,0),
    ...(changed?{note:s.event}:{}),...result};
}

function next(s,p){
  const m=s.people.get(p.key);
  if(!m||s.winner!=null||!playing(m))return null;
  const projected=forecast(s),plan=assignments(projected,m.team);
  const endangered=roster(s).find(x=>x.status==='captive'&&x.team===m.team&&remaining(s,x)>5&&!x.resolveAt);
  if(endangered&&m.pardon&&!m.offer)return pick('ransom',endangered.n);
  return pick(plan.assigned.get(m)??orders(projected)[0]);
}
function playerChoices(s,p){
  const m=s.people.get(p.key);
  if(!m||s.winner!=null||lost(m))return [];
  const choices=playing(m)?jobs.map(j=>pick(j)):[];
  if(playing(m)&&m.pardon&&!m.offer){
    const targets=roster(s).filter(x=>x.status==='captive').sort((a,b)=>a.until-b.until||a.n-b.n);
    choices.push(...targets.slice(0,4).map(x=>pick('ransom',x.n)));
  }
  for(const verb of ['lift','magic'])if(!invalid(s,'!'+verb,m))choices.push(pick(verb));
  return [...choices,pick('me'),pick('court')];
}
function query(s,p,text){
  if(text==='!court')return city(s)+' · Stag '+s.seals[0]+' seals · Raven '+s.seals[1]+
    ' seals. '+(s.winner!=null?s.event:'!'+orders(s)[0]+' in '+Math.ceil(impact(s)/1000)+'s. '+courts[tieWinner(s)]+' wins ties.');
  if(text!=='!me')return null;
  const m=s.people.get(p?.key);
  if(!m)return hint;
  m.markedUntil=s.now+8000;
  return '#'+m.n+' · '+courts[m.team]+' · '+m.status+' · '+m.score+' service. '+
    (m.status==='captive'?'Ask for !ransom '+m.n+'.':lost(m)?'Join next election.':
      m.debt?'Next point to '+courts[m.debt.team]+'.':next(s,p)?'Try '+next(s,p).cmd+'.':s.event);
}
function member(s,p){
  const m=s.people.get(p.key);
  return {role:courts[m.team]+' captain',team:m.team,level:1+Math.floor(m.score/3),
    detail:'#'+m.n+' · '+m.status+' · !'+m.job};
}
function stats(s,p){
  const m=s.people.get(p.key);
  return {personal:{Court:courts[m.team],Banner:m.n,Status:m.status,Order:'!'+m.job,
    'Next step':next(s,p)?.cmd,Service:m.score,Pardon:m.offer?'Offered':m.pardon?'Ready':'Spent',
    'Home defence':idleIn(s,m)==null?null:idle(s,m)?'Idle · send a new order':'In '+idleIn(s,m)+'s · renew your order',
    Debt:m.debt?'#'+m.debt.n+' · '+courts[m.debt.team]:'None',Rescues:m.rescues,
    'Ransom left':remaining(s,m)?remaining(s,m)+'s':null,'Last action':m.feedback},
    shared:{City:city(s),Battle:s.battle+'/7',Seals:'Stag '+s.seals[0]+' · Raven '+s.seals[1],
      Service:s.points.join(' – '),Favour:courts[s.favor],
      'Next clash':s.winner!=null?'Ended':Math.ceil(impact(s)/1000)+'s · !'+orders(s)[0]}};
}
function view(s){
  const over=s.winner!=null;
  const units=roster(s).map(m=>({n:m.n,team:m.team,status:m.status,job:m.job,score:m.score,
    pardon:m.pardon&&!m.offer,debt:m.debt?.n??0,debtTeam:m.debt?.team??null,
    effect:m.effect,at:m.at,marked:m.markedUntil>s.now,captiveIn:remaining(s,m),
    idle:idle(s,m),idleIn:idleIn(s,m),rescues:m.rescues,offer:m.offer?.n??0}));
  const data=summary(s);
  const prisoner=units.find(m=>m.status==='captive'&&m.captiveIn>5);
  const projected=forecast(s);
  const tip=over?s.event:prisoner?'!ransom '+prisoner.n+' · '+prisoner.captiveIn+'s left':
    projected!==s?'Next · !'+orders(projected)[0]:
    '!'+data.priority+' · '+titles[data.priority];
  const seal={campaign:s.campaign,closed:isClosed(s),battle:s.battle,city:city(s),phase:over?'ended':s.half?'assault':'convoy',
    seconds:over?0:Math.ceil((impact(s)+(1-s.half)*pulse)/1000),impactIn:over?0:Math.ceil(impact(s)/1000),
    favor:s.favor,tieWinner:tieWinner(s),rescues:[...s.rescues],seals:[...s.seals],points:[...s.points],history:[...s.history],...data,units,
    event:s.event,eventAt:s.eventAt,tip,winner:s.winner,champion:s.champion,
    lastSeal:s.lastSeal?{...s.lastSeal,points:[...s.lastSeal.points]}:null};
  const scene={realtime:true,now:s.now,started:s.start!=null,elapsed:elapsed(s),duration:pulse*14,turn:s.turn,seal};
  return {scene,seconds:0,hint,help:hint+' Every 25s, useful service scores. A second rout means captivity. '+
    'Send !ransom with a captive number to claim their next point. !court checks the election.',
    stats:[city(s),'Stag '+s.seals[0],'Raven '+s.seals[1],seal.impactIn+'s'],
    prompt:over?s.event:'Win four seals. '+tip+'.',
    choices:over?[]:jobs.map(j=>pick(j)),actions:over||!prisoner?[]:[pick('ransom',prisoner.n)]};
}

export function sealBulletin(scene,end,seen){
  if(!scene.started)return;
  const v=scene.seal;
  const once=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return once('end',v.winner==null?'Election closed.':v.event);
  if(scene.elapsed<15000)return once('start','The Fourth Seal · '+hint);
  return once(v.battle+'-'+v.phase,v.city+' · '+v.phase+' in '+v.impactIn+'s · '+v.tip+
    '. Seals Stag '+v.seals[0]+', Raven '+v.seals[1]+'.');
}

export const seal={realtime:true,individual:true,keepProgress:true,capacity,
  verbs:[...jobs,'ransom','magic','lift','me','court'],interactions:jobs.map(j=>'!'+j),
  create,join,leave,checkout:(s,p)=>s.people.get(p.key),closed:isClosed,
  canMove:(s,p)=>!lost(s.people.get(p.key)),act,parse,tick,member,view,next,stats,query,playerChoices,
  orderError:(s,cmd,p)=>invalid(s,cmd,s.people.get(p?.key))};
