// Frostline Tower. The server stores positions in world coordinates. The camera
// moves independently of the route, so queued jumps always use the sender's ledge.
const jumps=[
  {cmd:'!hop',label:'Short • 120',angle:70,power:50,span:119,rise:93},
  {cmd:'!vault',label:'High • 154 up',angle:75,power:67,span:178,rise:154},
  {cmd:'!dash',label:'Wide • 246',angle:52,power:59,span:246,rise:93},
];
const choices=[...jumps.map(({cmd,label})=>({cmd,label})),{cmd:'!turn',label:'Face opposite'}];
const routeTypes=['012021210120','020121102012','010220112021'];
const jumpPattern=/^!jump (\d{1,2}) (\d{1,3})$/;
const namedMove=/^!(hop|vault|dash)(?: (left|right))?$/;
const climbCapacity=500;
const opposite=facing=>facing==='right'?'left':'right';

function route(course,random) {
  const pads=[{x:475,y:347,width:194,checkpoint:true,side:'right',move:'start'}];
  for(const digit of routeTypes[course]){
    const spec=jumps[Number(digit)],prev=pads.at(-1);
    const n=pads.length;
    const span=spec.span+(n===1?18:Math.floor(random()*9)-4);
    // Switchbacks keep the ascent inside a broad central shaft. The two upper
    // branches can change sides on a replay without changing their difficulty.
    let dir=prev.side==='right'?1:-1;
    if(n>2&&random()<.26) dir*=-1;
    if(prev.x+dir*span<330||prev.x+dir*span>870) dir*=-1;
    pads.push({x:prev.x+dir*span,y:prev.y-spec.rise,
      width:n===1?124:n===12?110:Math.max(64,86-n*2),
      side:dir>0?'right':'left',move:spec.cmd.slice(1),checkpoint:n%3===0});
  }
  return pads;
}

