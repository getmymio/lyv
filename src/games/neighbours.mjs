// Neighbours share the board. Each contributor builds a personal skill record.
// Only counters and unlocked recipes survive a new shift.
const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const option=(cmd,label)=>({cmd:'!'+cmd,label});
const ratio=(n,m)=>n+'/'+m;
const pick=(random,n)=>Math.floor(random()*n);
const state=(legacy,data)=>({crew:new Map(),active:'',done:false,season:Number(legacy.season)||0,...data});
const profile=(s,p)=>s.crew.get(p.key)||{turns:0,xp:0,bonus:0,role:''};
function offered(s,cmd){
  if(s.done) return null;
  const v=this.view(s);
  return [...v.choices,...(v.actions||[])].some(c=>c.cmd===cmd)?cmd:null;
}
function job(role,unit,verbs){
  return {
    verbs:verbs.split(' '),
    member(s,p){
      const w=profile(s,p);
      return {role:w.role||role,detail:w.xp+' XP · '+w.bonus+' '+unit,level:1+Math.floor(w.xp/4)};
    },
    leave(s,key){s.crew.delete(key);},
    parse:offered
  };
}
function earn(s,p,role,points,bonus,note,end,legacy={}){
  const w=profile(s,p);
  w.turns++;
  w.role=role; w.xp+=points; w.bonus+=bonus;
  s.crew.set(p.key,w);
  s.active=p.label;
  s.done=!!end;
  return {points,note:p.label+' · '+note,...(end?{end,legacy:{season:s.season+1,...legacy}}:{})};
}
function report(s,p,personal,shared){
  const w=profile(s,p);
  return {personal:{XP:w.xp,Actions:w.turns,...personal},shared};
}
const reject=error=>({error});
const aliases={'!move log pond':'!log','!plant fern':'!fern','!open stream':'!stream'};
const pairs=[['log','den'],['fern','reeds'],['stream','berry']];
const items={log:'Hollow log',den:'Stone cave',fern:'Fern shade',reeds:'Tall reeds',stream:'Open stream',berry:'Berries'};
const clues={log:'Knocks on wood',den:'Gritty paw prints',fern:'Under broad leaves',reeds:'Long grass nest',stream:'Ripples upstream',berry:'Purple crumbs'};
const beasts=['Mizzle','Plumtail','Flit','Cress','Granite','Rowan','Ripple','Fig'];
const needs=s=>pairs.map((row,i)=>row[(s.index>>(2-i))&1]);
const habitat={
  ...job('Ranger','finds','log den fern reeds stream berry move plant open undo dusk tracks'),
  create({legacy,random}){
    const book=Number(legacy.book)||0;
    const missing=beasts.flatMap((_,i)=>book&(1<<i)?[]:[i]);
    return state(legacy,{book,index:missing.length?missing[pick(random,missing.length)]:pick(random,8),
      placed:[],attempts:0,tracks:false});
  },
  parse(s,cmd){return offered.call(this,s,Object.hasOwn(aliases,cmd)?aliases[cmd]:cmd);},
  view(s){
    const step=s.placed.length,k=needs(s).findIndex((item,i)=>item!==s.placed[i]);
    const album=beasts.filter((_,i)=>s.book&(1<<i));
    const match=s.done&&k<0;
    const reveal=(s.tracks||s.lure)&&k>=0?items[needs(s)[k]]:'';
    return {seconds:0,scene:{placed:s.placed,clues:needs(s).map(a=>clues[a]),album,reveal,
        visitor:match?beasts[s.index]:'',active:s.active},
      prompt:match?'A visitor at dusk!':step===3?'Call dusk to meet your visitor, or undo the last object.':
        'Choose '+['shelter','cover','food or water'][step]+' to match track '+(step+1)+'.',
      choices:step===3?[option('dusk','Call visitor'),option('undo','Remove last')]:pairs[step].map(a=>option(a,items[a])),
      actions:[...(step&&step<3?[option('undo','Remove last')]:[]),...(!s.tracks?[option('tracks','Inspect trail')]:[])],
      stats:['Objects '+ratio(step,3),'Dusk '+ratio(s.attempts,3),'Book '+ratio(album.length,8)],
      hint:'Read all three clues in order. !tracks reveals the first missing match. !undo lifts the last object for free. You have three sunsets.'};
  },
  act(s,cmd,{player}){
    const a=(aliases[cmd]||cmd).slice(1),goal=needs(s),i=s.placed.length;
    if(a==='tracks'&&!s.tracks){
      s.tracks=true;
      const scanned=profile(s,player).scanned||0;
      const fresh=Number(!(scanned&(1<<i)));
      const result=earn(s,player,'Tracker',fresh,fresh,'Trail examined');
      profile(s,player).scanned=scanned|1<<i;
      return result;
    }
    s.tracks=false;
    if(a==='undo'&&i){s.placed.pop(); return earn(s,player,'Keeper',0,0,'Object lifted');}
    if(a==='dusk'&&i===3){
      let bad=goal.findIndex((k,j)=>k!==s.placed[j]);
      if(s.nest&&bad>=0){
        s.placed[bad]=goal[bad];
        s.nest=false;
        bad=goal.findIndex((k,j)=>k!==s.placed[j]);
      }
      s.attempts++;
      if(bad===-1) {
        s.book|=1<<s.index;
        return earn(s,player,'Naturalist',3,1,beasts[s.index]+' joined the book','won',{book:s.book});
      }
      s.placed.length=bad;
      s.tracks=true;
      return earn(s,player,'Keeper',0,0,'Track '+(bad+1)+' needs '+items[goal[bad]],s.attempts===3?'lost':null,{book:s.book});
    }
    if(!pairs[i]?.includes(a)) return reject('Check the active track.');
    s.placed.push(a);s.lure=false;
    const found=profile(s,player).found||0,fresh=!(found&(1<<i));
    const result=earn(s,player,'Builder',+fresh,0,items[a]+' placed');
    profile(s,player).found=found|1<<i;
    return result;
  },
  stats(s,p,v){return report(s,p,{Finds:profile(s,p).bonus},{Objects:ratio(s.placed.length,3),Sunsets:s.attempts,Notebook:ratio(v.scene.album.length,8)});}
};

