// The League of Chatters. One continuous, server-authoritative battlefield.
// Positions are normalized lane distances, always Ruby (0) to Azure (1).
// Real chat orders resolve immediately. A 200 ms simulation clock drives
// traffic, targeting and cooldowns even if neither broadcast is connected.
import {durability,minionHealth,scaleBattlefield} from './league-health.mjs';
import {travelTimes} from '../../public/games/league-paths.js';
export const teams=['Ruby','Azure'],lanes=['Top','Mid','Bot'];
export const roles=['Lancer','Ranger','Artificer','Warden','Medic','Shade'];
export const specs=[
  {hp:114,power:12,range:.045,skill:'Breakthrough',ult:'Sunfall',tip:'Pierce two enemies and gain a shield',ultimate:'Strike four enemies and shield yourself'},
  {hp:91,power:11,range:.088,skill:'Volley',ult:'Star rain',tip:'Shoot three enemies at range',ultimate:'Rain arrows on five enemies'},
  {hp:99,power:10,range:.068,skill:'Blast',ult:'Firestorm',tip:'Bombard a defended lane or siege with cover',ultimate:'Blast the lane and hit a structure with cover'},
  {hp:142,power:9,range:.042,skill:'Bastion',ult:'Sanctuary',tip:'Shield up to three allies',ultimate:'Protect five allies and strike nearby foes'},
  {hp:96,power:8,range:.075,skill:'Mend',ult:'Bloom',tip:'Heal the two most injured allies',ultimate:'Heal and shield five allies'},
  {hp:90,power:13,range:.049,skill:'Ambush',ult:'Execution',tip:'Stab the weakest enemy',ultimate:'Execute a wounded enemy or strike for heavy damage'}
];
const lower=x=>x.toLowerCase(),paths=lanes.map(lower),classes=roles.map(lower);
const thresholds=[0,15,40,75,125];
const unlocks=['','!skill','!dash','!ult','!rally'];
const abilities={guard:[1,3600],skill:[2,6800],dash:[3,7600],ult:[4,18400],rally:[5,12000]};
const verbs=['push','cut','guard','siege','hunt','gank','skill','ult','dash','rally','class','league','ward',...paths];
// Wave one spawns immediately. Plating drops with wave fourteen.
const duration=300000,stepMs=200,waveMs=12000,breakAt=13*waveMs,finalAt=duration-30000;
const respawnMs=5000,idleMs=60000,warnMs=45000;
const cap=(n,lo,hi)=>Math.max(lo,Math.min(hi,n));
const forward=t=>t?-1:1;
const onLane=(team,distance)=>team?1-distance:distance;
const elapsed=s=>s.started===null?0:Math.min(duration,s.now-s.started);
const final=s=>elapsed(s)>=finalAt;
const clock=s=>Math.ceil((duration-elapsed(s))/1000)+'s';
const delay=(s,deadline)=>Math.max(0,deadline-s.now);
const secs=ms=>Math.ceil(ms/1000)+'s';
const waiting=(s,m,action)=>delay(s,m.cooldowns[action]||0);
const teamHero=(s,player)=>s.people.get(player?.key);
const fighters=s=>[...s.people.values()].filter(h=>!h.inactive).concat(s.bots);
const present=m=>m.hp>0&&!m.route&&!m.inactive;
const distance=(a,b)=>Math.abs(a.p-b.p);
const isHero=m=>m.type==='hero';
const levelFor=xp=>thresholds.filter(t=>t<=xp).length;
const health=(s,role,level)=>Math.round((specs[role].hp+(level-1)*4)*s.scale.hero);
const rankPower=m=>m.level===5?4:m.level-1;
const targetLoc=({id,lane,p})=>({id,lane,p});
const pick=(cmd,label)=>({cmd,label});
const base=(team,lane)=>({team,lane,id:'core'+team,p:team,type:'core'});
const turret=(s,team,lane)=>s.towers[team*3+lane];

