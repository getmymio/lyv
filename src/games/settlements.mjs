import {farm as farmSimulator} from './farm.mjs';
import {village as forestVillage} from './village.mjs';

// A round closes only after an order. Every submitted order runs, and personal
// decisions stay on that person's property until they change its configuration.
const pair=(a,b)=>a+'/'+b;
const limit=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const sum=(list,f)=>list.reduce((total,p)=>total+f(p),0);
const safe=n=>Number.isSafeInteger(n)&&n>=0&&n<=1e8?n:0;
const choice=([cmd,label])=>({cmd:'!'+cmd,label});
const people=s=>Array.from(s.people.values());
const field=(s,k)=>s.people.get(k);
// Project the final contract from actual orders, so a quiet audience never
// creates demand. At settlement this is the exact work-weighted target.
const goal=s=>Math.ceil((s.turn?s.demand/s.turn:Math.max(1,s.people.size))*s.rounds*s.rate/100);
const progress=s=>pair(s.output,goal(s));
const won=s=>s.output>=goal(s);
function make(rule){
  const choices=rule.orders.map(choice),actions=rule.settings.map(choice);
  const interactions=actions.map(a=>a.cmd);
  const modes=rule.settings.map(q=>q[1]);
  function add(s,p){
    if(!s.people.has(p.key)){
      const index=s.index++;
      s.people.set(p.key,{...rule.start(index,s),mode:index%2,points:0,last:-1,visits:0,rank:1,pulse:0,feedback:'Ready'});
    }
    return field(s,p.key);
  }
  function display(s,p){
    return {role:rule.roles[p.last<0?p.mode:p.last],level:p.rank,detail:rule.detail(p,s)};
  }
  return {
    individual:true,verbs:rule.orders.map(q=>q[0]),personalVerbs:rule.settings.map(q=>q[0]),interactions,
    create({legacy={},random=Math.random}={}){
      const season=safe(legacy.expeditions);
      return {people:new Map(),index:0,turn:0,rounds:rule.rounds,season,
        phase:(Math.floor(random()*12)+season)%12,world:rule.world(),rate:rule.rate,
        output:0,demand:0,ended:false,summary:rule.intro};
    },
    join:add,leave(s,key){s.people.delete(key);},
    member(s,p){return display(s,add(s,p));},
    playerChoices(s,p,v){return s.ended?[]:[...v.choices,...v.actions];},
    validPersonal(s,cmd){return !s.ended&&interactions.includes(cmd);},
    personal(s,cmd,{player}){
      const mode=interactions.indexOf(cmd);
      if(mode<0||s.ended)return {error:'Choose an available setting.'};
      const p=add(s,player);
      p.mode=mode;
      return {points:0,note:player.label+' · '+modes[mode]+' · '+rule.explain[mode]};
    },
    view(s){
      const phase=rule.forecast(s);
      const data=rule.report(s);
      return {seconds:rule.seconds,choices:s.ended?[]:choices,actions:s.ended?[]:actions,
        stats:['Round '+pair(Math.min(s.rounds,s.turn+1),s.rounds),rule.unit+' '+progress(s),data[0]],
        hint:rule.hint,prompt:s.ended?s.summary:phase+' · '+rule.objective,
        scene:{world:{...s.world},turn:s.turn,rounds:s.rounds,phase:s.phase,weather:phase,output:s.output,
          target:goal(s),report:data,summary:s.summary,assets:people(s).map(p=>({...p}))}};
    },
    stats(s,player){
      const p=add(s,player);
      return {personal:{Setting:modes[p.mode],...rule.profile(p,s)},
        shared:{[rule.unit]:progress(s),Round:pair(Math.min(s.turn+1,s.rounds),s.rounds),...rule.town(s)}};
    },
    act(s,cmd,ctx){
      if(interactions.includes(cmd))return this.personal(s,cmd,ctx);
      if(s.ended)return {error:'Expedition closed.'};
      const batch=ctx.responses?.length?ctx.responses:[{player:ctx.player,cmd}];
      if(batch.some(o=>!o.player||!choices.some(c=>c.cmd===o.cmd)))return {error:'Pick one of the four orders.'};
      const orders=new Map(batch.map(o=>[o.player.key,choices.findIndex(c=>c.cmd===o.cmd)]));
      for(const o of batch)add(s,o.player);
      const active=[];
      for(const [key,p] of s.people){
        p.pulse=0;
        if(!orders.has(key))continue;
        p.last=orders.get(key);p.visits++;
        active.push(p);
      }
      const n=active.length;
      s.demand+=n;
      const gain=(p,pts,msg)=>{
        p.pulse+=pts;
        p.feedback=msg;
      };
      s.summary=rule.tick(s,active,n,gain);
      const awards=[];
      for(const [key,p] of s.people)if(orders.has(key)){
        p.points+=p.pulse;
        awards.push({key,points:p.pulse});
      }
      s.turn++;
      s.ended=s.turn>=s.rounds;
      const result={awards,note:s.summary,points:Math.round(sum(active,p=>p.pulse)/n)};
      if(s.ended){
        const success=won(s)&&(!rule.win||rule.win(s));
        result.end=success?'won':'lost';
        result.note=(success?rule.success:rule.failure)+' · '+rule.unit+' '+progress(s);
        s.summary=result.note;
        result.legacy={expeditions:s.season+1,clear:success};
      }
      return result;
    }
  };
}

