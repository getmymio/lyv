// A player's battle order stays private until the horn. A field action can be
// made alongside it, without changing the order. All local seat numbers below
// are ephemeral. Neither chat identities nor uncommitted orders leave the room.
const choose=(cmd,label)=>({cmd:'!'+cmd,label});
const commands=(...pairs)=>pairs.map(([cmd,label])=>choose(cmd,label));
const lanes=['Top','Mid','Bot'],teams=['Ruby','Azure','Jade','Violet'];
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(v,hi));
const sum=list=>list.reduce((a,b)=>a+b,0);
const max=(list)=>Math.max(...list);
const order=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const zeros=n=>order(n,()=>0);
const first=(list,score)=>list.reduce((a,b)=>score(b)>score(a)?b:a);
const top=list=>list.indexOf(max(list));
const at=(s,p)=>s.members.find(m=>m.key===p.key);
const comma=a=>a.join(' / ');
const mark=n=>(n>0?'+':'')+n;
const squadNames=['Fox','Owl','Elk'];
const faction=(s,n)=>top(order(n,i=>-s.members.filter(m=>m.team===i).length));
const cpu=(team,lane=0)=>({team,lane,level:1,gold:2,kind:lane,bot:true});
const field=(s,p)=>p?.job?.wave===s.round?p.job.cmd:null;
const roundLabel=s=>Math.min(s.limit,s.round+1)+'/'+s.limit;
const bonus=(p,n)=>{if(!p.bot)p.credit+=n;};
function roster(s,p,conf){
  if(at(s,p))return at(s,p);
  const i=s.members.length;
  const m={key:p.key,number:Number(p.key)||i+1,team:0,lane:0,level:1,credit:0,total:0,duties:0,...conf.build(s,i)};
  s.members.push(m);return m;
}
// Keep a circular turn order. With fewer than 15 chatters the remaining seats
// are neutral escorts. A reserve still launches orders, at reduced force.
function vanguard(s){
  if(!s.members.length)return [];
  const seats=Math.min(15,s.members.length);
  return order(seats,i=>s.members[(s.cursor+i)%s.members.length]);
}
// Rotate assignments as well as seats. Solo chatters visit every objective.
const deployment=(s,i)=>(Math.floor(i/5)+Math.floor((s.round-Number(!!s.finished))/3))%3;
function position(s,p){
  const i=vanguard(s).indexOf(p);
  return {slot:i,lane:i<0?p.lane:deployment(s,i),factor:i<0?.65:1};
}
function result(note,win){return {note,win};}
function verdict(s,values,note){
  const best=max(values),winners=values.flatMap((n,i)=>n===best?[i]:[]);
  return {note:note+' · '+winners.map(i=>teams[i]).join(' & '),teams:winners};
}
function create(id,conf){
  const interactions=conf.jobs.map(o=>o.cmd);
  const verbs=options=>[...new Set(options.map(o=>o.cmd.slice(1).split(' ')[0]))];
  const isJob=text=>conf.jobs.find(o=>o.cmd===text);
  const find=m=>m?conf.role(m):'Recruit';
  return {
    interactions,individual:!conf.vote,
    personalVerbs:verbs(conf.jobs),verbs:verbs(conf.moves),
    create({random=Math.random}={}){
      return {id,limit:conf.turns,round:0,cursor:0,members:[],seed:Math.floor(random()*72),...conf.initial()};
    },
    join(s,p,{returning}={}){
      if(returning&&!at(s,p)){
        s.members.push({...returning,key:p.key,number:Number(p.key)||s.members.length+1});
      }else roster(s,p,conf);
    },
    checkout(s,p){return at(s,p);},
    leave(s,key){
      const i=s.members.findIndex(p=>p.key===key);
      if(i<0)return;
      s.members.splice(i,1);
      if(i<s.cursor)s.cursor--;
      if(s.cursor>=s.members.length)s.cursor=0;
    },
    parse(s,text){
      return conf.moves.some(m=>m.cmd===text)?text:null;
    },
    validPersonal(s,text){return !!isJob(text);},
    personal(s,text,{player}){
      const p=roster(s,player,conf),job=isJob(text);
      if(!job||s.finished)return {error:'That job is closed.'};
      if(field(s,p))return {error:'Field action used. Your main order is still available.'};
      const action=conf.operate(s,p,text);
      if(action.error)return action;
      p.job={wave:s.round,cmd:text};p.duties++;
      return {points:1,note:player.label+' · '+action.note};
    },
    playerChoices(s,player,v){
      const p=at(s,player);
      return [...v.choices,...(field(s,p)?[]:conf.jobs.filter(o=>!conf.available||!p||conf.available(s,p,o.cmd)))];
    },
    member(s,player){
      const p=at(s,player);
      if(!p)return {role:'Recruit',level:1,detail:'Awaiting orders'};
      const spot=conf.squads?position(s,p):null;
      return {team:p.team,lane:spot?.lane??p.lane,unit:p.kind,level:p.level,role:find(p),
        detail:(spot?(spot.slot<0?'Reserve':squadNames[spot.lane])+' · ':'')+conf.detail(s,p)};
    },
    stats(s,player){
      const m=at(s,player);
      const spot=conf.squads&&m?position(s,m):null;
      const status=conf.brief(s);
      return {personal:{Role:find(m),...(m?conf.panel(s,m):{}),
        ...(spot?{Assignment:spot.slot<0?'Reserve':squadNames[spot.lane]}:{}),
        'Field action':field(s,m)?isJob(field(s,m)).label:'Ready'},
        shared:{Turn:roundLabel(s),...status.board}};
    },
    view(s){
      const info=conf.brief(s);
      const active=conf.squads?vanguard(s):s.members;
      const people=active.map((p,i)=>({number:p.number,team:p.team,level:p.level,kind:p.kind,
        lane:conf.squads?deployment(s,i):p.lane,job:field(s,p)?interactions.indexOf(field(s,p)):-1,...conf.actor?.(s,p)}));
      const scene={id,round:s.round,limit:s.limit,people,active:people.map(m=>m.number),
        reserve:s.members.length-active.length,jobs:interactions.map(o=>s.members.filter(m=>field(s,m)===o).length),
        ...info.scene};
      return {scene,stats:info.stats,prompt:s.finished||info.prompt,
        choices:s.finished?[]:conf.moves,actions:s.finished?[]:conf.jobs,seconds:conf.seconds||25,
        hint:conf.hint+(conf.squads?' Three squads of five rotate. Reserves still act at 65% strength.':'')};
    },
    act(s,cmd,ctx){
      if(s.finished||!this.parse(s,cmd))return {error:'Choose an available order.'};
      const incoming=ctx.responses??[{cmd,player:ctx.player}];
      for(const {player} of incoming) if(player)roster(s,player,conf);
      const orders=incoming.filter(o=>o.player).map(({player,cmd})=>{
        const p=at(s,player);
        return {p,cmd,lane:p.lane,factor:1,...(conf.squads?position(s,p):{})};
      });
      if(!orders.length&&!conf.vote)return {error:'Wait for a player.'};
      for(const p of s.members)p.credit=0;
      const status=conf.resolve(s,orders,cmd);
      const awards=[];
      for(const p of s.members){
        p.total+=p.credit;
        if(p.credit)awards.push({key:p.key,points:p.credit});
      }
      s.round++;
      const out={awards,points:conf.vote?3:sum(awards.map(a=>a.points)),note:status.note,delay:1.6};
      if(status.teams||status.people){
        out.winners=status.people??s.members.filter(p=>status.teams.includes(p.team)).map(p=>p.key);
        out.end=(status.teams||status.people).length>1?'draw':out.winners.length?'won':'lost';
      }else if(status.win!==undefined)out.end=status.win?'won':'lost';
      if(out.end)s.finished=status.note;
      else if(conf.squads&&s.members.length)s.cursor=(s.cursor+15)%s.members.length;
      return out;
    }
  };
}
const message=note=>({note}),fail=error=>({error});
const pair=(orders,team)=>orders.filter(o=>o.p.team===team);
function duel(s,orders,plan,count=1){
  for(let team=0;team<2;team++)if(!pair(orders,team).length){
    for(let lane=0;lane<count;lane++){
      const p=cpu(team,lane);
      orders.push({p,factor:1,lane,cmd:plan(s,lane)});
    }
  }
}
// ARAM. Each horn lights a different relic station. Ballast,
// heat and opposing links determine which team moves the glacial engine.
const aram={
  turns:16,squads:true,
  moves:commands(['link','Tow engine'],['frost','Jam cables'],['flare','Burn frost'],['cache','Recover heat']),
  jobs:commands(['tea','Refill 2 heat'],['spike','Anchor cable']),
  initial:()=>({cart:0,relics:[0,0],last:[0,0],chains:[0,0]}),
  build:(s,i)=>({team:faction(s,2),kind:i%3,lane:i%3,heat:3,relics:0}),
  role:p=>['Hauler','Icebinder','Lamplighter'][p.kind],
  detail:(s,p)=>p.heat+' heat · '+p.relics+' relics',
  panel:(s,p)=>({Crew:teams[p.team],Heat:p.heat+'/6',Relics:p.relics,'Tow points':p.total}),
  actor:(s,p)=>({heat:p.heat}),
  available:(s,p,cmd)=>cmd==='!tea'?p.heat<6:p.heat>=1,
  operate(s,p,cmd){
    if(!this.available(s,p,cmd))return fail('Save heat or drink tea first.');
    if(cmd==='!tea'){p.heat=Math.min(6,p.heat+2);return message('Kettle · '+p.heat+' heat');}
    p.heat--;return message('Anchor set · your cable resists jamming');
  },
  brief(s){
    const station=(s.seed+s.round)%3;
    return {scene:{cart:s.cart,relics:s.relics,last:s.last,station,chains:s.chains},
      board:{Engine:mark(s.cart),Relics:comma(s.relics),Cache:squadNames[station]},
      stats:['Tow '+roundLabel(s),'Engine '+mark(s.cart),'Cache · '+squadNames[station]],
      prompt:'Pull the engine past the enemy gate. '+squadNames[station]+' can salvage a relic.'};
  },
  hint:'!link tows for 4. Enemy !frost jams links. !flare costs 2 heat, burns through frost. !cache restores 3 heat and relics on the lit squad. !tea or !spike before the horn. Reach ±18, or lead after 16.',
  resolve(s,o){
    duel(s,o,(s)=>['!link','!frost','!link','!flare','!cache'][(s.round+s.seed)%5]);
    const lane=(s.seed+s.round)%3;
    const groups=[pair(o,0),pair(o,1)];
    const force=groups.map((rows,team)=>{
      const enemy=groups[1-team];
      const jam=enemy.filter(x=>x.cmd==='!frost').length/enemy.length;
      const flames=enemy.filter(x=>x.cmd==='!flare'&&(x.p.heat??3)>=2).length/enemy.length;
      let total=0,anchored=0;
      for(const {p,cmd,factor,lane:l} of rows){
        p.heat??=3;
        const anchor=field(s,p)==='!spike';
        let pull;
        if(cmd==='!link'){
          pull=4+(p.kind===0?1:0)-(anchor?0:Math.round(jam*4));
          if(anchor)anchored++;
        }else if(cmd==='!frost'){
          pull=3+Number(p.kind===1)-Math.round(2*flames);p.heat=Math.min(6,p.heat+1);
        }else if(cmd==='!flare'&&p.heat>=2){
          p.heat-=2;pull=4+Number(p.kind===2)+Math.round(jam*4);
        }else{
          p.heat=Math.min(6,p.heat+3);pull=2;
          if(l===lane&&!p.bot){
            s.relics[team]++;p.relics++;p.level=1+Math.min(3,p.relics);
            pull+=2;
          }
        }
        const score=1+Math.max(0,pull)+Math.min(2,p.level-1);
        total+=score*factor;bonus(p,score);
      }
      s.chains[team]=anchored;
      return Math.round(10*total/Math.max(1,sum(rows.map(r=>r.factor))));
    });
    s.last=force;
    const diff=force[0]-force[1];
    s.cart=clamp(s.cart+Math.sign(diff)*(Math.abs(diff)>=28?2:1),-18,18);
    if(s.round+1===s.limit||Math.abs(s.cart)>=18)return verdict(s,s.relics.map((r,i)=>(i?-1:1)*s.cart*(1+sum(s.relics))+r),'Engine '+mark(s.cart));
    return result('Cable tension '+comma(force)+' · engine '+mark(s.cart));
  }
};

