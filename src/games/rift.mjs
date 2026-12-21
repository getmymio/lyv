import {actionMs} from './live-time.mjs';
// Classic Rift supports immediate chat play and explicit batch simulations.
// Only a deployed local attacker can lead an advance or break a structure.
const teams=['Ruby','Azure'],lanes=['Top','Mid','Bot'];
export const roles=['Lancer','Ranger','Artificer','Warden','Medic','Shade'];
export const specs=[
  {hp:4,skill:'Charge',tip:'+2 push',effect:'Break through with 9 power.'},
  {hp:3,skill:'Volley',tip:'+1 cut · +2 hunt',effect:'Hit two different foes.'},
  {hp:4,skill:'Barrage',tip:'+2 siege · +1 guard',effect:'Hit a second foe for 1. Also siege when deployed at your lane’s enemy gate or open heart.'},
  {hp:5,skill:'Aegis',tip:'+2 guard · shield one ally for 1',effect:'Prevent 1 damage to each ally in this lane, including you.'},
  {hp:3,skill:'Bloom',tip:'Guard heals one ally for 1',effect:'Restore 2 HP to each of two injured allies, including yourself.'},
  {hp:3,skill:'Execute',tip:'+1 jungle gank · target wounded foes',effect:'Gain 3 power against a wounded foe.'}
];
const commands=['push','cut','guard','siege','hunt','claim','gank','skill'];
const fieldActions=['!ward','!temper'];
const limit=20,gateHP=3,heartHP=10,spirit=8;
const postPower=4;
const rotationMs=6000,stanceMs=2400,advanceMs=1600;
const neutralPost=()=>({team:-1,turns:0});
const copyPosts=s=>s.posts.map(post=>({...post}));
const names=words=>words.map(w=>w.toLowerCase());
const paths=names(lanes),classes=names(roles);
const action=(cmd,label)=>({cmd:'!'+cmd,label});
const moves=[
  action('push','Own lane · +1 mana'),action('cut','Counter pushes · +2 gold'),
  action('guard','Defend your half'),action('siege','Strike in range · 2 mana'),action('hunt','Call guardian · +2 mana'),
  action('claim','Watchpost · +4 for two waves'),action('skill','Signature · 2 mana')
];
const fields=[action('ward','Spot jungle orders · blunt one siege'),action('temper','Raise rank · 3 gold')];
const builds=classes.map((c,i)=>action('class '+c,specs[i].hp+' HP · '+specs[i].tip));
const health=m=>({hp:m.hp,maxHp:specs[m.kind].hp,recovering:m.recovering});
const spark=round=>round<3?-1:(round+1)%3;
const costly=verb=>verb==='siege'||verb==='skill';
const signature=(o,kind)=>o.action==='skill'&&o.kind===kind;
const zeros=()=>[0,0,0];
const grid=()=>[zeros(),zeros()];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const side=team=>team===0?1:-1;
// The starting line, not the projected result of this wave, determines reach.
const atGate=(s,team,lane)=>s.front[lane]*side(team)===2;
const local=(o)=>!o.reserve&&o.fromLane===o.lane;
const canBreach=(s,o)=>local(o)&&atGate(s,o.team,o.lane)&&(o.action==='siege'||signature(o,2));
const get=(s,player)=>s.members.find(m=>m.key===player?.key);
const wave=s=>(s.finished?s.round:s.round+1)+'/'+s.limit;
const remainingMs=(s,now=s.now)=>Math.max(0,rotationMs*s.limit-(s.started==null?0:now-s.started));
function clockLabel(s){
  const sec=Math.ceil(remainingMs(s)/1000);
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
}
const support=(s)=>s.guardian<0?'Wild':teams[s.guardian]+' +'+spirit+' '+lanes[s.dragon];
const frontLabel=f=>f===0?'Midpoint':teams[Number(f<0)]+' +'+Math.abs(f);
export const weight=(n,active)=>active?n:Math.max(1,Math.round(n*.65));

// Shared by the private panel, chat, practice and computer opponents. An
// underfunded skill can only substitute a push if that push is itself legal.
export function orderIssue(s,m,verb,lane=m.lane){
  if(!paths[lane])return 'Choose Top, Mid or Bot.';
  const fallback=verb==='skill'&&m.mana<2;
  if(verb!=='push'&&verb!=='siege'&&!fallback)return '';
  if(lane!==m.lane)return (fallback?'Skill needs 2 mana. ':'')+
    'You are on '+lanes[m.lane]+'. Use !gank '+paths[lane]+' to switch first.';
  const reached=atGate(s,m.team,lane);
  if(verb==='siege'){
    if(!m.active)return 'Siege requires deployment. Support the line with !guard or !cut.';
    if(!reached)return 'Out of range. Use !push on '+lanes[lane]+' to reach the enemy gate first.';
    if(m.mana<2)return 'Siege needs 2 mana. Use !hunt to recharge or !guard to cover an ally.';
    if(s.realtime&&s.readyAt[lane]>s.now)return 'Siege ready in '+Math.ceil((s.readyAt[lane]-s.now)/100)/10+'s. Guard or cut while the line settles.';
  }else if(reached){
    if(fallback)return 'Skill needs 2 mana. Use !guard or !hunt at the gate.';
    return 'The line is already in range. '+(m.active&&m.mana>=2?'Use !siege to strike.':'Use !guard or !hunt.');
  }
  return '';
}

export function basePower(kind,action,level=1){
  const n={push:4+2*Number(kind===0),cut:2+Number(kind===1),guard:3+Number(kind===2)+2*Number(kind===3),
    siege:7+2*Number(kind===2),hunt:4+2*Number(kind===1),claim:4,gank:7+Number(kind===5),
    skill:[9,7,7,7,6,7][kind]};
  return n[action]+level-1;
}

