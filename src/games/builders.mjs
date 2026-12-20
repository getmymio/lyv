// District campaigns. Workers own their skills, the town keeps only improvements.
const pick=(cmd,label)=>({cmd:'!'+cmd,label});
const one=(random,list)=>list[Math.floor(random()*list.length)];
const person=(s,p)=>s.people.get(p.key);
const join=(s,p)=>{
  if(!person(s,p)) s.people.set(p.key,{label:p.label,role:s.guild,shifts:0,tasks:{},xp:0});
  return person(s,p);
};
const guild=guildName=>({
  join,leave(s,key){s.people.delete(key);},
  member(s,p){
    const w=person(s,p);
    return {role:w?.role||guildName,level:1+Math.floor((w?.xp||0)/5),
      detail:(w?.shifts||0)+(w?.shifts===1?' shift · ':' shifts · ')+(w?.xp||0)+' XP'};
  }
});
const town=(guild,legacy)=>({guild,people:new Map(),turn:0,last:'',wins:legacy.seasons||0});
function work(s,player,role,points,text,finished,won){
  const w=join(s,player);
  w.role=role; w.shifts++; w.xp+=points;
  w.tasks[role]=(w.tasks[role]||0)+1;
  s.turn++;
  if(finished&&won) s.wins++;
  return {points,note:player.label+' · '+text,...(finished?
    {end:won?'won':'lost',legacy:{seasons:s.wins}}:{})};
}
const tasks=(s,p)=>person(s,p)?.tasks||{};
const season=s=>Math.min(3,s.season+1);
const water={
  ...guild('Keeper'),verbs:['sluice','store'],
  create({random,legacy}){
    const rain=one(random,[[4,2,3],[4,3,2],[3,4,2]]);
    return {...town('Keeper',legacy),rain,season:0,units:rain[0],tank:0,mills:0,baths:0,
      floods:0,spillway:!!legacy.seasons};
  },
  view(s){
    const {units,mills,baths,tank,floods,last,spillway}=s;
    const danger=!spillway&&units>3;
    const choices=[pick('sluice mills','Bread +1'),pick('sluice baths','Trust +1')];
    if(units>3&&!tank&&s.rain.slice(s.season+1).includes(2))choices.push(pick('store','Save for dry'));
    return {seconds:0,choices,stats:['Season '+season(s)+'/3','Bread '+mills+'/5','Trust '+baths+'/3'],
      scene:{units,mills,baths,tank,floods,last,spillway,danger,next:s.rain[s.season+1]||0},
      prompt:danger?'Overflow! Store one unit first or the low street floods.':'Make 5 bread and 3 trust by the end of season three.',
      hint:'Each release makes 1 bread or trust. Store 1 before releasing from a full 4-unit lake. It returns in dry weather. Floods waste 1 water and cost 1 trust. Win to unlock a spillway.'};
  },
  act(s,cmd,{player}){
    if(!this.view(s).choices.some(c=>c.cmd===cmd))return {error:'Choose an open sluice.'};
    const save=cmd==='!store',bread=cmd.endsWith('mills');
    const flood=s.units>3&&!save&&!s.spillway;
    if(flood){s.floods++;s.units--;s.baths--;}
    s.units--;
    if(save)s.tank++;else if(bread)s.mills++;else s.baths++;
    s.last=save?'tank':bread?'mills':'baths';
    if(!s.units&&++s.season<3){
      s.units=s.rain[s.season];
      if(s.units===2){s.units+=s.tank;s.tank=0;}
    }
    const win=s.mills>=5&&s.baths>=3,done=s.season===3;
    const note=done?win?'Street saved · Spillway open':'Season over · The city went short':
      (save?'Reserve filled':bread?'Bread +1':'Trust +1')+(flood?' · Flood −1 trust':'');
    return work(s,player,save?'Engineer':bread?'Miller':'Bath keeper',save?3:flood?0:2,note,done,win);
  },
  stats(s,p){
    const j=tasks(s,p);
    return {personal:{Milled:j.Miller||0,Baths:j['Bath keeper']||0,Stored:j.Engineer||0},
      shared:{Water:s.units,Reserve:s.tank,Bread:s.mills+'/5',Trust:s.baths+'/3',Floods:s.floods,Spillway:s.spillway?'Open':'Closed'}};
  }
};

