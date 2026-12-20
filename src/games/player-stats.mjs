// Only select individual counters and board facts. Never pass through a command,
// activity note, label, player list or private game state to the player page.
function rows(values) {
  return Object.entries(values).filter(([,value])=>value!=null)
    .map(([label,value])=>({label,value:String(value)}));
}

const ratio=(n,total)=>n+'/'+total;
const title=word=>word[0].toUpperCase()+word.slice(1);
const count=list=>list.filter(Boolean).length;

function accountOf(s,player) {
  for (const [account,member] of s.players) if (member.key===player.key) return account;
}

function voteLabel(cmd) {
  const choice={
    '!left':'Open chest','!right':'Camp','!lantern':'Use lantern',
    '!trail moss':'Moss','!trail stump':'Stump','!stay':'Keep order',
    '!approve':'Approve','!deny':'Deny','!detain':'Detain',
    '!pick 1':'Guard','!pick 2':'Archer','!pick 3':'Medic',
  };
  if (Object.hasOwn(choice,cmd)) return choice[cmd];
  const swap=/^!swap ([1-5]) ([1-5])$/.exec(cmd);
  return swap?'Cars '+swap[1]+' ↔ '+swap[2]:'No vote yet';
}

export function playerStats(s,player,view) {
  const {score,moves=0,key}=player;
  const {scene:b}=view;
  const {state}=s;
  const stats=(personal,shared)=>({personal:rows(personal),shared:rows(shared)});
  if(s.game.stats){
    const report=s.game.stats(state,player,view);
    return stats(report.personal,report.shared);
  }
  const ballot=(earned)=>({
    [earned]:score, Votes:moves,
    'Your vote':s.phase==='ended'||view.animating ? null : voteLabel(s.votes.get(accountOf(s,player))),
  });
  switch (s.id) {
    case 'dungeon':
      // The public cost is a range until the team lights a lantern.
      return stats(ballot('Points'),{
        'Floors cleared':ratio(b.floor,3), 'Inn fund':ratio(b.earned,b.goal),
        Hearts:ratio(b.hp,4), 'Loose gold':b.gold, 'Vault gold':b.bank,
        Chest:b.floor<3?'+'+b.reward+' gold · '+b.cost+' HP':null,
      });
    case 'trails':
      return stats(ballot('Points'),{
        'Trips made':ratio(b.step,5), Nursery:ratio(b.food,8),
        Stump:{clear:'Clear · +3',risk:b.decoy?'⅙ loss risk':'⅓ loss risk',blocked:'Blocked'}[b.forecast],
        'Moss finish':b.step<5?b.safe+' crumbs':null,
        'Winter reserve':b.food>=10?'Secured':(10-b.food)+' short',
        'Workers hatched':b.hatched,
      });
    case 'train': {
      const supplier=b.current==='Kitchen'?'Pantry':'Boiler';
      return stats(ballot('Points'),{
        'Stops made':ratio(b.stamps.length,3), Stamps:ratio(count(b.stamps),3), Swaps:state.swaps,
        'Required pair':b.current?b.current+' + '+supplier:null,
        Positions:b.current?[b.current,supplier].map(car=>b.line.indexOf(car)+1).join(' and '):null,
        'Next stop':b.next||null,
      });
    }
    case 'checkpoint': {
      // During the reveal, state.card is already the next passenger.
      const mine=state.inspectors[key];
      return stats({Points:score, 'Correct calls':ratio(mine?.hits||0,mine?.calls||0),
        Streak:mine?.streak||0, Pledge:mine?.used?'Spent':mine?.pledged?'Double points':'Ready',
        'Your ruling':s.phase==='ended'||view.animating?null:voteLabel(s.votes.get(accountOf(s,player))).replace('No vote yet','Pending')},{
        Case:ratio(b.number,5), Correct:state.correct, 'Needed to sail':Math.max(0,4-state.correct),
        'Pass / scale':b.kg+' / '+b.actual+' kg', 'Today / expiry':b.day+' / '+b.valid,
        'Port / seal':b.port+' / '+b.seal,
      });
    }
    case 'battler': {
      const {foe,battle}=b;
      return stats({...ballot('Points'),'Wins backed':Math.floor((score-(player.support||0))/10)},{
        'Waves won':ratio(state.wins,5), Gold:state.gold,
        [foe.name]:(battle?battle.turns.at(-1).hp:foe.hp)+' HP',
        [b.style]:foe.attack+' damage',
        'Guard / bow / medic':b.roster.join(' / '),
        Veterans:count(b.units.map(unit=>unit.elite)),
      });
    }
    case 'tavern': {
      const p=state.staff.find(worker=>worker.key===key);
      const member=s.game.member(state,player);
      return stats({Jobs:p?.jobs??0,Tips:p?.tips??0,'Bonus tips':p?p.tips-p.jobs:0,
        Craft:member.role+' · Lv '+member.level,Prep:p?.prepared?'Used':'Ready'},{
        Shift:b.shifts+1, Sitting:ratio(b.round+1,b.services), 'Jobs done':ratio(b.done.length,3),
        'Shift tips':ratio(b.tips,4*b.services), 'Starred job':b.priority?b.labels[b.priority]:null,
        'Menu stars':b.stars>=3?'Gold':ratio(b.stars,3),
      });
    }
    case 'aquarium': {
      const own=state.people.find(fish=>fish.key===key);
      const rays=['Starlight ray','Apricot ray','Orchid ray'];
      return stats({Points:score,Bond:own?.bond??0,Trick:own?.trick||'Untrained',
        'Your fish':own?['Sun barb','Blue sail','Rosefin'][own.kind]:'None',
        Spotlight:own?(state.spotlight?.key===key?'Yes':'No'):null,
      },{
        Shells:ratio(b.shells,b.target), Fish:state.people.length, Reefs:b.reefs,
        'Ray album':ratio(rays.filter((_,i)=>b.album&(1<<i)).length,3),
        Visitor:rays[b.visitor],Trained:b.trained,
      });
    }
    case 'farm': {
      const own=state.plots.filter(plot=>plot.key===key).map(plot=>title(plot.crop));
      const worker=state.workers.find(w=>w.key===key);
      const member=s.game.member(state,player);
      const fields=b.needed.map(crop=>{
        const plot=b.plots.find(p=>p.crop===crop);
        return [title(crop),!plot?'Open':plot.harvested?'Packed':ratio(plot.growth,b.growthTarget)];
      });
      return stats({Work:member.role+' · Lv '+member.level,XP:worker?.xp??0,
        'You planted':own.join(' + ')||'None','Pocket seeds':worker?.seeds??0,
        'Forage trips':ratio(worker?.foraged??0,2)},{
        Day:b.days+1, Project:title(b.goal), ...Object.fromEntries(fields), Crates:b.crates,
        'Now → next':b.done?null:b.forecast+' → '+b.weather[(b.steps+1)%b.weather.length],
      });
    }
    case 'climber': {
      const own=state.players.find(p=>p.key===key);
      const ledge=own?.level??0, next=b.pads[ledge+1], summit=b.pads.length-1;
      const queue=[...s.waiting.keys()].indexOf(accountOf(s,player));
      return stats({'Jumps / turns':(own?.tries??0)+' / '+(own?.turns??0), Facing:own?.facing??'right', Ledge:ratio(ledge,summit),
        'Personal best':ratio(own?.best??0,summit),
        ...(own?.eliminated||(!own&&b.closed)?{'Race':!own||own.spectator?'Spectator':'Eliminated'}:queue>=0?{'Queue position':queue+1}:own?.arc?.miss?{'Last miss':own.arc.miss}:{
          'Next jump':next?next.move+' '+next.side+' · '+Math.abs(next.x-b.pads[ledge].x)+' px':null}),
      },{
        Route:state.course+1, Racing:state.players.filter(p=>!p.eliminated).length,
        'Top ledge':ratio(state.high??Math.max(0,...b.players.map(p=>p.best)),summit),
        Checkpoint:own?.eliminated?'Out':b.pads[own?.checkpoint||0].y+b.scroll>=440?'Below screen':own?.checkpoint?'Ledge '+own.checkpoint:'Base', 'Waiting jumps':s.waiting.size,
        'Summit width':b.pads.at(-1).width+' px',
      });
    }
    case 'nonogram': {
      const bonus=state.done&&!state.hints&&s.lastMover===key?5:0;
      const claims=state.claims[key]?.completed||0;
      return stats({Points:score,'Board moves':moves,'Lines scored':score-bonus-3*claims,'Claims completed':claims,
        'Solve bonus':bonus||null},{
        'Matched lines':ratio(count(b.complete),10), Painted:b.cells.filter(n=>n===1).length,
        'Crossed out':b.cells.filter(n=>n===-1).length, Unmarked:b.cells.filter(n=>n===0).length,
        Hints:state.hints, 'No-hint bonus':state.hints?'Off':'+5',
      });
    }
  }
}

