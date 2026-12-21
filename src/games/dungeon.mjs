// Four rooms share a portal, but each hero chooses their own job, risk,
// equipment and action. Only resolved orders pay costs or earn experience.
const rooms=['Cistern','Vault','Forge','Crypt'];
const spoils=['+3 HP','+1 relic','+1 power','Full focus'];
const roles=['Warden','Seeker','Mender','Ranger'];
const arts=['Shield bash','Snare','Bloom','Volley'];
const detail=[
  'Bash for 4 power and block 3 for your room',
  'Snare for 4 power, weaken the attack and recover a relic',
  'Heal your room for 4, including fallen allies',
  'Volley for 8 power and mark the target for the next turn'
];
const maxHP=10,limit=60;
const floors=[
 {floorName:'Torch Vaults',floorHint:'!dodge counters hits of 4 or more'},
 {floorName:'Ivy Sanctum',floorHint:'Choose !path force or !path grace'},
 {floorName:'Frost Gallery',floorHint:'!break cancels a room hit'},
 {floorName:'Drowned Archive',floorHint:'!cast +3 power and 1 room shield'},
 {floorName:'Ember Foundry',floorHint:'!guard counters hits for 4 power'},
 {floorName:'Starfall Cathedral',floorHint:'!skill +4 power at 3 focus'}
];
// The dragon replaces the last guardian encounter and its floor bonus.
const finale={floorName:floors.at(-1).floorName,floorHint:'!dodge or !break Inferno'};
const enraged=s=>!!(s.boss&&s.dragon>0&&s.dragon*2<=s.dragonMax);
const encounter=s=>!s.boss?floors[s.floor-1]:enraged(s)?
 {...finale,floorHint:'Two Infernos · !dodge or !break'}:finale;
