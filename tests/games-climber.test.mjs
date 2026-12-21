import {test} from 'node:test';
import assert from 'node:assert/strict';
import {climber} from '../src/games/legends.mjs';
import {createGameRoom} from '../src/games/room.mjs';

function race(count=5,random=()=>.33){
  const s=climber.create({random});
  const seat=n=>({key:String(n)});
  for(let n=1;n<=count;n++)climber.join(s,seat(n));
  const scene=()=>climber.view(s).scene;
  const parse=(n,cmd)=>climber.parse(s,cmd,{player:seat(n)});
  const gear=(n,cmd)=>climber.personal(s,cmd,{player:seat(n)});
  const play=(...commands)=>{
    const responses=commands.map(([n,cmd])=>({player:seat(n),cmd}));
    const result=climber.act(s,commands[0][1],{responses});
    assert.ok(!result.error,result.error);
    return result;
  };
  const event=n=>scene().replay.events.find(e=>e.n===n);
  return {s,seat,scene,parse,gear,play,event};
}

test('Rage Climber accepts only live rivals within reach and offers the same targets privately',()=>{
  const {s,seat,parse}=race(11);
  s.members[1].level=4;
  s.members[3].level=5;
  s.members[5].level=4;
  s.members[7].level=6;
  s.members[9].level=4;s.members[9].out=true;
  s.members[11].level=3;
  s.members[2].level=4;
  assert.deepEqual(climber.targets(s,seat(1)),[5,3]);
  const choices=climber.playerChoices(s,seat(1)).filter(c=>c.cmd.startsWith('!push'));
  assert.deepEqual(choices.map(c=>c.cmd),['!push','!push 5','!push 3']);
  assert.equal(parse(1,'!push #3'),'!push 3');
  for(const cmd of ['!push 1','!push #1','!push 2','!push 7','!push 9','!push 11',
    '!push 999','!push 3 5','!push #','!push -1','!push 0','!push #03','!push +3','!brace 1'])
    assert.equal(parse(1,cmd),null,cmd);
  assert.equal(parse(9,'!hop'),null);
  s.members[1].energy=1;
  assert.equal(parse(1,'!push'),null);
  assert.equal(parse(1,'!push #3'),null);
  assert.deepEqual(climber.targets(s,seat(1)),[]);
  assert.ok(!climber.playerChoices(s,seat(1)).some(c=>c.cmd.startsWith('!push')));
  assert.equal(parse(1,'!brace'),'!brace');
});

test('archived races: invalid replacements stay private and a departing target cancels only their incoming order',()=>{
  let now=1000;
  const room=createGameRoom({registry:{climber:{...climber,realtime:false}},clock:()=>now,random:()=>.33});
  room.control({action:'start',id:'climber',pace:'manual',anonymous:true});
  const send=(n,text)=>room.receive({provider:'local',authorId:'user'+n,name:'Climber'+n,at:now,text});
  const view=()=>room.snapshot(true);
  const profile=n=>room.profile(room.current().round,String(n));
  for(let i=1;i<=5;i++)send(i,'!join');
  const before=structuredClone(view().scene);
  send(1,'!push #3');
  for(const invalid of ['!push 2','!push 1','!push 19','!push me'])send(1,invalid);
  send(5,'!hop');
  assert.equal(view().votes,2);
  assert.deepEqual(view().scene,before);
  assert.equal(view().leading,null);
  assert.deepEqual(view().counts,[]);
  assert.equal(profile(1).personal.find(r=>r.label==='Locked in').value,'!push 3');
  assert.ok(!profile(3).personal.some(r=>r.label==='Locked in'));
  send(3,'!game leave');
  assert.equal(view().votes,1);
  room.control({action:'resolve'});
  assert.equal(view().scene.replay.events.find(e=>e.n===1).action,'idle');
  now+=2350;room.tick();
  send(1,'!push 5');send(5,'!brace');
  room.control({action:'resolve'});
  assert.equal(view().scene.replay.events.find(e=>e.n===1).result,'countered');
  now+=2350;room.tick();
  send(1,'!rest');send(1,'!push 5');
  assert.equal(profile(1).personal.find(r=>r.label==='Locked in').value,'!rest');
});