const gifts=['rug','lamp','bell','kite','scarf','seed'];
const letters=['Drums shake the floor','My book goes dark at six','Visitors knock unheard','I’d like to fly in the wind','The north wind bites','My garden is bare'];
const thanks=['Garden concert','Book club','Tea party','Sky festival','Sled race','Flower fair'];
const post={
  ...job('Postie','gifts','read deliver'),
  create({legacy,random}){
    const start=(Number(legacy.season)||0)*3%6;
    const homes=[start,start+1,start+2];
    for(let i=2;i>0;i--){const j=pick(random,i+1);[homes[i],homes[j]]=[homes[j],homes[i]];}
    return state(legacy,{homes,start,step:0,read:[],wrong:[],invitation:legacy.invitation||'',miss:0});
  },
  view(s){
    const gift=s.step<3?gifts[s.start+s.step]:'';
    return {seconds:0,scene:{gift,active:s.active,invitation:s.invitation,address:s.sorted,
      homes:s.homes.map((id,i)=>({letter:s.read.includes(i)?letters[id]:'Sealed letter',
        delivered:id<s.start+s.step?gifts[id]:'',wrong:s.wrong.includes(i)}))},
      prompt:gift?'Whose letter asks for a '+gift+'? Read the mail, then deliver.':'All three parcels found a home!',
      choices:s.homes.flatMap((id,i)=>id<s.start+s.step||s.wrong.includes(i)?[]:[option('deliver '+gift+' '+(i+1),'House '+(i+1))]),
      actions:repeat(3,i=>option('read '+(i+1),'Read letter')).filter((_,i)=>!s.read.includes(i)&&s.homes[i]>=s.start+s.step),
      stats:['Parcels '+ratio(s.step,3),'Returns '+ratio(s.miss,3),'Route '+(s.season+1)],
      hint:'!read 1 opens a letter. Use !deliver rug 1 for a rug at house 1. Three returns end the route. A thank-you invitation carries over.'};
  },
  act(s,cmd,{player}){
    if(!this.parse(s,cmd)) return reject('Choose a sealed letter or available house.');
    const i=Number(cmd.at(-1))-1,id=s.homes[i];
    if(!s.read.includes(i)) s.read.push(i);
    if(cmd.startsWith('!read'))return earn(s,player,'Reader',1,0,letters[id]);
    if(id!==s.start+s.step){
      s.wrong.push(i);
      if(s.stamp){s.stamp=false;return earn(s,player,'Courier',0,0,'Free return · '+letters[id]);}
      s.miss++;
      return earn(s,player,'Courier',0,0,'Return · '+letters[id],s.miss===3?'lost':null,{invitation:s.invitation});
    }
    s.invitation=thanks[id];s.step++;s.wrong=[];s.sorted=0;
    return earn(s,player,'Courier',3,1,'House '+(i+1)+' invites you to a '+s.invitation.toLowerCase(),s.step===3?'won':null,{invitation:s.invitation});
  },
  stats(s,p,v){return report(s,p,{Deliveries:profile(s,p).bonus},{Parcel:v.scene.gift||'Complete',Letters:s.read.length,Returns:ratio(s.miss,3),Invitation:s.invitation||'Pending'});}
};