const weather=['Dry wind','Showers','Clear','Market day'];
const farm=make({
  rounds:16,seconds:24,unit:'Crates',rate:53,intro:'Open a roadside produce market.',
  objective:'Ship 9 crates per 16 orders',success:'Market charter granted',failure:'Produce order short',
  orders:[['sow','Plant seed'],['water','Irrigate'],['mulch','Compost row'],['reap','Pack & sell']],
  settings:[['grain','Grain'],['fruit','Orchard']],explain:['Fast 2-stage crop','Slower 3-stage harvest'],
  roles:['Grower','Irrigator','Composter','Harvester'],
  hint:'!grain or !fruit selects your next crop. !sow, !water for +2, then !reap at maturity. Showers and irrigation neighbours help. Mulch raises quality. Orchard fruit and market days pay extra.',
  world:()=>({stock:0,irrigated:0}),start:()=>({crop:-1,growth:0,quality:0,crates:0,cycles:0}),
  detail:p=>p.crop<0?'Empty · '+p.crates+' packed':(p.crop?'Fruit ':'Grain ')+pair(p.growth,p.crop+2)+' · Q'+p.quality,
  forecast:s=>weather[(s.turn+s.phase)%4],
  profile:p=>({Harvests:p.cycles,Crates:p.crates,Soil:p.quality,Field:p.crop<0?'Empty':pair(p.growth,p.crop+2)}),
  report:s=>[s.world.stock+' ripe',s.world.irrigated+' irrigators'],
  town:s=>({Ripe:s.world.stock,Weather:weather[(s.phase+s.turn)%4]}),
  tick(s,a,n,gain){
    const day=(s.phase+s.turn)%4,before=s.output;
    s.world.irrigated=a.filter(p=>p.last===1).length;
    for(const [i,p] of a.entries()){
      const neighbour=n>1&&a[(i+n-1)%n].last===1;
      if(p.last===0){
        if(p.crop<0){p.crop=p.mode;p.growth=0;gain(p,1,'Sown');}
        else {p.quality=Math.min(2,p.quality+1);gain(p,1,'Interplanted');}
      }else if(p.last===1){
        if(p.crop>=0)p.growth+=2;
        else p.quality=Math.max(p.quality,1);
        gain(p,1+Number(n>1),'Canal opened');
      }else if(p.last===2){
        p.quality=Math.min(2,p.quality+1);
        if(p.crop>=0)p.growth++;
        gain(p,1,'Soil enriched');
      }else if(p.crop>=0&&p.growth>=p.crop+2){
        const yieldSize=2+p.crop*2+p.quality+Number(day===3)+Number(p.rank>=3);
        p.cycles++;p.crates+=yieldSize;s.output+=yieldSize;
        p.rank=Math.min(4,1+Math.floor(p.cycles/2));
        p.crop=-1;p.growth=p.quality=0;gain(p,yieldSize,'Packed '+yieldSize);
      }else gain(p,0,'Not ripe');
      if(p.crop>=0)p.growth=Math.min(p.crop+2,p.growth+Number(day===1)+Number(neighbour&&day!==0));
    }
    s.world.stock=a.filter(p=>p.crop>=0&&p.growth===p.crop+2).length;
    return (s.output-before)+' crates packed · '+s.world.stock+' fields ready';
  }
});