// Deploy opposing pairs together when a stream starts small. The final
// three seats fill each squad to five. The bench retains its last lane.
function deploy(s){
  for(const m of s.members)m.active=false;
  for(let i=0;i<Math.min(s.members.length,15);i++){
    const m=s.members[(s.cursor+i)%s.members.length];
    const lane=i<12?Math.floor(i/2)%3:i-12;
    m.lane=m.home??(lane+Math.floor(s.round/3))%3;
    m.active=true;
  }
}
function recruit(s,player,returning){
  const existing=get(s,player);
  if(existing)return existing;
  const i=s.members.length;
  const ruby=s.members.filter(m=>m.team===0).length;
  const pair=Math.floor(i/2);
  const kind=pair%roles.length;
  const m={team:Number(ruby*2>i),lane:pair%3,kind,level:1,mana:1,gold:1,
    hp:specs[kind].hp,recovering:false,knockouts:0,
    job:-1,ward:-1,acted:false,total:0,last:s.realtime?'Ready for action':'Ready for your first wave',
    ...returning,key:player.key,number:Number(player.key)||i+1};
  if(s.realtime){
    expireMember(m,s.now);
    if(m.stance)m.stance={...m.stance,number:m.number};
  }
  else{
    if(m.fieldRound!==s.round){m.job=-1;m.ward=-1;}
    if(m.recoveryRound!==s.round)m.recovering=false;
  }
  s.members.push(m);deploy(s);
  if(s.realtime)liveObjectives(s);
  return m;
}
function deployed(s){
  return s.members.filter(m=>m.active).map(m=>{
    const {number,team,lane,kind,mana,gold,level,job,ward}=m;
    return {number,team,lane,kind,mana,gold,level,job,ward,...health(m)};
  });
}
function wards(s){
  const counts=grid();
  for(const m of s.members)if(m.ward>=0)counts[m.team][m.ward]++;
  return counts;
}

const forged=s=>teams.map((_,t)=>s.members.filter(m=>m.team===t&&m.job===1).length);