function create({now=0}={}){
  const scale=durability(0);
  return {id:'rift',realtime:true,now,started:null,ended:false,turn:0,winner:null,
    people:new Map(),bots:[],botSerial:0,get bot(){return this.bots[0]??null;},
    scale,active:[0,0],cores:[scale.core,scale.core],wave:0,minions:[],
    coreBars:teams.map(()=>({hp:scale.core,maxHp:scale.core})),
    // Team totals survive departures and the removal of a solo opponent.
    kills:[0,0],teamDeaths:[0,0],teamAssists:[0,0],teamDamage:[0,0],
    towers:teams.flatMap((_,team)=>lanes.map((_,lane)=>({
      id:'t'+team+lane,type:'tower',team,lane,p:onLane(team,.24),hp:scale.tower,maxHp:scale.tower,fireAt:0
    }))),
    camps:lanes.map((_,lane)=>({id:'c'+lane,type:'camp',lane,p:.5,hp:scale.camp,maxHp:scale.camp,
      engaged:false,readyAt:0,attackAt:0,resetAt:0})),
    nextWave:0,nextStep:0,seq:0,events:[],serial:0,awards:new Map()};
}
function slot(s,team){
  const crew=[...s.people.values()].filter(a=>!a.inactive&&a.team===team);
  const counts=lanes.map((_,lane)=>crew.filter(m=>m.lane===lane).length);
  return [1,0,2].find(l=>counts[l]===Math.min(...counts));
}
function makeHero(s,key,team,lane,role,bot=false,startingXp=0){
  // New viewers can participate as late as the final push. Veterans keep
  // their earned advantage, and rejoining cannot reset a life or cooldown.
  const xp=Math.max(startingXp,elapsed(s)>=90000?40:elapsed(s)>=42000?15:0);
  const level=levelFor(xp),maxHp=health(s,role,level),n=bot?--s.botSerial:Number(key);
  return {id:'h'+n,type:'hero',key,n,bot,team,lane,role,level,xp,maxHp,hp:maxHp,p:onLane(team,.26),
    kills:0,assists:0,deaths:0,damage:0,streak:0,mode:'cut',focus:null,route:null,fireAt:s.now,
    lastActiveAt:s.now,inactive:false,
    shield:0,shieldUntil:0,reviveAt:0,fastUntil:0,classUntil:s.now+6000,
    cooldowns:{},rallyAt:125,hits:new Map(),support:new Map(),last:'Marching to '+lanes[lane]};
}
function nextTeam(s){
  if(s.active[0]!==s.active[1])return Number(s.active[0]>s.active[1]);
  // Break ties by reserved seats, so a returning group is less likely to
  // create a second imbalance. No existing player is ever reassigned.
  let delta=0;
  for(const h of s.people.values())delta+=forward(h.team);
  return Number(delta>0);
}
function balance(s){
  const active=[0,0];
  for(const h of s.people.values())if(!h.inactive)active[h.team]++;
  s.active=active;
  const team=Number(active[0]>active[1]),needed=Math.abs(active[0]-active[1]);
  s.bots=s.bots.filter(h=>h.team===team).slice(0,needed);
  // A fresh substitute should survive the current fight. Match the middle
  // active player's unlocks, never their score or kill streak.
  const xp=[...s.people.values()].filter(h=>!h.inactive).map(h=>h.xp).sort((a,b)=>a-b);
  const startingXp=Math.min(thresholds.at(-1),xp[Math.floor(xp.length/2)]??0);
  // Fill the most undermanned lane. Keep unaffected substitutes' HP,
  // paths and cooldowns when the roster changes.
  while(s.bots.length<needed){
    const deficit=[0,0,0];
    for(const h of fighters(s))deficit[h.route?.to??h.lane]+=h.team===team?-1:1;
    const lane=[1,0,2].find(l=>deficit[l]===Math.max(...deficit));
    const bot=makeHero(s,null,team,lane,(s.bots.length+1)%roles.length,true,startingXp);
    // Display only occupied CPU seats. Keep the serial ID unique for
    // combat attribution if a replacement retires and another joins.
    bot.cpuSeat=s.bots.length+1;
    bot.nextOrder=s.now+2000+(s.bots.length%6)*200;
    s.bots.push(bot);
  }
  scaleBattlefield(s,health);
}
function activity(s,player){
  const h=teamHero(s,player);
  if(!h||s.ended)return;
  h.lastActiveAt=s.now;
  if(h.inactive){
    h.inactive=false;
    h.last='Back on '+lanes[h.lane];
    balance(s);
  }
}
function benchIdle(s){
  let changed=false;
  for(const h of s.people.values()){
    // Finish a pending respawn at base even if the player stepped away.
    // Otherwise their first command on return can fail with "Respawn in 0s".
    if(h.inactive&&!h.hp&&h.reviveAt<=s.now){h.hp=h.maxHp;h.reviveAt=0;}
    if(h.inactive||s.now-h.lastActiveAt<idleMs)continue;
    h.inactive=true;h.route=null;h.mode='cut';h.focus=null;h.shield=0;h.protector=null;
    h.hits.clear();h.support.clear();
    h.p=onLane(h.team,.15);
    h.last='At base · !join to return';
    changed=true;
  }
  if(changed)balance(s);
}
function join(s,player,{returning}={}){
  if(s.ended||s.people.has(player.key)||s.people.size>=80)return;
  if(s.started===null){
    s.started=s.now;
    s.nextStep=s.now+stepMs;
    spawnWave(s);
  }
  const n=Number(player.key);
  let m;
  if(returning){
    m={...returning,key:player.key,n,id:'h'+n,lastActiveAt:s.now,inactive:false};
    // An inactive seat cannot tunnel or finish a jungle hunt while absent.
    m.route=null;
    if(m.mode==='hunt'||m.mode==='gank')m.mode='cut';
  }else{
    const team=nextTeam(s);
    m=makeHero(s,player.key,team,slot(s,team),Math.floor((n-1)/2)%roles.length);
  }
  s.people.set(player.key,m);
  balance(s);
}
function leave(s,key){
  s.people.delete(key);
  balance(s);
}
function spawnWave(s){
  s.wave++;
  s.nextWave=s.now+waveMs;
  for(const team of [0,1])for(let lane=0;lane<3;lane++){
    // Only whole squads enter the map. A blocked lane holds at two squads.
    if(s.minions.filter(x=>x.team===team&&x.lane===lane&&x.hp>0).length>5)continue;
    for(let i=0;i<5;i++){
      const kind=Number(i>=3),baseHp=(kind?21:34)+(final(s)?24:0);
      const maxHp=minionHealth(s.scale,{baseHp});
      s.minions.push({type:'minion',id:'m'+(++s.serial),team,lane,kind,baseHp,maxHp,hp:maxHp,
        p:onLane(team,(s.wave===1?.307:.088)-i*.013),fireAt:s.now});
    }
  }
}
function emit(s,kind,from,to=from,amount=0){
  s.events.push({id:++s.seq,at:s.now,kind,team:from.team,from:targetLoc(from),to:targetLoc(to),amount});
  if(s.events.length>96)s.events.splice(0,s.events.length-96);
}
function reward(s,h,xp){
  if(!h||!isHero(h))return;
  if(!h.bot)s.awards.set(h.key,(s.awards.get(h.key)||0)+xp);
  h.xp+=xp;
  const level=levelFor(h.xp);
  if(level>h.level){
    const limit=health(s,h.role,level);
    if(h.hp)h.hp+=limit-h.maxHp;
    h.level=level;h.maxHp=limit;
    emit(s,'level',h,h,level);
  }
}
function result(s,note){
  const awards=Array.from(s.awards,([key,points])=>({key,points}));
  s.awards.clear();
  const out={points:awards.reduce((n,a)=>n+a.points,0),awards,note};
  if(s.cores.every(Boolean)&&elapsed(s)<duration)return out;
  const total=t=>s.towers.reduce((n,b)=>n+(b.team===t?b.hp:0),0);
  const delta=s.cores[0]-s.cores[1]||total(0)-total(1)||s.kills[0]-s.kills[1];
  const winner=delta?Number(delta<0):-1;
  s.winner=winner;s.ended=true;
  const winners=[...s.people.values()].filter(a=>a.team===winner).map(a=>a.key);
  return {...out,winners,end:winner<0?'draw':winners.length?'won':'lost',
    note:winner<0?'Dead even · both cores stand':teams[winner]+(s.cores[1-winner]?' wins on time':' shattered the enemy core')};
}
function protect(s,source,target,amount,heal=false){
  if(!target.hp)return;
  const gained=Math.min(amount,(heal?target.maxHp:40)-(heal?target.hp:target.shield));
  if(heal)target.hp+=gained;
  else{
    target.shield+=gained;
    target.shieldUntil=s.now+3400;
  }
  if(source!==target&&gained>0){
    target.support.set(source.id,s.now);
    // Shields yield XP when they absorb damage, healing when it repairs
    // actual wounds. Repeated casts on healthy allies cannot farm levels.
    if(heal)reward(s,source,Math.min(5,Math.ceil(gained/6)));
    else target.protector=source.key;
  }
  if(gained>0)emit(s,heal?'heal':'guard',source,target,gained);
}
function assist(s,dead,killer){
  for(const h of fighters(s)){
    if(h===killer||h.team===dead.team)continue;
    const lastHit=dead.hits.get(h.id),supported=killer?.support?.get(h.id);
    if(lastHit>=s.now-5600||supported>=s.now-4600){
      h.assists++;
      s.teamAssists[h.team]++;
      reward(s,h,5);
    }
  }
}
function recordDamage(s,source,amount){
  if(!isHero(source))return;
  source.damage+=amount;
  s.teamDamage[source.team]+=amount;
}
function damage(s,source,victim,raw,kind){
  if(!victim.hp)return;
  const barrier=Math.min(victim.shield||0,raw);
  if(barrier){
    victim.shield-=barrier;
    const owner=s.people.get(victim.protector);
    if(owner&&!owner.inactive)reward(s,owner,Math.ceil(barrier/6));
    victim.protector=null;
  }
  const amount=Math.min(victim.hp,raw-barrier);
  victim.hp-=amount;
  recordDamage(s,source,amount);
  emit(s,kind,source,victim,amount);
  if(isHero(source)&&isHero(victim))victim.hits.set(source.id,s.now);
  if(victim.hp)return;
  if(isHero(victim)){
    const neutral=source.type==='camp';
    if(!neutral)s.kills[source.team]++;
    s.teamDeaths[victim.team]++;
    let killer=isHero(source)?source:null;
    if(!killer&&!neutral){
      // Credit the most recent attacker if a friendly wave or tower finishes.
      let best=s.now-4600;
      for(const h of fighters(s))if(victim.hits.get(h.id)>=best){best=victim.hits.get(h.id);killer=h;}
    }
    if(killer){
      killer.kills++;killer.streak++;
      reward(s,killer,18+Math.min(victim.streak,3)*4+Math.max(0,victim.level-killer.level)*3);
    }
    if(!neutral)assist(s,victim,killer);
    victim.deaths++;victim.streak=0;
    victim.reviveAt=s.now+respawnMs;victim.route=null;
    victim.hits.clear();victim.support.clear();victim.shield=0;
    victim.last='Defeated · choose a class before respawn';
    emit(s,'death',source,victim);
  }else{
    reward(s,source,3);
    for(const h of fighters(s)){
      if(h!==source&&h.team===source.team&&h.lane===victim.lane&&present(h)&&distance(h,victim)<.127)reward(s,h,1);
    }
  }
}

