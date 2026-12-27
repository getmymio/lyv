// Equip one party and keep it alive through three expeditions. Orders persist
// across the bell, so a delayed message always helps on the next delivery.
const pulse=6000,craft=7*pulse,roundLength=craft+4*pulse,capacity=99,chatDelay=5000;
const gear={
  forge:{label:'Blades',title:'Forge',role:'Smith',action:'Forge blades',combat:'Strike the king'},
  ward:{label:'Shields',title:'Ward',role:'Armourer',action:'Make shields',combat:'Block the blow'},
  brew:{label:'Potions',title:'Brew',role:'Apothecary',action:'Brew potions',combat:'Heal the party'},
  rune:{label:'Runes',title:'Rune',role:'Enchanter',action:'Carve runes',combat:'Pierce armour'}
};
const jobs=Object.keys(gear);
const encounters=[
  {threat:'Iron antlers',priority:'ward',power:16,goal:{forge:20,ward:30,brew:10,rune:10},
    tip:'!ward shields the party from the charge.'},
  {threat:'Ashen curse',priority:'rune',power:20,goal:{forge:20,ward:10,brew:10,rune:30},
    tip:'!rune pierces the king’s armour.'},
  {threat:'Crown of fire',priority:'forge',power:23,goal:{forge:30,ward:10,brew:20,rune:10},
    tip:'!forge supplies the killing blow.'}
];
const duration=roundLength*encounters.length;
const hint='!join to gear up the party. !forge blades, !ward shields, !brew potions or !rune charms. !me finds your bench.';
const help='Beat the Cinder King in 3 rounds. Work repeats every 6s. !forge hits, !ward blocks, !brew heals and !rune pierces armour. Fill the priority order to deal full damage. Spend 3 sparks with !rush to double the next two deliveries. !shop checks stock. !me finds your bench.';
const pick=(job,clash)=>job==='rush'?{cmd:'!rush',label:'Double two deliveries'}:
  {cmd:'!'+job,label:clash?gear[job].combat:gear[job].action};
const empty=()=>({forge:0,ward:0,brew:0,rune:0});
const elapsed=s=>s.start==null?0:s.now-s.start;
const encounter=s=>encounters[s.round-1];
const until=s=>(s.round-1)*roundLength+(s.clash?roundLength:craft)-elapsed(s);
const amount=n=>Math.round(n*10)/10;
const roster=s=>[...s.people.values()];

function create({now=0}={}){
  return {now:Math.floor(now),start:null,turn:0,round:1,clash:false,people:new Map(),stock:empty(),
    boss:100,party:100,lastHit:null,outcome:null};
}
function join(s,p,{returning}={}){
  if(s.people.has(p.key)||s.people.size>=capacity||s.outcome)return;
  s.start??=s.now;
  const occupied=new Set(roster(s).map(m=>m.id));
  let id=returning?.id??1;
  if(occupied.has(id)){id=1;while(occupied.has(id))id++;}
  const m=returning??{job:jobs[(id-1)%jobs.length],score:0,sparks:0,rush:0,deliveries:0,markedUntil:0};
  Object.assign(m,{key:p.key,n:Number(p.key),name:p.label,id,at:s.now,effect:'join',
    feedback:gear[m.job].action+'.'});
  s.people.set(p.key,m);
}

function invalid(s,cmd,m){
  if(s.outcome)return 'The shop has closed.';
  if(cmd==='!rush')return m?.sparks===3?'':'Earn three sparks before using !rush.';
  return jobs.some(job=>cmd==='!'+job)?'':'Try !forge, !ward, !brew or !rune.';
}
function parse(s,cmd,{player,returning}={}){
  return invalid(s,cmd,s.people.get(player?.key)??returning)?null:cmd;
}
function act(s,cmd,{player}){
  const m=s.people.get(player.key);
  if(!m)return {error:'Join the shop first.'};
  const error=invalid(s,cmd,m);
  if(error)return {error};
  if(cmd==='!rush'){
    m.sparks=0;
    m.rush=2;
    m.deliveredJob=null;
    m.effect='rush';
    m.at=s.now;
    m.feedback='Double output for the next two deliveries.';
  }else{
    m.job=cmd.slice(1);
    m.feedback=pick(m.job,s.clash).label+'.';
  }
  s.turn++;
  return {note:'Bench '+m.id+' · '+m.feedback};
}

