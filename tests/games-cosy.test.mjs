import assert from 'node:assert/strict';
import test from 'node:test';
import {games} from '../src/games/cosy.mjs';
import {scenes} from '../public/games/cosy.js';

function round(id,legacy={}) {
  const g=games[id];
  const s=g.create({legacy});
  let turn=0;
  return {
    play(cmd,key='private-id',label='Cedar') {
      const result=g.act(s,cmd,{legacy,player:{key,label},turn});
      if (!result.error) turn++;
      return result;
    },
    leave:key=>g.leave(s,key),
    join:(key,label)=>g.join(s,{key,label}),
    member:key=>g.member(s,{key}),
    view:()=>g.view(s),
    choices:()=>g.view(s).choices.map(o=>o.cmd),
  };
}

test('tavern awards each request once, opens the bakery sitting and keeps the best shift',()=>{
  const shift=round('tavern');
  assert.equal(shift.play('!brew').points,2);
  assert.ok(shift.play('!brew').error);
  assert.equal(shift.view().scene.tips,2);
  shift.play('!cook');
  assert.equal(shift.play('!clean').delay,undefined);
  assert.equal(shift.view().scene.round,1);
  assert.equal(shift.play('!cook').points,2);
  shift.play('!clean');
  const win=shift.play('!brew');
  assert.equal(win.end,'won');
  assert.deepEqual(win.legacy,{shifts:1,bestTips:8,goldenMenus:0});
  assert.equal(shift.choices().length,0);
  const replay=round('tavern',win.legacy);
  assert.equal(replay.view().scene.shifts,1);
  assert.equal(replay.play('!clean').points,1);
});

test('all aquarium visitor paths are reachable, with a safe public spotlight and no repeat adoption points',()=>{
  let legacy={};
  for (const [i,commands] of [
    ['!bubbles','!bubbles','!bubbles'],
    ['!feed','!feed','!feed'],
    ['!bubbles','!feed','!bubbles']
  ].entries()){
    const pond=round('aquarium',legacy);
    pond.play('!adopt');
    assert.equal(pond.play('!adopt').points,0);
    assert.equal(pond.view().scene.school.length,1);
    assert.ok(pond.play('!decor reef').error);
    for (const cmd of commands) assert.ok(pond.play(cmd).points>=1);
    assert.ok(pond.play('!feed').error);
    const end=pond.play('!decor reef');
    assert.equal(end.end,'won');
    assert.equal(pond.view().scene.visitor,i);
    assert.doesNotMatch(JSON.stringify(pond.view()),/private-id/);
    assert.doesNotMatch(JSON.stringify(end.legacy),/private-id|Cedar/);
    legacy=end.legacy;
  }
  assert.deepEqual(legacy,{reefs:3,album:7});
});

test('the aquarium rotates labelled fish and drops a departed visitor from view',()=>{
  const pond=round('aquarium');
  for (let n=0;n<8;n++) pond.play('!adopt',n,'Fish'+n);
  assert.equal(pond.view().scene.school.length,6);
  pond.play('!adopt',0,'Fish0');
  assert.equal(pond.view().scene.school[0].label,'Fish0');
  pond.leave(0);
  assert.doesNotMatch(JSON.stringify(pond.view()),/Fish0/);
});

test('farm supports one player for every weather and crop rotation, without exposing owner identifiers',()=>{
  let legacy={};
  for(let i=0;i<12;i++) {
    const farm=round('farm',legacy);
    const [a,b]=farm.choices();
    farm.play(b);
    assert.ok(farm.play(b).error);
    farm.play(a);
    assert.doesNotMatch(JSON.stringify(farm.view()),/private-id/);
    farm.leave('private-id');
    assert.doesNotMatch(JSON.stringify(farm.view()),/Cedar/);
    assert.ok(farm.play('!deliver').error);
    assert.ok(farm.play('!harvest').error);
    assert.ok(farm.play('!forage').points>=1);
    for(let n=0;n<8&&farm.choices().includes('!water');n++) farm.play('!water');
    assert.ok(farm.play('!harvest').points);
    assert.ok(farm.play('!harvest').points);
    const end=farm.play('!deliver');
    assert.equal(end.end,'won');
    assert.equal(end.legacy.days,i+1);
    assert.equal(end.legacy.seeds,i+1);
    assert.equal(end.legacy.crates,4*(i+1));
    legacy=end.legacy;
  }
});

test('a worker owns their seeds, targeted growth, quality and harvest bonus',()=>{
  const farm=round('farm');
  farm.join('private-a','Elena');
  farm.join('private-b','Luca');
  assert.equal(farm.view().scene.workers.length,2);
  assert.equal(farm.member('private-a').role,'Farmhand');
  farm.play('!plant corn','private-a','Elena');
  farm.play('!plant beans','private-b','Luca');
  farm.play('!forage','private-a');
  assert.ok(farm.play('!mulch beans','private-b').error);
  assert.equal(farm.play('!mulch corn','private-a').points,2);
  assert.deepEqual(farm.view().scene.plots.map(p=>p.growth),[3,1]);
  farm.play('!water corn','private-b');
  assert.equal(farm.play('!harvest corn','private-a').points,3);
  assert.equal(farm.member('private-a').role,'Reaper');
  assert.ok(farm.member('private-a').level>1);
  assert.equal(farm.view().scene.crates,3);
  assert.equal(farm.view().scene.seeds,0);
  assert.ok(farm.play('!harvest corn','private-b').error);
  assert.doesNotMatch(JSON.stringify(farm.view()),/private-|"key"/);
  farm.leave('private-a');
  assert.doesNotMatch(scenes.farm(farm.view().scene),/Elena/);
});

