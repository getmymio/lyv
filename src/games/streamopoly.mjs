// Streamopoly · Each market closes a single batch of independent, revisable orders.
// Prices are also the book values, so the change in net worth is never negative.
const names=['Harbor','Gardens','Studio','Central','Pier','Heights'];
const maps=[
  {cmd:'!map ferry',label:'Ferry Lines',pair:[3,4,5,0,1,2],route:2,rent:4,premium:10},
  {cmd:'!map festival',label:'Festival Bay',pair:[1,0,3,2,5,4],route:1,rent:6,premium:10},
  {cmd:'!map gold',label:'Gold Coast',pair:[5,2,1,4,3,0],route:1,rent:4,premium:12},
];
const quotes=names.map((name,i)=>({cmd:'!market '+(i+1),label:name+' · Check prices'}));
const hosts=maps.map(({cmd,label})=>({cmd,label}));
const limit=16,capacity=120,buy=10,build=7,miss=2,bids=[3,5,7],levelLimit=3,deedLimit=4;
const empty=()=>names.map(()=>0);
const book=level=>level?buy+(level-1)*build:0;
const worth=u=>u.cash+u.levels.reduce((total,l)=>total+book(l),0);
const deeds=u=>u.levels.filter(Boolean).length;
const tier=u=>1+Math.min(3,Math.floor(u.levels.reduce((a,b)=>a+b,0)/3));
const districtName=i=>(i+1)+' '+names[i];
const assets=u=>u.levels.map((l,i)=>l?districtName(i)+' L'+l:'').filter(Boolean).join(', ')||'No deeds';
const traders=s=>s.players.size===1?[...s.players.values(),s.bot]:[...s.players.values()];
const hot=s=>s.schedule[s.round-1];
const nextHot=s=>s.schedule[s.round]??-1;
const lots=s=>Math.ceil(Math.max(2,s.players.size)/12);
const offer=(s,i)=>({
  name:names[i],pair:maps[s.map].pair[i],lots:lots(s),
  rent:(i===hot(s)?maps[s.map].rent:1)+Number(s.workers[i]>0),
  premium:i===hot(s)?maps[s.map].premium:0,
  work:5+Number(i===nextHot(s))+Number(!s.workers[i]),workers:s.workers[i],
});
const sale=(level,d)=>book(level)+level*d.premium;
const lapBonus={full:5,exact:3};
const spaces=[
  {kind:'coin',label:'Coin',full:5,exact:2},
  {kind:'deed',label:'Deed',full:4,exact:2,cost:6},
  {kind:'boost',label:'Boost',full:4,exact:2,cost:4},
  {kind:'festival',label:'Festival',full:8,exact:4},
];
const trackLength=spaces.length*names.length;
const rollHelp='!roll moves 1–6 for full prizes. !roll 1, 2 or 3 steers for less (deed 6c, boost 4c). Trades move one without prizes.';
function tile(s,pos){
  const district=Math.floor(pos/spaces.length);
  const jackpot=district===hot(s)&&pos%spaces.length===3;
  const space=pos===0?{kind:'start',label:'Start',full:5,exact:2}:spaces[pos%spaces.length];
  return jackpot?{...space,district,jackpot,label:'Jackpot',full:18,exact:10}:{...space,district,jackpot};
}
function position(s,u){
  const d=tile(s,u.pos);
  return (u.pos+1)+'/'+trackLength+' · '+names[d.district]+' · '+d.label;
}

// The exact preview, automated opponent and settlement share the same landing
// calculation. An unavailable deed or upgrade pays cash and never incurs debt.
function landing(s,u,steps,lucky){
  const pos=(u.pos+steps)%trackLength,d=tile(s,pos),size=lucky?'full':'exact';
  const crossing=pos<u.pos?lapBonus[size]:0;
  const cost=lucky?0:d.cost??0;
  let property=-1;
  if(u.cash>=cost&&d.kind==='deed'&&!u.levels[d.district]&&deeds(u)<deedLimit)property=d.district;
  if(u.cash>=cost&&d.kind==='boost'){
    for(let k=0;k<names.length;k++){
      const i=(d.district+k)%names.length;
      if(u.levels[i]&&u.levels[i]<levelLimit){property=i;break;}
    }
  }
  const cash=property>=0?-cost:d[size];
  const reward=property<0?d.label+' +'+cash+'c':
    d.label+' '+names[property]+' L'+(u.levels[property]+1)+(cost?' for '+cost+'c':' free');
  const detail=(property<0?names[d.district]+' · ':'')+reward+(crossing?' · Lap +'+crossing+'c':'');
  return {pos,property,cash:cash+crossing,detail,tile:d};
}
function advance(s,u,order){
  const rolling=order?.verb==='roll';
  u.from=u.pos;
  u.lucky=rolling&&!order.steps;
  u.roll=rolling?(order.steps||1+Math.min(5,Math.floor(s.random()*6))):0;
  u.steps=u.roll||Number(!!order);
  u.lap=false;
  u.landed='';
  if(!rolling){
    u.pos=(u.pos+u.steps)%trackLength;
    return;
  }
  const reward=landing(s,u,u.steps,u.lucky);
  u.pos=reward.pos;
  u.landed=reward.tile.label;
  u.lap=u.pos<u.from;
  u.target=reward.tile.district;
  u.cash+=reward.cash;
  if(reward.property>=0)u.levels[reward.property]++;
  return 'Roll '+u.roll+' · '+reward.detail;
}
function routes(s,u) {
  return maps[s.map].pair.reduce((n,j,i)=>n+Number(i<j&&u.levels[i]>0&&u.levels[j]>0),0);
}