// One delivery is ten units split across the current crew. Existing gear
// never changes value as chatters come and go. All makers on a bench share
// any remaining space equally rather than giving the earliest joiner credit.
function work(s,paid){
  const crew=roster(s),power=empty(),useful=empty(),{goal,priority}=encounter(s);
  for(const m of crew)power[m.job]+=m.rush?2:1;
  for(const job of jobs){
    power[job]/=crew.length;
    if(s.clash)continue;
    const batch=10*power[job];
    const delivered=Math.min(batch,Math.max(0,goal[job]*1.2-s.stock[job]));
    useful[job]=delivered>1e-8?delivered/batch:0;
    s.stock[job]+=delivered;
  }
  for(const m of crew){
    const active=m.rush>0;
    const output=active?2:1;
    const value=(s.clash?1:useful[m.job])*output;
    const earned=Math.round(value*(m.job===priority?4:3));
    m.score+=earned;
    if(earned)paid.set(m.key,(paid.get(m.key)||0)+earned);
    if(value)m.deliveries++;
    // Keep a charge when nothing fits. A delayed job change can still use it.
    if(!active)m.sparks=Math.min(3,m.sparks+1);
    else if(value)m.rush--;
    m.deliveredJob=value?m.job:null;
    m.effect=s.clash?'strike':active&&value?'rush':'work';
    m.at=s.now;
    m.feedback=s.clash?gear[m.job].combat+'.':value?gear[m.job].label+' delivered.':
      gear[m.job].label+' full. Switch benches.';
  }
  return power;
}

// Each clash consumes the equipped loadout over four exchanges. Live orders
// add to the corresponding effect on this hit. Runes amplify blades, shields
// absorb damage first and potions treat injuries in the same exchange.
function fight(s,orders){
  const {goal,power,priority}=encounter(s);
  const strength=job=>s.stock[job]/goal[job]+orders[job]*.4;
  // The forecast names the station that strips the king's 60% resistance.
  // Twelve per hit keeps even a perfect party in play for the third fight.
  const opening=.4+.6*Math.min(1,strength(priority));
  const hit=(1.9+4.7*strength('forge'))*(.45+.75*strength('rune'))*opening;
  const damage=Math.min(s.boss,12,Math.round(hit));
  const blocked=Math.min(power,Math.round(8*strength('ward')));
  const taken=power-blocked;
  const healed=Math.min(100-s.party+taken,Math.round(5*strength('brew')));
  s.lastHit={at:s.now,damage,blocked,taken,healed};
  s.boss-=damage;
  s.party=Math.max(0,s.party-taken+healed);
}

function finish(s,outcome){
  s.outcome=outcome;
  return {end:outcome==='victory'?'won':'lost',note:outcome==='victory'?
    'The Cinder King fell. Party health '+s.party+'%.':outcome==='fallen'?
    'The party fell. Pack shields and potions before the next clash.':
    'The king escaped with '+s.boss+' HP. Combine blades and runes to pierce his armour.'};
}
function deliver(s,paid){
  const orders=work(s,paid);
  if(!s.clash){
    if(until(s)>0)return;
    s.clash=true;
    return {note:'The party equipped your stock. Keep supplying them in battle!'};
  }
  fight(s,orders);
  if(!s.party)return finish(s,'fallen');
  if(!s.boss)return finish(s,'victory');
  if(until(s)>0)return;
  if(s.round===encounters.length)return finish(s,'escaped');
  s.round++;
  s.clash=false;
  s.lastHit=null;
  s.stock=empty();
  const {threat,tip}=encounter(s);
  return {note:threat+' · '+tip};
}
function tick(s,{now}){
  now=Math.floor(now);
  if(s.outcome||!Number.isFinite(now)||now<=s.now)return null;
  if(s.start==null||!s.people.size){
    if(s.start!=null)s.start+=now-s.now;
    s.now=now;
    return null;
  }
  const before=Math.floor(elapsed(s)/1000),paid=new Map();
  let event;
  for(let at=s.start+(Math.floor(elapsed(s)/pulse)+1)*pulse;at<=now;at+=pulse){
    s.now=at;
    event=deliver(s,paid)??event;
    if(s.outcome)break;
  }
  if(!s.outcome)s.now=now;
  if(before===Math.floor(elapsed(s)/1000))return null;
  const awards=Array.from(paid,([key,points])=>({key,points}));
  return {...event,awards,points:awards.reduce((sum,x)=>sum+x.points,0)};
}

