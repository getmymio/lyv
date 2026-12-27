import test from 'node:test';
import assert from 'node:assert/strict';
import {roomTrace,secondBell} from './helpers/borrowed-walls.mjs';
import {statusLines} from '../public/games/borrowed-walls-hud.js';

test('a lost family sees its result without live production or new orders',()=>{
  const r=secondBell();
  r.send(17,'!strip G2',110000);
  r.at(180000);
  const {round,key}=r.entries[16];
  const report=r.room.profile(round,key);
  assert.deepEqual(report.choices,[]);
  assert.match(report.prompt,/Spectating/);
  assert.ok(report.personal.some(p=>p.label==='Roof'&&p.value==='lost'));
  assert.ok(!report.personal.some(p=>['Bed','Cold','Order','Production'].includes(p.label)));
});

test('a locator, score or help cannot obscure the warning or the arrival time',()=>{
  const r=roomTrace(20);
  for (const cmd of ['!me','!score','!help']){
    r.send(1,cmd,34000);
    const w=r.snapshot().scene.walls;
    const [main,,detail]=statusLines(w,w.t);
    assert.match(main,/Send now.*Hit in 21s/);
    assert.match(detail,cmd==='!score'?/01.*0 defence.*0 rescues/:cmd==='!me'?/Cottager1/:/!watch/);
  }
  r.at(40100);
  const w=r.snapshot().scene.walls;
  assert.equal(statusLines(w,w.t)[2],'');
});

test('a family can still be rescued while the next watch is being organized',()=>{
  const r=secondBell();
  r.send(17,'!strip G2',110000);
  r.at(155000);
  const w=r.snapshot().scene.walls;
  const [title,,detail]=statusLines(w,w.t);
  assert.match(title,/Hit in 40s/);
  assert.match(detail,/17.*shelter.*25s/i);
});

test('closing a siege freezes both feeds without publishing a loss or new orders',()=>{
  const r=secondBell();
  r.room.control({action:'finish'});
  r.at(200000);
  const v=r.snapshot(),w=v.scene.walls;
  assert.equal(v.phase,'ended');
  assert.ok(!v.end);
  assert.equal(w.t,105000);
  assert.equal(w.ending,'closed');
  assert.deepEqual(w.commands,[]);
  assert.match(statusLines(w,105000)[0],/host/i);
  assert.equal(w.locator,null);
  assert.equal(r.room.snapshot().score,v.score);
});
