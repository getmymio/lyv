import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createGameRoom} from './classic-games.mjs';

function fixture(id,options={},live=false) {
  let now=1000, serial=0;
  const credentials=new Map();
  const room=createGameRoom({clock:()=>now,random:()=>.9,live,
    onAccess:entry=>credentials.set(entry.name,entry)});
  room.control({action:'start',id,...options});
  const say=(name,text,extra={})=>room.receive({name,text,id:String(++serial),platform:'local',at:now,...extra});
  const command=action=>{room.control({action});return room.snapshot();};
  const advance=ms=>{now+=ms;return room.snapshot();};
  const profile=name=>{
    const {round,key}=credentials.get(name);
    return room.profile(round,key);
  };
  const score=name=>room.snapshot().leaders.find(row=>row.label===name)?.score;
  return {say,command,advance,profile,score,view:room.snapshot};
}

function verdict(card) {
  if (card.actual!==card.kg) return '!detain';
  return card.valid<card.day || card.seal!==card.port ? '!deny' : '!approve';
}

test('inspectors submit independently, keep their answers off OBS and earn their own pledge bonus',()=>{
  const {say,view,advance,command,score,profile}=fixture('checkpoint');
  const correct=verdict(view().scene);
  const wrong=correct==='!approve'?'!deny':'!approve';
  say('Reed','!pledge');
  assert.equal(view().remaining,null);
  say('Cedar',wrong);
  say('Reed',wrong);
  say('Reed',correct);
  const output=view(true);
  assert.equal(output.individual,true);
  assert.equal(output.votes,2);
  assert.equal(output.leading,null);
  assert.deepEqual(output.counts,[]);
  assert.ok(!Object.hasOwn(output.scene,'verdict'));
  assert.equal(view().leading,wrong);
  assert.doesNotMatch(JSON.stringify(profile('Cedar')),/Reed pledged/);
  const first=command('resolve');
  assert.equal(first.scene.good,true);
  assert.equal(first.scene.verdict,correct.slice(1));
  assert.equal(first.score,1);
  assert.equal(score('Cedar'),0);
  assert.equal(score('Reed'),2);
  assert.equal(profile('Reed').score,2);
  assert.deepEqual(profile('Reed').choices,[]);
  const next=advance(5000);
  say('Reed','!pledge');
  say('Cedar',verdict(next.scene));
  say('Reed',verdict(next.scene));
  assert.equal(command('resolve').score,2);
  assert.equal(score('Reed'),3);
  assert.equal(score('Cedar'),1);
});

test('a nonogram claim pays its contributor once even when another player finishes the line',()=>{
  const claimed=fixture('nonogram'), baseline=fixture('nonogram');
  claimed.say('Fern','!claim 3');
  claimed.say('Fern','!claim A');
  assert.equal(claimed.view().turn,0);
  assert.equal(claimed.view().crew[0].role,'Line 3');
  // The first puzzle has a full centre row. Replay without a claim to isolate the personal bonus.
  for (const game of [baseline,claimed]) {
    game.say('Fern','!fill B3');
    for (const column of 'ACDE') game.say('Moss','!fill '+column+'3');
    assert.equal(game.view().scene.complete[2],true);
    assert.equal(game.view().turn,5);
  }
  assert.equal(claimed.view().score,baseline.view().score);
  assert.equal(claimed.score('Fern'),baseline.score('Fern')+3);
  assert.equal(claimed.score('Moss'),baseline.score('Moss'));
  const earned=claimed.score('Fern');
  claimed.say('Fern','!claim 3');
  claimed.say('Fern','!erase B3');
  claimed.say('Fern','!fill B3');
  assert.equal(claimed.score('Fern'),earned);
  assert.equal(claimed.profile('Fern').score,earned);
  claimed.say('Fern','!leave');
  assert.equal(claimed.profile('Fern'),null);
  assert.equal(claimed.view().scene.marks[11],0);
  assert.equal(claimed.view().scene.cells[11],1);
});

test('dungeon actions change chest costs and rewards without starting, replacing or duplicating a vote',()=>{
  const {say,view,advance,command,score,profile}=fixture('dungeon');
  const reward=view().scene.reward;
  say('Pine','!ward');
  assert.equal(view().remaining,null);
  assert.equal(view().votes,0);
  assert.ok(profile('Pine').choices.some(choice=>choice.cmd==='!left'));
  say('Pine','!left');
  advance(4000);
  say('Oak','!pick');
  say('Oak','!rescue');
  assert.equal(view().remaining,26000);
  assert.deepEqual(view().counts,[{cmd:'!left',n:1}]);
  assert.deepEqual(view().scene.gearUp,['ward','pick']);
  assert.equal(view().scene.reward,reward+1);
  const loot=command('resolve');
  assert.equal(loot.scene.hp,3);
  assert.equal(loot.scene.gold,7+reward);
  assert.equal(loot.score,0);
  assert.equal(score('Pine'),2);
  assert.equal(score('Oak'),1);
  assert.equal(loot.crew.find(row=>row.label==='Pine').level,2);
  advance(3000);
  say('Oak','!right');
  assert.equal(command('resolve').score,7+reward);
  assert.equal(score('Oak'),8+reward);
  assert.equal(score('Pine'),2);
});