// Doom. Three corrupted gates feed a four-headed automaton. The warnings
// follow the same cycle as the four curses. Wounds can be purged in reserve.
const curseNames=['Embers','Silence','Rust','Echo'];
const curse=s=>({gate:(s.seed+2*s.round+Math.floor(s.round/4))%3,kind:Math.floor(s.round/4)%4});
const doom={
  turns:16,squads:true,
  moves:commands(['strike','Expose the eye'],['seal','Seal breach'],['drain','Drain corruption'],['nova','Spend 3 sparks']),
  jobs:commands(['aim','Target hot gate'],['purge','Cleanse 1 wound']),
  initial:()=>({hp:88,beacon:32,blight:[1,1,1],broken:0,blast:0}),
  build:(s,i)=>({lane:i%3,kind:i%3,sparks:1,wounds:0,seals:0}),
  role:p=>['Ravager','Arcanist','Keeper'][p.kind],
  detail:(s,p)=>p.sparks+' sparks · '+p.wounds+' wounds',
  panel:(s,p)=>({Sparks:p.sparks+'/6',Wounds:p.wounds+'/3',Seals:p.seals,'Eye damage':p.total}),
  actor:(s,p)=>({hurt:p.wounds}),
  operate(s,p,cmd){
    if(cmd==='!aim')return message('Orders redirected to '+squadNames[curse(s).gate]);
    p.wounds=Math.max(0,p.wounds-1);p.sparks=Math.min(6,p.sparks+1);
    return message('Clean spring · '+p.sparks+' sparks');
  },
  brief(s){
    const {gate,kind}=curse(s);
    return {scene:{hp:s.hp,beacon:s.beacon,blight:s.blight,gate,curse:kind,blast:s.blast},
      board:{Machine:s.hp+'/88',Beacon:s.beacon+'/32',Corruption:comma(s.blight),Breach:squadNames[gate]},
      stats:['Bell '+roundLabel(s),'Machine '+s.hp,'Beacon '+s.beacon],
      prompt:curseNames[kind]+' at '+squadNames[gate]+'. '+['Seal before striking.','Drains pierce silence.','Purge wounds before attacking.','Novas chain off a seal.'][kind]};
  },
  hint:'!aim redirects your order to the hot gate. !seal there blocks the hit with one in four. !drain lowers corruption and gives 2 sparks. !strike gains 1. !nova spends 3 or becomes a strike. !purge cleanses wounds and builds a spark. Overfilled gates hurt the beacon.',
  resolve(s,o){
    const {gate,kind}=curse(s);
    const mass=sum(o.map(m=>m.factor));
    const plan=o.map(m=>({...m,target:field(s,m.p)==='!aim'?gate:m.lane}));
    const seals=sum(plan.map(m=>m.cmd==='!seal'&&m.target===gate?m.factor:0));
    const saved=seals>=mass*.25;
    const cleaned=zeros(3);
    s.blight[gate]+=saved?0:2;
    let total=0;
    for(const {p,cmd,factor,target} of plan){
      let power;
      if(cmd==='!seal'){
        power=target===gate?5+Number(p.kind===2):2;
        if(target===gate){p.seals++;p.level=Math.min(4,1+Math.floor(p.seals/2));}
        cleaned[target]+=factor;p.sparks++;
      }else if(cmd==='!drain'){
        power=kind===1?8:4;p.sparks+=2;
        cleaned[target]+=3*factor;
      }else if(cmd==='!nova'&&p.sparks>=3){
        power=11+Number(p.kind===1)*2+Number(saved&&kind===3)*4;p.sparks-=3;
      }else{
        power=(kind===1?3:6)+Number(p.kind===0);p.sparks++;
      }
      power=Math.max(1,power-p.wounds);
      if(!saved&&target===gate&&cmd!=='!drain')p.wounds=Math.min(3,p.wounds+(kind===2?2:1));
      p.sparks=Math.min(6,p.sparks);total+=power*factor;bonus(p,power);
    }
    let damage=saved?0:kind===0?3:2;
    s.blight=s.blight.map((n,i)=>{
      let next=Math.max(0,n-Math.ceil(cleaned[i]/Math.max(1,mass/6)));
      if(next>=5){damage+=2;next=2;}
      return next;
    });
    s.blast=Math.min(9,Math.round(total/mass));
    s.hp=Math.max(0,s.hp-s.blast);s.beacon=Math.max(0,s.beacon-Math.min(3,damage));
    if(!s.hp||!s.beacon||s.round+1===s.limit)return result(!s.hp?'Four curses shattered':s.beacon?'The machine woke':'Beacon ruptured',!s.hp);
    return result((damage?'Beacon −'+Math.min(3,damage):'Gate held')+' · eye −'+s.blast);
  }
};