// Shuffle in six-market blocks. Give each district one spotlight per block
// and never put the last spotlight straight back into the first slot.
function calendar(random){
  const list=[];
  while(list.length<limit){
    const remaining=names.map((_,i)=>i);
    while(remaining.length){
      let i=Math.min(remaining.length-1,Math.floor(random()*remaining.length));
      if(remaining[i]===list.at(-1))i=(i+1)%remaining.length;
      list.push(remaining.splice(i,1)[0]);
    }
  }
  return list.slice(0,limit);
}
function account(number,home,round=1) {
  const pos=home*spaces.length+Math.floor(Math.max(0,number-1)/names.length)%spaces.length;
  return {number,home,seat:number,cash:13+4*(round-1),levels:empty(),priority:0,awarded:0,
    pos,from:pos,steps:0,roll:0,lucky:false,lap:false,
    last:'',target:-1,delta:0,report:'Ready to invest'};
}
function join(s,p,{returning}={}){
  if(s.players.has(p.key))return s.players.get(p.key);
  if(s.done||s.players.size>=capacity)return;
  const counts=empty();
  for(const u of s.players.values())counts[u.home]++;
  // A full home district is possible only after another player takes the vacancy.
  const home=returning&&counts[returning.home]<capacity/names.length?
    returning.home:counts.indexOf(Math.min(...counts));
  const number=Number(p.key);
  const u=returning?{...returning,home,number,levels:returning.levels.slice()}:account(number,home,s.round);
  s.players.set(p.key,u);
  if(s.players.size===1)s.bot.home=(home+3)%names.length;
  return u;
}
function decode(cmd){
  const roll=/^!roll(?: ([123]))?$/.exec(cmd);
  if(roll)return {verb:'roll',steps:Number(roll[1]||0)};
  const m=/^!(?:(buy|work|build|sell) ([1-6])|bid ([1-6]) ([357]))$/.exec(cmd);
  if(m)return {verb:m[1]||'bid',i:Number(m[2]||m[3])-1,price:Number(m[4]||0)};
}
function issue(s,u,order){
  if(s.done)return 'The market has closed.';
  if(!order)return 'Try !roll, !roll 1–3 or use a district 1–6 with !buy, !bid, !build, !sell or !work.';
  if(order.verb==='roll')return;
  const {i,verb,price}=order, level=u.levels[i];
  if(verb==='work')return;
  if(verb==='build'||verb==='sell'){
    if(!level)return 'You need a deed in '+names[i]+' first.';
    if(verb==='sell')return;
    if(level>=levelLimit)return 'Already at level '+levelLimit+'.';
  }else{
    if(level)return 'You already own a deed here. Try !build '+(i+1)+'.';
    if(deeds(u)>=deedLimit)return 'Four deeds held. Sell one before buying another.';
  }
  const cost=verb==='build'?build:verb==='buy'?buy:price;
  if(cost>u.cash)return 'You need '+cost+'c. Earn cash with !work '+(i+1)+'.';
}
function check(s,text,player,returning){
  const u=s.players.get(player?.key)??returning??account(0,0,s.round);
  return issue(s,u,decode(text));
}
function choices(s,u){
  if(!u||s.done)return [];
  const result=[{cmd:'!roll',label:'Roll 1–6',destination:-1,detail:'Full prizes · Free deeds and upgrades · Lap +5c'}];
  for(const steps of [1,2,3]){
    const {pos,tile,detail}=landing(s,u,steps,false);
    result.push({cmd:'!roll '+steps,label:steps+(steps===1?' step':' steps')+' · '+tile.label,destination:pos,detail});
  }
  for(let i=0;i<names.length;i++){
    const d=offer(s,i),n=i+1,l=u.levels[i];
    const add=(cmd,label)=>result.push({cmd:'!'+cmd,label:d.name+' · '+label});
    if(l){
      if(l<levelLimit&&u.cash>=build)add('build '+n,'L'+(l+1)+' · '+build+'c');
      add('sell '+n,'Sell +'+sale(l,d)+'c');
    }else if(deeds(u)<deedLimit){
      if(u.cash>=buy)add('buy '+n,'Buy '+buy+'c');
      for(const price of bids)if(u.cash>=price)add('bid '+n+' '+price,'Bid '+price+'c');
    }
    add('work '+n,'Work +'+d.work+'c');
  }
  return result;
}

