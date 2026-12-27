// Every chatter holds one flat. Powering the roof costs time spent helping a
// neighbour. A lost flat changes sides and can lure the next wave to a rival.
// The first hits cost planks, then wounds. A mid-game supply drop buys time
// before the double hits. Clock, cooldown and pause belong to the room.
const pulse=6000,interval=30000,warning=interval-pulse,duration=240000;
// Each 6s pulse contributes up to 4% depending on the share of living
// tenants cranking. That leaves fifteen full pulses for repairs and supply runs.
const requiredPulses=25,capacity=99,stock=4;
const threats=['Street rush','Stairwell breach','Service shaft','Supply drop','Rooftop breach',
  'Broken shutters','Double knock','Last stand'];
const labels={power:'Crank the radio',board:'Board your door',search:'Find two supplies',
  cover:'Board a neighbour’s door',heal:'Treat a wound',claw:'Claw a door',
  jam:'Jam a channel',howl:'Hunt the weakest door'};
const human=['power','board','search','cover','heal'],enemy=['claw','jam','howl'];
const hint='!join a flat. Send the distress call in four minutes. !board protects you. !power charges the radio. !me finds your window.';
const channel=id=>Math.ceil(id/9);
const pick=(job,id)=>({cmd:'!'+job+(id?' '+id:''),label:labels[job]});
const elapsed=s=>s.start==null?0:s.now-s.start;
const until=s=>s.wave*interval-elapsed(s);
// Orders are for the current wave until its warning, then the following wave.
// A hunter already locked on a door gives it protection on that following wave.
const huntWave=s=>s.outcome?null:until(s)>warning?s.wave:s.wave<threats.length?s.wave+1:null;
const protectedDoor=(s,m)=>!!(until(s)>warning?m.rest:m.attacker);
const radio=s=>Math.min(100,Math.floor(s.charge*100/requiredPulses+1e-8));
const roster=s=>[...s.people.values()];
const living=s=>roster(s).filter(m=>!m.infected);
const flat=(s,id)=>s.flats.get(id);
const jobLabel=m=>labels[m.job]+(m.target?' #'+m.target:'');
const show=(s,m,effect)=>{m.effect=effect;m.at=s.now;};
const assign=(m,job,target=null)=>{m.job=job;m.target=target;};

function create({now=0,random=Math.random}={}){
  return {people:new Map(),flats:new Map(),away:new Set(),start:null,now:Math.floor(now),wave:1,turn:0,
    offset:random()<.5?0:1,charge:0,jams:new Map(),outcome:null};
}

// Strikes alternate sides of the stairwell. Flat numbers and radio channels
// are independent of the two layouts or a changing head count.
function forecast(s,m){
  if(m.infected||until(s)<=warning)return 0;
  if(s.wave===1)return 1;
  // Stagger the quiet windows so a neighbour can cover an exposed door.
  // Larger groups can spare a quarter of their workers on every approach.
  if(s.wave===4||s.people.size>=5&&(m.id+s.wave+s.offset)%4===0)return 0;
  if(s.wave===6)return 1;
  if([2,3].includes(s.wave))return 1+(m.id+s.wave+s.offset)%2;
  return 2;
}

function join(s,p,{returning}={}){
  if(s.people.has(p.key)||s.people.size>=capacity||s.outcome)return;
  s.start??=s.now;
  let id=returning?.id??1;
  if(flat(s,id)){id=1;while(flat(s,id))id++;}
  // Locked attacks reference their hunter until impact, even after a rejoin.
  const m=returning??{hp:2,door:1,supplies:3,infected:false,job:'power',target:null,
    survivorPoints:0,infectedPoints:0,rescues:0,effect:'',at:s.now,markedUntil:0,
    feedback:'Cranking the radio.'};
  Object.assign(m,{key:p.key,n:Number(p.key),name:p.label,id});
  if(returning){
    s.away.delete(m);
    // A locked hit or jam may have scored while its owner was away.
    p.score=m.survivorPoints+m.infectedPoints;
  }
  else{
    m.danger=forecast(s,m);
    m.attacker=null;
  }
  s.people.set(p.key,m);
  s.flats.set(id,m);
}

function leave(s,key){
  const m=s.people.get(key);
  if(!m)return;
  if(!m.infected)s.away.add(m);
  // Keep committed inbound damage, but don't apply an old outgoing order
  // to the next person who happens to occupy the same room.
  if(m.target)assign(m,m.infected?'howl':'power');
  m.delivery=null;
  s.people.delete(key);
  s.flats.delete(m.id);
  clearLostTargets(s);
  if(s.people.size&&!living(s).length)return finish(s,'infected');
}