// Wave Wars. Each commander owns a single, reconfigurable turret. Income
// competes with defence and hired monsters travel to a rival keep.
const beasts=['Runners','Armour','Wraiths'],guns=['Frost','Mortar','Sun'];
const threat=s=>(s.seed+s.round+Math.floor(s.round/3))%3;
const corners={
  turns:16,
  moves:commands(['mill','Build mill'],['watch','Double fire'],['march','Send clockwise'],['ambush','Send backwards']),
  jobs:commands(['refit','Next turret'],['upgrade','Tower · 4 ore']),
  initial:()=>({hp:[48,48,48,48],last:[0,0,0,0],waves:[0,0,0,0],coins:[0,0,0,0]}),
  build:(s,i)=>({team:faction(s,4),kind:i%3,gold:5,mills:0,stops:0}),
  role:p=>guns[p.kind]+' marshal',
  detail:(s,p)=>p.gold+' ore · '+p.mills+' mills',
  panel:(s,p)=>({Fort:teams[p.team],Turret:guns[p.kind]+' '+p.level,Mills:p.mills,Ore:p.gold,Stops:p.stops}),
  actor:(s,p)=>({mills:p.mills}),
  available:(s,p,c)=>c!=='!upgrade'||p.gold>=4&&p.level<5,
  operate(s,p,c){
    if(c==='!refit'){p.kind=(p.kind+1)%3;return message('Turret switched to '+guns[p.kind]);}
    if(!this.available(s,p,c))return fail('An upgrade costs 4 ore. Tower cap 5.');
    p.gold-=4;p.level++;
    return message(guns[p.kind]+' upgraded to '+p.level);
  },
  brief(s){
    const type=threat(s);
    return {scene:{hp:s.hp,waves:s.waves,last:s.last,type,coins:s.coins},
      stats:['Wave '+roundLabel(s),beasts[type],guns[type]+' counters'],
      board:{Keeps:comma(s.hp),Enemies:beasts[type],Counter:guns[type]},
      prompt:beasts[type]+' approaching. '+guns[type]+' towers pierce their armour. Build or attack?'};
  },
  hint:'!refit cycles Frost, Mortar, Sun. !upgrade costs 4 ore. !mill adds income, up to three. !watch doubles your tower. !march or !ambush spends 3 ore to send a monster to a neighbour. With less, you watch. Strongest keep after 16 waves wins.',
  resolve(s,o){
    const type=threat(s),def=zeros(4),purchases=zeros(4);
    const rows=order(4,t=>pair(o,t));
    const inbound=order(4,()=>4+Math.floor(s.round/3));
    for(const [t,army] of rows.entries()){
      if(!army.length){
        const bot={...cpu(t),level:1+Math.floor(s.round/4),kind:(s.seed+s.round+t)%3,gold:5};
        army.push({p:bot,cmd:['!watch','!march','!ambush','!watch'][(t+s.round)%4]});
      }
      for(const {p,cmd} of army){
        const route=cmd==='!march'?1:cmd==='!ambush'?-1:0;
        let shot=p.level+1+Number(type===p.kind)*3;
        if(cmd==='!mill'&&p.mills<3)p.mills++;
        else if(route&&p.gold>=3){
          p.gold-=3;
          const sent=3+p.level;
          inbound[(t+route+4)%4]+=sent/army.length;
          bonus(p,sent);
        }else shot*=2;
        def[t]+=shot/army.length;p.gold+=2+(p.mills||0);purchases[t]+=p.gold;
        bonus(p,shot);
      }
      purchases[t]=Math.floor(purchases[t]/army.length);
    }
    s.coins=purchases;s.waves=inbound.map(Math.round);
    s.last=inbound.map((n,i)=>clamp(Math.round(n-def[i]),0,5));
    s.hp=s.hp.map((hp,i)=>Math.max(0,hp-s.last[i]));
    for(const {p} of o)if(!s.last[p.team]){p.stops++;p.gold++;}
    if(s.round+1===s.limit)return verdict(s,s.hp.map((hp,t)=>hp*1000+purchases[t]),'Keep walls '+comma(s.hp));
    return result('Leaks '+comma(s.last)+' · clear defence earns 1 ore');
  }
};

