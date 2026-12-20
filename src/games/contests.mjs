// Competitive games use one order per player per turn. Bots are simulation
// entities only. They never receive a player key, a login or a room award.
const pick=(cmd,label)=>({cmd:'!'+cmd,label});
const die=random=>1+Math.floor(random()*4);
const cap=(n,limit)=>Math.max(0,Math.min(n,limit));
const sum=values=>values.reduce((a,b)=>a+b,0);
const human=(s,p)=>s.people.find(m=>m.key===p.key);
const number=p=>Number(p.key)||0;
const fresh=()=>({people:[],round:0});
function roster(make) {
  return {
    individual:true,
    join(s,p){
      if(!human(s,p)) s.people.push({key:p.key,label:p.label,...make(s)});
    },
    leave(s,key){s.people=s.people.filter(p=>p.key!==key);}
  };
}
function orders(game,s,cmd,ctx){
  const input=ctx.responses??[{player:ctx.player,cmd}];
  return input.map(({player,cmd})=>{
    game.join(s,player);
    return {p:human(s,player),cmd};
  });
}
function outcome(s,awards,note,end,winners){
  s.round++;
  return {note,end,...(end&&winners!==undefined?{winners}:{}),awards,points:sum(awards.map(a=>a.points)),delay:end?0:2};
}
const maps={
  studio:{title:'Studio Row',bonus:'Spotlight +3',perk:3},
  harbour:{title:'Harbour Lights',bonus:'Ferry +3 steps',perk:5},
  grove:{title:'Moon Grove',bonus:'Saplings +1/lap',perk:9}
};
const basePawn=()=>({coins:10,stars:0,pos:0,laps:0,gifts:0});
const property=(s,p)=>s.deeds.filter(k=>k===p.key).length;
const worth=(s,p)=>p.coins+4*property(s,p)+(p.shop?.level||0);
const mini=s=>s.party&&s.round%3===2;
const rank=(s,p)=>s.party?p.stars*10000+p.coins:worth(s,p);
const table=s=>[...s.people,...(s.people.length<=1?[s.bot]:[])].sort((a,b)=>rank(s,b)-rank(s,a));
const routes=['roll','path high','path low'];
const squares=['Start','Studio','Blue','Perk','Shop','Blue','Gate','Stage','Red','Blue','Cafe','Red','Hub','Blue','Tower','Red'];
function board(party){
  const purchase=party?'star':'buy';
  return {
    ...roster(basePawn),
    verbs:['roll','path',purchase,'dodge'],
    create({random}){
      return {...fresh(),party,map:'studio',roll:die(random),safe:1+Math.floor(random()*3),
        deeds:Array(16).fill(''),bot:{...basePawn(),key:'cpu',label:'Pip CPU'}};
    },
    host(s,cmd,ctx){
      const key=cmd.slice(5);
      if(s.round||ctx.turn||!cmd.startsWith('!map ')||!Object.hasOwn(maps,key)) return {error:'Choose a board before rolling.'};
      s.map=key;
      return {note:maps[key].title+' · '+maps[key].bonus};
    },
    leave(s,key){
      s.people=s.people.filter(p=>p.key!==key);
      s.deeds=s.deeds.map(k=>k===key?'':k);
    },
    member(s,player){
      const p=human(s,player)??basePawn();
      return {level:party?1+p.laps:p.shop?.level||1,
        role:party?'Star seeker':p.shop?['Trader','Shopkeeper','Magnate'][p.shop.level-1]:'Producer',
        detail:p.coins+'c · '+(party?p.stars+' stars':p.shop?'shop #'+p.shop.tile:property(s,p)+' deeds')+' · #'+p.pos};
    },
    stats(s,player){
      const p=human(s,player)??basePawn();
      return {personal:{Coins:p.coins,Tile:p.pos,Laps:p.laps,...(party?{Stars:p.stars}:{Properties:property(s,p),'Net worth':worth(s,p)})},
        shared:{Board:maps[s.map].title,Round:s.round+'/12',Next:mini(s)?'Dodge':s.roll+(s.roll===1?' step':' steps'),Perk:maps[s.map].bonus}};
    },
    view(s){
      const {title,perk,bonus}=maps[s.map];
      const dodge=mini(s);
      const tiles=squares.map((name,i)=>i===perk?'Perk':i===3?'Blue':party?
        (i===6?'Star':i%2===1&&i!==13?'Red':i?'Blue':'Start'):name);
      const owners=s.deeds.map(k=>k?[...s.people,s.bot].find(p=>p.key===k)?.label:null);
      const markets=party?[]:tiles.map((_,i)=>{
        const shops=s.people.filter(p=>p.shop?.tile===i);
        return {shops:shops.map(p=>({number:number(p),level:p.shop.level})),
          tier:Math.max(0,...shops.map(p=>p.shop.level)),traffic:s.traffic?.[i]||0};
      });
      return {scene:{map:s.map,title,party,tiles,owners,markets,bonus,roll:s.roll,safe:s.safe,dodge,
          round:s.round,pawns:table(s).map(p=>({number:number(p),bot:p===s.bot,label:p.label,pos:p.pos,coins:p.coins,value:party?p.stars:worth(s,p)}))},
        stats:[title,'Round '+Math.min(12,s.round+1)+'/12',dodge?'Dodge':s.roll+(s.roll===1?' step':' steps')],
        prompt:dodge?'Anvils falling! Choose the glowing safe lane for 4 coins.':party?
          'Cross tile 6 with !star and 8 coins. Most stars wins, then coins.':
          'Run a shop on a busy tile. Buy a deed on landing for 4 coins.',
        choices:dodge?[1,2,3].map(n=>pick('dodge '+n,'Lane '+n)):
          [pick(routes[0],'Move '+s.roll),pick(routes[1],'+2 steps · −1c'),pick(routes[2],'−1 step · +1c'),pick(purchase,party?'Cross 6 · 8c':'Land & buy · 4c')],
        hostChoices:s.round?[]:Object.entries(maps).map(([id,m])=>pick('map '+id,m.title)),
        hint:'The die applies to everyone. High costs 1, low earns 1. Laps pay 3. '+bonus+'. '+
          (party?'Blue +2, red −1. Use !star on a crossing of 6. Dodge every third round.':
            'Buy a named property on landing. Rent is 2, capped at 8 per property per turn. Highest wealth wins.'),
        seconds:dodge?35:20};
    },
    act(s,cmd,ctx){
      const moves=orders(this,s,cmd,ctx);
      if(s.people.length===1) moves.push({p:s.bot,cmd:mini(s)?'!dodge '+(s.round%2?s.safe:1):'!'+purchase});
      if(s.people.length>1) s.deeds=s.deeds.map(k=>k==='cpu'?'':k);
      const awards=[],events=[],rents=Array(16).fill(0);
      const map=maps[s.map],tiles=this.view(s).scene.tiles;
      // Rotate tie priority when two players reserve a property together.
      moves.sort((a,b)=>s.people.indexOf(a.p)-s.people.indexOf(b.p));
      moves.push(...moves.splice(0,s.round%moves.length));
      for(const {p,cmd:move} of moves){
        const before=p.coins,stars=p.stars,equipment=tool(s,p);
        const extra=equipment==='!spring'||equipment==='!tram',safe=equipment==='!booth';
        if(mini(s)){
          if(move==='!dodge '+s.safe){p.coins+=extra?6:4;events.push(p.label+' dodged');}
          else if(safe)p.coins+=2;
        }else{
          const fast=move==='!path high'&&p.coins>0;
          const slow=move==='!path low';
          const steps=Math.max(1,s.roll+2*fast-slow)+Number(extra);
          p.coins+=Number(slow)-fast;
          let finish=p.pos+steps;
          if(s.map==='harbour'&&finish%16===map.perk) finish+=3;
          if(finish>=16){p.laps++;p.coins+=3+p.gifts;}
          if(party&&move==='!star'&&p.coins>=8&&p.pos<6&&finish>=6){
            p.coins-=8;p.stars++;events.push(p.label+' bought a star');
          }
          p.pos=finish%16;
          const tile=tiles[p.pos],owner=s.deeds[p.pos];
          if(tile==='Perk'){
            if(s.map==='studio')p.coins+=3;
            if(s.map==='grove')p.gifts++;
          }else if(tile==='Blue')p.coins+=2+Number(safe);
          else if(tile==='Red')p.coins=Math.max(0,p.coins-Number(!safe));
          else if(!party&&tile!=='Gate'&&tile!=='Start'){
            if(owner&&owner!==p.key){
              // High traffic never empties fifty wallets into one player's purse.
              const rent=Math.min(2,p.coins,8-rents[p.pos]);
              const landlord=[...s.people,s.bot].find(x=>x.key===owner);
              if(landlord&&rent){rents[p.pos]+=rent;p.coins-=rent;landlord.coins+=rent;events.push(p.label+' paid '+rent+' to '+landlord.label);}
            }else if(!owner&&move==='!buy'&&p.coins>=4){
              p.coins-=4;s.deeds[p.pos]=p.key;events.push(p.label+' bought '+tile);
            }
          }
        }
        if(p!==s.bot) awards.push({key:p.key,points:Math.max(0,p.coins-before)+8*(p.stars-stars)});
      }
      // Shops sell to other moving pawns (including the solo CPU). A busy
      // shop collects once per turn regardless of audience size. The game
      // funds sales, so stacked shops never drain the visiting player's purse.
      if(!party){
        s.traffic=Array(16).fill(0);
        for(const {p} of moves)s.traffic[p.pos]++;
        const moving=new Set(moves.map(m=>m.p));
        for(const p of s.people){
          if(!p.shop)continue;
          const {tile,level}=p.shop;
          const visitors=s.traffic[tile]-Number(moving.has(p)&&p.pos===tile);
          if(!visitors)continue;
          p.shop.sales+=level;
          p.coins+=level;
          awards.push({key:p.key,points:level});
          events.push(p.label+' sold +'+level+' at #'+tile);
        }
      }
      const dieResult=s.roll,safeLane=s.safe;
      s.roll=die(ctx.random);s.safe=1+Math.floor(ctx.random()*3);
      const summary=events[0]||(mini(s)?'Safe lane '+safeLane:'Die '+dieResult+' · '+moves.length+' pawns moved');
      if(s.round<11) return outcome(s,awards,summary);
      const sorted=table(s),winners=sorted.filter(p=>rank(s,p)===rank(s,sorted[0]));
      const winner=winners[0];
      return outcome(s,awards,(winners.length>1?'Shared win · ':winner.label+' wins · ')+
        (party?winner.stars+(winner.stars===1?' star · ':' stars · ')+winner.coins+' coins':worth(s,winner)+' net worth'),
        winners.length>1?'draw':winner===s.bot?'lost':'won',winners.filter(p=>p!==s.bot).map(p=>p.key));
    }
  };
}

