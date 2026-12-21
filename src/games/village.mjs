// Forest Village. A viewer runs one station until they switch jobs.
// Output, exposure and rescue all use the pause-aware room clock.
const nightMs=80000,stormAt=50000,flareAt=32000,batch=6000;
const fronts=[
  {day:-12,storm:-27,loss:[.84,1.68]},
  {day:-19,storm:-38,loss:[1.06,2.16]},
  {day:-28,storm:-52,loss:[1.42,2.94]}
];
const duration=fronts.length*nightMs;
const duties={
  fell:['forest','Logger','Cut timber'],
  hunt:['lake','Hunter','Hunt for meat'],
  mine:['mine','Miner','Dig coal'],
  stoke:['hearth','Firekeeper','Burn 1 coal or 2 timber'],
  cook:['kitchen','Cook','Cook 1 meat'],
  rescue:['tower','Pathfinder','Reach the flare'],
  tend:['clinic','Medic','Treat the coldest worker'],
  rest:['lodge','Resting','Warm up'],
  idle:['lodge','Villager','Choose a duty']
};
const projects={
  walls:['lodge','Line walls','less heat loss'],
  sled:['forest','Fit sleds','safer, larger hauls'],
  beacon:['tower','Rig beacon','stronger rescues']
};
const jobs=Object.keys(duties).filter(k=>k!=='idle');
const verbs=[...jobs,'build','insulate','winter'];
const interactions=['!fell','!hunt','!mine'];
const hint='Keep the fire lit and meals stocked for three nights. Try !fell, !hunt or !mine.';
const help='!fell for timber or !mine for coal, then !stoke. !hunt for meat, then !cook. Each job repeats every 6s. !tend warms workers, !rest warms you. Respond to flares with !rescue. Improve camp with !build walls, !build sled or !build beacon. !winter checks the forecast.';
const clamp=n=>Math.max(0,Math.min(100,n));
const pct=n=>Math.ceil(clamp(n));
const seconds=ms=>Math.ceil(ms/1000)+'s';
const elapsed=s=>s.start==null?0:s.now-s.start;
const nightIndex=s=>Math.min(fronts.length-1,Math.floor(elapsed(s)/nightMs));
const phase=s=>elapsed(s)-nightIndex(s)*nightMs;
const blizzard=s=>phase(s)>=stormAt;
const rescueLeft=s=>s.stranded?nightMs-phase(s):0;
const rescueReady=s=>rescueLeft(s)>=batch&&!s.ended;
const rescueIn=s=>s.ended?null:rescueReady(s)?0:phase(s)<flareAt?flareAt-phase(s):
  nightIndex(s)<fronts.length-1?nightMs-phase(s)+flareAt:null;
const roster=s=>Array.from(s.people.values());
// A quiet spectator creates no demand. Workers who run out of supplies
// drop out of the active scale after a short grace period.
const hands=s=>Math.max(1,roster(s).filter(m=>s.now-m.active<18000).length);
function stores(peak){
  const items=Math.max(6,2+2*peak);
  return {wood:4+16*Math.ceil(peak/4),coal:items,meat:items};
}
const fuel=s=>s.coal+Math.floor(s.wood/2);
const tier=m=>Math.min(5,1+Math.floor(m.batches/6));
const cost=(s,id)=>(4+2*s.buildings[id])*Math.ceil(hands(s)/4);
const meter=(s,id)=>(id==='stoke'?s.heat:s.food);
const scaled=n=>1+.75*(n-1);
const gain=(s,id,n)=>id==='stoke'?(s.coal?36:25)/scaled(n):32/scaled(n);
const workLabel=m=>m.action==='build'?'Builder':duties[m.action][1];
const pick=(id,label=duties[id][2])=>({cmd:'!'+id,label});