const arms=['Pikes','Archers','Lancers'];
const hills=['Pass','Mill','Ford'];
const sky=['Clear','Rain','Tailwind'];
const weather=s=>(s.seed+Math.floor(s.round/2))%3;
const regiment={
  turns:15,
  moves:commands(['advance','Take ground'],['brace','Dig in'],['volley','Suppress charges'],['rest','Recover supply']),
  jobs:commands(['wheel','March right'],['muster','Change regiment']),
  initial:()=>({hills:[0,0,0],banners:[0,0],last:[0,0,0],supply:[0,0]}),
  build:(s,i)=>({team:faction(s,2),kind:Math.floor(i/2)%3,lane:Math.floor(i/2)%3,stamina:4,wins:0}),
  role:p=>arms[p.kind]+' captain',
  detail:(s,p)=>hills[p.lane]+' · '+p.stamina+' supply',
  panel:(s,p)=>({Banner:teams[p.team],Front:hills[p.lane],Supply:p.stamina+'/5',Honours:p.wins,Rank:p.level}),
  actor:(s,p)=>({fatigue:p.stamina===0}),
  operate(s,p,c){
    if(c==='!wheel'){p.lane=(p.lane+1)%3;return message('Advancing on the '+hills[p.lane]);}
    p.kind=(p.kind+1)%3;
    return message('Reformed as '+arms[p.kind]);
  },
  brief(s){
    const wind=weather(s),prize=(s.seed+s.round)%3;
    return {scene:{hills:s.hills,banners:s.banners,last:s.last,wind,prize},
      board:{Terrain:s.hills.map(mark).join(' / '),Banners:comma(s.banners),Weather:sky[wind]},
      stats:['Order '+roundLabel(s),'Flags '+comma(s.banners),sky[wind]],
      prompt:hills[prize]+' scores double. Hold a flag by reaching ±2 before the drum.'};
  },
  hint:'!wheel cycles Pass, Mill, Ford. The Mill recovers supply. A solo opponent marches on the double flag. !muster changes Pikes, Archers, Lancers. !brace holds against advances. !volley beats braces and needs dry weather. !advance breaks bow lines. !rest restores supply. Capture and hold flags to score.',
  resolve(s,o){
    duel(s,o,(s,i)=>['!brace','!volley','!advance','!rest'][(s.seed+i+s.round)%4]);
    for(const {p} of o)if(p.bot){p.stamina=4;p.lane=(s.round+s.seed)%3;}
    const fronts=[zeros(3),zeros(3)],supplies=zeros(2);
    const total=[pair(o,0).length,pair(o,1).length];
    for(const {p,cmd} of o){
      const enemy=o.filter(m=>m.p.team!==p.team&&m.p.lane===p.lane);
      const used=cmd==='!rest'||!p.stamina?'!rest':cmd;
      const counters={'!advance':'!volley','!brace':'!advance','!volley':'!brace'};
      const bonusType=['!brace','!volley','!advance'][p.kind]===used;
      const clash=enemy.filter(m=>m.cmd===counters[used]).length/Math.max(1,enemy.length);
      let n=used==='!rest'?1:3+Number(bonusType)*2+3*clash;
      if(used==='!volley')n+=weather(s)===1?-2:weather(s)===2?1:0;
      p.stamina=used==='!rest'?Math.min(5,p.stamina+3):p.stamina-1;
      if(s.hills[1]*(p.team?-1:1)>=2)p.stamina=Math.min(5,p.stamina+1);
      supplies[p.team]+=p.stamina;
      fronts[p.team][p.lane]+=n/total[p.team];
      bonus(p,Math.ceil(n));
    }
    s.supply=supplies.map((n,i)=>Math.round(n/total[i]));
    s.last=s.hills.map((_,i)=>Math.sign(Math.round((fronts[0][i]-fronts[1][i])*100)));
    s.hills=s.hills.map((v,i)=>clamp(v+s.last[i],-3,3));
    s.hills.forEach((v,i)=>{if(Math.abs(v)>=2)s.banners[Number(v<0)]+=1+Number(i===(s.seed+s.round)%3);});
    for(const {p} of o)if(!p.bot&&s.last[p.lane]===(p.team?-1:1)){
      p.wins++;p.level=1+Math.floor(p.wins/3);bonus(p,2);
    }
    if(s.round+1===s.limit)return verdict(s,s.banners,'Flags '+comma(s.banners));
    return result('Fronts '+s.hills.map(mark).join(' / ')+' · flags '+comma(s.banners));
  }
};