// An unpaired viewer gets one forecasted opponent on their assigned lane.
// In solo play it also picks a route using only the last public battlefield.
function forecast(s){
  if(s.finished||!s.members.length)return null;
  const excess=sum(s.members.map(m=>side(m.team)));
  if(!excess)return null;
  const team=Number(excess>0),bot=s.bots[team];
  const beat=(s.seed+(s.realtime?bot.moves:s.round))%8;
  const position=s.front.map(f=>f*side(team));
  const target=Math.max(...position),danger=Math.min(...position);
  const defend=danger<0&&(danger===-2||beat%3!==0);
  const lane=s.members.length>1?s.members.findLast(m=>m.team!==team).lane:
    defend?position.indexOf(danger):target>0?position.indexOf(target):(s.seed+Math.floor(s.round/3))%3;
  const fromLane=bot.home??s.seed%3;
  const here=lane===fromLane;
  const atTarget=atGate(s,team,lane);
  const action=defend&&beat%2===0?'guard':!here?'gank':
    atTarget?(bot.mana<2?'hunt':s.realtime&&s.readyAt[lane]>s.now?'cut':'siege'):
    !defend&&beat===4?'hunt':beat%3===1?'cut':'push';
  // A helper matches the lobby's average rank at the start of the wave.
  // Only the solo opponent buys ranks independently.
  const level=s.members.length===1?bot.level:
    Math.round(sum(s.members.map(m=>m.level-Number(m.job===1)))/s.members.length);
  return {team,lane,fromLane,action,kind:bot.kind,level,mana:bot.mana,...health(bot)};
}
const parseOrder=text=>/^!(push|cut|guard|siege|hunt|claim|skill|gank(?= ))(?: (top|mid|bot))?$/.exec(text);
function orderError(s,text,player){
  const parts=parseOrder(text);
  if(!parts)return 'Choose a valid lane order.';
  const m=get(s,player);
  // Chat may create a new seat with the first order. Check that seat
  // after deployment, including its saved build when rejoining.
  return m?orderIssue(s,m,parts[1],parts[2]?paths.indexOf(parts[2]):m.lane):'';
}
const battle=verb=>verb!=='hunt'&&verb!=='claim';
const adjusted=(power,spotted,recovering)=>Math.max(1,power-(spotted?2:0)-(recovering?2:0));
const validTool=text=>/^!(ward(?: (?:top|mid|bot))?|temper)$/.test(text)||builds.some(b=>b.cmd===text);
function field(s,text,{player,now}){
  if(s.realtime&&now>s.now)liveTick(s,{now});
  if(s.finished||!validTool(text))return {error:'Choose an available field action.'};
  const m=recruit(s,player);
  const [cmd,arg]=text.split(' ');
  if(cmd==='!class'){
    if(m.acted&&!m.recovering)return {error:'You can change class after a KO.'};
    const missing=s.realtime?specs[m.kind].hp-m.hp:0;
    m.kind=classes.indexOf(arg);
    m.hp=Math.max(1,specs[m.kind].hp-missing);
    return {note:'#'+m.number+' · '+teams[m.team]+' '+roles[m.kind]+' · '+builds[m.kind].label};
  }
  if(m.job>=0)return {error:s.realtime?'Ward or temper ready in '+((m.fieldUntil-s.now)/1000).toFixed(1)+'s.':'Field action used. Your battle order is still available.'};
  if(cmd==='!temper'){
    if(m.level>=4||m.gold<3)return {error:'Tempering costs 3 gold, up to rank 4.'};
    m.level++;m.gold-=3;
  }else{
    m.ward=arg?paths.indexOf(arg):m.lane;
  }
  m.fieldRound=s.round;m.job=fieldActions.indexOf(cmd);
  if(s.realtime)m.fieldUntil=s.now+rotationMs;
  const result=m.job?'Rank '+m.level:lanes[m.ward]+' ward';
  return {points:1,note:'#'+m.number+' · '+teams[m.team]+' · '+result};
}
function choices(s,player){
  const m=get(s,player);
  if(!m||s.finished)return [];
  const available=[];
  const hostile=wards(s)[1-m.team];
  for(const move of [...moves,action('gank','Switch lane and jam turret')]){
    const verb=move.cmd.slice(1),fallback=costly(verb)&&m.mana<2;
    const power=basePower(m.kind,fallback?'push':verb,m.level);
    const info=fallback?'Push instead · need 2 mana':verb==='skill'?specs[m.kind].skill+' · 2 mana':
      s.realtime&&verb==='claim'?'Watchpost · +4 while held · 6s':
      s.realtime&&verb==='hunt'?'Guardian · +8 while held · 6s':move.label;
    const label=l=>{
      const defend=verb==='guard'&&s.front[l]*side(m.team)<0;
      const spotted=l!==m.lane&&battle(verb)&&hostile[l]>0;
      const staying=verb==='gank'&&l===m.lane;
      const value=n=>adjusted(weight(n,m.active),spotted,m.recovering&&battle(verb));
      const n=value(staying?3+m.level-1:power+(defend?5:0));
      const counter=verb==='cut'?' / '+value(power+6):'';
      const structure=s.towers[1-m.team][l]?'gate':'heart';
      const detail=staying?'Already here · no jam':spotted&&verb==='gank'?'Switch lane · no jam':
        verb==='siege'?'Strike '+structure+' · 2 mana':
        verb==='skill'&&m.kind===2&&m.active&&m.lane===l&&atGate(s,m.team,l)&&!(s.realtime&&s.readyAt[l]>s.now)?'Barrage · strike '+structure+' · 2 mana':
        verb==='push'&&!m.active?'Support push · +1 mana':info;
      return n+counter+' · '+(spotted?'Spotted · ':'')+detail;
    };
    if(verb!=='gank'&&!orderIssue(s,m,verb))available.push({...move,label:lanes[m.lane]+' · '+label(m.lane)});
    for(const [l,lane] of paths.entries())if(!orderIssue(s,m,verb,l))available.push(action(verb+' '+lane,label(l)));
  }
  if(m.job<0){
    available.push(fields[0],...paths.map(lane=>action('ward '+lane,fields[0].label)));
    if(m.gold>=3&&m.level<4)available.push(fields[1]);
  }
  if(!m.acted||m.recovering)available.push(...builds);
  return available;
}
function stats(s,player){
  const m=get(s,player),bot=forecast(s);
  const fields=m.job<0?'Ready':m.job?'Tempered':lanes[m.ward]+' ward';
  return {personal:{
    Crest:teams[m.team],Assignment:m.active?'Deployed':'Reserve · 65% power',Lane:lanes[m.lane],
    Siege:orderIssue(s,m,'siege')||'Ready · !siege '+paths[m.lane]+' · enemy '+(s.towers[1-m.team][m.lane]?'gate':'heart'),
    Health:m.hp+'/'+specs[m.kind].hp+(m.recovering?' · Respawn · −2 battle power · class unlocked':''),
    Skill:specs[m.kind].skill+' · 2 mana · '+specs[m.kind].effect,'Times knocked out':m.knockouts,
    Mana:m.mana,Gold:m.gold,Rank:m.level,Specialty:builds[m.kind].label,
    'Home lane':m.home==null?'Rotating':lanes[m.home],
    'Field action':fields+(s.realtime&&m.job>=0?' · '+Math.ceil((m.fieldUntil-s.now)/1000)+'s':''),
    ...(s.realtime?{Objective:m.bid?m.bid.action+' '+lanes[m.bid.lane]+' · '+m.bid.power+' for '+Math.ceil((m.bid.until-s.now)/1000)+'s':'Available'}:{}),
    [s.realtime?'Last action':'Last wave']:m.last
  },shared:{
    ...(s.realtime?{'Time left':clockLabel(s),'Next rotation':s.started==null?'On first order':Math.max(0,Math.ceil((s.nextWave-s.now)/1000))+'s'}:{Wave:wave(s)}),
    Hearts:'Ruby '+s.core[0]+' · Azure '+s.core[1],
    Spark:lanes[spark(s.round+1)]??(s.realtime?'Starts at 1:48':'Starts wave 3'),
    ...Object.fromEntries(lanes.map((name,l)=>[name,'Ruby '+s.towers[0][l]+' · '+frontLabel(s.front[l])+' · Azure '+s.towers[1][l]])),
    Watchposts:s.posts.map(({team,turns},l)=>lanes[l]+' '+(team<0?'neutral':teams[team]+(s.realtime?
      ' '+Math.ceil((s.posts[l].until-s.now)/1000)+'s':' ×'+turns))).join(' · '),
    Turrets:lanes.filter((_,l)=>Math.abs(s.front[l])===2&&s.towers[Number(s.front[l]>0)][l]).join(' · ')||'None in range',
    Guardian:support(s),Opponent:bot?teams[bot.team]+' · '+bot.action+' '+lanes[bot.lane]:null
  }};
}
const hint='Push your assigned lane or !gank mid to switch. Siege only when deployed at the enemy gate or open heart with 2 mana. !guard absorbs fire. !hunt and !claim heal 1. KO unlocks !class for one wave at −2 power. Win the spark lane for 1 mana. One !ward or !temper per wave.';
const help='!join · !class '+classes.join(' / ')+'. !push your lane to reach the gate. !gank mid switches lanes and jams a turret. !guard absorbs fire. !cut counters pushes. !siege or Artificer !skill costs 2 mana and can hit structures only when deployed there at wave start. !hunt or !claim heals 1. !ward spots arrivals. !temper costs 3 gold.';
function view(s){
  const people=deployed(s),cpu=forecast(s);
  const scene={id:'rift',round:s.round,limit:s.limit,people,active:people.map(m=>m.number),
    reserve:s.members.length-people.length,jobs:fieldActions.map((_,i)=>s.members.filter(m=>m.job===i).length),
    front:[...s.front],core:[...s.core],towers:s.towers.map(row=>[...row]),wards:wards(s),forged:forged(s),posts:copyPosts(s),
    guardian:s.guardian,dragon:s.dragon,roost:[...s.roost],last:[...s.last],spark:spark(s.finished?s.round:s.round+1),cpu,combat:s.combat};
  const stats=[s.realtime?'Live · '+clockLabel(s):'Wave '+wave(s),'Ruby '+s.core[0]+' · Azure '+s.core[1],s.guardian<0?'Wild guardian':support(s)];
  if(cpu)stats.push('CPU '+cpu.action+' '+lanes[cpu.lane]);
  const pace=s.round>=16?'Double advance · in-range sieges gain 1 damage.':
    s.round>=12?'Double advance · stop at the gate.':'';
  const choices=moves.filter(m=>m.cmd!=='!siege'||people.some(p=>!orderIssue(s,{...p,active:true},'siege')));
  if(s.realtime){
    const pressure=grid();
    for(const m of liveRoster(s,cpu))if(m.stance&&battle(m.stance.action))pressure[m.team][m.stance.lane]+=m.stance.power;
    Object.assign(scene,{realtime:true,now:s.now,wave:Math.min(limit,s.round+1),interval:rotationMs,remainingMs:remainingMs(s),
      left:s.finished?0:s.nextWave==null?rotationMs:Math.max(0,s.nextWave-s.now),started:s.started!=null,
      pressure,readyAt:[...s.readyAt],recent:[...s.recent],claims:s.claims.map(row=>[...row]),guardianUntil:s.guardianUntil});
    const guide='Act every 0.8s. Hold pressure for 2.4s. A lane can move or take a siege hit every 1.6s. Your latest !hunt or !claim counts immediately for 6s.';
    return {scene,stats,seconds:0,prompt:s.finished||'Fight live. !push your lane or !gank mid to switch.',
      hint:guide+' '+pace,help:guide+' !cut counters a push. !guard absorbs turret fire. !siege costs 2 mana at the enemy gate. !ward or !temper every 6s. !skill costs 2 mana. !class after a KO.',
      choices:s.finished?[]:choices.map(c=>c.cmd==='!claim'?action('claim','Watchpost · +4 while held · 6s'):c),actions:s.finished?[]:[...fields,...builds]};
  }
  return {scene,stats,hint:hint+(pace?' '+pace:''),help:help+' Wave 13+ faster advances. Wave 17+ stronger sieges.',seconds:18,
    prompt:s.finished||'!push your lane, then !siege the gate and heart. !gank mid to switch lanes.',
    choices:s.finished?[]:choices,actions:s.finished?[]:[...fields,...builds]};
}