function query(s,p,text){
  if(text==='!shop'){
    const {goal,threat,tip}=encounter(s);
    const stock=jobs.map(job=>gear[job].label+' '+amount(s.stock[job])+'/'+goal[job]).join(' · ');
    return threat+' · '+(s.clash?'Clash':'Craft')+' '+Math.ceil(until(s)/1000)+'s · '+stock+
      ' · Party '+s.party+' · King '+s.boss+' · '+tip;
  }
  if(text!=='!me')return null;
  const m=s.people.get(p?.key);
  if(!m)return hint;
  m.markedUntil=s.now+8000;
  s.lastMarked=m.key;
  return 'Bench '+m.id+' · '+gear[m.job].title+' · '+m.score+' pts · '+m.sparks+'/3 sparks · '+
    (m.rush?'Double output for '+m.rush+' more. ':'')+'Try '+next(s,p).cmd;
}
function view(s){
  const {goal,priority,threat,tip}=encounter(s);
  const crew=roster(s).sort((a,b)=>a.id-b.id).map(m=>({
    id:m.id,n:m.n,name:m.name,job:m.job,score:m.score,sparks:m.sparks,rush:m.rush,
    marked:m.markedUntil>s.now,at:m.at,effect:m.effect,deliveredJob:m.deliveredJob??null
  }));
  const stations=jobs.map(job=>({job,label:gear[job].label,count:crew.filter(m=>m.job===job).length,
    stock:amount(s.stock[job]),goal:goal[job],priority:job===priority}));
  const top=s.outcome&&crew.reduce((best,m)=>!best||m.score>best.score?m:best,null);
  const marked=s.people.get(s.lastMarked);
  const callout=marked?.markedUntil>s.now?marked.id:null;
  const solo=crew.length===1&&!s.outcome?soloAdvice(s,s.people.values().next().value):null;
  const shop={crew,stations,solo,callout,round:s.round,phase:s.outcome?'ended':s.clash?'clash':'craft',
    seconds:s.outcome?0:Math.ceil((duration-elapsed(s))/1000),phaseIn:s.outcome?0:Math.ceil(until(s)/1000),
    pulseIn:s.outcome?0:Math.ceil((pulse-elapsed(s)%pulse)/1000),boss:s.boss,party:s.party,
    threat,tip,priority,outcome:s.outcome,lastHit:s.lastHit?{...s.lastHit}:null,
    mvp:top?{id:top.id,name:top.name,score:top.score}:null};
  const scene={realtime:true,now:s.now,started:s.start!=null,elapsed:elapsed(s),duration,turn:s.turn,shop};
  return {scene,seconds:0,hint,help,stats:['Round '+s.round+'/3','King '+s.boss,'Party '+s.party,threat,shop.phaseIn+'s'],
    prompt:s.clash?'Supply the party through four blows. '+tip:'Equip the party before the gates open. '+tip,
    choices:s.outcome?[]:jobs.map(job=>pick(job,s.clash)),actions:s.outcome?[]:[pick('rush')]};
}
function playerChoices(s,p){
  const m=s.people.get(p.key);
  if(!m||s.outcome)return [];
  const choices=jobs.map(job=>pick(job,s.clash));
  if(m.sparks===3)choices.push(pick('rush'));
  choices.push({cmd:'!me',label:'Find my bench'},{cmd:'!shop',label:'Raid report'});
  return choices;
}