const guest=p=>p.want?'Honey pie':'Mint tea';
const tavern=make({
  rounds:15,seconds:22,unit:'Tips',rate:145,intro:'The valley fair has filled the inn.',
  objective:'Serve your table before patience runs out',success:'The inn earns a rosette',failure:'Too few happy guests',
  orders:[['brew','Make tea'],['bake','Make pie'],['serve','Serve guest'],['music','Play music']],
  settings:[['counter','Counter'],['salon','Salon']],explain:['One serving per guest','Two servings, double tips'],
  roles:['Brewer','Baker','Innkeeper','Bard'],
  hint:'Guests want tea or pie. !brew or !bake makes two. !serve uses one at the counter or two in the salon. Spare dishes rescue other tables. !music restores patience for neighbours.',
  world:()=>({served:0,left:0,music:0}),start:(i,s)=>({want:(i+s.phase)%2,tea:0,pie:0,time:4,tips:0,served:0}),
  detail:p=>guest(p)+' · '+p.time+' left',
  forecast:s=>s.turn%4===3?'Fair rush · bonus tips':'Brew or bake for your table',
  profile:p=>({Guest:guest(p),Pantry:p.tea+' tea · '+p.pie+' pie',Patience:p.time,Tips:p.tips}),
  report:s=>[s.world.served+' served',s.world.left+' walked out'],
  town:s=>({Guests:s.world.served,Departures:s.world.left,Musicians:s.world.music}),
  tick(s,a,n,gain){
    const rush=s.turn%4===3;
    const shelf={tea:[],pie:[]};
    s.world.music=0;
    for(const p of a){
      if(p.last<2){
        const dish=p.last?'pie':'tea';
        p[dish]=Math.min(6,p[dish]+2+Number(p.rank>2));
        gain(p,1,'Made '+dish);
        if(p[dish]>2){p[dish]--;shelf[dish].push(p);}
      }
      if(p.last===3){s.world.music++;gain(p,1,'Music playing');}
    }
    const sold=s.world.served;
    for(const [i,p] of a.entries()){
      if(p.last===3||a[(i+n-1)%n].last===3)p.time=Math.min(5,p.time+2);
      if(p.last===2){
        const dish=p.want?'pie':'tea',need=1+p.mode;
        while(p[dish]<need&&shelf[dish].length){
          const donor=shelf[dish].pop();p[dish]++;gain(donor,2,'Shared '+dish);
        }
        if(p[dish]>=need){
          const tips=need*3+Number(rush)+Number(p.time>=3);
          p[dish]-=need;p.tips+=tips;p.served++;p.rank=Math.min(4,1+Math.floor(p.served/2));
          p.want=1-p.want;p.time=4;s.output+=tips;s.world.served++;
          gain(p,tips,'Tips +'+tips);continue;
        }
        gain(p,0,'Need '+need+' '+dish);
      }
      if(--p.time<=0){p.time=4;p.want=1-p.want;s.world.left++;}
    }
    for(const dish of ['tea','pie'])for(const p of shelf[dish])p[dish]++;
    return (s.world.served-sold)+' guests served · '+s.world.music+' musicians';
  }
});

const aquarium=make({
  rounds:14,seconds:24,unit:'Juveniles',rate:36,intro:'Recover the coral nursery.',
  objective:'Raise and release healthy schools',success:'Reef repopulated',failure:'Reef nursery stalled',
  orders:[['kelp','Grow feed'],['filter','Clean water'],['feed','Raise fish'],['release','Open nursery']],
  settings:[['goby','Goby'],['angel','Angelfish']],explain:['Hardy, two offspring','Delicate, four offspring'],
  roles:['Reef gardener','Filter keeper','Aquarist','Diver'],
  hint:'!feed uses one kelp, adding growth and waste. !filter cleans everyone’s water. !release at growth 2. Angelfish need clear water. A release upgrades your nursery.',
  world:()=>({waste:0,clean:0}),start:()=>({food:2,growth:0,spawn:0,school:0}),
  detail:p=>pair(p.growth,2)+' grown · '+p.food+' kelp',
  forecast:s=>(s.turn+s.phase)%4===3?'High tide · natural flush':'Slack water',
  profile:p=>({Kelp:p.food,Growth:pair(p.growth,2),Released:p.spawn,Clutches:p.school}),
  report:s=>['Waste '+s.world.waste+'%',s.world.clean+' filters'],
  town:s=>({Waste:s.world.waste+'%',Filters:s.world.clean}),
  tick(s,a,n,gain){
    const w=s.world,before=s.output;
    w.clean=a.filter(p=>p.last===1).length;
    w.waste=limit(w.waste+Math.round(sum(a,p=>p.last===2&&p.food?20:p.last===1?-65:0)/n)-((s.turn+s.phase)%4===3?24:0),0,100);
    for(const p of a){
      if(p.last===0){p.food=Math.min(8,p.food+3);gain(p,1,'Fresh kelp');}
      else if(p.last===1)gain(p,2,'Water filtered');
      else if(p.last===2&&p.food&&p.growth<2){
        p.food--;p.growth++;gain(p,2,'Fed');
      }else if(p.last===3&&p.growth===2&&w.waste<=(p.mode?45:80)){
        const babies=2+p.mode*2+Number(p.rank>=3);
        p.spawn+=babies;p.growth=0;p.school++;p.rank=Math.min(4,p.school+1);
        s.output+=babies;gain(p,babies,'Released '+babies);
      }else gain(p,0,p.last===3?'Check growth and water':'Need food or space');
    }
    return (s.output-before)+' released · '+w.waste+'% waste';
  }
});