const names=['Blades','Chain','Beam'];
const threats=['Swarm','Splitters','Brutes'];
const horde={
  ...roster(()=>({kills:0,build:[0,0,0]})),
  verbs:['1','2','3'],
  create({random}){
    return {...fresh(),hp:12,build:[0,0,0],kills:0,enemy:Math.floor(random()*3),last:-1,hit:0};
  },
  member(s,p){
    const member=human(s,p);
    return {role:member?.kills?names[member.build.indexOf(Math.max(...member.build))]:'Pilot',
      level:1+(member?sum(member.build):0),detail:(member?.kills??0)+' defeats'};
  },
  stats(s,p){
    const m=human(s,p);
    return {personal:{Defeats:m?.kills??0,Blades:m?.build[0]??0,Chain:m?.build[1]??0,Beam:m?.build[2]??0},
      shared:{Hull:s.hp+'/12',Waves:s.round+'/8',Threat:threats[s.enemy],'Team defeats':s.kills}};
  },
  view(s){
    return {scene:{mode:'horde',round:s.round,hp:s.hp,build:s.build,kills:s.kills,enemy:s.enemy,last:s.last,hit:s.hit,
        pilots:s.people.map(p=>({number:number(p),loadout:p.build.indexOf(Math.max(...p.build)),kills:p.kills}))},
      stats:['Wave '+Math.min(s.round+1,8)+'/8','Hull '+s.hp+'/12',s.kills+' defeated'],
      prompt:'Counter '+threats[s.enemy].toLowerCase()+' with '+names[s.enemy].toLowerCase()+'. Three ranks evolve a weapon.',
      choices:names.map((n,i)=>pick(i+1,n+' · Lv '+s.build[i])),seconds:20,
      hint:'Each viewer equips one weapon per wave. Blades stop swarms, chain stops splitters, beam stops brutes. Each unique weapon levels up. One pilot in three must counter. Survive the eighth wave to stop the elite.'};
  },
  act(s,cmd,ctx){
    const moves=orders(this,s,cmd,ctx),awards=[],unique=new Set();
    let counters=0;
    for(const {p,cmd} of moves){
      const k=+cmd.slice(1)-1;
      if(k===s.enemy)counters++;
      if(!unique.has(k))s.build[k]++;
      unique.add(k);p.build[k]++;
      const points=2+s.build[k]+(k===s.enemy?5:0);
      p.kills+=points;s.kills+=points;awards.push({key:p.key,points});
    }
    const mines=workers(s,'!mine');
    for(const p of mines){
      p.kills+=4;s.kills+=4;awards.push({key:p.key,points:4});
    }
    counters+=Math.floor(mines.length/4);
    const weld=workers(s,'!weld').length>=Math.ceil(moves.length/4);
    const matched=counters>=Math.ceil(moves.length/3);
    s.hit=Math.max(0,(matched?1:4)+(s.round===7?2:0)-(s.build[s.enemy]>=3?1:0)-Number(weld));
    s.hp=Math.max(0,s.hp-s.hit);
    s.last=matched?s.enemy:[...unique][0];
    const note=names[s.enemy]+' · '+counters+'/'+Math.ceil(moves.length/3)+' counters · −'+s.hit+' hull';
    s.enemy=(s.enemy+1+Math.floor(ctx.random()*2))%3;
    return outcome(s,awards,!s.hp?'Hull breached · '+s.kills+' defeated':s.round===7?
      'Elite down · Build '+s.build.join(' / '):note,!s.hp?'lost':s.round===7?'won':null);
  }
};