// A structure always stops a hostile formation. An escort unlocks only
// this lane, only at this structure, and only while a minion survives.
function objective(s,m){
  const tower=turret(s,1-m.team,m.lane);
  return tower.hp?tower:base(1-m.team,m.lane);
}
function covered(s,m,b){
  return s.minions.some(a=>a.hp&&a.team===m.team&&a.lane===m.lane&&distance(a,b)<=.085);
}
function siegeIssue(s,m){
  if(!m)return 'Advance with !push before attempting a siege.';
  const b=objective(s,m);
  if(distance(m,b)>.108)return 'Out of range · !push '+paths[m.lane]+' first.';
  if(!covered(s,m,b))return 'Wait for an allied minion under the '+b.type+'.';
  return '';
}
function siege(s,m,raw,kind='siege'){
  const b=objective(s,m);
  if(siegeIssue(s,m))return false;
  const baseHp=b.type==='core'?s.cores[b.team]:b.hp;
  // Slower reinforcements leave fewer openings. Reward the local escort
  // after plating falls, without increasing unit-on-unit attack power.
  const siegePower=final(s)?6.3:elapsed(s)<breakAt?.56:3.5;
  const amount=Math.min(baseHp,Math.max(1,Math.round(raw*siegePower)));
  if(!amount)return false;
  if(b.type==='core')s.cores[b.team]-=amount;
  else b.hp-=amount;
  recordDamage(s,m,amount);
  emit(s,kind,m,b,amount);
  if(isHero(m)&&amount>=4)reward(s,m,2);
  if(baseHp===amount){
    emit(s,'fall',m,b);
    for(const a of fighters(s))if(a.team===m.team&&a.lane===m.lane&&present(a)&&distance(a,b)<.15)reward(s,a,12);
  }
  return true;
}
function foes(s,h,reach,mode=h.mode){
  const inRange=a=>a.team!==h.team&&a.lane===h.lane&&present(a)&&distance(a,h)<=reach;
  const front=fighters(s).filter(inRange);
  const wave=s.minions.filter(inRange);
  const weak=(a,b)=>a.hp-b.hp||distance(h,a)-distance(h,b);
  front.sort(weak);wave.sort(weak);
  if(mode==='push')return wave.concat(front);
  if(h.focus&&mode==='cut'){
    const i=front.findIndex(a=>a.n===h.focus);
    if(i>0)front.unshift(...front.splice(i,1));
  }
  return front.concat(wave);
}
function friends(s,h){
  return fighters(s).filter(a=>a.team===h.team&&a.lane===h.lane&&present(a)&&distance(a,h)<.14)
    .sort((a,b)=>a.hp/a.maxHp-b.hp/b.maxHp||a.shield-b.shield||a.n-b.n);
}
function move(s,m,d){
  const limit=objective(s,m).p;
  m.p=m.team?cap(m.p-d,limit+.018,.96):cap(m.p+d,.04,limit-.018);
}
function march(s,h,order){
  const push=order==='push';
  h.mode=order;
  const target=foes(s,h,specs[h.role].range+.023)[0];
  if(target)damage(s,h,target,(push?5:8)+rankPower(h),push?'shot':'hit');
  else h.fastUntil=s.now+1400;
}
function guard(s,h){
  protect(s,h,h,14);
  const ally=friends(s,h).find(a=>a!==h);
  if(ally)protect(s,h,ally,h.role===3?22:13);
  if(h.role===4)protect(s,h,ally||h,12,true);
}
function reinforcements(s,h){
  return s.minions.filter(m=>m.hp&&m.team===h.team&&m.lane===h.lane&&!m.rallied)
    .sort((a,b)=>forward(h.team)*(b.p-a.p)).slice(0,5);
}
function rally(s,h){
  const wave=reinforcements(s,h);
  const armor=(elapsed(s)<breakAt?22:36)+Math.min(64,s.active[0]+s.active[1]);
  for(const unit of wave){
    unit.rallied=true;unit.armor=armor;unit.maxHp+=armor;unit.hp+=armor;
    emit(s,'rally',h,unit,armor);
  }
  h.rallyAt=h.xp+40;
  h.last='Rallied '+wave.length+' minions · '+lanes[h.lane];
}
function cast(s,h,ult){
  const kind=ult?'ult':'skill';
  const hit=(n,reach,power)=>{
    for(const enemy of foes(s,h,reach,'cut').slice(0,n))damage(s,h,enemy,power+rankPower(h),kind);
  };
  emit(s,kind,h);
  switch(h.role){
    case 0:
      protect(s,h,h,ult?32:15);
      move(s,h,.012);
      hit(ult?4:2,.11,ult?38:20);
      break;
    case 1:
      hit(ult?5:3,.15,ult?33:17);
      break;
    case 2:
      hit(ult?4:2,.115,ult?31:15);
      siege(s,h,ult?36:17,kind);
      break;
    case 3:
      for(const a of friends(s,h).slice(0,ult?5:3))protect(s,h,a,ult?36:23);
      if(ult)hit(3,.10,21);
      break;
    case 4:
      for(const a of friends(s,h).slice(0,ult?5:2)){
        protect(s,h,a,ult?44:26,true);
        if(ult)protect(s,h,a,16);
      }
      break;
    case 5:{
      const prey=foes(s,h,.123,'cut')[0];
      if(prey)damage(s,h,prey,ult?(prey.hp<=prey.maxHp*.45?prey.hp+40:45):26,kind);
      break;
    }
  }
}
function dispatch(s,h,mode,lane){
  const r={lane:h.lane,p:h.p,to:lane,landingP:landing(s,h.team,lane),depart:s.now};
  h.route={...r,...travelTimes(r,mode),exitAt:0,contribution:0};
  h.mode=mode;h.focus=null;
}
function landing(s,team,lane){
  // Lock the wave's position on departure. A wave dying mid-crossing
  // must not pull the path (or the landing point) across the map.
  const anchor=turret(s,team,lane),enemy=turret(s,1-team,lane);
  let furthest=anchor.hp?.25:.14;
  for(const unit of s.minions)if(unit.hp&&unit.team===team&&unit.lane===lane)
    furthest=Math.max(furthest,onLane(team,unit.p));
  const limit=enemy.hp?onLane(team,enemy.p)-.119:.625;
  return onLane(team,Math.min(.625,furthest+.019,limit));
}
function travel(s,h){
  const r=h.route;
  if(h.mode==='hunt' ? !r.exitAt||s.now<r.exitAt+r.exit : s.now<r.depart+r.approach)return;
  h.route=null;h.lane=r.to;
  h.p=r.landingP;
  h.cooldowns.travel=s.now+2400;
  if(h.mode==='gank'){
    const victim=foes(s,h,.12,'cut')[0];
    if(victim)damage(s,h,victim,17+rankPower(h),'gank');
    else emit(s,'gank',h);
    h.last='Arrived on '+lanes[h.lane];
  }
  h.mode='cut';
}
const atCamp=(s,h)=>h.mode==='hunt'&&h.route&&!h.route.exitAt&&s.now>=h.route.depart+h.route.approach;

