import test from 'node:test';
import assert from 'node:assert/strict';
import {navigation} from '../public/ui.js';
import {publishedGames} from '../src/games/room.mjs';
import {guideFrame, shouldIntroduce, stepSeconds} from '../public/guides/timeline.js';
import {deskGuides} from '../public/guides/desk.js';
import {gameGuides} from '../public/guides/games.js';

test('every host destination and published game has an inert worked example',()=>{
  assert.deepEqual(Object.keys(deskGuides).sort(),Object.keys(navigation).sort());
  assert.deepEqual(Object.keys(gameGuides).sort(),[...publishedGames].sort());
  for(const guide of Object.values({...deskGuides,...gameGuides})){
    assert.ok(guide.title);
    assert.equal(guide.steps.length,3,guide.title);
    for(const {label,copy,scene} of guide.steps){
      assert.ok(label&&copy&&scene,guide.title);
      assert.doesNotMatch(scene,/<(?:button|input|a|form|script|iframe)\b|https?:\/\/(?!www.w3.org)|\son\w+=/i);
    }
  }
});

test('only unseen, idle rehearsal pages can play without a request',()=>{
  const fresh={mode:'rehearsal',seen:false,automatic:true,active:false};
  assert.ok(shouldIntroduce(fresh));
  for(const patch of [{mode:'live'},{seen:true},{automatic:false},{active:true}]){
    assert.equal(shouldIntroduce({...fresh,...patch}),false);
  }
});

test('motion is seekable across chapter boundaries, including final and reduced frames',()=>{
  const total=stepSeconds*3;
  assert.equal(guideFrame(-1,3).time,0);
  assert.equal(guideFrame(stepSeconds,3).step,1);
  assert.equal(guideFrame(stepSeconds,3).t,0);
  assert.equal(guideFrame(total,3).step,2);
  assert.equal(guideFrame(total+1,3).t,1);
  assert.equal(guideFrame(total,3).done,true);
  assert.equal(guideFrame(0,3,true).result,1);
  assert.equal(guideFrame(0,3,true).step,0);
  assert.equal(guideFrame(stepSeconds*.1,3).result,0);
  assert.equal(guideFrame(stepSeconds*.7,3).result,1);
  assert.deepEqual(guideFrame(4,3),guideFrame(4,3));
});
