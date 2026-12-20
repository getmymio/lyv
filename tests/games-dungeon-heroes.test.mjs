import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {dungeon} from '../src/games/dungeon.mjs';

// Exercise chat and the two public interfaces to the room. No mutable game
// state, identity token or exact combat formula is needed to play a turn.
function adventure(size=1,anonymous=false) {
  let now=10000;
  const room=createGameRoom({clock:()=>now,random:()=>.37});
  room.control({action:'start',id:'dungeon',pace:'manual',anonymous});
  const read=()=>room.snapshot();
  const {round}=read();
  const profile=seat=>room.profile(round,String(seat));
  function stat(seat,name) {
    const row=profile(seat).personal.find(item=>item.label===name);
    assert.ok(row,'Private report missing '+name);
    return row.value;
  }
  const relics=seat=>Number.parseInt(stat(seat,'Relics'),10);
  const role=seat=>profile(seat).personal[0].label.toLowerCase();
  const send=(user,text,extra={})=>room.receive({
    provider:'local',authorId:'private-id-'+user,name:'Alias'+user,text,at:now,...extra
  });
  function next() {
    const before=read();
    room.control({action:'resolve',round,turn:before.turn});
    now+=9000;
    room.tick();
    const after=read();
    assert.equal(after.turn,before.turn+1);
    assert.equal(after.votes,0);
    return after;
  }
  for(let seat=1;seat<=size;seat++)send(seat,'!join');
  return {room,read,send,profile,stat,role,relics,next};
}

test('dungeon character changes cost no turn and the first resolution locks the class',()=>{
  const {read,send,role,stat,profile,next}=adventure();
  const initialPath=stat(1,'Path');
  send(1,'!path force');
  assert.equal(stat(1,'Path'),initialPath);
  for(const name of ['mender','warden','seeker','ranger']){
    send(1,'!class '+name);
    assert.equal(role(1),name);
  }
  for(const stance of ['safe','steady','bold']){
    send(1,'!'+stance);
    assert.match(stat(1,'Stance'),new RegExp(stance,'i'));
  }
  send(1,'!room 2');
  assert.equal(read().votes,0);
  assert.equal(read().turn,0);
  assert.equal(profile(1).score,0);
  send(1,'!strike');
  send(1,'!safe');
  assert.equal(stat(1,'Locked in'),'!strike');
  next();
  send(1,'!class warden');
  assert.equal(role(1),'ranger');
  assert.match(stat(1,'Stance'),/safe/i);
  for(const name of ['Health','Focus','Relics','Last turn','Special'])assert.ok(stat(1,name));
});

test('twenty independent orders are revisable, appear only on their own private sheet and resolve together',()=>{
  const {room,send,read,profile,stat,next}=adventure(20,true);
  for(let i=1;i<=20;i++){
    send(i,'!class '+['warden','ranger','seeker','mender'][i%4]);
    send(i,'!room '+(1+(i-1)%4));
    send(i,'!strike');
    if(i%2===0)send(i,'!guard');
  }
  send(1,'!give 5');
  assert.equal(stat(1,'Locked in'),'!give 5');
  assert.equal(stat(2,'Locked in'),'!guard');
  assert.equal(stat(3,'Locked in'),'!strike');
  const obs=room.snapshot(true);
  assert.equal(obs.votes,20);
  assert.equal(obs.crew.filter(p=>p.ready).length,20);
  assert.equal(obs.leading,null);
  assert.deepEqual(obs.counts,[]);
  assert.doesNotMatch(JSON.stringify(obs),/private-id-|Alias\d|Locked in|!give 5/);
  assert.equal(obs.scene.units.length,20);
  assert.ok(obs.scene.units.every(unit=>!unit.action));
  assert.ok(!('round' in obs)&&!('events' in obs));
  assert.doesNotMatch(JSON.stringify(profile(3)),/private-id-|Alias\d/);
  assert.equal(read().turn,0);
  const after=next();
  assert.equal(after.crew.length,20);
  assert.equal(after.crew.some(p=>p.ready),false);
  for(const {n,action} of after.scene.units){
    assert.equal(action,n===1?'give':n%2===0?'guard':'strike');
    assert.ok(!profile(n).personal.some(x=>x.label==='Locked in'));
  }
});