const ports=['Opal','Lime','Ember'];
const goods=['Spice','Iron'];
const prices=[[2,4],[6,2],[4,6]];
const sea=(s,i)=>ports[(s.phase+s.turn+i)%3];
function price(s,port,item){
  return Math.max(1,prices[port][item]+Number(ports[port]===sea(s,item))-s.world.glut[port*2+item]);
}
const trade=make({
  rounds:15,seconds:25,unit:'Profit',rate:115,intro:'Build a trading guild across the three bays.',
  objective:'Sail clockwise. Earn 18 silver per full voyage season',success:'Merchant charter signed',failure:'Guild contract missed',
  orders:[['buy','Fill hold'],['sail','Next port'],['sell','Sell cargo'],['refit','Expand hold']],
  settings:[['spice','Spice'],['iron','Iron']],explain:['Cheap at Opal, dear at Lime','Cheap at Lime, dear at Ember'],
  roles:['Merchant','Captain','Broker','Shipwright'],
  hint:'!buy at Opal for spice or Lime for iron. !sail then !sell for profit. Crowded sales depress next prices. !refit costs 5 silver. Empty captains can work for passage.',
  world:()=>({glut:[0,0,0,0,0,0],busiest:-1}),start:i=>({port:i%3,cash:12,cargo:-1,units:0,basis:0,profit:0,trips:0}),
  detail:p=>ports[p.port]+' · '+(p.cargo<0?'Empty':p.units+' '+goods[p.cargo])+' · $'+p.cash,
  forecast:s=>'Spice wanted at '+sea(s,0),
  profile:(p,s)=>({Dock:ports[p.port],Prices:'Spice '+price(s,p.port,0)+' · Iron '+price(s,p.port,1),Hold:pair(p.units,p.rank+1),Profit:p.profit}),
  report:s=>ports.map((p,i)=>p+' '+price(s,i,0)+' / '+price(s,i,1)),
  town:s=>Object.fromEntries(ports.map((q,i)=>[q,'Spice '+price(s,i,0)+' · Iron '+price(s,i,1)])),
  tick(s,a,n,gain){
    const sold=[0,0,0,0,0,0],before=s.output;
    for(const p of a){
      const order=p.last,cost=price(s,p.port,p.mode);
      if(order===0&&!p.units&&p.cash>=cost){
        p.units=Math.min(p.rank+1,Math.floor(p.cash/cost));p.cargo=p.mode;
        p.basis=p.units*cost;p.cash-=p.basis;
        gain(p,1,p.units+' '+goods[p.mode]+' loaded');
      }else if(order===1){
        p.port=(p.port+1)%3;
        if(!p.units)p.cash+=2;
        gain(p,1,'Docked at '+ports[p.port]);
      }else if(order===2&&p.units){
        const revenue=p.units*price(s,p.port,p.cargo),delta=revenue-p.basis;
        sold[p.port*2+p.cargo]+=p.units;p.cash+=revenue;p.profit+=delta;s.output+=delta;
        p.trips++;p.units=p.basis=0;p.cargo=-1;gain(p,Math.max(0,delta),'Margin '+delta);
      }else if(order===3&&p.cash>=5&&p.rank<4){
        p.rank++;p.cash-=5;gain(p,2,'Hold enlarged');
      }else gain(p,0,'Check hold and silver');
    }
    s.world.glut=sold.map(q=>Math.min(2,Math.floor(q*2/n)));
    s.world.busiest=sold.some(Boolean)?Math.floor(sold.indexOf(Math.max(...sold))/2):-1;
    return 'Guild margin '+(s.output-before)+' · '+sum(sold,q=>q)+' units sold';
  }
});