function create({now=0,legacy={}}={}){
  return {realtime:true,now:Math.floor(now),start:null,serial:0,turn:0,ended:false,people:new Map(),
    heat:66,food:64,hope:68,wood:2,coal:1,meat:1,rescued:0,stranded:0,party:0,peak:1,capacity:stores(1),
    buildings:{walls:0,sled:0,beacon:0},winters:Number.isSafeInteger(legacy.winters)?legacy.winters:0};
}
function join(s,player,{returning}={}){
  if(s.people.has(player.key))return s.people.get(player.key);
  const n=Number.isSafeInteger(+player.key)&&+player.key>0?+player.key:s.serial+1;
  s.serial=Math.max(s.serial,n);
  const m={key:player.key,n,cold:returning?.cold??0,frozen:returning?.frozen??false,
    batches:returning?.batches??0,rescues:returning?.rescues??0,builds:returning?.builds??0,
    at:s.now,active:-Infinity,action:'idle',place:'lodge',due:Infinity,feedback:'Pick a job to start.'};
  if(m.frozen)assign(s,m,'rest','Warming up in the lodge.');
  s.people.set(player.key,m);
  return m;
}
function leave(s,key){s.people.delete(key);}
function assign(s,m,id,feedback){
  m.action=id;m.at=s.now;m.place=duties[id][0];m.feedback=feedback;
  m.due=id==='idle'?Infinity:s.now+batch;
}
function command(raw){
  const [,verb,arg]=/^!([a-z]+)(?: ([a-z]+))?$/.exec(String(raw).trim().toLowerCase().replace(/\s+/g,' '))||[];
  if(verb==='insulate'&&!arg)return '!build walls';
  if(verb==='build'&&Object.hasOwn(projects,arg))return '!build '+arg;
  return !arg&&jobs.includes(verb)?'!'+verb:null;
}
function invalid(s,cmd,m){
  if(s.ended)return 'Winter has ended.';
  if(!cmd)return 'Choose !fell, !mine, !hunt or check !winter.';
  if(m?.frozen&&cmd!=='!rest')return 'Warm up in the lodge first.';
  if(cmd==='!rest'&&s.start==null)return 'Pick a duty before resting.';
  if(cmd==='!rescue'&&!rescueReady(s))return 'No reachable flare. Check !winter.';
  if(cmd.startsWith('!build ')){
    const id=cmd.slice(7);
    if(s.buildings[id]>=3)return 'Already fully upgraded.';
    if(s.wood<cost(s,id))return 'Need '+cost(s,id)+' timber. Try !fell.';
    if(id==='beacon'&&!s.coal)return 'The beacon also needs 1 coal. Try !mine.';
    const loads=fuel(s)-cost(s,id)/2-Number(id==='beacon');
    if((s.heat<40||blizzard(s))&&loads<Math.ceil(hands(s)/6))return 'Keep emergency fuel in reserve. Try !mine.';
  }
  return '';
}
function parse(s,text,{player}={}){
  const cmd=command(text);
  return invalid(s,cmd,s.people.get(player?.key))?null:cmd;
}
const orderError=(s,text,p)=>invalid(s,command(text),s.people.get(p?.key));
const entryError=(s,text,p,returning)=>invalid(s,command(text),returning);
function act(s,raw,{player}){
  const m=s.people.get(player.key),cmd=command(raw);
  if(!m)return {error:'Join the village first.'};
  const error=invalid(s,cmd,m);
  if(error)return {error};
  const [job,id]=cmd.slice(1).split(' ');
  let points=0;
  s.start??=s.now;
  if(id){
    const [place,title,benefit]=projects[id];
    s.wood-=cost(s,id);
    if(id==='beacon')s.coal--;
    const level=++s.buildings[id];
    m.action='build';m.place=place;m.due=Infinity;m.at=s.now;
    m.builds++;m.batches++;points=5;
    m.feedback=title+' '+level+'/3 · '+benefit;
  }else if(job!==m.action){
    assign(s,m,job,duties[job][2]+' · every 6s');
    if(job!=='rest')m.active=s.now;
  }
  s.turn++;
  return {points,note:'#'+m.n+' · '+m.feedback};
}

