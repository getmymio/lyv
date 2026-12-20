// Each round resolves a batch of independent orders. Shared output is measured
// per active order, so absent chatters cannot inflate the next day's quota.
const seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i));
const sum=(xs,f=x=>x)=>xs.reduce((a,b)=>a+f(b),0);
const count=(xs,f)=>xs.filter(f).length;
const avg=(xs,f)=>sum(xs,f)/Math.max(1,xs.length);
const fmt=n=>String(Math.round(n*10)/10);
const at=(s,size,n=0)=>(s.seed+s.day-1+n)%size;
const opts=data=>data.map(([cmd,label])=>({cmd:'!'+cmd,label}));
const roleOf=(spec,u)=>spec.roles[u.role][1];
const orderRows=orders=>orders.map(o=>o.u);
const level=u=>1+Number(u.work>=4)+Number(u.work>=9)+Number(u.work>=13);
const award=(u,points,message)=>{u.reward+=points;u.report=message;};
const ratio=(n,m)=>fmt(n)+'/'+m;
function run(spec){
  const orders=opts(spec.orders),actions=opts(spec.roles);
  const fresh=(s,player)=>{
    const number=Number(player.key)||s.serial+1;
    return {number,work:0,role:(number-1)%2,career:0,picked:0,last:-1,report:'Ready',reward:0,...spec.unit(number,s)};
  };
  function join(s,player,ctx={}){
    if(!s.units.has(player.key)){
      const u=fresh(s,player);
      s.units.set(player.key,ctx.returning?{...ctx.returning,number:u.number}:u);
      s.serial++;
    }
    return s.units.get(player.key);
  }
  const who=(s,p)=>s.units.get(p.key)||fresh(s,p);
  const accepts=(s,cmd)=>!s.done&&actions.some(a=>a.cmd===cmd);
  return {
    individual:true,verbs:spec.orders.map(a=>a[0]),personalVerbs:spec.roles.map(a=>a[0]),
    interactions:actions.map(a=>a.cmd),
    create({random=Math.random,legacy={}}={}){
      return {units:new Map(),day:1,serial:0,seed:Math.floor(120*random()),victories:Number(legacy.victories)||0,...spec.start()};
    },
    join,checkout:(s,p)=>s.units.get(p.key),leave(s,key){s.units.delete(key);},
    validPersonal:accepts,
    personal(s,cmd,{player}){
      if(!accepts(s,cmd))return {error:'That role is unavailable.'};
      const u=join(s,player);
      if(u.picked===s.day)return {error:'You already chose your specialty for this turn.'};
      u.role=actions.findIndex(a=>a.cmd===cmd);u.picked=s.day;
      return {note:player.label+' · '+roleOf(spec,u)};
    },
    parse(s,text){return !s.done&&orders.some(a=>a.cmd===text)?text:null;},
    playerChoices(s,p,{choices,actions}){
      const u=who(s,p);
      return [...choices,...(u.picked===s.day?[]:actions)];
    },
    member(s,p){
      const u=who(s,p);
      return {role:roleOf(spec,u),level:level(u),detail:u.report};
    },
    view(s){
      const v=spec.board(s);
      const seats=[...s.units.values()].sort((a,b)=>a.number-b.number).map(u=>({...u,level:level(u)}));
      return {seconds:spec.seconds||25,choices:orders,actions,
        prompt:v.prompt,hint:spec.help,stats:[spec.time+' '+s.day+'/'+spec.limit,...v.stats],
        scene:{day:s.day,total:spec.limit,seats,...v.scene}};
    },
    stats(s,p){
      const u=who(s,p);
      const v=spec.board(s);
      return {personal:spec.panel(s,u),shared:{[spec.time]:s.day+'/'+spec.limit,...v.shared}};
    },
    act(s,cmd,{player,responses}={}){
      const rows=responses?.length?responses:[{player,cmd}];
      if(s.done||rows.some(r=>!r.player||!orders.some(a=>a.cmd===r.cmd)))return {error:'Choose a current order.'};
      const batch=rows.map(({player,cmd})=>{
        const u=join(s,player),op=orders.findIndex(a=>a.cmd===cmd);
        u.last=op;u.reward=0;u.work++;
        return {u,op,key:player.key};
      }).sort((a,b)=>a.u.number-b.u.number);
      const result=spec.resolve(s,orderRows(batch));
      const awards=batch.map(({key,u})=>{
        u.career+=u.reward;
        return {key,points:u.reward};
      });
      const points=sum(awards,a=>a.points);
      if(s.day<spec.limit){s.day++;return {points,awards,note:result.note};}
      s.done=true;
      const finish=spec.finish?.(s)||{end:result.win?'won':'lost'};
      const legacy={victories:s.victories+Number(finish.end==='won')};
      return {points,awards,note:result.note,legacy,...finish};
    }
  };
}