const raid={
  ...roster(()=>({focus:0,damage:0,saves:0,heals:0})),
  verbs:['guard','heal','ult'],
  create({random}){return {...fresh(),hp:28,target:Math.floor(random()*3),pillars:[4,4,4],last:null};},
  member(s,player){
    const m=human(s,player);
    return {role:m?.heals>m?.saves?'Restorer':'Warden',level:1+Math.floor((m?.damage??0)/5),
      detail:(m?.damage??0)+' hits · '+(m?.focus??0)+' focus'};
  },
  stats(s,player){
    const m=human(s,player);
    return {personal:{Damage:m?.damage??0,Saves:m?.saves??0,Focus:m?.focus??0,Repairs:m?.heals??0},
      shared:{Beast:s.hp+'/28',Pillars:s.pillars.join(' / '),Target:s.target+1}};
  },
  host(s,cmd){
    const n=Number(cmd.slice(6))-1;
    if(!/^!slam [1-3]$/.test(cmd)||!s.pillars[n])return {error:'Target a standing pillar.'};
    s.target=n;
    return {note:'Host targets pillar '+(n+1)};
  },
  view(s){
    const standing=s.pillars.flatMap((hp,i)=>hp?[i+1]:[]);
    return {scene:{hp:s.hp,pillars:s.pillars,target:s.target,last:s.last,
        defenders:s.people.map(p=>({number:number(p),station:p.station,focus:p.focus}))},
      stats:['Boss '+s.hp+'/28',standing.length+' pillars','Strike '+Math.min(10,s.round+1)+'/10'],
      prompt:'Slam on pillar '+(s.target+1)+'! Guard it to bank focus or unleash a charged strike.',
      choices:[...standing.map(n=>pick('guard '+n,'Guard '+n)),pick('ult','Spend 2 focus')],
      actions:[pick('heal','Repair weakest')],seconds:20,
      hostChoices:standing.map(n=>pick('slam '+n,'Slam pillar '+n)),
      hint:'A quarter of active players must guard the lit pillar. A block gives +1 focus. !ult uses 2 focus to hit for 8. !heal repairs 2. Fell the beast in ten strikes before every pillar breaks.'};
  },
  parse(s,cmd){
    if(cmd==='!guard')return cmd+' '+(s.target+1);
    return cmd==='!heal'||cmd==='!ult'||(/^!guard [1-3]$/.test(cmd)&&s.pillars[+cmd.slice(-1)-1])?cmd:null;
  },
  act(s,cmd,ctx){
    const moves=orders(this,s,cmd,ctx),awards=[];
    let guards=0,damage=0;
    for(const {p,cmd} of moves){
      let hit=1;
      p.station=cmd.startsWith('!guard ')?+cmd.at(-1)-1:s.target;
      if(cmd==='!guard '+(s.target+1)||cmd==='!guard'){
        guards++;p.saves++;p.focus=Math.min(2,p.focus+1);hit=2;
      }else if(cmd==='!heal'){
        const weakest=Math.min(...s.pillars.filter(Boolean)),i=s.pillars.indexOf(weakest);
        p.station=i<0?s.target:i;
        if(weakest<4){s.pillars[i]=Math.min(4,weakest+2);p.heals++;}
      }else if(cmd==='!ult'&&p.focus===2){p.focus=0;hit=8;}
      damage+=hit;p.damage+=hit;awards.push({key:p.key,points:hit});
    }
    // Extra raiders share the target's armour. Every contributor keeps full personal credit.
    const needed=Math.ceil(moves.length/4),saved=guards>=needed;
    const dealt=Math.ceil(damage*Math.sqrt(Math.min(4,moves.length))/moves.length);
    s.hp=Math.max(0,s.hp-dealt);
    s.last={target:s.target,saved,dealt,guards,needed};
    const sealed=workers(s,'!seal').length>=needed;
    if(!saved&&s.hp)s.pillars[s.target]=Math.max(0,s.pillars[s.target]-3+Number(sealed));
    const standing=s.pillars.flatMap((hp,i)=>hp?[i]:[]);
    const note=(saved?'Blocked':'Slam')+' on '+(s.target+1)+' · '+guards+'/'+needed+' guards · '+dealt+' damage';
    s.target=standing[Math.floor(ctx.random()*standing.length)]??s.target;
    return outcome(s,awards,!s.hp?'The beast falls · '+standing.length+' pillars saved':!standing.length?
      'All pillars fell':s.round===9?'The beast escaped':note,!s.hp?'won':!standing.length||s.round===9?'lost':null);
  }
};

