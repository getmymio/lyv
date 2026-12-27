import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games,publishedGames} from '../src/games/room.mjs';
import {createGameRoom as classicRoom} from './classic-games.mjs';
import {broadcastCommands,broadcastScene} from '../public/games/stage.js';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';

function start(id,options={},create=createGameRoom){
  let time=1000;
  const room=create({clock:()=>time,random:()=>.42,...options});
  room.control({action:'start',id,pace:'manual'});
  const read=()=>room.snapshot(true);
  const act=action=>room.control({action,turn:read().turn,size:50});
  return {room,read,act,chat:(name,text)=>room.receive({at:time,name,text,provider:'local'}),
    advance:()=>{time+=1500;room.tick();}};
}

test('the shared live prompt keeps useful moves and leaves games with their own HUD alone',()=>{
  const moves={
    farm:['!join','!sow grain','!water','!reap','!work','!coop','!talk Pip','!quest','!deliver','!sell'],
    climber:['!join','!hop','!vault','!dash','!turn','!brace','!rest','!push','!rope','!spikes','!route'],
    dungeon:['!join','!scout','!strike','!skill','!guard','!search','!heal','!dodge','!class']
  };
  for(const id of publishedGames){
    const {read,act}=start(id);
    act('crowd');
    const v=read(),prompt=broadcastCommands(v);
    if(moves[id])for(const cmd of moves[id])assert.ok(prompt.includes(cmd),id+' '+cmd);
    else assert.equal(prompt,'',id);
    for(const phase of ['paused','ended'])assert.equal(broadcastCommands({...v,phase}),'',id);
  }
  const climb=start('climber').read();
  assert.doesNotMatch(broadcastCommands(climb),/!climb/,'the start sign already gives this command');
  const storm={riseIn:8,avalancheIn:3,side:1,escapeIn:10};
  const notice=broadcastCommands({...climb,scene:{...climb.scene,storm,units:[{frost:2}]}});
  assert.match(notice,/!climb left/);
  assert.match(notice,/!rest .*frost/);
  assert.doesNotMatch(notice,/!join/);
  const dungeon=start('dungeon').read();
  dungeon.scene.rooms[0].intent.hit=5;
  assert.match(broadcastCommands(dungeon),/!dodge in 1/);
  dungeon.scene.units=[{n:2,hp:0,slot:1}];
  assert.match(broadcastCommands(dungeon),/!revive 2 in 2/);
});

test('Forest Village keeps one urgent instruction and all 80 villagers in view in both layouts',()=>{
  const {room,read}=start('village');
  room.control({action:'crowd',turn:0,size:80});
  const v=read();
  Object.assign(v.scene,{started:true,alert:'Flare · 4 stranded · !rescue',rescueReady:true});
  for(const tall of [false,true]){
    const plan=design(scenes.village,broadcastScene(v,tall));
    const markup=names(plan);
    assert.equal(plan.units.length,80);
    assert.ok(plan.units.every(m=>m.x>=m.k&&m.x<=plan.w-m.k&&m.y>m.k&&m.y<plan.h-m.k));
    assert.equal((markup.match(/data-player=/g)||[]).length,80);
    assert.match(markup,/Flare · 4 stranded/);
    assert.equal((markup.match(/!rescue/g)||[]).length,1);
    for(const cmd of ['!fell','!mine','!stoke','!hunt','!cook','!rescue','!tend','!rest','!winter'])
      assert.ok(markup.includes(cmd),cmd);
    assert.equal((markup.match(/data-username=/g)||[]).length,80);
    assert.doesNotMatch(markup,/Forest Village/);
  }
});