const rainfall=[1,0,0,2,3,0];
const rain=s=>rainfall[(s.phase+s.turn)%rainfall.length];
const water=make({
  rounds:14,seconds:25,unit:'House days',rate:221,intro:'Extend gravity-fed canals down the terraces.',
  objective:'Supply 31 house days per district',success:'The hillside is watered',failure:'Too many dry streets',
  orders:[['well','Pump +4'],['canal','Extend capacity'],['settle','Build a home'],['send','Share surplus']],
  settings:[['basin','Cistern'],['spill','Overflow']],explain:['Store rain for your houses','Send spare flow to dry homes'],
  roles:['Spring keeper','Stone mason','Builder','Water carrier'],
  hint:'Each home drinks one daily, including the starting home. !well adds 4, !settle adds a home. !canal expands storage and collects more rain. !send shares 3. Overflow mode routes spare water every turn.',
  world:()=>({shared:0,dry:0,river:0}),start:()=>({tank:3,homes:1,served:0,drought:0,poured:0}),
  detail:p=>'Tank '+pair(p.tank,p.rank*2+3)+' · '+p.homes+' homes',
  forecast:s=>'Rain '+rain(s)+' then '+rain({...s,turn:s.turn+1}),
  profile:p=>({Homes:p.homes,Water:p.tank,Served:p.served,Shared:p.poured}),
  report:s=>['Canal '+s.world.river,s.world.dry+' dry homes'],
  town:s=>({Reservoir:s.world.river,Deliveries:s.world.shared,Dry:s.world.dry}),
  tick(s,a,n,gain){
    const w=s.world;w.dry=0;w.shared=0;
    const before=s.output;
    for(const p of a){
      if(p.last===1)p.rank=Math.min(4,p.rank+1);
      if(p.last===2)p.homes=Math.min(4,p.homes+1);
      p.tank+=rain(s)*(p.rank>=3?2:1)+(p.last===0?4:0);
      const cap=3+p.rank*2;
      const send=p.last===3?Math.min(3,p.tank):p.mode?Math.max(0,p.tank-p.homes-1):0;
      p.poured+=send;w.river+=send;p.tank=Math.min(cap,p.tank-send);
      gain(p,send,'Sent '+send);
    }
    // Receive one unit per pass in a rotating order, independent of message latency.
    for(let pass=0;pass<4&&w.river;pass++)for(let i=0;i<n&&w.river;i++){
      const p=a[(s.turn+i)%n];
      if(p.tank<p.homes){p.tank++;w.river--;w.shared++;}
    }
    w.river=Math.min(2*n,w.river);
    for(const p of a){
      const served=Math.min(p.tank,p.homes);
      p.tank-=served;p.served+=served;s.output+=served;
      w.dry+=p.homes-served;
      p.drought=served===p.homes?0:p.drought+1;
      if(p.drought>=2&&p.homes>1){p.homes--;p.drought=0;}
      gain(p,served,served+' houses supplied');
    }
    return (s.output-before)+' supplied · '+w.shared+' shared · '+w.dry+' dry';
  }
});

const winter=[1,1,2,1,2,3,1,1,2,2,3,1,2,3,3];
const chill=s=>winter[Math.min(14,s.turn)];
const village=make({
  rounds:15,seconds:24,unit:'Safe nights',rate:86,intro:'Keep the hill village alive until the thaw.',
  objective:'Keep 13 of 15 nights fed and warm',success:'Spring reached the pass',failure:'The pass was abandoned',
  orders:[['fell','Cut timber'],['hunt','Stock food'],['stoke','Heat village'],['insulate','Line walls']],
  settings:[['cabin','Cabin'],['depot','Depot']],explain:['Keep your firewood','Donate surplus wood for the generator'],
  roles:['Woodcutter','Hunter','Stoker','Carpenter'],
  hint:'!fell gains 6 logs. !hunt supplies 5 meals. !insulate spends 2 logs to reduce cold. !stoke converts up to 3 logs to double communal heat. Food and fuel are spent every night.',
  world:()=>({boiler:0,heated:0,cold:0}),start:()=>({food:3,wood:4,happy:0,ice:0,heat:0}),
  detail:p=>p.wood+' logs · '+p.food+' meals · '+p.ice+' frost',
  forecast:s=>'Cold '+chill(s)+' · Tomorrow '+chill({...s,turn:s.turn+1}),
  profile:p=>({Meals:p.food,Wood:p.wood,Insulation:p.rank-1,Safe:p.happy}),
  report:s=>['Fire '+s.world.boiler,s.world.cold+' unheated'],
  town:s=>({Cold:chill(s),Boiler:s.world.boiler,'Cold cabins':s.world.cold}),
  tick(s,a,n,gain){
    const w=s.world,before=s.output;
    for(const p of a){
      if(p.last===0)p.wood+=6;
      if(p.last===1)p.food+=5;
      if(p.last===3&&p.wood>=2&&p.rank<3){p.wood-=2;p.rank++;}
      if(p.last===2){
        const burn=Math.min(p.wood,3);
        w.boiler+=2*burn;p.wood-=burn;
        gain(p,burn,'Fire tended');
      }
      if(p.mode&&p.wood>3){w.boiler+=p.wood-3;p.wood=3;}
      p.heat=Math.max(1,chill(s)+1-p.rank);
    }
    const priority=a.slice().sort((a,b)=>(a.wood-a.heat)-(b.wood-b.heat));
    w.cold=0;
    for(const p of priority){
      const warmth=Math.min(p.heat,w.boiler),cost=p.heat-warmth;w.boiler-=warmth;
      const warm=cost<=p.wood;w.cold+=Number(!warm);
      p.wood=Math.max(0,p.wood-cost);
      if(warm&&p.food>0){s.output++;p.happy++;p.ice=Math.max(0,p.ice-1);gain(p,2,'Cabin safe');}
      else {p.ice++;gain(p,0,warm?'Hungry':'Frozen');}
      p.food=Math.max(0,p.food-1);
    }
    w.boiler=Math.min(w.boiler,n*4);
    return (s.output-before)+' safe tonight · '+w.boiler+' heat saved';
  }
});