// Four tides per visitor. Only fully settled plots can supply missing habitat
// items. Plot owners decide whether their extra item stays local or travels.
const clues=['wood chips','cool shade','ripples','red seeds'];
const visitors=['Minnowhare','Birch pup','Plumwing','Mossfin'];
const regions=['Brook','Hill','Grove'];
const needs=(s,region)=>{
  const cycle=Math.floor((s.day-1)/4),start=(s.seed+region+cycle)%4;
  return [1,3,2].map(i=>(start+i)%4);
};
const pieces=['Log','Fern','Pool','Berry'];
const phase=(s,size)=>(s.day-1)%size;
const plotOf=(s,u)=>u.season===Math.floor((s.day-1)/4)?u.plot:[];
const habitat=run({
  time:'Tide',limit:12,
  orders:[['log','Hollow log'],['fern','Grow fern'],['pool','Dig pool'],['berry','Berry hedge']],
  roles:[['keeper','Keeper'],['guide','Guide']],
  help:'Place the three objects your district’s tracks describe. A fourth object pushes out the oldest. Each fourth tide keepers shelter one missing object locally, guides help another district. Settle two-thirds of plots over three migrations.',
  start:()=>({settled:0,book:[],last:[]}),
  unit:n=>({district:(n-1)%3,plot:[],season:0,guests:0,friend:''}),
  panel(s,u){
    return {Plot:regions[u.district],Objects:plotOf(s,u).map(a=>pieces[a]).join(' · ')||'Bare',
      Visitors:u.guests,Resident:u.friend||'Waiting'};
  },
  board(s){
    const reveal=Math.min(3,1+phase(s,4));
    const tracks=regions.map((_,i)=>needs(s,i).slice(0,reveal).map(n=>clues[n]));
    return {prompt:reveal===3?'Check all tracks before the fourth tide.':'Place today’s clue in your patch.',
      stats:['Settlement '+ratio(s.settled,2),'Visitors '+s.book.length],
      shared:{Settlement:ratio(s.settled,2),Species:s.book.length,Dusk:4-phase(s,4)},
      scene:{tracks,last:s.last,book:s.book}};
  },
  resolve(s,crew){
    const dusk=phase(s,4)===3,season=Math.floor((s.day-1)/4);
    for(const u of crew){
      u.plot=plotOf(s,u).filter(n=>n!==u.last).concat(u.last).slice(-3);
      u.season=season;
      const recipe=needs(s,u.district);
      u.missing=recipe.filter(a=>!u.plot.includes(a));
      award(u,recipe.includes(u.last)?2:0,pieces[u.last]+' · '+(3-u.missing.length)+' fit');
    }
    if(!dusk)return {note:sum(crew,u=>3-u.missing.length)+' matching objects · dusk in '+(3-phase(s,4))};
    const hosts=crew.filter(u=>!u.missing.length);
    for(const host of hosts){
      const target=crew.find(u=>u.missing.length===1&&(host.role?host.district!==u.district:host.district===u.district)&&host.plot.includes(u.missing[0]));
      if(target){
        target.plot=needs(s,target.district);
        target.missing=[];
        award(host,3,'Shelter shared');
      }
    }
    let settled=0;
    for(const u of crew){
      if(u.missing.length){u.report='Missing '+pieces[u.missing[0]];continue;}
      settled++;u.guests++;
      u.friend=visitors[(s.seed+u.district+season)%4];
      if(!s.book.includes(u.friend))s.book.push(u.friend);
      award(u,5,'Resident · '+u.friend);
    }
    s.settled+=settled/crew.length;
    s.last=regions.map((_,i)=>count(crew,u=>u.district===i&&!u.missing.length));
    return {note:settled+'/'+crew.length+' patches welcomed a visitor',win:s.settled>=2-1e-8};
  }
});

