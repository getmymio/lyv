import {test} from 'node:test';
import assert from 'node:assert/strict';
import {ferry,project,ferryBulletin} from '../src/games/ferry-hungry.mjs';
import {open,claim,park,advance} from '../src/games/ferry-hungry-time.mjs';
import {parseOrder,issue} from '../src/games/ferry-hungry-orders.mjs';
import {roomTrace} from './helpers/ferry-hungry.mjs';

function kitchen(n=1,seed=0){
  const s=open({seed});
  for(let i=1;i<=n;i++)claim(s,'cook'+i,0);
  return s;
}
const send=(s,n,text)=>assert.equal(issue(s,n,parseOrder(text)).error,undefined,text);

test('each boat introduces one seeded visitor, with the same request on both feeds',()=>{
  assert.equal(open({random:()=>.5}).seed,32768);
  for(const seed of [0,1,2,43690]){
    const s=kitchen(1,seed),ids=[];
    for(const [t,dish] of [[0,'fried rice'],[110000,'fried rice'],[220000,'egg noodles']]){
      advance(s,t);
      const {guest}=project(s);
      assert.equal(project(s).seed,seed);
      assert.deepEqual(ferry.view(s).scene.ferry.guest,guest);
      assert.equal(guest.dish,dish);
      assert.equal(guest.until,t+110000);
      assert.equal(guest.fans,0);
      assert.equal(guest.garnish,['herb','chili','lime'][guest.id]);
      ids.push(guest.id);
    }
    assert.equal(new Set(ids).size,3);
  }
});

test('seasoning a queued pan preserves the order and only a landing can earn a tip or a meal',()=>{
  const s=kitchen();
  assert.equal(ferry.parse(s,'!GARNISH   HERB'),'!garnish herb');
  for(const cmd of ['!garnish','!garnish pepper','!garnish herb now','!cook egg herb hold'])assert.equal(parseOrder(cmd),null);
  assert.ok(issue(s,1,parseOrder('!garnish herb')).error);
  send(s,1,'!cook egg hold');
  advance(s,800);send(s,1,'!finish rice');
  advance(s,1600);send(s,1,'!garnish chili');
  advance(s,2400);send(s,1,'!garnish herb');
  assert.equal(s.seats.get(1).pan.intent.text,'!finish rice');
  assert.equal(project(s).seats[0].pan.garnish,'herb');
  advance(s,8000);
  assert.match(issue(s,1,parseOrder('!garnish lime')).error,/flight/);
  advance(s,21999);
  assert.equal(project(s).guest.fans,0);
  advance(s,22000);
  assert.equal(s.seats.get(1).tips,2);
  assert.equal(project(s).guest.bonus,true);
  assert.equal(project(s).seats[0].fan,true);
  assert.equal(s.manifest.real,1);
  assert.equal(s.manifest.served,3);
  assert.deepEqual(s.events.at(-1).fans,[1]);
  assert.equal(s.events.at(-1).guestBonus,true);
  advance(s,110000);
  assert.equal(s.history[0].success,false,'one real plate cannot win');
  assert.equal(project(s).seats[0].fan,false);
});

test('guest orders reward each contributor once and are kept with a parked stove',()=>{
  const s=kitchen(5);
  assert.equal(project(s).guest.goal,2);
  for(const t of [0,23000]){
    advance(s,t);
    send(s,1,'!cook egg herb');send(s,2,'!cook rice herb');
    advance(s,t+8000);send(s,1,'!pass 2');
    advance(s,t+14000);
    if(t===0){
      park(s,'cook1');claim(s,'returning',s.t,1);
      assert.equal(project(s).seats[0].fan,true);
    }
  }
  assert.deepEqual(s.events.filter(e=>e.kind==='dish').map(e=>e.fans),[[1,2],[]]);
  assert.deepEqual([s.seats.get(1).tips,s.seats.get(2).tips],[3,3]);
  assert.equal(s.manifest.served,7,'four plates, two lunch boxes and one guest reward');
  assert.equal(project(s).guest.fans,2);
});

