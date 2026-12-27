import {test} from 'node:test';
import assert from 'node:assert/strict';
import {champions} from '../public/games/boss-champions.js';
import {fighter,input,step,contact,fightView} from '../src/games/boss-fight.mjs';
import {boss} from '../src/games/boss.mjs';

function tap(f,key,t){
  step(f,t);
  const result=input(f,{held:[key],press:key});
  input(f,{held:[]});
  return result;
}
function shot(f,t,zone='mid',side=-1,launcher='cannon'){
  step(f,t);
  return contact(f,{id:t,n:side===1?2:1,zone,side,launcher,body:'hook'});
}
function sequence(keys,gap=55){
  const f=fighter();
  Array.from(keys,(key,index)=>assert.deepEqual(tap(f,key,index*gap),{}));
  return f;
}

test('all four routes accept rapid taps or deliberate links and play a single finisher',()=>{
  for(const [keys,name] of [['aas','flurry'],['asd','launcher'],['sad','breaker'],['ads','wheel']]){
    for(const gap of [50,85,145,210]){
      const f=sequence(keys,gap);
      step(f,460);
      assert.equal(f.move?.name,name,keys+' '+gap);
      step(f,f.move.endsAt);
      assert.equal(f.move,null);
      assert.equal(f.buffer,null);
    }
  }
});

test('Gatecrash closes distance at all heights. Heel Wheel guards low and mid on both sides',()=>{
  for(const zone of ['low','mid','high'])for(const side of [-1,1]){
    const f=sequence('sad'),g=sequence('ads');
    f.x=1000;
    const rush=shot(f,500,zone,side);
    assert.equal(rush.value===0,side===-1);
    assert.ok(f.x<1000&&f.x>350);
    const wheel=shot(g,500,zone,side,'sling');
    assert.equal(wheel.value===0,zone!=='high');
    assert.equal(g.x,0);
  }
});

test('an unrelated tap, expired chain, pause or insufficient stamina cannot manufacture a finisher',()=>{
  const stray=sequence('saa'),late=sequence('sad',600),paused=sequence('ads'),tired=sequence('sad');
  input(paused,null);
  tired.stamina=0;
  for(const f of [stray,late,paused,tired]){
    step(f,Math.max(500,f.t));
    assert.ok(!['wheel','breaker'].includes(f.move?.name));
  }
});

function cast(id,combo=0){
  const f=fighter(id);
  f.meter=100;f.stamina=20000;f.combo=combo;
  assert.deepEqual(tap(f,'r',0),{});
  return f;
}
test('every R is grounded, costs 60 once and remains separate from E and Q',()=>{
  assert.equal(new Set(champions.map(c=>c.alternate)).size,9);
  for(const {id,alternate,alternateEffect,signature} of champions){
    assert.ok(alternateEffect&&alternate&&alternate!==signature);
    const f=fighter(id);
    f.meter=59;
    assert.match(tap(f,'r',0).error,/60/);
    f.meter=100;
    tap(f,'up',10);
    assert.match(tap(f,'r',100).error,/Land/);
    tap(f,'a',800);
    tap(f,'r',1000);
    assert.equal(f.meter,100);
    step(f,1100);
    assert.equal(f.move.name,'alternate');
    assert.equal(f.move.label,alternate);
    assert.equal(f.meter,40);
    const end=f.move.endsAt;
    assert.match(tap(f,'q',end).error,/100/);
    tap(f,'e',end);
    assert.equal(f.move.name,'signature');
    assert.equal(f.meter,0);
  }
});

test('Thunder Heel and Dusk Reversal each spend their secondary defense on one eligible leak',()=>{
  const bell=cast('jinra');
  assert.equal(shot(bell,150,'low',1).reason,'alternate');
  assert.equal(shot(bell,220,'high').result,'miss');
  assert.equal(shot(bell,620,'low').result,'miss');
  assert.equal(shot(bell,640,'high',1).reason,'echo');
  assert.equal(shot(bell,670,'high').result,'miss');
  const shadow=cast('vey');
  assert.equal(shadow.facing,1);
  assert.equal(shot(shadow,120,'high',1).reason,'alternate');
  assert.equal(shot(shadow,140,'low').reason,'shade');
  assert.equal(shot(shadow,165,'mid').result,'miss');
  assert.equal(shadow.meter,40);
  assert.equal(bell.meter,40);
});

test('Chain Haul pulls only cannons. Rime Spear reaches across the ring then returns once',()=>{
  const chain=cast('brann'),ice=cast('sova');
  assert.equal(shot(chain,200,'low',1,'sling').result,'miss');
  assert.equal(shot(chain,250,'high').reason,'alternate');
  assert.equal(shot(chain,300,'low',1).reason,'alternate');
  ice.x=1000;
  assert.equal(shot(ice,210,'high',1).result,'miss');
  assert.equal(shot(ice,230,'low',-1,'sling').reason,'alternate');
  assert.equal(shot(ice,715,'mid',1).reason,'shard');
  assert.equal(shot(ice,740,'mid',1).result,'miss');
  assert.equal(ice.meter,40);
});

test('Slag Trail stops low shots, Crimson Orbit restores stamina, Sun Snare grows on a streak',()=>{
  const fire=cast('raze'),blade=cast('varro'),sun=cast('silt'),streak=cast('silt',2);
  assert.equal(shot(fire,180,'mid').result,'miss');
  assert.equal(shot(fire,960,'low',1).reason,'alternate');
  assert.equal(shot(fire,1045,'low').result,'miss');
  assert.equal(shot(blade,160,'low').result,'miss');
  step(blade,200);
  const before=blade.stamina;
  assert.equal(shot(blade,200,'high',1).reason,'alternate');
  assert.ok(blade.stamina>before);
  assert.equal(shot(sun,200,'high',1).reason,'alternate');
  assert.equal(shot(sun,300,'mid',1).result,'miss');
  assert.equal(shot(streak,300,'mid',1).reason,'alternate');
  assert.equal(shot(streak,340,'low').result,'miss');
});

test('Pack Howl intercepts two attacks. Last Appeal trades a precise window for unrestricted coverage',()=>{
  const howl=cast('morrow'),axe=cast('orrin');
  for(const f of [howl,axe]){
    assert.equal(shot(f,200,'mid',1).reason,'alternate');
    assert.equal(shot(f,205,'high').reason,'alternate');
    assert.equal(f.meter,40);
  }
  assert.equal(shot(howl,210,'low').result,'miss');
  assert.equal(shot(axe,494,'low',1).reason,'alternate');
  assert.equal(shot(axe,495,'mid').result,'miss');
});

test('the returning shard survives a coarse room tick without duplicate hits or meter',()=>{
  const s=boss.create({champion:'sova'});
  for(let i=0;i<20;i++)boss.join(s,{key:'p'+i,label:'Chat '+i});
  boss.keyboard(s,{activate:true,held:[]});
  boss.tick(s,{now:s.origin+2340});
  s.fight.meter=60;
  boss.keyboard(s,{held:['r'],press:'r'});
  const fine=structuredClone(s);
  for(let t=2350;t<3600;t+=33)boss.tick(fine,{now:fine.origin+t});
  for(const run of [s,fine]){
    boss.tick(run,{now:run.origin+3600});
    assert.deepEqual(run.events.map(e=>e.reason),['alternate','shard']);
    assert.equal(fightView(run.fight).followUp,null);
    assert.equal(run.fight.meter,0);
  }
  assert.deepEqual(boss.view(s).scene.boss,boss.view(fine).scene.boss);
});
