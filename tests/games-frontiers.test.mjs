import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from './classic-games.mjs';
import {scenes} from '../public/games/frontiers.js';

function round(id,random=.42) {
  let clock=500;
  const tickets={};
  const room=createGameRoom({clock:()=>clock,random:()=>random,onAccess:t=>tickets[t.name]=t});
  const run=(action,extra={})=>{room.control({action,...extra});return room.snapshot();};
  run('start',{id,pace:'manual'});
  const play=(text,name='Ash')=>room.receive({name,text,at:clock,platform:'local'});
  const done=()=>{run('resolve');clock+=6000;return room.snapshot();};
  const profile=name=>room.profile(tickets[name].round,tickets[name].key);
  return {play,done,view:room.snapshot,run,profile};
}
const correct={Shield:'!siege',Bolt:'!shield',Siege:'!bolt'};
for(const id of ['rift','aram'])test(id+' solo reads the forecast and counters the CPU',()=>{
  for(const seed of [.1,.4,.8]){
    const {play,view,done,profile}=round(id,seed);
    let v=view();
    for(let n=0;n<9&&v.phase==='open';n++){
      play(correct[v.scene.forecast[1]]);
      assert.equal(view().votes,1);
      v=done();
    }
    assert.equal(v.end,'won');
    assert.ok(v.scene.hp[0]>v.scene.hp[1]);
    assert.ok(profile('Ash').score>0);
  }
});
test('two rival orders replace in place and stay hidden from both broadcast layouts',()=>{
  const {play,done,profile,view}=round('rift');
  play('!bolt top');
  play('!spawn cannon bot');
  play('!shield bot','Oak');
  assert.equal(view().votes,2);
  assert.equal(view(true).leading,null);
  assert.deepEqual(view(true).counts,[]);
  assert.ok(!JSON.stringify(view(true).scene).includes('siege bot'));
  assert.ok(profile('Ash').personal.some(x=>x.value==='!siege bot'));
  assert.doesNotMatch(JSON.stringify(profile('Oak').personal),/siege bot/);
  const v=done();
  assert.equal(v.scene.army.length,2);
  assert.equal(v.scene.army[0].unit,'siege');
  assert.equal(v.scene.gates[1][2],1);
  assert.equal(v.scene.gates[1][1],4);
});
test('kits cannot consume gold committed to a sapper, or be bought twice',()=>{
  const {play,done,profile}=round('aram');
  for(let i=0;i<4;i++){play('!shield');play('!shield','Oak');done();}
  const stat=key=>profile('Ash').personal.find(s=>s.label===key).value;
  assert.equal(stat('Gold'),'40');
  play('!boom');play('!buy boots');
  assert.equal(stat('Loadout'),'Standard');
  play('!bolt');play('!buy range');play('!buy armour');
  assert.equal(stat('Loadout'),'range');
  assert.equal(stat('Gold'),'0');
  done();
  assert.ok(+stat('Gold')>0);
});
test('the four boss counters protect a solo run and reckless strikes cost the beacon',()=>{
  for(const counter of [true,false]){
    const {play,view,done}=round('doom');
    let v=view();
    while(v.phase==='open'){
      play(counter&&v.turn<7?'!'+v.scene.forecast[2]:'!bolt');
      v=done();
    }
    assert.equal(v.end,counter?'won':'lost');
    if(counter)assert.equal(v.scene.phase,4);
  }
});
test('marshals receive the four corners in order and fort attacks settle simultaneously',()=>{
  const {play,done,profile}=round('corners');
  for(const name of ['Ash','Oak','Elm','Pine'])play('!send',name);
  const v=done();
  assert.deepEqual(v.scene.hp,[30,30,30,30]);
  assert.equal(profile('Pine').personal.find(x=>x.label==='Side').value,'Orchid');
});
test('all tactical previews and battle fallbacks escape names',()=>{
  for(const id of Object.keys(scenes)){
    const g=games[id],ctx={random:()=>.42,player:{key:'unique-key',label:'<unsafe>'},legacy:{}};
    const state=g.create(ctx);
    for(let i=0;i<2;i++){
      const v=g.view(state,ctx);
      assert.doesNotMatch(scenes[id](v.scene),/unique-key|<unsafe>|NaN|undefined/);
      if(!i)g.act(state,v.choices[0].cmd,ctx);
    }
  }
});
test('host choices are isolated, validated, and locked at the first order',()=>{
  for(const id of ['raid','party','estate']){
    const {play,view,run,done}=round(id);
    assert.equal(view(true).hostChoices,undefined);
    const cmd=view().hostChoices[1].cmd;
    assert.throws(()=>run('host',{turn:0,cmd:'!invalid'}));
    run('host',{turn:0,cmd});
    play(view().choices[0].cmd);
    assert.throws(()=>run('host',{turn:0,cmd}));
    done();
    assert.throws(()=>run('host',{turn:0,cmd}));
    if(id!=='raid')assert.deepEqual(view().hostChoices,[]);
  }
});

test('collective damage is independent of chat order once minions have teams',()=>{
  function resolve(order){
    const {play,done}=round('aram');
    const names=['A','B','C','D'],actions=['!shield','!siege','!shield','!bolt'];
    for(const name of names)play('!join',name);
    for(const n of order)play(actions[n],names[n]);
    return done().scene.gates;
  }
  assert.deepEqual(resolve([0,1,2,3]),resolve([2,3,0,1]));
});

test('purely defensive loops do not win and corner victories need a plan',()=>{
  for(const seed of [.1,.4,.8]){
    for(const [id,cmd] of [['corners','!repair'],['aram','!heal'],['rift','!heal'],['rift','!pit']]){
      const {play,done,view}=round(id,seed);
      let v=view();
      for(let i=0;i<9&&v.phase==='open';i++){play(cmd);v=done();}
      assert.notEqual(v.end,'won',id+' '+seed);
    }
    const {play,done,view}=round('corners',seed);
    for(const cmd of ['send','send','train','repair','repair','repair','flank']){
      if(view().phase==='ended') break;
      play('!'+cmd);done();
    }
    assert.equal(view().end,'won',String(seed));
  }
});

test('losing players see individual outcomes and a last departure clears pending orders',()=>{
  const game=round('arena');
  game.play('!class ranger','Spare');
  assert.equal(game.view().players,0);
  for(const name of ['Ash','Oak'])game.play('!q',name);
  game.done();
  game.play('!q');
  game.play('!game leave','Oak');
  assert.equal(game.view().votes,0);
  assert.equal(game.profile('Ash').note,'Victory');
  assert.ok(!game.profile('Ash').personal.some(row=>row.label==='Locked in'));
  const duel=round('aram');
  for(let i=0;i<7&&duel.view().phase==='open';i++){
    duel.play('!shield','Ash');duel.play('!bolt','Oak');duel.done();
  }
  assert.equal(duel.profile('Ash').note,'Victory');
  assert.notEqual(duel.profile('Oak').note,'Victory');
});

test('team requests keep the match fair and discounted orders cannot spend twice',()=>{
  const {play,profile,view}=round('rift');
  play('!join red','Ash');
  play('!join red','Oak');
  assert.equal(profile('Ash').personal.find(x=>x.label==='Side').value,'Ember');
  assert.equal(profile('Oak').personal.find(x=>x.label==='Side').value,'Azure');
  play('!boom','Oak');
  assert.equal(view().votes,0);
});
