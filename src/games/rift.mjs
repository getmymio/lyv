// Classic Rift is a simultaneous duel. Seats deploy in groups of five, but a
// command can send power to any lane. Only resolved orders enter the scene.
const teams=['Ruby','Azure'],roles=['Lancer','Ranger','Artificer'],lanes=['Top','Mid','Bot'];
const commands=['push','cut','guard','siege','hunt','claim','gank'];
const fieldActions=['!ward','!temper'];
const limit=20,gateHP=3,heartHP=10,spirit=8;
const postPower=4;
const neutralPost=()=>({team:-1,turns:0});
const copyPosts=s=>s.posts.map(post=>({...post}));
const names=words=>words.map(w=>w.toLowerCase());
const paths=names(lanes),classes=names(roles);
const action=(cmd,label)=>({cmd:'!'+cmd,label});
const moves=[
  action('push','Advance · +1 mana'),action('cut','Counter pushes · +2 gold'),
  action('guard','Defend your half'),action('siege','+1 damage · 2 mana'),action('hunt','Call guardian · +2 mana'),
  action('claim','Watchpost · +4 for two waves')
];
const fields=[action('ward','Spot jungle orders · blunt one siege'),action('temper','Raise rank · 3 gold')];
const builds=classes.map((c,i)=>action('class '+c,['+2 push','+1 cut · +2 hunt','+2 siege · +1 guard'][i]));
const zeros=()=>[0,0,0];
const grid=()=>[zeros(),zeros()];
const sum=xs=>xs.reduce((a,b)=>a+b,0);
const side=team=>team===0?1:-1;
const get=(s,player)=>s.members.find(m=>m.key===player?.key);
const wave=s=>(s.finished?s.round:s.round+1)+'/'+s.limit;
const support=(s)=>s.guardian<0?'Wild':teams[s.guardian]+' +'+spirit+' '+lanes[s.dragon];
const frontLabel=f=>f===0?'Midpoint':teams[Number(f<0)]+' +'+Math.abs(f);
export const weight=(n,active)=>active?n:Math.max(1,Math.round(n*.65));