const cart={
  ...job('Warden','sacks','build open bar'),
  create({legacy,random}){
    return state(legacy,{raid:0,grain:0,fed:0,building:'',taken:[],routes:repeat(3,()=>{
      const values=[1,2,3,2];
      if(random()<.5) values.reverse();
      return random()<.5?values:[...values.slice(2),...values.slice(0,2)];
    })});
  },
  view(s){
    const route=s.routes[s.raid],limit=s.building==='tower'?3:2;
    const loss=s.taken.length>limit&&s.building!=='barn'&&!s.brace?3:0;
    const carts=['east','west'].map((gate,i)=>({gate,load:route[2*i+s.taken.filter(k=>k===gate).length]||0,
      empty:s.taken.filter(k=>k===gate).length>=2}));
    return {seconds:0,scene:{carts,limit,taken:s.taken.length,building:s.building,grain:s.grain,loss,active:s.active},
      prompt:!s.building?'Tower buys a third safe trip. Barn starts with a sack and blocks theft.':
        s.taken.length>limit?'Raid! Bar the gates to feed five families.':'Gather five sacks, then bar the gates.',
      stats:['Siege '+ratio(s.raid+1,3),'Grain '+ratio(s.grain,5),'Fed '+s.fed],
      choices:!s.building?[option('build tower','Extra trip'),option('build barn','Protect grain')]:
        [...(s.taken.length<=limit?carts.filter(c=>!c.empty).map(c=>option('open '+c.gate,'+'+c.load+(c.load===1?' sack':' sacks'))):[]),option('bar','Lock gates')],
      hint:'Get 5 sacks each night. The tower allows 3 safe carts. A barn adds a sack, allows 2 and protects the third from theft. One extra cart triggers a raid that takes 3 unprotected sacks. !bar ends the night.'};
  },
  act(s,cmd,{player}){
    if(!this.parse(s,cmd)) return reject('Use an open gate or bar the gates.');
    const v=this.view(s).scene;
    if(!s.building){
      s.building=cmd.split(' ')[1];
      if(s.building==='barn') s.grain++;
      return earn(s,player,'Builder',1,0,'Built the '+s.building);
    }
    if(cmd==='!bar'){
      const saved=Math.max(0,s.grain-v.loss);
      const enough=saved>=5;
      if(s.taken.length>v.limit&&s.building!=='barn')s.brace=false;
      s.fed+=Math.min(5,saved);
      const end=!enough?'lost':s.raid===2?'won':null;
      if(!end){s.raid++;s.taken=[];s.grain=0;s.building='';}
      return earn(s,player,'Castellan',enough?3:0,0,(enough?'Village fed':'Short of grain')+' · '+v.loss+' lost',end);
    }
    const {gate,load}=v.carts.find(c=>cmd.endsWith(c.gate));
    s.taken.push(gate);s.grain+=load;
    return earn(s,player,'Driver',load,load,gate+' cart · +'+load+(load===1?' sack':' sacks'));
  },
  stats(s,p,v){return report(s,p,{Haul:profile(s,p).bonus},{Siege:s.raid+1,Sacks:s.grain,Exposed:v.scene.loss,Families:s.fed});}
};