test('a shove cancels a leap, applies gear from departure and expires after one intervening turn',()=>{
  for(const [gear,drop] of [['!rope',1],['!spikes',2]]){
    const r=race();
    r.play([1,'!vault left'],[3,'!vault left'],[5,'!vault left']);
    r.gear(3,gear);
    const before=structuredClone(r.scene());
    const result=r.play([3,'!jump 70 60'],[1,'!push']);
    const {replay,turn}=r.scene(),hit=r.event(3);
    assert.equal(result.delay,2.35);
    assert.equal(turn,2);
    assert.equal(replay.turn,turn);
    assert.equal(replay.cut,before.cut);
    assert.equal(replay.wind,before.wind);
    assert.equal(replay.ledges.length,11);
    assert.deepEqual(replay.ledges,before.ledges);
    assert.deepEqual(replay.before,before.units);
    assert.equal(r.event(1).target,3);
    assert.equal(r.event(1).result,'pushed');
    assert.equal(r.s.members[1].energy,before.units[0].energy-2);
    assert.equal(r.s.members[1].cooldown,1);
    assert.equal(hit.result,'shoved');
    assert.equal(hit.hitBy,1);
    assert.equal(hit.level,hit.fromLevel-drop);
    assert.equal(hit.side,hit.fromSide);
    assert.equal(hit.tile,null);
    assert.equal(hit.energy,before.units[2].energy);
    assert.ok(r.s.members[3].protected);
    assert.equal(r.parse(1,'!push 5'),null);
    assert.equal(r.parse(5,'!push 3'),null);
    assert.equal(r.parse(3,'!turn'),'!turn');
    const saved=structuredClone(replay);
    r.play([1,'!rest'],[5,'!rest']);
    assert.equal(r.s.members[1].cooldown,0);
    assert.equal(r.s.members[3].protected,false);
    assert.equal(r.parse(1,'!push 5'),'!push 5');
    assert.deepEqual(replay,saved);
  }
});

test('the starting floor is safe, and neither protection nor cooldown can be reset by rejoining',()=>{
  const r=race(5);
  r.play([1,'!push 3'],[3,'!hop right']);
  assert.equal(r.event(3).level,0);
  assert.equal(r.event(3).side,0);
  assert.equal(r.event(3).out,false);
  for(const n of [1,3]){
    const returning=climber.checkout(r.s,r.seat(n));
    climber.leave(r.s,String(n));
    climber.join(r.s,r.seat(n+6),{returning});
  }
  assert.deepEqual(r.s.members[7].cooldown,1);
  assert.ok(r.s.members[9].protected);
  assert.equal(r.parse(7,'!push 5'),null);
  assert.equal(r.parse(5,'!push 9'),null);
  const before=structuredClone(r.s);
  assert.ok(climber.act(r.s,'!push 9',{player:r.seat(5)}).error);
  assert.deepEqual(r.s,before);
  r.play([5,'!rest']);
  assert.equal(r.parse(7,'!push 5'),'!push 5');
  assert.equal(r.parse(5,'!push 9'),'!push 9');
});

test('mutual and converging pushes resolve once per victim independently of delivery order',()=>{
  function barrage(reverse){
    const r=race();
    for(const n of [1,3,5])r.gear(n,'!spikes');
    r.play([1,'!vault'],[3,'!vault'],[5,'!vault']);
    const orders=[[1,'!push #3'],[3,'!push 1'],[5,'!push 3']];
    const result=r.play(...(reverse?orders.reverse():orders));
    for(const n of [1,3]){
      assert.equal(r.event(n).pushResult,'pushed');
      assert.equal(r.event(n).drop,2);
      assert.equal(r.event(n).level,0);
      assert.equal(r.s.members[n].energy,1);
    }
    assert.equal(r.event(3).hitBy,1);
    assert.equal(r.event(5).level,2);
    return {result,scene:r.scene()};
  }
  assert.deepEqual(barrage(false),barrage(true));
});