export function basePower(kind,action,level=1){
  const n={push:4+2*Number(kind===0),cut:2+Number(kind===1),guard:3+Number(kind===2),
    siege:7+2*Number(kind===2),hunt:4+2*Number(kind===1),claim:4,gank:7};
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
  const m={team:Number(ruby*2>i),lane:pair%3,kind:pair%3,level:1,mana:1,gold:1,
    job:-1,ward:-1,acted:false,total:0,last:'Ready for your first wave',
    ...returning,key:player.key,number:Number(player.key)||i+1};
  if(m.fieldRound!==s.round){m.job=-1;m.ward=-1;}
  s.members.push(m);deploy(s);
  return m;
}
function deployed(s){
  return s.members.filter(m=>m.active).map(({number,team,lane,kind,mana,gold,level,job,ward})=>
    ({number,team,lane,kind,mana,gold,level,job,ward}));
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
  const beat=(s.seed+s.round)%8;
  const position=s.front.map(f=>f*side(team));
  const target=Math.max(...position),danger=Math.min(...position);
  const defend=danger<0&&(danger===-2||beat%3!==0);
  const lane=s.members.length>1?s.members.findLast(m=>m.team!==team).lane:
    defend?position.indexOf(danger):target>0?position.indexOf(target):(s.seed+Math.floor(s.round/3))%3;
  const fromLane=bot.home??s.seed%3;
  const ambush=s.members.length===1&&s.round>=4&&fromLane!==lane&&beat===3;
  const action=ambush?'gank':defend&&beat%2===0?'guard':bot.mana>=2&&(target===2||beat%2===1)?'siege':
    !defend&&beat===4?'hunt':beat%3===1?'cut':'push';
  // A helper matches the lobby's average rank at the start of the wave.
  // Only the solo opponent buys ranks independently.
  const level=s.members.length===1?bot.level:
    Math.round(sum(s.members.map(m=>m.level-Number(m.job===1)))/s.members.length);
  return {team,lane,fromLane,action,kind:bot.kind,level,mana:bot.mana};
}
const parseOrder=text=>/^!(push|cut|guard|siege|hunt|claim|gank(?= ))(?: (top|mid|bot))?$/.exec(text);
const battle=verb=>verb!=='hunt'&&verb!=='claim';
const spot=(power,spotted)=>Math.max(1,power-(spotted?2:0));
const validTool=text=>/^!(ward(?: (?:top|mid|bot))?|temper|class (?:lancer|ranger|artificer))$/.test(text);
function field(s,text,{player}){
  if(s.finished||!validTool(text))return {error:'Choose an available field action.'};
  const m=recruit(s,player);
  const [cmd,arg]=text.split(' ');
  if(cmd==='!class'){
    if(m.acted)return {error:'Your class is locked for this match.'};
    m.kind=classes.indexOf(arg);
    return {note:'#'+m.number+' · '+teams[m.team]+' '+roles[m.kind]+' · '+builds[m.kind].label};
  }
  if(m.job>=0)return {error:'Field action used. Your battle order is still available.'};
  if(cmd==='!temper'){
    if(m.level>=4||m.gold<3)return {error:'Tempering costs 3 gold, up to rank 4.'};
    m.level++;m.gold-=3;
  }else{
    m.ward=arg?paths.indexOf(arg):m.lane;
  }
  m.fieldRound=s.round;m.job=fieldActions.indexOf(cmd);
  const result=m.job?'Rank '+m.level:lanes[m.ward]+' ward';
  return {points:1,note:'#'+m.number+' · '+teams[m.team]+' · '+result};
}
function choices(s,player){
  const m=get(s,player);
  if(!m||s.finished)return [];
  const available=[];
  const hostile=wards(s)[1-m.team];
  for(const [index,move] of [...moves,action('gank','Switch lane and jam turret')].entries()){
    const verb=commands[index],fallback=verb==='siege'&&m.mana<2;
    const power=basePower(m.kind,fallback?'push':verb,m.level);
    const info=fallback?'Push instead · need 2 mana':move.label;
    const label=l=>{
      const defend=verb==='guard'&&s.front[l]*side(m.team)<0;
      const spotted=l!==m.lane&&battle(verb)&&hostile[l]>0;
      const staying=verb==='gank'&&l===m.lane;
      const n=spot(weight(power+(defend?5:0)-(staying?4:0),m.active),spotted);
      const counter=verb==='cut'?' / '+spot(weight(power+6,m.active),spotted):'';
      const detail=staying?'Already here · no jam':spotted&&verb==='gank'?'Switch lane · no jam':info;
      return n+counter+' · '+(spotted?'Spotted · ':'')+detail;
    };
    if(verb!=='gank')available.push({...move,label:lanes[m.lane]+' · '+label(m.lane)});
    for(const [l,lane] of paths.entries())available.push(action(verb+' '+lane,label(l)));
  }
  if(m.job<0){
    available.push(fields[0],...paths.map(lane=>action('ward '+lane,fields[0].label)));
    if(m.gold>=3&&m.level<4)available.push(fields[1]);
  }
  if(!m.acted)available.push(...builds);
  return available;
}
function stats(s,player){
  const m=get(s,player),bot=forecast(s);
  const fields=m.job<0?'Ready':m.job?'Tempered':lanes[m.ward]+' ward';
  return {personal:{
    Crest:teams[m.team],Assignment:m.active?'Deployed':'Reserve · 65% power',Lane:lanes[m.lane],
    Mana:m.mana,Gold:m.gold,Rank:m.level,Specialty:builds[m.kind].label,
    'Home lane':m.home==null?'Rotating':lanes[m.home],'Field action':fields,'Last wave':m.last
  },shared:{
    Wave:wave(s),Hearts:'Ruby '+s.core[0]+' · Azure '+s.core[1],
    ...Object.fromEntries(lanes.map((name,l)=>[name,'Ruby '+s.towers[0][l]+' · '+frontLabel(s.front[l])+' · Azure '+s.towers[1][l]])),
    Watchposts:s.posts.map(({team,turns},l)=>lanes[l]+' '+(team<0?'neutral':teams[team]+' ×'+turns)).join(' · '),
    Turrets:lanes.filter((_,l)=>Math.abs(s.front[l])===2&&s.towers[Number(s.front[l]>0)][l]).join(' · ')||'None in range',
    Guardian:support(s),Opponent:bot?teams[bot.team]+' · '+bot.action+' '+lanes[bot.lane]:null
  }};
}
const hint='Add top, mid or bot to aim. !gank mid switches lanes and jams a turret. !ward spots arrivals for −2 power and prevents the jam. !guard absorbs turret fire. !cut counters pushes. !siege needs 2 mana. !hunt wins +8 next wave. !claim adds +4 for two waves. One !ward or !temper per wave.';
const help='!join · !class lancer / ranger / artificer. Aim top, mid or bot. !push gains mana, !cut counters pushes, !siege costs 2 mana. !gank mid switches lanes and jams a turret. !guard absorbs fire. !ward mid spots arrivals (−2, no jam) or !temper for 3 gold. !hunt +8 next wave. !claim +4 for two waves. Break the gate then the heart. Reserves act at 65%.';
function view(s){
  const people=deployed(s),cpu=forecast(s);
  const scene={id:'rift',round:s.round,limit:s.limit,people,active:people.map(m=>m.number),
    reserve:s.members.length-people.length,jobs:fieldActions.map((_,i)=>s.members.filter(m=>m.job===i).length),
    front:[...s.front],core:[...s.core],towers:s.towers.map(row=>[...row]),wards:wards(s),forged:forged(s),posts:copyPosts(s),
    guardian:s.guardian,dragon:s.dragon,roost:[...s.roost],last:[...s.last],cpu,combat:s.combat};
  const stats=['Wave '+wave(s),'Ruby '+s.core[0]+' · Azure '+s.core[1],s.guardian<0?'Wild guardian':support(s)];
  if(cpu)stats.push('CPU '+cpu.action+' '+lanes[cpu.lane]);
  const pace=s.round>=16?'Advances strike from anywhere with +1 damage.':
    s.round>=12?'Every advance strikes the gate or open heart.':'Win twice from center to reach the gate, then strike.';
  return {scene,stats,hint:pace+' '+hint,help:help+' Wave 13+ strikes on advances. Wave 17+ adds 1 damage.',seconds:25,
    prompt:s.finished||'Destroy the enemy heart. Choose a lane with orders like !push mid.',
    choices:s.finished?[]:moves,actions:s.finished?[]:[...fields,...builds]};
}