const addresses=['Quay','Square','Loft'];
const packets=['Rug','Lamp','Kite'];
const letters=['Cold floorboards','Reading by moonlight','Picnic in the wind'];
const mail=(s,i)=>((s.seed+Math.floor((s.day-1)/2))%3+i)%3;
const post=run({
  time:'Run',limit:15,
  orders:[['quay','Harbour'],['square','Bandstand'],['loft','Roof garden'],['depot','Recharge & sort']],
  roles:[['cycle','Cyclist'],['ferry','Boat courier']],
  help:'A rug warms the floor, a lamp helps readers and a kite wants wind. Each good delivery gives your next parcel. Cyclists cross town for 1 charge. Boats ride free at the quay but pay 2 elsewhere. At the depot recharge and read the next address. Reach 9 deliveries per route.',
  start:()=>({delivered:0,trust:[0,0,0],festival:[false,false,false]}),
  unit:n=>({bag:(n-1)%3,battery:4,delivered:0,streak:0,address:3}),
  panel:(s,u)=>({Parcel:packets[u.bag],Charge:u.battery,Delivered:u.delivered,Streak:u.streak,
    'Matching house':u.last===3?addresses.find((_,i)=>mail(s,i)===u.bag):'Read the clues'}),
  board(s){
    const wishes=addresses.map((_,j)=>letters[mail(s,j)]);
    return {prompt:'Match your parcel to a door. Invitations reduce the fare for everyone.',
      stats:['Mail '+ratio(s.delivered,9),'Parties '+count(s.festival,Boolean)+'/3'],
      shared:{Deliveries:ratio(s.delivered,9),Parties:count(s.festival,Boolean),Quay:wishes[0],Square:wishes[1],Loft:wishes[2]},
      scene:{wishes,trust:s.trust,festival:s.festival}};
  },
  resolve(s,crew){
    const visits=[0,0,0];
    for(const u of crew){
      const door=u.last;
      const cost=door===3?0:Math.max(0,(u.role?(door===0?0:2):1)-Number(s.festival[door]));
      if(door===3||u.battery<cost){
        u.address=3;u.battery=4+level(u);award(u,1,'Sorted · '+packets[u.bag]);continue;
      }
      u.address=door;u.battery-=cost;
      if(u.bag!==mail(s,door)){u.streak=0;award(u,0,'Returned · '+packets[u.bag]);continue;}
      u.delivered++;u.streak++;visits[door]++;
      u.bag=(u.bag+1+(door===2?1:0))%3;
      award(u,3+Math.min(3,u.streak),'Next · '+packets[u.bag]);
    }
    s.delivered+=sum(visits)/crew.length;
    visits.forEach((v,i)=>{s.trust[i]+=v/crew.length;if(s.trust[i]>=1.75)s.festival[i]=true;});
    return {note:sum(visits)+' gifts · '+count(s.festival,Boolean)+' street parties',win:s.delivered>=9-1e-8};
  }
});