function project(from,to,facing,angle,power,move) {
  const r=angle*Math.PI/180,speed=power*8;
  const vx=Math.cos(r)*speed*(facing==='right'?1:-1),vy=Math.sin(r)*speed;
  const disc=vy*vy-1240*(from.y-to.y);
  const time=disc<0?2*vy/620:(vy+Math.sqrt(disc))/620;
  const x=from.x+vx*time;
  const error=Math.max(0,Math.abs(x-to.x)-to.width/2);
  const miss=facing!==to.side?'facing away':disc<0?'too low':!error?'':Math.ceil(error)+' px '+
    (Math.abs(x-from.x)<Math.abs(to.x-from.x)?'short':'past');
  return {x:from.x,y:from.y,controlX:(from.x+x)/2,controlY:from.y-vy*time/2,
    endX:x,endY:disc<0?from.y:to.y,angle,power,move,miss};
}
// A foot crossing the bottom edge is a permanent knockout. Both OBS layouts
// use this world-space cut, independent of CSS scaling or browser resolution.
const bottom=440;
const offscreen=(s,level)=>s.pads[level].y+s.scroll>=bottom;
const survivor=p=>!p.eliminated;
function joinClimb(s,player) {
  const p=s.players.find(v=>v.key===player.key);
  if(p) return p;
  if(s.players.length>=climbCapacity) return null;
  const spectator=offscreen(s,0);
  const entry={key:player.key,label:player.label,number:s.serial++,level:0,best:0,spectator,eliminated:spectator,
    tries:0,turns:0,facing:'right',checkpoint:0};
  s.players.push(entry);
  return entry;
}
// Keep the front runner near mid-frame. The first jump leaves base camp
// visible, then the pack gets one or two ledges of breathing room.
const camera=(pads,n)=>n===1?45:Math.max(0,Math.min(245-pads[n].y,133-pads.at(-1).y));
function raiseTower(s,level) {
  s.high=Math.max(s.high,level);
  s.previousScroll=s.scroll;
  s.scroll=Math.max(s.scroll,camera(s.pads,s.high));
  const fallen=[];
  for(const p of s.players) {
    if(!p.eliminated&&offscreen(s,p.level)) {
      p.eliminated=true;
      fallen.push(p);
    }
  }
  s.knockouts+=fallen.length;
  return fallen;
}
const climber={
  verbs:['jump','hop','vault','dash','turn'],
  queueMoves:true,capacity:climbCapacity,batchSize:n=>n>=8?6:1,
  create({random,legacy}) {
    const course=Number.isSafeInteger(legacy.clears)&&legacy.clears>0?legacy.clears%routeTypes.length:0;
    return {pads:route(course,random),players:[],attempt:null,serial:0,course,high:0,scroll:0,previousScroll:0,knockouts:0,lost:false};
  },
  join(s,player) { joinClimb(s,player); },
  canMove(s,player) {
    const entry=s.players.find(p=>p.key===player?.key);
    return !s.lost&&(entry?!entry.eliminated:!offscreen(s,0));
  },
  member(s,player) {
    const p=s.players.find(v=>v.key===player.key);
    if(!p&&offscreen(s,0)) return {role:'Spectator',level:0,detail:'Base closed'};
    if(p?.eliminated) return {role:p.spectator?'Spectator':'Eliminated',level:p.best,
      detail:p.spectator?'Base closed':'Best ledge '+p.best};
    const next=s.pads[(p?.level??0)+1];
    return {role:'Climber',level:p?.level??0,
      detail:next?'L'+(p?.level??0)+' · !'+next.move+' '+next.side:'Summit'};
  },
  parse(s,text) {
    const cmd=text.trim().toLowerCase().replace(/\s+/g,' ');
    if(cmd==='!turn'||namedMove.test(cmd)) return cmd;
    const pair=jumpPattern.exec(cmd);
    if(!pair) return null;
    const angle=+pair[1],power=+pair[2];
    return angle>=10&&angle<=85&&power>=1&&power<=100?'!jump '+angle+' '+power:null;
  },
  leave(s,key) {
    s.players=s.players.filter(p=>p.key!==key);
    if(s.attempt?.key===key) s.attempt=null;
    if(!s.lost&&offscreen(s,0)&&!s.players.some(survivor)&&s.high<s.pads.length-1){
      s.lost=true;
      return {end:'lost',note:'No climbers remain above the drop.'};
    }
  },
  act(s,cmd,{player,legacy,inFlight}) {
    cmd=climber.parse(s,cmd);
    if(!cmd) return {error:'Try !hop, !vault, !dash or !turn.'};
    if(!climber.canMove(s,player)) return {error:'Below the screen. Watch until the next climb.'};
    const p=joinClimb(s,player);
    if(!p) return {error:'All climbing places are taken.'};
    const old=p.level,from=s.pads[old],next=s.pads[old+1];
    if(!next) return {error:'Summit already reached.'};
    const before=p.facing;
    let arc;
    if(cmd==='!turn') {
      p.facing=opposite(before);
      arc={x:from.x,y:from.y,endX:from.x,endY:from.y,controlX:from.x,controlY:from.y,
        move:'turn',miss:'',turn:true};
    } else {
      const named=namedMove.exec(cmd),spec=jumps.find(j=>j.cmd==='!'+named?.[1]);
      const [angle,power]=spec?[spec.angle,spec.power]:cmd.split(' ').slice(1).map(Number);
      if(named?.[2]) p.facing=named[2];
      arc=project(from,next,p.facing,angle,power,named?.[1]||'jump');
      p.tries++;
      p.level=arc.miss?(s.kits?.get(player.key)===1?old:p.checkpoint):old+1;
      if(s.pads[p.level].checkpoint) p.checkpoint=p.level;
    }
    if(p.facing!==before) p.turns++;
    const previous=p.arc?.from===old&&!p.arc.turn?p.arc:null;
    p.arc={...arc,from:old,before};
    const points=p.level>p.best?(s.kits?.get(player.key)===2?13:10):0;
    p.best=Math.max(p.best,p.level);
    const fallen=raiseTower(s,p.level);
    if(inFlight&&s.attempt) s.flights.push(s.attempt);
    else s.flights=[];
    s.attempt={key:p.key,label:p.label,number:p.number,arc:p.arc,previous,to:p.level,
      fallen:fallen.map(person=>person.number)};
    if(!s.players.some(survivor)) {
      s.lost=true;
      return {note:p.label+' fell below the screen. No climbers left.',end:'lost',delay:1.25,points};
    }
    if(!s.pads[p.level+1]) {
      const record=Math.min(p.tries,legacy.record||Infinity);
      return {note:p.label+' reached the summit in '+p.tries+' jumps! Best · '+record,
        end:'won',delay:1.25,points,legacy:{record,clears:(legacy.clears||0)+1}};
    }
    const result=arc.turn?'Facing '+p.facing:arc.miss&&s.kits?.get(player.key)===1?'Rope caught you at ledge '+old:arc.miss?arc.miss+' · Back to '+(p.level?'flag '+p.level:'base'):
      'Ledge '+p.level+(p.level===p.checkpoint?' · Checkpoint saved':'');
    const drop=fallen.length?' · '+(fallen.length===1?fallen[0].label:fallen.length+' climbers')+' fell out':'';
    return {note:p.eliminated?p.label+' fell below the screen.':p.label+' · '+result+drop,points,delay:arc.turn ? .46 : 1.25};
  },
  view(s,{animating,legacy,turn=0}) {
    const active=s.attempt,lead=s.high,alive=s.players.filter(survivor).length;
    const scene={pads:s.pads,turn,animating:!!animating,scroll:s.scroll,alive,high:s.high,lost:s.lost,
      flights:animating?(s.flights||[]).map(({arc,number})=>({arc,number})):[],
      closed:offscreen(s,0),previousScroll:animating&&active?s.previousScroll:s.scroll,
      attempt:active&&{label:active.label,number:active.number,arc:active.arc,previous:active.previous,to:active.to,fallen:active.fallen},
      players:s.players.map(({key,label,number,level,tries,best,turns,facing,checkpoint,eliminated,spectator})=>
        ({seat:Number(key)||number+1,label,number,level,tries,best,turns,facing,checkpoint,eliminated,spectator}))};
    const summit=s.pads.length-1;
    const over=s.lost||lead===summit;
    return {scene,prompt:s.lost?'The tower claimed the last climber.':'Race to ledge 12. The leader raises the screen. Fall below it and you’re out.',
      stats:['Best '+lead+'/'+summit,alive+' alive',s.knockouts+' out'],
      seconds:0,choices:over?[]:choices,
      actions:over?[]:[{cmd:'!hop left',label:'Steer left'},{cmd:'!dash right',label:'Steer right'},{cmd:'!jump 70 50',label:'Angle + power'}],
      hint:'!hop for short gaps, !vault for high ledges, !dash for wide gaps. !turn reverses direction. Add left or right to steer, e.g. !dash left. !jump 70 50 uses angle 10–85 and power 1–100. Misses return you to your flag. If it’s below the screen, you’re out. Once base disappears, new arrivals watch.'};
  }
};