const trade={
  ...guild('Deckhand'),verbs:['load','coast','canal','wait'],
  create({legacy,random}){
    const orders=one(random,[['silk','salt','clove'],['clove','silk','salt'],['salt','clove','silk']]);
    return {...town('Deckhand',legacy),watches:8,orders,tide:random()<.5?0:1,loaded:'',coins:3,delivered:0};
  },
  view(s){
    const {last,turn,loaded,coins,delivered}=s;
    const order=s.orders[delivered]||'done',high=(s.turn+s.tide)%3!==1;
    const choices=loaded?[high?pick('canal','Free passage'):pick('wait','Wait for tide'),
      ...(coins>=2?[pick('coast','Escort −2')]:[]),...(loaded!==order?[pick('load '+order,'Replace cargo')]:[])]:
      ['salt','silk','clove'].map(t=>pick('load '+t,'Load '+t));
    return {seconds:0,choices,stats:['Watch '+Math.min(s.watches,turn+1)+'/'+s.watches,'Orders '+delivered+'/3',coins+' silver'],
      scene:{last,turn,loaded,coins,delivered,order,high,port:delivered%2,rank:s.wins,sailed:!!s.sailed},
      prompt:delivered===3?'Harbour upgraded!':(delivered%2?'Pearl Cay':'Palm Quay')+' wants '+order+'. '+
        (loaded?high?'High tide opens the canal.':'Low tide. Wait or hire an escort.':'Load the schooner.'),
      hint:'Load the requested cargo. At high tide sail free via !canal. At low tide !wait uses a watch or !coast pays 2 silver. Correct delivery earns 2. Deliver 3 before the last watch.'};
  },
  act(s,cmd,{player}){
    if(!this.view(s).choices.some(c=>c.cmd===cmd))return {error:'Check the tide and your cargo.'};
    let note,role,points;
    s.sailed=false;
    if(cmd.startsWith('!load ')){
      s.loaded=cmd.slice(6); role='Trader'; note=s.loaded+' loaded'; points=+ (s.loaded===s.orders[s.delivered]);
    }else if(cmd==='!wait'){role='Lookout';note='Tide rising';points=1;}
    else {
      role=cmd==='!canal'?'Pilot':'Escort';
      if(role==='Escort')s.coins-=2;
      const ok=s.loaded===s.orders[s.delivered];
      if(ok){s.delivered++;s.coins+=2;s.sailed=true;}
      note=ok?s.loaded+' delivered · +2 silver':'Cargo refused';
      points=ok?3:0;s.loaded='';
    }
    s.last=cmd.slice(1);
    const win=s.delivered===3,done=win||s.turn>=s.watches-1;
    return work(s,player,role,points,done?win?'Harbour upgraded · 3 orders filled':'The monsoon closed the ports':note,done,win);
  },
  stats(s,p){
    const j=tasks(s,p);
    return {personal:{Loads:j.Trader||0,Escorts:j.Escort||0,'Canal runs':j.Pilot||0},
      shared:{Orders:s.delivered+'/3',Silver:s.coins,Cargo:s.loaded||'Empty','Watches left':s.watches-s.turn,Upgrades:s.wins}};
  }
};