test('malformed and replayed commands cannot replace a valid solo order',()=>{
  const {send,read,stat,profile,next}=adventure();
  send(1,'!guard',{providerId:'first'});
  send(1,'!strike',{providerId:'first'});
  send(1,'!search',{replayed:true});
  send(1,'!cast',{at:1});
  for(const bad of ['!room 0','!room 5','!class stranger','!guard 1 2','!heal -1','!give 1.5','!strike !cast','!path fake'])send(1,bad);
  assert.equal(stat(1,'Locked in'),'!guard');
  assert.equal(read().votes,1);
  assert.equal(profile(1).score,0);
  next();
});

test('gifting a relic is one simultaneous transfer even if the sender repeats the order',()=>{
  const {send,stat,relics,read,next}=adventure(2);
  for(const seat of [1,2])send(seat,'!room 1');
  const before=[relics(1),relics(2)];
  assert.ok(before[0]>0);
  for(let i=0;i<10;i++)send(1,'!give 2');
  assert.equal(read().votes,1);
  assert.deepEqual([relics(1),relics(2)],before);
  assert.equal(stat(1,'Locked in'),'!give 2');
  next();
  assert.deepEqual([relics(1),relics(2)],[before[0]-1,before[1]+1]);
});

test('a changed order, self-gift, departed recipient or moved recipient cannot duplicate relics',()=>{
  for(const scenario of ['revise','self','leave','move']){
    const {send,relics,read,next}=adventure(2);
    for(const seat of [1,2])send(seat,'!room 1');
    const before=[relics(1),relics(2)];
    send(1,scenario==='self'?'!give 1':'!give 2');
    if(scenario==='revise')send(1,'!guard');
    if(scenario==='move')send(2,'!room 2');
    if(scenario==='leave')send(2,'!game leave');
    if(read().votes)next();
    assert.equal(relics(1),before[0],scenario);
    if(scenario!=='leave')assert.equal(relics(2),before[1],scenario);
  }
});

test('leaving clears pending actions, revokes the old sheet and restores the same hero to a new seat',()=>{
  const {send,role,read,profile,stat,next}=adventure(2);
  send(1,'!class seeker');
  send(1,'!safe');
  send(1,'!search');
  next();
  const snapshot=seat=>['Health','Focus','Relics','Stance','Path'].map(k=>stat(seat,k));
  const before=snapshot(1);
  send(1,'!strike');
  assert.equal(read().votes,1);
  send(1,'!game leave');
  assert.equal(profile(1),null);
  assert.equal(read().votes,0);
  send(1,'!join');
  assert.equal(role(3),'seeker');
  assert.deepEqual(snapshot(3),before);
  send(1,'!class ranger');
  assert.equal(role(3),'seeker');
});

test('multiple gifts to one backpack respect capacity without destroying overflow',()=>{
  const {send,stat,relics,next}=adventure(8);
  const total=()=>Array.from({length:8},(_,i)=>relics(i+1)).reduce((a,b)=>a+b,0);
  const capacity=Number(stat(1,'Relics').split('/')[1]);
  const before=total();
  assert.ok(before>capacity);
  for(let i=1;i<=8;i++)send(i,'!room 1');
  for(let i=2;i<=8;i++)send(i,'!give 1');
  next();
  assert.equal(total(),before);
  assert.equal(relics(1),capacity);
});

test('a player can reach the second floor and commit to a path without forfeiting a turn',()=>{
  const {read,send,role,profile,stat,next}=adventure(3);
  for(let i=1;i<=3;i++){
    send(i,'!room '+i);
    send(i,'!class ranger');
  }
  let v=read();
  for(let t=0;t<12&&v.scene.floor===1;t++){
    for(let i=1;i<=3;i++){
      if(!v.scene.rooms[i-1].hp)continue;
      send(i,'!strike');
    }
    v=next();
  }
  assert.equal(v.scene.floor,2);
  assert.ok(profile(1).choices.some(c=>c.cmd==='!path force'));
  send(1,'!class warden');
  assert.equal(role(1),'warden');
  send(1,'!path force');
  send(2,'!path grace');
  send(1,'!path grace');
  assert.match(stat(1,'Path'),/force/i);
  assert.match(stat(2,'Path'),/grace/i);
  assert.equal(read().votes,0);
});

