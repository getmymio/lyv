import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createFishing,rollCatch} from '../src/fishing.mjs';

function lake(options = {}, rng = () => .5) {
  let now = 1000;
  const game = createFishing({clock:()=>now,random:rng});
  const command = (name,text) => game.receive({name,text,at:now,platform:'local'});
  game.control({action:'start',...options});
  return {game,command,advance:ms=>{ now+=ms; game.tick(); }, state:game.snapshot};
}

test('5,000 seeded casts reconcile to a separate count, independent of display polling', () => {
  function run(poll) {
    let seed = 401;
    const random = () => (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/2**32;
    const {game,command,advance,state} = lake({autoReel:false},random);
    const base = {common:10,uncommon:35,rare:70,legendary:140};
    const scores = new Map();
    let caught = 0;
    for (let i=0; i<5000; i++) {
      const name = 'Viewer '+(i%6);
      const chat = text=>command(name,text);
      chat('!fish');
      chat('!fish');
      chat('!reel');
      if (poll) { advance(2000); state(); advance(7000); } else advance(9000);
      if (i%11===0) {
        game.control({action:'pause'});
        advance(20000);
        chat('!reel');
        if (i%22===0) chat('!leave');
        game.control({action:'resume'});
        if (i%22===0) {
          assert.ok(!state().anglers.some(p=>p.label===name));
          continue;
        }
      }
      if (i%17===0) {
        advance(18000);
        chat('!reel');
        continue;
      }
      chat('!reel');
      const record = state().history[0];
      chat('!reel');
      assert.equal(record.label,name);
      const points = base[record.rarity]+Math.floor(record.grams/100);
      assert.equal(record.points,points);
      scores.set(name,(scores.get(name)??0)+points);
      caught++;
    }
    const snapshot = state();
    assert.equal(snapshot.total,caught);
    assert.equal(snapshot.leaderboard.length,6);
    for (const row of snapshot.leaderboard) assert.equal(row.score,scores.get(row.label));
    return snapshot;
  }
  assert.deepEqual(run(false),run(true));
});

test('every bait has a complete probability table and higher grades always beat lower ones',()=>{
  const {species} = lake().state();
  for (const [i,bait] of ['worm','fly','lure'].entries()) {
    const seen = {};
    for (let pct=0; pct<100; pct++) {
      const {fish} = rollCatch(bait,()=>(pct+.5)/100);
      seen[fish] = (seen[fish]??0)+1;
    }
    for (const {fish,odds} of species) assert.equal(seen[fish]??0,odds[i]);
  }
  for (const a of species) for (const b of species) {
    if (a.base < b.base) assert.ok(a.base+Math.floor(a.max/100)<b.base+Math.floor(b.min/100));
  }
});

test('bait applies to the next cast, and the hidden roll cannot be read before landing',()=>{
  const {command,advance,state} = lake({},()=>.25);
  command('Lake',' !FiSh ');
  command('Lake','!bait fly');
  assert.equal(state().anglers[0].bait,'fly');
  assert.equal(state().anglers[0].catch,null);
  assert.ok(!Object.hasOwn(state().anglers[0],'pending'));
  advance(7000);
  assert.equal(state().history[0].fish,'Perch');
  command('Lake','!fish');
  advance(7000);
  assert.equal(state().history[0].fish,'Roach');
  assert.equal(state().total,2);
  assert.equal(command('Other','!fish something'),false);
  assert.equal(command('Other','!bait fish'),false);
});

test('manual reel deadline excludes the exact final millisecond and freezes while paused',()=>{
  for (const delay of [17999,18000]) {
    const {game,command,advance,state} = lake({autoReel:false},()=>0);
    command('A','!fish');
    advance(3000);
    game.control({action:'pause'});
    advance(100000);
    game.control({action:'resume'});
    advance(delay);
    command('A','!reel');
    assert.equal(state().total,delay===17999 ? 1 : 0);
  }
});

test('the dock has bounded FIFO seating, cancels queued departures and times out inactive seats',()=>{
  const {game,command,advance,state} = lake();
  for (let i=0; i<63; i++) command('Player '+i,'!fish');
  assert.equal(state().anglers.length,12);
  assert.equal(state().waiting,48);
  game.control({action:'pause'});
  advance(40000);
  command('Player 12','!leave');
  command('Player 3','!leave');
  assert.equal(state().waiting,46);
  const next = state().anglers.find(p=>p.slot===4);
  assert.equal(next.label,'Player 13');
  assert.equal(next.state,'waiting');
  game.control({action:'resume'});
  advance(11000);
  assert.equal(state().total,12);
  advance(79000);
  assert.equal(state().waiting,34);
  assert.equal(state().anglers.length,12);
  assert.equal(new Set(state().anglers.map(a=>a.slot)).size,12);
  assert.ok(state().anglers.every(a=>a.state==='waiting'));
});

test('timed finish settles only eligible fish, preserves standings and prevents an accidental reset',()=>{
  const {game,command,advance,state} = lake({minutes:5});
  command('A','!fish');
  advance(10000);
  game.control({action:'pause'});
  advance(50000);
  assert.equal(state().remaining,290000);
  game.control({action:'resume'});
  advance(287000);
  command('B','!fish');
  advance(50000);
  assert.equal(state().phase,'ended');
  assert.equal(state().total,1);
  assert.equal(state().leaderboard[0].label,'A');
  assert.equal(command('A','!fish'),false);
  assert.throws(()=>game.control({action:'start'}));
  game.control({action:'clear'});
  assert.deepEqual(state().leaderboard,[]);
  game.control({action:'start'});
  assert.equal(state().phase,'open');
});
