import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGameRoom,games} from './classic-games.mjs';
import {ferry} from '../public/games/checkpoint.js';

function fixture(id,options={},config={}) {
  let now=1000,serial=0;
  const room=createGameRoom({clock:()=>now,random:()=>0.42,...config});
  room.control({action:'start',id,...options});
  const play=(text,name='Cedar',extra={})=>room.receive({id:String(++serial),at:now,platform:'local',name,text,...extra});
  const doAction=(action,additional={})=>{room.control({action,...additional});return room.snapshot();};
  const advance=n=>{now+=n;return room.snapshot();};
  return {room,play,advance,doAction,view:room.snapshot};
}

test('no votes means no timer, changes preserve the deadline, withdrawing the last vote cancels it',()=>{
  const {play,advance,view}=fixture('dungeon',{pace:'relaxed'});
  assert.equal(advance(3600000).remaining,null);
  play('!left');
  assert.equal(view().remaining,45000);
  advance(3000);
  play('  !RIGHT  ');
  assert.equal(view().remaining,42000);
  assert.equal(view().votes,1);
  play('!game leave');
  assert.equal(advance(50000).turn,0);
  assert.equal(view().remaining,null);
  play('!left');
  play('!right','Fern');
  assert.equal(view().leading,'!right');
  const result=advance(45000);
  assert.equal(result.score,6);
  assert.deepEqual(result.leaders,[{label:'Fern',score:6},{label:'Cedar',score:0}]);
  assert.match(result.note,/Tie/);
});

test('pausing freezes votes and reveal, stale approvals and late votes cannot leak forward',()=>{
  const {play,advance,doAction,view}=fixture('checkpoint');
  play('!approve');
  advance(19000);
  doAction('pause');
  play('!deny');
  assert.equal(advance(70000).remaining,11000);
  assert.equal(doAction('resume').leading,'!approve');
  assert.equal(advance(11000).turn,1);
  play('!detain','B');
  assert.equal(view().players,1);
  doAction('pause');
  advance(90000);
  doAction('resume');
  assert.equal(advance(4999).animating,true);
  assert.equal(advance(1).animating,false);
  play('!approve','B',{at:120000});
  assert.equal(view().votes,0);
  play('!deny','B');
  assert.equal(view().votes,1);
});

test('manual voting is indefinite, with one ballot per identity and a guard against stale controls',()=>{
  const {play,advance,doAction,view}=fixture('trails',{pace:'manual'});
  assert.throws(()=>doAction('resolve'),{status:409});
  play('!trail stump');
  play('!trail    moss');
  assert.equal(advance(8*3600000).turn,0);
  assert.equal(view().votes,1);
  assert.equal(view().leading,'!trail moss');
  assert.equal(doAction('resolve').score,1);
  advance(4001);
  play('!trail stump');
  assert.throws(()=>doAction('resolve',{turn:0}),{status:409});
  assert.equal(view().votes,1);
});

test('checkpoint demands four correct verdicts, hides solutions and reveals the reason for every case',()=>{
  for(const misses of [0,1,2,5]){
    const {view,play,doAction,advance}=fixture('checkpoint');
    const seen=new Set();
    for(let i=0;i<5;i++) {
      const c=view(true).scene;
      assert.ok(!('verdict' in c || 'deck' in c || 'reason' in c));
      const correct=c.kg!==c.actual?'!detain':c.seal!==c.port||c.valid<c.day?'!deny':'!approve';
      seen.add(correct);
      play(i<misses?(correct==='!approve'?'!deny':'!approve'):correct);
      const result=doAction('resolve');
      assert.equal(result.scene.verdict,correct.slice(1));
      assert.equal(result.scene.good,i>=misses);
      assert.match(ferry(result.scene),new RegExp(correct.slice(1).toUpperCase()));
      assert.ok(result.scene.reason);
      advance(5000);
    }
    assert.equal(seen.size,3);
    assert.equal(view().phase,'ended');
    assert.equal(view().end,misses<=1?'won':'lost');
    assert.equal(view().score,5-misses);
  }
});

test('same-day documents are valid and weight mismatch outranks expiry and a wrong seal',()=>{
  const ctx={random:()=>.5,legacy:{}};
  for(const [actual,valid,seal,cmd] of [[4,12,'Opal','!approve'],[5,11,'Reed','!detain'],[4,12,'Reed','!deny']]){
    const s=games.checkpoint.create(ctx);
    Object.assign(s.card,{kg:4,day:12,port:'Opal',actual,valid,seal});
    assert.equal(games.checkpoint.act(s,cmd,ctx).points,1);
  }
});