// A low-mana skill falls back before evaluating counters. Neither submission
// order nor a last-second class choice changes who counts as a pusher.
function gather(s,requests){
  const bot=forecast(s),orders=[];
  for(const {player,cmd} of requests){
    const m=get(s,player);
    const [,verb,target]=parseOrder(cmd);
    const action=verb==='skill'&&m.mana<2?'push':verb;
    orders.push({number:m.number,team:m.team,fromLane:m.lane,lane:target?paths.indexOf(target):m.lane,
      action,reserve:!m.active,fallback:verb!==action});
  }
  if(bot)orders.push({number:0,team:bot.team,fromLane:bot.fromLane,lane:bot.lane,action:bot.action,level:bot.level,reserve:false,fallback:false});
  return orders;
}
// Claims are resolved separately from bridge orders. A capture affects
// the next two waves, even if it replaces a post defending this wave.
function nextPost(current,[ruby,azure]){
  if(ruby===0&&azure===0)return current.turns>1?{team:current.team,turns:current.turns-1}:neutralPost();
  return ruby===azure?neutralPost():{team:Number(azure>ruby),turns:2};
}
// Fire against a wave already at the gate. Choose by power then seat
// number, so a different chat delivery order never changes who gets hit.
function turretAt(s,lane,wave,power,units,trigger){
  const team=Number(s.front[lane]>0),enemy=1-team;
  if(Math.abs(s.front[lane])!==2||!wave.towers[team][lane])return null;
  if(trigger&&(trigger.team!==enemy||trigger.action==='guard'||trigger.action==='guardian'))return null;
  const attackers=wave.orders.filter(o=>o.team===enemy&&o.lane===lane&&battle(o.action))
    .sort((a,b)=>b.power-a.power||a.number-b.number);
  if(!attackers.some(o=>o.action!=='guard'))return null;
  const jammer=attackers.find(o=>o.action==='gank'&&o.fromLane!==lane&&!o.spotted);
  if(jammer)return {team,status:'jammed',target:jammer.number};
  const guard=attackers.find(o=>o.action==='guard');
  if(guard)return {team,status:'guarded',target:guard.number};
  power[enemy]=Math.max(0,power[enemy]-3);
  // Only interrupt mana gained this wave, never charge a siege twice.
  const shot=trigger??attackers.find(o=>o.earnedMana>0)??attackers[0];
  shot.turretDamage=1;
  if(shot.earnedMana>0){
    const m=shot.number?units.get(shot.number):s.bots[enemy];
    m.mana--;shot.earnedMana--;
    shot.manaLost=1;
  }
  return {team,status:'fired',target:shot.number};
}
function advance(s,lane,wave,units,trigger){
  const from=s.front[lane],power=[0,0],sieges=[0,0],offence=[false,false];
  const blocked=[0,0],claim=[0,0],post=wave.posts[lane];
  for(const o of wave.orders){
    if(o.lane!==lane||o.action==='hunt')continue;
    if(o.action==='claim'){claim[o.team]+=o.power;continue;}
    power[o.team]+=o.power;
    // Reinforcements contribute power and can recover lost ground. They
    // need a local attacker to carry the front beyond the river.
    if(local(o)&&['push','cut','skill'].includes(o.action))offence[o.team]=true;
    if((!trigger||o===trigger)&&canBreach(s,o)){
      sieges[o.team]++;
      o.breach=true;
    }
  }
  if(!trigger)s.posts[lane]=nextPost(post,claim);
  const garrison=post.team>=0&&power[post.team]>0;
  const guardian=wave.dragon===lane&&wave.guardian>=0;
  // A vacant post can block a weak attack but can't send the guardian
  // over the bridge. The guardian's independent strike still resolves.
  const postBonus=post.team>=0&&(garrison||!guardian||wave.guardian!==post.team)?postPower:0;
  if(postBonus)power[post.team]+=postBonus;
  if(guardian){
    power[wave.guardian]+=spirit;
    offence[wave.guardian]=true;
  }
  for(const team of [0,1]){
    blocked[team]=Math.min(wave.wards[1-team][lane],sieges[team]);
    power[team]=Math.max(0,power[team]-3*blocked[team]);
  }
  const turret=turretAt(s,lane,wave,power,units,trigger);
  const winner=power[0]===power[1]?-1:Number(power[0]<power[1]);
  const fight={from,to:from,power,winner,blocked,gate:0,core:0,claim,postBonus,turret};
  if(winner<0||postBonus&&winner===post.team&&!garrison)return fight;
  if(trigger&&(trigger.team!==winner||s.readyAt[lane]>s.now))return fight;
  const direction=side(winner),enemy=1-winner;
  const depth=from*direction;
  if(depth<2){
    const cap=offence[winner]?2:0;
    if(depth<cap){
      const steps=wave.round>=13?2:1;
      fight.to=s.front[lane]=direction*Math.min(cap,depth+steps)||0;
    }
    return fight;
  }
  // Reaching the wall and attacking it are separate waves at every pace.
  // A ward blunts one siege, but the base hit still needs a real attacker.
  if(sieges[winner]){
    // A broken gate absorbs the entire hit, even from an unopposed siege.
    const damage=(wave.round>=17?2:1)+Number(sieges[winner]>blocked[winner]);
    if(s.towers[enemy][lane]){
      fight.gate=Math.min(damage,s.towers[enemy][lane]);
      s.towers[enemy][lane]-=fight.gate;
    }else{
      fight.core=Math.min(damage,s.core[enemy]);
      s.core[enemy]-=fight.core;
    }
  }
  return fight;
}
function hunt(s,wave){
  const votes=grid();
  for(const o of wave.orders)if(o.action==='hunt')votes[o.team][o.lane]+=o.power;
  const [ruby,azure]=s.roost=votes.map(sum);
  wave.roost=[...s.roost];
  s.guardian=ruby===azure?-1:Number(ruby<azure);
  s.dragon=-1;
  if(s.guardian>=0){
    const row=votes[s.guardian];
    // Send an evenly split call to the most threatened lane first.
    s.dragon=[1,0,2].sort((a,b)=>row[b]-row[a]||side(s.guardian)*(s.front[a]-s.front[b]))[0];
  }
}
function verdict(s){
  const [a,b]=s.core;
  if(a&&b&&s.round<s.limit)return null;
  const margin=a-b||((a||b)?sum(s.towers[0])-sum(s.towers[1])||sum(s.front):0);
  const result=margin===0?'Draw':teams[Number(margin<0)]+' wins';
  const note=result+' · Hearts '+a+' / '+b;
  const winners=s.members.filter(m=>margin===0||m.team===Number(margin<0)).map(m=>m.key);
  return {note,winners,end:margin===0?'draw':winners.length?'won':'lost'};
}
// Allocate all hits before applying HP. Rotate equal targets by wave and
// spread the first contacts out, so chat latency never decides a duel.
function skirmish(wave,lane){
  const fighters=wave.orders.filter(o=>o.lane===lane&&battle(o.action)).sort((a,b)=>a.number-b.number);
  const sides=[0,1].map(t=>fighters.filter(o=>o.team===t));
  const shields=new Map(),injury=new Map(fighters.map(o=>[o,o.turretDamage]));
  for(const party of sides){
    if(party.some(o=>signature(o,3)))for(const ally of party)shields.set(ally,1);
    for(const guard of party.filter(o=>o.kind===3&&o.action==='guard')){
      const ally=party.filter(o=>o!==guard&&!shields.has(o)).sort((a,b)=>a.hp-b.hp)[0];
      if(ally)shields.set(ally,1);
    }
  }
  for(const [team,party] of sides.entries()){
    const foes=sides[1-team];
    if(!foes.length)continue;
    for(const [i,o] of party.entries()){
      const start=(wave.round-1+i)%foes.length;
      const targets=foes.slice(start).concat(foes.slice(0,start));
      if(o.kind===5)targets.sort((a,b)=>Number(b.hp<b.maxHp)-Number(a.hp<a.maxHp)||a.hp-b.hp);
      const extra=signature(o,1)||signature(o,2);
      for(const [index,foe] of targets.slice(0,extra?2:1).entries()){
        const raw=o.reserve||o.action==='guard'||index===1&&o.kind===2?1:2;
        const damage=raw-(shields.get(foe)??0);
        if(shields.delete(foe))foe.shielded=1;
        if(damage>0){
          o.hits.push({target:foe.number,damage});
          injury.set(foe,injury.get(foe)+damage);
        }
      }
    }
  }
  for(const o of fighters)o.afterHp=o.hp-injury.get(o);
  // Healing resolves alongside hits and can save a unit on lethal damage.
  for(const o of fighters){
    const bloom=signature(o,4);
    if(!bloom&&!(o.kind===4&&o.action==='guard'))continue;
    const hurt=sides[o.team].filter(a=>a.afterHp<a.maxHp&&(bloom||a!==o))
      .sort((a,b)=>a.afterHp-b.afterHp||a.number-b.number);
    for(const ally of hurt.slice(0,bloom?2:1)){
      const amount=Math.min(bloom?2:1,ally.maxHp-ally.afterHp);
      ally.afterHp+=amount;
      o.heals.push({target:ally.number,amount});
    }
  }
}
function settleHealth(s,wave,units){
  for(const [lane] of wave.lanes.entries())skirmish(wave,lane);
  for(const m of [...s.members,...s.bots])m.recovering=false;
  for(const o of wave.orders){
    const m=o.number?units.get(o.number):s.bots[o.team];
    if(!battle(o.action)&&o.hp<o.maxHp){
      o.heals.push({target:o.number,amount:1});
      o.afterHp++;
    }
    o.afterHp=Math.max(0,o.afterHp);
    o.ko=o.afterHp===0;
    m.hp=o.ko?o.maxHp:o.afterHp;
    if(o.ko){
      m.knockouts++;m.recovering=true;m.recoveryRound=wave.round;
    }
    if(o.lane===wave.spark&&battle(o.action)&&wave.lanes[o.lane].winner===o.team&&m.mana<5){
      m.mana++;o.sparkMana=1;
    }
  }
}
const targetName=seat=>seat?'#'+seat:'CPU';
function report(s,o,fight){
  if(o.action==='claim'){
    const team=s.posts[o.lane].team;
    const result=team<0?'Tie · neutral':team===o.team?'Captured · +4 for two waves':'Lost to '+teams[team];
    return lanes[o.lane]+' post · '+fight.claim.join(' / ')+' · '+result;
  }
  if(o.action==='hunt'){
    const reward=s.guardian===o.team?'Guardian → '+lanes[s.dragon]:s.guardian<0?'Tied hunt':'Hunt lost';
    return reward+' · +'+o.earnedMana+' mana · +2 gold';
  }
  const result=fight.winner===-1?'Tied':fight.winner!==o.team?'Repelled':
    fight.gate?'Gate −'+fight.gate:fight.core?'Heart −'+fight.core:fight.to===fight.from?'Held':'Advanced';
  const route=(o.fromLane!==o.lane?lanes[o.fromLane]+' → ':'')+lanes[o.lane];
  const verb=o.fallback?'Push (low mana)':o.action==='gank'?'Gank':o.action==='skill'?specs[o.kind].skill:o.action;
  const shot=fight.turret;
  const defense=shot?.target===o.number?({jammed:'Turret jammed',guarded:'Shot absorbed',
    fired:'Turret −3 · −1 HP'+(o.manaLost?' · −1 mana':'')})[shot.status]:'';
  return [route,verb+' '+o.power,o.spotted?'Spotted':'',defense,result].filter(Boolean).join(' · ');
}
function resolve(s,cmd,ctx={}){
  if(s.finished)return {error:'This match has ended.'};
  const requests=ctx.responses??[{cmd,player:ctx.player}];
  if(!requests.length||requests.some(r=>!r.player||!parseOrder(r.cmd))||
      new Set(requests.map(r=>r.player.key)).size!==requests.length)return {error:'Send one order per player.'};
  for(const r of requests)recruit(s,r.player);
  // Validate direct callers, too. Ignore stale commands after a roster
  // change without cancelling the rest of the lobby's wave.
  const accepted=requests.filter(r=>!orderError(s,r.cmd,r.player));
  if(!accepted.length)return {error:orderError(s,requests[0].cmd,requests[0].player)};
  const wave={round:s.round+1,spark:spark(s.round+1),people:deployed(s),orders:gather(s,accepted),posts:copyPosts(s),
    guardian:s.guardian,dragon:s.dragon,towers:s.towers.map(row=>[...row]),core:[...s.core],wards:wards(s),forged:forged(s)};
  const units=new Map(s.members.map(m=>[m.number,m]));
  const pushes=grid();
  const wounded=grid();
  for(const o of wave.orders){
    const m=o.number?units.get(o.number):s.bots[o.team];
    Object.assign(o,{kind:m.kind,...health(m),afterHp:m.hp,hits:[],heals:[],turretDamage:0});
    if(o.action==='push')pushes[o.team][o.lane]++;
    if(battle(o.action)&&o.hp<o.maxHp)wounded[o.team][o.lane]++;
  }
  for(const o of wave.orders){
    const {action,lane,team}=o;
    const m=o.number?units.get(o.number):s.bots[team];
    const intercept=action==='cut'&&pushes[1-team][lane]>0;
    const defend=action==='guard'&&s.front[lane]*side(team)<0;
    const crossing=lane!==o.fromLane;
    o.spotted=crossing&&battle(action)&&wave.wards[1-team][lane]>0;
    const execute=signature(o,5)&&wounded[1-team][lane]>0;
    const rank=o.level??m.level;
    const power=action==='gank'&&!crossing?3+rank-1:
      basePower(m.kind,action,rank)+(intercept?6:0)+(defend?5:0)+(execute?3:0);
    o.power=adjusted(weight(power,!o.reserve),o.spotted,o.recovering&&battle(action));
    if(action==='gank'&&crossing)m.lane=m.home=lane;
    o.earnedMana=costly(action)?0:Math.min(5-m.mana,action==='hunt'?2:1);
    m.mana+=costly(action)?-2:o.earnedMana;
    m.gold+=action==='cut'||action==='hunt'?2:1;
    m.acted=true;
    if(!o.number&&s.members.length===1&&m.level<4&&m.gold>=3){m.gold-=3;m.level++;}
  }
  wave.lanes=lanes.map((_,l)=>advance(s,l,wave,units));
  settleHealth(s,wave,units);
  s.last=wave.lanes.map(f=>f.to-f.from||side(f.winner)*(f.gate+f.core)||0);
  hunt(s,wave);
  const awards=[];
  for(const o of wave.orders){
    if(!o.number)continue;
    const m=units.get(o.number),fight=wave.lanes[o.lane];
    const won=o.action==='hunt'?s.guardian===o.team:o.action==='claim'?s.posts[o.lane].team===o.team:fight.winner===o.team;
    const points=o.power+(won?2:0);
    m.last=[report(s,o,fight),...o.hits.map(h=>'Hit '+targetName(h.target)+' −'+h.damage),
      ...o.heals.map(h=>'Heal '+targetName(h.target)+' +'+h.amount),o.shielded?'Shield +1':'',
      o.sparkMana?'Spark +1 mana':'',o.ko?'KO · Respawn · !class available':o.afterHp+'/'+o.maxHp+' HP'].filter(Boolean).join(' · ');
    m.total+=points;
    awards.push({key:m.key,points});
  }
  s.combat=wave;
  s.round++;
  const ending=verdict(s);
  if(ending)s.finished=ending.note;
  else {
    for(const m of s.members){m.ward=-1;m.job=-1;}
    s.cursor=(s.cursor+15)%s.members.length;
    deploy(s);
  }
  const result=wave.lanes.map((f,l)=>{
    const turret=f.turret?'turret '+f.turret.status:'';
    if(!s.last[l])return turret?lanes[l]+' '+turret:'';
    const effect=f.gate?' gate −'+f.gate:f.core?' heart −'+f.core:' advances';
    return teams[f.winner]+' '+lanes[l]+effect+(turret?' · '+turret:'');
  }).filter(Boolean);
  if(s.guardian>=0)result.push(support(s));
  const kos=wave.orders.filter(o=>o.ko).length;
  if(kos)result.push(kos+' KO');
  for(const [l,f] of wave.lanes.entries())if(sum(f.claim)){
    result.push(lanes[l]+' post · '+(teams[s.posts[l].team]??'Neutral'));
  }
  return {points:sum(awards.map(a=>a.points)),awards,delay:2.7,
    note:result.join(' · ')||'The lines hold',...ending};
}

