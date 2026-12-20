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
const encounter=s=>s.boss?finale:floors[s.floor-1];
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
 command('dodge','Evade and counter')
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
const dragonHealth=n=>13+Math.round(15*(Math.sqrt(Math.max(1,n))-1)+30*Math.sqrt(Math.max(0,n-4)));
function chamberView(s,r,n){
 if(s.matched||s.boss||r.hp!==r.max)return r;
 const hp=Math.round(r.max*strength(n));
 return {...r,hp,max:hp};
}
const preview=(s,r)=>chamberView(s,r,heroList(s).length);
const chamber=(s,i)=>{
 const kind=(i+s.seed+s.floor)%4;
 // The final three floors add tactical bonuses instead of longer fights.
 const hp=[8,10,11,9][kind]+Math.min(s.floor-1,2)*3;
 return {name:rooms[i],enemy:['Arachnid','Wyrm','Golem','Wraith'][kind],kind,hp,max:hp,cache:2,ward:0,mark:false};
};
function intent(s,i){
 const r=s.rooms[i];
 if(!s.boss&&!r.hp)return {name:'Safe',hit:0,armor:0};
 const step=(s.t+i+s.floor)%4;
 if(s.boss){
   return [{name:'Inferno',hit:7},{name:'Roar',hit:2,drain:true},{name:'Scales',hit:2,armor:3},{name:'Wind-up',hit:0}][step];
 }
 if(step===3)return {name:'Wind-up',hit:0};
 if(step===0)return [{name:'Venom',hit:4,drain:true},{name:'Fire',hit:6},{name:'Crush',hit:5},{name:'Drain',hit:4,drain:true}][r.kind];
 if(step===1&&r.kind===2)return {name:'Armour',hit:2,armor:3};
 return {name:'Claw',hit:1+Number(s.floor>=3)};
}
function enterFloor(s){
 s.matched=false;s.floor++;s.rooms=rooms.map((_,i)=>chamber(s,i));
 for(const [,m] of heroList(s)){m.action=null;m.ally=null;}
}
function hero(s,key){
 return {slot:(+key-1)%4,job:(Math.floor((+key-1)/4)+s.seed)%4,hp:maxHP,loot:1,focus:2,
   xp:0,acted:0,path:'base',gear:'',stance:'steady',action:null,damage:0,saved:0,healed:0,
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
const orderPattern=/^!(strike|guard|search|cast|dodge|skill|break|heal|revive|give|forge|rally|revenge)(?: (?:#?([1-9]\d{0,7})|(blade|charm|ward)))?(?: in ([1-4]))?$/;
function readOrder(s,m,cmd){
 const parsed=orderPattern.exec(cmd);
 if(!parsed)return null;
 const [,verb,key,item,room]=parsed,slot=room?Number(room)-1:m.slot;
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
    o.cmd==='!cast'&&!m.loot?command('cast','No relics · normal strike'):
    orderLabel(s,o.cmd==='!skill'?command('skill',arts[m.job]+' · 2 focus'):o));
 if(m.loot&&s.floor>=3)result.unshift(interrupt);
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
const dungeon={
 individual:true,verbs:[...new Set([...verbs,'give','revive'])],
 personalVerbs:['room','class','path','hero','bold','safe','steady'],
 interactions:[...doors,...classes,...stances].map(c=>c.cmd),
 create({random=Math.random}={}){
   const s={members:{},floor:0,seed:Math.floor(random()*4),t:0,boss:false,dragon:0,forge:0};
   enterFloor(s);return s;
 },
 join(s,p,{returning}={}){s.members[p.key]=returning??hero(s,p.key)},
 checkout:(s,p)=>s.members[p.key],
 leave(s,k){delete s.members[k]},
 validPersonal:(s,cmd)=>tactics.has(cmd),
 personal(s,cmd,{player}){return settingsAction(s,cmd,player)},
 parse(s,text,{player}){
   const m=s.members[player.key]??hero(s,player.key);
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
   const m=s.members[p.key],next=intent(s,m.slot);
   return {personal:{
     Health:m.hp+'/10',Focus:m.focus+'/3',Relics:m.loot+'/5',Level:level(m)+' · '+m.xp+' XP',
     'Last turn':m.last,Special:arts[m.job]+' · 2 focus · '+detail[m.job],
     Stance:title(m.stance),Equipment:gear[m.gear]??'Forge an item for 1 relic',
     Path:m.path==='base'?(s.floor===1?'Choose on floor 2':'Choose Force or Grace'):title(m.path),
     Class:setupOpen(s,m)?'Can change before your next move':'Locked until next floor',
     Impact:m.damage+' damage · '+m.healed+' healed · '+m.saved+' blocked'},
     shared:{Floor:encounter(s).floorName+' · '+encounter(s).floorHint,
       Danger:next.name+' · '+next.hit+' damage'+(next.armor?' · armour '+next.armor:'')+(next.drain?' · steals focus':''),
       Objective:s.boss?'Dragon · '+s.dragon+' HP':s.rooms.filter(r=>!r.hp).length+'/3 seals · floor '+s.floor,
       ...Object.fromEntries(s.rooms.map((r,i)=>[(i+1)+' '+r.name,(s.boss?'Portal':r.hp?r.enemy+' '+preview(s,r).hp+' HP':'Clear')+' · '+intent(s,i).name+' '+intent(s,i).hit])),
       'Turns remaining':limit-s.t}};
 },
 view(s){
   const clear=s.rooms.filter(r=>!r.hp).length;
   const {floorName,floorHint}=encounter(s);
   const goal=s.boss?'Defeat the dragon. Dodge Inferno or spend a relic on !break to protect your room.':'Break three seals on each of '+floors.length+' floors and defeat the dragon by turn '+limit+'.';
   const choices=[...orders.map(o=>orderLabel(s,o)),...(s.floor>=3?[interrupt]:[]),...(heroList(s).some(([,m])=>!m.hp)?fallen:[])];
   const actions=[...doors,...classes,...stances,...smith,...(s.floor>1?paths:[]),settings.at(-1)];
   const tip=floorName+' · '+floorHint+'. ';
   const hint=tip+'Use !strike in 2 to move and attack. Build focus for !skill. !heal 7 or !give 7 targets seat 7. !forge blade, ward or charm spends 1 relic. !hero shows your build.';
   const help=tip+'!join · !class warden / seeker / mender / ranger. 3 seals per floor, '+floors.length+' floors, then dragon. !strike !guard !search !dodge !heal !cast !skill (2 focus). Add “in 2” to move and act. Target #7 with !heal 7, !give 7 or !revive 7. !forge blade / ward / charm (1 relic). !safe !steady !bold. Floor 2 · !path force / grace. Floor 3 · !break stops a hit. Down? !rally or !revenge. !hero for stats.';
   return {help,scene:{floorName,floorHint,floorCount:floors.length,turnLimit:limit,
     combat:s.combat??null,rooms:s.rooms.map((r,i)=>({...preview(s,r),intent:intent(s,i),prize:spoils[i]})),boss:s.boss,dragon:s.dragon,t:s.t,floor:s.floor,forge:s.forge,
     units:heroList(s).map(([n,m])=>({n:+n,slot:m.slot,job:m.job,hp:m.hp,focus:m.focus,loot:m.loot,
       gear:m.gear,stance:m.stance,path:m.path,level:level(m),action:m.action,ally:m.ally,effect:m.effect,canChoose:setupOpen(s,m)}))},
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
   before:{enemy:r.enemy,hp:r.hp,cache:r.cache},dealt:0,searched:false}));
 if(s.boss&&!s.engaged){s.engaged=true;s.dragon=dragonHealth(turns.length)}
 const dragon=s.dragon;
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
     if(verb==='rally'||verb==='revenge'){
       m.hp=verb==='rally'?7:3;log('Stood up with '+m.hp+' HP');
       if(verb==='rally')o.evade=true;else o.power=7;
     }else if(verb==='break'){
       m.loot--;o.power=3;log('Broke '+hit.name+' · spent 1 relic');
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
       o.evade=true;o.power=hit.hit>=4?5:1;log(hit.hit>=4?'Counter':'Evade');
     }else if(verb==='search'){
       const amount=Math.min(5-m.loot,(r.cache?2:1)+Number(m.job===1));
       m.loot+=amount;group.searched=true;o.points=amount;log('Found '+amount+' relics');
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
   turn:s.t,floor:s.floor,...encounter(s),boss:s.boss,dragon,
   rooms:squads.map(({before,dealt,searched,retaliation,breaker,r})=>({
     ...before,hit:dealt,attack:breaker?0:retaliation,blocked:!!(retaliation&&breaker),
     cleared:before.hp>0&&!r.hp,searched
   })),
   units:heroList(s).map(([id,m])=>{
     const order=plans.get(id);
     return {n:+id,slot:m.slot,action:m.action,ally:m.ally,hurt:order?.loss??0,
       revived:reviving.has(id),dealt:order?.damage??0,healed:order?.healed??0,blocked:order?.blocked??0};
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
     s.boss=true;s.dragon=dragonHealth(turns.length);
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