const metro=make({
  rounds:15,seconds:25,unit:'Paydays',rate:315,intro:'Build a working night-time rail network.',
  objective:'Create 48 paydays per district',success:'The night train pays its way',failure:'Too few commuters',
  orders:[['homes','Flats +2'],['shops','Jobs +2'],['rail','Stations +1'],['power','Grid +5']],
  settings:[['local','Local'],['express','Express']],explain:['Two jobs per tower','Three jobs but extra load'],
  roles:['Architect','Employer','Dispatcher','Grid engineer'],
  hint:'Power and rail are shared. Local jobs fill first. Rail pairs other workers with spare jobs. Below 65% power shuts down payroll. Express adds jobs at higher power cost.',
  world:()=>({capacity:0,load:0,intercity:0,grid:100}),
  start:()=>({homes:1,jobs:0,rail:0,power:2,pay:0,commute:0}),
  detail:p=>p.homes+' flats · '+p.jobs+' jobs · '+p.power+' MW',
  forecast:s=>s.turn%5===4?'Peak load · 2 extra MW':'Normal demand',
  profile:p=>({Residents:p.homes,Jobs:p.jobs,Tracks:p.rail,Paydays:p.pay}),
  report:s=>[s.world.grid+'% powered',s.world.intercity+' on rail'],
  town:s=>({Grid:pair(s.world.capacity,s.world.load),Trains:s.world.intercity,Power:s.world.grid+'%'}),
  tick(s,a,n,gain){
    const w=s.world,before=s.output;
    for(const p of a){
      if(p.last===0)p.homes+=2;
      if(p.last===1)p.jobs+=2+p.mode;
      if(p.last===2)p.rail++;
      if(p.last===3)p.power+=5;
      p.rank=1+Math.min(4,Math.floor((p.homes+p.jobs+2*p.rail)/5));
    }
    w.capacity=sum(a,p=>p.power);
    w.load=sum(a,p=>p.homes+p.jobs+Number(s.turn%5===4)*2);
    w.grid=Math.min(100,Math.floor(w.capacity*100/w.load));
    let trains=Math.min(sum(a,p=>p.rail*3),sum(a,p=>Math.max(0,p.jobs-p.homes)));
    w.intercity=0;
    for(let i=0;i<n;i++){
      const p=a[(i+s.turn)%n],local=Math.min(p.homes,p.jobs);
      p.commute=Math.min(p.homes-local,trains);
      trains-=p.commute;w.intercity+=p.commute;
      const payroll=w.grid<65?0:Math.floor((local+p.commute)*w.grid/100);
      p.pay+=payroll;s.output+=payroll;
      gain(p,payroll+Number(p.last>=2),payroll+' paid');
    }
    return (s.output-before)+' paid · '+w.grid+'% grid · '+w.intercity+' rail trips';
  }
});