const siege=s=>phase(s,4)===3;
const threatened=s=>(s.seed+Math.floor((s.day-1)/4))%2;
const gates=['East','West'];
const cart=run({
  time:'Bell',limit:16,seconds:28,
  orders:[['reap','Load cart'],['east','East gate'],['west','West gate'],['patrol','Guard convoy']],
  roles:[['miller','Miller'],['warden','Warden']],
  help:'Every four bells feed the keep 4, 5, 6 then 7 sacks per cart. Reap 3, then take a gate. The exposed road grants 2 bonus sacks if patrol strength reaches 25%, otherwise loses 2. Millers reap one more. Wardens patrol twice as well. Survive 3 sieges.',
  start:()=>({grain:0,sieges:0,guard:0,delivered:[0,0]}),
  unit:n=>({load:1+(n%2),haul:0,escort:0,road:-1}),
  panel:(s,u)=>({Sacks:u.load,Delivered:u.haul,Patrols:u.escort,Capacity:4+level(u)}),
  board(s){
    const threat=threatened(s);
    return {prompt:gates[threat]+' exposed · '+(siege(s)?'Raid tonight!':'Raid in '+(3-phase(s,4))+' bells'),
      stats:['Reserve '+ratio(s.grain,4+Math.floor((s.day-1)/4)),'Survived '+ratio(s.sieges,3)],
      shared:{Reserve:ratio(s.grain,4+Math.floor((s.day-1)/4)),Exposed:gates[threat],Watch:fmt(s.guard*100)+'%',Survived:s.sieges},
      scene:{grain:s.grain,guard:s.guard,threat,delivered:s.delivered,sieges:s.sieges,raid:siege(s)}};
  },
  resolve(s,crew){
    s.guard+=avg(crew,u=>u.last===3?u.role+1:0);
    const covered=s.guard>=.25,loads=[0,0];
    for(const u of crew){
      u.road=u.last-1;
      if(!u.last){
        u.load=Math.min(4+level(u),u.load+4-u.role);award(u,1,'Loaded '+u.load);continue;
      }
      if(u.last===3){u.escort++;award(u,covered?4:2,'Patrol ×'+(1+u.role));continue;}
      const cargo=u.load?Math.max(0,u.load+(u.road===threatened(s)?(covered?2:-2):0)):0;
      loads[u.road]+=cargo;u.haul+=cargo;u.load=0;
      award(u,cargo,gates[u.road]+' · '+cargo+' sacks');
    }
    s.grain+=sum(loads)/crew.length;s.delivered=loads;
    let note=sum(loads)+' sacks · '+(covered?'Escorted':'Patrol needed');
    if(siege(s)){
      const need=4+Math.floor((s.day-1)/4),fed=s.grain>=need-1e-8;
      if(fed)s.sieges++;
      s.grain=Math.max(0,s.grain-need);s.guard=0;
      note=(fed?'Keep fed':'Raid lost')+' · '+s.sieges+' sieges survived';
    }
    return {note,win:s.sieges>=3};
  }
});

const mist=s=>Math.floor((s.day-1)/4);
const lift=run({
  time:'Watch',limit:16,seconds:24,
  orders:[['drop','Descend & board'],['crank','Rise two'],['ladder','Scout one'],['light','Refuel beacons']],
  roles:[['rigger','Rigger'],['pilot','Pilot']],
  help:'Drop to collect passengers. Crank up two floors for 1 oil or climb one by ladder to recruit a scout. At floor 6 your cabin empties. Light refuels you and powers other lifts. Riggers board 3, pilots skip a floor on the last stretch. Save 9 each before fog closes.',
  start:()=>({safe:0,signal:false}),
  unit:n=>({floor:6,oil:3,load:0,saved:0,scout:0}),
  panel:(s,u)=>({'Branch':u.floor,Passengers:u.load,Oil:u.oil,Rescued:u.saved,Scouts:u.scout}),
  board(s){
    return {prompt:'Fog reaches branch '+mist(s)+' · '+(s.signal?'Free climb this watch':'Light together to power the next climb.'),
      stats:['Safe '+ratio(s.safe,9),'Fog '+mist(s)+'/4'],
      shared:{Safe:ratio(s.safe,9),Mist:mist(s),Beacon:s.signal?'Lit':'Dark'},
      scene:{safe:s.safe,fog:mist(s),signal:s.signal}};
  },
  resolve(s,crew){
    let lit=0,saved=0;
    for(const u of crew){
      if(u.floor<=mist(s)){u.floor=mist(s)+1;u.load=Math.max(0,u.load-1);}
      if(!u.last){u.floor=mist(s)+1;u.load=3-u.role;award(u,1,u.load+' boarded');}
      if(u.last===1){
        if(u.oil||s.signal){
          if(!s.signal)u.oil--;
          u.floor+=u.role&&u.floor>=3?3:2;award(u,1,'Hauling');
        }else{u.oil++;award(u,0,'Dry · found one oil');}
      }
      if(u.last===2){
        if(u.floor<6){u.floor++;u.scout++;u.load=Math.min(4,u.load+1);award(u,1,'Scout aboard');}
        else{u.oil++;award(u,1,'Scouted oil');}
      }
      if(u.last===3){u.oil=3+level(u);lit++;award(u,3,'Beacon lit');}
      if(u.floor>=6){
        u.floor=6;saved+=u.load;u.saved+=u.load;
        if(u.load)award(u,3*u.load,'Safe · '+u.load);
        u.load=0;
      }
    }
    s.safe+=saved/crew.length;
    s.signal=lit>=crew.length*.2;
    return {note:saved+' reached the canopy · '+(s.signal?'Beacon charged':'No free climb'),win:s.safe>=9-1e-8};
  }
});

