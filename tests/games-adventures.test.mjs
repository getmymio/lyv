import assert from 'node:assert/strict';
import test from 'node:test';
import {games} from '../src/games/adventures.mjs';
import {scenes} from '../public/games/adventures.js';

const {dungeon,trails,train} = games;
const setup = (value=.42, legacy={}) => ({random:()=>value,legacy,leading:null});

test('each adventure is playable and renders public scenes with valid options through a whole run',()=>{
  for (const [id,game] of Object.entries(games)) {
    for (const roll of [0,.36,.61,.99]) {
      const ctx = setup(roll,{runs:1});
      const s = game.create(ctx);
      let result;
      for(let turn=0;turn<15;turn++) {
        const v = game.view(s,ctx);
        assert.doesNotMatch(scenes[id](v.scene),/undefined|NaN/);
        const commands = v.choices.map(c=>c.cmd);
        if (result?.end) {
          assert.equal(commands.length,0);
          break;
        }
        assert.ok(commands.length>0 && commands.length<=4);
        assert.equal(new Set(commands).size,commands.length);
        for(const cmd of commands) {
          assert.ok(game.verbs.includes(cmd.slice(1).split(' ')[0]));
          if (game.parse) assert.equal(game.parse(s,cmd),cmd);
        }
        result = game.act(s,commands[0],ctx);
        assert.ok(!result.error);
      }
      assert.ok(result.end);
    }
  }
});

test('dungeon lantern reveals one pre-rolled trap, charges the vault once and cannot reroll',()=>{
  const ctx=setup(.95,{bank:10});
  const s=dungeon.create(ctx);
  const first=dungeon.view(s,ctx);
  assert.equal(first.tie,'!right');
  assert.equal(first.scene.cost,'1–2');
  assert.ok(!Object.hasOwn(first.scene,'damage'));
  assert.equal(dungeon.act(s,'!lantern',ctx).legacy.bank,7);
  assert.ok(dungeon.act(s,'!lantern',ctx).error);
  assert.equal(s.bank,7);
  assert.equal(dungeon.view(s,ctx).scene.cost,'2');
  dungeon.act(s,'!left',setup(0));
  assert.equal(s.hp,2);
});

test('a wipe erases only loose gold and a successful third chest automatically banks the floor',()=>{
  const s=dungeon.create(setup(.99));
  dungeon.act(s,'!right',setup(.99));
  dungeon.act(s,'!left',setup(.99));
  const wipe=dungeon.act(s,'!left',setup(.99));
  assert.equal(wipe.legacy.bank,6);
  assert.equal(wipe.points,0);
  assert.deepEqual(s.past,[6,0]);
  assert.equal(dungeon.act(s,'!right',setup()).end,'lost');
  const ctx=setup(0),run=dungeon.create(ctx);
  let result;
  for(let i=0;i<9;i++) result=dungeon.act(run,'!left',ctx);
  assert.equal(result.end,'won');
  assert.deepEqual(run.past,[24,24,24]);
  assert.equal(result.legacy.bank,72);
});

test('two clear stump trips plus three moss trips always hatch a worker, despite a blocked shortcut',()=>{
  for(const seed of [0,.2,.5,.7,.99]) {
    const ctx=setup(seed,{hatched:5});
    const s=trails.create(ctx);
    let result;
    for(let i=0;i<5;i++) {
      const v=trails.view(s,ctx);
      assert.equal(v.tie,'!trail moss');
      assert.ok(!Object.hasOwn(v.scene,'route'));
      result=trails.act(s,v.scene.forecast==='clear'?'!trail stump':'!trail moss',ctx);
    }
    assert.equal(result.end,'won');
    assert.equal(s.food,9);
    assert.equal(result.legacy.hatched,6);
  }
  const s=trails.create(setup());
  s.route=['risk','risk','blocked','blocked','clear'];
  assert.equal(trails.act(s,'!trail stump',setup(.33)).points,0);
  assert.equal(trails.act(s,'!trail stump',setup(1/3)).points,3);
  for(let i=0;i<2;i++) assert.equal(trails.act(s,'!trail stump',setup(.99)).points,0);
  assert.equal(trails.act(s,'!trail moss',setup()).end,'lost');
});

test('train canonicalizes swap votes and previews the leader without moving actual cars',()=>{
  const ctx=setup();
  const s=train.create(ctx);
  for(const cmd of ['!swap 1 1','!swap 0 4','!swap 5 6','!swap 2 4!','!stay 3']) assert.equal(train.parse(s,cmd),null);
  assert.equal(train.parse(s,'!swap 4 2'),'!swap 2 4');
  const initial=structuredClone(s);
  const scene=train.view(s,{leading:'!swap 2 4'}).scene;
  assert.equal(scene.preview[1],'Clinic');
  assert.equal(scene.line[1],'Pantry');
  assert.deepEqual(s,initial);
  assert.equal(train.tie(s,['!stay','!swap 1 2','!swap 2 4']),'!swap 2 4');
  assert.equal(train.tie(s,['!swap 1 3','!swap 2 4']),'!swap 1 3');
  assert.equal(train.act(s,'!swap 2 4',ctx).points,1);
  assert.equal(train.act(s,'!stay',ctx).points,1);
  const final=train.act(s,'!swap 1 4',ctx);
  assert.equal(final.end,'won');
  assert.equal(final.legacy.fewest,2);
});