test('brace blocks multiple attackers and counters once, while turning dodges across ridges',()=>{
  const r=race(7);
  r.play(...[1,3,5,7].map(n=>[n,'!vault left']));
  r.play([5,'!push 3'],[3,'!brace'],[1,'!push 3']);
  assert.equal(r.event(3).counter,1);
  assert.equal(r.event(3).result,'braced');
  assert.equal(r.event(3).energy,5);
  assert.equal(r.event(3).level,2);
  assert.equal(r.event(1).result,'countered');
  assert.equal(r.event(1).level,1);
  assert.equal(r.event(5).result,'blocked');
  assert.equal(r.event(5).level,2);
  r.play([7,'!push 3'],[3,'!turn']);
  assert.equal(r.event(7).pushResult,'dodged');
  assert.equal(r.event(3).result,'dodged');
  assert.equal(r.event(3).side,1);
  assert.ok(r.event(3).level>=2);
  assert.equal(r.event(3).drop,0);
});

test('a pushed idle climber can fall below the old line before the leader raises it again',()=>{
  const r=race();
  r.s.high=12;r.s.cut=5;
  for(const m of Object.values(r.s.members))m.level=5;
  r.s.members[2].level=12;
  r.gear(2,'!spikes');
  r.gear(3,'!spikes');
  r.play([1,'!push 3'],[2,'!hop'],[5,'!vault']);
  assert.equal(r.scene().replay.cut,5);
  assert.equal(r.event(3).action,'idle');
  assert.equal(r.event(3).level,3);
  assert.equal(r.event(3).out,true);
  assert.equal(r.event(4).out,true);
  assert.equal(r.event(5).out,false);
  assert.equal(r.scene().cut,r.scene().high-7);
  assert.ok(r.scene().cut>5);
  assert.ok(!r.scene().units.some(u=>u.n===3));
  assert.equal(r.parse(3,'!brace'),null);
  const returning=climber.checkout(r.s,r.seat(3));
  climber.leave(r.s,'3');
  climber.join(r.s,r.seat(6),{returning});
  assert.equal(r.s.members[6].out,true);
});

test('wind, equipment, tile pickups and angle controls agree with the landing preview',()=>{
  const kinds=new Set();
  for(let seed=0;seed<10;seed++)for(const tool of ['!rope','!spikes']){
    for(const cmd of ['!hop','!vault right','!dash left','!jump 30 49','!jump 70 85','!turn','!rest','!brace']){
      const r=race(1,()=>seed/10);
      r.gear(1,tool);
      const snapshot=structuredClone(r.s);
      const expected=climber.preview(r.s,cmd,r.seat(1));
      assert.deepEqual(r.s,snapshot);
      const result=r.play([1,cmd]),event=r.event(1);
      for(const key of ['move','level','side','energy','tile','result'])assert.equal(event[key],expected[key],cmd);
      kinds.add(event.tile);
      if(event.tile==='camp')assert.equal(event.energy,6);
      if(event.tile==='crystal'){
        assert.equal(r.s.members[1].shards,1);
        assert.equal(result.points,event.level+3);
      }
      if(event.tile==='ice'&&event.move==='hop')assert.equal(event.level,tool==='!spikes'?1:0);
      if(event.move==='dash'&&r.scene().replay.wind)assert.equal(event.side,Number(r.scene().replay.wind>0));
    }
  }
  for(const kind of ['ice','spring','crystal','camp','stone'])assert.ok(kinds.has(kind),kind);
});

test('summit ties include only successful landings after all counters and interruptions',()=>{
  const r=race();
  r.s.high=27;r.s.cut=20;
  for(const m of Object.values(r.s.members))m.level=27;
  const result=r.play([5,'!hop'],[3,'!hop'],[2,'!hop'],[1,'!push 3']);
  assert.equal(result.end,'won');
  assert.deepEqual(result.winners,['2','5']);
  assert.equal(r.event(3).level,26);
  assert.equal(r.event(3).result,'shoved');
  assert.equal(r.scene().cut,21);
});