// Orchard apprentices learn the last demonstrated task. Fruit moves through
// actual per-orchard queues, including when another grower covers a bottleneck.
const chores=['Pick','Grade','Pack'];
const fruit=['Peach','Pear','Plum'];
function perform(u,i,n){
  if(i<0)return 0;
  const moved=Math.min(n,u.bins[i]);
  u.bins[i]-=moved;u.bins[i+1]+=moved;
  return moved;
}
const orchard=run({
  time:'Shift',limit:15,
  orders:[['pick','Pick fruit'],['grade','Sort by size'],['pack','Box fruit'],['teach','Teach last job']],
  roles:[['grower','Grower'],['coach','Coach']],
  help:'Pick → grade → pack. Teach your last job so a helper repeats it each shift. Growers pick twice. Coaches train helpers to do two tasks and lend spare labour to neighbours. Fruit ripens every five shifts. Ship 8 boxes each.',
  start:()=>({shipped:0,loans:0}),
  unit:n=>({crop:(n-1)%3,bins:[4,0,0,0],helper:-1,demo:-1,taught:0,loans:0}),
  panel:(s,u)=>({Tree:u.bins[0],Picked:u.bins[1],Graded:u.bins[2],Packed:u.bins[3],
    Apprentice:u.helper===-1?'Show a task':chores[u.helper]}),
  board(s){
    return {prompt:'Next market · '+fruit[at(s,3)]+' pays a bonus. Demonstrate a job before teaching.',
      stats:['Boxes '+ratio(s.shipped,8),'Loans '+s.loans],
      shared:{Boxes:ratio(s.shipped,8),Market:fruit[at(s,3)],Loans:s.loans},
      scene:{market:at(s,3),shipped:s.shipped,loans:s.loans}};
  },
  resolve(s,crew){
    const pending=[];
    let packed=0;
    for(const u of crew){
      if(phase(s,5)===0&&s.day>1)u.bins[0]+=4;
      const before=u.bins[3];
      if(u.last===3){
        u.helper=u.demo<0?0:u.demo;
        u.taught++;
        award(u,1,'Learned '+chores[u.helper]);
      }else{
        u.demo=u.last;
        const n=perform(u,u.demo,u.demo===0&&!u.role?2:1+Number(level(u)>2));
        award(u,n,chores[u.demo]+' ×'+n);
        const cap=1+Number(!!u.role);
        const auto=perform(u,u.helper,cap);
        if(u.helper>=0&&u.role&&auto<cap)pending.push(u);
        u.reward+=auto;
      }
      packed+=u.bins[3]-before;
      if(u.crop===at(s,3))u.reward+=2*(u.bins[3]-before);
    }
    for(const teacher of pending){
      const i=teacher.helper;
      const learner=crew.find(u=>u!==teacher&&u.bins[i]>0);
      if(!learner)continue;
      perform(learner,i,1);
      if(i===2)packed++;
      s.loans++;teacher.loans++;teacher.reward+=2;learner.reward++;
    }
    s.shipped+=packed/crew.length;
    return {note:packed+' boxes · '+s.loans+' jobs shared',win:s.shipped>=8-1e-8};
  }
});

