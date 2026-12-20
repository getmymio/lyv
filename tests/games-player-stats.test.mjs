import assert from 'node:assert/strict';
import test from 'node:test';
import {createGameRoom,games} from './classic-games.mjs';
import {playerStats} from '../src/games/player-stats.mjs';

const account='private-account';
const other='private-other';
const values=rows=>Object.fromEntries(rows.map(({label,value})=>[label,value]));

function round(id,legacy={}) {
  const game=games[id];
  const player={key:'private-key',label:'private-name',score:0,moves:0};
  const guest={key:'private-second',label:'private-guest',score:0,moves:0};
  const ctx={legacy,random:()=>.45,animating:false,turn:0};
  const s={id,game,state:game.create(ctx),phase:'open',players:new Map([[other,guest],[account,player]]),
    waiting:new Map(),votes:new Map(),lastMover:null};
  const stats=()=>{
    const view={...game.view(s.state,ctx),animating:ctx.animating,leading:'!private-vote',note:'private-message'};
    const result=playerStats(s,player,view);
    assert.ok(result.personal.length>=2&&result.personal.length<=5,id);
    assert.ok(result.shared.length>=3&&result.shared.length<=6,id);
    for (const rows of [result.personal,result.shared]) {
      assert.equal(new Set(rows.map(row=>row.label)).size,rows.length);
      for (const {label,value} of rows) {
        assert.equal(typeof value,'string');
        assert.ok(label.length>0&&label.length<=24);
        assert.ok(value.length>0&&value.length<=32);
      }
    }
    assert.doesNotMatch(JSON.stringify(result),/private-|undefined|NaN|!/);
    return {mine:values(result.personal),team:values(result.shared)};
  };
  const act=(command,actor=player)=>{
    const result=game.act(s.state,command,{...ctx,player:actor});
    assert.equal(result.error,undefined,command);
    actor.moves++;
    actor.score+=result.points??0;
    s.lastMover=actor.key;
    ctx.turn++;
    if(result.end) s.phase='ended';
  };
  return {s,ctx,player,guest,stats,act};
}

test('all games have concise personal and shared facts without copying notes or other votes',()=>{
  for (const id of Object.keys(games)) {
    const game=round(id);
    game.s.votes.set(other,'!pick 3');
    const start=game.stats();
    game.s.votes.set(other,'!left');
    assert.deepEqual(game.stats(),start);
    game.act(game.s.game.view(game.s.state,game.ctx).choices[0].cmd);
    game.stats();
  }
});

test('dungeon shows only a possible cost until the lantern reveals damage',()=>{
  const {s,stats,act}=round('dungeon',{bank:3});
  const cost=stats().team.Chest;
  assert.match(cost,/0–1 HP/);
  s.state.chest.damage=1;
  assert.equal(stats().team.Chest,cost);
  s.votes.set(account,'!lantern');
  assert.equal(stats().mine['Your vote'],'Use lantern');
  act('!lantern');
  assert.match(stats().team.Chest,/1 HP/);
  assert.equal(stats().team['Vault gold'],'0');
});

test('no hidden route, upcoming case or enemy during a reveal',()=>{
  const trails=round('trails');
  const before=trails.stats();
  trails.s.state.route[1]='private-patrol';
  assert.deepEqual(trails.stats(),before);
  const inspect=round('checkpoint');
  inspect.act('!approve');
  inspect.ctx.animating=true;
  inspect.s.state.card.port='private-future';
  assert.equal(inspect.stats().team.Case,'1/5');
  const battle=round('battler');
  battle.act('!pick 2');
  battle.ctx.animating=true;
  battle.s.state.foes[1].name='private-enemy';
  assert.equal(battle.stats().team['Cinder imp'],'0 HP');
  assert.equal(battle.stats().mine['Wins backed'],'1');
});

test('train ballot is personal and tavern counts only earned bonuses',()=>{
  const train=round('train');
  train.s.votes.set(other,'!swap 1 2');
  train.s.votes.set(account,'!swap 3 4');
  assert.equal(train.stats().mine['Your vote'],'Cars 3 ↔ 4');
  assert.equal(train.stats().team['Required pair'],'Clinic + Boiler');
  const inn=round('tavern');
  inn.act('!brew');
  inn.act('!clean',inn.guest);
  assert.equal(inn.stats().mine['Bonus tips'],'1');
  assert.equal(inn.stats().team['Shift tips'],'3/8');
  assert.equal(inn.stats().mine.Craft,'Brewer · Lv 1');
});

test('personal crops, fish and jumps use the player key even with identical display names',()=>{
  const farm=round('farm');
  farm.guest.label=farm.player.label;
  farm.act('!plant corn',farm.guest);
  farm.act('!plant beans');
  assert.equal(farm.stats().mine['You planted'],'Beans');
  farm.act('!forage');
  assert.equal(farm.stats().mine['Pocket seeds'],'1');
  farm.act('!mulch beans');
  assert.equal(farm.stats().mine['Pocket seeds'],'0');
  assert.equal(farm.stats().team.Beans,'3/4');
  const aquarium=round('aquarium');
  aquarium.guest.label=aquarium.player.label;
  aquarium.act('!adopt',aquarium.guest);
  aquarium.act('!feed');
  aquarium.act('!bubbles',aquarium.guest);
  assert.equal(aquarium.stats().mine['Your fish'],'Blue sail');
  assert.equal(aquarium.stats().mine.Spotlight,'No');
  aquarium.act('!train');
  assert.equal(aquarium.stats().mine.Trick,'Twirl');
  assert.equal(aquarium.stats().mine.Bond,'3');
  const climb=round('climber');
  climb.guest.label=climb.player.label;
  climb.act('!jump 70 50',climb.guest);
  climb.s.waiting.set(other,'!jump 80 40');
  climb.s.waiting.set(account,'!jump 60 47');
  assert.equal(climb.stats().mine['Queue position'],'2');
  assert.equal(climb.stats().mine.Ledge,'0/12');
  assert.equal(climb.stats().team['Top ledge'],'1/12');
});

test('nonogram reports visible progress without naming the picture or verifying individual cells',()=>{
  const puzzle=round('nonogram');
  puzzle.act('!fill A1');
  assert.equal(puzzle.stats().team.Painted,'1');
  assert.doesNotMatch(JSON.stringify(puzzle.stats()),/Diamond|wrong|incorrect/i);
  puzzle.act('!hint');
  assert.equal(puzzle.stats().team.Hints,'1');
  assert.equal(puzzle.stats().team['No-hint bonus'],'Off');
});

test('the hidden room reports a changed vote once and removes personal stats on leave',()=>{
  let access;
  const room=createGameRoom({clock:()=>500,onAccess:entry=>{access??=entry;}});
  room.control({action:'start',id:'train',visible:false,anonymous:true,pace:'manual'});
  const input=(name,text)=>room.receive({name,text,authorId:name,provider:'twitch',at:500});
  input(account,'!join');
  input(other,'!swap 1 5');
  input(account,'!stay');
  input(account,'!swap 3 4');
  const profile=room.profile(access.round,access.key);
  assert.equal(room.snapshot(true).phase,'idle');
  assert.equal(values(profile.personal).Votes,'1');
  assert.equal(values(profile.personal)['Your vote'],'Cars 3 ↔ 4');
  assert.doesNotMatch(JSON.stringify(profile),/private-/);
  input(account,'!leave');
  assert.equal(room.profile(access.round,access.key),null);
});