test('only rehearsal can fill seats, without sending whispers or replacing a local player',()=>{
  const live=start('aram',{live:true});
  assert.throws(()=>live.act('crowd'));
  assert.equal(live.read().players,0);
  const tickets=[];
  const {room,read,chat,act}=start('dungeon',{onAccess:x=>tickets.push(x)});
  chat('Ivy','!join');
  act('crowd');
  assert.equal(read().players,50);
  assert.equal(room.snapshot().simulated,49);
  assert.equal(tickets.length,1);
  assert.equal(room.profile(tickets[0].round,tickets[0].key).number,1);
  act('pause');
  assert.throws(()=>act('crowd'));
  act('resume');
  act('crowd');
  assert.equal(read().votes,49);
  chat('Ivy','!score');
  assert.equal(read().focus,1);
  assert.match(read().help,/#1 Ivy/);
  assert.doesNotMatch(JSON.stringify(read()),/rehearsal-crowd|authorId|simulated/);
});

test('default rehearsal crowd can use side actions and then submit independent orders',()=>{
  for(const id of Object.keys(games)){
    let now=1000;
    const room=createGameRoom({clock:()=>now,random:()=>.42,onAccess:()=>assert.fail('Crowd requested private access')});
    room.control({action:'start',id,pace:'manual'});
    room.control({action:'crowd',turn:0});
    const joined=room.snapshot();
    assert.equal(joined.players,20,id);
    // Joining Boss already loads a fighter, so its first action starts the personal cooldown.
    if(id==='boss')now+=joined.cooldownMs;
    room.control({action:'interact',turn:0});
    const ready=room.snapshot();
    assert.ok(ready.revision>joined.revision,id);
    if(id==='boss')assert.equal(ready.turn,20,id);
    assert.equal(ready.votes,0,id);
    now+=800;
    room.control({action:'crowd',turn:ready.turn});
    assert.equal(room.snapshot().votes,ready.realtime?0:20,id);
    if(!ready.realtime)room.control({action:'resolve',turn:0});
    const result=room.snapshot(true);
    if(id==='borrowed-walls'){
      // Rehearsal riders on the road finish their journey before taking another order.
      const travelling=ready.scene.walls.seats.filter(h=>h.arriveAt>ready.scene.walls.t);
      assert.ok(travelling.length>0&&travelling.length<20);
      assert.equal(result.turn,ready.turn+20-travelling.length,id);
    }else assert.equal(result.turn,ready.realtime?ready.turn+20:1,id);
    assert.doesNotMatch(JSON.stringify(result),/rehearsal-crowd|authorId|simulated/,id);
  }
});

test('all rooms fill and act, with stable seat numbers and both broadcast aspect ratios',()=>{
  for(const id of Object.keys(games)){
    const {act,read,advance}=start(id);
    act('crowd');
    assert.equal(read().players,50,id);
    if(id==='boss')advance();
    act('crowd');
    if(read().seconds) {
      assert.equal(read().votes,50,id);
      act('resolve');
    }
    advance();
    const v=read();
    assert.ok(v.turn>0,id);
    for(const vertical of [false,true]) {
      const scene=broadcastScene(v,vertical);
      assert.deepEqual(scene.crew.map(p=>p.number),Array.from({length:50},(_,i)=>i+1),id);
      const plan=design(scenes[id],scene);
      assert.deepEqual([plan.w,plan.h],vertical?[900,1600]:[1200,675],id);
      assert.doesNotMatch(names(plan)+flat(plan,true),/undefined|NaN|Infinity/,id);
      const seats=new Set(plan.units.map(unit=>unit.n));
      assert.equal(seats.size,['aram','doom'].includes(id)?15:50,id);
    }
  }
});

test('Ferry Hungry shows each stove once on both outputs with its own command strip',()=>{
  const {room,read}=start('ferry-hungry');
  room.control({action:'crowd',turn:0,size:99});
  const v=read();
  assert.equal(broadcastCommands(v),'');
  for(const tall of [false,true]){
    const scene=broadcastScene(v,tall);
    assert.deepEqual(scene.ferry,v.scene.ferry);
    assert.equal(scene.ferry.seats[98].address,'99');
    assert.equal(new Set(design(scenes[v.id],scene).units.map(p=>p.n)).size,99);
  }
});

test('The Empty Saddle keeps 99 riders and one set of command hints on both outputs',()=>{
  const {room,read,act,advance}=start('borrowed-walls');
  room.control({action:'crowd',turn:0,size:99});
  advance();
  act('interact');
  const v=read();
  assert.equal(broadcastCommands(v),'');
  const names=new Map(v.crew.map(p=>[p.number,p.label]));
  for(const portrait of [false,true]){
    const scene=broadcastScene(v,portrait);
    const plan=design(scenes[v.id],scene);
    assert.equal(new Set(plan.units.map(p=>p.n)).size,99);
    assert.deepEqual(scene.walls.seats,v.scene.walls.seats.map(seat=>({...seat,label:names.get(seat.n)})));
    assert.equal(broadcastScene({...v,crew:[]},portrait).walls.seats[98].label,'#99');
    assert.ok(!v.scene.walls.seats.some(seat=>Object.hasOwn(seat,'label')));
  }
});

test('Millwater keeps 99 numbered plots in the same financial state in both projections',()=>{
  const {room,read}=start('millwater');
  room.control({action:'crowd',turn:0,size:99});
  const v=read();
  for(const tall of [false,true]){
    const scene=broadcastScene(v,tall);
    const plan=design(scenes.millwater,scene);
    assert.equal(new Set(plan.units.map(p=>p.n)).size,99);
    assert.deepEqual(scene.millwater,v.scene.millwater);
    assert.equal(scene.millwater.seats[98].address,'I11');
  }
});

test('Boss keeps all 99 identities and the same defence on both outputs',()=>{
  const {room,read}=start('boss');
  room.control({action:'crowd',turn:0,size:99});
  room.control({action:'practiceBoss',round:room.current().round,cmd:'!bat low'});
  const v=read();
  for(const portrait of [false,true]){
    const scene=broadcastScene(v,portrait);
    assert.equal(scene.boss.guard.pending.mode,'bat');
    const plan=design(scenes.boss,scene);
    assert.deepEqual(plan.units.map(u=>u.n).sort((a,b)=>a-b),Array.from({length:99},(_,i)=>i+1));
    assert.doesNotMatch(flat(plan),/undefined|NaN|Infinity|practiceSeats|authorId/);
  }
});

test('both wagon layouts keep all 99 homes and the same ferry ticket',()=>{
  const {room,read}=start('wagons');
  room.control({action:'crowd',turn:0,size:99});
  const v=read();
  assert.equal(v.scene.wagons.seats.length,99);
  for(const portrait of [false,true]){
    const scene=broadcastScene(v,portrait);
    assert.equal(scene.wagons.ticket,v.scene.wagons.ticket);
    const plan=design(scenes.wagons,scene);
    assert.deepEqual(plan.units.map(u=>u.n).sort((a,b)=>a-b),Array.from({length:99},(_,i)=>i+1));
    assert.doesNotMatch(flat(plan),/undefined|NaN|Infinity|practiceSeats|authorId/);
  }
});

test('both Aisle 99 layouts keep the same 99 workers, clock and crossing during a rehearsal',()=>{
  const {room,read,advance}=start('aisle');
  room.control({action:'crowd',turn:0,size:99});
  advance();
  const v=read();
  assert.equal(v.scene.aisle.workers.length,99);
  const seats=Array.from({length:99},(_,i)=>i+1);
  for(const portrait of [false,true]){
    const scene=broadcastScene(v,portrait);
    assert.deepEqual(scene.aisle.gate,v.scene.aisle.gate);
    assert.equal(scene.aisle.remainingMs,v.scene.aisle.remainingMs);
    const plan=design(scenes.aisle,scene);
    assert.deepEqual(plan.units.map(u=>u.n).sort((a,b)=>a-b),seats);
    assert.doesNotMatch(flat(plan),/undefined|NaN|Infinity|practiceSeats|authorId/);
  }
});

test('large jump queues advance in flights, keeping every accepted move and the knockout line',()=>{
  const {act,advance,read,chat}=start('climber',{},classicRoom);
  act('crowd');act('crowd');
  assert.equal(read().queued,49);
  advance();
  assert.equal(read().turn,7);
  assert.equal(read().scene.flights.length,5);
  for(let i=0;i<16&&read().queued;i++) advance();
  assert.equal(read().turn,50);
  assert.equal(read().queued,0);
  assert.equal(read().scene.alive,50);
  advance();
  chat('Extra','!hop right');
  advance();
  const pad=read().scene.pads[2];
  chat('Extra','!'+pad.move+' '+pad.side);
  assert.ok(read().scene.closed);
  assert.ok(read().scene.alive<50);
  const {scene}=read();
  assert.ok(scene.players.filter(p=>!p.eliminated).every(p=>scene.pads[p.level].y+scene.scroll<440));
});

test('a large checkpoint party needs half of actual answers and does not expose pending rulings',()=>{
  for(const correct of [3,4]){
    const {act,chat,read}=start('checkpoint',{},classicRoom);
    const c=read().scene;
    const answer=c.kg!==c.actual?'!detain':c.valid<c.day||c.seal!==c.port?'!deny':'!approve';
    for(let i=0;i<8;i++)chat('Inspector '+i,i<correct?answer:answer==='!approve'?'!deny':'!approve');
    assert.equal(read().leading,null);
    assert.deepEqual(read().counts,[]);
    act('resolve');
    assert.equal(read().scene.good,correct>=4);
    assert.equal(read().crew.filter(p=>p.score>0).length,correct);
  }
});

test('a relay retains individual work, advances boards and saves one result',()=>{
  const {act,read,room,chat}=start('lift',{},classicRoom);
  for(let i=0;i<8;i++)chat('Keeper'+i,'!join');
  for(let i=0;i<4;i++)chat('Keeper'+i,'!light lift');
  assert.equal(read().phase,'open');
  assert.equal(read().scene.step,0);
  assert.equal(room.snapshot().plays,0);
  assert.ok(read().crew.find(p=>p.number===1).score>0);
  for(let i=4;i<8;i++)chat('Keeper'+i,'!light lift');
  assert.equal(read().phase,'ended');
  assert.equal(room.snapshot().plays,1);
  assert.throws(()=>act('crowd'));
});

test('matching a second adventure job earns a coordination point for paid work',()=>{
  for(const split of [false,true]){
    const {act,read,chat}=start('dungeon',{},classicRoom);
    for(let i=0;i<8;i++){
      chat('Ranger'+i,split&&i>=5?'!ward':'!pick');
      chat('Ranger'+i,'!left');
    }
    act('resolve');
    assert.equal(read().crew.find(p=>p.number===1).score,split?2:1);
  }
});