function resolveCamps(s,crew){
  for(const c of s.camps){
    const hunters=crew.filter(h=>atCamp(s,h)&&h.route.to===c.lane);
    c.engaged=!!(c.hp&&hunters.length);
    if(!c.hp){
      for(const h of hunters){h.route.exitAt=s.now;h.last='Camp already cleared';}
      continue;
    }
    if(!hunters.length){
      if(c.resetAt&&c.resetAt<=s.now){c.hp=c.maxHp;c.resetAt=0;}
      continue;
    }
    c.resetAt=s.now+6000;
    if(s.now<c.attackAt)continue;
    c.attackAt=s.now+1000;
    // One simultaneous exchange, capped at a quarter bar. Split actual HP
    // removed between both teams without awarding the entire kill by seat order.
    const power=hunters.map(h=>6+specs[h.role].power+rankPower(h)+(h.route.strike?10:0));
    const total=power.reduce((sum,n)=>sum+n,0);
    const taken=Math.min(c.hp,Math.floor(c.maxHp/4),total);
    c.hp-=taken;
    let weight=0;
    const offset=Math.floor(s.now/1000)%hunters.length;
    for(let i=0;i<hunters.length;i++){
      const index=(i+offset)%hunters.length,h=hunters[index],r=h.route;
      const amount=Math.floor((weight+power[index])*taken/total)-Math.floor(weight*taken/total);
      weight+=power[index];
      r.strike=false;
      r.contribution+=amount;
      recordDamage(s,h,amount);
      emit(s,'hunt',h,c,amount);
      if(c.hp){
        h.last='Fighting in '+lanes[c.lane]+' · !guard or !cut';
        damage(s,{...c,team:1-h.team},h,6,'hit');
      }else{
        r.exitAt=s.now;
        if(!r.contribution){h.last='Camp already cleared';continue;}
        reward(s,h,15);
        protect(s,h,h,24);
        h.last='Camp secured · +15 XP and a shield';
      }
    }
    if(!c.hp){c.readyAt=s.now+16000;c.engaged=false;c.resetAt=0;}
  }
}
function recover(s,h){
  if(h.hp||h.reviveAt>s.now)return;
  h.hp=h.maxHp;h.mode='cut';h.focus=null;h.reviveAt=0;
  h.p=onLane(h.team,.15);h.shield=12;h.shieldUntil=s.now+4200;
  h.protector=null;h.last='Back in '+lanes[h.lane];
  emit(s,'respawn',h);
}
function findTarget(m,units,range){
  let best=null,priority=Infinity;
  for(const other of units){
    if(!present(other)||other.team===m.team||other.lane!==m.lane||distance(m,other)>range)continue;
    // Turrets prioritize a covering wave. A duel stance seeks heroes,
    // and a push stance or minion aims at the closest enemy wave first.
    const lessPreferred=isHero(other)!==(m.mode==='cut');
    const score=(lessPreferred?1:0)+distance(m,other)+(m.focus===other.n&&isHero(other)?-2:0);
    if(score<priority){best=other;priority=score;}
  }
  return best;
}
function combat(s,m,units){
  if(!present(m))return;
  const hero=isHero(m),tower=m.type==='tower';
  const range=tower?.108:hero?specs[m.role].range:m.kind?.061:.027;
  // Once the lane is open, the two rallied ranged minions run for the core
  // past midfield. Melee escorts keep fighting. Defenders can still kill the
  // runners, but cannot stall every wave just by standing in its path.
  const pressing=m.kind&&m.rallied&&elapsed(s)>=breakAt&&onLane(m.team,m.p)>.5&&!turret(s,1-m.team,m.lane).hp;
  const target=pressing?null:findTarget(m,units,range);
  const ready=m.fireAt<=s.now;
  const atStructure=!tower&&distance(m,objective(s,m))<=(hero?.085:.057);
  if(atStructure&&(!target||m.mode==='siege')){
    if(ready&&siege(s,m,hero?(m.role===2?10:6):m.rallied?20:6)){
      m.fireAt=s.now+1200;return;
    }
    if(!target)return;
  }
  if(target){
    if(!ready)return;
    const amount=tower?(isHero(target)?36:26):hero?specs[m.role].power+rankPower(m):m.rallied?9:m.kind?5:4;
    damage(s,m,target,amount,tower?'tower':range>.05?'shot':'hit');
    m.fireAt=s.now+1200;
  }else if(!tower){
    const speed=hero?(m.fastUntil>s.now?.034:.026):m.rallied?.032:.024;
    move(s,m,speed*stepMs/1000);
  }
}

