// The dice, upcoming patrols and train puzzles stay on the host.
function shuffle(items, random) {
  const shuffled = items.slice();
  for (let n = items.length - 1; n > 0; --n) {
    const j = Math.floor(random() * (n + 1));
    [shuffled[n], shuffled[j]] = [shuffled[j], shuffled[n]];
  }
  return shuffled;
}

const cars = ['Boiler', 'Pantry', 'Kitchen', 'Clinic', 'Workshop'];
const services = ['Clinic', 'Kitchen', 'Workshop'];
const supplier = car => car === 'Kitchen' ? 'Pantry' : 'Boiler';
const linked = (line, car) => Math.abs(line.indexOf(car) - line.indexOf(supplier(car))) === 1;

function rearrange(line, cmd) {
  const next = line.slice();
  if (cmd !== '!stay') {
    const [, a, b] = cmd.split(' ');
    [next[a-1], next[b-1]] = [next[b-1], next[a-1]];
  }
  return next;
}

// One independently owned job per encounter. Only the room sees keys.
// Multiple people may do the same job and earn credit, but its team bonus never stacks.
function team(role,skills) {
  return {
    personalVerbs:skills,
    join(s,{key}) {
      s.crew['#'+key] ??= {key,role,hits:0,job:'',detail:'Ready'};
    },
    leave(s,key) { delete s.crew['#'+key]; },
    member(s,{key}) {
      const m=s.crew['#'+key];
      return {role:m?.role||role,detail:m?.detail||'Ready',level:1+(m?.hits||0)};
    },
  };
}
function assign(s,player,job,role,detail) {
  const m=s.crew['#'+player.key];
  if (!m) return {error:'Join the crew first.'};
  if (m.job) return {error:'You already picked a job. You can still vote.'};
  Object.assign(m,{job,role,detail});
  return {note:player.label+' · '+detail};
}
const doing=(s,job)=>Object.values(s.crew).some(m=>m.job===job);
function settle(s,payout) {
  const awards=[];
  const helpers=Object.values(s.crew).filter(m=>m.job);
  const teams=new Map();
  for(const m of helpers) teams.set(m.job,(teams.get(m.job)||0)+1);
  const coordinated=helpers.length>=8&&[...teams.values()].filter(n=>n>=2).length>=2;
  for (const m of helpers) {
    if (!m.job) continue;
    const base=payout(m.job);
    const points=base+Number(base>0&&coordinated);
    if (points) {
      awards.push({key:m.key,points});
      m.hits++;
    }
    m.detail=points?'Earned +'+points:'No bonus';
    m.job='';
  }
  return awards;
}

// An expedition lasts three stops. A room's damage is rolled exactly once,
// before chat votes, so a lantern or reconnect cannot reroll the trap.
const vaults = ['Bell caves', 'Sunken crypt', 'Ember vault'];
const traps = ['Thorn lock', 'Ice needle', 'Fire rune', 'Stone fang'];
const goldGoal = 36;
function deal(s, random) {
  const [low,high] = [[0,1],[1,2],[0,3]][s.room];
  const risk = Math.floor(random()*2);
  const min = low + (s.room === 2 ? 0 : risk);
  const max = high + (s.room === 2 ? 0 : risk);
  s.chest = {
    trap: traps[Math.floor(random()*traps.length)], min, max,
    reward: 4 + 2*s.room + 2*risk + Math.floor(random()*4),
    damage: min + Math.floor(random()*(1+max-min)), lit:false,
  };
}