test('scouting, withdrawing and digging are independent of the colony route',()=>{
  const {say,view,advance,command,score}=fixture('trails');
  say('Lark','!scout');
  assert.ok(view().scene.next);
  say('Lark','!leave');
  assert.equal(view().scene.next,'');
  for (let i=0;i<2;i++) {
    say('Birch','!dig');
    say('Willow','!dig');
    assert.equal(view().scene.digs,i+1);
    assert.equal(view().votes,0);
    say('Birch','!trail moss');
    command('resolve');
    advance(4000);
  }
  assert.equal(view().scene.food,3);
  assert.equal(view().score,3);
  assert.equal(score('Willow'),3);
  assert.equal(score('Birch'),6);
});

test('train engineers can rescue a different player’s move and cannot reuse a spent bridge',()=>{
  const {say,view,command,advance,score}=fixture('train');
  say('Reed','!wire 3 1');
  say('Moss','!swap 3 4');
  assert.equal(view().scene.linkedByWire,true);
  assert.equal(view().scene.bridged,false);
  assert.equal(view().votes,1);
  const first=command('resolve');
  assert.equal(first.scene.bridged,true);
  assert.equal(first.score,1);
  assert.equal(score('Reed'),2);
  assert.equal(score('Moss'),1);
  advance(3000);
  say('Reed','!wire 2 4');
  say('Moss','!stay');
  assert.deepEqual(view().scene.wired,[]);
  assert.deepEqual(command('resolve').scene.stamps,[true,false]);
  assert.equal(score('Reed'),2);
});

test('the battler uses a single community purchase and credits only its supporters',()=>{
  const {say,view,command,score}=fixture('battler');
  say('Fern','!pick 1');
  say('Pine','!pick 2');
  say('Birch','!pick 2');
  const output=view(true);
  assert.equal(output.individual,false);
  assert.equal(output.leading,'!pick 2');
  assert.equal(output.votes,3);
  assert.deepEqual(output.actions.map(a=>a.cmd),['!forge','!aegis']);
  const decision=command('resolve');
  assert.deepEqual(decision.scene.roster,[1,1,0]);
  assert.equal(decision.score,10);
  assert.equal(score('Pine'),10);
  assert.equal(score('Birch'),10);
  assert.equal(score('Fern'),0);
});

test('anonymous Live rosters, recent actions and chat help never include identities',()=>{
  const {say,advance,view}=fixture('dungeon',{anonymous:true},true);
  const send=text=>say('PrivateViewer',text,{provider:'twitch',authorId:'private-author',channelId:'private-channel'});
  send('!join');
  send('!ward');
  advance(1100);
  send('!left');
  send('!score');
  const output=view(true);
  assert.equal(output.crew[0].label,'Player 1');
  assert.equal(output.crew[0].role,'Warden');
  assert.equal(output.votes,1);
  assert.doesNotMatch(JSON.stringify([output,view()]),/PrivateViewer|private-|authorId|channelId|providerId|"key"/);
  send('!leave');
  assert.deepEqual(view().crew,[]);
  assert.deepEqual(view().scene.gearUp,[]);
  assert.equal(view().remaining,null);
});

test('the player panel offers the next ledge per climber and clears moves after elimination',()=>{
  const {say,profile,advance,view}=fixture('climber');
  say('Ash','!join');
  say('Oak','!join');
  const move=()=>profile('Ash').choices[0].cmd;
  assert.equal(move(),'!hop right');
  say('Ash',move());
  advance(1500);
  const next=view().scene.pads[2];
  assert.equal(move(),'!'+next.move+' '+next.side);
  assert.equal(profile('Oak').choices[0].cmd,'!hop right');
  say('Ash',move());
  advance(1500);
  const out=profile('Oak');
  assert.deepEqual(out.choices,[]);
  assert.ok(out.personal.some(entry=>entry.value==='Eliminated'));
  say('Pine','!password');
  assert.deepEqual(profile('Pine').choices,[]);
  assert.ok(profile('Pine').personal.some(entry=>entry.value==='Spectator'));
});

test('private move suggestions respect pocket seeds, spent jobs and individual pledges',()=>{
  const farm=fixture('farm');
  farm.say('River','!plant corn');
  farm.say('Cedar','!forage');
  const hasSeed=name=>farm.profile(name).choices.some(c=>c.cmd==='!mulch corn');
  assert.equal(hasSeed('River'),false);
  assert.equal(hasSeed('Cedar'),true);
  farm.say('Cedar','!mulch corn');
  assert.equal(hasSeed('Cedar'),false);
  for(const [id,cmd] of [['dungeon','!ward'],['trails','!dig'],['checkpoint','!pledge'],['nonogram','!claim 1']]){
    const {say,profile}=fixture(id);
    say('River',cmd);
    say('Cedar','!join');
    const hasChoice=name=>profile(name).choices.some(c=>c.cmd===cmd);
    assert.equal(hasChoice('River'),false,id);
    assert.equal(hasChoice('Cedar'),true,id);
  }
});