const flare=rune=>({cmd:'!flare',label:rune==='moon'?'Moon · 6 power and 4 room shield':'Sun · 13 power'});
const canClaim=(s,m,r)=>!s.boss&&r.cache>0&&!!r.rune&&!m.rune&&m.runeFloor!==s.floor;
function orderLabel(s,o){
 if(s.boss)return o;
 if(s.floor===4&&o.cmd==='!cast')return command('cast','1 relic · 9 power and 1 room shield');
 if(s.floor===5&&o.cmd==='!guard')return command('guard','Shield your room · counter hits for 4 power');
 if(s.floor===6&&o.cmd==='!skill')return {...o,label:o.label+' · +4 power at 3 focus'};
 return o;
}
const cap=(value,max)=>Math.min(Math.max(0,value),max);
const heroList=s=>Object.entries(s.members);
const title=s=>s[0].toUpperCase()+s.slice(1);
const command=(cmd,label)=>({cmd:'!'+cmd,label});
const orders=[
 command('strike','Attack · gain focus'),command('guard','Shield your room'),command('search','Recover relics'),
 command('heal','Mend yourself'),command('cast','Spend a relic for 6 power'),command('skill','Use your class ability'),
 command('dodge','Evade · counter hits of 4+')
];
const interrupt=command('break','Spend 1 relic to cancel a hit and armour for the room');
const fallen=[command('rally','Stand with 7 HP and a shield'),command('revenge','Stand with 3 HP and hit for 7')];
const smith=[command('forge blade','+2 to strikes'),command('forge ward','Block 1 damage per hit'),command('forge charm','Extra focus on basic moves')];
const doors=rooms.map((room,i)=>command('room '+(i+1),room+' · '+spoils[i]));
const classes=roles.map((r,i)=>command('class '+r.toLowerCase(),r+' · '+arts[i]));
const stances=[command('bold','+2 damage, take +2 on hits'),command('steady','Balanced'),command('safe','Deal and take 2 less')];
const paths=[command('path force','Skill adds 4 power'),command('path grace','Skill heals your room for 2')];
const settings=[...classes,...doors,...stances,...paths,command('hero','Check your hero')];
const tactics=new Set(settings.map(o=>o.cmd));
const verbs=[...orders,interrupt,...fallen,...smith].map(o=>o.cmd.slice(1).split(' ')[0]);
const gear={blade:'Blade · +2 strike',ward:'Ward · block 1',charm:'Charm · +1 focus'};
const level=m=>1+Math.min(4,Math.floor(m.xp/4));
// A solo run needs eighteen separate room clears. A party can fight on four
// fronts at once. Match each floor once, to the heroes who actually act.
const strength=n=>1+.78*Math.sqrt(Math.max(0,n-4));
const dragonHealth=n=>23+Math.round(18*(Math.sqrt(Math.max(1,n))-1)+38*Math.sqrt(Math.max(0,n-4)));
function chamberView(s,r,n){
 if(s.matched||s.boss||r.hp!==r.max)return r;
 const hp=Math.round(r.max*strength(n));
 return {...r,hp,max:hp};
}
const preview=(s,r)=>chamberView(s,r,heroList(s).length);
// Independent permutations keep the guardian and cache routes reproducible
// even when earlier turns use different orders or a different party size.
function shuffleFloor(s,salt){
 let x=(s.runSeed^Math.imul(s.floor,0x9e3779b1)^salt)>>>0;
 const slots=[0,1,2,3];
 for(let i=3;i>0;i--){
   x=(Math.imul(x,1664525)+1013904223)>>>0;
   const j=Math.floor(x/4294967296*(i+1));
   [slots[i],slots[j]]=[slots[j],slots[i]];
 }
 return slots;
}
const chamber=(s,i,kind,rune)=>{
 // The final three floors add tactical bonuses instead of longer fights.
 const hp=[8,10,11,9][kind]+Math.min(s.floor-1,2)*3;
 return {name:rooms[i],rune,enemy:['Arachnid','Wyrm','Golem','Wraith'][kind],kind,hp,max:hp,cache:2,ward:0,mark:false};
};
function intent(s,i){
 const r=s.rooms[i];
 if(!s.boss&&!r.hp)return {name:'Safe',hit:0,armor:0};
 const step=(s.t+i+s.floor+s.intentOffset)%4;
 if(s.boss){
   if(step===1&&enraged(s))return {name:'Inferno',hit:7};
   return [{name:'Inferno',hit:7},{name:'Roar',hit:2,drain:true},{name:'Scales',hit:2,armor:3},{name:'Wind-up',hit:0}][step];
 }
 if(step===3)return {name:'Wind-up',hit:0};
 if(step===0)return [{name:'Venom',hit:4,drain:true},{name:'Fire',hit:6},{name:'Crush',hit:5},{name:'Drain',hit:4,drain:true}][r.kind];
 if(step===1&&r.kind===2)return {name:'Armour',hit:2,armor:3};
 return {name:'Claw',hit:1+Number(s.floor>=3)};
}
function enterFloor(s){
 s.matched=false;s.floor++;
 const chests=shuffleFloor(s,0x6e921e91),guardians=shuffleFloor(s,0x1acda53e);
 // Frost Gallery opens with a guaranteed armoured Golem, so the
 // newly unlocked interrupt has a clear target. Only the tell rotates.
 s.intentOffset=s.floor===3?(1-s.t-s.floor-guardians.indexOf(2))&3:0;
 s.rooms=rooms.map((_,i)=>chamber(s,i,s.floor===1?(i+s.seed+1)%4:guardians[i],
   i===chests[0]?'sun':i===chests[1]?'moon':''));
 for(const [,m] of heroList(s)){m.action=null;m.ally=null;}
}
function hero(s,key){
 return {slot:(+key-1)%4,job:(Math.floor((+key-1)/4)+s.seed)%4,hp:maxHP,loot:1,focus:2,
   xp:0,acted:0,rune:'',runeFloor:0,dodges:0,path:'base',gear:'',stance:'steady',action:null,damage:0,saved:0,healed:0,
   last:'Ready. Choose your class before your first turn.',effect:''};
}
function setupOpen(s,m){return m.acted!==s.floor}
function available(s,m){
 return [...doors,...stances,...(setupOpen(s,m)?classes:[]),...(s.floor>1&&m.path==='base'?paths:[]),settings.at(-1)];
}
function targetOK(s,m,other,verb,slot){
 if(!other||other===m)return false;
 if(slot!==other.slot&&!(m.job===2&&verb==='heal'))return false;
 if(verb==='give')return m.loot>0&&other.loot<5;
 if(verb==='revive')return !other.hp&&m.loot>0;
 return verb==='heal'&&other.hp>0;
}
const orderPattern=/^!(flare|strike|guard|search|cast|dodge|skill|break|heal|revive|give|forge|rally|revenge)(?: (?:#?([1-9]\d{0,7})|(blade|charm|ward)))?(?: in ([1-4]))?$/;
function weakest(s){
 return s.rooms.reduce((best,r,i)=>r.hp&&(best<0||r.hp<s.rooms[best].hp)?i:best,-1);
}
function destination(s,m,verb,room){
 if(room)return Number(room)-1;
 // An explicit destination always wins, including resting at a broken seal.
 if(!s.boss&&!s.rooms[m.slot].hp&&(['strike','cast','flare','revenge','break'].includes(verb)||
     (verb==='skill'&&m.job!==2&&m.path!=='grace'))){
   const target=weakest(s);
   if(target>=0)return target;
 }
 return m.slot;
}
function readOrder(s,m,cmd){
 const parsed=orderPattern.exec(cmd);
 if(!parsed)return null;
 const [,verb,key,item,room]=parsed,slot=destination(s,m,verb,room);
 if(verb==='flare'&&(!m.rune||(!s.boss&&!s.rooms[slot].hp)))return null;
 if((verb==='forge')!==!!item||(!m.hp&&!['rally','revenge'].includes(verb))||(m.hp&&['rally','revenge'].includes(verb)))return null;
 if(verb==='forge'&&(!m.loot||item===m.gear))return null;
 if(verb==='skill'&&m.focus<2)return null;
 if(verb==='break'&&(s.floor<3||!m.loot))return null;
 if(key&&!targetOK(s,m,s.members[key],verb,slot))return null;
 if(!key&&(verb==='give'||verb==='revive'))return null;
 return {verb,slot,key,item};
}
const line=m=>`${rooms[m.slot]} · ${m.hp}/10 HP · ${m.focus}/3 focus · ${m.loot} relics`;
function settingsAction(s,cmd,p){
 const m=s.members[p.key];
 if(!available(s,m).some(o=>o.cmd===cmd))return {error:'Class changes reopen next floor. Choose a path once after floor one.'};
 const [verb,arg]=cmd.split(' ');
 if(verb==='!class')m.job=roles.indexOf(title(arg));
 else if(verb==='!room')m.slot=Number(arg)-1;
 else if(verb==='!path')m.path=arg;
 else if(verb!=='!hero')m.stance=verb.slice(1);
 return {note:`#${p.key} ${roles[m.job]} · ${title(m.stance)} · ${line(m)}`};
}
function unlockedOrders(s,m){
 if(!m.hp)return fallen;
 const result=orders.filter(o=>o.cmd!=='!skill'||m.focus>=2).map(o=>
    o.cmd==='!dodge'&&m.dodges>=2?command('dodge','Evade only · use another action to reset your counter'):
    o.cmd==='!cast'&&!m.loot?command('cast','No relics · normal strike'):
    orderLabel(s,o.cmd==='!skill'?command('skill',arts[m.job]+' · 2 focus'):o));
 if(m.loot&&s.floor>=3)result.unshift(interrupt);
 if(m.rune)result.unshift(flare(m.rune));
 if(m.loot)result.push(...smith.filter(o=>o.cmd!=='!forge '+m.gear));
 return result;
}
function allyCommands(s,m){
 const result=[];
 for(const [key,other] of heroList(s).sort((a,b)=>a[1].hp-b[1].hp)){
   if(other===m)continue;
   for(const verb of ['revive','heal','give']){
     if(verb==='heal'&&other.hp===maxHP)continue;
     const travel=other.slot!==m.slot&&!(verb==='heal'&&m.job===2);
     if(targetOK(s,m,other,verb,other.slot)){
       const label=verb==='give'?'Share a relic with #':verb==='revive'?'Revive #':'Mend #';
       result.push(command(verb+' '+key+(travel?' in '+(other.slot+1):''),label+key+' · '+roles[other.job]+' '+other.hp+' HP · '+rooms[other.slot]));
     }
   }
 }
 return result;
}
// The same legal orders drive practice, !scout, the paired pass and local
// rehearsal. This reads the public forecast; it never sees pending orders.
function next(s,p,preferred){
 const m=s.members[p.key];
 if(!m)return null;
 const pick=(verb,i,label)=>command(verb+' in '+(i+1),label);
 const forced=Number.isInteger(preferred)&&preferred>=0&&preferred<4;
 let slot=forced?preferred:m.slot;
 if(!forced&&!s.boss&&!s.rooms[slot].hp)slot=weakest(s);
 if(slot<0)return null;
 const r=s.rooms[slot],hit=intent(s,slot);
 const order=(verb,label)=>pick(verb,slot,label);
 if(!m.hp)return order('rally','Stand up with 7 HP and evade');
 if(!s.boss&&!r.hp){
   if(canClaim(s,m,r))return order('search','Collect the '+title(r.rune)+' rune safely');
   return order(m.hp<maxHP?'heal':'strike','Stay here and rest. Pick a guardian to attack.');
 }
 if(m.rune==='moon'&&hit.hit>=4)return order('flare','Protect everyone here and deal 6 power');
 if(hit.hit>=4){
   if(s.floor>=3&&m.loot&&heroList(s).some(([,a])=>a!==m&&a.slot===slot&&a.hp))
     return order('break','Cancel '+hit.name+' for this room');
   if(m.dodges>=2){
     if(s.floor>=3&&m.loot)return order('break','Interrupt and restore your counter');
     return order('guard','Guard to restore your counter');
   }
   return order('dodge','Evade '+hit.name+' and counter for 5 power');
 }
 if(m.rune)return order('flare',flare(m.rune).label);
 if(s.floor===1&&m.job===2&&!m.gear&&m.loot&&heroList(s).length===1)
   return order('forge blade','Give your solo Mender stronger strikes');
 if(m.hp<=3)return order('heal','Recover before the next heavy hit');
 if(canClaim(s,m,r)&&!hit.hit)return order('search','Take the '+title(r.rune)+' rune during wind-up');
 if(m.focus>=2&&(m.job!==2||m.hp<=6||m.path==='force'||heroList(s).some(([,a])=>a.slot===slot&&a.hp<=5)))
   return order('skill',arts[m.job]);
 if(m.loot&&(s.floor===4||hit.armor||!s.boss&&r.hp>4))return order('cast','Spend a relic to pierce armour');
 return order('strike','Attack and build focus');
}
const dungeon={
 individual:true,keepProgress:true,readySeconds:4,verbs:['scout','flare',...new Set([...verbs,'give','revive'])],
 personalVerbs:['room','class','path','hero','bold','safe','steady'],
 interactions:[...doors,...classes,...stances].map(c=>c.cmd),
 create({random=Math.random}={}){
   const runSeed=Math.floor(random()*4294967296)>>>0;
   const s={members:{},floor:0,runSeed,seed:runSeed>>>30,t:0,boss:false,dragon:0,dragonMax:0,forge:0};
   enterFloor(s);return s;
 },
 join(s,p,{returning}={}){s.members[p.key]=returning??hero(s,p.key)},
 checkout:(s,p)=>s.members[p.key],
 leave(s,k){delete s.members[k]},
 validPersonal:(s,cmd)=>tactics.has(cmd),
 personal(s,cmd,{player}){return settingsAction(s,cmd,player)},
 next,
 destination(s,p,text){
   const m=s.members[p.key];
   return readOrder(s,m,text)?.slot??m.slot;
 },
 query(s,player,text){
   if(text!=='!scout')return null;
   const tip=player&&next(s,player);
   return tip?'#'+player.key+' · '+tip.cmd+' · '+tip.label:'Join with !join and send !scout for a suggested order.';
 },
 parse(s,text,{player,returning}){
   const m=s.members[player.key]??returning??hero(s,player.key);
   return readOrder(s,m,text)?text.replace('#',''):null;
 },
 playerChoices(s,p){
   const m=s.members[p.key];
   return [...unlockedOrders(s,m),...available(s,m),...(m.hp?allyCommands(s,m):[])];
 },
 member(s,p){
   const m=s.members[p.key];if(!m)return;
   return {role:roles[m.job],level:level(m),detail:line(m)};
 },
 stats(s,p){
   const m=s.members[p.key],danger=intent(s,m.slot),tip=next(s,p);
   return {personal:{
     Health:m.hp+'/10',Focus:m.focus+'/3',Relics:m.loot+'/5',Level:level(m)+' · '+m.xp+' XP',
     Rune:m.rune?flare(m.rune).label+' · !flare':m.runeFloor===s.floor?'Spent this floor':s.boss?'None':'Search a Sun or Moon chest',
     'Suggested order':tip?tip.cmd+' · '+tip.label:null,
     'Last turn':m.last,Special:arts[m.job]+' · 2 focus · '+detail[m.job],
     Stance:title(m.stance),Equipment:gear[m.gear]??'Forge an item for 1 relic',
     Path:m.path==='base'?(s.floor===1?'Choose on floor 2':'Choose Force or Grace'):title(m.path),
     Class:setupOpen(s,m)?'Can change before your next move':'Locked until next floor',
     Impact:m.damage+' damage · '+m.healed+' healed · '+m.saved+' blocked'},
     shared:{Floor:encounter(s).floorName+' · '+encounter(s).floorHint,
       Danger:danger.name+' · '+danger.hit+' damage'+(danger.armor?' · armour '+danger.armor:'')+(danger.drain?' · steals focus':''),
       Objective:s.boss?'Dragon · '+s.dragon+' HP':s.rooms.filter(r=>!r.hp).length+'/3 seals · floor '+s.floor,
       ...Object.fromEntries(s.rooms.map((r,i)=>[(i+1)+' '+r.name,(s.boss?'Portal':r.hp?r.enemy+' '+preview(s,r).hp+' HP':'Clear')+' · '+intent(s,i).name+' '+intent(s,i).hit+(canClaim(s,m,r)?' · '+title(r.rune):'')])),
       'Turns remaining':limit-s.t}};
 },
 view(s){
   const clear=s.rooms.filter(r=>!r.hp).length;
   const {floorName,floorHint}=encounter(s);
   const goal=s.boss?'Defeat the dragon. Dodge Inferno or spend a relic on !break to protect your room.':'Break three seals on each of '+floors.length+' floors and defeat the dragon by turn '+limit+'.';
   const choices=[...orders.map(o=>orderLabel(s,o)),...(s.floor>=3?[interrupt]:[]),...(heroList(s).some(([,m])=>!m.hp)?fallen:[])];
   if(heroList(s).some(([,m])=>m.hp&&m.rune))choices.push(command('flare','Release your stored rune'));
   const actions=[...doors,...classes,...stances,...smith,...(s.floor>1?paths:[]),settings.at(-1)];
   const tip=floorName+' · '+floorHint+'. ';
   const hint=tip+'!scout suggests an order. !search a Sun or Moon chest to charge !flare. Use !strike in 2 to move and attack. Build focus for !skill. !heal 7 or !give 7 targets seat 7. !forge blade, ward or charm spends 1 relic. !hero shows your build.';
   const help=tip+'!join then !scout for a tip. Clear 3 rooms per floor, then kill the dragon. !strike in 2 moves and attacks. !search in a Sun or Moon room charges !flare (13 power or 6 + 4 shield). !guard !dodge !heal !skill !cast. !class warden / seeker / mender / ranger. !rally when down. !hero for stats.';
   return {help,scene:{floorName,floorHint,floorCount:floors.length,turnLimit:limit,
     combat:s.combat??null,runSeed:s.runSeed,enraged:enraged(s),dragonMax:s.dragonMax,
     rooms:s.rooms.map((r,i)=>({...preview(s,r),rune:s.boss||!r.cache?'':r.rune,intent:intent(s,i),prize:spoils[i]})),boss:s.boss,dragon:s.dragon,t:s.t,floor:s.floor,forge:s.forge,
     units:heroList(s).map(([n,m])=>({n:+n,slot:m.slot,job:m.job,hp:m.hp,focus:m.focus,loot:m.loot,
       gear:m.gear,stance:m.stance,path:m.path,rune:m.rune,runeFloor:m.runeFloor,level:level(m),action:m.action,ally:m.ally,effect:m.effect,canChoose:setupOpen(s,m)}))},
     prompt:goal,hint,seconds:26,choices,actions,
     stats:['Depth '+s.floor+'/'+floors.length,'Turn '+Math.min(limit,s.t+(s.boss&&!s.dragon?0:1))+'/'+limit,s.boss?'Dragon '+s.dragon+' HP':'Seals '+clear+'/3']};
 },
 act(s,cmd,ctx){return resolve(s,ctx.responses??[{player:ctx.player,cmd}])}
};
export {dungeon};


// Resolve a turn in phases. A room suffix travels with the final main order,
// so revising an order also revises that move. No payment occurs in chat.
function resolve(s,responses){
 const plans=new Map();
 for(const {player,cmd} of responses){
   const m=s.members[player?.key];
   if(!m)continue;
   const parsed=readOrder(s,m,cmd);
   // An ally can leave, move or receive a last-minute gift. When an order
   // is no longer valid, protect the hero without spending a resource.
   const order=parsed??{verb:m.hp?'guard':'rally',slot:m.slot,failed:true};
   plans.set(player.key,{...order,m,id:player.key,points:0,log:[],power:0,blocked:0});
 }
 if(!plans.size)return {error:'Wait for a hero to act.'};
 const turns=[...plans.values()].sort((a,b)=>Number(a.id)-Number(b.id));
 for(const [,m] of heroList(s)){m.action=null;m.ally=null;m.effect=''}
 for(const o of turns){o.m.slot=o.slot;o.m.acted=s.floor;}
 if(!s.matched&&!s.boss){
   s.rooms=s.rooms.map(r=>chamberView(s,r,turns.length));
   s.matched=true;
 }
 const squads=s.rooms.map((r,i)=>({r,i,hit:intent(s,i),orders:turns.filter(o=>o.slot===i),shields:[],heal:[],mark:false,
   before:{enemy:r.enemy,hp:r.hp,cache:r.cache,rune:s.boss||!r.cache?'':r.rune},dealt:0,searched:false}));
 if(s.boss&&!s.engaged){s.engaged=true;s.dragon=s.dragonMax=dragonHealth(turns.length)}
 const dragon=s.dragon,angry=enraged(s),floorInfo=encounter(s);
 // Snapshot targets after moves and before the first exchange. A relic can
 // never cross multiple inventories in a single resolution.
 const free=new Map(heroList(s).map(([id,m])=>[id,5-m.loot]));
 const reviving=new Set();
 for(const {id,m,verb,slot} of turns){
   // Search and Snare fill their owner's pack before other people's gifts.
   const gain=verb==='search'?(s.rooms[slot].cache?2:1)+Number(m.job===1):Number(verb==='skill'&&m.job===1);
   free.set(id,Math.max(0,free.get(id)-gain));
   if(verb==='rally'||verb==='revenge')reviving.add(id);
   if(verb==='skill'&&m.job===2)for(const [k,ally] of heroList(s))if(ally.slot===slot&&!ally.hp)reviving.add(k);
 }
 for(const o of turns){
   if(!o.key)continue;
   const ally=s.members[o.key];
   if(!targetOK(s,o.m,ally,o.verb,o.slot)||(o.verb==='give'&&!free.get(o.key))||
      (o.verb==='revive'&&reviving.has(o.key))){
     o.verb='guard';o.failed=true;continue;
   }
   o.target=ally;
   if(o.verb==='revive')reviving.add(o.key);
   if(o.verb==='give')free.set(o.key,free.get(o.key)-1);
 }
 const notes=[],awards=[];
 for(const group of squads){
   const {r,hit,orders}=group;
   r.ward=0;
   const threat=s.boss||r.hp>0;
   // Only the first interrupt consumes a relic. Everyone else strikes.
   const breaker=hit.hit&&orders.find(o=>o.verb==='break');
   const snares=orders.filter(t=>t.verb==='skill'&&t.m.job===1);
   group.snares=snares;
   group.breaker=breaker;
   for(const o of orders){
     const {m,key,target}=o;
     let verb=o.verb;
     if((verb==='break'&&o!==breaker)||(verb==='cast'&&(!m.loot||!threat))){
       verb='strike';o.log.push('Kept relics');
     }
     const log=msg=>o.log.push(msg);
     const shield=strength=>group.shields.push({o,strength});
     const heal=(to,amount,revive=false)=>group.heal.push({o,to,amount,revive});
     const everyone=(n,revive=false)=>{for(const [,ally] of heroList(s))if(ally.slot===o.slot)heal(ally,n,revive)};
     m.action=verb;
     if(target)m.ally=+key;
     if(o.failed)log('Order changed · took cover');
     if(verb!=='dodge')m.dodges=0;
     if(verb==='rally'||verb==='revenge'){
       m.hp=verb==='rally'?7:3;log('Stood up with '+m.hp+' HP');
       if(verb==='rally')o.evade=true;else o.power=7;
     }else if(verb==='break'){
       m.loot--;o.power=3;log('Broke '+hit.name+' · spent 1 relic');
     }else if(verb==='flare'){
       o.flare=m.rune;m.rune='';
       if(o.flare==='sun'){o.power=13;log('Sun flare');}
       else{o.power=6;shield(4);log('Moon flare · room shield +4');}
     }else if(verb==='skill'){
       const starfall=!s.boss&&s.floor===6&&m.focus===3;
       m.focus-=2;log(arts[m.job]);
       switch(m.job){
         case 0:o.power=4;shield(3);break;
         case 1:o.power=4;m.loot=cap(m.loot+1,5);break;
         case 2:everyone(4,true);break;
         case 3:o.power=8;group.mark=true;break;
       }
       if(m.path==='force')o.power+=4;
       if(m.path==='grace')everyone(2);
       if(starfall){o.power+=4;log('Starfall +4 power');}
     }else if(verb==='give'){
       m.loot--;o.points=1;log('Sent 1 relic to #'+key);
     }else if(verb==='forge'){
       m.loot--;m.gear=o.item;log('Equipped '+title(o.item));o.points=1;
       heal(m,2);
     }else if(verb==='revive'){
       m.loot--;heal(target,6,true);log('Rescued #'+key);
     }else if(verb==='heal'){
       heal(target??m,m.job===2?6:4);
       log(key?'Mended #'+key:'Self heal');
     }else if(verb==='guard'){
       shield(m.job===0?5:3);log('Room guard');
       if(!s.boss&&s.floor===5&&hit.hit){o.power=4;log('Ember counter');}
     }else if(verb==='dodge'){
       o.evade=true;
       o.power=hit.hit>=4&&m.dodges<2?5:0;
       m.dodges=Math.min(2,m.dodges+1);
       log(o.power?'Counter':'Evade');
       if(m.dodges===2)log('Use another action to reset counter');
     }else if(verb==='search'){
       const amount=Math.min(5-m.loot,(r.cache?2:1)+Number(m.job===1));
       m.loot+=amount;o.points=amount;
       if(canClaim(s,m,r)){
         m.rune=o.foundRune=r.rune;m.runeFloor=s.floor;
         log(title(r.rune)+' rune · !flare ready');o.points++;
       }
       if(amount||o.foundRune)group.searched=true;
       log(amount?'Found '+amount+' relic'+(amount>1?'s':''):'Pack full');
       if(m.job===1)group.mark=true;
     }else if(verb==='cast'){
       m.loot--;o.power=6;log('Cast · spent 1 relic');
       if(!s.boss&&s.floor===4){o.power+=3;shield(1);log('Tide +3 power · +1 shield');}
     }else{
       o.power=3+Number(m.job===3)+(m.gear==='blade'?2:0);
       log('Strike');
     }
     if(verb!=='skill')m.focus=cap(m.focus+1+Number(m.gear==='charm'),3);
     if(!threat&&o.power){o.power=0;heal(m,2);log('Clear · rested');}
     if(o.power){
       o.power+=s.forge+Number(level(m)>=3)+(m.stance==='bold'?2:m.stance==='safe'?-2:0);
       if(r.mark)o.power+=2;
       if(verb==='strike'&&hit.armor&&!breaker)o.power-=hit.armor;
       o.power=Math.max(0,o.power);
     }
   }
   if(group.searched)r.cache=Math.max(0,r.cache-1);
   group.power=orders.reduce((sum,o)=>sum+o.power,0);
 }
 // Award real damage, including fractional squad contributions, without
 // charging a group for bringing healers. Additional hits never lower damage.
 const dragonHits=[];
 for(const group of squads){
   const {r,power,orders}=group;
   if(!orders.length)continue;
   const damage=power<=6?power:Math.ceil(Math.sqrt(6*power));
   if(s.boss)dragonHits.push({group,damage});
   else {
     const dealt=Math.min(r.hp,damage);
     r.hp-=dealt;
     if(dealt&&!r.hp)notes.push(r.name+' cleared');
     creditHits(group,dealt);
   }
   if(power)r.mark=false;
   if(group.mark)r.mark=true;
   r.ward=group.shields.reduce((n,b)=>n+b.strength,0);
 }
 if(s.boss){
   const total=dragonHits.reduce((sum,n)=>sum+n.damage,0);
   const dealt=Math.min(total,s.dragon);
   s.dragon-=dealt;
   for(const {group,damage} of dragonHits)creditHits(group,total?dealt*damage/total:0);
 }
 // Deliberately complete mobility, gift, damage and revival phases before
 // the remaining enemies act. Resolve revives before ordinary healing.
 const receipts=new Map(),seats=new Map(heroList(s).map(([id,m])=>[m,id]));
 function report(to,message){
   const plan=plans.get(seats.get(to));
   if(plan)plan.log.push(message);
   else receipts.set(to,[...(receipts.get(to)||[]),message]);
 }
 for(const o of turns)if(o.verb==='give'){
   o.target.loot++;
   report(o.target,'Received 1 relic from #'+o.id);
 }
 for(const {o,to,amount,revive} of squads.flatMap(g=>g.heal).sort((a,b)=>Number(b.revive)-Number(a.revive))){
   if(!to.hp&&!revive)continue;
   const healed=Math.min(amount,maxHP-to.hp);
   if(!healed)continue;
   if(!to.hp){
     if(o.verb==='skill')o.log.push('Revived #'+seats.get(to));
   }
   if(to!==o.m)report(to,(to.hp?'Healed':'Revived')+' by #'+o.id+' · +'+healed+' HP');
   to.hp+=healed;o.m.healed+=healed;o.points+=healed;
   o.healed=(o.healed||0)+healed;
 }
 for(const group of squads){
   const {r,hit,orders,shields}=group;
   const attack=(s.boss?s.dragon:r.hp)?hit.hit:0;
   group.retaliation=orders.length?attack:0;
   for(const o of orders){
     const {m}=o;
     let incoming=attack?Math.max(0,attack+(m.stance==='bold'?2:m.stance==='safe'?-2:0)-Number(m.gear==='ward')):0;
     if(o.evade)incoming=0;
     if(group.breaker&&incoming){group.breaker.blocked+=incoming;incoming=0;}
     if(group.snares.length&&incoming){
       const cut=Math.min(2,incoming);
       for(const snare of group.snares)snare.blocked+=cut/group.snares.length;
       incoming-=cut;
     }
     // Split mitigation credit between all participating shields.
     const blocked=Math.min(incoming,r.ward);
     if(blocked)for(const b of shields)b.o.blocked+=blocked*b.strength/r.ward;
     incoming-=blocked;
     if(incoming){
       const loss=Math.min(m.hp,incoming);
       m.hp-=loss;o.loss=loss;
       if(hit.drain)m.focus=Math.max(0,m.focus-1);
     }
   }
 }
 for(const [m,messages] of receipts)m.last=messages.join(' · ');
 for(const o of turns){
   const {m}=o,blocked=Math.round(o.blocked);
   if(blocked){o.log.push('Blocked '+blocked);m.saved+=blocked;o.points+=blocked;}
   if(o.healed)o.log.push('Healed '+o.healed);
   if(o.loss)o.log.push('−'+o.loss+' HP');
   if(!m.hp)o.log.push('Down · !rally or !revenge');
   m.effect=o.dealt?o.dealt+' dealt':o.healed?'+'+o.healed:blocked?'Block '+blocked:'';
   m.last=o.log.join(' · ');
   if(o.points>0){
     m.xp++;awards.push({key:o.id,points:o.points});
   }
 }
 s.t++;
 // Save only public outcomes before the portal replaces the guardians and
 // resets actions. Never rebuild this frame from pending chat orders.
 s.combat={
   turn:s.t,floor:s.floor,...floorInfo,boss:s.boss,dragon,enraged:angry,
   rooms:squads.map(({before,dealt,searched,retaliation,breaker,r})=>({
     ...before,hit:dealt,attack:breaker?0:retaliation,blocked:!!(retaliation&&breaker),
     cleared:before.hp>0&&!r.hp,searched
   })),
   units:heroList(s).map(([id,m])=>{
     const order=plans.get(id);
     return {n:+id,slot:m.slot,action:m.action,ally:m.ally,hurt:order?.loss??0,
       revived:reviving.has(id),flare:order?.flare??'',foundRune:order?.foundRune??'',dealt:order?.damage??0,healed:order?.healed??0,blocked:order?.blocked??0};
   })
 };
 const slain=s.boss&&!s.dragon;
 const completed=s.rooms.filter(r=>!r.hp).length;
 if(!s.boss&&completed>=3){
   const cleared=s.rooms.map(r=>!r.hp);
   s.forge=Number(cleared[2]);
   for(const [,m] of heroList(s)){
     if(!m.hp)m.last='The party carried you through the portal.';
     m.hp=cap(Math.max(3,m.hp)+(cleared[0]?3:0),maxHP);
     if(cleared[1])m.loot=cap(m.loot+1,5);
     if(cleared[3])m.focus=3;
   }
   const reward=spoils.filter((_,i)=>cleared[i]).join(' · ');
   notes.length=0;
   if(s.floor===floors.length){
     s.boss=true;s.dragon=s.dragonMax=dragonHealth(turns.length);
     for(const r of s.rooms){r.mark=false;r.ward=0}
     for(const [,m] of heroList(s)){m.action=null;m.ally=null;}
     notes.push('Dragon awake',reward);
   }else{
     enterFloor(s);notes.push(encounter(s).floorName+' · choose class',reward);
   }
 }
 const end=slain?'won':s.t>=limit?'lost':undefined;
 return {points:awards.reduce((sum,a)=>sum+a.points,0),awards,delay:1.6,end,
   note:slain?'Dragon defeated · the city is free':end?'The crypt flooded':notes.join(' · ')||`${turns.length} orders · ${limit-s.t} turns left`};
}
function creditHits(group,dealt){
 group.dealt=dealt;
 if(!group.power)return;
 for(const o of group.orders)if(o.power){
   // Preserve the full contribution for the hit, and keep the existing
   // one-decimal score and player report.
   o.damage=dealt*o.power/group.power;
   const share=Math.round(10*dealt*o.power/group.power)/10;
   o.dealt=share;o.m.damage=Math.round(10*(o.m.damage+share))/10;
   o.log.push(share+' damage');o.points+=Math.ceil(share);
 }
}