// A spent siege falls back before evaluating counters. Neither submission
// order nor a last-second class choice changes who counts as a pusher.
function gather(s,requests){
  const bot=forecast(s),orders=[];
  for(const {player,cmd} of requests){
    const m=get(s,player);
    const [,verb,target]=parseOrder(cmd);
    const action=verb==='siege'&&m.mana<2?'push':verb;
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
function turretAt(s,lane,wave,power,units){
  const team=Number(s.front[lane]>0),enemy=1-team;
  if(Math.abs(s.front[lane])!==2||!wave.towers[team][lane])return null;
  const attackers=wave.orders.filter(o=>o.team===enemy&&o.lane===lane&&battle(o.action))
    .sort((a,b)=>b.power-a.power||a.number-b.number);
  if(!attackers.some(o=>o.action!=='guard'))return null;
  const jammer=attackers.find(o=>o.action==='gank'&&o.fromLane!==lane&&!o.spotted);
  if(jammer)return {team,status:'jammed',target:jammer.number};
  const guard=attackers.find(o=>o.action==='guard');
  if(guard)return {team,status:'guarded',target:guard.number};
  power[enemy]=Math.max(0,power[enemy]-3);
  // Only interrupt mana gained this wave, never charge a siege twice.
  const shot=attackers.find(o=>o.earnedMana>0)??attackers[0];
  if(shot.earnedMana>0){
    const m=shot.number?units.get(shot.number):s.bots[enemy];
    m.mana--;shot.earnedMana--;
    shot.manaLost=1;
  }
  return {team,status:'fired',target:shot.number};
}
function advance(s,lane,wave,units){
  const from=s.front[lane],power=[0,0],sieges=[0,0],offence=[false,false];
  const blocked=[0,0],claim=[0,0],post=wave.posts[lane];
  for(const o of wave.orders){
    if(o.lane!==lane||o.action==='hunt')continue;
    if(o.action==='claim'){claim[o.team]+=o.power;continue;}
    power[o.team]+=o.power;
    if(o.action!=='guard')offence[o.team]=true;
    if(o.action==='siege')sieges[o.team]++;
  }
  s.posts[lane]=nextPost(post,claim);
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
  const turret=turretAt(s,lane,wave,power,units);
  const winner=power[0]===power[1]?-1:Number(power[0]<power[1]);
  const fight={from,to:from,power,winner,blocked,gate:0,core:0,claim,postBonus,turret};
  if(winner<0||postBonus&&winner===post.team&&!garrison)return fight;
  const direction=side(winner),enemy=1-winner;
  if(from*direction>=0&&!offence[winner])return fight;
  if(from*direction<2){
    fight.to=s.front[lane]=from+direction;
  }
  // The last eight waves add artillery to every advance, including a
  // successful counterattack on home soil. A stationary guard never fires.
  if(from*direction===2||wave.round>=13){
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
function report(s,o,fight){
  if(o.action==='claim'){
    const team=s.posts[o.lane].team;
    const result=team<0?'Tie · neutral':team===o.team?'Captured · +4 for two waves':'Lost to '+teams[team];
    return lanes[o.lane]+' post · '+fight.claim.join(' / ')+' · '+result;
  }
  if(o.action==='hunt'){
    const reward=s.guardian===o.team?'Guardian → '+lanes[s.dragon]:s.guardian<0?'Tied hunt':'Hunt lost';
    return reward+' · +2 mana · +2 gold';
  }
  const result=fight.winner===-1?'Tied':fight.winner!==o.team?'Repelled':
    fight.gate?'Gate −'+fight.gate:fight.core?'Heart −'+fight.core:fight.to===fight.from?'Held':'Advanced';
  const route=(o.fromLane!==o.lane?lanes[o.fromLane]+' → ':'')+lanes[o.lane];
  const verb=o.fallback?'Push (low mana)':o.action==='gank'?'Gank':o.action;
  const shot=fight.turret;
  const defense=shot?.target===o.number?({jammed:'Turret jammed',guarded:'Shot absorbed',
    fired:'Turret −3'+(o.manaLost?' · −1 mana':'')})[shot.status]:'';
  return [route,verb+' '+o.power,o.spotted?'Spotted':'',defense,result].filter(Boolean).join(' · ');
}
function resolve(s,cmd,ctx={}){
  if(s.finished)return {error:'This match has ended.'};
  const requests=ctx.responses??[{cmd,player:ctx.player}];
  if(!requests.length||requests.some(r=>!r.player||!parseOrder(r.cmd))||
      new Set(requests.map(r=>r.player.key)).size!==requests.length)return {error:'Send one order per player.'};
  for(const r of requests)recruit(s,r.player);
  const wave={round:s.round+1,people:deployed(s),orders:gather(s,requests),posts:copyPosts(s),
    guardian:s.guardian,dragon:s.dragon,towers:s.towers.map(row=>[...row]),core:[...s.core],wards:wards(s),forged:forged(s)};
  const units=new Map(s.members.map(m=>[m.number,m]));
  const pushes=grid();
  for(const o of wave.orders)if(o.action==='push')pushes[o.team][o.lane]++;
  for(const o of wave.orders){
    const {action,lane,team}=o;
    const m=o.number?units.get(o.number):s.bots[team];
    const intercept=action==='cut'&&pushes[1-team][lane]>0;
    const defend=action==='guard'&&s.front[lane]*side(team)<0;
    const crossing=lane!==o.fromLane;
    o.spotted=crossing&&battle(action)&&wave.wards[1-team][lane]>0;
    const power=basePower(m.kind,action,o.level??m.level)+(intercept?6:0)+(defend?5:0)-(action==='gank'&&!crossing?4:0);
    o.power=spot(weight(power,!o.reserve),o.spotted);
    if(action==='gank'&&crossing)m.lane=m.home=lane;
    o.earnedMana=action==='siege'?0:Math.min(5-m.mana,action==='hunt'?2:1);
    m.mana+=action==='siege'?-2:o.earnedMana;
    m.gold+=action==='cut'||action==='hunt'?2:1;
    m.acted=true;
    if(!o.number&&s.members.length===1&&m.level<4&&m.gold>=3){m.gold-=3;m.level++;}
  }
  wave.lanes=lanes.map((_,l)=>advance(s,l,wave,units));
  s.last=wave.lanes.map(f=>f.to-f.from||side(f.winner)*(f.gate+f.core)||0);
  hunt(s,wave);
  const awards=[];
  for(const o of wave.orders){
    if(!o.number)continue;
    const m=units.get(o.number),fight=wave.lanes[o.lane];
    const won=o.action==='hunt'?s.guardian===o.team:o.action==='claim'?s.posts[o.lane].team===o.team:fight.winner===o.team;
    const points=o.power+(won?2:0);
    m.last=report(s,o,fight);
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
  for(const [l,f] of wave.lanes.entries())if(sum(f.claim)){
    result.push(lanes[l]+' post · '+(teams[s.posts[l].team]??'Neutral'));
  }
  return {points:sum(awards.map(a=>a.points)),awards,delay:2.7,
    note:result.join(' · ')||'The lines hold',...ending};
}

export const rift={
  individual:true,verbs:commands,personalVerbs:['ward','temper','class'],interactions:fieldActions,
  create({random=Math.random}={}){
    const seed=Math.floor(random()*72);
    return {id:'rift',limit,round:0,seed,cursor:0,members:[],core:[heartHP,heartHP],
      towers:[Array(3).fill(gateHP),Array(3).fill(gateHP)],front:zeros(),last:zeros(),
      guardian:-1,dragon:-1,roost:[0,0],combat:null,posts:lanes.map(neutralPost),
      bots:teams.map(()=>({kind:seed%3,level:1,mana:1,gold:1}))};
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
  },
  parse(s,text){return !s.finished&&parseOrder(text)?text:null;},
  validPersonal(s,text){return !s.finished&&validTool(text);},
  personal:field,playerChoices:choices,
  member(s,player){
    const p=get(s,player);
    if(!p)return {role:'Recruit',level:1,detail:'Awaiting orders'};
    const detail=teams[p.team]+' · '+(p.active?'':'Reserve · ')+lanes[p.lane]+' · '+p.mana+' mana · '+p.gold+' gold';
    return {team:p.team,lane:p.lane,unit:p.kind,level:p.level,role:roles[p.kind],detail};
  },
  stats,view,act:resolve
};