// Both the solo opponent and the rehearsal crowd use public market information.
// A short planning horizon values route income early and cash-outs in the finale.
function advice(s,u){
  const available=choices(s,u);
  if(!available.length)return null;
  const future=Math.min(5,limit-s.round),map=maps[s.map];
  let best,high=-Infinity;
  for(const action of available){
    const {i,verb,price,steps}=decode(action.cmd);
    if(verb==='roll'){
      const outcomes=steps?[steps]:[1,2,3,4,5,6];
      let value=0;
      for(const n of outcomes){
        const {cash,property}=landing(s,u,n,!steps);
        value+=cash;
        if(property>=0){
          const d=offer(s,property),held=u.levels[property]>0;
          value+=(held?build:buy)+d.rent+future;
          if(!held&&u.levels[d.pair])value+=map.route*(future+1);
        }
      }
      value=value/outcomes.length+((u.seat+s.round+steps)%5)/3;
      // In busy markets spread some opening bids onto the track. Rotate
      // this preference so traders have chances to fill their books cheaply.
      if(s.players.size>=names.length&&deeds(u)<deedLimit&&future===5&&(u.seat+s.round)%4===0){
        value+=steps?4:6;
      }
      if(value>high){high=value;best=action;}
      continue;
    }
    const d=offer(s,i);
    const level=u.levels[i],paired=u.levels[d.pair]>0;
    const rent=d.rent+future*1.35+(i===nextHot(s)?map.rent-1:0);
    const route=paired?map.route*(future+1):0;
    let value;
    if(verb==='sell')value=(d.premium-rent)*level-route;
    if(verb==='work')value=d.work+(u.cash<buy&&future?2:0);
    if(verb==='build')value=rent;
    if(verb==='buy'||verb==='bid'){
      const crowd=i===hot(s) ? .78 : i===nextHot(s) ? .48 : .18;
      const risk=verb==='buy'?0:crowd*(9-price)/6;
      const profit=verb==='buy'?0:buy-price;
      value=(rent+route+profit)*(1-risk)+miss*risk;
      if(i===u.home)value+=2;
    }
    // Distinct preferences keep rehearsals distributed without looking at live bids.
    value+=((s.seed+u.seat*31+i*13+s.round*7+price*11)%23)/8;
    if(value>high){high=value;best=action;}
  }
  return best;
}

function auctions(s,orders){
  const winners=new Set();
  for(let i=0;i<names.length;i++){
    const pool=orders.filter(o=>o.i===i&&o.verb==='bid');
    // A loss raises tie priority until a win. Rotate the final tie break by
    // market and district using a stable seat that survives leaving/rejoining.
    const rank=u=>(s.seed+u.seat*47+s.round*43+i*17)%127;
    pool.sort((a,b)=>b.price-a.price||b.u.priority-a.u.priority||rank(a.u)-rank(b.u)||a.u.seat-b.u.seat);
    for(const o of pool.slice(0,lots(s)))winners.add(o.u);
  }
  return winners;
}
function transact(u,order,won,d){
  if(!order)return 'Held';
  const {i,verb,price}=order;
  if(verb==='bid'){
    if(!won){
      u.priority++;
      u.cash+=miss;
      return 'Outbid at '+districtName(i)+' +'+miss+'c';
    }
    u.priority=0;
  }
  if(verb==='buy'||verb==='bid'){
    const cost=verb==='bid'?price:buy;
    u.cash-=cost;
    u.levels[i]=1;
    return (verb==='bid'?'Won ':'Bought ')+d.name+' −'+cost+'c';
  }
  if(verb==='build'){
    u.cash-=build;
    u.levels[i]++;
    return d.name+' L'+u.levels[i]+' −'+build+'c';
  }
  if(verb==='sell'){
    const paid=sale(u.levels[i],d);
    u.cash+=paid;
    u.levels[i]=0;
    return 'Sold '+d.name+' +'+paid+'c';
  }
  u.cash+=d.work;
  return d.name+' shift +'+d.work+'c';
}