// Bit zero is the leftmost column. Every clue is derived from the picture.
const pictures=[
  ['Diamond',[4,14,31,14,4]],
  ['Heart',[10,31,31,14,4]],
  ['Arrow',[4,14,31,4,4]],
  ['Lantern',[4,14,10,14,31]],
  ['Bridge',[0,31,21,31,0]],
  ['Crown',[21,31,31,14,14]],
  ['Wings',[17,27,31,10,17]],
  ['Hourglass',[31,10,4,10,31]],
  ['Anchor',[4,14,4,21,14]],
  ['Robot',[14,31,21,31,17]]
];
function clue(mask) {
  return (mask.toString(2).padStart(5,'0').split('').reverse().join('').match(/1+/g)||[]).map(a=>a.length).join(' ')||'0';
}
const clues=Array.from({length:32},(_,m)=>clue(m));
const lines=Array.from({length:10},(_,n)=>Array.from({length:5},(_,i)=>n<5?5*n+i:5*i+n-5));
const asMask=(ids,marks)=>ids.reduce((v,id,i)=>v|(marks[id]===1?1<<i:0),0);
const matchedLines=s=>lines.map((ids,n)=>clues[asMask(ids,s.cells)]===s.clues[n]);
const coord=id=>'ABCDE'[id%5]+(1+Math.floor(id/5));
const address=value=>'abcde'.indexOf(value[0])+5*(+value[1]-1);
const solvedCell=(s,id)=>(pictures[s.picture][1][Math.floor(id/5)]&(1<<(id%5)))?1:-1;
const puzzlePattern=/^!(fill|mark|erase)\s+([a-e][1-5])$/;