const gods=['Tide','Flame','Harvest'];
const patron=s=>(Math.floor(s.turn/4)+s.phase)%3;
const temple=make({
  rounds:16,seconds:25,unit:'Pilgrims',rate:150,intro:'The four processions are approaching.',
  objective:'Welcome 24 pilgrims per sanctuary',success:'The pantheon welcomes spring',failure:'The procession passed by',
  orders:[['quarry','Stone +4'],['raise','Build shrine'],['offer','Give incense'],['feast','Attract visitors']],
  settings:[['marble','Marble'],['bronze','Bronze']],explain:['Cheaper to build','Raises double incense'],
  roles:['Quarrier','Mason','Priest','Festival host'],
  hint:'A procession arrives every fourth turn. !raise costs 2 marble or 3 bronze. !offer earns favour. !feast spends 1 favour to invite guests. Collectively offer once per sanctuary for a festival blessing.',
  world:()=>({incense:0,shrines:0,blessings:0,visits:0}),start:()=>({rock:2,shrines:0,favour:1,guests:0,queue:0,patron:-1}),
  detail:p=>p.rock+' stone · '+p.favour+' favour · '+p.queue+' guests',
  forecast:s=>gods[patron(s)]+' procession in '+(4-s.turn%4),
  profile:p=>({Stone:p.rock,Shrines:p.shrines,Favour:p.favour,Guests:p.guests}),
  report:s=>[s.world.incense+' incense',s.world.blessings+' blessings'],
  town:s=>({Patron:gods[patron(s)],Shrines:s.world.shrines,Blessings:s.world.blessings}),
  tick(s,a,n,gain){
    const w=s.world,god=patron(s);
    for(const p of a){
      if(p.last===0){p.rock+=4+Number(god===1);gain(p,1,'Quarried');}
      else if(p.last===1&&p.rock>=2+p.mode&&p.shrines<4){
        p.rock-=2+p.mode;p.rank=1+(++p.shrines);p.patron=god;gain(p,2,'Shrine raised');
      }else if(p.last===2){p.favour+=2;w.incense+=1+p.mode;gain(p,1+p.mode,'Incense lit');}
      else if(p.last===3&&p.favour){p.favour--;p.queue+=2+Number(god===2);gain(p,2,'Guests invited');}
      else gain(p,0,'Check stone and favour');
    }
    w.shrines=sum(a,p=>p.shrines);
    if(s.turn%4!==3)return w.shrines+' shrines · '+w.incense+' incense';
    const blessed=w.incense>=n;
    w.blessings+=Number(blessed);w.incense=Math.max(0,w.incense-n);
    const before=s.output;
    for(const p of a){
      const count=p.shrines?Math.min(3*p.shrines,p.queue+p.shrines)+Number(blessed)*2+
        Number(p.patron===god)+Number(god===0):0;
      s.output+=count;p.guests+=count;p.queue=0;
      gain(p,count,count+' pilgrims');
    }
    return gods[god]+' procession · '+(s.output-before)+' pilgrims'+(blessed?' · Blessed':'');
  }
});

const air=make({
  rounds:15,seconds:23,unit:'Crew shifts',rate:164,intro:'Each shaft must provide oxygen at a safe temperature.',
  objective:'Sustain 25 crew shifts per shaft',success:'The underground habitat is stable',failure:'Life support rationed',
  orders:[['split','Air +6 · Heat +4'],['cool','Cool radiator'],['vent','Share oxygen'],['expand','Add bunk']],
  settings:[['duct','Duct'],['sink','Heat sink']],explain:['Move excess air to the pipe','Trap two heat but lose two air'],
  roles:['Gas technician','Coolant engineer','Vent operator','Excavator'],
  hint:'Every bunk consumes 1 oxygen. Stay at ≤6 heat. !split makes air. !cool sheds 6 heat and cools a neighbour. !vent sends 4 air to short shafts. !expand adds a bunk up to four. Duct sends overflow.',
  world:()=>({reserve:0,hot:0,demand:0}),start:()=>({oxygen:4,heat:1,bunks:1,lives:0,trips:0,circuit:0}),
  detail:p=>p.oxygen+' O₂ · '+p.heat+' heat · '+p.bunks+' bunks',
  forecast:s=>(s.turn+s.phase)%5===4?'Magma pulse · Heat +2':'Normal geothermal load',
  profile:p=>({Oxygen:p.oxygen,Heat:p.heat,Bunks:p.bunks,Shifts:p.lives}),
  report:s=>[s.world.reserve+' pipe O₂',s.world.hot+' hot shafts'],
  town:s=>({Oxygen:s.world.reserve,Overheated:s.world.hot,Demand:s.world.demand}),
  tick(s,a,n,gain){
    const w=s.world,before=s.output;
    w.hot=0;
    for(const [i,p] of a.entries()){
      const cooled=n>1&&a[(i+n-1)%n].last===1;
      const heatPulse=(s.turn+s.phase)%5===4?2:0;
      if(p.last===0){p.oxygen+=6-2*p.mode;p.heat+=4-2*p.mode;}
      else if(p.last===1)p.heat-=6;
      else if(p.last===3&&p.bunks<4){p.bunks++;p.rank=p.bunks;}
      p.heat=limit(p.heat+heatPulse-Number(cooled)*2-Number(p.last!==0),0,12);
      const send=p.last===2?Math.min(4,p.oxygen):p.mode?0:Math.max(0,p.oxygen-6);
      w.reserve+=send;p.oxygen=Math.min(9,p.oxygen-send);p.circuit=send;
      if(send)gain(p,1,'Air shared');
    }
    w.demand=sum(a,p=>p.bunks);
    for(let pass=0;pass<4&&w.reserve;pass++)for(let i=0;i<n&&w.reserve;i++){
      const p=a[(s.turn+i)%n];
      if(p.heat<=6&&p.oxygen<p.bunks){p.oxygen++;w.reserve--;}
    }
    w.reserve=Math.min(5*n,w.reserve);
    for(const p of a){
      if(p.heat>6){p.trips++;w.hot++;gain(p,0,'Heat trip');continue;}
      const lives=Math.min(p.oxygen,p.bunks);
      p.oxygen-=lives;p.lives+=lives;s.output+=lives;
      gain(p,lives,lives+' bunks awake');
    }
    return (s.output-before)+' crew shifts · '+w.hot+' heat trips';
  }
});