test('every worker renders even with a crowded farm and duplicate joins',()=>{
  const farm=round('farm');
  for(let n=0;n<48;n++) farm.join('private-'+n,'Farmer'+n);
  farm.join('private-0','Twice');
  const scene=farm.view().scene;
  assert.equal(scene.workers.length,48);
  const svg=scenes.farm(scene);
  for(const w of scene.workers) assert.ok(svg.includes('>'+w.label+'<'));
  assert.doesNotMatch(svg,/NaN|undefined|private-|Twice/);
});

test('a single innkeeper can prepare, specialise and earn the golden menu',()=>{
  const game=round('tavern');
  game.play('!craft brew');
  assert.ok(game.play('!craft clean').error);
  for(const cmd of ['!brew','!cook','!clean','!cook','!brew']) game.play(cmd);
  const end=game.play('!clean');
  assert.equal(end.legacy.goldenMenus,1);
  assert.equal(game.member('private-id').role,'Brewer');
  assert.equal(game.member('private-id').level,4);
  game.leave('private-id');
  assert.doesNotMatch(JSON.stringify(game.view()),/Cedar/);
});

test('fish have individual preferences and one trainable trick',()=>{
  const pond=round('aquarium');
  pond.play('!adopt blue');
  pond.play('!bubbles');
  assert.equal(pond.member('private-id').level,2);
  assert.ok(pond.play('!adopt rose').error);
  pond.play('!train');
  assert.ok(pond.play('!train').error);
  assert.equal(pond.view().scene.school[0].trick,'Twirl');
  pond.play('!adopt rose','second','Finn');
  assert.equal(pond.member('second').level,1);
  assert.equal(pond.member('private-id').level,3);
  assert.equal(pond.view().scene.shells,1);
});

test('public SVG renderers handle suspicious viewer labels as text and omit source IDs',()=>{
  for(const id of ['aquarium','farm','tavern']){
    const game=round(id);
    assert.ok(scenes[id](game.view().scene).includes('<defs>'));
    game.play(game.choices()[0],'private-id','<script>');
    const svg=scenes[id](game.view().scene);
    assert.doesNotMatch(svg,/private-id|<script>|NaN|undefined/);
    if (id!=='tavern') assert.match(svg,/&lt;script&gt;/);
  }
});

for(const id of Object.keys(games)){
  test(id+' scales a winnable round for 50 active chatters',()=>{
    const g=round(id);
    const crew=Array.from({length:50},(_,i)=>({number:i+1,name:'<River>'+i}));
    crew.forEach(p=>g.join('private-'+p.number,p.name));
    let n=0,result;
    const play=cmd=>{
      const p=crew[n++%crew.length];
      result=g.play(cmd,'private-'+p.number,p.name);
      assert.equal(result.error,undefined,cmd);
    };
    for(const viewport of [{w:1200,h:675,portrait:false},{w:900,h:1600,portrait:true}]){
      const svg=scenes[id]({...g.view().scene,viewport,focus:1,crew});
      assert.doesNotMatch(svg,/NaN|undefined|<River>|private-/);
      assert.equal(new Set([...svg.matchAll(/data-player="(\d+)"/g)].map(m=>m[1])).size,50);
    }
    if(id==='farm'){
      assert.equal(g.view().scene.growthTarget,43);
      play('!plant corn');play('!plant beans');
      while(n<120&&g.choices().includes('!water'))play('!water');
      play('!harvest');play('!harvest');play('!deliver');
    }else if(id==='aquarium'){
      assert.equal(g.view().scene.target,51);
      for(let i=0;i<51;i++)play('!feed');
      play('!decor reef');
    }else{
      assert.equal(g.view().scene.services,18);
      for(let i=0;i<54;i++)play('!serve');
    }
    assert.ok(n>=50);
    assert.equal(result.end,'won');
  });
}

test('personal garden beds ripen independently, add quality and can finish the shared farm',()=>{
  const g=round('farm');
  for(const cmd of ['!tend corn','!tend beans'])assert.ok(g.view().actions.some(x=>x.cmd===cmd));
  for(const key of ['A','B'])g.play('!tend corn',key,key);
  g.play('!tend corn','B','B');
  assert.deepEqual(g.view().scene.workers.map(p=>p.stage),[1,2]);
  g.play('!tend corn','A','A');
  assert.equal(g.view().scene.plots[0].growth,4);
  assert.ok(g.play('!tend corn','A','A').error);
  for(let i=0;i<4;i++)g.play('!tend beans','A','A');
  g.play('!harvest','A','A');g.play('!harvest','B','B');
  assert.equal(g.play('!deliver','A','A').legacy.crates,8);
});
test('individual cookers create tips or stars and require serving before reuse',()=>{
  const g=round('tavern');
  for(let i=0;i<2;i++){g.play('!tea','A','Alice');g.play('!stew','B','Bea');}
  assert.equal(g.view().scene.tips,2);
  assert.equal(g.view().scene.stars,1);
  assert.ok(g.play('!tea','A','Alice').error);
  g.play('!serve','A','Alice');
  assert.equal(g.play('!stew','A','Alice').points,0);
  assert.deepEqual(g.view().scene.cookers.map(x=>x.charge),[1,2]);
});
test('tending two private reef habitats attracts an orchid visitor',()=>{
  const g=round('aquarium');
  g.play('!graze','A','Amber');g.play('!dive','B','Blue');
  assert.equal(g.view().scene.shells,0);
  g.play('!dive','B','Blue');
  assert.equal(g.view().scene.habitats[1].pearls,1);
  g.play('!graze','A','Amber');
  assert.equal(g.view().scene.food,2);
  assert.equal(g.view().scene.shells,3);
  assert.ok(g.play('!graze','A','Amber').error);
  assert.equal(g.play('!decor reef','B','Blue').end,'won');
  assert.equal(g.view().scene.visitor,2);
});