// Narrow the public command examples to this viewer’s available moves. The
// authoritative game still checks each command when it arrives through chat.
export function playerChoices(s,player,{choices,actions=[],animating}){
  const {key}=player;
  const {id,state,game}=s;
  if(s.phase!=='open'||(animating&&(!game.queueMoves||s.lastMover===key))) return [];
  if(game.canMove?.(state,player)===false) return [];
  if(game.playerChoices) return game.playerChoices(state,player,{choices,actions});
  const tools=actions.filter(a=>game.interactions?.includes(a.cmd)&&state.kits&&
    (id==='nonogram'?(!state.cells[(Number(key)-1)%25]&&game.interactions[state.kits.get(key)-1]!==a.cmd):!state.kits.has(key)));
  if(state.kits)actions=actions.filter(a=>!game.interactions.includes(a.cmd));
  const available=[...choices,...actions];
  switch(id){
    case 'climber': {
      const level=state.players.find(p=>p.key===key)?.level??0;
      const next=state.pads[level+1];
      if(!next) return [];
      return [{cmd:'!'+next.move+' '+next.side,label:'Aim for ledge '+(level+1)},...choices,
        ...tools,...actions.filter(a=>a.cmd.startsWith('!jump '))];
    }
    case 'farm': {
      const worker=state.workers.find(p=>p.key===key);
      return available.filter(({cmd})=>cmd.startsWith('!mulch')?worker?.seeds>0:
        cmd!=='!forage'||!(worker?.foraged>=2));
    }
    case 'aquarium': {
      const fish=state.people.find(p=>p.key===key);
      return available.filter(({cmd})=>cmd.startsWith('!adopt')?!fish?.bond:cmd!=='!train'||!fish?.trick);
    }
    case 'tavern':
      return state.staff.find(p=>p.key===key)?.prepared?available.filter(a=>!a.cmd.startsWith('!craft')):available;
    case 'nonogram':
      return [...(state.claims[key]?.done===false?choices:available),...tools];
    case 'checkpoint': {
      const p=state.inspectors[key];
      return [...(p?.used||p?.pledged?choices:available),...tools];
    }
    case 'train':
    case 'trails':
    case 'dungeon': {
      const job=state.crew['#'+key];
      if(job?.job) return [...choices,...tools];
      if(id==='dungeon') return [...choices,...actions.filter(a=>job?.[a.cmd.slice(1)]!==state.floor),...tools];
      return [...available,...tools];
    }
    default: return available;
  }
}