test('class skills spend focus and leave different effects in the targeted room',()=>{
  for(const role of ['warden','seeker','ranger','mender']){
    const {read,send,next,stat,profile}=adventure(2);
    send(1,'!class '+role);
    // Injure a room-mate under the telegraphed heavy hit before the skill.
    const number=read().scene.rooms.findIndex(room=>room.intent.hit>=4)+1;
    assert.ok(number);
    send(2,'!search in '+number);
    const before=next().scene;
    send(1,'!skill in '+number);
    const after=next().scene;
    const room=after.rooms[number-1],hero=after.units[0];
    assert.equal(hero.slot,number-1);
    assert.ok(hero.focus<before.units[0].focus);
    assert.ok(!profile(1).choices.some(c=>c.cmd==='!skill'));
    if(role==='warden')assert.ok(room.ward>0);
    if(role==='seeker')assert.ok(hero.loot>before.units[0].loot);
    if(role==='ranger')assert.ok(room.mark);
    if(role==='mender')assert.ok(after.units[1].hp>before.units[1].hp);
    send(1,'!dodge');
    send(1,'!skill');
    assert.equal(stat(1,'Locked in'),'!dodge');
  }
});

test('only Menders can heal across rooms and they cannot give across rooms',()=>{
  const {send,read,next,stat,profile}=adventure(2);
  const commands=()=>profile(1).choices.map(item=>item.cmd);
  send(2,'!search in 4');
  const before=next().scene.units[1].hp;
  send(1,'!class ranger');
  assert.ok(commands().includes('!heal 2 in 4'));
  assert.ok(!commands().includes('!heal 2'));
  send(1,'!heal 2');
  assert.equal(read().votes,0);
  send(1,'!class mender');
  assert.ok(commands().includes('!heal 2'));
  assert.ok(commands().includes('!give 2 in 4'));
  send(1,'!heal #2');
  send(1,'!give 2');
  assert.equal(stat(1,'Locked in'),'!heal 2');
  const [healer,patient]=next().scene.units;
  assert.equal(healer.slot,0);
  assert.equal(healer.ally,2);
  assert.ok(patient.hp>before);
});