const hazards=['Arrows','Venom','Darkness'];
const gear=['Shield','Tonic','Torch'];
const cave=(s,k=0)=>(s.seed+Math.floor((s.day-1+k)/2))%3;
const purse=s=>5+at(s,3);
function returns(s,crew){
  let relics=0;
  for(const u of crew){
    if(!u.trip||u.trip.due>s.day)continue;
    const trip=u.trip;
    u.cash+=trip.gold;
    u.relics+=trip.relics;
    relics+=trip.relics;
    u.reward+=trip.relics*3;
    u.trip=null;
  }
  return relics;
}
const merchant=run({
  time:'Market',limit:16,seconds:27,
  orders:[['forge','Shield · 2g'],['brew','Tonic · 2g'],['wick','Torch · 2g'],['venture','Equip party']],
  roles:[['cash','Shopkeeper'],['loan','Patron']],
  help:'Shield beats arrows, tonic cures venom, torch lights darkness. Venture sends matching stock. Cash asks 6 for one relic. Loan pays 4 for two relics a turn later. At 4 relics craft double. Shops share spare gear for 1 coin. Recover 9 relics each.',
  start:()=>({recovered:0,guild:0}),
  unit:n=>({stock:[0,0,0],cash:8,relics:0,trip:null,sold:0}),
  panel:(s,u)=>({Gold:u.cash,Relics:u.relics,'Shield / tonic / torch':u.stock.join(' / '),
    Bench:u.relics>=4?'Double batch':'Single',Due:u.trip?'Market '+u.trip.due:'No loan'}),
  board(s){
    return {prompt:'Counter '+hazards[cave(s)]+' · purse '+purse(s)+'g. Next '+hazards[cave(s,1)]+'.',
      stats:['Relics '+ratio(s.recovered,9),'Vault '+s.guild+'/3'],
      shared:{Cave:hazards[cave(s)],Purse:purse(s),Next:hazards[cave(s,1)],Relics:ratio(s.recovered,9),Vault:s.guild},
      scene:{cave:cave(s),next:cave(s,1),purse:purse(s),recovered:s.recovered,guild:s.guild}};
  },
  resolve(s,crew){
    let recovered=returns(s,crew),sold=0;
    for(const u of crew){
      const i=u.last;
      if(i<3){
        if(u.cash<2){u.cash+=2;award(u,0,'Guild credit +2');continue;}
        u.cash-=2;u.stock[i]+=1+Number(u.relics>=4);
        award(u,1,gear[i]+' stocked');continue;
      }
      const target=cave(s);
      if(!u.role&&purse(s)+Number(s.guild>=2)<6){award(u,0,'Buyer short');continue;}
      if(!u.stock[target]){
        const shop=crew.find(other=>!other.role&&other.stock[target]>1);
        if(!shop||!u.cash){u.cash++;award(u,0,'Need '+gear[target]);continue;}
        u.cash--;shop.cash++;shop.stock[target]--;u.stock[target]++;shop.reward+=3;
      }
      sold++;u.sold++;u.stock[target]--;
      if(u.role){
        u.trip={gold:4,relics:2,due:s.day+1};
        award(u,2,'Loan · returns next');
      }else{
        u.cash+=6;u.relics++;recovered++;
        award(u,6,'Sold · +6 gold');
      }
    }
    const previous=s.guild;
    s.recovered+=recovered/crew.length;
    s.guild=Math.min(3,Math.floor((s.recovered+1e-8)/3));
    if(s.guild>previous)for(const u of s.units.values())u.cash+=2;
    return {note:sold+' parties equipped · '+recovered+' relics returned',win:s.recovered>=9-1e-8};
  }
});

const services=['Boiler','Kitchen','Clinic','Workshop'];
const stations=['Pine Gap','Glass Bay','High Pass','Rivergate','Sunrise'];
const destination=s=>Math.floor((s.day-1)/3);
const request=s=>1+((s.seed+destination(s))%3);
const train=run({
  time:'Mile',limit:15,seconds:26,
  orders:[['stoke','Raise steam'],['cook','Kitchen'],['treat','Clinic'],['weld','Workshop']],
  roles:[['couple','Coupler'],['insulate','Insulator']],
  help:'Stoke to charge a carriage. Run the requested service twice per active car every 3 miles. Couplers supply a dry neighbour before work. Insulators save steam on the last mile. Make 4 of 5 stops.',
  start:()=>({stamps:0,service:0,links:0,visited:[]}),
  unit:n=>({heat:1,car:0,jobs:0,links:0,combo:0}),
  panel:(s,u)=>({Steam:u.heat,Car:services[u.car],Services:u.jobs,Connections:u.links,Streak:u.combo}),
  board(s){
    const station=stations[destination(s)];
    return {prompt:station+' needs '+services[request(s)]+' · '+(3-phase(s,3))+' miles to go.',
      stats:['Service '+ratio(s.service,2),'Stops '+ratio(s.stamps,4)],
      shared:{Station:station,Request:services[request(s)],Steam:ratio(s.service,2),Stops:s.stamps,Connections:s.links},
      scene:{request:request(s),station,service:s.service,visited:s.visited,stamps:s.stamps}};
  },
  resolve(s,crew){
    const mile=phase(s,3),need=request(s);
    for(const u of crew){
      u.car=u.last;u.pipe=false;
      if(!u.car){
        u.heat=Math.min(7,u.heat+3+Number(level(u)>1));
        award(u,1,'Steam · '+u.heat);
      }
    }
    let production=0;
    for(const [i,u] of crew.entries()){
      if(!u.car)continue;
      const free=u.role&&mile===2;
      if(!free&&!u.heat){
        const supplier=[crew[i-1],crew[i+1]].find(p=>p&&!p.role&&p.heat>Number(!!p.car));
        if(supplier){
          supplier.heat--;supplier.links++;supplier.reward+=3;s.links++;
          u.heat++;u.pipe=true;
        }
      }
      if(!u.heat&&!free){u.combo=0;u.heat++;award(u,0,'Dry · reserve +1');continue;}
      if(!free)u.heat--;
      if(u.car===need){
        u.combo++;u.jobs++;
        production+=u.pipe?1.5:1;
        award(u,2+Math.min(3,u.combo),services[u.car]+' online');
      }else{
        u.combo=0;u.heat=Math.min(7,u.heat+2);
        award(u,1,'Converted to steam');
      }
    }
    s.service+=production/crew.length;
    let note=fmt(production)+' service units · '+s.links+' steam links';
    if(mile===2){
      const ok=s.service>=2-1e-8;
      if(ok)s.stamps++;
      s.visited.push(ok);
      note=stations[destination(s)]+' · '+(ok?'stamp earned':'missed connection');
      if(s.day<15)s.service=0;
    }
    return {note,win:s.stamps>=4};
  }
});

