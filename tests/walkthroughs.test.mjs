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

test('Ferry Hungry shows the pantry and a real handoff in the local introduction',()=>{
  const guide=gameGuides['ferry-hungry'];
  assert.equal(guide?.title,'Ferry Hungry');
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!cook egg','!pass 12']);
  assert.match(guide.steps[1].copy,/!finish rice/);
  assert.ok(guide.steps.every(({scene})=>scene.includes('/games/cards/ferry-hungry.webp')));
  assert.ok(deskGuides.games.steps[0].scene.includes('/games/cards/ferry-hungry.webp'));
});

test('The Empty Saddle teaches allegiance, travel and political risk in one inert guide',()=>{
  const guide=gameGuides['borrowed-walls'];
  assert.equal(guide?.title,'The Empty Saddle');
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!ride ford','!bribe']);
  assert.match(guide.steps[0].copy,/!back fox/);
  assert.match(guide.steps[1].copy,/!pact/);
  assert.match(guide.steps[2].copy,/!expose/);
  assert.ok(guide.steps.every(({scene})=>scene.includes('/games/cards/borrowed-walls.webp')));
  assert.ok(deskGuides.games.steps[0].scene.includes('/games/cards/borrowed-walls.webp'));
});

test('the wagon walkthrough links an opposite gift to a numbered rescue and gives the solo route',()=>{
  const guide=gameGuides.wagons;
  assert.equal(guide?.title,'Where the Wagons Were');
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!gift 1 lamp','!lend 1 12']);
  assert.match(guide.steps[2].copy,/!echo 1/);
  assert.match(guide.steps[2].copy,/!row 1/);
  assert.ok(guide.steps.every(({scene})=>scene.includes('/games/cards/wagons.webp')));
  assert.ok(deskGuides.games.steps[0].scene.includes('/games/cards/wagons.webp'));
});

test('the Aisle 99 walkthrough offers two alternative jobs for the first milk delivery',()=>{
  const guide=gameGuides.aisle;
  assert.equal(guide?.title,'Aisle 99');
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!till 2 express','!stock 4 long']);
  assert.match(guide.steps[2].copy,/\b(or|instead)\b/i);
  assert.ok(guide.steps.every(({scene})=>scene.includes('/games/cards/aisle.webp')));
  assert.ok(deskGuides.games.steps[0].scene.includes('/games/cards/aisle.webp'));
});

test('the tavern walkthrough shows the matching ticket and maker number',()=>{
  const guide=gameGuides.cork;
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!brew hush back 41','!mend 17 43']);
  assert.match(guide.steps[2].copy,/!recall 43/);
});

test('the election guide explains earning a rival’s point with an actual numbered command',()=>{
  const guide=gameGuides.seal;
  assert.equal(guide.title,'The Fourth Seal');
  assert.deepEqual(guide.steps.map(({scene})=>scene.match(/data-type>(![^<]+)</)?.[1]),['!join','!escort','!ransom 17']);
  assert.match(guide.steps[2].copy,/next point/);
});

test('the shop rehearsal demonstrates real bench orders without mutating a running round',()=>{
  const shop=gameGuides.lastshop;
  assert.equal(shop?.title,'Last Shop Before the Boss');
  assert.deepEqual(shop.steps.map(({scene})=>scene.match(/data-type>(![a-z]+)</)?.[1]),['!join','!ward','!rush']);
  assert.ok(shop.steps.every(({scene})=>scene.includes('/games/cards/lastshop.webp')));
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