const skies=['Dew','Storm','Dust','Sun','Showers'];
const sky=s=>skies[(s.phase+s.turn)%5];
const chaser=make({
  rounds:16,seconds:27,unit:'Water',rate:49,intro:'The walking village follows the rain belt.',
  objective:'Collect water and reach the valley at mile 12',success:'The walking town reached safe pasture',failure:'The dry foothills won',
  orders:[['stride','Drive ahead'],['forage','Gather grass'],['feed','Feed the beast'],['weave','Widen nets']],
  settings:[['net','Rain net'],['pasture','Pasture']],explain:['Catch rain on your roof','Grow hay in the dry weather'],
  roles:['Trail guide','Ranger','Beast keeper','Weaver'],
  hint:'!stride advances up to 3 miles as more guides pull together. Each mile costs 1 energy. !feed spends hay to restore energy. !weave widens your roof nets. Rain falls automatically. Pastures grow hay in sun. At one feeding per player, trust grants extra energy in dust.',
  world:()=>({mile:0,energy:6,trust:0,pull:0,hunger:0}),start:()=>({hay:1,water:0,sails:1,fed:0}),
  detail:p=>p.hay+' hay · '+p.sails+' nets · '+p.water+' water',
  forecast:s=>sky(s)+' then '+sky({...s,turn:s.turn+1}),
  profile:p=>({Hay:p.hay,Nets:p.sails,Feedings:p.fed,Water:p.water}),
  report:s=>[pair(s.world.mile,12)+' miles',pair(s.world.energy,9)+' energy'],
  town:s=>({Miles:pair(s.world.mile,12),Energy:s.world.energy,Trust:s.world.trust}),
  win:s=>s.world.mile>=12,
  tick(s,a,n,gain){
    const day=sky(s),w=s.world,was=s.output;
    let pull=0,snacks=0;
    for(const p of a){
      if(day==='Sun'&&p.mode)p.hay++;
      if(p.last===0){pull++;gain(p,1,'Guiding');}
      if(p.last===1){p.hay+=p.mode?4:2;gain(p,1,'Foraged');}
      if(p.last===2&&p.hay){p.hay--;p.fed++;snacks++;gain(p,2,'Fed the grazer');}
      if(p.last===3&&p.sails<4){p.rank=++p.sails;gain(p,1,'Net widened');}
      const water=p.mode?0:day==='Storm'?p.sails+1:day==='Showers'?p.sails:day==='Dew'?1:0;
      s.output+=water;p.water+=water;
      if(water)gain(p,water,'Caught '+water);
    }
    w.trust+=snacks;
    w.energy=Math.min(9,w.energy+Math.ceil(snacks*5/n)+Number(w.trust>=n&&day==='Dust'));
    const distance=Math.min(w.energy,Math.floor((w.pull+pull*3)/n),12-w.mile);
    w.pull=(w.pull+pull*3)%n;
    w.energy-=distance;w.mile+=distance;
    if(!pull)w.energy=Math.min(9,w.energy+1);
    w.hunger=w.energy===0?w.hunger+1:0;
    return 'Mile '+w.mile+' · '+(s.output-was)+' water · Energy '+w.energy;
  }
});
// Keep the simultaneous settlement rules available for archived seasons.
// Rehearsals and broadcasts share the live farm and winter simulations.
export const games={farm,tavern,aquarium,trade,water,village,metro,temple,air,chaser};
export const activeSettlements={...games,farm:farmSimulator,village:forestVillage};