// Hint squares follow from the displayed clues and the other confirmed cells.
// Correct a mis-mark before allowing it to force another mistake.
function deduce(s) {
  const wrong=s.cells.findIndex((v,id)=>v!==0 && v!==solvedCell(s,id));
  if (wrong>=0) return {id:wrong,v:0,reason:'Check this square again'};
  for (const [n,ids] of lines.entries()) {
    const options=[];
    for (let m=0;m<32;m++) {
      if (clues[m]===s.clues[n] && ids.every((id,i)=>!s.cells[id] || s.cells[id]===((m&(1<<i))?1:-1))) options.push(m);
    }
    for (const [i,id] of ids.entries()) {
      if (s.cells[id]) continue;
      const bit=1<<i;
      if (options.length && options.every(m=>(m&bit)===(options[0]&bit)))
        return {id,v:options[0]&bit?1:-1,reason:(n<5?'Row '+(n+1):'Column '+'ABCDE'[n-5])+' · '+s.clues[n]+' forces'};
    }
  }
  return null;
}

const nonogram={
  verbs:['fill','mark','erase','hint'],
  personalVerbs:['claim'],
  personal(s,cmd,{player}){
    const m=/^!claim ([1-5a-e])$/.exec(cmd);
    if(!m) return {error:'Claim a row 1–5 or a column A–E.'};
    const index='12345abcde'.indexOf(m[1]);
    if(s.credited[index]) return {error:'That line has already scored. Claim another.'};
    const mine=s.claims[player.key];
    if(mine && !mine.done) return {error:'Finish your current line before taking another.'};
    s.claims[player.key]={index,done:false,completed:mine?.completed||0};
    return {note:player.label+' is working on line '+m[1].toUpperCase()+'. Paint part of it for a bonus.'};
  },
  member(s,player){
    const mine=s.claims[player.key];
    const cells=s.owners.filter(key=>key===player.key).length;
    return {role:mine&&!mine.done?'Line '+('12345ABCDE'[mine.index]):'Pixel artist',level:1+(mine?.completed||0),
      detail:cells+' tiles · '+(mine?.completed||0)+' claims'};
  },
  leave(s,key){
    delete s.claims[key];
    s.owners=s.owners.map(p=>p===key?null:p);
  },
  create({legacy}) {
    const picture=Number.isSafeInteger(legacy.total)&&legacy.total>0 ? legacy.total%pictures.length : 0;
    const solution=Array.from({length:25},(_,id)=>solvedCell({picture},id));
    const targets=lines.map(ids=>clues[asMask(ids,solution)]);
    return {picture,cells:Array(25).fill(0),clues:targets,credited:targets.map(t=>t==='0'),
      last:-1,hints:0,steps:0,done:false,claims:{},owners:Array(25).fill(null)};
  },
  parse(s,text) {
    if (text==='!hint') return text;
    const m=puzzlePattern.exec(text.toLowerCase());
    return m?'!'+m[1]+' '+m[2].toUpperCase():null;
  },
  act(s,cmd,{legacy,player}) {
    if (s.done) return {error:'This picture is complete.'};
    let id,v,note;
    if (cmd==='!hint') {
      const h=deduce(s);
      if (!h) return {error:'Check the remaining row and column clues.'};
      ({id,v}=h);
      note=v===0 ? coord(id)+' cleared · Check this square again' : h.reason+' '+coord(id)+(v===1?' filled':' empty');
      s.hints++;
    } else {
      const pair=puzzlePattern.exec(cmd.toLowerCase());
      if (!pair) return {error:'Use !fill B3, !mark A1, !erase B3 or !hint.'};
      id=address(pair[2]);
      v=pair[1]==='fill'?1:pair[1]==='mark'?-1:0;
      if (s.cells[id]===v) return {error:coord(id)+' is already '+(v===1?'filled':v===-1?'marked empty':'clear')+'.'};
      if (s.cells[id] && v!==0) {
        v=0;
        note=coord(id)+' disputed · Cleared for another look';
      } else note=coord(id)+(v===1?' painted':v===-1?' crossed out':' cleared');
    }
    s.last=id;
    s.cells[id]=v;
    s.owners[id]=v!==0 && cmd!=='!hint'?player.key:null;
    s.steps++;
    // Award each visible clue once. No answer key feedback or erase-and-redraw points.
    let points=0;
    const awards=[];
    matchedLines(s).forEach((match,n)=>{
      if (!match || s.credited[n]) return;
      s.credited[n]=true;
      points++;
      for(const [key,claim] of Object.entries(s.claims)){
        if(claim.index!==n||claim.done) continue;
        claim.done=true;
        if(lines[n].some(cell=>s.owners[cell]===key && s.cells[cell]===1)){
          claim.completed++; awards.push({key,points:3});
        }
      }
    });
    s.done=s.cells.every((value,i)=>(value===1)===(solvedCell(s,i)===1));
    if (s.done) return {note:'Picture restored · '+pictures[s.picture][0]+' in '+s.steps+' moves · '+s.hints+' hints',
      end:'won',awards,points:points+(s.hints?0:5),legacy:{total:(legacy.total||0)+1}};
    return {note:note+(points?' · +'+points:'')+(awards.length?' · Claim bonus +3':''),points,awards};
  },
  view(s,{legacy}) {
    const complete=matchedLines(s);
    const focus=coord(s.cells[12]===0?12:Math.max(0,s.cells.indexOf(0)));
    const choices=[{cmd:'!fill '+focus,label:'Paint'},{cmd:'!mark '+focus,label:'Cross out'},{cmd:'!hint',label:'Get a clue'}];
    if(s.last>=0 && s.cells[s.last]) choices.push({cmd:'!erase '+coord(s.last),label:'Clear'});
    const total=legacy.total||0;
    const actions=s.credited.flatMap((done,i)=>done?[]:[{cmd:'!claim '+'12345ABCDE'[i],label:i<5?'Claim row '+(i+1):'Claim column '+'ABCDE'[i-5]}]);
    return {scene:{clues:s.clues,cells:s.cells,last:s.last,complete,title:s.done?pictures[s.picture][0]:null,
      marks:s.owners.map(k=>k?1+(Number(k)||0)%4:0),
      authors:s.owners.map(key=>Number(key)||0),
      collection:pictures.slice(0,Math.min(total,pictures.length)).map(([name])=>name)},
      actions:actions.slice(0,3),
      prompt:'Reveal a 5×5 picture. Use any cell A1–E5. Numbers count runs of painted tiles.',
      stats:[complete.filter(Boolean).length+'/10 lines',s.hints+' hints',total+' solved'],
      choices:s.done?[]:choices,seconds:0,hint:'Claim a row 1–5 or column A–E and contribute paint for +3. Separate runs with gaps. !hint shows a forced move or clears a mistake. No hints earns +5.'};
  }
};