function deliver(s,m,n,crew){
  const job=m.action;
  m.due+=batch;
  let points=0;
  if(job==='rest'){
    m.cold=clamp(m.cold-36);
    if(m.cold<=40)m.frozen=false;
    m.feedback=m.cold?'Warming in the lodge':'Ready for a new duty';
    if(!m.cold)assign(s,m,'idle',m.feedback);
    return 0;
  }
  if(job==='stoke'||job==='cook'){
    m.cold=clamp(m.cold-12);
    const fire=job==='stoke';
    if(fire?!fuel(s):!s.meat)m.feedback=fire?'No fuel · !mine or !fell':'No meat · !hunt';
    else if(meter(s,job)>=98)m.feedback=fire?'Furnace full · holding fuel':'Pantry full · holding meat';
    else{
      const amount=gain(s,job,n);
      if(fire){
        if(s.coal)s.coal--;else s.wood-=2;
        s.heat=clamp(s.heat+amount);
      }else{
        s.meat--;s.food=clamp(s.food+amount);
      }
      points=3;
      m.feedback=fire?'Fed the furnace':'Served a hot meal';
    }
  }else if(job==='tend'){
    m.cold=clamp(m.cold-12);
    const patient=crew.reduce((a,p)=>p!==m&&p.cold>(a?.cold||0)?p:a,null);
    if(patient){
      patient.cold=clamp(patient.cold-36);
      if(patient.cold<=40)patient.frozen=false;
      m.feedback='Warmed #'+patient.n;
      points=3;
    }else m.feedback='Everyone is warm';
  }else{
    const {sled,beacon}=s.buildings;
    if(job==='rescue'){
      if(!s.stranded){
        assign(s,m,'idle','The pass is clear');
        return 0;
      }
      const rescued=Math.min(s.stranded,1+beacon);
      s.stranded-=rescued;s.rescued+=rescued;m.rescues+=rescued;
      s.hope=clamp(s.hope+rescued*(9+2*beacon)/s.party);
      s.meat=Math.min(s.meat+rescued,s.capacity.meat);
      points=5*rescued;m.feedback='Brought '+rescued+' home';
      if(!s.stranded)assign(s,m,'idle',m.feedback);
    }else{
      const [item,count]=job==='fell'?['wood',4+sled]:job==='mine'?['coal',2+Number(sled>=2)]:['meat',2+Number(sled>=1)];
      const delivered=Math.min(count,s.capacity[item]-s[item]);
      s[item]+=delivered;
      points=delivered?2:0;
      m.feedback=delivered?'Delivered '+delivered+' '+item:'Stores full · still getting cold outdoors. Try !rest';
    }
    const bite=(blizzard(s)?21:11)+nightIndex(s)*2+(job==='rescue'?12:0);
    m.cold=clamp(m.cold+bite-2*sled-(tier(m)-1));
    if(m.cold>=100){
      m.frozen=true;
      assign(s,m,'rest','Frostbite · warming in the lodge');
    }
  }
  if(points){m.batches++;m.active=s.now;}
  return points;
}

function burn(s,crew){
  const storm=blizzard(s),night=nightIndex(s);
  s.heat=clamp(s.heat-fronts[night].loss[Number(storm)]*(1-.08*s.buildings.walls));
  s.food=clamp(s.food-(storm?1:.7));
  if(!s.heat)s.hope=clamp(s.hope-2);
  if(!s.food)s.hope=clamp(s.hope-1.25);
  if(s.food>=45&&s.heat>=45)s.hope=clamp(s.hope+.06);
  const part=phase(s);
  if(part===flareAt)s.stranded=s.party=Math.ceil(hands(s)/4);
  if(part===0||part===nightMs){
    if(s.stranded)s.hope=clamp(s.hope-12*s.stranded/s.party);
    s.stranded=s.party=0;
    for(const m of crew)if(m.action==='rescue')assign(s,m,'idle','The pass closed at dawn');
  }
}
function finish(s){
  s.ended=true;
  if(!s.hope)return {end:'lost',note:'Hope ran out · '+(!s.heat?'Keep the furnace fed with !mine and !stoke':
    !s.food?'Keep food coming with !hunt and !cook':'Reach the flare with !rescue before dawn')};
  return {end:'won',note:'Thaw at last · '+s.rescued+' rescued over three nights',legacy:{winters:s.winters+1}};
}