function act(s,cmd,{player,responses}={}){
  const entries=responses??[{player,cmd}];
  if(s.done||!entries.length)return {error:'No open market orders.'};
  const byTrader=new Map();
  for(const entry of entries){
    const u=s.players.get(entry.player?.key),order=decode(entry.cmd);
    if(!u||byTrader.has(u))return {error:'One order per trader.'};
    const error=issue(s,u,order);
    if(error)return {error};
    byTrader.set(u,{...order,u});
  }
  if(s.players.size===1)byTrader.set(s.bot,{...decode(advice(s,s.bot).cmd),u:s.bot});
  const districts=names.map((_,i)=>offer(s,i));
  const won=auctions(s,[...byTrader.values()]);
  const crew=traders(s),awards=[],workers=empty();
  for(const u of crew){
    const before=worth(u),order=byTrader.get(u);
    u.last=order?.verb??'';
    u.target=order?.i??-1;
    if(u.last==='work')workers[u.target]++;
    const receipt=advance(s,u,order)??transact(u,order,won.has(u),districts[u.target]);
    const rent=u.levels.reduce((sum,l,i)=>sum+l*districts[i].rent,0);
    const bonus=routes(s,u)*maps[s.map].route;
    u.cash+=rent+bonus;
    u.delta=worth(u)-before;
    u.report=receipt+(rent?' · Rent +'+rent+'c':'')+(bonus?' · Routes +'+bonus+'c':'');
    // The first settlement includes the opening balance. Reconnects bring
    // their awarded amount along so both !score and net worth stay in sync.
    if(u!==s.bot){
      awards.push({key:String(u.number),points:worth(u)-u.awarded});
      u.awarded=worth(u);
    }
  }
  const high=Math.max(...crew.map(worth));
  const leaders=crew.filter(u=>worth(u)===high);
  const result={awards,points:awards.reduce((sum,a)=>sum+a.points,0),
    note:names[hot(s)]+' · '+entries.length+' orders · '+won.size+' auctions won · Lead '+high+'c'};
  if(s.round<limit){s.workers=workers;s.round++;return result;}
  s.done=true;
  s.winners=leaders.map(u=>u.number);
  const winners=s.winners.filter(Boolean).map(String);
  const end=leaders.length===crew.length?'draw':winners.length?'won':'lost';
  const name=end==='draw'?'Draw':end==='lost'?'Rival wins':winners.length>1?winners.length+' joint winners':'Winner #'+winners[0];
  return {...result,end,winners,note:name+' · '+high+'c net worth'};
}

function view(s){
  const map=maps[s.map],i=hot(s),n=i+1,j=nextHot(s);
  const districts=names.map((_,index)=>offer(s,index));
  const seats=traders(s).map(u=>({
    number:u.number,home:u.home,levels:u.levels.slice(),cash:u.cash,worth:worth(u),tier:tier(u),
    pos:u.pos,from:u.from,steps:u.steps,landed:u.landed||'',roll:u.roll,lucky:u.lucky,lap:u.lap,
    last:u.last,target:u.target,delta:u.delta,report:u.report,
  }));
  const scene={port:true,round:s.round,limit,map:s.map,title:map.label,hot:i,nextHot:j,
    buy,build,bids:[...bids],miss,deedLimit,levelLimit,routeBonus:map.route,
    track:Array.from({length:trackLength},(_,pos)=>tile(s,pos)),rollHelp,lapBonus:{...lapBonus},
    districts,seats,done:s.done,winners:s.winners.slice()};
  const picks=[
    {cmd:'!roll',label:'Roll 1–6'},
    {cmd:'!roll 2',label:'Steer 1 / 2 / 3'},
    {cmd:'!buy '+n,label:'Buy '+buy+'c'},
    {cmd:'!bid '+n+' 5',label:'Bid 3 / 5 / 7'},
    {cmd:'!build '+n,label:'Build '+build+'c'},
    {cmd:'!sell '+n,label:'Sell +'+map.premium+'c/Lv'},
    {cmd:'!work '+n,label:'Work +'+districts[i].work+'c'},
  ];
  const prompt=s.done?'Final standings':districtName(i)+' pays '+districts[i].rent+'c/Lv'+
    (j<0?' · Last market':' · Next '+districtName(j));
  const hint='Highest net worth wins. '+rollHelp+' !market 1 checks prices. !portfolio checks your position and deeds.';
  const help=prompt+'. '+hint+' !buy '+n+' 10c. !bid '+n+' 5 (3, 5 or 7c). Highest wins, outbid +2c and tie priority. '+
    '!build '+n+' 7c. !sell '+n+' book +'+map.premium+'c/Lv while hot. !work '+n+' boosts next rent. Four deeds max.';
  return {scene,seconds:14,prompt,hint,help,actions:[],choices:s.done?[]:s.round===1?picks.filter(p=>!/^!(build|sell)/.test(p.cmd)):picks,
    hostChoices:s.round===1?hosts:[],
    stats:[map.label,s.round+'/'+limit,seats.length?'Lead '+Math.max(...seats.map(u=>u.worth))+'c':'Open market']};
}

