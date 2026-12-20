import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from './classic-games.mjs';

function play(id,n=2){
  let now=1000;
  const tickets=[];
  const room=createGameRoom({clock:()=>now,random:()=>.42,onAccess:t=>tickets.push(t)});
  const read=()=>room.snapshot(true);
  const send=(number,text)=>room.receive({provider:'local',name:'Viewer'+number,text,at:now});
  room.control({action:'start',id,pace:'manual'});
  for(let i=1;i<=n;i++)send(i,'!join');
  return {send,read,panel:i=>room.profile(tickets[i-1].round,tickets[i-1].key),
    resolve(){room.control({action:'resolve',turn:read().turn});now+=10000;room.tick();},
    next(){now+=2000;room.tick();}};
}

test('all games give a rehearsal crowd a job without locking in a ballot',()=>{
  for(const [id,g] of Object.entries(games)){
    assert.ok(g.interactions.length>=2,id);
    const room=createGameRoom({random:()=>.42});
    room.control({action:'start',id,pace:'manual'});
    room.control({action:'crowd',turn:0,size:50});
    const before=structuredClone(room.snapshot());
    room.control({action:'interact',turn:0});
    const after=room.snapshot();
    assert.equal(after.players,50,id);
    assert.equal(after.votes,0,id);
    assert.ok(after.revision>before.revision,id);
    assert.notDeepEqual(after.scene,before.scene,id);
  }
});
test('mining and hunting affect both the advertised and resolved cost, once per chest',()=>{
  const {send,read,panel,resolve}=play('dungeon',8);
  const reward=read().scene.reward;
  send(1,'!left');send(1,'!mine');send(1,'!mine');
  assert.equal(read().scene.reward,reward);
  assert.equal(read().votes,1);
  assert.ok(!panel(1).choices.some(x=>x.cmd==='!hunt'));
  send(2,'!mine');send(3,'!hunt');send(4,'!hunt');
  assert.equal(read().scene.reward,reward+1);
  assert.equal(read().scene.cost,'0–0');
  assert.ok(read().choices[0].label.includes('+'+(reward+1)));
  resolve();
  assert.equal(read().scene.gold,6+reward+1);
  assert.deepEqual(read().scene.kits,{});
  assert.ok(panel(1).choices.some(x=>x.cmd==='!mine'));
});
test('the two forage routes earn one shared delivery bonus',()=>{
  const {send,read,resolve}=play('trails');
  send(1,'!leaf');send(2,'!nectar');send(1,'!trail moss');resolve();
  assert.equal(read().scene.food,2);
  assert.equal(read().scene.trips[0].food,2);
  send(1,'!trail moss');resolve();
  assert.equal(read().scene.food,3);
});
test('both machinery crews can rescue an unconnected train',()=>{
  const {send,read,resolve}=play('train');
  send(1,'!stoke');send(2,'!weld');send(1,'!stay');resolve();
  assert.equal(read().scene.backup,true);
  assert.deepEqual(read().scene.stamps,[true]);
});
test('inspection equipment only rewards correct individual answers',()=>{
  const {send,panel,read,resolve}=play('checkpoint',6);
  for(let i=0;i<6;i++){
    send(i+1,i%2?'!inspect':'!weigh');
    send(i+1,['!approve','!deny','!detain'][Math.floor(i/2)]);
  }
  assert.equal(read().leading,null);
  assert.deepEqual(read().counts,[]);
  resolve();
  assert.deepEqual(Array.from({length:6},(_,i)=>panel(i+1).score).sort(),[0,0,0,0,1,2]);
});
test('gear is consumed on a jump, survives turning, and never grants repeat points',()=>{
  const {send,read,panel,next}=play('climber',1);
  send(1,'!spikes');send(1,'!turn');next();
  assert.equal(read().scene.kits[1],2);
  send(1,'!hop right');next();assert.equal(panel(1).score,13);
  send(1,'!rope');send(1,'!jump 10 1');next();
  assert.equal(read().scene.players[0].level,1);
  assert.deepEqual(read().scene.kits,{});
  assert.equal(panel(1).score,13);
});
test('nonogram presses pair by tile, allow corrections, and work with an odd crowd',()=>{
  const {send,read,panel}=play('nonogram',26);
  send(1,'!ink');send(26,'!chalk');
  assert.equal(read().scene.cells[0],0);
  assert.ok(panel(1).choices.some(a=>a.cmd==='!chalk'));
  send(1,'!chalk');
  assert.equal(read().scene.cells[0],-1);
  assert.ok(!panel(1).choices.some(a=>a.cmd==='!ink'));
  send(2,'!ink');assert.equal(read().scene.cells[1],1);
  send(2,'!erase B1');send(2,'!chalk');assert.equal(read().scene.cells[1],-1);
});