// A solo player must switch jobs to cover every supply. Forecast the one
// delivery that can land while the stream catches up. Only recommend a rush
// with sparks already earned, and keep all forecast rewards off the real raid.
function soloAdvice(s,m){
  if(pulse-elapsed(s)%pulse<=chatDelay){
    const forecast={...s,stock:{...s.stock},people:new Map([[m.key,{...m}]])};
    tick(forecast,{now:s.now+chatDelay});
    if(!forecast.outcome)s=forecast;
  }
  const {goal,priority}=encounter(s);
  if(s.clash){
    if(m.sparks===3)return pick('rush');
    if(s.party<22)return pick('ward',true);
    return pick(s.stock.rune/goal.rune<s.stock.forge/goal.forge?'rune':'forge',true);
  }
  // Fit a double delivery. Keep a first batch of shields and runes ahead
  // of overstocking a single station, even with only a few commands per round.
  if(m.sparks===3&&goal[m.job]-s.stock[m.job]>=20)return pick('rush');
  if(!s.stock.ward&&priority==='ward')return pick('ward');
  if(s.stock.forge<goal.forge)return pick('forge');
  if(!s.stock.rune)return pick('rune');
  for(const job of ['ward','rune','brew'])if(s.stock[job]<goal[job])return pick(job);
  return pick(m.sparks===3?'rush':'forge');
}

// Divide the remaining order among the crew. A single global suggestion would
// send everyone to one bench, exhausting that order and neglecting the others.
function next(s,p){
  const m=s.people.get(p.key);
  if(!m||s.outcome)return null;
  if(s.people.size===1)return soloAdvice(s,m);
  const {goal}=encounter(s);
  if(m.sparks===3&&(s.clash||s.stock[m.job]<goal[m.job]))return pick('rush');
  if(s.clash){
    if(s.party<28)return pick(m.id%2?'ward':'brew',true);
    return pick(m.id%2?'forge':'rune',true);
  }
  const gaps=jobs.map(job=>({job,missing:Math.max(0,goal[job]-s.stock[job])})).sort((a,b)=>b.missing-a.missing);
  const total=gaps.reduce((sum,g)=>sum+g.missing,0);
  if(!total)return pick(m.id%2?'forge':'rune');
  const index=roster(s).findIndex(x=>x===m);
  let share=index*total/s.people.size;
  for(const {job,missing} of gaps){
    if(share<missing)return pick(job);
    share-=missing;
  }
  return pick(gaps[0].job);
}
function stats(s,p,{scene}){
  const m=s.people.get(p.key),v=scene.shop;
  return {personal:{Bench:m.id,Job:gear[m.job].title,Sparks:m.sparks+'/3',Rush:m.rush+(m.rush===1?' pulse':' pulses'),
    Deliveries:m.deliveries,Score:m.score,'Next step':next(s,p)?.cmd,'Last action':m.feedback},
    shared:{Party:s.party+'/100',Boss:s.boss+'/100',Round:s.round+'/3',Threat:v.threat,Focus:'!'+v.priority,
      Phase:s.outcome?'Ended':(s.clash?'Clash':'Craft')+' · '+v.phaseIn+'s',
      ...Object.fromEntries(v.stations.map(st=>[st.label,st.stock+'/'+st.goal]))}};
}
function member(s,p){
  const m=s.people.get(p.key);
  return {role:gear[m.job].role,level:1+Math.floor(m.score/25),detail:'Bench '+m.id+' · '+m.sparks+'/3 sparks'};
}
export function shopBulletin(scene,end,seen){
  if(!scene.started)return;
  const v=scene.shop;
  const issue=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return issue('end',end==='won'?'The Cinder King fell! Party health '+v.party+'%.':
    v.outcome==='fallen'?'The party fell. More shields and potions next time!':'The king escaped. Combine !rune and !forge next time!');
  if(v.phase==='clash')return issue('clash'+v.round,
    'Clash '+v.round+' · !forge to strike, !rune to pierce, !ward to block or !brew to heal. King '+v.boss+' HP.');
  if(scene.elapsed<15000)return issue('start','Last Shop Before the Boss · !join to craft. '+v.tip+' !me locates your bench.');
  if(v.phaseIn>20)return issue('round'+v.round,'Round '+v.round+' · '+v.threat+' · '+v.tip+' !shop checks stock.');
  return issue('rush'+v.round,'Clash in '+v.phaseIn+'s. Spend 3 sparks with !rush for two double deliveries.');
}

export const lastshop={realtime:true,individual:true,keepProgress:true,capacity,
  verbs:[...jobs,'rush','me','shop'],interactions:jobs.map(job=>'!'+job),
  create,join,leave:(s,key)=>{s.people.delete(key);},checkout:(s,p)=>s.people.get(p.key),
  tick,act,view,query,parse,member,stats,next,playerChoices,
  orderError:(s,text,p)=>invalid(s,text,s.people.get(p.key))};