const gear={ward:['Warden','Block 1 HP'],pick:['Rogue','Chest +1'],rescue:['Ranger','Save 3 on wipe']};
const dungeon = {
  ...team('Explorer',Object.keys(gear)),
  verbs: ['left','right','lantern',...Object.keys(gear)],
  create({random,legacy}) {
    const s = {floor:0, room:0, hp:4, gold:6, earned:0, bank:legacy.bank || 0,
      best:legacy.best || 0, past:[], last:null,crew:{}};
    deal(s,random);
    return s;
  },
  personal(s,text,{player}) {
    if (!/^!(ward|pick|rescue)\b/.test(text)) return null;
    const skill=text.slice(1);
    if (s.floor===3 || !Object.hasOwn(gear,skill)) return {error:'Use !ward, !pick or !rescue.'};
    const m=s.crew['#'+player.key];
    if (m?.[skill]===s.floor) return {error:'You used that skill on this floor. Pick another.'};
    const result=assign(s,player,skill,...gear[skill]);
    if (!result.error) m[skill]=s.floor;
    return result;
  },
  view(s,{animating=false,miners=false,hunters=false}={}) {
    const c = s.chest;
    const gearUp=Object.keys(gear).filter(skill=>doing(s,skill));
    const net=n=>Math.max(0,n-Number(gearUp.includes('ward'))-Number(hunters));
    const reward=c.reward+Number(gearUp.includes('pick'))+Number(miners);
    const cost = c.lit ? String(net(c.damage)) : net(c.min)+'–'+net(c.max);
    const complete = s.floor === 3;
    const risky = net(c.lit ? c.damage : c.max) >= s.hp;
    const choices = [{cmd:'!left',label:'Chest +'+reward+' gold'}, {cmd:'!right',label:'Bank '+s.gold+' gold'}];
    if (s.bank >= 3 && !c.lit) choices.push({cmd:'!lantern',label:'Reveal · 3 gold'});
    return {
      scene:{floor:s.floor,room:s.room,hp:s.hp,gold:s.gold,bank:s.bank,
        vault:vaults[s.floor] || 'Hearth restored',reward,cost,lit:c.lit,trap:c.trap,gearUp,
        risky,last:animating?s.last:null,past:[...s.past],earned:s.earned,goal:goldGoal},
      prompt:complete ? (s.earned >= goldGoal ? 'The inn is lit! The road is safe again.' : 'The inn needs '+(goldGoal-s.earned)+' more gold. A new road awaits.') :
        'Raise 36 gold for the inn. '+(risky?'The chest could cost your haul.':'Risk a chest or bank your haul?'),
      stats:['Floor '+Math.min(3,s.floor+1)+'/3', 'Raised '+s.earned+'/'+goldGoal, 'Vault '+s.bank],
      choices:complete ? [] : choices, seconds:30, tie:'!right',
      actions:complete?[]:Object.entries(gear).map(([skill,[,label]])=>({cmd:'!'+skill,label})),
      hint:'!left opens a chest. !right banks gold and moves on. Chest 3 banks automatically. !lantern spends 3 vault gold to reveal damage. Each player picks one job per chest, each once per floor. !ward blocks 1 damage, !pick adds 1 gold, !rescue saves 3 on a wipe. Bonuses do not stack.',
    };
  },
  act(s,cmd,{random,legacy,miners=false,hunters=false}) {
    if (s.floor === 3) return {error:'The expedition has ended.'};
    const c = s.chest;
    const damage=Math.max(0,c.damage-Number(doing(s,'ward'))-Number(hunters));
    const reward=c.reward+Number(doing(s,'pick'))+Number(miners);
    if (cmd === '!lantern') {
      if (s.bank < 3 || c.lit) return {error:'Lantern needs 3 vault gold and an unlit chest.'};
      s.bank -= 3;
      c.lit = true;
      s.last = {action:'light'};
      return {note:c.trap+' costs '+damage+' HP. The chest stays closed.',
        legacy:{...legacy,bank:s.bank},delay:2};
    }
    if (cmd !== '!left' && cmd !== '!right') return {error:'Choose the chest or camp.'};
    const lostGold = s.gold;
    const fallen=cmd==='!left' && damage>=s.hp;
    const salvage=fallen && doing(s,'rescue') ? 3 : 0;
    const awards=settle(s,skill=>{
      if (cmd==='!right') return 0;
      if (skill==='rescue') return fallen?3:0;
      if (skill==='pick') return fallen?0:1;
      return c.damage>0?2:0;
    });
    if (cmd === '!left') {
      s.hp = Math.max(0,s.hp-damage);
      s.room++;
      if (s.hp) {
        s.gold += reward;
        if (s.room < 3) {
          s.last = {action:'loot',reward,damage};
          deal(s,random);
          return {note:c.trap+' took '+damage+' HP. Found '+reward+' gold!',awards,delay:3};
        }
      }
    }
    const deposit = s.hp ? s.gold : salvage;
    s.bank += deposit;
    s.earned += deposit;
    s.past.push(deposit);
    s.floor++;
    s.last = {action:fallen?'fall':'camp',deposit,lostGold:fallen?lostGold-salvage:0};
    const note = !fallen ? 'Banked '+deposit+' gold.' : salvage?'Rangers rescued 3 gold!':'Trap! Lost '+lostGold+' loose gold.';
    const record = {...legacy,bank:s.bank,best:Math.max(s.best,s.earned)};
    if (s.floor === 3) {
      s.gold = 0;
      const won = s.earned >= goldGoal;
      return {note:note+' Raised '+s.earned+'/'+goldGoal+' · Best '+record.best,
        points:deposit,awards,legacy:record,end:won?'won':'lost'};
    }
    s.hp = 4;
    s.gold = 6;
    s.room = 0;
    deal(s,random);
    return {note:note+' Now entering '+vaults[s.floor]+'.',points:deposit,awards,legacy:record,delay:3};
  },
};

