import test from 'node:test';
import assert from 'node:assert/strict';
import {cork} from '../src/games/cork.mjs';

function setup(pace='normal'){
  let draws=0;
  const s=cork.create({random:()=>{draws++;return 0},pace,round:'A',ticketBase:41});
  const player={key:'17'};
  const join=()=>cork.join(s,player);
  const view=()=>cork.view(s).scene.cork;
  const at=now=>cork.tick(s,{now});
  const play=text=>cork.act(s,text,{player});
  return {s,view,at,join,play,draws:()=>draws};
}
test('a slow ticker agrees with a fast one and views consume no draws',()=>{
  const slow=setup(),fast=setup();
  for(const c of [slow,fast]){
    c.at(50000);
    assert.equal(c.view().phase,'waiting');
    c.join();
    c.at(79999);
    c.play('!brew hush back 41');
    c.at(80000);
    assert.ok(c.play('!brew hush back 41').error);
    assert.equal(c.view().slots[0].silver,7);
    assert.equal(c.draws(),1);
  }
  slow.at(410000);
  for(let now=81000;now<=410000;now+=1000){fast.at(now);fast.view()}
  assert.deepEqual(slow.view(),fast.view());
  assert.equal(slow.draws(),11);
  assert.equal(fast.draws(),11);
  assert.equal(slow.view().slots[0].silver,2);
});
test('edits keep the other order and a snapshot cannot change a recipe',()=>{
  const c=setup();c.join();c.play('!brew hush back 41');c.at(60000);
  c.view().warnings[0].recipe[0]='poison';
  assert.deepEqual(c.view().warnings[0].recipe,['hush']);
  c.play('!recall 43');c.play('!brew veil back 43');c.play('!brew hush 43');
  assert.ok(c.play('!mend 32 43').error);
  c.at(90000);
  assert.equal(c.view().slots[0].silver,6);
  assert.equal(c.view().slots[0].slips,1);
});
test('clean sales finish in ten windows and a last complaint still receives its full window',()=>{
  for(const [pace,length] of [['normal',30000],['relaxed',40000]]){
    const c=setup(pace);c.join();
    for(let service=1;service<=10;service++){
      c.play(c.view().options[0].command);
      c.at(service*length);
    }
    assert.equal(c.view().slots[0].silver,44);
    assert.equal(c.view().phase,'ended');
    const f=setup(pace);f.join();
    f.at(8*length);f.play('!brew veil back 49');
    f.at(9*length);f.play('!brew ember back 50');
    f.at(10*length);f.play('!recall 51');
    f.at(12*length-1);assert.equal(f.view().ticket,52);
    assert.equal(f.view().phase,'closing');
    f.play('!mend 1 52');f.at(12*length);
    assert.equal(f.view().phase,'ended');
    assert.equal(f.view().slots[0].silver,7);
  }
});
