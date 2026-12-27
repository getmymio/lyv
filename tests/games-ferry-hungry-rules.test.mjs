import test from 'node:test';
import assert from 'node:assert/strict';
import {RULES,RECIPES,schedule,bankOf,recipe,travel} from '../src/games/ferry-hungry-rules.mjs';

test('the first warning and both galley warnings start exactly 24 seconds before the change',()=>{
  for(const [at,kind] of [[110000,'bridge'],[220000,'east'],[275000,'west']]){
    assert.equal(schedule(at-24001).forecast,null);
    assert.deepEqual(schedule(at-24000).forecast,{at,kind});
    assert.deepEqual(schedule(at-1).forecast,{at,kind});
    assert.equal(schedule(at).forecast,null);
  }
  assert.equal(schedule(109999).special,'fried rice');
  assert.equal(schedule(110000).special,'egg noodles');
  assert.equal(schedule(220000).special,'prawn rice');
  assert.equal(schedule(330000).departAt,330000);
});

test('every stove uses its permanent bank, including the last block',()=>{
  for(let n=1;n<=99;n++)assert.equal(bankOf(n),n%22===0||n%22>11?'east':'west');
  assert.equal(travel(17,8,109999),6000);
  assert.equal(travel(17,8,110000),12000);
  assert.equal(travel(17,12,110000),6000);
  assert.equal(travel(1,8,219999),6000);
  assert.equal(travel(1,8,220000),12000);
  assert.equal(travel(17,8,220000),12000);
  assert.equal(travel(12,17,274999),6000);
  assert.equal(travel(12,17,275000),12000);
  assert.equal(travel(23,99,275000),6000);
  assert.equal(travel(12,99,275000),12000);
});

test('the visible menu and both orders of every ingredient pair unlock together',()=>{
  const words=['egg','rice','noodles','prawn'];
  for(const [time,count] of [[0,2],[34999,2],[35000,3],[164999,3],[165000,4]]){
    assert.deepEqual(schedule(time).menu,words.slice(0,count));
    for(const a of words)for(const b of words){
      const key=[a,b].sort().join('+');
      const dish={'egg+rice':'fried rice','egg+noodles':count>=3?'egg noodles':null,
        'prawn+rice':count>=4?'prawn rice':null}[key]??null;
      assert.equal(recipe(a,b,time),dish);
    }
  }
  assert.equal(recipe('egg','chips',0),null);
  assert.ok(Object.isFrozen(RULES)&&Object.isFrozen(RECIPES)&&RECIPES.every(Object.isFrozen));
  assert.ok(RULES.FUSE>=RULES.BUDGET+RULES.PANTRY+RULES.RESCUE);
  assert.ok(RULES.LEG>=2*(2*RULES.BUDGET+RULES.PREP+RULES.PANTRY));
});