// Advance to each event once even if no browser was connected. Deliveries
// at a deadline count before the cold and the final evacuation check.
function tick(s,ctx){
  const now=Math.floor(typeof ctx==='number'?ctx:ctx.now);
  if(s.ended||!Number.isFinite(now)||now<=s.now)return null;
  if(s.start==null){s.now=now;return null;}
  const crew=roster(s),paid=new Map();
  let changed=false,points=0;
  while(s.now<now){
    const second=s.start+(Math.floor(elapsed(s)/1000)+1)*1000;
    let next=second;
    for(const m of crew)next=Math.min(next,m.due);
    if(next>now){s.now=now;break;}
    s.now=next;changed=true;
    const due=crew.filter(m=>m.due===next);
    if(due.length){
      const n=hands(s);
      // Expand storage after real work begins. A departure never discards supplies.
      if(n>s.peak){s.peak=n;s.capacity=stores(n);}
      // If simultaneous, the haulers drop stock first, then furnaces and
      // kitchens draw from it. Medics see the completed outdoor work.
      const priority=m=>m.action==='tend'?2:['cook','stoke'].includes(m.action)?1:0;
      due.sort((a,b)=>priority(a)-priority(b));
      for(const m of due){
        const award=deliver(s,m,n,crew);
        if(award){paid.set(m.key,(paid.get(m.key)||0)+award);points+=award;}
      }
    }
    if(next===second)burn(s,crew);
    if(!s.hope||elapsed(s)>=duration)break;
  }
  if(!changed)return null;
  const result={points,awards:Array.from(paid,([key,points])=>({key,points}))};
  if(!s.hope||elapsed(s)>=duration)Object.assign(result,finish(s));
  return result;
}
function outlook(s){
  const day=nightIndex(s),storm=blizzard(s),front=fronts[day];
  const temperature=storm?front.storm:front.day;
  const nextIn=(storm?nightMs:stormAt)-phase(s);
  const change=storm?(day===2?'Thaw':'Dawn '+fronts[day+1].day+'°C'):'Storm '+front.storm+'°C';
  return {night:day+1,storm,temperature,nextIn,forecast:s.ended?'Winter over':change+' in '+seconds(nextIn)};
}
function alert(s){
  if(s.ended)return s.hope?'The thaw has come':'Hope ran out';
  if(s.start==null)return '';
  if(s.heat<28)return fuel(s)?'Cold · !stoke':'No fuel · !mine';
  if(s.food<28)return s.meat?'Hunger · !cook':'No meat · !hunt';
  if(rescueReady(s))return 'Flare · '+s.stranded+' stranded · !rescue';
  if(roster(s).some(m=>m.cold>=75))return 'Frostbite risk · !tend or !rest';
  if(!blizzard(s)&&stormAt-phase(s)<12000)return 'Storm coming · !stoke';
  return '';
}
function query(s,player,text){
  if(text!=='!winter')return null;
  if(s.start==null)return hint;
  const sky=outlook(s);
  const action=alert(s)||(s.heat<s.food?(fuel(s)?'!stoke':'!mine'):s.meat?'!cook':'!hunt');
  return 'Night '+sky.night+'/3 · '+sky.temperature+'°C · '+sky.forecast+' · Heat '+pct(s.heat)+'%, food '+pct(s.food)+'%, hope '+pct(s.hope)+'% · '+action;
}
function onHold(s,job){
  if(job==='stoke'||job==='cook')return meter(s,job)>=98||!(job==='stoke'?fuel(s):s.meat);
  const store={fell:'wood',hunt:'meat',mine:'coal'}[job];
  return !!store&&s[store]>=s.capacity[store];
}
function view(s){
  const sky=outlook(s),heat=pct(s.heat),food=pct(s.food),hope=pct(s.hope);
  const {now,turn,wood,coal,meat,rescued,stranded}=s;
  const scene={realtime:true,turn,now,started:s.start!=null,elapsed:elapsed(s),duration,...sky,heat,food,hope,wood,coal,meat,
    rescued,stranded,rescueReady:rescueReady(s),rescueIn:rescueIn(s),rescueLeft:rescueLeft(s),
    project:Object.keys(projects).find(id=>!invalid(s,'!build '+id))||null,
    buildings:{...s.buildings},capacity:{...s.capacity},alert:alert(s),assets:roster(s).map(m=>{
      const held=!s.ended&&onHold(s,m.action);
      return {held,n:m.n,action:m.action,place:m.place,cold:pct(m.cold),at:m.at,level:tier(m),
        working:!held&&!s.ended&&m.due<Infinity&&m.action!=='rest'};
    })};
  return {seconds:0,stats:['Night '+sky.night+'/3',sky.temperature+'°C','Heat '+heat+'%','Food '+food+'%','Hope '+hope+'%'],
    prompt:'Survive three nights until the thaw. Keep hope above zero.',hint,help,scene,
    choices:s.ended?[]:['fell','hunt','mine','stoke','cook',...(rescueReady(s)?['rescue']:[])].map(id=>pick(id)),
    actions:s.ended?[]:[pick('tend'),pick('rest'),pick('build walls','Line walls')]};
}
function member(s,p){
  const m=s.people.get(p.key);
  if(m)return {role:workLabel(m),level:tier(m),detail:m.batches+' batches · '+m.rescues+' rescued'};
}
function buildChoice(s,id){
  return pick('build '+id,projects[id][1]+' · '+cost(s,id)+' timber'+(id==='beacon'?' + 1 coal':''));
}