test('matching garnish prefers the request, explicit orders and urgent rescue targets override it',()=>{
  const s=kitchen(7);
  advance(s,110000);
  for(const n of [1,2,3,4,5])send(s,n,'!cook egg chili');
  send(s,6,'!cook noodles');send(s,7,'!cook rice');
  advance(s,118000);
  send(s,1,'!finish');send(s,2,'!finish noodles');send(s,3,'!pass safe');
  assert.deepEqual(project(s).flights.map(f=>f.dish),['fried rice','egg noodles','fried rice']);
  send(s,6,'!finish');
  advance(s,132000);
  assert.deepEqual(project(s).seats.slice(0,3).map(h=>h.fan),[true,false,true]);
  send(s,6,'!rush noodles');send(s,7,'!cook rice chili');
  advance(s,140000);send(s,4,'!pass');
  assert.deepEqual(project(s).flights[0].cooks,[4,6]);
  send(s,5,'!pass 7');
  advance(s,146000);
  assert.equal(project(s).guest.fans,4);
  assert.equal(project(s).seats[3].fan,false);
  assert.equal(s.events.filter(e=>e.guestBonus).length,1);
});

test('a wrong garnish or discarded rush earns nothing, and fired orders land on their original boat',()=>{
  const s=kitchen(2);
  send(s,1,'!rush egg herb');send(s,1,'!cool');
  send(s,2,'!cook rice lime');send(s,2,'!finish');
  advance(s,22000);
  assert.equal(project(s).guest.fans,0);
  advance(s,88000);
  send(s,1,'!cook egg herb');send(s,1,'!finish');
  advance(s,110000);
  assert.equal(s.history[0].served,3);
  assert.equal(s.history[0].guestReward,1);
  assert.equal(s.events.findLast(e=>e.kind==='dish').guestId,0);
  assert.equal(project(s).guest.fans,0);
  assert.equal(s.seats.get(1).tips,2);
  assert.equal(s.seats.get(2).tips,1);
});

test('garnish corrections replace one choice and the command disappears at the delay boundary',()=>{
  const s=kitchen(),p={key:'cook1'};
  send(s,1,'!cook egg herb');
  assert.match(issue(s,1,parseOrder('!garnish herb')).error,/Already/);
  send(s,1,'!garnish lime');
  advance(s,70000);
  assert.ok(project(s).commands.includes('!garnish herb'));
  assert.ok(ferry.tick(s,{now:70001}));
  assert.ok(!ferry.playerChoices(s,p).some(c=>c.cmd==='!garnish herb'));
  send(s,1,'!garnish herb');
  send(s,1,'!finish');
  advance(s,84001);
  assert.equal(s.seats.get(1).tips,2);
});

test('a delayed chat command and a 99-cook service give exactly one scaled crowd bonus',()=>{
  const {send,at,snapshot}=roomTrace(99,{live:true,anonymous:true,delay:5000});
  for(let i=1;i<=99;i++)send(i,'!cook egg',13000);
  for(let i=1;i<=99;i++)send(i,'!garnish herb',26000);
  for(let i=1;i<=99;i++)send(i,'!finish rice',39000);
  at(53000);
  const f=snapshot().scene.ferry;
  assert.equal(f.guest.fans,99);
  assert.equal(f.guest.goal,25);
  assert.equal(f.guest.reward,13);
  assert.equal(f.manifest.real,99);
  assert.equal(f.manifest.served,112);
  assert.equal(f.events.filter(e=>e.guestBonus).length,1);
  assert.ok(f.seats.every(h=>h.tips===2));
  assert.doesNotMatch(JSON.stringify(f),/private-|receipt-|Cook\d/);
});

test('the chat and private panel teach a legal guest order and keep cooldown advice safe',()=>{
  const s=kitchen(),p={key:'cook1'};
  assert.match(ferry.query(s,p,'!help'),/!garnish/);
  assert.match(ferry.stats(s,p).shared.Guest,/Gen.*fried rice.*herb/);
  assert.ok(ferry.playerChoices(s,p).some(x=>x.cmd==='!cook egg herb'));
  send(s,1,'!cook egg');
  assert.ok(ferry.playerChoices(s,p).some(x=>x.cmd==='!garnish herb'));
  advance(s,22000);
  const message=ferryBulletin(ferry.view(s).scene,null,new Set(['open']));
  assert.match(message.text,/Gen.*!garnish herb/);
  send(s,1,'!garnish herb');
  assert.equal(ferry.stats(s,p).personal.Garnish,'herb');
  assert.ok(!ferry.playerChoices(s,p).some(x=>x.cmd==='!garnish herb'));
  advance(s,109000);
  assert.ok(!ferry.playerChoices(s,p).some(x=>x.cmd.startsWith('!garnish')));
});