const demand=['Sun','Sea','Moon'];
const temple={
  ...guild('Citizen'),verbs:['market','temple','offer','hero','homes'],
  create({legacy,random}){
    return {...town('Citizen',legacy),goods:1,tiles:[],ruined:[],offset:Math.floor(random()*3),shrines:0,hero:true,charges:0};
  },
  view(s){
    const {tiles,ruined,goods,shrines,hero}=s;
    const day=Math.min(2,Math.floor(tiles.length/3)),deity=demand[(day+s.offset)%3];
    const row=tiles.slice(3*day),safe=row.includes('offer')||row.includes('hero');
    const choices=[pick('market','3 goods')];
    if(!row.includes('temple')&&goods>=2)choices.push(pick('temple','Spend 2'));
    if(!safe&&goods)choices.push(pick('offer','Shield −1'));
    if(!safe&&(hero||s.charges))choices.push(pick('hero','Free shield'));
    if(safe)choices.push(pick('homes','1 good · 3 XP'));
    return {seconds:0,choices,stats:['Goods '+goods,shrines+'/3 safe','Plot '+Math.min(9,tiles.length+1)+'/9'],
      scene:{tiles:[...tiles],ruined:[...ruined],day,deity,safe,goods,shrines,festivals:s.wins},
      prompt:deity+' district · '+(safe?'Shielded':'Quake in '+(3-row.length)+' moves')+' · '+(row.includes('temple')?'Temple built':'Build a temple here'),
      hint:'Each district has three plots. Build one temple and shield it before the third plot fills. A market earns 3 goods. Use a 1-good offering or a hero. Protect three districts for the festival.'};
  },
  act(s,cmd,{player}){
    if(!this.view(s).choices.some(c=>c.cmd===cmd))return {error:'Choose an available plot action.'};
    const tile=cmd.slice(1),job={market:'Broker',temple:'Mason',offer:'Oracle',hero:'Champion',homes:'Architect'}[tile];
    s.goods+=({market:3,temple:-2,offer:-1,hero:0,homes:1})[tile];
    if(tile==='hero'){if(s.charges)s.charges--;else s.hero=false;}
    s.tiles.push(tile);
    let note=tile+' built',points=tile==='homes'?3:tile==='market'?1:2;
    if(s.tiles.length%3===0){
      const row=s.tiles.slice(-3);
      if(!row.includes('offer')&&!row.includes('hero')){s.ruined.push(s.tiles.length/3-1);note='Quake · District lost';}
      else if(row.includes('temple')){s.shrines++;note='Sanctuary secured';points++;}
      else note='Shielded, but missing a temple';
    }
    const win=s.shrines===3,done=s.tiles.length===9;
    return work(s,player,job,points,done?win?'Three sanctuaries · Festival opens':s.shrines+'/3 temples safe · Festival cancelled':note,done,win);
  },
  stats(s,p){
    const j=tasks(s,p);
    return {personal:{Markets:j.Broker||0,Temples:j.Mason||0,'Shields raised':(j.Oracle||0)+(j.Champion||0)},
      shared:{Sanctuaries:s.shrines+'/3',Goods:s.goods,Hero:(s.hero?1:0)+s.charges,Festivals:s.wins}};
  }
};

const stores=['Food','Coats','Fuel'];
const jobs={farmer:[3,0,0],hunter:[1,2,0],forester:[0,0,3],herbalist:[0,1,1]};
const village={
  ...guild('Settler'),verbs:Object.keys(jobs),
  create({random,legacy}){
    return {...town('Settler',legacy),stock:[0,0,0],heat:0,storms:[Math.floor(random()*3),Math.floor(random()*3)],ward:false};
  },
  view(s){
    const {stock,ward,turn,last}=s;
    const risk=s.storms[+(turn>=4)];
    return {seconds:0,choices:[pick('farmer','Food +3'),pick('hunter','Food 1 · Coats 2'),pick('forester','Fuel +3'),pick('herbalist','Ward + supplies')],
      stats:['Day '+Math.min(8,turn+1)+'/8',ward?'Storm warded':'Storm in '+(4-turn%4),s.wins+' crests'],
      scene:{stock:[...stock],heat:s.heat,risk,ward,turn,last,crests:s.wins},
      prompt:'Store 6 food, 4 coats and 6 fuel. '+(ward?'Shelters ready.':'Storm threatens '+stores[risk].toLowerCase()+'.'),
      hint:'Each charcoal delivery banks 1 heat to block 1 storm damage. Storms take 2 of the threatened supply on days 4 and 8. A herbalist supplies 1 coat, 1 fuel and protection for the next storm. Every second shift at your job gives +1.'};
  },
  act(s,cmd,{player}){
    const key=cmd.slice(1);
    if(!Object.hasOwn(jobs,key))return {error:'Choose a village job.'};
    const job=key[0].toUpperCase()+key.slice(1);
    const trained=(tasks(s,player)[job]||0)%2===1;
    const bonus=key==='hunter'?1:key==='farmer'?0:2;
    jobs[key].forEach((n,i)=>s.stock[i]+=n+Number(trained&&bonus===i));
    if(key==='herbalist')s.ward=true;
    s.last=key;
    let note=job+(trained?' · Skilled +1':' · Supplies stored');
    if(s.turn%4===3){
      const index=s.storms[+(s.turn>=4)];
      const danger=s.ward?0:Math.min(2,s.stock[index]);
      const saved=Math.min(s.heat,danger),loss=danger-saved;
      s.heat-=saved;s.stock[index]-=loss;
      note+=' · '+(s.ward?'Storm blocked':stores[index]+' −'+loss+(saved?' · Heat saved '+saved:''));s.ward=false;
    }
    const win=[6,4,6].every((n,i)=>s.stock[i]>=n),done=s.turn===7;
    return work(s,player,job,trained?3:2,done?win?'Winter survived · Family crest earned':'Winter retreat · Stores fell short':note,done,win);
  },
  stats(s,p){
    const j=tasks(s,p);
    return {personal:{Harvests:j.Farmer||0,Hunts:j.Hunter||0,Woodcuts:j.Forester||0,Wards:j.Herbalist||0},
      shared:{Food:s.stock[0]+'/6',Coats:s.stock[1]+'/4',Fuel:s.stock[2]+'/6',Protection:s.ward?'Ready':'None',Heat:s.heat+'/2'}};
  }
};

