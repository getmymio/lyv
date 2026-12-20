// Simultaneous boards. The desk may change maps until the first order.
// Entrants and returning viewers own their inventory. The rival is a board
// object and has no Twitch identity, access token or score in the room.
const seq=(n,f)=>Array.from({length:n},(_,i)=>f(i));
const options=(...pairs)=>pairs.map(([cmd,label])=>({cmd:'!'+cmd,label}));
const sum=(a,f=x=>x)=>a.reduce((t,x)=>t+f(x),0);
const firstWord=cmd=>cmd.split(' ')[0].slice(1);
function board(rule){
  const entrant=(s,p)=>s.players.get(p.key)??rule.start(Number(p.key)||s.players.size+1);
  const join=(s,p,ctx={})=>{
    if(!s.players.has(p.key)){
      const unit=entrant(s,p);
      s.players.set(p.key,ctx.returning?{...ctx.returning,number:unit.number}:unit);
    }
    return s.players.get(p.key);
  };
  const valid=(s,text)=>!s.done&&rule.actions.some(c=>c.cmd===text);
  const hosts=options(...rule.maps.map(([id,label])=>['map '+id,label]));
  const ranking=s=>[...s.players.values(),...(s.players.size===1?[s.bot]:[])].sort((a,b)=>rule.value(b)-rule.value(a));
  return {
    individual:true,verbs:rule.verbs,personalVerbs:rule.actions.map(c=>firstWord(c.cmd)),
    interactions:rule.actions.map(c=>c.cmd),join,
    create({random=Math.random}={}){
      return {map:0,round:1,players:new Map(),bot:rule.start(0),seed:Math.floor(random()*120)};
    },
    checkout:(s,p)=>s.players.get(p.key),leave(s,key){s.players.delete(key);},
    host(s,cmd,ctx={}){
      const i=hosts.findIndex(c=>c.cmd===cmd);
      if(i===-1||s.round!==1||ctx.turn)return {error:'The map locks after the first turn.'};
      s.map=i;
      return {note:hosts[i].label+' · '+rule.maps[i][2]};
    },
    validPersonal:valid,
    personal(s,cmd,{player}){
      if(!valid(s,cmd))return {error:'Choose an available action.'};
      const u=join(s,player);
      if(u.picked===s.round)return {error:'You have already chosen this turn.'};
      u.picked=s.round;
      u.mode=rule.actions.findIndex(c=>c.cmd===cmd);
      return {note:player.label+' · '+rule.actions[u.mode].label};
    },
    parse(s,text){return !s.done&&rule.choices(s).some(c=>c.cmd===text)?text:null;},
    playerChoices(s,p,{choices,actions}){
      return [...choices,...(entrant(s,p).picked===s.round?[]:actions)];
    },
    member(s,p){return rule.member(entrant(s,p));},
    stats(s,p){
      const u=entrant(s,p);
      return {personal:rule.panel(s,u),shared:{Map:rule.maps[s.map][1],Turn:s.round+'/16',...rule.facts(s)}};
    },
    view(s){
      const table=ranking(s),leader=table[0],title=rule.maps[s.map][1];
      const v=rule.view(s,table);
      return {choices:rule.choices(s),actions:rule.actions,hostChoices:s.round===1?hosts:[],
        stats:[title,s.round+'/16',leader?rule.top(leader):'Waiting for players'],
        prompt:v.prompt,hint:v.hint+' '+rule.maps[s.map][2],seconds:27,
        scene:{round:s.round,title,map:s.map,seats:table.map(rule.public),...v.scene}};
    },
    act(s,cmd,{player,responses}={}){
      const orders=responses?.length?responses:[{player,cmd}];
      const choices=rule.choices(s);
      if(s.done||orders.some(r=>!r.player||!choices.some(c=>r.cmd===c.cmd)))return {error:'That turn is unavailable.'};
      const active=orders.map(({cmd,player})=>{
        const u=join(s,player);
        u.order=choices.findIndex(c=>c.cmd===cmd);
        return u;
      }).sort((a,b)=>a.number-b.number);
      if(s.players.size===1){s.bot.order=rule.bot(s,s.bot);active.push(s.bot);}
      const before=new Map(active.map(u=>[u,rule.value(u)]));
      const note=rule.resolve(s,active,ranking(s));
      const awards=orders.map(({player:{key}})=>{
        const u=s.players.get(key);
        return {key,points:Math.max(0,rule.value(u)-before.get(u))};
      });
      const result={note,awards,points:sum(awards,a=>a.points)};
      if(s.round<16){s.round++;return result;}
      s.done=true;
      const table=ranking(s),high=rule.value(table[0]);
      const winners=[...s.players].filter(([,u])=>rule.value(u)===high).map(([key])=>key);
      const draw=table.length>1&&table.every(u=>rule.value(u)===high);
      return {...result,end:draw?'draw':winners.length?'won':'lost',winners,
        note:(draw?'Draw':table[0]===s.bot?'Rival wins':'Winner #'+table[0].number)+' · '+rule.top(table[0])};
    }
  };
}

