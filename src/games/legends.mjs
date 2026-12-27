import {advance,begin,climbing,escape,finish,forecast,pull,roof,route,routePlan,strideMs,summit,summitMove} from './climb-survival.mjs';
import {actionMs} from './live-time.mjs';
import {dungeon} from './dungeon.mjs';

// Live races resolve each command on arrival. Archived turn replays
// still use their shared starting positions and simultaneous landings.
const limit=32;
const pick=(cmd,label)=>({cmd:'!'+cmd,label});
const entries=s=>Object.entries(s.members);
const trail=(n,side,seed)=>{
  if(n<=0||n>=summit)return 'camp';
  const m=(n*13+Math.floor(n/3)*7+side*5+seed)%11;
  return m<3?'ice':m<5?'spring':m===5?'camp':m===6?'crystal':'stone';
};
const wind=(s,t=s.realtime?Math.floor((s.now-(s.startedAt??s.now))/6000):s.t)=>[0,1,0,-1,-1,0,1,0,-1,1][(s.seed+t)%10];
const tile=(s,n,side)=>trail(n,side,s.seed);
const ledges=s=>Array.from({length:11},(_,i)=>[tile(s,s.cut+i,0),tile(s,s.cut+i,1)]);
const tools=['!rope','!spikes'];
const climbs=[pick('hop','+1 · gain 1'),pick('vault','+2 · costs 2'),pick('dash','+3 · costs 4'),
  pick('turn','Dodge and swap ridges'),pick('rest','Recover 4'),pick('brace','Block, counter · gain 2')];
const push=pick('push','Shove nearest · costs 2');
const hiking=[pick('rope','Limit a shove to 1'),pick('spikes','Grip ice')];
const units=s=>entries(s).filter(([,m])=>!m.out).map(([key,m])=>({
  n:+key,level:m.level,side:m.side,gear:m.gear,energy:m.energy,shards:m.shards,
  protected:m.protected,cooldown:m.cooldown,...(s.realtime?{braced:m.braceUntil>s.now,dodging:m.dodgeUntil>s.now,
    steps:m.steps,anchored:m.anchored,safe:m.safe,frost:m.frost}:{})
}));
const canReach=(m,t)=>t&&m!==t&&climbing(t)&&!t.protected&&m.side===t.side&&
  t.level>=m.level&&t.level<=m.level+1;