const forest=['Quiet','Beetles','Swarm','Quiet','Beetles','Quiet'];
const danger=s=>forest[at(s,6)];
const trails=run({
  time:'Trail',limit:16,
  orders:[['moss','Safe food'],['stump','Rich food'],['guard','Fight beetles'],['hatch','Grow squad']],
  roles:[['carrier','Carrier'],['soldier','Soldier']],
  help:'Moss returns now, stump returns next turn. A marked path adds food. Guards protect 3 stump squads against beetles or 1 against swarms. Soldiers guard twice, carriers bring extra moss. Spend 4 food to hatch a worker. Bank 49 food each.',
  start:()=>({bank:0,marks:[0,0],defended:0}),
  unit:n=>({food:2,workers:1,haul:0,carry:0,escorts:0}),
  panel:(s,u)=>({Pantry:u.food,Workers:u.workers,Returning:u.carry,Haul:u.haul,Escorts:u.escorts}),
  board(s){
    return {prompt:danger(s)+' · '+(s.marks[1]>s.marks[0]?'Strong stump scent.':'Moss path clear.')+' Next '+forest[at(s,6,1)]+'.',
      stats:['Bank '+ratio(s.bank,49),'Escorted '+s.defended],
      shared:{Patrol:danger(s),Bank:ratio(s.bank,49),Moss:s.marks[0],Stump:s.marks[1],Escorted:s.defended},
      scene:{danger:danger(s),marks:s.marks,bank:s.bank,protected:s.defended}};
  },
  resolve(s,crew){
    const threat=danger(s),guards=sum(crew,u=>u.last===2?1+u.role:0);
    let safe=threat==='Quiet'?Infinity:guards*(threat==='Beetles'?3:1);
    const deliveries=[0,0];
    // Rotate priority on every departure so a low seat cannot take every escort.
    const offset=s.day%crew.length;
    for(const u of crew.slice(offset).concat(crew.slice(0,offset))){
      let n=u.carry;u.carry=0;
      if(!u.last){
        n+=1+u.workers-u.role+Number(s.marks[0]>=2);deliveries[0]++;
        award(u,1,'Moss harvest');
      }else if(u.last===1){
        deliveries[1]++;
        if(safe>0){
          safe--;
          u.carry=4+u.workers+Number(s.marks[1]>=2);
          if(threat!=='Quiet')s.defended++;
          award(u,1,'Carrying '+u.carry);
        }else award(u,0,'Beetles stole haul');
      }else if(u.last===2){
        u.escorts++;n++;
        award(u,threat==='Quiet'?1:5,'Escorting');
      }else if(u.food>=4&&u.workers<4){
        u.food-=4;u.workers++;
        award(u,3,'Hatched · '+u.workers);
      }else{n++;award(u,0,'Nursery gathered 1');}
      u.food+=n;u.haul+=n;u.reward+=n;
      s.bank+=n/crew.length;
    }
    s.marks=s.marks.map((m,i)=>Math.max(0,Math.min(3,m+(deliveries[i]>=crew.length*.25?1:-1))));
    return {note:'Moss '+deliveries[0]+' · Stump '+deliveries[1]+' · Guard '+guards,win:s.bank>=49-1e-8};
  }
});