const trails = {
  ...team('Worker',['scout','dig','decoy']),
  verbs:['trail','scout','dig','decoy'],
  create({random,legacy}) {
    return {route:shuffle(['clear','clear','risk','risk','blocked'],random),
      food:0,trips:[],hatched:legacy.hatched || 0,crew:{},digs:0};
  },
  personal(s,text,{player}) {
    if (!/^!(scout|dig|decoy)\b/.test(text)) return null;
    const i=s.trips.length;
    if (i>=5) return {error:'All trips are complete.'};
    if (text==='!dig') return assign(s,player,'dig','Digger',s.digs?'Spare +1':'Dig 1/2');
    if (text==='!scout') return i<4 ? assign(s,player,'scout','Scout','Next · '+s.route[i+1]) :
      {error:'Last trip. No more patrols to scout.'};
    if (text==='!decoy') return s.route[i]==='risk' ? assign(s,player,'decoy','Decoy','Risk cut to ⅙') :
      {error:'Only patrols can be distracted.'};
    return {error:'Use !dig, !scout or !decoy.'};
  },
  view(s) {
    const step = s.trips.length;
    const forecast = s.route[step];
    const done = step === 5;
    const decoy=doing(s,'decoy');
    const next=doing(s,'scout')?s.route[step+1]:'';
    const digs=s.digs+Number(doing(s,'dig'));
    const risk = {clear:'Clear · +3',risk:(decoy?'⅙':'⅓')+' risk · +3',blocked:'Blocked · 0'}[forecast];
    const safe = s.food + 5-step + Number(digs===2);
    const actions=[{cmd:'!dig',label:digs===2?'Spare ready':s.digs?'Finish +1':'Start a dig'}];
    if (step<4) actions.push({cmd:'!scout',label:next?'Next · '+next:'Next patrol'});
    if (forecast==='risk') actions.push({cmd:'!decoy',label:'Risk to ⅙'});
    return {
      scene:{forecast:forecast || 'home',step,food:s.food,hatched:s.hatched,next,digs,decoy,
        trips:s.trips.map(trip=>({...trip})),safe},
      stats:['Trip '+Math.min(5,step+1)+'/5','Food '+s.food+'/8','Workers '+s.hatched],
      prompt:done ? (s.food >= 8 ? 'A worker hatches! The nursery opens a new tunnel.' : 'The workers head home. Try another patrol.') :
        s.food>=10?'Winter reserve secured! Bring home the last load.':
        s.food>=8?'The nursery is full. Can you gather ten for the winter?':
        'Feed the nursery. '+(safe>=8?'The moss trail can get you home safely.':'You need a successful stump trip.'),
      choices:done ? [] : [{cmd:'!trail moss',label:'Safe · +1'},{cmd:'!trail stump',label:risk}],
      seconds:25,tie:'!trail moss',actions:done?[]:actions,
      hint:'Bring 8 crumbs home in 5 trips. Moss gives 1, stump gives 3 unless blocked. Pick one job per trip. !dig on two different trips adds 1 spare crumb. !scout reveals the next patrol. !decoy cuts the risk of losing a stump load from 1 in 3 to 1 in 6.',
    };
  },
  act(s,cmd,{random,legacy,forage=false}) {
    const forecast = s.route[s.trips.length];
    if (!forecast || !['!trail moss','!trail stump'].includes(cmd)) return {error:'Choose a valid trail.'};
    const moss = cmd === '!trail moss';
    const chance=doing(s,'decoy')?1/6:1/3;
    const load = moss ? 1 : (forecast === 'clear' || forecast === 'risk' && random()>=chance ? 3 : 0);
    const dug=doing(s,'dig');
    const extra=Number(dug && s.digs===1);
    if (dug) s.digs=1-s.digs;
    const food=load+extra+Number(forage);
    const awards=settle(s,skill=>{
      if (skill==='decoy') return !moss && load ? 2 : 0;
      if (skill==='scout') return s.route[s.trips.length+1]==='clear'?1:2;
      return 1+extra;
    });
    s.food += food;
    s.trips.push({moss,food,load});
    const note = (moss ? 'Moss trail · one crumb safely home.' : load ? 'Stump run · three crumbs!' : 'The beetle blocked the stump.')+
      (extra?' Diggers found a spare crumb!':'')+(forage?' Leaf and nectar stores added a crumb.':'');
    if (s.trips.length < 5) return {note,points:food,awards,delay:4};
    const won = s.food >= 8;
    if (won) s.hatched++;
    return {note:note+' '+s.food+' gathered'+(s.food>=10?' · Winter reserve!':'.'),
      points:food,awards,legacy:{...legacy,hatched:s.hatched,best:Math.max(legacy.best || 0,s.food)},end:won?'won':'lost'};
  },
};