const races=options(['brook','Brook +2 · recharge'],['bluff','Bluff +3'],['comet','Comet +5 · costs 2']);
const paths=['Brook','Bluff','Comet'];
const events=[
  {title:'Balloon pop',moves:options(['pop red','Red'],['pop gold','Gold'],['pop blue','Blue'])},
  {title:'Cargo scale',moves:options(['load 1','One crate'],['load 2','Two crates'],['load 3','Three crates'])},
  {title:'Lantern dance',moves:options(['spin','Spin'],['hop','Hop'],['bow','Bow'])},
  {title:'Final sprint',moves:options(['stride','Keep +2'],['burn','Spend charge'],['fly','Spend crystals'])}
];
const interlude=s=>s.round%4===0?s.round/4-1:-1;
const festival=s=>events[interlude(s)];
const target=s=>(s.seed+s.map+Math.floor(s.round/4))%3;
const gust=s=>(s.seed+s.round+s.map)%3;
const gates=(s,i)=>seq(12,j=>(j+i*3+s.seed+s.map*2)%6===1?'gem':
  (j+i*2+s.seed)%5===0?'boost':(j+i+s.seed)%5===3?'trap':'track');
const medals=u=>u.distance+u.gems*2;
const party=board({
  maps:[['lagoon','Pearl Lagoons','Brook also earns a crystal.'],
    ['peak','Ember Peak','Bluff ignores traps.'],['aurora','Aurora Pass','Comet needs just 1 charge.']],
  verbs:['brook','bluff','comet','pop','load','spin','hop','bow','stride','burn','fly'],
  actions:options(['spring','Trade gem for +3'],['magnet','Double crystal pickup'],['guard','Block traps']),
  start:number=>({number,distance:0,gems:1,energy:3,lane:(number+2)%3,mode:1,report:'On the grid'}),
  value:medals,top:u=>medals(u)+' medals',
  public:u=>({number:u.number,distance:u.distance,gems:u.gems,lane:u.lane,energy:u.energy,score:medals(u)}),
  member:u=>({role:['Jumper','Collector','Shield'][u.mode],level:1+Math.floor(u.distance/12),detail:u.report}),
  panel:(s,u)=>({Route:paths[u.lane],Distance:u.distance,Charge:u.energy,Crystals:u.gems,Medals:medals(u)}),
  facts:s=>({Stage:festival(s)?.title??'Race',Tailwind:paths[gust(s)],'Comet cost':s.map===2?1:2}),
  choices(s){
    const event=festival(s);
    if(event)return event.moves;
    return s.map===2?[...races.slice(0,2),{cmd:'!comet',label:'Comet +5 · costs 1'}]:races;
  },
  view(s){
    const n=interlude(s),wind=gust(s),t=target(s);
    const detail=[
      ['Pop a balloon. Least picked earns 5 steps.','Every colour gives a crystal. Less crowded colours fly farther.'],
      ['Load up to 5 weight. Each crate weighs '+(t+1)+'.','Two steps per crate within the limit. Overweight earns one charge instead.'],
      ['Follow '+['spin → hop → bow','hop → bow → spin','bow → spin → hop'][t]+'. Repeat the middle move.','Correct rhythm earns 4 steps and a crystal.'],
      ['Finale · convert charge or crystals into steps.','Stride 2, burn all charge for 2 steps each, or fly 3 per crystal. Unspent crystals count for 2.']
    ][n];
    return {prompt:detail?.[0]??paths[wind]+' tailwind +1 · Gold ramps +2 · Red traps −2.',
      hint:detail?.[1]??'Most medals wins. Steps count 1, crystals 2. Brook restores 2 charge. Dry Comet coasts 1. Spring trades a crystal for 3 steps. Magnet doubles crystal pickups.',
      scene:{paths:paths.map((_,i)=>gates(s,i)),wind,event:festival(s)?.title??'',clue:detail?.[0]??'',target:t}};
  },
  bot(s,u){
    const n=interlude(s);
    if(n>=0)return [target(s),0,1,1][n];
    return u.energy>=2?2:gust(s)===1?1:0;
  },
  resolve(s,crew){
    const n=interlude(s),t=target(s);
    const counts=seq(3,i=>crew.filter(u=>u.order===i).length);
    for(const u of crew){
      const i=u.order;
      let steps=0;
      if(n===0){steps=counts[i]===Math.min(...counts.filter(Boolean))?5:2;u.gems++;}
      else if(n===1){
        if((i+1)*(t+1)<=5)steps=(i+1)*2;
        else u.energy++;
      }else if(n===2){
        if(i===(t+1)%3){steps=4;u.gems++;}
      }else if(n===3){
        if(i===0)steps=2;
        if(i===1){steps=u.energy*2;u.energy=0;}
        if(i===2){steps=u.gems*3;u.gems=0;}
      }else{
        u.lane=i;
        const cost=s.map===2?1:2;
        if(i===0){steps=2;u.energy+=2;if(!s.map)u.gems++;}
        if(i===1)steps=3;
        if(i===2){
          if(u.energy>=cost){steps=5;u.energy-=cost;}else steps=1;
        }
        if(i===gust(s))steps++;
        if(!u.mode&&u.gems){u.gems--;steps+=3;}
        const tile=gates(s,i)[(u.distance+steps)%12];
        if(tile==='gem')u.gems+=u.mode===1?2:1;
        if(tile==='boost')steps+=2;
        if(tile==='trap'&&u.mode!==2&&!(i===1&&s.map===1))steps=Math.max(1,steps-2);
      }
      u.distance+=steps;u.energy=Math.min(6,u.energy);
      u.report='+'+steps+' · '+medals(u)+' medals';
    }
    return (n>=0?festival(s).title:paths[gust(s)]+' tailwind')+' · '+counts.join(' / ');
  }
});