function targets(s,p){
  const m=s.members[p?.key],n=Number(p?.key);
  if(!m||!climbing(m)||m.cooldown||m.energy<2||s.ended)return [];
  // Prefer the same ledge. Cycle forward through seat numbers on ties so
  // a busy starting ledge never directs every automatic push at seat one.
  return entries(s).filter(([,t])=>canReach(m,t)).sort(([a,x],[b,y])=>
    x.level-y.level||Number(+a<n)-Number(+b<n)||+a-+b).map(([key])=>+key);
}
function syntax(cmd){
  if(cmd==='!push nearest')return true;
  if(/^!(hop|vault|dash)( (left|right))?$|^!(turn|rest|brace)$|^!push( #?[1-9]\d*)?$/.test(cmd))return true;
  const match=/^!jump (\d{1,2}) (\d{1,3})$/.exec(cmd);
  return !!match&&+match[1]>=20&&+match[1]<=89&&+match[2]>0&&+match[2]<=100;
}
function orderError(s,cmd,p){
  if(s.ended)return 'The climb is over.';
  if(!syntax(cmd)&&!(s.realtime&&/^!climb( (left|right))?$/.test(cmd)))return 'Try !hop left, !turn, !brace or !push 7.';
  // A first command can also join. The room checks again after assigning
  // the new seat and restoring any previous gear and cooldowns.
  const m=s.members[p?.key];
  if(!m)return '';
  if(m.out)return m.last||'You fell below the red line.';
  if(m.safe)return 'You are safe at the summit.';
  if(!cmd.startsWith('!push'))return '';
  if(m.cooldown)return 'Push is cooling down. Take another action this turn.';
  if(m.energy<2)return 'Push needs 2 stamina. Try !brace or !rest.';
  if(cmd==='!push'||cmd==='!push nearest')return targets(s,p).length?'':'No one in reach on your ridge.';
  const t=s.members[cmd.slice(6).replace('#','')];
  if(t===m)return 'Choose another climber.';
  if(!t||!climbing(t))return 'That climber is out of play.';
  if(t.protected)return s.realtime?'That climber is protected for 1.6s after a hit.':'That climber is protected this turn.';
  if(!canReach(m,t))return 'Choose your ridge and the same ledge or one above.';
  return '';
}
function parse(s,cmd,{player}={}){
  return orderError(s,cmd,player)?null:cmd.replace('!push nearest','!push').replace('!push #','!push ');
}

// Forecast an uncontested landing. Side changes on a turn happen before
// the hop. An aimed jump is still vulnerable to a shove on its old ridge.
function landing(s,m,cmd){
  let [move,dir,power]=cmd.slice(1).split(' ');
  if(move==='climb')move='hop';
  if(move==='jump'){
    move=+power>=80?'dash':+power>=45?'vault':'hop';
    dir=+dir<55?'left':'right';
  }
  const cost=move==='dash'?4:move==='vault'||move==='push'?2:0;
  const start={level:m.level,side:m.side,energy:m.energy,tile:null,move};
  if(move==='idle')return {...start,result:'idle'};
  if(move==='push')return {...start,energy:m.energy-2,result:'pushed'};
  if(move==='brace')return {...start,energy:Math.min(6,m.energy+2),result:'braced'};
  if(move==='rest'||cost>m.energy)
    return {...start,energy:Math.min(6,m.energy+4),result:move==='rest'?'rested':'exhausted'};
  let side=move==='turn'?1-m.side:dir?Number(dir==='right'):m.side;
  if(move==='dash'&&wind(s))side=Number(wind(s)>0);
  const cap=s.realtime?roof(s):summit;
  if(s.realtime&&m.level>=cap)return {...start,side,result:'waiting'};
  let level=Math.min(cap,m.level+1+cost/2);
  let energy=Math.min(6,m.energy-cost+Number(!cost));
  const surface=tile(s,level,side);
  // A slipped rope catches on the ice. The next hop can use that foothold.
  const slipping=surface==='ice'&&!m.gear&&(!s.realtime||m.foothold!==level*2+side);
  const foothold=slipping?level*2+side:null;
  if(slipping)level--;
  if(surface==='spring')level++;
  if(surface==='crystal')energy=Math.min(6,energy+2);
  if(surface==='camp')energy=6;
  if(wind(s)&&move==='dash'&&m.gear&&surface!=='ice'&&level<summit&&level>m.level+1)level--;
  return {level:Math.min(cap,level),side,energy,tile:surface,move,result:'climbed',
    ...(s.realtime?{foothold}:{})};
}
function preview(s,cmd,p){
  const m=s.members[p?.key];
  return !m||orderError(s,cmd,p)?null:landing(s,m,cmd);
}

function plan(s,before,orders){
  const events=before.map(({n,level,side})=>{
    const cmd=orders.get(n)??'!idle';
    const target=cmd==='!push'?targets(s,{key:String(n)})[0]:
      cmd.startsWith('!push ')?Number(cmd.slice(6)):null;
    return {n,action:cmd.slice(1).split(' ')[0],target,fromLevel:level,fromSide:side,
      ...landing(s,s.members[n],cmd),out:false,drop:0,hitBy:null,counter:null,pushResult:null};
  });
  const bySeat=new Map(events.map(e=>[e.n,e]));
  // Commit a single strongest impact. Direct shoves take priority over an
  // equal counter, and seats are processed numerically, never in chat order.
  const knock=(e,by,amount,kind)=>{
    if(e.hitBy!==null&&(e.drop>amount||e.drop===amount&&(e.result==='shoved'||kind==='countered')))return;
    e.drop=amount;e.hitBy=by;e.result=kind;
  };
  for(const e of events){
    if(e.action!=='push')continue;
    const victim=bySeat.get(e.target);
    if(victim.action==='turn'){
      e.pushResult='dodged';victim.result='dodged';
    }else if(victim.action==='brace'){
      if(victim.counter===null){
        victim.counter=e.n;e.pushResult='countered';
        knock(e,victim.n,1,'countered');
      }else e.pushResult='blocked';
    }else{
      e.pushResult='pushed';
      knock(victim,e.n,s.members[victim.n].gear?2:1,'shoved');
    }
    if(e.hitBy===null)e.result=e.pushResult;
  }
  for(const e of events){
    if(e.hitBy===null)continue;
    e.level=Math.max(0,e.fromLevel-e.drop);
    e.drop=e.fromLevel-e.level;
    e.side=e.fromSide;e.tile=null;
    // Interrupted jumps spend nothing. A committed shove or rest still
    // uses its own stamina budget even if its owner was also hit.
    if(e.action!=='push'&&e.action!=='rest')e.energy=s.members[e.n].energy;
  }
  return events;
}
function summary(e){
  const lines=[];
  if(e.target!==null)lines.push(({pushed:'Pushed',countered:'Countered by',dodged:'Dodged by',blocked:'Blocked by'})[e.pushResult]+' #'+e.target);
  if(e.result==='shoved')lines.push('Shoved by #'+e.hitBy);
  if(e.result==='avalanche')lines.push('Avalanche');
  if(e.result==='frozen')lines.push('Froze on the third avalanche hit');
  if(e.foothold!=null)lines.push('Rope caught the ice · Try again');
  if(e.result==='anchored')lines.push('Anchor held');
  if(e.result==='swept')lines.push('Below the red line');
  if(e.result==='stranded')lines.push('Rescue window closed');
  if(e.result==='waiting')lines.push('At the top of the visible route');
  if(e.drop)lines.push('−'+e.drop+' ledge'+(e.drop===1?'':'s'));
  if(e.action==='brace')lines.push(e.counter===null?'Braced':'Countered #'+e.counter);
  if(e.action==='turn'&&e.result==='dodged')lines.push('Dodged');
  if(e.result==='exhausted')lines.push('Low stamina · rested');
  if(e.result==='rested')lines.push('Rested');
  if(e.tile)lines.push(e.tile);
  lines.push('Ledge '+e.level,e.out?'Out':e.energy+' stamina');
  return lines.join(' · ');
}
function act(s,cmd,{responses,player,now}={}){
  if(s.realtime)return liveMove(s,cmd,{player,now});
  const orders=new Map();
  for(const r of responses??[{player,cmd}]){
    const n=Number(r.player?.key);
    if(!s.members[n]||orders.has(n))return {error:'Send one order per climber.'};
    const order=parse(s,r.cmd,{player:r.player});
    if(!order)return {error:orderError(s,r.cmd,r.player)};
    orders.set(n,order);
  }
  if(!orders.size)return {error:'Waiting for a climbing order.'};
  const before=units(s),events=plan(s,before,orders);
  s.replay={turn:s.t+1,cut:s.cut,wind:wind(s),ledges:ledges(s),before,events};
  s.t++;
  for(const e of events)s.high=Math.max(s.high,e.level);
  s.cut=Math.max(0,s.high-7);
  const awards=[],landed=[],alive=[];
  let fell=0,shoves=0;
  for(const e of events){
    const key=String(e.n),m=s.members[key];
    m.level=e.level;m.side=e.side;m.energy=e.energy;
    m.cooldown=Number(e.action==='push');
    m.protected=e.hitBy!==null;
    m.lastTurn=s.t;
    if(e.tile==='crystal')m.shards++;
    e.out=m.out=m.level<s.cut;
    if(m.out)fell++;
    else alive.push(e);
    if(e.result==='shoved')shoves++;
    if(m.level===summit)landed.push(key);
    if(orders.has(e.n))awards.push({key,points:Math.max(0,m.level-e.fromLevel)+Number(e.tile==='crystal')*3});
    m.last=summary(e);
  }
  s.falls+=fell;
  if(s.t>=limit&&!landed.length&&alive.length>1){
    const best=Math.max(...alive.map(e=>e.level));
    landed.push(...alive.filter(e=>e.level===best).map(e=>String(e.n)));
  }
  const end=landed.length?'won':s.t>=limit||!alive.length?'lost':undefined;
  s.ended=!!end;
  return {points:awards.reduce((n,a)=>n+a.points,0),awards,delay:2.35,end,winners:landed,
    note:landed.length?'Summit leaders '+landed.map(n=>'#'+n).join(' · '):end?'Storm closed the summit.':
      'Ledge '+s.high+' · '+shoves+' shoved · '+fell+' fallen · safe from '+s.cut};
}
function tick(s,{now=s.now}={}){
  if(!s.realtime||s.ended)return null;
  const until=Math.max(now,s.now),prior=s.now;
  const result=s.startedAt==null?null:advance(s,until,stormStep);
  if(s.ended)return result;
  s.now=until;
  // Publish countdown changes once per displayed second, not per viewer.
  let dirty=!!result;
  for(const at of [s.riseAt,s.slideAt,s.closeAt,s.startedAt]){
    if(at!=null&&Math.ceil((at-prior)/1000)!==Math.ceil((at-until)/1000))dirty=true;
  }
  for(const m of Object.values(s.members)){
    for(const key of ['braceUntil','dodgeUntil','protectedUntil']){
      if(m[key]&&m[key]<=s.now){
        m[key]=0;
        dirty=true;
      }
    }
    m.protected=m.protectedUntil>s.now;
  }
  if(s.replay&&(s.now-s.replay.at>=actionMs||s.replay.events.some(e=>s.now-e.at>=actionMs))){
    pruneReplay(s);
    dirty=true;
  }
  return result??(dirty?{}:null);
}

function pruneReplay(s){
  if(!s.realtime||!s.replay)return;
  const events=s.replay.events.filter(e=>s.members[e.n]&&s.now-e.at<actionMs);
  if(!events.length&&(s.replay.cut===s.cut||s.now-s.replay.at>=actionMs)){s.replay=null;return;}
  const moving=new Set(events.map(e=>e.n));
  const before=s.replay.before.filter(u=>moving.has(u.n));
  for(const u of units(s))if(!moving.has(u.n))before.push(u);
  s.replay={...s.replay,before,events};
}

// Equal heights share a place. Fallen climbers follow the survivors, in
// reverse order of elimination. A shared fall is broken by landing height.
function standings(s){
  const compare=(a,b)=>Number(a.out)-Number(b.out)||
    (a.out?(b.fellAt??0)-(a.fellAt??0):0)||b.level-a.level;
  const rows=entries(s).map(([key,m])=>({n:+key,level:m.level,out:m.out,fellAt:m.fellAt})).sort(compare);
  rows.forEach((row,i)=>{row.rank=i&&!compare(row,rows[i-1])?rows[i-1].rank:i+1});
  return rows;
}
function motion(s,n,action){
  const p=s.members[n];
  return {n,action,fromLevel:p.level,fromSide:p.side,level:p.level,side:p.side,
    energy:p.energy,drop:0,target:null,counter:null,hitBy:null,tile:null,at:s.now,seq:s.t+1};
}

function stormStep(s,{rise,slide,close}){
  const before=units(s),cut=s.cut,changed=new Map();
  for(const {n} of before){
    const m=s.members[n];
    if(!climbing(m))continue;
    const e=motion(s,n,'idle');
    if(m.steps&&m.stepAt===s.now){
      Object.assign(e,landing(s,m,'!hop'),{action:'climb'});
      m.steps--;
      m.stepAt+=strideMs;
      changed.set(n,e);
    }
    const reached=e.level===summit;
    if(slide&&!reached){
      if(m.anchored){
        e.result='anchored';
        m.anchored=false;
        changed.set(n,e);
      }else if(e.side===s.side){
        m.frost++;
        e.result=m.frost===3?'frozen':'avalanche';
        e.drop=Math.min(e.level,m.gear?2:1);
        e.level-=e.drop;
        changed.set(n,e);
      }
    }
    if(!reached&&e.result!=='frozen'&&(close||e.level<cut+Number(rise))){
      e.result=close?'stranded':'swept';
      changed.set(n,e);
    }
  }
  if(rise)s.cut++;
  const result=commit(s,before,cut,changed);
  if(!result.end){
    if(slide)result.note='Avalanche on the '+(s.side?'right':'left')+' · '+s.falls+' out';
    else if(rise)result.note='Safe from ledge '+s.cut;
  }
  return result;
}

// Score new heights only. Falling and repeating a crystal cannot farm points.
function commit(s,before,cut,changed){
  const awards=[];
  s.t++;
  for(const [id,e] of changed){
    const p=s.members[id];
    if(e.level>p.best){
      const bonus=Number(e.tile==='crystal');
      p.shards+=bonus;
      awards.push({key:String(id),points:e.level-p.best+bonus*3});
      p.best=e.level;
      s.high=Math.max(s.high,p.best);
    }
    p.level=e.level;p.side=e.side;p.energy=e.energy;
    if(e.drop||e.foothold!==undefined)p.foothold=e.drop?null:e.foothold;
    e.out=p.out=p.level<s.cut||e.result==='stranded'||e.result==='frozen';
    if(p.out){p.fellAt=s.t;s.falls++;}
    if(p.level===summit&&!p.safe)escape(s,p,id);
    if(p.safe||p.out){p.steps=0;p.anchored=false;}
    p.last=p.safe?'Escaped · Summit 28':summary(e);
  }
  if(changed.size||s.cut!==cut)replay(s,before,cut,changed);
  pull(s);
  return {points:awards.reduce((n,a)=>n+a.points,0),awards,...finish(s)};
}

function replay(s,before,cut,changed){
  // Preserve concurrent trajectories, including a player's first position
  // and a rising camera, across multiple chat deliveries in a single frame.
  const previous=s.replay;
  const starts=new Map(before.map(u=>[u.n,u]));
  const events=new Map();
  if(previous){
    const old=new Map(previous.before.map(u=>[u.n,u]));
    for(const move of previous.events){
      if(changed.has(move.n)||s.now-move.at>=actionMs||!s.members[move.n])continue;
      starts.set(move.n,old.get(move.n));
      events.set(move.n,move);
    }
  }
  for(const [id,move] of changed)events.set(id,move);
  const rising=previous&&previous.cut<cut&&s.now-previous.cutAt<450;
  const priorCut=rising?previous.cut:cut;
  s.replay={turn:s.t,at:s.now,cutAt:rising?previous.cutAt:s.now,cut:priorCut,
    ledges:ledges({...s,cut:priorCut}),before:[...starts.values()],events:[...events.values()]};
}

function liveMove(s,cmd,{player,now}){
  if(cmd==='!push nearest')cmd='!push';
  const due=tick(s,{now});
  if(due?.end)return due;
  const m=s.members[player?.key];
  const error=orderError(s,cmd,player);
  if(error||!m)return {error:error||'Join the climb first.'};
  const n=Number(player.key),before=units(s),cut=s.cut;
  const e=Object.assign(motion(s,n,cmd.slice(1).split(' ')[0]),landing(s,m,cmd));
  if(['hop','vault','dash','turn'].includes(e.move))begin(s);
  m.steps=e.action==='climb'?2:0;
  m.stepAt=s.now+strideMs;
  m.anchored=e.action==='brace';
  if(e.action==='rest')m.frost=Math.max(0,m.frost-1);
  const changed=new Map([[n,e]]);
  m.braceUntil=m.dodgeUntil=0;
  if(e.action==='brace'){
    m.braceUntil=s.now+2*actionMs;
    m.counterReady=true;
  }
  if(e.action==='turn')m.dodgeUntil=s.now+actionMs;
  const knock=(target,by,amount,kind)=>{
    const victim=s.members[target.n];
    target.hitBy=by;
    target.drop=Math.min(amount,target.level);
    target.level-=target.drop;
    target.result=kind;
    if(amount&&target.level<s.cut)s.members[by].knockouts++;
    victim.protected=true;
    victim.protectedUntil=s.now+2*actionMs;
  };
  if(e.action==='push'){
    e.target=cmd==='!push'?targets(s,player)[0]:Number(cmd.slice(6).replace('#',''));
    const rival=s.members[e.target];
    const victim=motion(s,e.target,'idle');
    changed.set(victim.n,victim);
    if(rival.dodgeUntil>s.now){
      victim.action='turn';
      victim.result=e.pushResult='dodged';
      rival.dodges++;
    }else if(rival.braceUntil>s.now){
      victim.action='brace';
      victim.result='braced';
      e.pushResult='blocked';
      if(rival.counterReady&&!m.protected){
        rival.counterReady=false;
        rival.counters++;
        victim.counter=n;
        e.pushResult='countered';
        knock(e,victim.n,1,'countered');
      }
    }else{
      e.pushResult='pushed';
      knock(victim,n,rival.gear?2:1,'shoved');
      if(victim.drop)m.shoves++;
    }
    e.result=e.pushResult;
  }
  const result=commit(s,before,cut,changed);
  if(due?.awards?.length){
    result.awards.push(...due.awards);
    result.points+=due.points;
  }
  return {note:'#'+n+' · '+m.last,...result};
}
const liveHint='!climb left or !climb right takes three steps. Cross away from the avalanche or !brace. Reach 28 before the red line catches you.';
const liveHelp=liveHint+' Steps now, +4s and +8s. A new move cancels the route. !route for advice. !hop +1, !vault +2 costs 2, !dash +3 costs 4. !turn crosses. 3 avalanche hits freeze you out. !rest clears 1 and restores 4 stamina. !push 7 costs 2. !rope limits a drop to 1, !spikes grip ice. First up opens 15s for everyone else.';
const hint='Push a rival on your ridge at your level or one higher for 2 stamina. !brace blocks and counters. !turn dodges and hops. !rope limits drops to 1. !spikes grip ice.';
const help='!hop +1, !vault +2 costs 2, !dash +3 costs 4. Add left or right. !jump 70 85 aims right. Wind steers dashes. !push 7 or !push for nearest costs 2. Same ridge, same ledge or one above. !brace counters one and restores 2. !turn dodges. !rest restores 4. A shove drops 2, or 1 with !rope. !spikes grip ice. One turn of protection after a hit and cooldown after a push.';
export const climber={
  realtime:true,capacity:99,keepProgress:true,tick,standings,individual:true,verbs:['climb','route','hop','vault','dash','turn','rest','jump','push','brace'],personalVerbs:['rope','spikes'],
  interactions:tools,targets,orderError,parse,preview,tile,act,
  create({random=Math.random,realtime=false,now=0}={}){
    const seed=Math.floor(10*random());
    return {realtime,now,members:{},t:0,seed,high:0,cut:0,falls:0,replay:null,
      ...(realtime?{side:seed%2,slides:[0,0],escaped:[]}:{})};
  },
  query(s,p,text){
    if(!s.realtime||text!=='!route')return;
    const m=s.members[p?.key];
    return (m?'#'+p.key+' · L'+m.level+' · '+m.energy+' stamina · ':'')+route(s,m);
  },
  closed(s){return !!(s.realtime&&s.finish);},
  next(s,p){
    if(!s.realtime)return;
    const m=s.members[p.key],f=forecast(s);
    const jump=summitMove(s,m);
    if(jump)return {cmd:jump};
    if(m.frost&&m.level>s.cut+3&&f.avalancheIn>8)return {cmd:'!rest'};
    if(f.avalancheIn!=null&&f.avalancheIn<=8&&m.side===f.side&&m.level>s.cut+3&&m.seat%3===0)
      return {cmd:'!brace'};
    const side=f.avalancheIn==null||f.avalancheIn>12?m.side:1-f.side;
    const move=m.seat%4===0&&m.energy>=2&&m.level<f.max-1?'!vault':'!climb';
    return {cmd:move+(side?' right':' left')};
  },
  entryError(s,cmd,p,returning){
    if(!s.realtime||!cmd.startsWith('!push'))return '';
    // A first valid action may enroll a player. Test the proposed seat and
    // gear privately before allocating a number or issuing panel access.
    const trial={...s,members:{...s.members},escaped:s.escaped.slice(),replay:null};
    climber.join(trial,p,{returning:returning&&{...returning}});
    return orderError(trial,cmd,p);
  },
  join(s,p,{returning}={}){
    if(s.members[p.key])return;
    const spawn=s.realtime?Math.min(s.cut+2,Math.max(s.cut,s.high-3)):Math.max(0,s.high-3);
    const m=returning||{level:spawn,energy:5,side:(+p.key-1)%2,gear:0,shards:0,
      out:false,last:'Ready to climb',cooldown:0,protected:false};
    if(s.realtime){
      m.best??=m.level;
      m.anchored=false;m.steps=0;m.safe??=false;m.frost??=0;
      if(returning&&m.safe){
        const i=s.escaped.indexOf(m.seat);
        if(i>=0)s.escaped[i]=Number(p.key);
        if(s.finish?.n===m.seat)s.finish={...s.finish,n:Number(p.key)};
      }
      m.seat=Number(p.key);
      m.shoves??=0;m.counters??=0;m.dodges??=0;m.knockouts??=0;
      m.protected=m.protectedUntil>s.now;
      // Dropping chat access cancels a route, but does not dodge a slide.
      const missed=returning&&climbing(m)?s.slides[m.side]-m.leftAfter:0;
      if(missed>0){
        m.level=Math.max(0,m.level-missed*(m.gear?2:1));
        m.frost=Math.min(3,m.frost+missed);
        m.foothold=null;
        m.last='Avalanche while away · Ledge '+m.level;
      }
      if(!m.out&&(m.level<s.cut||m.frost===3)){
        m.out=true;
        m.fellAt=s.t;
        m.last=m.frost===3?'Froze on the third avalanche hit':'Out · Ledge '+m.level+' fell below the red line';
        s.falls++;
      }
    }else if(m.lastTurn!==s.t){m.cooldown=0;m.protected=false;}
    if(m.level<s.cut)m.out=true;
    s.members[p.key]=m;
    pruneReplay(s);
  },
  checkout(s,p){
    const m=s.members[p.key];
    return m&&s.realtime?{...m,leftAfter:s.slides[m.side]}:m;
  },
  leave(s,k){
    delete s.members[k];
    pruneReplay(s);
    const crew=entries(s);
    if(s.realtime)return crew.length||s.finish?finish(s):null;
    if(crew.length&&crew.every(([,m])=>m.out))return {end:'lost',note:'The last climber left the ridge.'};
  },
  canMove:(s,p)=>!s.members[p.key]||climbing(s.members[p.key]),
  validPersonal:(s,cmd)=>tools.includes(cmd),
  personal(s,cmd,{player:p}){
    const m=s.members[p.key];
    if(!m||!climbing(m)||s.ended||!tools.includes(cmd))return {error:'Choose !rope or !spikes while climbing.'};
    m.gear=tools.indexOf(cmd);
    if(s.realtime)m.last='Equipped '+cmd.slice(1)+' · Ledge '+m.level+' · '+m.energy+' stamina';
    return {note:'#'+p.key+' equipped '+cmd.slice(1)+'.'};
  },
  playerChoices(s,p){
    const m=s.members[p.key];
    if(!m||!climbing(m)||s.ended)return [];
    const seats=targets(s,p),choices=s.realtime?
      climbs.filter(c=>landing(s,m,c.cmd).result!=='exhausted'):[...climbs];
    if(s.realtime){
      choices.unshift(pick('climb left','3 steps left'),pick('climb right','3 steps right'));
      const {cmd}=routePlan(s,m);
      if(cmd&&!choices.some(c=>c.cmd===cmd))choices.unshift({cmd,label:'Suggested jump'});
    }
    if(seats.length)choices.push(pick('push','Nearest · #'+seats[0]),...seats.map(n=>pick('push '+n,'Ledge '+s.members[n].level)));
    return [...choices,...hiking];
  },
  member(s,p){
    const m=s.members[p.key];if(!m)return;
    return {role:m.safe?'Escaped':m.out?'Fallen':m.side?'East ridge':'West ridge',level:m.level+1,
      detail:'Ledge '+m.level+' · '+m.energy+' stamina · '+(m.gear?'spikes':'rope')};
  },
  stats(s,p){
    const m=s.members[p.key],seats=targets(s,p);
    const advice=s.realtime&&climbing(m)&&!s.ended?routePlan(s,m):null;
    const ahead=[1,2,3].filter(n=>m.level+n<=summit).map(n=>m.level+n===summit?'summit':tile(s,m.level+n,m.side));
    const rank=s.realtime?standings(s).find(r=>r.n===Number(p.key))?.rank:null;
    return {personal:{Ledge:m.level,Stamina:m.energy,Crystals:m.shards,
      ...(s.realtime?{Place:rank+' / '+entries(s).length,Best:m.best,Shoves:m.shoves,Counters:m.counters,Dodges:m.dodges,Knockouts:m.knockouts}:{}),
      ...(s.realtime?{'Next step':advice?.cmd,'Next move':advice?.text,
        Frost:m.frost+' / 3',Route:m.steps?m.steps+' steps left':m.anchored?'Anchored':'—'}:{}),
      Push:!climbing(m)||s.ended?null:m.cooldown?'Cooling down':m.energy<2?'Need 2 stamina':seats.length?'Nearest #'+seats[0]:'No target in reach',
      Protection:!climbing(m)||s.ended?null:s.realtime?m.protected?'Hit shield':m.braceUntil>s.now?'Braced':m.dodgeUntil>s.now?'Dodging':'None':m.protected?'This turn':'None',
      [s.realtime?'Last action':'Last turn']:m.last,
      'Next three on your side':!climbing(m)||s.ended?null:ahead.join(' / ')},
      shared:{Highest:s.high,'Lowest safe':s.cut,
        ...(s.realtime&&s.startedAt!=null&&!s.ended?{'Line rises':forecast(s).riseIn+'s',
          Avalanche:(s.side?'Right':'Left')+' in '+forecast(s).avalancheIn+'s',
          'Escape window':s.finish?forecast(s).escapeIn+'s':null}:{}),Wind:['West','Still','East'][wind(s)+1]}};
  },
  view(s){
    return {scene:{realtime:s.realtime,now:s.now,finish:s.finish,...(s.realtime?{storm:forecast(s)}:{}),
      windIn:s.startedAt==null?null:6000-(s.now-s.startedAt)%6000,high:s.high,cut:s.cut,wind:wind(s),summit,turn:s.t,ledges:ledges(s),units:units(s),replay:s.replay},
      prompt:s.realtime?(s.ended?(s.finish?s.escaped.length+' escaped the mountain.':'No climbers escaped.'):
        s.finish?'Reach 28 in '+forecast(s).escapeIn+'s to escape!':'Survive the rising red line. Reach ledge 28 to escape.'):'First to ledge 28 wins. The leader raises the red line. Below it, you fall out.',
      stats:['Peak '+s.high+'/'+summit,'Wind '+['←','·','→'][wind(s)+1],'Out '+s.falls],
      seconds:s.realtime?0:15,choices:s.realtime?[pick('climb','Take 3 steps'),...climbs]:[...climbs,push],actions:hiking,
      hint:s.realtime?liveHint:hint,help:s.realtime?liveHelp:help};
  }
};
export const games={climber,dungeon};
