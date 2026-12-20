import {test} from 'node:test';
import assert from 'node:assert/strict';
import {games} from '../src/games/arcade.mjs';
import {scenes} from '../public/games/arcade.js';

const {climber,battler,nonogram}=games;
const setup=()=>({random:()=>.42,legacy:{},player:{key:'private-identifier',label:'Tern'},animating:false});

test('climbers join immediately and earn individual flags. Switchbacks and failed jumps are personal',()=>{
  const ctx=setup(),s=climber.create(ctx),other={...ctx,player:{label:'Lou',key:'other'}};
  for(const text of ['!jump -1 12','!jump 11 101','!jump 90 55','!jump 1 NaN','!jump 70 55 1','!hop backwards','!turn now'])
    assert.equal(climber.parse(s,text),null);
  climber.join(s,ctx.player,ctx);
  climber.join(s,ctx.player,ctx);
  climber.join(s,other.player,other);
  assert.deepEqual(climber.view(s,ctx).scene.players.map(p=>p.label),['Tern','Lou']);
  const first=s.players[0];
  assert.equal(climber.act(s,'!jump 70 55',other).points,10);
  for(let i=1;i<=4;i++){
    const target=s.pads[i];
    if(target.side!==first.facing) {
      assert.equal(climber.act(s,'!turn',ctx).points,0);
      assert.equal(first.facing,target.side);
    }
    assert.equal(climber.act(s,'!'+target.move,ctx).points,10);
  }
  assert.ok(first.turns>0);
  assert.equal(climber.member(s,ctx.player).level,4);
  assert.equal(climber.act(s,'!jump 45 1',ctx).points,0);
  assert.equal(first.level,3);
  assert.equal(first.checkpoint,3);
  assert.equal(s.players[1].level,1);
  assert.equal(s.players[1].checkpoint,0);
  const view=climber.view(s,ctx);
  assert.doesNotMatch(JSON.stringify(view),/private-identifier|"key"/);
  assert.ok(view.scene.scroll>0);
  const target=s.pads[4];
  assert.equal(climber.act(s,'!'+target.move+' '+target.side,ctx).points,0);
  assert.equal(climber.leave(s,ctx.player.key).end,'lost');
  assert.equal(s.attempt,null);
  assert.equal(s.players.length,1);
});

test('all twelve levels are reachable by preset jumps and facing changes on every route',()=>{
  for (const clears of [0,1,2]) for (const random of [()=>0,()=>.9999,()=>.35]) {
    const ctx={...setup(),random,legacy:{clears}},s=climber.create(ctx);
    assert.equal(s.pads.length,13);
    const choices=climber.view(s,ctx).choices;
    let result;
    for (const [index,pad] of s.pads.slice(1).entries()){
      assert.ok(pad.x>=330&&pad.x<=870&&pad.y<s.pads[index].y);
      const cmd=choices.find(c=>c.cmd==='!'+pad.move).cmd;
      result=climber.act(s,cmd+' '+pad.side,ctx);
      assert.equal(s.players[0].level,index+1);
      assert.equal(result.points,10);
      const {scroll}=climber.view(s,ctx).scene;
      assert.ok(pad.y+scroll>=125&&pad.y+scroll<=350);
    }
    assert.equal(result.end,'won');
    assert.equal(result.legacy.record,12);
    assert.equal(climber.view(s,ctx).choices.length,0);
  }
});

test('a player who faces away from a ledge can turn without risking another jump',()=>{
  const ctx=setup(),s=climber.create(ctx);
  climber.act(s,'!hop left',ctx);
  assert.equal(s.players[0].arc.miss,'facing away');
  assert.equal(s.players[0].level,0);
  climber.act(s,'!turn',ctx);
  assert.equal(s.players[0].tries,1);
  climber.act(s,'!jump 70 50',ctx);
  assert.equal(s.players[0].level,1);
});