// Advice is opt-in. It also powers rehearsal volunteers using real commands.
// Account for workers already covering each shortage before suggesting a job.
function next(s,p){
  const m=s.people.get(p.key);
  if(!m||s.ended||m.frozen||m.due<Infinity&&s.now-m.at<batch)return null;
  const crew=roster(s),n=Math.min(crew.length,hands(s)+Number(s.now-m.active>=18000));
  const assigned=id=>crew.filter(q=>q!==m&&q.action===id).length;
  const otherFuel=fuel(s)-assigned('stoke');
  const otherMeat=s.meat-assigned('cook');
  const heat=s.heat+Math.min(fuel(s),assigned('stoke'))*gain(s,'stoke',n);
  const food=s.food+Math.min(s.meat,assigned('cook'))*gain(s,'cook',n);
  const fire=otherFuel>0?'stoke':'mine',kitchen=otherMeat>0?'cook':'hunt';
  const cold=m.cold>=72;
  function recommend(id){
    if(cold&&['mine','hunt','fell','rescue'].includes(id))id='rest';
    return id===m.action?null:pick(id);
  }
  if(heat<40&&heat<food+8)return recommend(fire);
  if(food<36)return recommend(kitchen);
  if(rescueReady(s)&&s.stranded>assigned('rescue')*(1+s.buildings.beacon)&&!cold)return recommend('rescue');
  if(heat<64)return recommend(fire);
  if(food<56)return recommend(kitchen);
  if(crew.filter(q=>q!==m&&q.cold>55).length>assigned('tend')*2)return recommend('tend');
  if(cold)return recommend('rest');
  const build=['walls','sled','beacon'].find(id=>s.buildings[id]<3);
  if(build&&!invalid(s,'!build '+build,m))return buildChoice(s,build);
  if(build&&assigned('fell')<Math.ceil(n/5))return recommend('fell');
  if(otherFuel+assigned('mine')*2<n*.6)return recommend('mine');
  if(otherMeat+assigned('hunt')*2<n*.5)return recommend('hunt');
  if(heat<88&&otherFuel>0)return recommend('stoke');
  if(food<86&&otherMeat>0)return recommend('cook');
  const slots=['mine','hunt','fell','stoke','cook','tend'];
  return recommend(slots[(m.n+Math.floor(elapsed(s)/30000))%slots.length]);
}
function playerChoices(s,p){
  const m=s.people.get(p.key);
  if(!m||s.ended)return [];
  const choices=jobs.filter(id=>!invalid(s,'!'+id,m)).map(id=>pick(id));
  for(const id of Object.keys(projects))if(!invalid(s,'!build '+id,m))choices.push(buildChoice(s,id));
  const suggestion=next(s,p);
  const start=choices.findIndex(row=>row.cmd===suggestion?.cmd);
  if(start>0)choices.unshift(...choices.splice(start,1));
  return choices;
}
function stats(s,p){
  const m=s.people.get(p.key),sky=outlook(s),build=id=>s.buildings[id]+' / 3';
  const window=rescueReady(s)?s.stranded+' stranded · '+seconds(rescueLeft(s)):
    rescueIn(s)==null?'Pass closed':s.start==null?'First flare after 32s':'Flare in '+seconds(rescueIn(s));
  return {personal:{Duty:workLabel(m),Cold:pct(m.cold)+'%',Level:tier(m),
    'Next batch':m.due<Infinity&&!s.ended?seconds(m.due-s.now):'—',
    'Next step':s.ended?null:next(s,p)?.cmd||'Stay on duty',Batches:m.batches,
    Rescues:m.rescues,Builds:m.builds,'Last action':m.feedback},
    shared:{Night:sky.night+' / 3',Weather:sky.temperature+'°C · '+(sky.storm?'Storm':'Daylight'),
      Forecast:sky.forecast,Heat:pct(s.heat)+'%',Food:pct(s.food)+'%',Hope:pct(s.hope)+'%',
      Wood:s.wood,Coal:s.coal,Meat:s.meat,Walls:build('walls'),Sled:build('sled'),
      Beacon:build('beacon'),Rescued:s.rescued,'Rescue window':window,Alert:alert(s)||null}};
}

export const village={realtime:true,individual:true,keepProgress:true,capacity:80,verbs,interactions,
  create,join,leave,checkout:(s,p)=>s.people.get(p.key),tick,act,view,query,member,
  parse,orderError,entryError,next,stats,playerChoices};