const moves = ['!stay'];
for (let i=1;i<5;i++) for (let j=i+1;j<=5;j++) moves.push('!swap '+i+' '+j);

function goal(s,offset=0) {
  return s.stops[s.stamps.length + offset];
}
function preference(s,cmd) {
  const line = rearrange(s.line,cmd);
  return (linked(line,goal(s)) ? 2 : 0) + (goal(s,1) && linked(line,goal(s,1)) ? 1 : 0);
}
function pair(line,current) {
  const a=line.indexOf(current)+1,b=line.indexOf(supplier(current))+1;
  return Math.min(a,b)+' '+Math.max(a,b);
}
function gap(positions) {
  const [a,b]=positions.split(' ').map(Number);
  return b-a;
}
function connections(s) {
  return [...new Set(moves.map(cmd=>pair(rearrange(s.line,cmd),goal(s))))].filter(key=>gap(key)<=(s.bridged?1:2));
}

const train = {
  ...team('Conductor',['wire']),
  verbs:['swap','stay','wire'],
  create({random,legacy}) {
    const stops = legacy.runs ? shuffle(services,random) : services.slice();
    const line = legacy.runs ? shuffle(cars,random) : cars.slice();
    // Always give the first station a real problem to solve.
    if (linked(line,stops[0])) {
      const needs = line.splice(line.indexOf(stops[0]),1)[0];
      if (line.indexOf(supplier(needs)) < 2) line.push(needs);
      else line.unshift(needs);
    }
    return {line,stops,stamps:[],swaps:0,last:null,crew:{},bridged:false};
  },
  personal(s,text,{player}) {
    if (!/^!wire\b/.test(text)) return null;
    const m=/^!wire ([1-5]) ([1-5])$/.exec(text);
    if (!goal(s) || !m || m[1]===m[2]) return {error:'Wire two different positions, e.g. !wire 1 2.'};
    const key=Math.min(m[1],m[2])+' '+Math.max(m[1],m[2]);
    if (gap(key)===2 && s.bridged) return {error:'Bridge spent. Wire neighboring cars.'};
    if (!connections(s).includes(key)) return {error:'Those positions cannot connect this stop in one swap.'};
    const bridge=gap(key)===2;
    return assign(s,player,key,bridge?'Rigger':'Engineer',(bridge?'Bridge ':'Wire ')+key.replace(' ','–'));
  },
  parse(s,text) {
    if (text==='!stay') return text;
    const m = /^!swap\s+([1-5])\s+([1-5])$/.exec(text);
    if (!m || m[1] === m[2]) return null;
    return '!swap '+Math.min(m[1],m[2])+' '+Math.max(m[1],m[2]);
  },
  tie(s,commands) {
    return commands.reduce((best,cmd)=>preference(s,cmd)>preference(s,best) ? cmd : best);
  },
  view(s,{leading,animating=false}={}) {
    const done = s.stamps.length === 3;
    const current = goal(s);
    const next = goal(s,1);
    const successes = s.stamps.filter(Boolean).length;
    const preview = !done && moves.includes(leading) ? rearrange(s.line,leading) : null;
    const positions=done?'':pair(preview || s.line,current);
    const linkedByWire=!done && gap(positions)===2 && !s.bridged && doing(s,positions);
    const prompt = done ? (successes===3?'All tickets stamped! Midnight arrives on time.':'The train pulls in with '+successes+' of 3 stamps.') :
      'Put '+current+' beside '+supplier(current)+'. Swap any two cars.'+(next?' Next up · '+next+'.':'');
    // Suggest a useful swap, a tempting diversion and stay. All ten swaps are legal.
    const good = done ? [] : moves.filter(cmd=>cmd!=='!stay' && preference(s,cmd)>=2)
      .sort((a,b)=>preference(s,b)-preference(s,a));
    const choices = done ? [] : [
      {cmd:good[0],label:'Swap cars'},
      {cmd:moves.find(cmd=>cmd!=='!stay' && preference(s,cmd)<2),label:'Swap cars'},
      {cmd:good.at(-1),label:'Swap cars'},
      {cmd:'!stay',label:'Keep order'},
    ].sort((a,b)=>a.cmd.localeCompare(b.cmd));
    // Match the displayed vote choices first, including a custom move currently leading.
    const wires=done?[]:connections(s);
    const suggested=[positions,...choices.map(c=>pair(rearrange(s.line,c.cmd),current)),...wires];
    const options=[...new Set(suggested.filter(key=>wires.includes(key)))];
    const picks=options.filter(key=>gap(key)===1).slice(0,2);
    const bridge=options.find(key=>gap(key)===2);
    if (bridge) picks.push(bridge);
    return {
      scene:{line:[...s.line],stops:[...s.stops],stamps:[...s.stamps],last:animating?s.last:null,
        preview,leading:preview?leading:null,current:current || '',next:next || '',linkedByWire,
        wired:wires.filter(key=>doing(s,key)),bridged:s.bridged},
      stats:['Stop '+Math.min(s.stamps.length+1,3)+'/3','Stamps '+successes+'/3','Swaps '+s.swaps],
      prompt,choices,seconds:30,actions:picks.map(key=>({cmd:'!wire '+key,label:gap(key)===1?'Predict +1':'Bridge +2'})),
      hint:'Earn three stamps. !swap 2 4 swaps positions. !stay keeps the order. Clinic and workshop need boiler, kitchen needs pantry. Personally predict their positions after the vote with !wire 1 2 for +1. Once per journey a correct one-gap wire like !wire 1 3 saves a stamp and earns +2.',
    };
  },
  act(s,cmd,{legacy}) {
    if (!moves.includes(cmd) || !goal(s)) return {error:'Choose two different carriage positions from 1 to 5.'};
    const current = goal(s);
    s.line = rearrange(s.line,cmd);
    if (cmd !== '!stay') s.swaps++;
    const positions=pair(s.line,current);
    const bridge=!s.bridged && gap(positions)===2 && doing(s,positions);
    const rescue=s.workshop&&!bridge&&!linked(s.line,current);
    const stamp = linked(s.line,current) || bridge || !!rescue;
    if(rescue) s.backup=true;
    if (bridge) s.bridged=true;
    const awards=settle(s,key=>key===positions?gap(key):0);
    s.stamps.push(stamp);
    s.last = cmd;
    const note = current+(rescue?' saved by the workshop!':bridge?' saved by a wire bridge!':stamp?' served · ticket stamped!':' missed its connection.');
    if (s.stamps.length < 3) return {note,points:+stamp,awards,delay:3};
    const total = s.stamps.filter(Boolean).length;
    const won = total === 3;
    const record = {...legacy,runs:(legacy.runs||0)+1,best:Math.max(total,legacy.best||0)};
    if (won) record.fewest = Math.min(legacy.fewest ?? 3,s.swaps);
    return {note:note+' '+total+'/3 · '+s.swaps+' swaps'+(record.fewest!=null?' · Perfect best '+record.fewest:''),
      points:+stamp,awards,legacy:record,end:won?'won':'lost'};
  },
};

export const games = {dungeon,trails,train};