test('a fallen hero may recover independently or be revived by a nearby ally for one relic',()=>{
  for(const rescue of ['!rally','!revenge','!revive 2']){
    const {read,send,relics,next,profile,stat}=adventure(3);
    send(2,'!bold');
    let scene=read().scene;
    for(let i=0;i<8&&scene.units[1].hp;i++){
      send(2,'!search in 1');
      scene=next().scene;
    }
    assert.equal(scene.units[1].hp,0);
    send(2,'!strike');
    assert.equal(read().votes,0);
    const before=relics(1)+relics(3);
    const ally=rescue==='!revive 2';
    send(2,'!safe');
    send(ally?1:2,rescue);
    assert.ok(profile(3).choices.some(c=>c.cmd==='!revive 2 in 1'));
    // Another rescuer commits before seeing whether the hero stands up.
    send(3,'!revive 2 in 1');
    assert.equal(read().votes,2);
    assert.ok(next().scene.units[1].hp>0);
    if(ally)assert.match(stat(2,'Last turn'),/Revived by #1/);
    assert.equal(relics(1)+relics(3),before-Number(ally));
  }
});

test('a solo Ranger can clear all six floors and defeat the dragon using the displayed intents',()=>{
  const {send,read,next,profile}=adventure();
  send(1,'!class ranger');
  send(1,'!bold');
  let v=read(),foughtDragon=false;
  const visited=[];
  assert.equal(v.scene.turnLimit,60);
  assert.equal(v.scene.floorCount,6);
  for(let turn=0;turn<v.scene.turnLimit&&v.phase==='open';turn++){
    const {floor,boss,rooms,units:[hero],floorName,floorHint}=v.scene;
    if(floor>visited.length||boss&&!foughtDragon){
      const {shared}=profile(1);
      const report=shared.find(r=>r.label==='Floor').value;
      assert.ok(report.includes(floorName)&&report.includes(floorHint));
      assert.equal(Number(shared.find(r=>r.label==='Turns remaining').value),60-turn);
      assert.equal(v.choices.some(c=>c.cmd==='!break'),floor>=3);
      if(!boss){
        assert.equal(hero.canChoose,true);
        assert.equal(rooms.filter(r=>r.hp>0).length,4);
        visited.push(floorName);
      }
    }
    const target=rooms.findIndex(room=>boss||room.hp>0);
    if(floor>1&&hero.path==='base')send(1,'!path force');
    if(boss)foughtDragon=true;
    const order=!hero.hp?'!revenge':hero.focus>=2?'!skill':
      rooms[target].intent.hit>=4?'!dodge':hero.loot?'!cast':'!strike';
    send(1,order+' in '+(target+1));
    v=next();
  }
  assert.deepEqual(visited,['Torch Vaults','Ivy Sanctum','Frost Gallery','Drowned Archive','Ember Foundry','Starfall Cathedral']);
  assert.equal(v.scene.floor,6);
  assert.equal(foughtDragon,true);
  assert.equal(v.end,'won');
});

test('cover alone cannot win and the expedition ends after sixty resolved turns',()=>{
  const {send,next}=adventure();
  send(1,'!safe');
  send(1,'!class warden');
  for(let turn=1;turn<=60;turn++){
    send(1,'!guard');
    const v=next();
    assert.equal(v.end,turn===60?'lost':null);
  }
});

// Hold the attacker, target and forecast constant across floors. A second
// hero searches the same room so a room shield must protect both heroes.
function encounter(floor,cmd,{focus=2,windUp=false,boss=false}={}){
  const s=dungeon.create({random:()=>0});
  const player={key:'1'},ally={key:'2'};
  dungeon.join(s,player);
  dungeon.join(s,ally);
  Object.assign(s,{floor,t:8-floor+(windUp?3:0),boss});
  dungeon.personal(s,'!class mender',{player});
  Object.assign(s.members['1'],{focus,hp:6});
  const responses=[{player,cmd},{player:ally,cmd:'!search in 1'}];
  dungeon.act(s,cmd,{responses});
  return dungeon.view(s).scene;
}

test('Drowned Archive casts spend one relic and shield everyone in the room',()=>{
  const normal=encounter(3,'!cast'),tide=encounter(4,'!cast');
  assert.equal(tide.units[0].loot,0);
  assert.ok(tide.combat.rooms[0].hit>normal.combat.rooms[0].hit);
  assert.equal(tide.rooms[0].ward,1);
  assert.equal(tide.combat.units[0].blocked,2);
  for(const i of [0,1])assert.equal(tide.combat.units[i].hurt,normal.combat.units[i].hurt-1);
});

test('Ember Foundry guards counter an incoming attack and keep their shield',()=>{
  const guard=encounter(5,'!guard');
  assert.equal(guard.combat.units[0].dealt,4);
  assert.ok(guard.combat.units[0].blocked>0);
  assert.equal(encounter(5,'!guard',{windUp:true}).combat.units[0].dealt,0);
  assert.equal(encounter(6,'!guard').combat.units[0].dealt,0);
});

test('Starfall Cathedral adds power to a full-focus Bloom until the dragon wakes',()=>{
  const normal=encounter(6,'!skill'),charged=encounter(6,'!skill',{focus:3});
  assert.equal(normal.combat.units[0].dealt,0);
  assert.equal(charged.combat.units[0].dealt,4);
  assert.equal(charged.combat.units[0].healed,4);
  assert.equal(charged.units[0].focus,1);
  const dragon=encounter(6,'!skill',{focus:3,boss:true});
  assert.equal(dragon.combat.units[0].dealt,0);
  assert.equal(dragon.combat.units[0].healed,4);
  assert.notEqual(dragon.floorHint,charged.floorHint);
});

test('forging consumes one relic and choosing a blade or a ward changes the same fight',()=>{
  function fight(item){
    const {send,next,relics,stat}=adventure();
    send(1,'!class ranger');
    send(1,'!forge '+item+' in 3');
    const before=relics(1);
    next();
    assert.equal(relics(1),before-1);
    send(1,'!strike');
    send(1,'!forge charm');
    assert.equal(stat(1,'Locked in'),'!strike');
    return next().scene;
  }
  const blade=fight('blade'),ward=fight('ward');
  assert.ok(blade.rooms[2].hp<ward.rooms[2].hp);
  assert.ok(ward.units[0].hp>blade.units[0].hp);
});

test('a Seeker filling the last slot with Search or Snare never costs the donor a relic',()=>{
  for(const order of ['!search','!skill']){
    const {send,next,relics,stat}=adventure(2);
    send(2,'!class seeker');
    send(2,'!search in 1');
    next();
    const capacity=Number(stat(2,'Relics').split('/')[1]);
    assert.equal(relics(2),capacity-1);
    const before=relics(1);
    send(1,'!give 2');
    send(2,order);
    assert.equal(stat(1,'Locked in'),'!give 2');
    assert.equal(stat(2,'Locked in'),order);
    next();
    assert.equal(relics(2),capacity);
    assert.equal(relics(1),before,order);
  }
});

test('the floor scales to participating heroes even when a large crowd joins or stops playing',()=>{
  function fight(joined,acting){
    const {send,next}=adventure(joined);
    for(let i=1;i<=acting;i++)send(i,'!guard');
    const opening=next().scene.rooms.map(r=>r.max);
    send(1,'!guard');
    assert.deepEqual(next().scene.rooms.map(r=>r.max),opening);
    return opening;
  }
  const solo=fight(1,1),party=fight(20,20);
  assert.deepEqual(fight(50,1),solo);
  assert.deepEqual(fight(50,20),party);
  assert.ok(party.every((hp,i)=>hp>solo[i]));
});

test('a hero can move and help a distant ally with a single command from their sheet',()=>{
  for(const verb of ['heal','give']){
    const {profile,send,next,relics}=adventure(2);
    send(1,'!class ranger');
    send(2,'!search in 4');
    const before=next().scene.units[1];
    const offer=profile(1).choices.find(c=>c.cmd==='!'+verb+' 2 in 4');
    assert.ok(offer);
    const stock=relics(1);
    send(1,offer.cmd);
    const [helper,ally]=next().scene.units;
    assert.equal(helper.slot,ally.slot);
    assert.equal(helper.ally,2);
    assert.equal(helper.action,verb);
    if(verb==='heal')assert.ok(ally.hp>before.hp);
    else {
      assert.equal(ally.loot,before.loot+1);
      assert.equal(helper.loot,stock-1);
    }
  }
});

function reachFrostGallery(){
  const run=adventure(4);
  const {send,next,read,profile}=run;
  for(let i=1;i<=3;i++)send(i,'!class ranger');
  let v=read();
  for(let turn=0;turn<24&&v.scene.floor<3;turn++){
    assert.ok(!profile(1).choices.some(c=>c.cmd==='!break'));
    send(1,'!break');
    assert.equal(read().votes,0);
    for(let i=1;i<=3;i++){
      const room=v.scene.rooms[i-1],hero=v.scene.units[i-1];
      if(!room.hp)continue;
      const cmd=!hero.hp?'!rally':hero.focus>=2?'!skill':room.intent.hit>=4?'!dodge':'!strike';
      send(i,cmd+' in '+i);
    }
    v=next();
  }
  assert.equal(v.scene.floor,3);
  assert.ok(profile(1).choices.some(c=>c.cmd==='!break'));
  return run;
}

test('a floor three interrupt protects the whole room and charges just one of two interrupters',()=>{
  const {send,next,read}=reachFrostGallery();
  const {rooms,units}=read().scene;
  const heavy=rooms.findIndex(r=>r.intent.hit>=4);
  const other=rooms.findIndex((r,i)=>i!==heavy&&r.intent.hit>0);
  assert.ok(heavy>=0&&other>=0);
  send(2,'!break in '+(heavy+1));
  send(1,'!break in '+(heavy+1));
  send(3,'!strike in '+(heavy+1));
  send(4,'!search in '+(other+1));
  const after=next().scene;
  assert.ok(after.rooms[heavy].hp>0);
  const protectedHeroes=after.units.filter(u=>u.slot===heavy);
  assert.deepEqual(protectedHeroes.map(u=>u.action).sort(),['break','strike','strike']);
  for(const hero of protectedHeroes){
    const before=units[hero.n-1];
    assert.equal(hero.hp,before.hp);
    assert.equal(hero.loot,before.loot-Number(hero.action==='break'));
  }
  assert.ok(after.units[3].hp<units[3].hp);
});

test('an interrupt against armour opens the enemy to more damage from the party',()=>{
  function remaining(order){
    const {send,next,read}=reachFrostGallery();
    const slot=read().scene.rooms.findIndex(r=>r.intent.armor>0);
    assert.ok(slot>=0);
    send(1,'!class warden');
    send(1,order+' in '+(slot+1));
    send(2,'!strike in '+(slot+1));
    return next().scene.rooms[slot].hp;
  }
  assert.ok(remaining('!break')<remaining('!strike'));
});

test('an interrupt during wind-up turns into a free strike and empty packs cannot interrupt',()=>{
  const {send,next,read,profile,stat,relics}=reachFrostGallery();
  const windUp=read().scene.rooms.findIndex(r=>r.intent.hit===0);
  assert.ok(windUp>=0);
  const before=relics(1);
  send(1,'!break in '+(windUp+1));
  send(5,'!join');
  send(5,'!forge blade');
  const after=next().scene;
  assert.equal(after.units[0].action,'strike');
  assert.equal(relics(1),before);
  assert.equal(relics(5),0);
  assert.ok(!profile(5).choices.some(c=>c.cmd==='!break'));
  send(5,'!guard');
  send(5,'!break');
  assert.equal(stat(5,'Locked in'),'!guard');
});