const worker=(game,state,key)=>{
  const player={key,label:'Member '+key};
  game.join(state,player);
  return text=>game.personal(state,text,{player});
};

test('job assignments keep player keys private and leaving withdraws a pending job',()=>{
  for(const [id,game] of Object.entries(games)) {
    const s=game.create(setup());
    const action=game.view(s,setup()).actions[0];
    const use=worker(game,s,'private-key');
    assert.equal(use('!unrelated'),null);
    assert.ok(use(action.cmd).note);
    const committed=structuredClone(s);
    assert.ok(use(action.cmd).error);
    assert.deepEqual(s,committed);
    const v=game.view(s,setup());
    assert.doesNotMatch(JSON.stringify(v),/private-key/);
    assert.doesNotMatch(scenes[id](v.scene),/undefined|NaN|private-key/);
    game.leave(s,'private-key');
    assert.deepEqual(s,game.create(setup()));
  }
});

test('the lantern preserves crew choices through the reveal and the next chest settles them once',()=>{
  const ctx=setup(.99,{bank:9});
  const s=dungeon.create(ctx);
  const first=worker(dungeon,s,'a'),second=worker(dungeon,s,'b');
  const reward=s.chest.reward;
  first('!ward');
  second('!ward');
  worker(dungeon,s,'c')('!pick');
  assert.equal(dungeon.view(s).scene.cost,'0–1');
  assert.equal(dungeon.view(s).scene.reward,reward+1);
  assert.equal(dungeon.act(s,'!lantern',ctx).awards,undefined);
  assert.equal(dungeon.view(s).scene.cost,'1');
  assert.ok(first('!rescue').error);
  assert.deepEqual(dungeon.act(s,'!left',ctx).awards,[{key:'a',points:2},{key:'b',points:2},{key:'c',points:1}]);
  assert.equal(s.gold,7+reward);
  assert.equal(s.hp,3);
  assert.equal(dungeon.member(s,{key:'a'}).level,2);
  assert.ok(first('!ward').error);
  assert.ok(first('!rescue').note);
  const wipe=dungeon.act(s,'!left',ctx);
  assert.equal(wipe.points,3);
  assert.deepEqual(wipe.awards,[{key:'a',points:3}]);
  assert.equal(s.bank,9);
  assert.ok(first('!ward').note);
  assert.equal(dungeon.act(s,'!right',ctx).points,6);
});

test('scouting reveals only one trip, decoys soften risk and shared digs cannot win on moss alone',()=>{
  const ctx=setup(.25),s=trails.create(ctx);
  s.route=['risk','blocked','clear','clear','risk'];
  const helper=worker(trails,s,'a');
  helper('!scout');
  assert.equal(trails.view(s).scene.next,'blocked');
  assert.ok(helper('!dig').error);
  worker(trails,s,'b')('!decoy');
  assert.equal(trails.act(s,'!trail stump',ctx).points,3);
  assert.equal(trails.view(s).scene.next,'');
  assert.ok(helper('!decoy').error);
  const safe=trails.create(ctx);
  const dig=worker(trails,safe,'c'),alsoDig=worker(trails,safe,'d');
  let result;
  for (let i=0;i<5;i++) {
    assert.ok(dig('!dig').note && alsoDig('!dig').note);
    result=trails.act(safe,'!trail moss',ctx);
    assert.equal(result.awards.length,2);
  }
  assert.equal(safe.food,7);
  assert.equal(result.end,'lost');
});

test('each engineer commits to one post-swap pair. A single bridge can rescue a one-car gap',()=>{
  const ctx=setup(),s=train.create(ctx);
  const wire=worker(train,s,'engineer');
  assert.ok(wire('!wire 1 4').error);
  assert.ok(wire('!wire 3 1').note);
  assert.ok(wire('!wire 1 2').error);
  worker(train,s,'other')('!wire 1 2');
  const v=train.view(s,{leading:'!swap 3 4'});
  assert.equal(v.scene.linkedByWire,true);
  assert.equal(s.bridged,false);
  const stop=train.act(s,'!swap 3 4',ctx);
  assert.equal(stop.points,1);
  assert.deepEqual(stop.awards,[{key:'engineer',points:2}]);
  assert.equal(s.bridged,true);
  assert.ok(wire('!wire 2 4').error);
  assert.ok(wire('!wire 2 3').note);
  assert.deepEqual(train.act(s,'!swap 3 4',ctx).awards,[{key:'engineer',points:1}]);
  assert.equal(train.member(s,{key:'engineer'}).level,3);
});