test('a rising leader removes queued knockouts, closes base and never lowers the screen on departure',()=>{
  const {play,advance,view}=fixture('climber');
  play('!hop','Leader');
  const first=view().scene.scroll;
  play('!hop','Partner');
  play('!join','Straggler');
  assert.equal(advance(1250).scene.scroll,first);
  play('!vault','Leader');
  play('!hop','Straggler');
  assert.equal(view().queued,2);
  const raised=advance(1250);
  assert.equal(raised.queued,0);
  assert.equal(raised.scene.high,2);
  assert.ok(raised.scene.scroll>first);
  assert.equal(raised.scene.closed,true);
  assert.equal(raised.scene.alive,2);
  assert.equal(raised.scene.players.find(p=>p.label==='Straggler').eliminated,true);
  play('!leave','Straggler');
  play('!join','Straggler');
  play('!hop','Straggler');
  assert.equal(view().queued,0);
  assert.equal(view().scene.players.find(p=>p.label==='Straggler').spectator,true);
  play('!leave','Leader');
  const remaining=advance(1250);
  assert.equal(remaining.scene.scroll,raised.scene.scroll);
  assert.equal(remaining.scene.alive,1);
  assert.equal(remaining.scene.high,2);
  play('!leave','Partner');
  assert.equal(view().phase,'ended');
  assert.equal(view().end,'lost');
  assert.equal(view().scene.scroll,raised.scene.scroll);
  assert.equal(view().scene.previousScroll,raised.scene.scroll);
});

test('climbers can queue one move each, change it in place and leave while a jump is in motion',()=>{
  const {play,advance,doAction,view}=fixture('climber');
  play('!jump 70 55');
  play('!jump 70 55');
  play('!jump 70 50','B');
  play('!jump 60 55','C');
  play('!jump 70 55','D');
  play('!jump 70 55','B');
  play('!game leave','C');
  assert.equal(view().queued,2);
  doAction('pause');
  assert.equal(advance(10000).turn,1);
  doAction('resume');
  const second=advance(1250);
  assert.equal(second.scene.attempt.label,'B');
  assert.equal(second.scene.attempt.arc.power,55);
  assert.equal(second.queued,1);
  assert.equal(advance(1250).scene.attempt.label,'D');
  assert.equal(view().turn,3);
  assert.equal(view().queued,0);
  assert.equal(advance(1250).animating,false);
});

test('help and scores on the HUD do not require bot access or leak private player data',()=>{
  const {play,view,advance}=fixture('aquarium',{anonymous:true});
  play('!game');
  assert.equal(view().players,0);
  assert.match(view(true).help,/!graze.*kelp/);
  play('!feed','Secret');
  play('!score','Secret');
  assert.match(view(true).help,/Player 1.*1 pts/);
  assert.doesNotMatch(JSON.stringify(view(true)),/Secret|key|authorId/);
  assert.equal(advance(6000).help,'');
  play('!game leave','Secret');
  assert.equal(view().scene.school.length,0);
});

test('failed bot delivery stays private, with a cooldown on moves and one reply per channel window',async()=>{
  const calls=[];
  const {play,view,advance}=fixture('farm',{bot:true},{live:true,post:async s=>{calls.push(s);throw Error('secret');}});
  const say=text=>play(text,'Moss',{provider:'twitch',authorId:'123'});
  say('!plant corn');
  say('!plant beans');
  assert.equal(view().turn,1);
  advance(1100);
  say('!plant beans');
  assert.equal(view().turn,2);
  say('!score');
  say('!game');
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(calls.length,1);
  assert.match(view().warning,/Twitch/);
  assert.doesNotMatch(JSON.stringify(view(true)),/secret|warning|Twitch/);
});

test('a damaged game save stays untouched and play continues in memory',t=>{
  const dir=mkdtempSync(join(tmpdir(),'lyv-game-save-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'broken.json');
  writeFileSync(file,'broken');
  const {play,view}=fixture('aquarium',{},{file});
  assert.match(view().warning,/read/);
  for(const cmd of ['!feed','!feed','!feed','!decor reef']) play(cmd);
  assert.equal(view().wins,1);
  assert.equal(readFileSync(file,'utf8'),'broken');
});