function command(raw){
  const text=String(raw).trim().toLowerCase().replace(/\s+/g,' ');
  const [,verb,arg]=/^!([a-z]+)(?: ([a-z]+|#[1-9]\d{0,8}))?$/.exec(text)||[];
  if(!verb||!verbs.includes(verb)||verb==='league')return null;
  if(paths.includes(verb))return arg?null:'!gank '+verb;
  if(verb==='class')return classes.includes(arg)?text:null;
  if(verb==='dash')return !arg||arg==='back'?text:null;
  if(verb==='ult'||verb==='skill'||verb==='rally')return arg?null:text;
  if(verb==='cut'&&arg?.startsWith('#'))return text;
  if(verb==='gank'&&!arg||arg&&!paths.includes(arg))return null;
  return verb==='ward'?text.replace('ward','guard'):text;
}
function invalid(s,cmd,h){
  if(s.ended)return 'This battle has ended.';
  if(!cmd)return 'Try !push, !cut, !guard or !league.';
  const [verb,arg]=cmd.slice(1).split(' ');
  if(verb==='class'){
    if(h?.hp&&(h.route||h.classUntil<=s.now))return 'Change class at spawn or during respawn.';
    return '';
  }
  if(h&&!h.hp)return 'Respawn in '+secs(delay(s,h.reviveAt))+' · choose !class ranger now.';
  if(h?.route){
    if(!atCamp(s,h))return 'Crossing the jungle · wait for arrival.';
    if(cmd==='!cut'&&h.route.strike)return 'Your next strike is already charged.';
    if(cmd!=='!guard'&&cmd!=='!cut')return 'Fighting a guardian · !guard or !cut.';
  }
  if(abilities[verb]){
    const [level]=abilities[verb];
    if((h?.level||1)<level)return 'Unlock !'+verb+' at level '+level+'.';
    if(h&&waiting(s,h,verb))return '!'+verb+' ready in '+secs(waiting(s,h,verb))+'.';
  }
  if(verb==='rally'){
    if(h.xp<h.rallyAt)return 'Earn '+(h.rallyAt-h.xp)+' more XP to rally again.';
    if(!reinforcements(s,h).length)return 'Wait for a fresh minion wave in your lane.';
  }
  if(verb==='cut'&&arg?.startsWith('#')){
    const enemy=s.people.get(arg.slice(1));
    if(!h||!enemy||enemy.team===h.team||enemy.lane!==h.lane||!present(enemy)||distance(h,enemy)>specs[h.role].range+.023)
      return 'Target an enemy within reach in your own lane.';
    return '';
  }
  const lane=arg&&paths.includes(arg)?paths.indexOf(arg):h?.lane;
  if(verb==='gank'||verb==='hunt'){
    if(h&&verb==='gank'&&lane===h.lane)return 'Already on '+lanes[lane]+' · choose another lane.';
    if(h&&waiting(s,h,'travel'))return 'Jungle route ready in '+secs(waiting(s,h,'travel'))+'.';
    if(verb==='hunt'&&lane!=null&&!s.camps[lane].hp)return 'Camp defeated · returns in '+secs(delay(s,s.camps[lane].readyAt))+'.';
  }else if(h&&lane!==h.lane)return 'Switch with !gank '+paths[lane]+' first.';
  if(verb==='siege')return siegeIssue(s,h);
  return '';
}
function parse(s,text,{player}={}){
  const cmd=command(text);
  // A returning fighter's unlocks are checked by entryError before
  // the room adds the new seat. Invalid first orders take no capacity.
  const h=teamHero(s,player);
  return !h||!invalid(s,cmd,h)?cmd:null;
}
function entryError(s,cmd,player,returning){
  if(returning)return invalid(s,cmd,returning);
  const team=nextTeam(s);
  const preview=makeHero(s,player.key,team,slot(s,team),Math.floor((Number(player.key)-1)/2)%roles.length);
  // A lane shortcut may coincide with the next automatic assignment.
  if(cmd==='!gank '+paths[preview.lane])return '';
  return invalid(s,cmd,preview);
}
function orderError(s,raw,p){
  return invalid(s,command(raw),teamHero(s,p));
}
function execute(s,h,cmd){
  const [verb,arg]=cmd.slice(1).split(' ');
  const lane=paths.includes(arg)?paths.indexOf(arg):h.lane;
  if(abilities[verb])h.cooldowns[verb]=s.now+abilities[verb][1];
  if(atCamp(s,h)){
    if(verb==='guard'){protect(s,h,h,14);h.last='Shield raised';}
    else{h.route.strike=true;h.last='Next strike charged';}
    return;
  }
  switch(verb){
    case 'rally':rally(s,h);break;
    case 'class':{
      const ratio=h.hp/h.maxHp;
      h.role=classes.indexOf(arg);
      h.maxHp=health(s,h.role,h.level);
      h.hp=ratio?Math.max(1,Math.floor(ratio*h.maxHp)):0;
      h.last=roles[h.role]+' · '+specs[h.role].skill+' at level 2';
      break;
    }
    case 'gank':
    case 'hunt':
      dispatch(s,h,verb,lane);
      h.last=(verb==='hunt'?'Hunting · ':'Ambushing · ')+lanes[lane];
      break;
    case 'push':
    case 'cut':
      h.focus=arg?.startsWith('#')?Number(arg.slice(1)):null;
      march(s,h,verb);
      h.last=verb==='push'?'Clearing '+lanes[lane]:'Dueling '+(h.focus?'#'+h.focus:lanes[lane]);
      break;
    case 'guard':
      guard(s,h);h.last='Shield raised';
      break;
    case 'siege':
      h.mode='siege';h.focus=null;
      h.last='Sieging '+objective(s,h).type;
      siege(s,h,h.role===2?14:9);
      break;
    case 'skill':
    case 'ult':
      cast(s,h,verb==='ult');h.last=specs[h.role][verb];
      break;
    case 'dash':{
      const source={...targetLoc(h),team:h.team};
      move(s,h,arg==='back'?-.064:.05);
      emit(s,'dash',source,h);
      if(arg!=='back'){
        const target=foes(s,h,.078,'cut')[0];
        if(target)damage(s,h,target,13,'dash');
      }else protect(s,h,h,12);
      h.last=arg?'Disengaged':'Dashed forward';
    }
  }
}
function act(s,raw,{player}){
  const h=teamHero(s,player),cmd=command(raw);
  if(!h)return {error:'Join the match first.'};
  const error=invalid(s,cmd,h);
  if(error)return {error};
  activity(s,player);
  execute(s,h,cmd);
  s.turn++;
  return result(s,'#'+h.n+' · '+h.last);
}
function recommendation(s,h){
  if(!h||h.inactive||s.ended)return null;
  if(atCamp(s,h))return h.shield<6&&!waiting(s,h,'guard')?'!guard':h.route.strike?null:'!cut';
  if(!present(h))return null;
  const hurt=h.hp<h.maxHp*.55;
  const near=foes(s,h,.115,'cut');
  const ally=friends(s,h).find(a=>a.hp<a.maxHp*.72);
  const castNow=h.role===4?!!ally:near.length>0;
  if(h.level>=5&&h.xp>=h.rallyAt&&!waiting(s,h,'rally')&&reinforcements(s,h).length)return '!rally';
  if(castNow&&h.level>=4&&!waiting(s,h,'ult'))return '!ult';
  if(castNow&&h.level>=2&&!waiting(s,h,'skill'))return '!skill';
  if((hurt||ally&&[3,4].includes(h.role))&&!waiting(s,h,'guard'))return '!guard';
  if(hurt&&near.length&&h.level>=3&&!waiting(s,h,'dash'))return '!dash back';
  if(!siegeIssue(s,h))return '!siege';
  if(near.some(isHero))return '!cut';
  const phase=Math.floor(elapsed(s)/9600);
  if(!near.length&&!waiting(s,h,'travel')&&(phase+Math.abs(h.n))%5===0){
    const other=(h.lane+1+phase%2)%3;
    if(s.camps[h.lane].hp&&h.level<4)return '!hunt';
    if(h.p>.2&&h.p<.8)return '!gank '+paths[other];
  }
  return '!push';
}
function tick(s,ctx){
  const now=typeof ctx==='number'?ctx:ctx.now;
  if(!Number.isFinite(now)||s.ended||now<=s.now)return null;
  if(s.started===null){s.now=now;return null;}
  let advanced=false;
  while(s.nextStep<=now){
    s.now=s.nextStep;s.nextStep+=stepMs;advanced=true;
    benchIdle(s);
    if(s.now>=s.nextWave&&elapsed(s)<duration)spawnWave(s);
    for(const c of s.camps)if(!c.hp&&s.now>=c.readyAt)c.hp=c.maxHp;
    const crew=fighters(s);
    for(const h of crew){
      recover(s,h);
      if(h.shieldUntil<=s.now){h.shield=0;h.protector=null;}
      if(h.route)travel(s,h);
    }
    resolveCamps(s,crew);
    for(const bot of s.bots)if(bot.nextOrder<=s.now){
      bot.nextOrder=s.now+3200;
      const cmd=recommendation(s,bot);
      if(cmd&&!invalid(s,cmd,bot))execute(s,bot,cmd);
    }
    const units=[...crew,...s.minions];
    for(const tower of s.towers)if(tower.hp)combat(s,tower,units);
    // Alternate initiative independently of update frequency. A permanent
    // seat-order advantage would give the first player every last hit.
    const offset=Math.floor(elapsed(s)/stepMs)%Math.max(1,units.length);
    for(let i=0;i<units.length&&s.cores[0]&&s.cores[1];i++)
      combat(s,units[(i+offset)%units.length],units);
    s.minions=s.minions.filter(a=>a.hp);
    s.events=s.events.filter(e=>e.at>s.now-800);
    if(!s.cores[0]||!s.cores[1]||elapsed(s)>=duration)return result(s);
  }
  s.now=now;
  return advanced?result(s):null;
}

const skillTip='Level 2 !skill · 3 !dash · 4 !ult · 5 !rally';
const hint='Clear a lane with !push, duel with !cut, then !siege with minions. '+skillTip;
const help='The League of Chatters · !join to fight. !class ranger at spawn. !push clears minions, !cut targets heroes, !guard shields allies. !hunt a camp, then !guard or !cut. !gank top/mid/bot. !siege needs a local minion. '+skillTip+'. !league checks in. After 60s idle, !join returns you to your team.';
const labels={
  '!push':'Clear the wave','!cut':'Target heroes','!guard':'Shield yourself and an ally',
  '!siege':'Strike the structure','!hunt':'Hunt your camp','!dash':'Dash forward','!dash back':'Escape','!rally':'Empower five minions'
};
const common=cmd=>pick(cmd,labels[cmd]);
function label(h,cmd){
  if(h.route&&cmd==='!cut')return 'Charge next strike';
  if(h.route&&cmd==='!guard')return 'Block guardian hits';
  const [verb,arg]=cmd.slice(1).split(' ');
  if(verb==='class')return 'Become '+roles[classes.indexOf(arg)];
  if(verb==='gank')return 'Ambush '+lanes[paths.indexOf(arg)];
  if(verb==='hunt'&&arg)return 'Hunt '+lanes[paths.indexOf(arg)];
  if(verb==='skill'||verb==='ult')return specs[h.role][verb];
  return labels[cmd];
}
function next(s,p){
  const h=teamHero(s,p),cmd=recommendation(s,h);
  return cmd?pick(cmd,label(h,cmd)):null;
}
function playerChoices(s,p){
  const h=teamHero(s,p);
  if(!h||s.ended)return [];
  if(h.route)return ['!guard','!cut'].filter(cmd=>!invalid(s,cmd,h)).map(cmd=>pick(cmd,label(h,cmd)));
  const primary=recommendation(s,h);
  const options=['!push','!cut','!guard','!siege','!skill','!dash','!dash back','!ult','!rally','!hunt',
    ...paths.map(lane=>'!gank '+lane),...paths.filter(l=>l!==paths[h.lane]).map(lane=>'!hunt '+lane),
    ...classes.map(role=>'!class '+role)];
  const choices=[...new Set([primary,...options])].filter(cmd=>cmd&&!invalid(s,cmd,h)).map(cmd=>pick(cmd,label(h,cmd)));
  if(h.inactive)choices.unshift(pick('!join','Return to '+teams[h.team]));
  return choices;
}
function member(s,p){
  const h=teamHero(s,p);
  if(!h)return;
  return {team:h.team,lane:h.lane,unit:h.role,hp:h.hp,maxHp:h.maxHp,recovering:!h.hp,inactive:h.inactive,role:roles[h.role],level:h.level,
    detail:teams[h.team]+' · '+lanes[h.lane]+' · '+h.kills+'/'+h.deaths+'/'+h.assists};
}
const score=s=>'Ruby '+s.cores[0]+' · Azure '+s.cores[1];
const nextWave=s=>s.ended||s.started===null||s.nextWave>=s.started+duration?0:delay(s,s.nextWave);
function stats(s,p){
  const h=teamHero(s,p),spec=specs[h.role];
  const power=(verb,name)=>{
    const n=abilities[verb][0],wait=waiting(s,h,verb);
    return name+' · '+(h.level<n?'Level '+n:wait?secs(wait):'Ready');
  };
  return {personal:{
    Team:teams[h.team],Lane:lanes[h.lane],Health:h.hp+'/'+h.maxHp,Level:h.level,
    XP:h.xp+(h.level<5?'/'+thresholds[h.level]:''),
    Kills:h.kills,Deaths:h.deaths,Assists:h.assists,Damage:h.damage,
    'Next unlock':h.level<5?unlocks[h.level]+' · '+(thresholds[h.level]-h.xp)+' XP':'Elite',
    Skill:power('skill',spec.skill),Dash:power('dash','Dash'),Ultimate:power('ult',spec.ult),
    Rally:h.level>=5&&h.xp<h.rallyAt?(h.rallyAt-h.xp)+' XP to recharge':power('rally','Rally'),
    ...(!s.ended&&s.now-h.lastActiveAt>=warnMs?{Activity:h.inactive?'At base · !join to return':'Idle in '+secs(h.lastActiveAt+idleMs-s.now)+' · !league to stay'}:{}),
    'Next step':s.ended?null:h.inactive?'!join':atCamp(s,h)?'Guardian '+s.camps[h.route.to].hp+' HP · '+(recommendation(s,h)||'Strike charged'):
      h.route?'Crossing the jungle':!h.hp?'Respawn in '+secs(delay(s,h.reviveAt)):recommendation(s,h),
    'Last action':h.last
  },shared:{
    'Time left':clock(s),Cores:score(s),Kills:s.kills.join(' – '),
    'Active players':'Ruby '+s.active[0]+' · Azure '+s.active[1]+(s.bots.length?' · '+s.bots.length+' CPU':''),
    ...Object.fromEntries(lanes.map((name,l)=>[name,'Ruby '+turret(s,0,l).hp+' · Azure '+turret(s,1,l).hp])),
    'Next wave':nextWave(s)?secs(nextWave(s)):'—'
  }};
}
function query(s,p,text){
  if(text!=='!league')return null;
  if(s.started===null)return hint;
  const h=teamHero(s,p);
  const detail=!h?skillTip:'#'+h.n+' · '+teams[h.team]+' '+roles[h.role]+' · '+lanes[h.lane]+' · Lv '+h.level+
    ' · '+h.kills+'/'+h.deaths+'/'+h.assists+' K/D/A · '+stats(s,p).personal['Next step'];
  return clock(s)+' · '+score(s)+' · '+detail;
}
function publicHero(s,h){
  const {id,n,team,lane,p,hp,maxHp,role,level,xp,kills,deaths,assists,damage,shield,mode,bot,route:r}=h;
  const progress=r&&(r.exitAt?.5+.5*cap((s.now-r.exitAt)/r.exit,0,1):
    (mode==='hunt'?.5:1)*cap((s.now-r.depart)/r.approach,0,1));
  return {id,n,team,lane,p,hp,maxHp,role,level,xp,kills,deaths,assists,damage,shield,mode,bot,inactive:h.inactive,
    ...(bot?{cpuSeat:h.cpuSeat}:{}),streak:h.streak,xpNext:thresholds[level]??h.rallyAt,respawn:delay(s,h.reviveAt),
    route:r?{lane:r.lane,p:r.p,to:r.to,landingP:r.landingP,progress}:null};
}
function view(s){
  const scene={league:true,realtime:true,now:s.now,started:s.started!==null,elapsed:elapsed(s),duration,
    remaining:duration-elapsed(s),final:final(s),winner:s.winner,kills:[...s.kills],cores:[...s.cores],coreMax:s.scale.core,
    active:[...s.active],substitutes:s.bots.length,
    teamDeaths:[...s.teamDeaths],teamAssists:[...s.teamAssists],teamDamage:[...s.teamDamage],
    towers:s.towers.map(({id,team,lane,p,hp,maxHp})=>({id,team,lane,p,hp,maxHp})),
    heroes:[...s.people.values(),...s.bots].map(h=>publicHero(s,h)),
    minions:s.minions.filter(a=>a.hp).map(({id,team,lane,p,hp,maxHp,kind,rallied})=>({id,team,lane,p,hp,maxHp,kind,rallied:!!rallied})),
    camps:s.camps.map(({id,lane,hp,maxHp,readyAt,engaged})=>({id,lane,hp,maxHp,engaged,respawn:delay(s,readyAt)})),
    events:s.events.filter(e=>e.at>s.now-800),wave:s.wave,nextWave:nextWave(s),
    alert:s.ended?'':s.started===null?'!join to start':final(s)?'Final push · stronger sieges':
      elapsed(s)>=breakAt&&elapsed(s)<breakAt+5000?'Plating down · !siege with minions':''};
  return {scene,seconds:0,hint,help,prompt:'Bring down a lane tower, then shatter the enemy core before time runs out.',
    stats:[score(s),clock(s),s.kills.join(' – ')+' kills'],
    choices:['!push','!cut','!guard','!hunt'].map(common),
    actions:paths.map((path,i)=>pick('!gank '+path,'Gank '+lanes[i]))};
}
export const league={
  realtime:true,individual:true,keepProgress:true,capacity:80,verbs,interactions:['!guard','!cut','!push'],
  create,join,leave,activity,checkout:teamHero,tick,parse,orderError,entryError,act,view,member,stats,playerChoices,query,next
};
