import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';

function setup(campaign='europe'){
  let now=0;
  const posts=[];
  const room=createGameRoom({clock:()=>now,random:()=>0,post:text=>posts.push(text),live:true});
  room.control({action:'start',id:'cork',bot:true,anonymous:true,campaign});
  const say=(n,text)=>room.receive({provider:'twitch',name:'Secret'+n,authorId:'private'+n,at:now,text});
  const read=()=>room.snapshot(true);
  const at=ms=>{now=ms;room.tick()};
  const profile=n=>room.profile(room.current().round,String(n));
  const personal=n=>Object.fromEntries(profile(n).personal.map(({label,value})=>[label,value]));
  return {say,read,at,profile,personal,posts};
}

test('a merchant with a warning sees a personal remedy before helping another brewer',()=>{
  for(const solo of [true,false]){
    const {say,at,personal}=setup();
    say(1,'!brew hush back 41');
    if(!solo)say(2,'!brew hush back 41');
    at(60000);
    assert.equal(personal(1)['Next step'],solo?'!mend 1 43':'!recall 43');
  }
});

test('private history retains the first remedy when a second order ships in the same window',()=>{
  const {say,at,personal,read}=setup();
  say(1,'!brew hush back 41');
  at(60000);say(1,'!recall 43');
  assert.match(personal(1)['Warning deadline'],/43.*30s/);
  at(61000);say(1,'!brew veil 43');
  assert.equal(personal(1)['Queued dose'],'veil guild');
  at(90000);
  const report=personal(1);
  assert.match(report['Bottle 41'],/hush back.*recall.*2 silver/);
  assert.match(report['Bottle 43'],/veil guild.*4 silver/);
  assert.equal(report['Recall slips'],'1');
  assert.doesNotMatch(JSON.stringify(read()),/Bottle 41|private1|Secret1/);
});

test('no bot call for help after the only helper has used their pearl',async()=>{
  const {say,at,posts}=setup();
  say(1,'!brew hush back 41');
  at(60000);say(1,'!mend 1 43');
  at(61000);say(2,'!brew veil back 43');
  at(120000);
  await Promise.resolve();
  assert.doesNotMatch(posts.at(-1),/!mend/);
  assert.match(posts.at(-1),/!recall 45/);
});

test('inspection and station commands reach the correct profiles and vanish on expiry',()=>{
  const a=setup('undermine');
  a.say(1,'!join');a.at(150000);
  a.say(1,'!brew veil back cert 46');
  a.at(180000);
  assert.equal(a.profile(1).score,5);
  assert.equal(a.profile(1).choices.some(x=>x.cmd.includes('cert')),false);
  a.say(1,'!brew ember back cert 47');
  a.at(210000);
  assert.equal(a.profile(1).score,5);
  assert.equal(a.read().scene.cork.lastEvent.kind,'cert');
  const b=setup('zaun');
  b.say(1,'!join');b.at(150000);b.say(1,'!filter upper 46');b.at(180000);
  assert.equal(b.profile(1).score,7);
  assert.equal(b.profile(1).choices.some(x=>x.cmd.includes('filter')),false);
});