// Windfall Watch. Squad placement is stable across fights. Survival depends on
// who draws the next hit, so front and back line are part of combat rules.
const shop=[
  {name:'Guard',hp:11,attack:2,cost:1},
  {name:'Archer',hp:4,attack:5,cost:2},
  {name:'Medic',hp:7,attack:1,cost:1},
];
const monsters=[
  {name:'Cinder imp',style:'front',hp:12,attack:3},
  {name:'Moss brute',style:'front',hp:27,attack:6},
  {name:'Dusk owl',style:'rear',hp:27,attack:5},
  {name:'Mist wisp',style:'all',hp:27,attack:2},
  {name:'Thorn king',style:'front',hp:88,attack:15}
];
const foeStyles={front:'Front strike',rear:'Back strike',all:'Hits everyone'};
const picks=shop.map(({name,cost},index)=>({cmd:'!pick '+(index+1),label:name+' · '+cost+'g'}));

function muster(s) {
  // Heroes arrive refreshed. Three copies become one veteran with the combined
  // health and damage of its recruits plus a small mastery bonus.
  return s.roster.flatMap((count,type)=>Array.from({length:Math.floor(count/3)+count%3},(_,i)=>{
    const elite=i<Math.floor(count/3), base=shop[type];
    const max=base.hp*(elite?3:1)+(elite?3:0);
    // Formation is shared by both cameras. Guards absorb front strikes while the
    // newest recruits in the rear are first in danger from a diving enemy.
    const width=Math.floor(count/3)+count%3;
    const columns=type===1?[[4],[1,6],[4,1,6]]:[[3],[2,5],[3,1,6]];
    return {type,elite,max,hp:max,attack:base.attack*(elite?3:1)+(elite?2:0),
      column:columns[width-1][i],row:4+type};
  }));
}