const zoning={
  '!zone homes':['Homes',3,0,1,1],'!zone jobs':['Jobs',0,3,2,2],
  '!solar':['Solar',0,0,-3,0],'!park':['Park',0,0,0,-3]};
const metro={
  ...guild('Planner'),verbs:['zone','park','solar'],
  create({legacy}){
    return {...town('Planner',legacy),lots:[],homes:0,jobs:0,power:4,traffic:0,blackouts:0};
  },
  view(s){
    const {lots,homes,jobs,power,traffic,blackouts}=s;
    return {seconds:0,choices:Object.entries(zoning).map(([cmd,[title,,,cost,road]])=>({
      cmd,label:title==='Solar'?'Power +3':title==='Park'?'Traffic −3':'Grid '+(power-cost)+' · Road '+Math.max(0,traffic+road)})),
      scene:{lots:[...lots],homes,jobs,power,traffic,blackouts,district:s.wins+1},
      stats:['Lot '+Math.min(6,lots.length+1)+'/6','Grid '+power,'Traffic '+Math.max(0,traffic)+'/4'],
      prompt:'House and employ 6. Finish with power left, traffic ≤4 and no blackouts.',
      hint:'Homes and jobs add 3 each. Grid shows remaining power and road shows next traffic. Negative power causes a permanent blackout. Parks remove 3 traffic, even if built early.'};
  },
  act(s,cmd,{player}){
    if(!Object.hasOwn(zoning,cmd))return {error:'Choose a zoning permit.'};
    const [lot,homes,jobs,cost,traffic]=zoning[cmd];
    s.lots.push(lot); s.homes+=homes;s.jobs+=jobs;s.power-=cost;s.traffic+=traffic;
    if(s.power<0)s.blackouts++;
    const win=s.homes>=6&&s.jobs>=6&&s.traffic<=4&&s.power>0&&!s.blackouts,done=s.lots.length===6;
    const job={Homes:'Developer',Jobs:'Industrialist',Solar:'Electrician',Park:'Gardener'}[lot];
    const bonus=!!(homes&&tasks(s,player).Industrialist||jobs&&tasks(s,player).Developer);
    return work(s,player,job,s.power<0?0:bonus?3:2,done?win?'District connected · Charter earned':'Planning review failed':
      lot+(s.power<0?' · Blackout':bonus?' · Mixed district bonus':' approved'),done,win);
  },
  stats(s,p){
    const j=tasks(s,p);
    return {personal:{Residents:3*(j.Developer||0),Jobs:3*(j.Industrialist||0),Parks:j.Gardener||0,Solar:j.Electrician||0},
      shared:{Homes:s.homes+'/6',Jobs:s.jobs+'/6',Power:s.power,Traffic:Math.max(0,s.traffic),Blackouts:s.blackouts,Districts:s.wins}};
  }
};