test('a full climbing roster cycles badges and keeps the active player in view',()=>{
  const ctx=setup(),s=climber.create(ctx);
  for(let i=0;i<500;i++) climber.join(s,{key:'test'+i,label:'P'+i});
  assert.equal(s.players.length,500);
  assert.ok(climber.act(s,'!hop',ctx).error);
  const actor=s.players[308];
  assert.equal(climber.act(s,'!hop',{...ctx,player:actor}).points,10);
  const first=scenes.climber(climber.view(s,{...ctx,turn:0}).scene);
  const second=scenes.climber(climber.view(s,{...ctx,turn:2}).scene);
  assert.notEqual(first,second);
  assert.match(first,/>P308</);
  assert.match(second,/>P308</);
  assert.doesNotMatch(second,/test308/);
});

function ascend(s,ctx) {
  const player=s.players.find(p=>p.key===ctx.player.key);
  const pad=s.pads[(player?.level||0)+1];
  return climber.act(s,'!'+pad.move+' '+pad.side,ctx);
}

test('the leader alone raises the camera, even if they quit. Eliminated players cannot resume or rejoin',()=>{
  const ctx=setup(),s=climber.create(ctx);
  const runner={...ctx,player:{key:'2',label:'Runner'}};
  const slow={...ctx,player:{key:'3',label:'Slow'}};
  for(const person of [ctx,runner,slow]) climber.join(s,person.player);
  ascend(s,ctx);
  const first=s.scroll;
  assert.ok(first>0);
  ascend(s,runner);
  assert.equal(s.scroll,first);
  ascend(s,ctx);
  const height=s.scroll;
  assert.ok(height>0);
  assert.equal(s.players[2].eliminated,true);
  assert.equal(s.players[2].spectator,false);
  assert.equal(s.players[1].eliminated,false);
  assert.equal(climber.canMove(s,slow.player),false);
  const before=structuredClone(s);
  assert.ok(climber.act(s,'!hop',slow).error);
  assert.deepEqual(before,s);
  assert.equal(climber.leave(s,ctx.player.key),undefined);
  assert.equal(climber.view(s,ctx).scene.scroll,height);
  assert.equal(s.high,2);
  climber.leave(s,slow.player.key);
  climber.join(s,slow.player);
  const renewed={key:'4',label:'Tern'};
  climber.join(s,renewed);
  assert.equal(climber.member(s,slow.player).role,'Spectator');
  assert.equal(climber.canMove(s,renewed),false);
  assert.ok(climber.act(s,'!hop',{...ctx,player:renewed}).error);
  ascend(s,runner);
  assert.equal(s.scroll,height);
  assert.equal(climber.leave(s,runner.player.key).end,'lost');
  assert.equal(s.scroll,height);
  assert.deepEqual(climber.view(s,ctx).choices,[]);
});

test('a solo miss to a flag below the cut ends the climb. A surviving partner can keep playing',()=>{
  for(const solo of [true,false]){
    const ctx=setup(),s=climber.create(ctx),other={...ctx,player:{key:'4',label:'Eve'}};
    if(!solo) ascend(s,other);
    ascend(s,ctx); ascend(s,ctx);
    const before=s.scroll;
    const result=climber.act(s,'!jump 45 1',ctx);
    assert.equal(s.scroll,before);
    assert.equal(climber.member(s,ctx.player).role,'Eliminated');
    assert.ok(climber.act(s,'!turn',ctx).error);
    assert.equal(result.end,solo?'lost':undefined);
    const view=climber.view(s,ctx);
    assert.equal(view.scene.alive,solo?0:1);
    assert.equal(view.scene.previousScroll,view.scene.scroll);
    assert.doesNotMatch(scenes.climber(view.scene),/NaN|undefined/);
    if(!solo) assert.equal(ascend(s,other).points,10);
  }
});