const lift={
  ...job('Lamplighter','saved','light'),
  create({legacy,random}){
    const route=[2,1,2,1];if(random()<.5) route.reverse();
    return state(legacy,{route,step:0,safe:0,beacon:false,log:[],record:Number(legacy.record)||0});
  },
  view(s){
    const n=s.route[s.step]||0;
    return {seconds:0,scene:{route:s.route,step:s.step,log:s.log,safe:s.safe,beacon:s.beacon,active:s.active},
      prompt:'Save seven in four climbs. Scouts let you light both paths on the next branch.',
      stats:['Branch '+Math.min(s.step+1,4)+'/4','Safe '+ratio(s.safe,7),'Best '+s.record],
      choices:[option('light lift','Save '+n),option('light ladder','Scout +1'),...(s.beacon?[option('light both','Save '+(n+1))]:[])],
      hint:'!light lift rescues a family. !light ladder rescues one scout who gives a one-turn beacon. !light both saves everyone there. The fog rises after every move.'};
  },
  act(s,cmd,{player}){
    if(!this.parse(s,cmd))return reject('Rescue a scout before lighting both paths.');
    const path=cmd.slice(7);
    const n=(path==='ladder'?0:s.route[s.step])+Number(path!=='lift');
    s.beacon=path==='ladder';
    s.safe+=n;s.step++;s.log.push(path);
    s.record=Math.max(s.record,s.safe);
    return earn(s,player,path==='ladder'?'Scout':'Operator',n,n,'Branch '+s.step+' · '+n+' rescued',s.step===4?(s.safe>=7?'won':'lost'):null,{record:s.record});
  },
  stats(s,p){return report(s,p,{Rescued:profile(s,p).bonus},{Saved:s.safe,Beacon:s.beacon?'Ready':'Dark',Fog:ratio(s.step,4),Record:s.record});}
};

const tasks=['pick','sort','pack'];
const pals=['pip','moss'];
const orchard={
  ...job('Grower','tasks','pick sort pack teach pair assign'),
  create({legacy}){
    return state(legacy,{skills:pals.map((_,i)=>tasks.includes(legacy.skills?.[i])?legacy.skills[i]:''),
      bins:[3,0,0,0],clock:0,fruit:['Apple','Pear','Plum'][(legacy.season||0)%3],last:''});
  },
  view(s){
    const {skills,bins,clock,fruit,last,active}=s,limit=s.graft?8:7;
    const actions=tasks.map((task,i)=>option('teach '+pals[i%2]+' '+task,'Teach '+pals[i%2]));
    return {seconds:0,scene:{skills,bins,clock,fruit,last,active},
      prompt:'Pack three fruit in '+limit+' shifts. Trained helpers work after your move.',
      stats:[fruit+' harvest','Shift '+ratio(clock,limit),'Packed '+ratio(bins[3],3)],
      choices:tasks.flatMap((task,i)=>bins[i]?[option(task,'Move 1')]:[]).concat(
        skills[0]&&skills[0]!==skills[1]?[option('pair pip moss','Copy Pip')]:[]),
      actions:actions.filter((_,i)=>skills[i%2]!==tasks[i]),
      hint:'!pick → !sort → !pack. !teach pip sort or !teach moss pack trains a helper instead of working. !pair pip moss copies Pip’s skill. Each trained helper works from the next shift. Win to retain skills.'};
  },
  parse(s,cmd){
    const m=/^!(?:teach|assign) (pip|moss) (pick|sort|pack)$/.exec(cmd);
    if(m&&s.skills[pals.indexOf(m[1])]!==m[2])return cmd;
    return offered.call(this,s,cmd);
  },
  act(s,cmd,{player,legacy={}}){
    if(!this.parse(s,cmd))return reject('Choose a stocked station or teach a new skill.');
    const [a,p,t]=cmd.slice(1).split(' ');
    const work=task=>{
      const i=tasks.indexOf(task);
      if(!s.bins[i])return 0;
      s.bins[i]--; s.bins[i+1]++;
      return 1;
    };
    const worker=tasks.includes(a);
    const active=worker?-1:a==='pair'?1:pals.indexOf(p);
    if(!worker)s.skills[active]=a==='pair'?s.skills[0]:t;
    const moved=Number(worker&&work(a))+s.skills.reduce((n,skill,i)=>n+(i===active?0:work(skill)),0);
    s.clock++;s.last=worker?a:s.skills[active];
    return earn(s,player,worker?'Farmer':'Mentor',moved+Number(!worker),moved,
      (worker?a:'Trained '+pals[active])+' · '+moved+(moved===1?' task':' tasks'),s.bins[3]===3?'won':s.clock===(s.graft?8:7)?'lost':null,
      {skills:s.bins[3]===3?s.skills:legacy.skills||[]});
  },
  stats(s,p){return report(s,p,{Tasks:profile(s,p).bonus},{Pip:s.skills[0]||'Resting',Moss:s.skills[1]||'Resting',Shifts:s.clock,Crate:ratio(s.bins[3],3)});}
};