// Raid. Heat marks a dangerous handoff: the same tank cannot absorb two
// claws cheaply. Splits, stacks and curses demand alternate party formations.
const attacks=['Claw','Converge','Shatter','Hex'];
const raidTell=s=>({attack:(s.seed+s.round)%4,zone:(s.seed+s.round*2+Math.floor(s.round/4))%3});
const raid={
  turns:16,
  moves:commands(['strike','Cut armour'],['cover','Take aggro'],['mend','Restore wing'],['burst','Spend 3 focus']),
  jobs:commands(['stack','Move to marker'],['split','Leave marker']),
  initial:()=>({hp:78,shield:6,spirit:20,breaks:0,last:0,failed:false}),
  build:(s,i)=>({team:0,kind:i%3,lane:i%3,focus:1,life:7,heat:false,saves:0}),
  role:p=>['Vanguard','Oracle','Duelist'][p.kind],
  detail:(s,p)=>'Wing '+(p.lane+1)+' · '+p.life+' HP',
  panel:(s,p)=>({Wing:p.lane+1,Life:p.life+'/7',Focus:p.focus+'/5',Aggro:p.heat?'Swap':'Cool',Saves:p.saves}),
  actor:(s,p)=>({life:p.life,heat:p.heat}),
  operate(s,p,cmd){
    const zone=raidTell(s).zone;
    p.lane=cmd==='!stack'?zone:(zone+1+p.number%2)%3;
    return message('Repositioned · wing '+(p.lane+1));
  },
  brief(s){
    const {attack,zone}=raidTell(s);
    const instruction=['Cover the marked wing. Swap hot tanks.','Half of the party must stack on the rune.','Split away from the marker.','Mend on the marked wing to cleanse.'][attack];
    return {scene:{attack,zone,hp:s.hp,shield:s.shield,spirit:s.spirit,last:s.last,failed:s.failed},
      board:{Hydra:s.hp,Scales:s.shield,Spirit:s.spirit,Warning:attacks[attack],Wing:zone+1},
      stats:['Strike '+roundLabel(s),'Hydra '+s.hp,'Spirit '+s.spirit],prompt:attacks[attack]+' · wing '+(zone+1)+'. '+instruction};
  },
  hint:'!stack on the marker or !split away. One fresh !cover per five blocks Claw. Stack half on Converge, leave on Shatter, !mend per five on Hex. !strike for focus. !burst costs 3 or becomes a strike. A fall costs spirit. Break the scales before the hydra escapes.',
  resolve(s,o){
    const {attack,zone}=raidTell(s),n=o.length;
    const count=predicate=>o.filter(predicate).length;
    const marked=count(m=>m.p.lane===zone),needed=Math.ceil(n/5);
    const cover=count(m=>m.cmd==='!cover'&&m.p.lane===zone&&!m.p.heat);
    const cure=count(m=>m.cmd==='!mend'&&m.p.lane===zone);
    const ok=[cover>=needed,marked*2>=n,marked*4<=n,cure>=needed][attack];
    let raw=0;const medics=zeros(3);
    for(const {p,cmd} of o){
      let hit;
      if(cmd==='!cover'){
        const fresh=!p.heat;p.heat=true;
        hit=(fresh?4:1)+Number(p.kind===0)*2;
        p.focus+=2;
        if(!fresh)p.life-=2;
      }else{
        p.heat=false;
        if(cmd==='!mend'){
          medics[p.lane]+=p.kind===1?3:2;
          hit=3;p.focus+=2;
        }else if(cmd==='!burst'&&p.focus>=3){
          p.focus-=3;hit=12+Number(p.kind===2)*2;
        }else{
          hit=6+Number(p.kind===2);p.focus++;
        }
      }
      if(ok&&((attack===0&&cmd==='!cover')||(attack===3&&cmd==='!mend'))&&p.lane===zone){p.saves++;bonus(p,3);}
      p.focus=Math.min(5,p.focus);p.level=1+p.saves;
      bonus(p,hit);raw+=hit;
    }
    let fallen=0;
    for(const {p} of o){
      const heal=medics[p.lane]?Math.ceil(medics[p.lane]/Math.max(1,count(m=>m.p.lane===p.lane)/4)):0;
      const hurt=ok?Number(p.heat):p.lane===zone?4:2;
      p.life=Math.min(7,p.life+Math.min(4,heal)-hurt);
      if(p.life<=0){fallen++;p.focus=0;p.life=5;p.heat=false;}
    }
    s.spirit=Math.max(0,s.spirit-Number(!ok)-Number(fallen>0));
    const damage=Math.min(10,Math.round(raw/n));
    const blocked=Math.min(damage,s.shield);
    s.shield-=blocked;s.last=damage-blocked;s.failed=!ok;
    s.hp=Math.max(0,s.hp-s.last);
    if((s.round+1)%5===0&&s.hp){s.shield=4;s.breaks++;}
    if(!s.hp||!s.spirit||s.round+1>=s.limit)return result(!s.hp?'The hydra sinks beneath the citadel.':!s.spirit?'The raid scattered.':'The hydra escaped.',!s.hp&&!!s.spirit);
    return result((ok?'Mechanic cleared':'Spirit wounded')+' · scales −'+blocked+' · hydra −'+s.last);
  }
};