const dishes=['Taco','Boba','Pie'];
const demand=s=>[0,1,2].map(i=>[5,3,2][at(s,3,i)]);
const price=u=>u.role?6:4;
// Seat-independent demand allocation. An unserved ticket recirculates while
// there is still a matching truck with stock. Equal bids rotate through days.
function serve(crew,menu,diners,day){
  const open=crew.filter(u=>u.last===menu&&u.stock>0);
  if(!open.length)return 0;
  const offset=day%open.length;
  let served=0;
  while(served<diners){
    let best=null,bid=Infinity;
    for(let i=0;i<open.length;i++){
      const u=open[(i+offset)%open.length];
      if(u.sales>=Math.min(u.stock,u.capacity))continue;
      const weight=(u.role?1:1.8)*(1+.1*Math.min(4,u.fans));
      const q=(u.sales+1)/weight;
      if(q<bid){bid=q;best=u;}
    }
    if(!best)break;
    best.sales++;served++;
  }
  return served;
}
function truck(){return {stock:18,capacity:8,fans:0,money:0,sales:0,total:0,upgrades:0};}
const food=run({
  time:'Rush',limit:12,seconds:23,
  orders:[['taco','Serve tacos'],['boba','Brew boba'],['pie','Slice pies'],['shop','Restock & tune']],
  roles:[['deal','Value chef'],['lux','Premium chef']],
  help:'Win on profit after 12 rushes. The value menu earns $2 per dish and draws 80% more demand. Premium earns $4. Keep serving to win regulars, or shop for stock and a bigger kitchen. Solo faces a rival truck.',
  start:()=>({rival:{...truck(),number:0},walked:0,tickets:[0,0,0],solo:true}),
  unit:truck,
  panel:(s,u)=>({Stock:u.stock,Capacity:u.capacity,Price:'$'+price(u),Profit:'$'+u.money,Regulars:u.fans}),
  board(s){
    const weights=demand(s);
    return {prompt:'Demand per truck · '+weights.map((n,i)=>dishes[i]+' '+n).join(' · '),
      stats:['Top $'+Math.max(0,...[...s.units.values()].map(u=>u.money)),'Walked '+s.walked],
      shared:{Tacos:weights[0],Boba:weights[1],Pies:weights[2],Unserved:s.walked,...(s.solo?{Rival:'$'+s.rival.money}:{})},
      scene:{demand:weights,walked:s.walked,tickets:s.tickets,rival:s.solo?{...s.rival}:null}};
  },
  resolve(s,crew){
    const weights=demand(s);
    s.solo=s.units.size===1;
    const fleet=crew.slice();
    if(s.solo){
      const r=s.rival;r.reward=0;r.role=s.day%3?0:1;
      r.last=r.stock<4?3:weights.indexOf(5);fleet.push(r);
    }
    for(const u of fleet)u.sales=0;
    s.tickets=weights.map((n,i)=>serve(fleet,i,n*fleet.length,s.day));
    s.walked=sum(weights)*fleet.length-sum(s.tickets);
    for(const u of fleet){
      if(u.last===3){
        u.upgrades++;u.capacity=Math.min(14,u.capacity+2);u.stock=18+u.upgrades*3;
        u.fans=Math.max(0,u.fans-1);award(u,0,'Restocked · '+u.stock);continue;
      }
      u.stock-=u.sales;u.total+=u.sales;
      const margin=(price(u)-2)*u.sales;
      u.money+=margin;
      u.fans=Math.max(0,Math.min(5,u.fans+(u.sales>=4?1:-1)));
      award(u,margin,dishes[u.last]+' ×'+u.sales+' · $'+margin);
    }
    return {note:sum(s.tickets)+' orders · '+s.walked+' walked away'};
  },
  finish(s){
    const best=Math.max(...[...s.units.values()].map(u=>u.money));
    const winners=[...s.units].filter(([,u])=>u.money===best).map(([key])=>key);
    if(s.solo&&best<=s.rival.money)return {end:best===s.rival.money?'draw':'lost',winners:[]};
    return {end:winners.length===s.units.size&&winners.length>1?'draw':'won',winners};
  }
});
export const games={habitat,post,cart,lift,orchard,merchant,train,trails,food};