// An empty room, a newly infected tenant and the last survivor leaving a
// channel all invalidate repeat orders. Never hand them to a new occupant.
function clearLostTargets(s){
  const channels=new Set(living(s).map(m=>channel(m.id)));
  for(const m of s.people.values()){
    if(!m.target)continue;
    const target=flat(s,m.target);
    if(m.job==='jam'?channels.has(m.target):target&&!target.infected)continue;
    assign(m,m.infected?'howl':'power');
    m.feedback=m.infected?'Target gone. Hunting the weakest door.':'Target gone. Back on radio duty.';
  }
}

function command(raw){
  const [,job,arg]=/^!([a-z]+)(?: #?(\d{1,2}))?$/.exec(String(raw).trim().toLowerCase())||[];
  if(!Object.hasOwn(labels,job)||arg&&(!Number(arg)||!['cover','heal','claw','jam'].includes(job))||
    !arg&&['claw','cover','jam'].includes(job))return null;
  return pick(job,Number(arg)).cmd;
}
function invalid(s,cmd,m){
  if(s.outcome)return 'The broadcast has ended.';
  if(!cmd)return 'Use !me to find your room and !game for orders.';
  const [job,id]=cmd.slice(1).split(' '),target=flat(s,Number(id));
  if(m?.infected?!enemy.includes(job):!human.includes(job))
    return m?.infected?'You turned. Try !claw, !jam or !howl.':'Only infected rooms can attack.';
  if(m?.infected&&!huntWave(s))return 'Final wave locked. Wait for impact.';
  if(job==='jam')return living(s).some(r=>channel(r.id)===Number(id))?'':'Choose a channel with survivors.';
  if(id&&(!target||target.infected))return 'Choose a living neighbour.';
  if(job==='claw')return protectedDoor(s,target)?'Room '+id+' is protected for wave '+huntWave(s)+'. Try !jam '+channel(target.id)+'.':'';
  if(job==='cover'&&target?.id===m?.id)return 'Use !board to protect your own door.';
  if(['board','cover','heal'].includes(job)&&m?.supplies===0)return 'Out of supplies. Try !search.';
  if(job==='heal'&&((target||m)?.hp??2)>=2)return 'No wound to treat.';
  return '';
}
function parse(s,text,{player,returning}={}){
  const cmd=command(text);
  return invalid(s,cmd,s.people.get(player?.key)??returning)?null:cmd;
}
function act(s,text,{player}){
  const m=s.people.get(player.key),cmd=command(text);
  if(!m)return {error:'Join the tower first.'};
  const error=invalid(s,cmd,m);
  if(error)return {error};
  const [job,id]=cmd.slice(1).split(' ');
  assign(m,job,Number(id)||null);
  s.turn++;
  m.feedback=jobLabel(m)+(m.infected?' · Wave '+huntWave(s):'');
  return {note:'Room '+m.id+' · '+m.feedback};
}

function award(m,points,paid){
  if(m.infected)m.infectedPoints+=points;
  else m.survivorPoints+=points;
  paid.set(m.key,(paid.get(m.key)||0)+points);
}

// Explicit targets get priority over howls. Once announced, even a changed
// order cannot move a strike. One hit per flat and one jam per channel.
function lockAttacks(s,crew){
  const hunters=roster(s).filter(m=>m.infected);
  const strike=(m,target)=>{
    if(!target||target.infected||target.attacker||target.rest)return;
    target.danger++;
    target.attacker=m;
    show(s,m,m.job);
  };
  for(const m of hunters){
    if(m.job==='claw')strike(m,flat(s,m.target));
    if(m.job==='jam'&&!s.jams.has(m.target))s.jams.set(m.target,m);
  }
  const open=crew.filter(m=>!m.attacker&&!m.rest&&m.danger)
    .sort((a,b)=>b.hp+b.door-a.hp-a.door||b.id-a.id);
  for(const m of hunters)if(m.job==='howl')strike(m,open.pop());
}

function crank(s,m,paid){
  assign(m,'power');
  award(m,1,paid);
  show(s,m,'power');
  m.feedback='One pulse sent.';
  return 1;
}
function work(s,m,paid){
  const job=m.job;
  if(job==='power')return crank(s,m,paid);
  if(job==='search'){
    const found=Math.min(2,stock-m.supplies);
    if(!found)return crank(s,m,paid);
    m.supplies+=found;
    show(s,m,job);
    m.feedback='Found '+found+' supplies.';
    if(m.supplies===stock)assign(m,'power');
    return 0;
  }
  const target=m.target?flat(s,m.target):m;
  const field=job==='heal'?'hp':'door';
  // A second neighbour may have finished the exact same job while this
  // command was in transit. The spare worker still contributes a pulse.
  if(!target||target.infected||target[field]>=2||!m.supplies)return crank(s,m,paid);
  const band=channel(target.id),jammer=s.jams.get(band);
  if(jammer&&field==='door'){
    s.jams.delete(band);
    award(jammer,1,paid);
    show(s,jammer,'jam');
    show(s,m,'jam');
    m.feedback='Channel jammed. Retrying in 6s.';
    return 0;
  }
  m.supplies--;
  target[field]++;
  show(s,m,job);
  if(m!==target){
    m.delivery={id:target.id,n:target.n,job,at:s.now};
    show(s,target,field==='hp'?'heal':'board');
    m.rescues++;
  }
  award(m,m===target?1:3,paid);
  m.feedback=(job==='heal'?'Treated':'Reinforced')+' room '+target.id+'.';
  if(target[field]===2||!m.supplies)assign(m,'power');
  return 0;
}

function strikeDoor(s,m,paid){
  const hits=Math.max(0,m.danger-m.door);
  m.door=Math.max(0,m.door-m.danger);
  m.hp=Math.max(0,m.hp-hits);
  // No two consecutive player hits. A wounded survivor has a full wave
  // to replenish materials, treat a wound and rebuild both boards.
  m.rest=!!m.attacker;
  if(m.attacker)award(m.attacker,m.hp?1:3,paid);
  m.attacker=null;
  if(m.danger)show(s,m,hits?'hit':'block');
  m.danger=0;
  if(!m.hp){
    m.infected=true;
    assign(m,'howl');
    show(s,m,'turn');
    m.feedback='Infected. Choose a flat to claw or jam a channel.';
  }
}
function attack(s,crew,paid){
  s.jams.clear();
  const turned=[];
  // Leaving removes a flat from the broadcast and radio split. Already
  // scheduled attacks and subsequent street waves still reach the tenant.
  for(const m of s.away){
    strikeDoor(s,m,paid);
    if(m.infected)s.away.delete(m);
  }
  for(const m of crew){
    strikeDoor(s,m,paid);
    if(m.infected)turned.push(m.id);
    else award(m,2,paid);
  }
  if(turned.length===crew.length)return finish(s,'infected',turned);
  if(s.wave===threats.length)return finish(s,'blackout',turned);
  s.wave++;
  for(const m of s.away)m.danger=forecast(s,m);
  for(const m of crew){
    if(m.infected)continue;
    if(s.wave===4)m.supplies=Math.min(stock,m.supplies+1);
    m.danger=forecast(s,m);
  }
  if(turned.length)clearLostTargets(s);
  return {note:turned.length?'Room '+turned[0]+' turned'+(turned.length>1?' with '+(turned.length-1)+' others':'')+'.':
    'Wave '+s.wave+' · '+threats[s.wave-1]};
}
function finish(s,outcome,turned=[]){
  s.outcome=outcome;
  const sent=outcome==='sent';
  // Survivors lost on this attack were defending the radio until impact.
  const winners=roster(s).filter(m=>m.infected!==sent&&!turned.includes(m.id)).map(m=>m.key);
  return {end:sent?'won':'lost',winners,note:sent?'Distress call received. '+winners.length+' rescued.':
    outcome==='infected'?'Every window went red. The infected win.':'Blackout. The call stopped at '+radio(s)+'%.'};
}

// A pulse at a deadline counts first. Catch up deterministically after a
// delayed tick, without simulating each frame or depending on browser polls.
function tick(s,{now}){
  now=Math.floor(now);
  if(s.outcome||!Number.isFinite(now)||now<=s.now)return null;
  if(s.start==null){s.now=now;return null;}
  if(!s.people.size){
    s.start+=now-s.now;
    s.now=now;
    return null;
  }
  const before=Math.floor(elapsed(s)/1000),paid=new Map();
  let event={};
  for(let at=s.start+(Math.floor(elapsed(s)/pulse)+1)*pulse;at<=now;at+=pulse){
    s.now=at;
    const crew=living(s);
    if(!crew.length){
      event=finish(s,'infected');
      break;
    }
    if(until(s)===warning)lockAttacks(s,crew);
    let cranks=0;
    for(const m of crew)cranks+=work(s,m,paid);
    s.charge+=cranks/crew.length;
    if(radio(s)===100)event=finish(s,'sent');
    else if(until(s)===0)event=attack(s,crew,paid);
    if(s.outcome)break;
  }
  if(!s.outcome)s.now=now;
  if(Math.floor(elapsed(s)/1000)===before)return null;
  const awards=Array.from(paid,([key,points])=>({key,points}));
  return {...event,awards,points:awards.reduce((sum,x)=>sum+x.points,0)};
}

function summary(s){
  const survivors=living(s).length;
  return {survivors,infected:s.people.size-survivors,power:radio(s),seconds:Math.ceil((duration-elapsed(s))/1000),
    wave:s.wave,huntWave:huntWave(s),threat:threats[s.wave-1],attackIn:s.outcome?0:Math.ceil(until(s)/1000),
    pulseIn:s.outcome?0:Math.ceil((pulse-elapsed(s)%pulse)/1000),outcome:s.outcome};
}
function query(s,p,text){
  if(text==='!radio'){
    const v=summary(s);
    return 'Radio '+v.power+'% · '+v.seconds+'s to blackout · '+v.threat+' in '+v.attackIn+'s · '+v.survivors+' alive.';
  }
  if(text!=='!me')return null;
  const m=s.people.get(p?.key);
  if(!m)return hint;
  m.markedUntil=s.now+8000;
  return 'Room '+m.id+' · Channel '+channel(m.id)+' · '+jobLabel(m)+' · '+(m.infected?
    m.infectedPoints+' hunt pts · '+(huntWave(s)?'Orders for wave '+huntWave(s):'Final wave locked'):
    m.hp+'/2 HP · '+m.door+'/2 boards · '+m.supplies+' supplies · '+m.danger+' incoming');
}
function view(s){
  const rooms=roster(s).sort((a,b)=>a.id-b.id).map(m=>({
    id:m.id,n:m.n,name:m.name,infected:m.infected,job:m.job,target:m.target,door:m.door,hp:m.hp,
    supplies:m.supplies,danger:s.outcome?0:m.danger,channel:channel(m.id),jammed:s.jams.has(channel(m.id)),
    protected:!m.infected&&protectedDoor(s,m),marked:m.markedUntil>s.now,effect:m.effect,at:m.at,
    survivorPoints:m.survivorPoints,infectedPoints:m.infectedPoints,
    ...(m.delivery&&s.now-m.delivery.at<1600&&flat(s,m.delivery.id)?.n===m.delivery.n?{delivery:m.delivery}:{})
  }));
  const v=summary(s);
  const target=rooms.find(r=>!r.infected),wound=rooms.find(r=>r.hp===1);
  const claw=rooms.find(r=>!r.infected&&!r.protected);
  const hunt=v.infected&&v.huntWave&&target?
    [...(claw?[pick('claw',claw.id)]:[]),pick('jam',target.channel),pick('howl')]:[];
  const huntOrders=hunt.map(a=>a.cmd);
  const scene={realtime:true,now:s.now,started:s.start!=null,elapsed:elapsed(s),duration,turn:s.turn,
    tower:{rooms,...v,huntOrders}};
  const help='!join to crank the roof radio. Every 6s, !power charges it or !search finds two supplies. '+
    'Spend one per !board or !heal.'+(v.survivors>1?' Try !cover '+target.id+' to help a neighbour.':'')+
    (hunt.length?' Infected orders for wave '+v.huntWave+': '+huntOrders.join(', ')+'.':'')+
    ' !me finds your room. !radio checks the countdown.';
  return {scene,seconds:0,hint,help,stats:['Radio '+v.power+'%',v.survivors+' alive',v.infected+' infected',
    'Wave '+v.wave+'/8',v.seconds+'s left'],prompt:'Send the roof signal before blackout. Red windows hunt the survivors.',
    choices:s.outcome?[]:[pick('power'),pick('board'),pick('search')],
    actions:s.outcome?[]:[...(v.survivors>1?[pick('cover',target.id)]:[]),...(wound?[pick('heal',wound.id)]:[]),...hunt]};
}
function member(s,p){
  const m=s.people.get(p.key);
  return {role:m.infected?'Infected':'Survivor',level:1,detail:'Room '+m.id+' · '+jobLabel(m)};
}
function playerChoices(s,p){
  const m=s.people.get(p.key);
  if(!m||s.outcome)return [];
  const risk=r=>r.hp+r.door-r.danger;
  const others=living(s).filter(q=>q!==m).sort((a,b)=>risk(a)-risk(b)||a.id-b.id);
  if(m.infected){
    if(!huntWave(s))return [];
    const top=others.filter(r=>!protectedDoor(s,r)).slice(0,3);
    const bands=new Set(others.slice(0,3).map(r=>channel(r.id)));
    return [...top.map(r=>pick('claw',r.id)),pick('howl'),...Array.from(bands,id=>pick('jam',id))];
  }
  const choices=[pick('power')];
  if(m.supplies<stock)choices.push(pick('search'));
  if(m.supplies){
    if(m.door<2)choices.push(pick('board'));
    if(m.hp<2)choices.push(pick('heal'));
    for(const r of others.filter(r=>r.door<2).slice(0,2))choices.push(pick('cover',r.id));
    const wounded=others.find(r=>r.hp<2);
    if(wounded)choices.push(pick('heal',wounded.id));
  }
  return choices;
}
function next(s,p){
  const m=s.people.get(p.key);
  if(!m||s.outcome)return null;
  const choices=playerChoices(s,p);
  if(m.infected)return choices.length?choices[(m.id+s.wave)%choices.length]:null;
  if(!m.supplies&&until(s)>pulse)return pick('search');
  if(m.supplies&&m.door<m.danger&&m.door<2)return pick('board');
  if(m.supplies&&m.hp<2)return pick('heal');
  if(m.supplies&&m.id%3===1){
    const rescue=choices.find(c=>c.cmd.startsWith('!cover '));
    const r=rescue&&flat(s,Number(rescue.cmd.split(' ')[1]));
    if(r&&r.danger>r.door)return rescue;
  }
  return pick('power');
}
function stats(s,p){
  const m=s.people.get(p.key),v=summary(s),alive=!m.infected;
  return {personal:{Room:m.id,Status:alive?'Survivor':'Infected',Channel:channel(m.id),
    Order:jobLabel(m),'Next step':next(s,p)?.cmd,
    'Hunt orders':alive||s.outcome?null:v.huntWave?'Wave '+v.huntWave:'Final wave locked',
    Health:alive?m.hp+'/2':null,Door:alive?m.door+'/2':null,
    Supplies:alive?m.supplies+'/4':null,Incoming:alive&&!s.outcome?m.danger:null,Rescues:m.rescues,
    'Survivor points':m.survivorPoints,'Infected points':m.infectedPoints,'Last action':m.feedback},
    shared:{Radio:v.power+'%',Survivors:v.survivors,Infected:v.infected,Blackout:v.seconds+'s',
      Wave:v.wave+'/8',Attack:s.outcome?null:v.attackIn+'s',Threat:v.threat}};
}

export function towerBulletin(scene,end,seen){
  if(!scene.started)return;
  const v=scene.tower;
  const issue=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return issue('end',end==='won'?'Signal received! '+v.survivors+' survivors.':'Dead air. The tower fell at '+v.power+'%.');
  if(scene.elapsed<15000)return issue('start','Dead Air Tower · !join a flat. !power cranks the radio. !board blocks a hit, !search finds supplies. !me locates you.');
  if(v.infected&&v.huntWave&&!seen.has('turn')){
    const survivor=v.rooms.find(m=>!m.infected);
    const mark=v.rooms.find(m=>!m.infected&&!m.protected);
    if(survivor)return issue('turn','Red windows have turned! Wave '+v.huntWave+' orders: '+
      (mark?'!claw '+mark.id+' to mark a flat, ':'')+'!jam '+survivor.channel+' to slow repairs or !howl to hunt.');
  }
  if(v.wave===4){
    const wound=v.rooms.find(m=>m.hp===1);
    const order=wound?'Try !heal '+wound.id+' to treat a wound.':'Use !power to charge the radio.';
    return issue('drop','Supply drop! One spare kit per survivor. '+order);
  }
  if(v.seconds<55)return issue('last',v.seconds+'s to blackout. Radio at '+v.power+'%. Turn the crank with !power.');
  const risk=v.rooms.find(m=>!m.infected&&m.danger>=m.hp+m.door);
  if(risk&&v.attackIn>=15)return issue('rescue'+v.wave,'Room '+risk.id+' needs help. Send !cover '+risk.id+' before the next attack.');
}

export const tower={realtime:true,individual:true,keepProgress:true,capacity,
  verbs:[...human,...enemy,'me','radio'],interactions:['!board','!search','!cover','!heal','!claw','!jam','!howl'],
  create,join,leave,checkout:(s,p)=>s.people.get(p.key),
  tick,act,view,query,member,parse,orderError:(s,text,p)=>invalid(s,command(text),s.people.get(p.key)),
  next,stats,playerChoices};