// Each command locks a menu and price. Split demand proportionally between
// eligible stalls so equal offers always earn the same amount, including ties.
const stalls=['Taco','Boba'];
const food={
  individual:true,verbs:['taco','boba'],
  interactions:['!grill','!shake'],personalVerbs:['grill','shake'],
  validPersonal(s,cmd){return this.interactions.includes(cmd);},
  personal(s,cmd,{player}){
    if(!this.validPersonal(s,cmd)||s.turn>=3)return {error:'Pick one menu to prepare.'};
    const w=join(s,player),n=this.interactions.indexOf(cmd);
    if(w.prepared===s.turn&&w.charge===2)return {error:'Prep locked in. Set your price now.'};
    if(w.prepared!==s.turn||w.line!==n)w.charge=0;
    w.prepared=s.turn;w.line=n;w.charge++;w.role=stalls[n]+' chef';
    return {note:player.label+' · '+stalls[n]+' prep '+w.charge+'/2 · Lock a price in chat',points:0};
  },
  extraStats(s,p){
    const w=person(s,p);
    return [{label:'Prepared',value:w?.prepared===s.turn?stalls[w.line]+' '+w.charge+'/2':'None'},
      {label:'Bonus profit',value:'$'+(w?.bonus||0)}];
  },
  create({legacy,random}){
    const first=Math.floor(random()*2);
    return {...town('Vendor',legacy),rounds:[first,1-first,Math.floor(random()*2)],
      party:Math.floor(random()*3),npc:0,results:[],highlight:0};
  },
  join,leave(s,key){s.people.delete(key);s.results=s.results.filter(r=>r.key!==key);},
  member(s,p){
    const w=person(s,p);
    return {role:w?.role||'Vendor',level:1+(w?.tips||0),detail:(w?.sales||0)+' sold · $'+(w?.xp||0)};
  },
  view(s){
    const n=Math.min(2,s.turn),taco=s.rounds[n]?3:7,budget=n===s.party?6:4;
    const results=s.results.slice(0,2).map(({label,price,type,sold,cash,xp})=>({label,price,type,sold,cash,xp}));
    return {seconds:25,actions:[pick('grill','Taco prep'),pick('shake','Boba prep')],
      scene:{worksites:worksites(s),taco,budget,results,n,done:s.turn===3,record:s.highlight},
      choices:stalls.flatMap((type,i)=>[4,6].map(price=>pick(type.toLowerCase()+' '+price,(i?'Pier':'Park')+' · $'+(price-2)+' profit'))),
      stats:['Rush '+(n+1)+'/3','Budget $'+budget,'Cost $2'],
      prompt:'Lock your menu and price. '+(budget===4?'Only 4 of 10 can spend $6.':'Everyone can spend $6!'),
      hint:'!grill before tacos or !shake before boba. Each matching prep earns $1 per 4 sales, twice per rush. Each cart adds 10 customers. Park serves tacos, pier serves boba. Customers buy only their favourite. A $4 cart draws twice the share of a $6 rival. Max 12 sales per stall. Solo faces a $4 house cart. Highest total profit wins.'};
  },
  act(s,cmd,{responses,player}){
    if(!responses?.length&&this.interactions.includes(cmd))return this.personal(s,cmd,{player});
    const v=this.view(s),{taco,budget}=v.scene;
    const orders=responses?.length?responses:[{player,cmd}];
    if(orders.some(x=>!v.choices.some(c=>c.cmd===x.cmd)))return {error:'Pick a featured menu and price.'};
    const carts=orders.map(({player,cmd})=>({label:player.label,key:player.key,player,
      type:cmd.startsWith('!taco')?0:1,price:Number(cmd.at(-1))}));
    const active=new Set(carts.map(c=>c.key));
    const idle=[...s.people].filter(([key,w])=>!active.has(key)&&w.shifts>0)
      .map(([key,w])=>({key,label:w.label,xp:w.xp,sold:0,cash:0,type:0,price:0}));
    if(carts.length===1&&!idle.length)carts.push({type:0,price:4,label:'House cart'});
    for(const type of [0,1]){
      const group=carts.filter(c=>c.type===type);
      const demand=carts.length*(type?10-taco:taco);
      const premium=budget===6?demand:Math.round(demand*.4);
      const cheap=group.filter(c=>c.price===4).length;
      const weight=group.length+cheap;
      for(const c of group){
        const units=c.price===4?(demand-premium)/cheap+2*premium/weight:premium/weight;
        c.sold=Math.min(12,Math.floor(units)); c.cash=c.sold*(c.price-2);
        if(c.player){
          const w=join(s,c.player);
          const bonus=w.prepared===s.turn&&w.line===type?Math.floor(c.sold/4)*w.charge:0;
          c.cash+=bonus;w.bonus=(w.bonus||0)+bonus;
          w.line=type;w.charge=0;w.produced=(w.produced||0)+c.sold;
          w.shifts++;w.xp+=c.cash;w.sales=(w.sales||0)+c.sold;w.role=stalls[type]+' chef';
          w.tips=(w.tips||0)+Number(c.sold>=8);c.xp=w.xp;
        }else c.xp=s.npc+=c.cash;
      }
    }
    for(const w of s.people.values())w.charge=0;
    const ranked=[...carts,...idle].sort((a,b)=>b.xp-a.xp||b.cash-a.cash);
    s.results=ranked.map(({player,...c})=>c);
    s.highlight=ranked[0].xp;
    const awards=carts.filter(c=>c.player).map(c=>({key:c.key,points:c.cash}));
    const winners=ranked.filter(c=>c.xp===s.highlight);
    const tie=winners.length>1,win=winners[0].key!==undefined;
    const done=++s.turn===3;
    const note=(tie?winners.length+' tied':ranked[0].label+(done?' wins':' leads'))+' · $'+s.highlight+
      ' · '+carts.reduce((sum,c)=>sum+c.sold,0)+' served';
    return {note,awards,points:Math.max(...awards.map(a=>a.points)),...(done?{end:tie?'draw':win?'won':'lost',
      ...(win&&!tie?{winners:winners.map(c=>c.key)}:{}),
      legacy:{seasons:s.wins+Number(win&&!tie)}}:{})};
  },
  stats(s,p){
    const w=person(s,p),r=s.results.find(x=>x.key===p.key),{taco,budget}=this.view(s).scene;
    return {personal:{Profit:'$'+(w?.xp||0),Orders:w?.sales||0,'Last sales':r?.sold||0,'Last menu':r?.price?stalls[r.type]+' $'+r.price:'None'},
      shared:{Rush:Math.min(3,s.turn+1)+'/3','Taco demand':taco+'/10','Boba demand':(10-taco)+'/10',Budget:'$'+budget,'Best profit':'$'+s.highlight}};
  }
};

