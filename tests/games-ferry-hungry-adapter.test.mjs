import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ferry,project,ferryBulletin} from '../src/games/ferry-hungry.mjs';

const cook=n=>({key:'private-'+n,label:'Name'+n});
function kitchen(size){
  const s=ferry.create({now:0});
  for(let n=1;n<=size;n++)ferry.join(s,cook(n),{});
  const tick=now=>ferry.tick(s,{now});
  function act(n,cmd){
    const result=ferry.act(s,ferry.parse(s,cmd),{player:cook(n)});
    assert.ok(!result.error,cmd+' · '+result.error);
  }
  return {s,tick,act};
}

test('Waiting does not spend a second, and returning restores the parked pan and number',()=>{
  const {s,tick,act}=kitchen(0);
  tick(50000);
  assert.equal(project(s).started,false);
  for(const text of ['!cook egg','!password'])assert.ok(ferry.entryError(s,text,cook(1)));
  ferry.join(s,cook(1),{});
  ferry.join(s,cook(2),{});
  assert.equal(project(s).t,0);
  act(1,'!rush rice');
  tick(51000);
  const returning=ferry.checkout(s,cook(1));
  ferry.leave(s,cook(1).key);
  assert.equal(ferry.publicNumber(s,cook(1)),undefined);
  tick(90000);
  assert.equal(project(s).seats[0].scorches,1);
  tick(330000);
  assert.ok(ferry.entryError(s,'!join',cook(3)));
  assert.equal(ferry.entryError(s,'!join',cook(4),returning),null);
  ferry.join(s,cook(4),{returning});
  assert.equal(ferry.publicNumber(s,cook(4)),1);
  assert.equal(ferry.stats(s,cook(4)).personal.Scorches,1);
});

test('A private queued finish survives repeated public reads, and both locator pulses survive',()=>{
  const {s,tick,act}=kitchen(2);
  act(1,'!cook egg hold');
  tick(800);
  act(1,'!finish rice');
  assert.equal(ferry.stats(s,cook(1)).personal.Queue,'!finish rice');
  ferry.query(s,cook(1),'!me');
  ferry.query(s,cook(2),'!me');
  const view=project(s);
  assert.equal(view.locator.n,2);
  assert.deepEqual(view.seats.map(h=>h.pulseAt),[800,800]);
  assert.doesNotMatch(JSON.stringify(view),/private-|Name\d|intent|reservationKey|playerKey/i);
  assert.deepEqual(project(s),view);
  tick(6800);
  assert.equal(project(s).locator,null);
  tick(8000);
  assert.deepEqual(ferry.playerChoices(s,cook(1)).map(x=>x.cmd),['!me']);
  assert.equal(project(s).flights[0].dueAt,22000);
  assert.equal(tick(8000),null);
  assert.equal(tick(8010),null);
  assert.equal(project(s).flights[0].dueAt,22000);
  tick(22000);
  assert.equal(project(s).manifest.real,1);
});

test('Heat stays visible when a long route crosses its 25 second safety margin',()=>{
  const {s,tick,act}=kitchen(12);
  tick(113000);
  act(1,'!rush rice');
  act(12,'!cook egg');
  tick(128000);
  assert.ok(project(s).commands.includes('!pass 01'));
  assert.ok(tick(128001),'the safety change is visible before the next whole second');
  tick(129000);
  const a=project(s);
  assert.equal(a.seats[0].pan.burnAt-a.t,24000);
  assert.equal(a.route.cross,12000);
  assert.ok(!a.commands.some(cmd=>cmd.startsWith('!pass')));
  assert.ok(a.commands.includes('!cool'));
  assert.ok(!ferry.playerChoices(s,cook(12)).some(c=>c.cmd.startsWith('!pass')));
  act(12,'!pass 1');
  assert.equal(project(s).flights[0].dueAt,141000,'a quicker viewer can still beat the conservative budget');
});

test('Launch advice uses the slower galley route across a swing, and faster local advice stays available',()=>{
  const {s,tick,act}=kitchen(13);
  tick(244000);
  act(12,'!rush rice');
  act(13,'!cook egg');
  tick(261999);
  assert.ok(project(s).commands.includes('!pass 12'));
  tick(262000);
  assert.ok(!project(s).commands.includes('!pass 12'));
  assert.equal(project(s).route.east,6000);
});

test('Only connected cooks win, and a final report supersedes every old instruction',()=>{
  const {s,tick,act}=kitchen(2);
  for(const t of [0,220000]){
    for(const offset of [0,48000]){
      tick(t+offset);
      act(1,'!cook egg');
      act(2,'!cook rice');
      tick(t+offset+8000);
      act(1,'!pass 2');
    }
  }
  ferry.leave(s,cook(2).key);
  const result=tick(330000);
  assert.equal(result.end,'won');
  assert.deepEqual(result.winners,[cook(1).key]);
  const {scene}=ferry.view(s);
  assert.deepEqual(scene.ferry.commands,[]);
  assert.equal(ferryBulletin(scene,result.end,new Set()).id,'end');
  assert.equal(ferryBulletin(scene,result.end,new Set(['end'])),null);
  assert.doesNotMatch(JSON.stringify(scene),/private-|Name\d/);
});

test('One rescue, one plate and one scorch stay attributable without a private name',()=>{
  const {s,act,tick}=kitchen(2);
  act(1,'!rush rice');
  act(2,'!cook egg');
  tick(29000);
  act(2,'!pass 1');
  tick(35000);
  assert.match(ferry.query(s,cook(2),'!score'),/1 tip · 1 rescue · 0 scorches/);
  assert.match(ferry.member(s,cook(2)).detail,/1 tip · 1 rescue$/);
  tick(110000);
  act(2,'!rush egg');
  tick(150000);
  assert.match(ferry.query(s,cook(2),'!me'),/1 scorch$/);
  assert.doesNotMatch(JSON.stringify(project(s)),/private-|Name\d/);
});

test('The public view never advertises cooking before joining or while the only pan is busy',()=>{
  const {s,tick,act}=kitchen(0);
  const choices=()=>ferry.view(s).choices.map(c=>c.cmd);
  assert.deepEqual(choices(),['!join']);
  ferry.join(s,cook(1),{});
  assert.ok(choices().includes('!cook egg'));
  act(1,'!cook egg');
  tick(8000);
  assert.ok(!choices().some(cmd=>cmd.startsWith('!cook ')));
  act(1,'!finish rice');
  assert.ok(!choices().some(cmd=>cmd.startsWith('!cook ')));
});