const banners=['Lake','Ember'];
const formations=['!flank left','!shieldwall','!flank right','!charge','!firearrows'];
const regiment={
  ...roster(s=>({team:Number(s.people.filter(p=>!p.team).length>s.people.filter(p=>p.team).length),honours:0,orders:0})),
  verbs:['flank','shieldwall','charge','firearrows'],
  parse(s,cmd){return formations.includes(cmd)?cmd:null;},
  create({random}){return {...fresh(),hills:[0,0,0],morale:[8,8],cpu:Math.floor(random()*5),last:[]};},
  member(s,p){
    const m=human(s,p);
    return {role:m?banners[m.team]+' guard':'Captain',level:1+(m?.honours??0),detail:(m?.orders??0)+(m?.orders===1?' order':' orders')};
  },
  stats(s,p){
    const m=human(s,p);
    return {personal:{Banner:banners[m?.team]??'Pending',Orders:m?.orders??0,Honours:m?.honours??0},
      shared:{Lake:s.morale[0],Ember:s.morale[1],'Hill control':s.hills.join(' / ')}};
  },
  view(s){
    const cpu=[0,1].find(i=>!s.people.some(p=>p.team===i))??-1;
    return {scene:{hills:s.hills,morale:s.morale,cpu:s.people.length?cpu:1,plan:formations[s.cpu].slice(1),last:s.last,
        captains:s.people.map(p=>({number:number(p),team:p.team,lane:p.lane}))},
      stats:['Lake '+s.morale[0],'Ember '+s.morale[1],'Order '+Math.min(7,s.round+1)+'/7'],
      prompt:'Hold two hills at once or break the other banner’s morale.',
      choices:[pick('flank left','West +2'),pick('shieldwall','Centre +2'),pick('flank right','East +2'),pick('charge','All +1')],
      actions:[pick('firearrows','Counter charge')],seconds:20,
      hint:'Blue holds positive hills, red negative. Reach ±3 to capture. Three or more orders outnumbering a flank add 1. !firearrows breaks !charge. !shieldwall recovers 1 morale. Hold two or lead after order seven.'};
  },
  act(s,cmd,ctx){
    const moves=orders(this,s,cmd,ctx);
    for(let team=0;team<2;team++)if(!moves.some(m=>m.p.team===team))
      moves.push({p:{team},cmd:formations[s.cpu]});
    // In mass battles the more concentrated flank receives one extra push.
    const strength=[0,1].map(t=>formations.map(cmd=>moves.filter(m=>m.p.team===t&&m.cmd===cmd).length));
    const issued=[0,1].map(t=>new Set(moves.filter(m=>m.p.team===t).map(m=>formations.indexOf(m.cmd))));
    const [drums,clinics]=deployment(s,'regiment');
    const power=issued.map((actions,t)=>{
      const counter=issued[1-t].has(4)&&actions.has(3);
      s.morale[t]=cap(s.morale[t]+actions.has(1)+Number(clinics.teams[t]>clinics.teams[1-t])-(counter?3:0),8);
      return [0,1,2].map(i=>2*actions.has(i)+Number(!counter&&actions.has(3))+
        Number(strength[t][i]>=3&&strength[t][i]>strength[1-t][i])+Number(drums.lanes[i][t]>drums.lanes[i][1-t]));
    });
    s.hills=s.hills.map((value,i)=>cap(3+value+power[0][i]-power[1][i],6)-3);
    const held=[3,-3].map(n=>s.hills.filter(v=>v===n).length);
    s.morale=s.morale.map((m,i)=>Math.max(0,m-held[1-i]));
    const awards=[];
    for(const {p,cmd} of moves){
      if(!p.key) continue;
      const k=formations.indexOf(cmd),other=1-p.team;
      const won=k<3?power[p.team][k]>power[other][k]:k===3?!issued[other].has(4):issued[other].has(3);
      p.lane=k<3?k:(number(p)+s.round)%3;
      p.orders++;p.honours+=won;awards.push({key:p.key,points:1+Number(won)});
    }
    s.last=issued.map(list=>[...list]);
    s.cpu=(s.cpu+1+Math.floor(ctx.random()*4))%5;
    const finished=held.some(n=>n>=2)||s.morale.includes(0)||s.round===6;
    const score=sum(s.hills)+s.morale[0]-s.morale[1]+10*(held[0]-held[1]);
    const winner=held[0]>=2||!s.morale[1]&&s.morale[0]?0:held[1]>=2||!s.morale[0]&&s.morale[1]?1:score===0?-1:Number(score<0);
    return outcome(s,awards,finished?(winner<0?'Stalemate':banners[winner]+' controls the ridge'):
      'Hill control · '+s.hills.join(' / '),finished?winner<0?'draw':s.people.some(p=>p.team===winner)?'won':'lost':null,
      winner<0?undefined:s.people.filter(p=>p.team===winner).map(p=>p.key));
  }
};