// Live combat keeps one short-lived commitment per seat. Only the new
// command spends resources, swings a weapon, or triggers a turret. Other
// commitments on the bridge contribute pressure and cover without replaying.
function liveRoster(s,cpu=forecast(s)){
  return cpu?[...s.members,s.bots[cpu.team]]:s.members;
}
// A viewer can commit to one objective and still fight. Recomputing
// ownership is deliberately free of movement, damage and resource gains.
function liveObjectives(s){
  const orders=liveRoster(s).map(m=>m.bid).filter(Boolean);
  const claims=s.claims=grid(),until=zeros();
  s.guardianUntil=0;
  for(const o of orders){
    if(o.action==='claim'){
      claims[o.team][o.lane]+=o.power;
      until[o.lane]=Math.min(until[o.lane]||Infinity,o.until);
    }else s.guardianUntil=Math.min(s.guardianUntil||Infinity,o.until);
  }
  s.posts=lanes.map((_,l)=>{
    const ruby=claims[0][l],azure=claims[1][l];
    return ruby===azure?neutralPost():{team:Number(ruby<azure),turns:1,until:until[l]};
  });
  hunt(s,{orders});
}
function expireMember(m,now){
  let changed=false;
  if(m.job>=0&&m.fieldUntil<=now){m.job=-1;m.ward=-1;changed=true;}
  if(m.recovering&&m.recoverUntil<=now){m.recovering=false;changed=true;}
  if(m.stance&&m.stance.until<=now){m.stance=null;changed=true;}
  if(m.bid&&m.bid.until<=now){m.bid=null;changed=true;}
  return changed;
}
function advanceTime(s,now){
  let changed=s.readyAt.some(at=>s.now<at&&at<=now)||Math.ceil(remainingMs(s)/1000)!==Math.ceil(remainingMs(s,now)/1000);
  s.now=now;
  let recount=false;
  for(const m of [...s.members,...s.bots]){
    if(m.bid&&m.bid.until<=now)recount=true;
    if(expireMember(m,now))changed=true;
  }
  if(recount)liveObjectives(s);
  if(s.recent.length&&s.recent[0].at+actionMs<=now){
    s.recent=s.recent.filter(o=>o.at+actionMs>now);
    changed=true;
  }
  return changed;
}
function liveLane(s,wave,roster,trigger){
  const lane=trigger.lane;
  const ready=roster.map(m=>m.stance).filter(o=>o&&o.lane===lane&&battle(o.action));
  const fight=advance(s,lane,{...wave,orders:ready},new Map(roster.map(m=>[m.number,m])),trigger);
  if(fight.from!==fight.to||fight.gate||fight.core)s.readyAt[lane]=s.now+advanceMs;
  return fight;
}
function liveWave(s){
  return {at:s.now,round:s.round+1,spark:spark(s.round+1),people:deployed(s),posts:copyPosts(s),
    guardian:s.guardian,dragon:s.dragon,towers:s.towers.map(row=>[...row]),core:[...s.core],
    wards:wards(s),forged:forged(s),roost:[...s.roost],lanes:s.front.map(from=>({
      from,to:from,power:[0,0],winner:-1,blocked:[0,0],claim:[0,0],postBonus:0,gate:0,core:0,turret:null
    }))};
}
function liveUnit(m,lane,action){
  return {number:m.number,kind:m.kind,team:m.team,fromLane:m.lane,lane,action,reserve:!m.active,
    ...health(m),afterHp:m.hp,hits:[],heals:[],turretDamage:0,power:0};
}
function respawn(s,m,o){
  o.afterHp=Math.max(0,m.hp);o.ko=!o.afterHp;
  if(!o.ko)return;
  m.hp=o.maxHp;m.knockouts++;m.recovering=true;m.recoverUntil=s.now+stanceMs;
  m.safeUntil=s.now+actionMs;m.stance=null;m.shieldUntil=0;
}
function liveHits(s,m,o,allies,enemies){
  const reactions=new Map();
  const reaction=t=>{
    if(t===m)return o;
    if(!reactions.has(t))reactions.set(t,liveUnit(t,o.lane,'hit'));
    return reactions.get(t);
  };
  const heal=(t,value)=>{
    const amount=Math.min(specs[t.kind].hp-t.hp,value);
    if(!amount)return;
    reaction(t);t.hp+=amount;
    o.heals.push({target:t.number,amount});
  };
  if(!battle(o.action))heal(m,1);
  else{
    m.hp-=o.turretDamage;
    for(const [i,t] of enemies.slice(0,signature(o,1)||signature(o,2)?2:1).entries()){
      const raw=o.reserve||o.action==='guard'||i===1&&o.kind===2?1:2;
      const r=reaction(t);
      r.shielded=Number(t.shieldUntil>s.now);
      const damage=Math.min(t.hp,raw-r.shielded);
      t.shieldUntil=0;
      t.hp-=damage;
      if(damage)o.hits.push({target:t.number,damage});
    }
    const guard=o.action==='guard';
    if(signature(o,3))for(const t of allies)t.shieldUntil=s.now+stanceMs;
    if(guard&&m.kind===3){
      const t=allies.find(a=>a!==m&&!(a.shieldUntil>s.now));
      if(t)t.shieldUntil=s.now+stanceMs;
    }
    if(signature(o,4)||guard&&m.kind===4){
      const injured=allies.filter(a=>(!guard||a!==m)&&a.hp<specs[a.kind].hp);
      for(const a of injured.slice(0,guard?1:2))heal(a,guard?1:2);
    }
  }
  respawn(s,m,o);
  for(const [t,r] of reactions){
    respawn(s,t,r);
    t.last=(r.ko?'KO · change class now':r.afterHp+'/'+r.maxHp+' HP')+' · '+
      (r.team===o.team?'Healed by ':r.shielded?'Shielded against ':'Hit by ')+targetName(o.number);
  }
  o.reactions=[...reactions.values()];
}
function liveStrike(s,m,verb,lane,level=m.level){
  const wave=liveWave(s),roster=liveRoster(s),team=m.team;
  const action=verb==='skill'&&m.mana<2?'push':verb;
  const o=liveUnit(m,lane,action);
  o.at=s.now;o.seq=++s.seq;o.fallback=action!==verb;
  const crossing=m.lane!==lane;
  o.spotted=battle(action)&&crossing&&wave.wards[1-team][lane]>0;
  const present=roster.filter(t=>t!==m&&(t.stance?battle(t.stance.action)&&t.stance.lane===lane:t.active&&t.lane===lane));
  const allies=[m,...present.filter(t=>t.team===team)].sort((a,b)=>a.hp-b.hp||a.number-b.number);
  const enemies=present.filter(t=>t.team!==team&&!(t.safeUntil>s.now));
  const wounded=t=>t.hp<specs[t.kind].hp;
  enemies.sort((a,b)=>(m.kind===5?(Number(wounded(b))-Number(wounded(a))||a.hp-b.hp):
    Number(b.stance?.action==='guard')-Number(a.stance?.action==='guard'))||a.number-b.number);
  const bonus=action==='cut'&&enemies.some(t=>t.stance?.action==='push')?6:
    action==='guard'&&s.front[lane]*side(team)<0?5:signature(o,5)&&enemies.some(wounded)?3:0;
  const power=action==='gank'&&!crossing?3+level-1:basePower(m.kind,action,level)+bonus;
  o.power=adjusted(weight(power,m.active),o.spotted,m.recovering&&battle(action));
  if(action==='gank'&&crossing)m.lane=m.home=lane;
  o.earnedMana=costly(action)?0:Math.min(5-m.mana,action==='hunt'?2:1);
  m.mana+=costly(action)?-2:o.earnedMana;
  m.gold+=action==='cut'||action==='hunt'?2:1;
  m.acted=true;
  // Snapshot primitive fields before the replay acquires hit reactions.
  const stance=m.stance={...o,until:s.now+stanceMs};
  let fight=wave.lanes[lane];
  const settling=s.readyAt[lane]>s.now;
  if(battle(action)){
    fight=wave.lanes[lane]=liveLane(s,wave,roster,stance);
    for(const key of ['breach','turretDamage','manaLost','earnedMana'])if(key in stance)o[key]=stance[key];
    if(wave.spark===lane&&fight.winner===team&&m.mana<5&&!settling){
      o.sparkMana=1;m.mana++;
    }
  }else{
    const previous=s.guardian;
    m.bid={team,action,lane,power:o.power,until:s.now+rotationMs};
    liveObjectives(s);
    wave.guardian=s.guardian;wave.dragon=s.dragon;wave.roost=[...s.roost];wave.posts=copyPosts(s);
    if(action==='hunt'&&team===s.guardian&&previous!==team){
      // Only a command that actually captures the guardian can call it
      // forward. Re-aiming or refreshing control never grants free steps.
      const target=s.dragon;
      wave.lanes[target]=liveLane(s,wave,roster,{team,lane:target,action:'guardian'});
    }
    fight.claim=s.claims.map(row=>row[lane]);
  }
  liveHits(s,m,o,allies,enemies);
  s.last=wave.lanes.map(f=>f.to-f.from||side(f.winner)*(f.gate+f.core)||0);
  o.gate=fight.gate;o.core=fight.core;o.turret=fight.turret;
  s.recent.push(o);
  s.combat={...wave,round:s.round,seq:o.seq,orders:[o,...o.reactions]};
  const objective=action==='hunt'?support(s):lanes[lane]+' post · '+(teams[s.posts[lane].team]??'Neutral');
  const result=battle(action)?report(s,o,fight):action+' '+o.power+' for 6s · '+objective;
  m.last=[result,settling&&battle(action)?'Pressure renewed · line settling':'',
    ...o.hits.map(h=>'Hit '+targetName(h.target)+' −'+h.damage),...o.heals.map(h=>'Heal '+targetName(h.target)+' +'+h.amount),
    o.sparkMana?'Spark +1 mana':'',o.ko?'KO · !class available':o.afterHp+'/'+o.maxHp+' HP'].filter(Boolean).join(' · ');
  const points=o.power+2*Number(fight.winner===team);
  m.total=(m.total||0)+points;
  const ending=verdict(s);
  if(ending)s.finished=ending.note;
  return {note:targetName(m.number)+' · '+m.last,points:m.number?points:0,
    awards:m.number?[{key:m.key,points}]:[],...ending};
}
function liveAct(s,cmd,{player,now=s.now}={}){
  if(now>s.now)liveTick(s,{now});
  if(!player||s.finished)return {error:'No active match.'};
  const m=recruit(s,player);
  const issue=orderError(s,cmd,player);
  if(issue)return {error:issue};
  if(s.started==null){
    s.started=s.now;s.nextWave=s.now+rotationMs;s.nextBot=s.now+advanceMs;
  }
  const [,verb,target]=parseOrder(cmd);
  return liveStrike(s,m,verb,target?paths.indexOf(target):m.lane);
}
function rotate(s){
  s.round++;
  const ending=verdict(s);
  if(ending){s.finished=ending.note;return ending;}
  s.nextWave+=rotationMs;
  if(s.members.length>15)s.cursor=(s.cursor+15)%s.members.length;
  deploy(s);
  return {note:'Rotation '+(s.round+1)+' · '+support(s)};
}
function liveTick(s,{now}={}){
  if(!s.realtime||s.finished||!(now>s.now))return null;
  let result=null;
  let changed=false;
  while(s.started!=null&&Math.min(s.nextBot,s.nextWave)<=now){
    const rotation=s.nextWave<=s.nextBot;
    const at=rotation?s.nextWave:s.nextBot;
    if(advanceTime(s,at))changed=true;
    if(rotation)result=rotate(s);
    else{
      s.nextBot+=advanceMs;
      const cpu=forecast(s);
      if(cpu){
        const bot=s.bots[cpu.team];
        bot.moves++;
        result=liveStrike(s,bot,cpu.action,cpu.lane,cpu.level);
        if(s.members.length===1&&bot.gold>=3&&bot.level<4){bot.gold-=3;bot.level++;}
      }
    }
    if(result?.end)return result;
  }
  const expired=advanceTime(s,now);
  return result??(expired||changed?{}:null);
}