export const streamopoly={
  capacity,individual:true,keepProgress:true,readySeconds:4,
  verbs:['roll','buy','bid','sell','build','work','portfolio','market'],
  interactions:quotes.map(q=>q.cmd),
  create({random=Math.random}={}){
    return {round:1,map:0,players:new Map(),bot:account(0,3),workers:empty(),done:false,winners:[],
      schedule:calendar(random),seed:Math.floor(random()*127),random};
  },
  join,view,act,
  checkout:(s,p)=>s.players.get(p.key),
  leave(s,key){
    s.players.delete(key);
    if(s.players.size===1){
      const [u]=s.players.values();
      const home=(u.home+3)%names.length;
      if(!s.bot.last)s.bot=account(0,home,s.round);
      else s.bot.home=home;
    }
  },
  host(s,cmd,ctx={}){
    const index=maps.findIndex(m=>m.cmd===cmd);
    if(index<0||s.round!==1||ctx.turn||ctx.leading)return {error:'Set a map before the first order.'};
    s.map=index;
    const m=maps[index];
    return {note:m.label+' · Routes +'+m.route+'c · Hot rent '+m.rent+'c/Lv · Sale bonus '+m.premium+'c/Lv'};
  },
  parse(s,text,{player,returning}={}){
    if(typeof text!=='string')return null;
    const cmd=text.trim().toLowerCase().replace(/\s+/g,' ');
    return check(s,cmd,player,returning)?null:cmd;
  },
  orderError:(s,text,p)=>check(s,text,p),
  next:(s,p)=>advice(s,s.players.get(p.key)),
  playerChoices:(s,p)=>s.done?[]:[...choices(s,s.players.get(p.key)),...quotes],
  query(s,p,text){
    if(/^!market [1-6]$/.test(text)){
      const i=Number(text.at(-1))-1,d=offer(s,i);
      return districtName(i)+' · Rent '+d.rent+'c/Lv · Work +'+d.work+'c · '+d.lots+(d.lots===1?' lot':' lots')+
        ' · Pair with '+districtName(d.pair)+' for +'+maps[s.map].route+'c'+(d.premium?' · Hot sale +'+d.premium+'c/Lv':'');
    }
    if(text!=='!portfolio')return;
    const u=s.players.get(p?.key);
    if(!u)return 'Join with !join or !buy '+(hot(s)+1)+' to open a portfolio.';
    const ahead=s.done?'':' · '+[1,2,3].map(n=>n+(n===1?' step ':' steps ')+landing(s,u,n,false).detail).join(' / ');
    return '#'+u.number+' · '+position(s,u)+' · '+u.cash+'c cash · '+worth(u)+'c worth · '+assets(u)+' · '+u.report+ahead;
  },
  member(s,p){
    const u=s.players.get(p.key);
    return {role:names[u.home]+' investor',level:tier(u),detail:u.cash+'c cash · '+worth(u)+'c worth'};
  },
  stats(s,p){
    const u=s.players.get(p.key),map=maps[s.map],j=nextHot(s);
    const pairs=map.pair.map((n,i)=>i<n?(i+1)+'↔'+(n+1):'').filter(Boolean);
    return {personal:{
      'Net worth':worth(u)+'c',Cash:u.cash+'c',Position:position(s,u),'Last market':u.report,
      Deeds:assets(u),'Route income':'+'+routes(s,u)*map.route+'c',
      'Tie priority':u.priority,'Try next':advice(s,u)?.cmd,
    },shared:{
      Market:map.label+' · '+s.round+'/'+limit,Board:'Roll 1–6 or steer 1–3',Spotlight:districtName(hot(s)),Next:j<0?null:districtName(j),
      Routes:pairs.join(' · ')+' (+'+map.route+'c each)','Lots per district':lots(s),
      'Hot sale':'Book + '+map.premium+'c/Lv','Deed limit':deedLimit,
    }};
  },
};