// Horde. Kill XP is personal. Pickups evolve a weapon only when enough
// ranks and the matching relic have been collected. Neighbouring districts
// can lend fire but there is no global weapon ballot.
const weapons=['Saw','Tesla','Comet'];
const monsters=['Vermin','Flock','Ogres'];
const swarm=(s,l)=>(s.seed+l+Math.floor(s.round/2))%3;
const horde={
  turns:18,seconds:22,
  moves:commands(['saw','Saw vs vermin'],['tesla','Arc vs flock'],['comet','Comet vs ogres'],['sweep','Collect relic']),
  jobs:commands(['dash','Next sector'],['orbit','Cover neighbour']),
  initial:()=>({hp:30,packs:[0,0,0,0],last:zeros(4),kills:0}),
  build:(s,i)=>({kind:i%3,lane:i%4,build:zeros(3),relics:zeros(3),kills:0,weapon:i%3}),
  role:p=>['Sawbones','Storm rider','Meteorist'][p.weapon],
  detail:(s,p)=>'Sector '+(p.lane+1)+' · '+p.kills+' kills',
  panel:(s,p)=>({Sector:p.lane+1,Defeats:p.kills,Ranks:comma(p.build),Relics:comma(p.relics),Threat:monsters[swarm(s,p.lane)]}),
  actor:(s,p)=>({weapon:p.weapon,evolved:p.build[p.weapon]>=3&&!!p.relics[p.weapon]}),
  operate(s,p,cmd){
    if(cmd==='!dash')p.lane=(p.lane+1)%4;
    return message(cmd==='!dash'?'Sector '+(p.lane+1)+' · '+monsters[swarm(s,p.lane)]:'Satellite shared with sector '+((p.lane+1)%4+1));
  },
  brief(s){
    const threats=order(4,i=>swarm(s,i)),elite=(s.round+1)%6===0;
    return {scene:{hp:s.hp,packs:s.packs,threats,last:s.last,elite,kills:s.kills},
      board:{Generator:s.hp+'/30',Hordes:comma(s.packs),Defeats:s.kills,Elite:elite?'Yes':'No'},
      stats:['Night '+roundLabel(s),'Hull '+s.hp,'Kills '+s.kills],
      prompt:(elite?'Elite surge. ':'')+'Match each sector. Sweep for the relic of your last weapon.'};
  },
  hint:'!saw cuts vermin, !tesla arcs through flocks, !comet crushes ogres. Each use adds a rank. !sweep stores the equipped relic. Rank 3 + relic evolves. !dash rotates clockwise. !orbit shares a quarter of every shot. Survive night 18.',
  resolve(s,o){
    const powers=zeros(4),seats=zeros(4);
    const elite=(s.round+1)%6===0;
    for(const {p,cmd} of o){
      const idx=['!saw','!tesla','!comet'].indexOf(cmd);
      if(idx<0)p.relics[p.weapon]=1;
      else{p.weapon=idx;p.build[idx]=Math.min(5,p.build[idx]+1);}
      const w=p.weapon,evolved=p.build[w]>=3&&p.relics[w];
      const power=idx<0?3:3+p.build[w]+Number(w===swarm(s,p.lane))*6+Number(evolved)*5;
      p.level=1+sum(p.build);p.kills+=power;s.kills+=power;bonus(p,power);
      seats[p.lane]++;
      const spill=field(s,p)==='!orbit'?power*.25:0;
      powers[p.lane]+=power-spill;powers[(p.lane+1)%4]+=spill;
    }
    let damage=0;
    for(let i=0;i<4;i++){
      const n=Math.max(1,seats[i]);
      const demand=7+Math.floor(s.round/3)+(elite?3:0);
      // Unoccupied districts are held by fixed drones in small rooms.
      const army=seats[i]?powers[i]/n:demand+powers[i];
      const growth=demand-army;
      s.packs[i]=clamp(Math.round(s.packs[i]+growth),0,10);
      s.last[i]=Math.round(army);
      if(s.packs[i]>=5){damage+=s.packs[i]>=9?3:1;s.packs[i]-=4;}
    }
    // A breach in the sole occupied sector has no neighbour to absorb it.
    damage=Math.min(3,damage*(seats.filter(Boolean).length===1?2:1));
    s.hp=Math.max(0,s.hp-damage);
    if(!s.hp||s.round+1===s.limit)return result(s.hp?'Dawn · '+s.kills+' creatures cleared':'The generator went dark',!!s.hp);
    return result('Pressure '+comma(s.packs)+' · hull −'+damage);
  }
};