// Simultaneous vendors already resolve the entire street in one rush.
// In the five civic games a large guild earns a chain of connected projects.
// Players and individual skills carry over. Only completed projects enter saves.
// Each numbered participant has a machine. Keep player keys out of public snapshots.
// The seat order matches admission order, including after a departure and rejoin.
function worksites(s){
  return Array.from(s.people.values(),w=>({
    line:w.line??-1,charge:w.charge||0,produced:w.produced||0,
    role:w.role,sales:w.sales||0,done:w.completed===s.stage&&s.stage!==undefined
  }));
}
const workshops={
  Valley:[
    ['pump mills','Mill pump','Bread',s=>s.mills++],
    ['pump baths','Bath pump','Trust',s=>s.baths++]
  ],
  Voyage:[
    ['skiff silk','Silk trader','Silver',s=>s.coins++],
    ['skiff chart','Navigator','Watch',s=>s.watches++]
  ],
  City:[
    ['carve clay','Potter','Goods',s=>s.goods++],
    ['carve stone','Sculptor','Hero',s=>s.charges++]
  ],
  Winter:[
    ['smoke fish','Fish smoker','Food',s=>s.stock[0]++],
    ['smoke wood','Charcoal burner','Fuel',s=>{s.stock[2]++;s.heat=Math.min(2,s.heat+1);}]
  ],
  District:[
    ['build cell','Cell builder','Power',s=>s.power++],
    ['build tram','Tram builder','Road −1',s=>s.traffic--]
  ]
};
function campaign(game,unit){
  const lines=workshops[unit],interactions=lines.map(([cmd])=>'!'+cmd);
  return {
    ...game,interactions,personalVerbs:[lines[0][0].split(' ')[0]],
    validPersonal(s,cmd){return interactions.includes(cmd);},
    extraStats(s,p){
      const w=person(s,p),line=lines[w?.line];
      return [{label:'My workshop',value:(line?.[1]||'Open')+' '+(w?.charge||0)+'/2'},
        {label:'Batches made',value:w?.produced||0}];
    },
    personal(s,cmd,{player}){
      const n=interactions.indexOf(cmd);
      if(n<0)return {error:'Pick a listed workshop job.'};
      this.join(s,player);
      const w=person(s,player),[,role,item,apply]=lines[n];
      if(w.completed===s.stage)return {error:'Your shipment is in. Take a town job until the next project.'};
      if(w.line!==n){w.line=n;w.charge=0;}
      w.role=role;
      w.charge=(w.charge||0)+1;
      if(w.charge===1)return {note:player.label+' · '+role+' 1/2 · Repeat '+cmd,points:0};
      w.completed=s.stage;
      w.produced=(w.produced||0)+1;
      w.xp+=2;
      // The same conversion rate is shown in the workshop meters. Surplus
      // deliveries are kept for the following project instead of being discarded.
      const conversion=++s.supplies[n]>=s.total;
      if(conversion){s.supplies[n]-=s.total;apply(s);}
      return {note:player.label+' · '+role+' · '+item+(conversion?' delivered':' '+s.supplies[n]+'/'+s.total),points:2};
    },
    create(ctx){return {...game.create(ctx),stage:1,total:1,cleared:0,supplies:[0,0]};},
    join(s,p){
      join(s,p);
      s.total=Math.max(s.total,Math.ceil(Math.min(s.people.size,60)/6));
    },
    view(s){
      const v=game.view(s);
      v.scene.worksites=worksites(s);
      v.scene.workshop=lines.map(([cmd,role,item],i)=>({item,n:s.supplies[i],target:s.total}));
      v.actions=lines.map(([cmd,role,item],i)=>pick(cmd,item+' '+s.supplies[i]+'/'+s.total));
      v.hint='Use the same workshop command twice per project. '+interactions.join(' or ')+'. '+v.hint;
      if(s.total>1){
        v.scene.campaign={unit,n:s.stage,total:s.total,cleared:s.cleared};
        v.hint+=' Complete a majority of '+s.total+' projects to win.';
      }
      return v;
    },
    act(s,cmd,ctx){
      this.join(s,ctx.player);
      if(interactions.includes(cmd))return this.personal(s,cmd,ctx);
      const result=game.act(s,cmd,ctx);
      if(!result.end||s.total===1)return result;
      s.cleared+=Number(result.end==='won');
      if(s.stage<s.total){
        const next=game.create({...ctx,legacy:result.legacy});
        for(const w of s.people.values())if(w.completed===s.stage)w.charge=0;
        Object.assign(s,next,{people:s.people,stage:s.stage+1,sailed:false});
        return {points:result.points,note:unit+' '+(s.stage-1)+' '+(result.end==='won'?'secured':'lost')+' · '+s.cleared+'/'+s.total+' complete',legacy:result.legacy};
      }
      return {...result,end:s.cleared*2>s.total?'won':s.cleared*2===s.total?'draw':'lost',
        note:s.cleared+'/'+s.total+' projects secured · Guild campaign complete'};
    }
  };
}
export const games={water:campaign(water,'Valley'),trade:campaign(trade,'Voyage'),
  temple:campaign(temple,'City'),village:campaign(village,'Winter'),metro:campaign(metro,'District'),food};
