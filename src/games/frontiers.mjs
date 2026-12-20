// The frontier leagues all resolve private orders together at the horn.
// World state stores roster keys internally. Scene data has no account IDs or pending orders.
const names=['Azure','Ember','Jade','Orchid'];
const lanes=['top','mid','bot'];
const units=['shield','bolt','siege','heal','boom','rally'];
const roles=['Guard','Caster','Cannon','Medic','Sapper','Captain'];
const beats=[1,2,0];
const cost=[0,0,0,0,40,60];
const spawn=['melee','caster','cannon','medic','sapper','banner'];
const capital=s=>s[0].toUpperCase()+s.slice(1);
const pick=(cmd,label)=>({cmd:'!'+cmd,label});
const responses=(cmd,ctx)=>ctx.responses??[{cmd,player:ctx.player}];
const positive=n=>Math.max(0,n);
const sum=numbers=>numbers.reduce((a,b)=>a+b,0);
const forts=s=>s.mode==='corners';
const boss=s=>s.mode==='doom';
const rift=s=>s.mode==='rift';
const laneName=(s,l)=>rift(s)?capital(lanes[l]):'Bridge';
const road=(s,i)=>rift(s)?[1,0,2][i%3]:0;
function profile(s,player){
  if(s.people[player.key]) return s.people[player.key];
  const counts=s.hp.map((hp,i)=>hp>0?Object.values(s.people).filter(p=>p.team===i).length:Infinity);
  const team=boss(s)?0:counts.indexOf(Math.min(...counts));
  return s.people[player.key]={team,lane:road(s,counts[team]||0),role:forts(s)?'Marshal':'Guard',
    gold:forts(s)?4:0,assists:0,deployed:0,tier:1,repairs:0,kit:'',last:'Standing by'};
}
function roster(s,p){
  if(!p) return {role:'Recruit',level:1,detail:'Ready to join'};
  const alive=!!s.hp[p.team];
  return {team:p.team,lane:p.lane,unit:p.unit||'shield',role:alive?names[p.team]+' '+p.role:'Defeated',level:forts(s)?p.tier:1+Math.min(4,Math.floor(p.assists/2)),
    detail:alive?(rift(s)?laneName(s,p.lane)+' · ':'')+p.gold+'g · '+(forts(s)?(3-p.repairs)+' repairs':p.assists+(p.assists===1?' assist':' assists')):'Gate destroyed'};
}
function facts(s,{key}){
  const p=s.people[key],i=p?.team??0;
  return {personal:{Side:p?names[i]:'Join to deploy',Gold:p?.gold??(forts(s)?4:0),Deployments:p?.deployed??0,
    [forts(s)?'Barracks':'Loadout']:forts(s)?'Tier '+(p?.tier??1):p?.kit||'Standard',
    'Last wave':p?.last||'Ready'},shared:{Wave:Math.min(s.round+1,s.limit)+' / '+s.limit,
    [forts(s)?'My gate':'My core']:s.hp[i]+' HP',
    ...(forts(s)?{'Forts standing':s.hp.filter(Boolean).length,'Next income':3}:
      boss(s)?{'Boss health':s.foe+' HP',Enemies:s.phase+' / 4'}:
      {'Rival core':s.hp[1-i]+' HP','Our walls':s.gates[i].join(' · '),'Enemy walls':s.gates[1-i].join(' · ')})}};
}
function finish(s,ctx,winners,summary,awards,win){
  s.round++;
  const outcome={note:summary,awards,points:sum(awards.map(a=>a.points)),delay:1.8};
  if(win===undefined&&!winners) return outcome;
  const teams=new Set(Object.values(s.people).map(p=>p.team));
  const success=win??winners.some(side=>teams.has(side));
  outcome.end=winners?.length>1?'draw':success?'won':'lost';
  if(winners) outcome.winners=Object.entries(s.people).filter(([,p])=>winners.includes(p.team)).map(([key])=>key);
  outcome.legacy={matches:(ctx.legacy?.matches||0)+1};
  s.final=summary;
  return outcome;
}
const plans=['send','train','repair','flank'];
const routes=['March','Build','Repair','Flank'];
const fortOrder=(s,i)=>[0,1,0,3,2,0,3][(s.round+2*i+s.seed)%7];
function cornerView(s){
  return {choices:[pick('send','March clockwise'),pick('train','Raise tier · 4g'),pick('repair','Mend 7 · 3 uses'),pick('flank','Reverse · 4g')],
    prompt:'Outlast three rival forts. Each order also sends a patrol clockwise.',
    hint:'!send adds 4 power. !train costs 4g and adds 2 permanent power up to tier 3. !repair costs 3g to mend 7 up to three times. !flank costs 4g and strikes the other way for +6. Earn 3g each horn. Unaffordable orders march instead.'};
}
function corners(s,cmd,ctx){
  const team=s.hp.map(()=>[]),awards=[];
  for(const input of responses(cmd,ctx)){
    const p=profile(s,input.player);
    if(s.hp[p.team]) team[p.team].push({p,key:input.player.key,order:plans.indexOf(input.cmd.slice(1))});
  }
  const standing=s.hp.flatMap((hp,i)=>hp?[i]:[]);
  const damage=[0,0,0,0],mend=[0,0,0,0],strikes=[],support=works(s);
  for(const [n,side] of standing.entries()){
    const group=team[side].length?team[side]:[{p:s.bots[side],order:fortOrder(s,side)}];
    const next=standing[(n+1)%standing.length],back=standing[(n+standing.length-1)%standing.length];
    let forward=0,reverse=0,repair=0;
    for(const {p,key,order} of group){
      const actual=p.gold<[0,4,3,4][order]||order===1&&p.tier>=3||order===2&&p.repairs>=3?0:order;
      const spent=[0,4,3,4][actual];
      p.gold+=3-spent;
      if(actual===1) p.tier++;
      const hit=p.tier*2+(actual===0?4:0);
      forward+=hit;
      if(actual===3) reverse+=6;
      if(actual===2) {repair+=7;p.repairs++;}
      p.unit=['shield','siege','heal','boom'][actual];
      p.deployed++;p.assists++;
      p.last=routes[actual]+' · '+(hit+(actual===3?6:0))+' power';
      if(key) awards.push({key,points:actual===2?hit+4:hit+(actual===3?6:0)});
    }
    // Scale shared forts by their active crews. Empty forts get the same gold budget.
    for(const [target,attack,bonus] of [[next,forward,support[side][0].power[0]],[back,reverse,0]]){
      if(!attack) continue;
      const power=Math.ceil(attack/group.length)+bonus;
      damage[target]+=power;
      strikes.push({side,target,power});
    }
    mend[side]=Math.round(repair/group.length)+support[side][1].power[0];
  }
  s.hp=s.hp.map((hp,i)=>Math.min(36,positive(hp+mend[i]-damage[i])));
  s.strikes=strikes;
  const best=Math.max(...s.hp);
  const leaders=s.hp.flatMap((hp,i)=>hp===best?[i]:[]);
  const done=s.round+1>=s.limit||s.hp.filter(Boolean).length<2||!Object.values(s.people).some(p=>s.hp[p.team]);
  const text=done?(!best?'All four gates fell.':leaders.length>1?'Gates tied at '+best+' HP':names[leaders[0]]+' wins with '+best+' HP'):
    names[leaders[0]]+' leads · '+best+' HP · '+damage.filter(Boolean).length+' gates hit';
  return finish(s,ctx,done?leaders:null,text,awards);
}
const fiends=[
  ['Sun prism','Beam sweep','shield','dodge'],
  ['Tide witch','Toxic flood','heal','cleanse'],
  ['Sky furnace','Meteor rain','spread','dodge'],
  ['Iron pilgrim','Armour pulse','siege','boom']
];
function raidView(s){
  const [foe,threat,counter,alt]=fiends[Math.min(3,s.phase)];
  return {prompt:threat+' incoming. Protect the core or focus fire on the '+foe+'.',
    choices:[pick(counter,'Counter + 4'),pick('bolt','Strike for 6'),pick('rally','Buff allies'),pick(alt,'Evade + 5')],
    hint:'Defeat four bosses in 8 waves. One matching counter per 4 orders blocks a strike. One evade per 4 reduces it to 1. Each minion contributes to the attack. Rally buffs allies by 2. With four or more, counter + evade + rally gives +1. A companion deals 1 per wave. The boss advances after each horn.'};
}
function resolveRaid(s,cmd,ctx){
  const incoming=responses(cmd,ctx),[name,,best,alt]=fiends[s.phase];
  const awards=[],team=[],hits=[];
  const buffs=incoming.filter(i=>i.cmd==='!rally').length;
  let counters=0,evades=0;
  for(const {cmd,player} of incoming){
    const p=profile(s,player),order=cmd.slice(1),counter=order===best,evade=order===alt;
    counters+=Number(counter);evades+=Number(evade);
    const hit=(counter?4:evade?5:order==='bolt'?6:3)+(buffs>Number(order==='rally')?2:0);
    hits.push(hit);
    p.unit=order;
    p.role=counter?'Sentinel':evade?'Scout':order==='bolt'?'Caster':'Captain';
    p.deployed++;p.gold+=10;p.assists+=Number(counter||evade);
    p.last=capital(order)+' · '+hit+' damage';
    awards.push({key:player.key,points:hit+(counter?2:0)});
    if(team.length<64) team.push({label:player.label,team:0,lane:0,unit:order});
  }
  s.army=team;
  // Boss HP is independent of crowd size. Use mean force and a capped
  // coordination bonus, so a full room still sees all four inbound attacks.
  const needed=Math.ceil(incoming.length/4);
  const stopped=counters>=needed,dodged=evades>=needed;
  const combined=hits.length>=4&&stopped&&buffs>0&&dodged;
  const [[lens,crystal]]=works(s);
  // The lens and crystal are conduits for good timing. They need a
  // successful counter or evade and cannot replace defensive orders.
  const power=1+Math.ceil(sum(hits)/hits.length)+Number(combined)+(stopped?lens.power[0]:0);
  s.foe=positive(s.foe-power);
  const damage=stopped?0:dodged?positive(1-crystal.power[0]):3+(s.phase===3?1:0);
  s.hp[0]=positive(s.hp[0]-damage);
  s.strikes=[{side:0,target:1,power,damage}];
  let text=name+' −'+power+' · '+(stopped?'Blocked':damage+' core damage');
  if(!s.foe){
    s.phase++;
    text=name+' defeated · '+s.hp[0]+' core HP';
    if(s.phase<4) s.foe=s.phase===3?12:10;
  }
  const done=s.phase===4||!s.hp[0]||s.round+1===s.limit;
  const won=s.phase===4&&s.hp[0]>0;
  if(done) text=won?'Four bosses defeated · '+s.hp[0]+' core HP':!s.hp[0]?'The core shattered.':'The invaders reached the core.';
  return finish(s,ctx,null,text,awards,done?won:undefined);
}
function parse(s,text,{player}){
  if(forts(s)) return ({'!upgrade tier2':'!train','!send goblin':'!send'})[text]||(plans.includes(text.slice(1))?text:null);
  if(boss(s)) return raidView(s).choices.some(c=>c.cmd===text)?text:null;
  if(rift(s)&&text==='!pit') return text;
  const match=/^!(?:(?:spawn (melee|caster|cannon|medic|sapper|banner))|(shield|bolt|siege|heal|boom|rally))(?: (top|mid|bot))?$/.exec(text);
  if(!match||match[3]&&!rift(s)) return null;
  const which=match[1]?spawn.indexOf(match[1]):units.indexOf(match[2]);
  if(cost[which]>(s.people[player.key]?.gold||0)) return null;
  return '!'+units[which]+(match[3]?' '+match[3]:'');
}
const prediction=(s,side,index=0)=>(s.seed+s.round+side+index)%3;
function laneView(s){
  const special=s.round%3===2?'Cannon +2':s.round%2===1?'Medic +1':'Guard beats bolt';
  return {prompt:rift(s)?'Break a lane gate, then hit the core. Add top, mid or bot to your order.':
      'Break the bridge tower, then destroy their core. '+special+' this wave.',
    choices:[pick('shield','Stops bolt'),pick('bolt','Stops siege'),pick('siege','Breaks shield'),pick('heal','Defend gate')],
    actions:rift(s)?[pick('pit','River buff'),pick('bolt top','Send top'),pick('siege bot','Send bot')]:
      [pick('boom','Sapper · 40g'),pick('rally','Captain · 60g'),pick('buy boots','Speed · 40g')],
    hint:'Shield beats bolt, bolt beats siege, siege beats shield. Cannon +2 every third wave. Heal blocks 2 damage, stronger on even waves. !boom costs 40g or !rally 60g. Buy one 40g upgrade with !buy boots, !buy armour or !buy range. '+
      (rift(s)?'Add top, mid or bot. !pit trades lane pressure for +2 across occupied lanes next horn.':'Try !spawn caster or !shield. The last two horns bypass towers.')};
}
function upgrade(s,text,{player,pending}){
  const p=profile(s,player);
  const item=text.slice(5);
  if(!['boots','armour','range'].includes(item)) return {error:'Buy boots, armour or range.'};
  const committed=cost[units.indexOf(pending?.slice(1).split(' ')[0])]||0;
  if(p.kit||p.gold-committed<40) return {error:'One kit per player · costs 40g.'};
  p.kit=item;p.gold-=40;
  return {note:player.label+' equipped '+item+'.'};
}
function resolveLanes(s,cmd,ctx){
  const orders=responses(cmd,ctx),sides=[[],[]],awards=[],rivers=[0,0];
  for(const {player,cmd} of orders){
    const p=profile(s,player),[unit,route]=cmd.slice(1).split(' ');
    if(route) p.lane=lanes.indexOf(route);
    const type=units.indexOf(unit);
    p.deployed++;
    sides[p.team].push({p,key:player.key,type,label:player.label});
  }
  // Fill the missing positions on either side before calculating both armies.
  const slots=Math.max(...sides.map(team=>team.length));
  for(const [i,army] of sides.entries()) while(army.length<slots) {
    const n=army.length;
    army.push({p:{team:i,lane:road(s,n),kit:''},type:prediction(s,i,n),label:'Scout'});
  }
  const n=s.gates[0].length;
  const power=s.gates.map(()=>Array(n).fill(0)),defence=s.gates.map(()=>Array(n).fill(0));
  const totals=sides.map(team=>{
    const count=Array.from({length:n},()=>Array(units.length).fill(0));
    for(const {p,type} of team) if(type>=0) count[p.lane][type]++;
    return count;
  });
  s.army=[];
  for(const [side,team] of sides.entries()){
    for(const row of team){
      const {p,key,type,label}=row;
      if(type<0) {rivers[side]++;continue;}
      const l=p.lane;
      const opposition=totals[1-side][l];
      // Count all opposing classes, so arrival order never chooses the counter target.
      const advantage=opposition[beats[type]]||0;
      row.counter=advantage>0;
      const kit=p.kit==='boots'||(p.kit==='range'&&type===1);
      const strength=[3,3,3,2,8,6][type]+3*advantage/Math.max(1,sum(opposition))+(type===2&&s.round%3===2?2:0)+
        (type===3&&s.round%2===1?1:0)+(kit?(p.kit==='boots'?1:3):0);
      power[side][l]+=strength;
      defence[side][l]+=(type===3?2:0)+(p.kit==='armour'?1:0);
      if(type===5) for(let lane=0;lane<n;lane++)power[side][lane]++;
      if(s.army.length<128) s.army.push({label,team:side,lane:l,unit:units[type]});
    }
  }
  const support=works(s);
  s.strikes=[];
  for(let l=0;l<n;l++){
    // The shrine scales with the size of a normal lane, even during a 50-player siege.
    const laneSize=Math.sqrt(Math.max(1,Math.ceil(slots/n)/2));
    const buff=s.buff!==null&&sum(totals[s.buff][l])?(s.buff===0?2:-2)*laneSize:0;
    // Walls intercept opposing siege fire first. Only surplus defences
    // block marching minions, so two equally staffed camps do not stalemate.
    const artillery=support.map((side,t)=>side[0].power[l]-support[1-t][1].power[l]);
    const bombardment=(positive(artillery[0])-positive(artillery[1]))*laneSize;
    const diff=Math.round((power[0][l]-power[1][l]+buff+bombardment)*1000)/1000;
    if(!diff)continue;
    const side=diff>0?0:1,target=1-side;
    // Normalize uncoordinated variations by their typical size, not the
    // whole army. A single healer in 25 must not erase every small victory.
    const blockRate=defence[target][l]/Math.max(1,sum(totals[target][l]));
    const hit=positive(Math.ceil(Math.min(6,Math.abs(diff)/laneSize)-blockRate)-positive(-artillery[side]));
    if(!hit)continue;
    const block=!rift(s)&&s.round>=s.limit-2?0:Math.min(s.gates[target][l],hit);
    s.gates[target][l]-=block;
    s.hp[target]=positive(s.hp[target]-hit+block);
    s.strikes.push({side,target,lane:l,power:hit,block});
  }
  s.buff=rivers[0]===rivers[1]?null:rivers[0]>rivers[1]?0:1;
  for(const [i,team] of sides.entries())for(const {p,type,key,counter} of team){
    if(!key) continue;
    const got=type<0?s.buff===i:s.strikes.some(a=>a.side===i&&a.lane===p.lane);
    p.gold+=10+(got?10:0)-(cost[type]||0);
    p.assists+=Number(got);
    p.unit=units[type]||'rally';
    p.role=roles[type]||'Ranger';
    p.last=p.role+' · '+(got?'Won':'Held');
    awards.push({key,points:1+Number(!!counter)+Number(got)*2});
  }
  const score=s.hp.map((hp,i)=>hp*100+sum(s.gates[i]));
  const winner=score[0]===score[1]?[0,1]:[score[0]>score[1]?0:1];
  const done=s.hp.includes(0)||s.round+1>=s.limit;
  const summary=done?(winner.length===2?'The armies draw.':names[winner[0]]+' wins · cores '+s.hp.join(' to ')):
    (s.strikes.map(a=>names[a.side]+' +'+a.power+(rift(s)?' '+lanes[a.lane]:'')).join(' · ')||'Armies hold the line')+
    (s.buff!=null?' · '+names[s.buff]+' river buff':'');
  return finish(s,ctx,done?winner:null,summary,awards);
}
// Each station is staffed independently of the main order. A single builder
// contributes one charge. Larger crews can reach a second or third charge.
const stations={
  aram:[pick('ballista','Load ballista'),pick('wall','Stack ice wall')],
  rift:[pick('camp','Drill lane troops'),pick('ward','Ward a lane')],
  corners:[pick('catapult','Load catapult'),pick('mortar','Seal cracks')],
  doom:[pick('lens','Focus sun lens'),pick('crystal','Shield beacon')]
};
function workIndex(s,text) {
  const [verb,lane,other]=text.split(' ');
  if(other!==undefined||lane!==undefined&&(!rift(s)||!lanes.includes(lane))) return -1;
  return stations[s.mode].findIndex(o=>o.cmd===verb);
}
function works(s){
  const entries=Object.entries(s.people);
  const sides=boss(s)?1:s.hp.length;
  return Array.from({length:sides},(_,team)=>{
    const crew=entries.filter(([,p])=>p.team===team&&p.site?.round===s.round);
    const count=[0,1].map(i=>crew.filter(([,p])=>p.site.index===i));
    const posts=count.map(c=>{
      const slots=Array.from({length:rift(s)?3:1},(_,i)=>c.filter(([,p])=>p.site.lane===i).length);
      return {staff:c.length,workers:c.map(([key])=>Number(key)||0),
        power:slots.map(n=>n?1+Number(n>=4)+Number(n>=12):0)};
    });
    return posts;
  });
}
function stationActions(s,p){
  return p?.site?.round===s.round?[]:stations[s.mode];
}
function staff(s,text,{player}){
  const index=workIndex(s,text),p=profile(s,player);
  if(index<0||!s.hp[p.team])return {error:'Choose a working station.'};
  if(p.site?.round===s.round)return {error:'One station each horn. You can still send a battle order.'};
  const lane=rift(s)&&text.includes(' ')?lanes.indexOf(text.split(' ')[1]):p.lane;
  p.site={index,lane,round:s.round};
  p.shifts=(p.shifts||0)+1;
  const boost=works(s)[p.team][index].power[lane];
  return {points:1,note:player.label+' · '+names[p.team]+' · '+stations[s.mode][index].label+
    (rift(s)?' · '+capital(lanes[lane]):'')+' +'+boost+' next horn'};
}
function frontier(mode,limit){
  const interactions=stations[mode].map(o=>o.cmd);
  return {
    individual:true,
    verbs:mode==='corners'?[...plans,'upgrade']:mode==='doom'?['shield','heal','spread','dodge','cleanse','bolt','rally','siege','boom']:
      [...units,'spawn',...(mode==='rift'?['pit']:[])],
    interactions,
    personalVerbs:[...interactions.map(c=>c.slice(1)),...(['aram','rift'].includes(mode)?['buy','join']:[])],
    validPersonal(s,text){return workIndex(s,text)>=0||/^!(?:buy (boots|armour|range)|join (blue|red))$/.test(text);},
    extraStats(s,player){
      const p=s.people[player.key];
      return [{label:'Station',value:p?.site?.round===s.round?stations[mode][p.site.index].label:'Ready'},
        {label:'Shifts',value:p?.shifts||0}];
    },
    personal(s,text,ctx){
      if(workIndex(s,text)>=0)return staff(s,text,ctx);
      if(!text.startsWith('!join '))return upgrade(s,text,ctx);
      const p=profile(s,ctx.player),wanted=text.endsWith('blue')?0:1;
      if(p.deployed||ctx.pending||p.site?.round===s.round)return {error:'Choose a side before your first order.'};
      const crew=Object.values(s.people).filter(other=>other!==p);
      const wantedCount=crew.filter(other=>other.team===wanted).length;
      if(2*wantedCount<=crew.length){p.team=wanted;p.lane=road(s,wantedCount);}
      return {note:ctx.player.label+' joins '+names[p.team]+(p.team!==wanted?' to keep sides even.':'.')};
    },
    create({random,legacy}){
      const laneCount=mode==='rift'?3:1;
      const gate=mode==='rift'?4:6;
      return {mode,limit,round:0,seed:(Math.floor(random()*3)+(legacy?.matches||0))%3,phase:0,foe:10,
        hp:mode==='corners'?[36,36,36,36]:mode==='doom'?[12]:[12,12],people:{},army:[],strikes:[],
        gates:Array.from({length:2},()=>Array(laneCount).fill(gate)),buff:null,
        bots:names.map(()=>({tier:1,deployed:0,assists:0,gold:4,repairs:0}))};
    },
    join(s,player,{returning}={}){
      if(returning) s.people[player.key]=returning;
      else profile(s,player);
    },
    checkout(s,player){return forts(s)?s.people[player.key]:null;},
    leave(s,key){
      delete s.people[key];
      if(forts(s)&&s.round&&!Object.values(s.people).some(p=>s.hp[p.team])){
        return {end:'lost',note:'No active marshals remain.'};
      }
    },
    member(s,player){return roster(s,s.people[player.key]);},
    canMove(s,player){const p=s.people[player.key];return !forts(s)||!p||s.hp[p.team]>0;},
    parse,stats:facts,
    playerChoices(s,player,v){
      const p=s.people[player.key];
      const choices=[...v.choices,...(v.actions||[]).filter(c=>!interactions.includes(c.cmd)),...stationActions(s,p)];
      if(forts(s))return choices.filter(c=>interactions.includes(c.cmd)||c.cmd==='!send'||
        (c.cmd==='!repair'?(p?.repairs??0)<3&&(p?.gold??4)>=3:
          (p?.gold??4)>=4&&(c.cmd!=='!train'||(p?.tier??1)<3)));
      if(boss(s))return choices;
      if(rift(s)) choices.push(pick('boom','Sapper · 40g'),pick('rally','Captain · 60g'));
      return choices.filter(({cmd})=>!cmd.startsWith('!buy ')&&(cost[units.indexOf(cmd.slice(1))]||0)<=(p?.gold||0))
        .concat(!p?.kit&&p?.gold>=40?[pick('buy boots','Speed +1'),pick('buy armour','Block 1'),pick('buy range','Bolt +3')]:[]);
    },
    act(s,cmd,ctx){
      return forts(s)?corners(s,cmd,ctx):boss(s)?resolveRaid(s,cmd,ctx):resolveLanes(s,cmd,ctx);
    },
    view(s){
      const wave=Math.min(s.limit,s.round+1);
      const forecast=forts(s)?s.hp.map((_,i)=>routes[fortOrder(s,i)]):
        boss(s)?fiends[Math.min(3,s.phase)]:[0,1].map(i=>capital(units[prediction(s,i)]));
      const stats=forts(s)?['Forts '+s.hp.filter(Boolean).length+'/4','Wave '+wave+'/'+limit,'Income +3g']:
        boss(s)?['Core '+s.hp[0]+'/12','Wave '+wave+'/'+limit,'Cleared '+s.phase+'/4']:
        ['Azure '+s.hp[0]+'/12','Wave '+wave+'/'+limit,'Ember '+s.hp[1]+'/12'];
      const {round,hp,gates,army,strikes,buff,phase,foe,final}=s;
      const order=forts(s)?cornerView(s):boss(s)?raidView(s):laneView(s);
      order.actions=[...stations[mode],...(order.actions||[])];
      order.hint+=' Also staff one station each wave. '+interactions[0]+' adds attack, '+interactions[1]+(forts(s)?' repairs your fort.':' blocks damage.')+(rift(s)?' Add top, mid or bot to aim.':'')+' Stations gain power at 1, 4 and 12 helpers.';
      if(boss(s))order.hint+=' The lens fires on a block. The crystal protects on an evade.';
      return {scene:{mode,works:works(s),round,hp,gates,army,strikes,buff,phase,foe,forecast,final:final||'',wave,limit,
          seats:hp.map((_,i)=>Object.values(s.people).filter(p=>p.team===i).length)},
        seconds:mode==='doom'?22:30,stats,...order};
    }
  };
}
export const games={aram:frontier('aram',7),corners:frontier('corners',7),doom:frontier('doom',8),rift:frontier('rift',9)};