// The arena is a timed bounty league, not an elimination queue. Respawns
// forfeit streak multipliers, but never remove a viewer from the next vote.
const jobs=['Duelist','Ranger','Warden'];
function contender(i,bot=false){
  return {number:bot?-i-1:0,bot,kind:i%3,life:16,lane:i%6,level:1,xp:0,kills:0,streak:0,glory:0,falls:0};
}
function combatants(s){
  return s.members.concat(s.bots.slice(0,Math.max(0,4-s.members.length)));
}
const arena={
  turns:16,seconds:22,
  moves:commands(['duel','Strike closest'],['snipe','Hunt bounty'],['ward','Guard and riposte'],['farm','Clear camp']),
  jobs:commands(['blink','Next district'],['rage','Trade HP for power']),
  initial:()=>({bots:order(4,i=>contender(i,true)),blows:[],last:''}),
  build:(s,i)=>{const p=contender(i);delete p.number;return p;},
  role:p=>jobs[p.kind],
  detail:(s,p)=>p.life+' HP · '+p.kills+' KOs',
  panel:(s,p)=>({District:p.lane+1,Life:p.life,Glory:p.glory,Kills:p.kills,Streak:p.streak,Level:p.level}),
  actor:(s,p)=>({life:p.life,kills:p.kills,streak:p.streak,glory:p.glory}),
  available:(s,p,c)=>c==='!blink'||p.life>2,
  operate(s,p,c){
    if(c==='!blink'){
      p.lane=(p.lane+1)%6;
      return message('Moved clockwise to '+(p.lane+1));
    }
    if(p.life<=2)return fail('You need at least 3 HP to trade blood for power.');
    p.life-=2;return message('Blood pact · +3 attack');
  },
  brief(s){
    const actors=combatants(s);
    const lead=first(actors,p=>p.glory);
    const storm=(s.round+s.seed)%6;
    return {scene:{bots:actors.filter(p=>p.bot),blows:s.blows,storm},
      board:{District:storm+1,Best:lead.glory,'Top bounty':max(actors.map(p=>p.streak))},
      stats:['Clash '+roundLabel(s),'Best '+lead.glory,'Storm · '+(storm+1)],
      prompt:'Avoid district '+(storm+1)+'. Knock out streak leaders for bounty glory.'};
  },
  hint:'!duel hits the closest rival. !snipe tracks the best streak. !ward blocks 6. !farm earns 3 XP. !blink steps clockwise. !rage trades 2 HP for +3 damage. KOs give 6 glory plus bounty. Falls reset streak, then you respawn.',
  resolve(s,o){
    const fighters=combatants(s),incoming=new Map(fighters.map(p=>[p,[]]));
    const moves=new Map(o.map(m=>[m.p,m.cmd]));
    for(const p of fighters)if(p.bot)moves.set(p,['!duel','!ward','!farm','!duel'][(s.round-p.number)%4]);
    const gap=(a,b)=>Math.min(Math.abs(a.lane-b.lane),6-Math.abs(a.lane-b.lane));
    s.blows=[];
    for(const [p,cmd] of moves){
      if(cmd==='!farm'){
        p.xp+=3;p.glory++;p.life=Math.min(16,p.life+2);bonus(p,1);continue;
      }
      const n=fighters.length,index=fighters.indexOf(p);
      const possible=order(n-1,i=>fighters[(index+1+(i+s.round)%(n-1))%n]);

      const victim=first(possible,x=>cmd==='!snipe'?x.streak*100+x.glory-gap(p,x):10-gap(p,x));
      const power=(cmd==='!duel'?5:cmd==='!ward'?2:4)+Math.min(3,p.streak)+p.level-1+
        Number(p.kind===0&&cmd==='!duel'||p.kind===1&&cmd==='!snipe')+Number(field(s,p)==='!rage')*3;
      incoming.get(victim).push({p,power});s.blows.push([p.number,victim.number]);
    }
    const fallen=[];
    for(const p of fighters){
      const blows=incoming.get(p);
      const shield=(moves.get(p)||'!ward')==='!ward'?6+Number(p.kind===2)*2:0;
      const storm=p.lane===(s.round+s.seed)%6?3:0;
      p.life=Math.max(0,p.life-Math.max(0,sum(blows.map(b=>b.power))-shield)-storm);
      if(!p.life)fallen.push({p,attacker:blows.length?first(blows,b=>b.power).p:null,bounty:p.streak});
    }
    for(const {p,attacker,bounty} of fallen){
      if(attacker){
        const earned=6+Math.min(6,bounty*2);
        attacker.glory+=earned;attacker.kills++;attacker.xp+=2;attacker.streak++;
        bonus(attacker,earned);
      }
      p.falls++;p.life=16;p.lane=(p.lane+3)%6;
    }
    for(const {p} of fallen)p.streak=0;
    for(const p of fighters){
      p.level=1+Math.min(4,Math.floor(p.xp/4));
      if(moves.has(p))bonus(p,1);
    }
    const high=max(fighters.map(p=>p.glory));
    const winners=fighters.filter(p=>p.glory===high);
    if(s.round+1===s.limit)return {people:winners.filter(p=>!p.bot).map(p=>p.key),note:'Bounty crown · '+high+' glory'};
    return result(fallen.length+' respawns · leading bounty '+high);
  }
};