const gear=['health','torch','shield'];
const perils=['Venom','Darkness','Arrows'];
const merchant={
  ...job('Trader','relics','craft tax sponsor sell'),
  create({legacy,random}){
    const first=pick(random,3);
    return state(legacy,{gold:5,stock:[0,0,0],tax:20,trips:0,relics:0,last:'',
      route:repeat(4,i=>[perils[(first+i)%3],i%2?'Knight':'Scout',5+pick(random,2)])});
  },
  view(s){
    const [hazard,buyer,purse]=s.route[Math.min(3,s.trips)],budget=purse+Number(!!s.polish);
    const price=s.tax===20?5:6;
    const {stock,active,last}=s;
    return {seconds:0,scene:{hazard,buyer,budget,price,stock,active,last},
      stats:['Trip '+ratio(s.trips,4),s.gold+' gold',ratio(s.relics,3)+' relics'],
      prompt:'Earn 12 gold and 3 relics in four trips. Match gear to the hazard.',
      choices:s.gold>=3?gear.map((a,i)=>option('craft '+a,'Beat '+perils[i].toLowerCase())):
        [option('sell','Trade gear'),option('sponsor '+buyer.toLowerCase(),'Loan gear')],
      actions:[option('tax '+(s.tax===20?40:20),'Price '+(price===5?6:5)),
        ...(stock.some(Boolean)&&s.gold>=3?[option('sell','Trade gear'),option('sponsor '+buyer.toLowerCase(),'Loan gear')]:[])],
      hint:'Craft costs 3. !sell trades matching gear if affordable. Otherwise the buyer takes an inferior item or leaves. !tax 20 asks 5, !tax 40 asks 6. A sponsored trip pays 4 regardless of budget. Bring back 3 relics and finish with 12 gold.'};
  },
  act(s,cmd,{player}){
    if(!this.parse(s,cmd))return reject('Check the shop board.');
    const [a,b]=cmd.slice(1).split(' '),v=this.view(s).scene;
    const target=perils.indexOf(v.hazard);
    if(a==='craft'){
      if(s.gold<3)return reject('Sell current stock first.');
      s.gold-=3;s.stock[gear.indexOf(b)]++;
      return earn(s,player,'Smith',1,0,b+' crafted');
    }
    if(a==='tax'){
      s.tax=Number(b);
      return earn(s,player,'Broker',0,0,'Price set to '+(s.tax===20?5:6));
    }
    const use=s.stock[target]?target:s.stock.findIndex(Boolean);
    if(use===-1)return reject('Craft gear first.');
    const sponsor=a==='sponsor';
    const paid=sponsor||v.price<=v.budget;
    if(!sponsor&&v.price>s.route[s.trips][2])s.polish=false;
    const win=paid&&use===target;
    const income=sponsor?(win?4:0):paid?v.price:0;
    if(paid)s.stock[use]--;
    if(win)s.relics++;
    s.gold+=income;s.trips++;
    s.last=!paid?'Too expensive':!win?'Wrong gear':'Relic found';
    const end=s.trips===4||s.gold<3&&!s.stock.some(Boolean);
    return earn(s,player,sponsor?'Patron':'Broker',Number(win)*2+Number(income>0),+win,
      s.last+' · +'+income+' gold',end?(s.relics>=3&&s.gold>=12?'won':'lost'):null);
  },
  stats(s,p,v){return report(s,p,{Relics:profile(s,p).bonus},{Stock:s.stock.reduce((a,b)=>a+b),Gold:s.gold,Price:v.scene.price,Buyer:v.scene.buyer,Hazard:v.scene.hazard});}
};