const vitality=job=>job==='Iron'?17:14;
const fighter=(s,job='Storm')=>({hp:s.round?0:vitality(job),kills:0,charge:0,job,action:'',out:s.round>0});
const bots=['Bolt','Pip','Yew'].map((label,i)=>({...fighter({round:0},i?'Iron':'Storm'),label:label+' CPU',cpu:true}));
const field=s=>s.people.length||s.round?[...s.people,...s.bots]:[];
const active=s=>field(s).filter(p=>!p.out);
// Storm wards protect a shifting subset of large heats. The next wards
// are visible before anyone commits a skill, so fighters can skip a guard.
const sheltered=(s,i,count)=>count>=8&&(i+2*s.round)%5===0;
const arena={
  ...roster(fighter),
  individual:true,capacity:50,verbs:['q','w','e','r'],personalVerbs:['class'],
  create(){return {...fresh(),bots:[],feed:'',winner:'',leader:''};},
  join(s,p){
    if(human(s,p)) return;
    s.people.push({key:p.key,label:p.label,...fighter(s)});
    if(!s.round)s.bots=s.people.length===1?bots.map(b=>({...b})):[];
  },
  leave(s,key){
    s.people=s.people.filter(p=>p.key!==key);
    if(!s.round){s.bots=s.people.length===1?bots.map(b=>({...b})):[];return;}
    if(active(s).length<2||!s.people.some(p=>!p.out)){
      const champion=active(s)[0];
      s.winner=champion?.label||'No survivor';
      return {end:champion&&!champion.cpu?'won':'lost',note:s.winner+' · Last standing',winners:champion&&!champion.cpu?[champion.key]:[]};
    }
  },
  canMove(s,p){return !(human(s,p)?.out??Boolean(s.round));},
  validPersonal(s,text){return s.round===0&&/^!class (iron|storm)$/.test(text);},
  personal(s,cmd,{player}){
    const p=human(s,player);
    if(!this.validPersonal(s,cmd))return {error:'Choose storm or iron before the first clash.'};
    p.job=cmd==='!class iron'?'Iron':'Storm';p.hp=vitality(p.job);
    return {note:player.label+' chose '+p.job};
  },
  member(s,p){
    const m=human(s,p);
    return {role:m?.out?'Eliminated':m?.job??'Fighter',level:1+(m?.kills??0),
      detail:(m?.hp??0)+' HP · '+(m?.kills??0)+' KOs'};
  },
  stats(s,p){
    const m=human(s,p);
    return {personal:{Class:m?.job??'Pending',HP:m?.hp??0,KOs:m?.kills??0,Charge:(m?.charge??0)+'/2'},
      shared:{Alive:active(s).length,Clashes:s.round,Storm:Math.max(0,s.round-2)}};
  },
  view(s){
    const storm=Math.max(0,s.round-2),standing=active(s);
    return {scene:{mode:'arena',round:s.round,storm,feed:s.feed,winner:s.winner,leader:s.leader,
        fighters:field(s).map(p=>({number:number(p),bot:!!p.cpu,hp:p.hp,label:p.label,kills:p.kills,job:p.job,
          action:p.action,charge:p.charge,ward:!p.out&&sheltered(s,standing.indexOf(p),standing.length)}))},
      stats:['Clash '+(s.round+(s.winner?0:1)),active(s).length+' alive','Storm −'+storm],
      choices:[pick('q','Attack'),pick('w','Guard'),pick('e','Skip target'),pick('r','Burst · 2')],
      actions:s.round?[]:[pick('class storm','Power'),pick('class iron','Vitality')],seconds:16,
      prompt:s.round?'Attack clockwise. Each knockout adds +1 damage. Last standing wins.':
        'Join before the first clash. Storm hits harder. Iron has 3 extra HP.',
      hint:'!q hits the next survivor. !e skips a rival. !w blocks 5. Blue wards absorb 2 more in large heats. !r spends 2 charge to burst. Other moves gain 1 charge. Storm damage grows after clash three. Each KO adds +1 damage up to four.'};
  },
  act(s,cmd,ctx){
    const moves=orders(this,s,cmd,ctx);
    const live=active(s),hits=live.map(()=>[]),awards=[],feed=[];
    for(const [i,p] of live.entries()){
      const action=p.cpu?['q','e','w','q'][(i+s.round)%4]:moves.find(m=>m.p===p)?.cmd.slice(1)??'w';
      const burst=action==='r'&&p.charge===2;
      p.action=action;
      p.charge=burst?0:Math.min(2,p.charge+1);
      const points=(burst?7:action==='q'?4:action==='w'?1:3)+Math.min(4,p.kills)+(p.job==='Storm');
      const index=(i+(action==='e'&&live.length>2?2:1))%live.length;
      hits[index].push({p,points});
    }
    // Resolve simultaneously, with highest damage taking knockout credit.
    for(const [i,p] of live.entries()){
      const total=sum(hits[i].map(h=>h.points));
      const shield=(p.action==='w'?5:0)+(sheltered(s,i,live.length)?2:0)+(tool(s,p)==='!shell'?2:0);
      p.hp=Math.max(0,p.hp-Math.max(0,total-shield)-Math.max(0,s.round-2));
      if(!p.hp){
        p.out=true;
        const killer=hits[i].sort((a,b)=>b.points-a.points)[0]?.p;
        if(killer){
          killer.kills++;
          if(!killer.cpu)awards.push({key:killer.key,points:10});
        }
        feed.push((killer?.label||'Storm')+' KO '+p.label);
      }
    }
    const standing=active(s);
    const finish=standing.length<=1||!s.people.some(p=>!p.out);
    const leaders=field(s).sort((a,b)=>b.kills-a.kills);
    s.leader=leaders[0]?.kills?leaders[0].label+' · '+leaders[0].kills:'No KOs';
    s.feed=feed[0]||'Clash '+(s.round+1)+' · '+standing.length+' left';
    if(finish)s.winner=!standing.length?'Draw':standing.length===1?standing[0].label:'CPU squad';
    return outcome(s,awards,finish?s.winner+' · KO lead '+s.leader:s.feed,finish?
      !standing.length?'draw':standing.length===1&&!standing[0].cpu?'won':'lost':null,
      standing.length?standing.filter(p=>!p.cpu).map(p=>p.key):undefined);
  }
};