const names=['Bastion','Hawk','Sage','Spark'];
const armour=[13,6,8,5],strike=[3,5,2,6];
const enemyRanks=s=>order(2+s.round,i=>(s.seed+i*5+s.round)%4);
function draft(counts){
  return counts.flatMap((count,kind)=>{
    const pieces=[];
    // Three matching stars merge automatically, freeing formation space.
    for(let stars=3;stars>0;stars--){
      const cost=3**(stars-1);
      while(count>=cost){
        const mult=[1,2.9,8.6][stars-1];
        pieces.push({kind,stars,hp:Math.round(armour[kind]*mult),power:Math.round(strike[kind]*mult)});
        count-=cost;
      }
    }
    return pieces;
  });
}
function hostiles(s){
  return enemyRanks(s).map((kind,i)=>({kind,stars:1,hp:armour[kind]+Number(i===0&&s.round%4===3)*10,
    power:strike[kind]+Number(s.round>=12)}));
}
function stageForces(s){
  const roster=draft(s.army);
  const counts=names.map((_,i)=>s.members.filter(p=>field(s,p)==='!equip'&&p.kind===i).length);
  const forge=counts.map(n=>Number(n>0)+Number(n>=5));
  for(const p of roster)p.power+=forge[p.kind];
  // A pair of matching troops unlocks its class trait. Diverse recruits
  // unlock a small universal bonus that survives a three-piece merger.
  const unity=Number(s.army.every(Boolean));
  for(const p of roster){
    p.hp+=2*unity+Number(s.army[0]>=2)*2;
    p.power+=Number(s.army[1]>=2);
  }
  return {roster,forge};
}
function battle(s){
  const {roster}=stageForces(s);
  const foes=hostiles(s),turns=[];
  const hp=team=>team.map(p=>Math.max(0,p.hp));
  const alive=team=>team.filter(p=>p.hp>0);
  for(let n=0;n<9&&alive(roster).length&&alive(foes).length;n++){
    const teams=[alive(roster),alive(foes)];
    const events=[];
    for(const [side,team] of teams.entries()){
      const other=teams[1-side];
      for(const p of team){
        const target=p.kind===3?other.at(-1):other[0];
        const power=p.power+(side===0&&s.army[3]>=2&&n===0?1:0);
        events.push({target,power});
        if(p.kind===2)events.push({target:team[0],power:-(side===0&&s.army[2]>=2?4:2)});
      }
    }
    for(const e of events)e.target.hp-=e.power;
    turns.push([hp(roster),hp(foes)]);
  }
  const left=sum(hp(roster)),right=sum(hp(foes));
  return {won:left>right,turns,left,right};
}
const battler={
  vote:true,turns:14,seconds:28,
  moves:commands(['bastion','Front tank'],['hawk','Ranged damage'],['sage','Heal front'],['spark','Strike rear']),
  jobs:commands(['equip','Forge class gear'],['study','Change guild']),
  initial:()=>({army:[1,0,0,0],wins:0,last:null}),
  build:(s,i)=>({kind:i%4,ore:2,forged:0}),
  role:p=>names[p.kind]+' smith',
  detail:(s,p)=>p.ore+' ore · '+p.forged+' crafted',
  panel:(s,p)=>({Guild:names[p.kind],Ore:p.ore,Equipped:p.forged,Rank:p.level}),
  available:(s,p,c)=>c!=='!equip'||p.ore>0,
  operate(s,p,c){
    if(c==='!study'){p.kind=(p.kind+1)%4;p.ore=Math.min(5,p.ore+2);return message('Guild · '+names[p.kind]);}
    if(!p.ore)return fail('Study another guild to refill ore.');
    p.ore--;p.forged++;p.level=1+Math.floor(p.forged/2);
    return message(names[p.kind]+' equipment ready');
  },
  brief(s){
    const {roster,forge}=stageForces(s),foes=hostiles(s);
    return {scene:{roster,forge,foes,army:s.army,wins:s.wins,last:s.last},
      board:{Victories:s.wins+'/8',Ranks:comma(s.army),Forge:comma(forge),'Next wave':foes.length},
      stats:['Draft '+roundLabel(s),'Wins '+s.wins+'/8','Hostiles '+foes.length],
      prompt:'Vote for one shared recruit. Three copies merge. Secure eight wins in fourteen drafts.'};
  },
  hint:'One team, one recruit each wave. !bastion front, !hawk damage, !sage heals, !spark hits the rear. Pairs activate traits. !equip spends guild ore for this fight. !study cycles classes and restores 2 ore. Win eight battles.',
  resolve(s,o,cmd){
    const pick=this.moves.findIndex(m=>m.cmd===cmd);
    s.army[pick]++;
    s.last=battle(s);
    if(s.last.won)s.wins++;
    for(const p of s.members)if(field(s,p)==='!equip'&&s.army[p.kind]>0)bonus(p,2+Number(s.last.won));
    if(s.round+1===s.limit)return result(s.wins>=8?'Guild champions · '+s.wins+' wins':'Draft lost · '+s.wins+' wins',s.wins>=8);
    return result(names[pick]+' recruited · '+(s.last.won?'win':'loss')+' · health '+s.last.left+' to '+s.last.right);
  }
};

import {rift} from './rift.mjs';
export const games=Object.fromEntries(Object.entries({aram,rift,doom,corners,regiment,raid,arena,horde,battler})
  .map(([id,rules])=>[id,id==='rift'?rules:create(id,rules)]));