// A project belongs to a particular relay board. Leave/rejoin preserves a
// finished job on this board, but each fresh board supplies fresh material.
function workshop(game,station,recipes){
  const interactions=recipes.map(([cmd])=>'!'+cmd);
  const actions=recipes.map(([cmd,,effect])=>option(cmd,effect));
  const target=(s,n)=>s.work.cost||Math.max(1,Math.floor(Math.min(50,n||1)/2));
  const progress=(s,n)=>s.work.counts.map((a,i)=>recipes[i][0]+' '+ratio(a,target(s,n)));
  return {...game,interactions,
    verbs:[...game.verbs,...recipes.map(([cmd])=>cmd)],
    create(ctx){
      return {...game.create(ctx),work:{cost:0,counts:[0,0],jobs:new Map()}};
    },
    join(s,player,{returning}={}){
      if(returning?.board===s.season) s.work.jobs.set(player.key,returning.job);
    },
    checkout(s,p){
      if(s.work.jobs.has(p.key))return {board:s.season,job:s.work.jobs.get(p.key)};
    },
    leave(s,key){
      s.work.jobs.delete(key);
      game.leave(s,key);
    },
    view(s,ctx={}){
      const v=game.view(s,ctx),work=s.work;
      v.actions=[...actions,...(v.actions||[])];
      v.scene.projects=progress(s,ctx.players);
      v.scene.jobs=Object.fromEntries(work.jobs);
      v.hint='One job per board: '+actions.map(a=>a.cmd+' '+a.label).join(' or ')+'. '+v.hint;
      return v;
    },
    playerChoices(s,player,{choices,actions}){
      return [...choices,...actions.filter(a=>!interactions.includes(a.cmd)||!s.work.jobs.has(player.key))];
    },
    parse(s,cmd){
      return !s.done&&interactions.includes(cmd)?cmd:game.parse(s,cmd);
    },
    act(s,cmd,ctx){
      const i=interactions.indexOf(cmd);
      if(i===-1)return game.act(s,cmd,ctx);
      const {player,players}=ctx,w=s.work;
      if(s.done||w.jobs.has(player.key))return reject('Your '+station+' is finished. Help on the main board.');
      const [name,role,effect,apply]=recipes[i];
      w.cost=target(s,players);
      w.jobs.set(player.key,i+1);
      const ready=++w.counts[i]===w.cost;
      if(ready) apply(s);
      return earn(s,player,role,1,0,name+' '+ratio(w.counts[i],w.cost)+(ready?' · '+effect:''));
    },
    extraStats(s,p){
      const job=s.work.jobs.get(p.key);
      return [{label:station,value:job?recipes[job-1][1]+' · done':'Choose a job'},
        {label:'Crew projects',value:s.work.cost?progress(s).join(' · '):'Ready to start'}];
    }
  };
}

export const games={
  habitat:workshop(habitat,'Nesting patch',[
    ['nest','Nest maker','fix one mismatch at dusk',s=>s.nest=true],
    ['lure','Baiter','show the next match',s=>s.lure=true]]),
  post:workshop(post,'Mail cart',[
    ['stamp','Postmaster','one free return',s=>s.stamp=true],
    ['sort','Sorter','find this address',s=>{
      const i=s.homes.indexOf(s.start+s.step);
      if(!s.read.includes(i))s.read.push(i);
      s.sorted=i+1;
    }]]),
  cart:workshop(cart,'Outpost',[
    ['thresh','Miller','add one sack',s=>s.grain++],
    ['brace','Carpenter','block one theft',s=>s.brace=true]]),
  lift:workshop(lift,'Gondola',[
    ['oil','Mechanic','light both next',s=>s.beacon=true],
    ['crank','Winch crew','save one',s=>{s.safe++;s.record=Math.max(s.safe,s.record);}]]),
  orchard:workshop(orchard,'Sapling',[
    ['water','Irrigator','pick one free',s=>{
      if(s.bins[0]){s.bins[0]--;s.bins[1]++;s.last='pick';}
      else if(s.clock)s.clock--;
    }],
    ['graft','Grafter','add one shift',s=>s.graft=true]]),
  merchant:workshop(merchant,'Crystal seam',[
    ['mine','Prospector','add one gold',s=>s.gold++],
    ['polish','Jeweller','cover one shortfall',s=>s.polish=true]])
};