const borough=['Quay','Gardens','Heights'];
const bid=[3,6,9,0];
const visit=s=>(s.round-1)%4;
const rush=s=>(s.seed+s.round+s.map)%3;
const rent=(s,j)=>1+Number(j===rush(s))+Number(j===s.map);
const price=(s,d)=>4+rent(s,d.zone);
const bonus=u=>{
  const buildings=seq(3,i=>new Set(u.deeds.filter(d=>d.zone===i).map(d=>d.block)).size);
  return sum(buildings,n=>[0,0,2,6,11][n])+Math.min(...buildings)*4;
};
const worth=u=>u.cash+sum(u.deeds,d=>d.level===2?8:5)+bonus(u);
const estate=board({
  maps:[['docks','Tidewater','Quay rent +1.'],['park','Glass Gardens','Gardens rent +1.'],['peak','Skyline','Heights rent +1.']],
  verbs:['bid','sell'],
  actions:options(['quay','Move to Quay'],['gardens','Move to Gardens'],['heights','Move to Heights']),
  start:number=>({number,mode:(number+2)%3,cash:16,deeds:[],rent:0,sold:0,report:'Open for bids'}),
  value:worth,top:u=>'$'+worth(u)+' net',
  public:u=>({number:u.number,zone:u.mode,deeds:u.deeds.map(d=>({...d})),cash:u.cash,value:worth(u),block:u.block??0}),
  member:u=>({role:borough[u.mode],level:1+Math.floor(u.deeds.length/2),detail:u.report}),
  panel:(s,u)=>({
    Cash:'$'+u.cash,
    Blocks:borough.map((name,i)=>name[0]+' '+(u.deeds.filter(d=>d.zone===i).map(d=>d.block+1).sort().join('')||'–')).join(' · '),
    Sets:'$'+bonus(u),'Rent earned':'$'+u.rent,Wealth:'$'+worth(u)
  }),
  facts:s=>({Block:visit(s)+1,Rush:borough[rush(s)],Quay:'$'+rent(s,0),Gardens:'$'+rent(s,1),Heights:'$'+rent(s,2)}),
  choices:()=>options(['bid 3','Offer $3'],['bid 6','Offer $6'],['bid 9','Offer $9'],['sell','List your oldest deed']),
  view(s){
    return {prompt:'Block '+(visit(s)+1)+' · '+borough[rush(s)]+' rush · choose district, then bid.',
      hint:'Take $4 a turn. Each district sells one lot per 5 bidders citywide. Pay rent on visits. Buildings score $5, upgrades $8. Collect different blocks for set bonuses. Sell returns $5–7.',
      scene:{block:visit(s),rush:rush(s),rents:seq(3,i=>rent(s,i))}};
  },
  bot(s,u){
    u.mode=rush(s);
    return u.cash<3?3:(s.round%3?1:0);
  },
  resolve(s,crew,all){
    const block=visit(s);
    let sold=0,leases=0,paid=0;
    const exchange=seq(3,()=>[]);
    const lots=Math.max(1,Math.ceil(crew.length/5));
    // Rotate equal offers before each auction. No tie depends on chat latency.
    const offset=(s.round+s.seed)%crew.length;
    const order=crew.slice(offset).concat(crew.slice(0,offset));
    for(const u of crew){
      u.cash+=4;u.block=block;
      const landlords=all.filter(v=>v!==u&&v.deeds.some(d=>d.zone===u.mode&&d.block===block));
      if(landlords.length){
        const owner=landlords[(u.number+s.round)%landlords.length];
        const service=owner.deeds.find(d=>d.zone===u.mode&&d.block===block);
        const fee=Math.min(u.cash,rent(s,u.mode)+service.level-1);
        u.cash-=fee;owner.cash+=fee;owner.rent+=fee;paid+=fee;
      }
    }
    for(const u of order){
      if(u.order!==3){u.report='Outbid · kept cash';continue;}
      const deed=u.deeds.shift();
      if(!deed){u.cash+=1;u.report='Brokerage +$1';continue;}
      const proceeds=price(s,deed);
      exchange[deed.zone].push(deed);
      sold++;u.sold++;u.cash+=proceeds;u.report='Sold for $'+proceeds;
    }
    for(let zone=0;zone<3;zone++){
      const buyers=order.filter(u=>u.mode===zone&&u.order!==3&&u.cash>=bid[u.order])
        .sort((a,b)=>bid[b.order]-bid[a.order]);
      let available=lots;
      for(const u of buyers){
        const deed=exchange[zone][0]??{zone,block,level:1};
        const current=u.deeds.find(d=>d.zone===zone&&d.block===deed.block);
        if(current?.level===2){u.report='Tower complete';continue;}
        if(exchange[zone].length)exchange[zone].shift();
        else if(available)available--;else break;
        const cost=bid[u.order];
        if(current)current.level=2;
        else u.deeds.push({...deed});
        u.cash-=cost;leases++;
        u.report=(current?'Upgrade':'Block '+(deed.block+1))+' · $'+cost;
      }
    }
    return leases+' deals · '+sold+' listed · $'+paid+' rent';
  }
});
export const games={party,estate};