const workshops=[{cmd:'!forge',label:'First volley'},{cmd:'!aegis',label:'Front shield'}];
function workshopState(s){
  return workshops.map(({cmd},index)=>{
    const workers=Object.entries(s.crafters).filter(([,p])=>p.wave===s.wins&&p.index===index)
      .map(([key])=>Number(key)||0);
    const n=workers.length;
    return {cmd,workers,boost:n?1+Number(n>=4)+Number(n>=12):0};
  });
}
function fight(s,foe) {
  const units=muster(s);
  const turns=[];
  // Each spare gold shields the leading unit for one extra damage.
  const stations=workshopState(s),shield=s.gold+stations[1].boost;
  units[0].hp+=shield;
  units[0].max+=shield;
  let hp=foe.hp, healed=0;
  for (let i=0;i<6 && hp>0;i++) {
    const alive=units.filter(u=>u.hp>0);
    if (!alive.length) break;
    const strike=(i?0:stations[0].boost)+alive.reduce((sum,u)=>sum+u.attack,0)+(new Set(alive.map(u=>u.type)).size-1)*3;
    hp=Math.max(0,hp-strike);
    let restore=0;
    if (hp) {
      if (foe.style==='all') {
        for (const u of alive) u.hp=Math.max(0,u.hp-foe.attack);
      } else {
        let left=foe.attack;
        for (const target of foe.style==='front'?alive:alive.slice().reverse()) {
          const wounds=Math.min(left,target.hp);
          target.hp-=wounds;
          left-=wounds;
          if (!left) break;
        }
      }
      // Each living medic restores one wounded ally. No revives.
      for (const medic of alive.filter(u=>u.hp>0 && u.type===2)) {
        const target=alive.filter(u=>u.hp>0 && u.hp<u.max).sort((a,b)=>a.hp/a.max-b.hp/b.max)[0];
        if (!target) break;
        const n=Math.min(target.max-target.hp,medic.elite?10:3);
        target.hp+=n;
        restore+=n;
      }
    }
    healed+=restore;
    turns.push({hp,team:units.map(u=>u.hp),strike,restore});
  }
  return {foe,shield,stations,turns,won:hp===0,healed};
}
const battler={
  verbs:['pick'],
  interactions:workshops.map(o=>o.cmd),
  personalVerbs:['forge','aegis'],
  validPersonal(s,text){return workshops.some(o=>o.cmd===text);},
  checkout(s,p){return s.crafters[p.key];},
  leave(s,key){delete s.crafters[key];},
  join(s,p,{returning}={}){if(returning)s.crafters[p.key]=returning;},
  member(s,p){
    const station=s.crafters[p.key],forged=station?.wave===s.wins;
    return {role:forged?(station.index?'Warden':'Smith'):'Recruiter',level:1+Math.floor(p.score/10),
      detail:p.moves+' picks · '+Math.floor(p.score/10)+' wins backed'};
  },
  extraStats(s,p){
    const station=s.crafters[p.key];
    return [{label:'Workshop',value:station?.wave===s.wins?workshops[station.index].label:'Ready'},
      {label:'Items crafted',value:station?.made||0}];
  },
  playerChoices(s,p,v){
    return s.crafters[p.key]?.wave===s.wins?v.choices:[...v.choices,...v.actions];
  },
  personal(s,text,{player:p}){
    const prior=s.crafters[p.key],index=workshops.findIndex(o=>o.cmd===text);
    if(s.end||index<0||prior?.wave===s.wins)return {error:'One crafted item per wave. You can still pick a recruit.'};
    s.crafters[p.key]={wave:s.wins,index,made:(prior?.made||0)+1};
    return {points:1,note:p.label+' · '+workshops[index].label+' +'+workshopState(s)[index].boost+' · choose a recruit with !pick'};
  },
  create({random}) {
    const deck=monsters.slice(1,4);
    const middle=[];
    while (deck.length) middle.push(...deck.splice(Math.min(deck.length-1,Math.floor(random()*deck.length)),1));
    return {crafters:{},roster:[1,0,0],gold:2,wins:0,foes:[monsters[0],...middle.map((f,i)=>({...f,hp:f.hp+11*i,attack:f.attack+(f.style==='all'?Math.floor(i/2):2*i)})),monsters[4]],battle:null,end:null};
  },
  tie(s,options) {
    return picks.filter(p=>options.includes(p.cmd)).sort((a,b)=>shop[a.cmd.at(-1)-1].cost-shop[b.cmd.at(-1)-1].cost)[0]?.cmd;
  },
  view(s,{animating,legacy}) {
    const replay=Boolean(s.battle&&(animating||s.end));
    const foe=replay?s.battle.foe:s.foes[s.wins];
    return {scene:{stations:replay?s.battle.stations:workshopState(s),units:muster(s),foe,style:foeStyles[foe.style],battle:replay?s.battle:null,
        animating:!!animating,roster:s.roster.slice(),cards:shop,win:s.end==='won'},
      stats:['Waves '+s.wins+'/5',s.gold+' gold','Best '+(legacy.best||0)+'/5'],
      prompt:s.end?(s.end==='won'?'The last banner stands. The valley is safe!':'The watch fell. Try a different squad next time.'):
        'Defend the valley. Pick a recruit · Three of a kind merge. Survive five waves.',
      choices:s.end?[]:picks,actions:s.end?[]:workshops,seconds:25,
      hint:'!pick 1 Guard, !pick 2 Archer, !pick 3 Medic. Also !forge for first volley or !aegis for shield. Craft once each wave. Strength rises at 1, 4, 12 helpers. Guards lead, medics heal 3. Each extra living class adds 3 damage. Spare gold shields the lead unit. Win in six volleys. Ties favour cheaper recruits then the left card. +2 gold after each win.'};
  },
  act(s,cmd,{legacy}) {
    const type=picks.findIndex(p=>p.cmd===cmd);
    if (s.end || type<0 || s.gold<shop[type].cost) return {error:'Choose an available recruit with !pick 1, 2 or 3.'};
    s.gold-=shop[type].cost;
    s.roster[type]++;
    const foe=s.foes[s.wins];
    s.battle=fight(s,foe);
    const {won,turns,healed}=s.battle;
    if (won) s.wins++;
    if (!won) s.end='lost';
    else if (s.wins===5) s.end='won';
    else s.gold+=2;
    const next={...legacy,best:Math.max(legacy.best||0,s.wins)};
    if (s.end==='won') next.champions=s.roster.slice();
    const joined=(s.roster[type]%3===0?'Elite ':'')+shop[type].name;
    const report=won?foe.name+' fell in '+turns.length+' strikes':foe.name+' held on with '+turns.at(-1).hp+' HP';
    return {note:joined+' · '+report+(healed?' · Healed '+healed:''),
      end:s.end||undefined,delay:Math.max(2.5,turns.length*.68+1),points:won?10:0,legacy:next};
  }
};

export const games={climber,battler,nonogram};