test('all five-wave encounter orders allow both success and defeat, with fair ties and real combat',()=>{
  for (let seed=0;seed<6;seed++) {
    const stream=[(seed%3)/3+.01,seed>=3 ? .71 : .21];
    const ctx={...setup(),random:()=>stream.shift()};
    const s=battler.create(ctx);
    assert.equal(battler.tie(s,['!pick 2','!pick 3']),'!pick 3');
    assert.equal(battler.tie(s,['!pick 3','!pick 1']),'!pick 1');
    const outcomes=new Set();
    let wins=0;
    function play(state,types=new Set()) {
      for (const {cmd} of battler.view(state,ctx).choices) {
        const recruits=new Set(types).add(cmd);
        const copy=structuredClone(state);
        const result=battler.act(copy,cmd,ctx);
        assert.ok(copy.gold>=0);
        assert.ok(copy.battle.turns.length>0 && copy.battle.turns.length<=6);
        if (result.end) {
          outcomes.add(result.end);
          if (result.end==='won') {
            wins++;
            assert.ok(recruits.size>1,'Repeatedly recruiting one class should lose to at least one wave');
          }
          assert.equal(result.end==='won',copy.wins===5);
          assert.deepEqual(battler.view(copy,ctx).choices,[]);
        } else play(copy,recruits);
      }
    }
    play(s);
    assert.equal(outcomes.size,2);
    assert.ok(wins>=50 && wins<=120,'Keep a variety of viable lineups among the 243 five-pick sequences');
  }
});

test('a third guard creates a single stronger elite card',()=>{
  const ctx=setup(),s=battler.create(ctx);
  for(let i=0;i<2;i++) battler.act(s,'!pick 1',ctx);
  const {units}=battler.view(s,ctx).scene;
  assert.equal(units.length,1);
  assert.equal(units[0].elite,true);
  assert.ok(units[0].attack>6);
});

test('nonogram coordinates are case insensitive and conflicting marks are reconsidered',()=>{
  const ctx=setup(), s=nonogram.create(ctx);
  assert.equal(nonogram.parse(s,'!fill b3'),'!fill B3');
  assert.equal(nonogram.parse(s,'!fill a9'),null);
  assert.doesNotMatch(JSON.stringify(nonogram.view(s,ctx)),/Diamond/);
  nonogram.act(s,'!fill B3',ctx);
  assert.equal(s.cells[11],1);
  assert.ok(nonogram.act(s,'!fill B3',ctx).error);
  nonogram.act(s,'!mark B3',ctx);
  assert.equal(s.cells[11],0);
  nonogram.act(s,'!fill A1',ctx);
  nonogram.act(s,'!hint',ctx);
  assert.equal(s.cells[0],0);
});

test('nonogram credits contributors for unique lines and a single unassisted finish bonus',()=>{
  const ctx=setup(),s=nonogram.create(ctx);
  assert.equal(nonogram.act(s,'!fill C1',ctx).points,1);
  nonogram.act(s,'!erase C1',ctx);
  assert.equal(nonogram.act(s,'!fill C1',ctx).points,0);
  let score=1;
  for(const cell of ['B2','C2','D2','A3','B3','C3','D3','E3','B4','C4','D4','C5']){
    score+=nonogram.act(s,'!fill '+cell,ctx).points;
  }
  assert.equal(s.done,true);
  assert.equal(score,15);
});

test('each gallery puzzle is solvable by deduction, with no guesses or duplicate pictures',()=>{
  const ctx=setup(), pictures=new Set();
  for(let n=0;n<10;n++) {
    const s=nonogram.create(ctx);
    for(let i=0;i<25&&!s.done;i++){
      const result=nonogram.act(s,'!hint',ctx);
      assert.equal(result.error,undefined);
      if(result.legacy) ctx.legacy=result.legacy;
    }
    const v=nonogram.view(s,ctx);
    assert.equal(s.done,true);
    assert.ok(v.scene.complete.every(Boolean));
    assert.equal(ctx.legacy.total,n+1);
    pictures.add(v.scene.title);
  }
  assert.equal(pictures.size,10);
});

test('each arcade scene renders its initial and active snapshots, including escaped names',()=>{
  for (const id of Object.keys(games)) {
    const game=games[id],ctx=setup();
    ctx.player.label='<dangerous&name>';
    const state=game.create(ctx);
    for(const active of [false,true]) {
      ctx.animating=active;
      if (active) game.act(state,game.view(state,ctx).choices[0].cmd,ctx);
      const svg=scenes[id](game.view(state,ctx).scene);
      assert.match(svg,/<path/);
      assert.doesNotMatch(svg,/<dangerous|undefined|NaN|private-identifier/);
    }
  }
});
