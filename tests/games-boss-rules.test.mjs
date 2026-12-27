import test from 'node:test';
import assert from 'node:assert/strict';
import {impact,parseViewer,parseBoss,guardAt,makeGuard,requestGuard} from '../src/games/boss-rules.mjs';

test('every counter and path uses its own multiplier',()=>{
  const states=[['catch','cannon'],['catch','sling'],['catch','drop'],['bat'],['stomp'],['open']];
  for(const [body,expected] of [
    ['rubber', [0,0,1.5,1.5,0,0,1.5,.75,0,1.25,1,.75]],
    ['hook',   [1.5,1.5,0,0,0,0,0,.75,0,1.25,1,.75]],
    ['fuse',   [0,0,0,0,1.5,1.5,0,.75,0,1.25,1,.75]],
    ['spring', [0,0,0,0,0,0,0,.75,0,1.25,.75,.75]]
  ])assert.deepEqual(states.flatMap(([guard,reply])=>['cannon','sling'].map(
    launcher=>impact({body,launcher,guard,reply}).value)),expected,body);
});
test('sweep then ticket then pair, with no bonus for a blocked shot',()=>{
  const shot={guard:'catch',reply:'cannon',body:'hook',launcher:'cannon',loader:8,ticket:true};
  assert.equal(impact(shot).value,2.5);
  assert.equal(impact({...shot,reply:'drop'}).value,0);
  assert.equal(impact({...shot,guard:'open',swept:true}).value,1.75);
  assert.equal(impact({...shot,guard:'open',launcher:'sling',swept:true}).value,2.25);
});
test('whole commands with exact seat bounds and role-specific verbs',()=>{
  assert.deepEqual(parseViewer('  !CANNON  high HOOK  '),{verb:'cannon',zone:'high',body:'hook'});
  assert.equal(parseViewer('!fire 99').n,99);
  assert.deepEqual(parseBoss('!Stomp'),{verb:'stomp',zone:'low'});
  assert.deepEqual(parseBoss('!RETURN Drop'),{verb:'return',reply:'drop'});
  for (const cmd of ['!offer now','!fire 0','!fire -1','!fire 1.2','!fire 100','!fire 01','!spawn','!spawn bomb',
    '!cannon','!sling mid hook again','!catch high','!bat mid','!again now',null,3])assert.equal(parseViewer(cmd),null);
  for(const cmd of ['!offer','!sweep','!return','!return hook','!catch up','!bat low low','!stomp low'])assert.equal(parseBoss(cmd),null);
});
test('guard and return timing are independent, a same-zone switch retains fatigue',()=>{
  const g=makeGuard();
  requestGuard(g,parseBoss('!catch high'),4000);
  assert.equal(guardAt(g,6999).mode,'open');
  assert.equal(guardAt(g,7000).mode,'catch');
  requestGuard(g,parseBoss('!bat high'),8000);
  requestGuard(g,parseBoss('!return drop'),9000);
  assert.equal(guardAt(g,11999).reply,'cannon');
  assert.equal(guardAt(g,12000).reply,'drop');
  assert.equal(guardAt(g,14999).mode,'catch');
  assert.equal(guardAt(g,15000).mode,'bat');
  assert.equal(guardAt(g,21999).mode,'bat');
  assert.equal(guardAt(g,22000).mode,'open');
  assert.equal(guardAt(g,26999).tiredUntil,27000);
  assert.equal(guardAt(g,27000).mode,'bat');
  requestGuard(g,parseBoss('!stomp'),28000);
  requestGuard(g,parseBoss('!bat high'),29000);
  assert.equal(guardAt(g,33000).mode,'bat');
});
test('sweep uses half-open warning, active and cooldown windows',()=>{
  const g=makeGuard(),cmd=parseBoss('!sweep low');
  assert.ok(!requestGuard(g,cmd,0).error);
  assert.equal(guardAt(g,14999).sweep.active,false);
  assert.equal(guardAt(g,15000).sweep.active,true);
  assert.equal(guardAt(g,25000).sweep,null);
  assert.ok(requestGuard(g,cmd,29999).error);
  assert.ok(!requestGuard(g,cmd,30000).error);
  assert.ok(requestGuard(g,cmd,165000).error);
});