export const rift={
  individual:true,realtime:true,tick:liveTick,verbs:commands,personalVerbs:['ward','temper','class'],interactions:fieldActions,
  create({random=Math.random,realtime=false,now=0}={}){
    const seed=Math.floor(random()*72);
    return {id:'rift',limit,round:0,seed,cursor:0,members:[],core:[heartHP,heartHP],
      towers:[Array(3).fill(gateHP),Array(3).fill(gateHP)],front:zeros(),last:zeros(),
      guardian:-1,dragon:-1,roost:[0,0],combat:null,posts:lanes.map(neutralPost),
      ...(realtime?{realtime:true,now,started:null,nextWave:null,nextBot:null,readyAt:zeros(),seq:0,recent:[],
        claims:grid(),guardianUntil:0}:{}),
      bots:teams.map((_,team)=>({kind:seed%3,level:1,mana:1,gold:1,hp:specs[seed%3].hp,recovering:false,knockouts:0,
        ...(realtime?{number:0,team,moves:0,lane:seed%3,active:true,job:-1,ward:-1}:{})}))};
  },
  join(s,player,{returning}={}){recruit(s,player,returning);},
  checkout:get,
  leave(s,key){
    const i=s.members.findIndex(p=>p.key===key);
    if(i<0)return;
    s.members.splice(i,1);
    if(i<s.cursor)s.cursor--;
    if(s.cursor>=s.members.length)s.cursor=0;
    deploy(s);
    if(s.realtime)liveObjectives(s);
  },
  orderError,
  parse(s,text,{player}={}){return !s.finished&&!orderError(s,text,player)?text:null;},
  validPersonal(s,text){return !s.finished&&validTool(text);},
  personal:field,playerChoices:choices,
  member(s,player){
    const p=get(s,player);
    if(!p)return {role:'Recruit',level:1,detail:'Awaiting orders'};
    const detail=teams[p.team]+' · '+(p.active?'':'Reserve · ')+lanes[p.lane]+' · '+p.mana+' mana · '+p.gold+' gold';
    return {team:p.team,lane:p.lane,unit:p.kind,level:p.level,role:roles[p.kind],...health(p),detail};
  },
  stats,view,act:(s,cmd,ctx)=>s.realtime?liveAct(s,cmd,ctx):resolve(s,cmd,ctx)
};