// Field actions are public and immediate. Their own once-per-turn limit never
// consumes or discloses the main order, which remains private until resolution.
const gear={
  party:[pick('spring','Extra step'),pick('booth','Festival ticket')],
  estate:[pick('tram','Extra step'),pick('shop','Open or grow · 2c')],
  horde:[pick('mine','Blast four'),pick('weld','Patch hull')],
  raid:[pick('prism','Store focus'),pick('seal','Reinforce pillar')],
  regiment:[pick('drum','Push a hill'),pick('clinic','Restore morale')],
  arena:[pick('orb','Charge burst'),pick('shell','Armour +2')]
};
const training={
  party:'!spring adds a step or 2 coins on a safe dodge. !booth adds 1 on blue, cancels red penalties or pays 2 if hit.',
  estate:'!tram adds a step. !shop 4 opens on tile 4 for 2 coins. Repeat to grow to Lv 3, pick another tile to move. A visit from another pawn pays your level once a turn. Your level adds to final wealth.',
  horde:'!mine clears 4 enemies. Every 4 miners add one counter. One !weld per 4 active pilots prevents 1 hull damage.',
  raid:'!prism gives 1 focus before the strike. One !seal per 4 active raiders reduces an unblocked slam by 1.',
  regiment:'!drum west, centre or east. More drummers push that hill +1. More !clinic volunteers restore 1 morale.',
  arena:'!orb gives 1 charge before combat. !shell prevents 2 damage. Neither can block the storm.'
};
const tool=(s,p)=>p?.equipment?.turn===s.round?p.equipment.cmd:'';
const workers=(s,cmd)=>s.people.filter(p=>tool(s,p)===cmd);
const deployment=(s,id)=>gear[id].map(({cmd})=>{
  const staff=workers(s,cmd);
  return {cmd,users:staff.map(number),teams:[0,1].map(t=>staff.filter(p=>p.team===t).length),
    lanes:id==='regiment'&&cmd==='!drum'?[0,1,2].map(l=>[0,1].map(t=>staff.filter(p=>p.team===t&&p.equipment.lane===l).length)):[]};
});
function interactive(id,game){
  const list=gear[id],interactions=list.map(o=>o.cmd);
  const item=text=>id==='estate'&&/^!shop ([0-9]|1[0-5])$/.test(text)?list[1]:id==='regiment'&&/^!drum (west|centre|east)$/.test(text)?list[0]:list.find(o=>o.cmd===text);
  return {...game,interactions,
    personalVerbs:[...(game.personalVerbs||[]),...interactions.map(cmd=>cmd.slice(1))],
    validPersonal(s,text){return !!item(text)||!!game.validPersonal?.(s,text);},
    personal(s,text,ctx){
      const object=item(text);
      if(!object)return game.personal?.(s,text,ctx)??{error:'Choose an available station.'};
      const p=human(s,ctx.player);
      if(!p||p.out)return {error:'Join an active seat first.'};
      if(tool(s,p))return {error:'One field action this turn. Your main order is still available.'};
      const lane=['west','centre','east'].indexOf(text.split(' ')[1]);
      const cmd=object.cmd;
      if(cmd==='!shop'){
        const tile=Number(text.split(' ')[1]??((p.pos+s.roll)%16));
        const old=p.shop;
        if(p.coins<2)return {error:'Opening or relocating costs 2 coins. The tram is free.'};
        if(old?.tile===tile&&old.level===3)return {error:'Your shop is fully upgraded. Choose another tile or ride the tram.'};
        p.coins-=2;
        p.shop={tile,level:old?old.level+Number(old.tile===tile):1,sales:old?.sales||0};
      }
      if(cmd==='!prism'||cmd==='!orb'){
        const stat=cmd==='!orb'?'charge':'focus';
        if(p[stat]>=2)return {error:'Already charged. Choose the defensive station instead.'};
        p[stat]++;
      }
      p.equipment={cmd,turn:s.round,lane:lane<0?p.lane??1:lane};
      p.assists=(p.assists||0)+1;
      const target=cmd==='!shop'?' · #'+p.shop.tile+' Lv '+p.shop.level:cmd==='!drum'?' · '+['West','Centre','East'][p.equipment.lane]:'';
      return {points:1,note:p.label+' · '+object.label+target+' · '+workers(s,cmd).length+' active'};
    },
    extraStats(s,player){
      const p=human(s,player),cmd=tool(s,p);
      const info=[{label:'Field action',value:cmd?item(cmd).label:'Ready'},{label:'Actions used',value:p?.assists||0}];
      if(id==='estate')info.push({label:'My shop',value:p?.shop?'#'+p.shop.tile+' Lv '+p.shop.level:'Unbuilt'},
        {label:'Shop revenue',value:p?.shop?.sales||0});
      return info;
    },
    playerChoices(s,player,v){
      const p=human(s,player);
      return [...v.choices,...(v.actions||[]).filter(({cmd})=>{
        if(!interactions.includes(cmd))return true;
        if(tool(s,p)||cmd==='!shop'&&p?.coins<2)return false;
        return !(cmd==='!orb'&&p?.charge===2||cmd==='!prism'&&p?.focus===2);
      })];
    },
    view(s,ctx){
      const v=game.view(s,ctx);
      v.scene.objects=deployment(s,id);
      v.actions=[...list,...(v.actions||[])];
      v.hint+=' One extra action per turn. '+training[id];
      return v;
    }
  };
}
const modes={party:board(true),estate:board(false),horde,raid,arena,regiment};
export const games=Object.fromEntries(Object.entries(modes).map(([id,game])=>[id,interactive(id,game)]));
