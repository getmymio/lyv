import test from 'node:test';
import assert from 'node:assert/strict';
import {open,claim,park,advance,stop} from '../src/games/ferry-hungry-time.mjs';
import {issue,parseOrder} from '../src/games/ferry-hungry-orders.mjs';
import {settleDish} from '../src/games/ferry-hungry-service.mjs';

function crew(count){
  const s=open();
  for(let n=1;n<=count;n++)claim(s,'c'+n,0);
  return s;
}
function send(s,n,text){
  assert.equal(issue(s,n,parseOrder(text)).error,undefined,text);
}
function pantry(s,n,t,ingredient='egg'){
  advance(s,t);
  send(s,n,'!cook '+ingredient);
  advance(s,t+1000);
  send(s,n,'!finish');
}
const dishes=s=>s.events.filter(e=>e.kind==='dish');

test('a carried pantry at 14 s is provisional until the 20 s lock, a join at 18 s cancels it',()=>{
  const s=crew(1);
  advance(s,98000);
  send(s,1,'!cook egg');
  advance(s,110000);
  send(s,1,'!finish');
  advance(s,124000);
  assert.equal(s.manifest.real,1);
  assert.equal(s.manifest.boxes,0);
  const pair=structuredClone(s),late=structuredClone(s);
  claim(pair,'c2',128000);
  advance(pair,130000);
  assert.equal(pair.manifest.target,4);
  assert.equal(pair.manifest.served,1);
  claim(late,'c2',130000);
  assert.equal(late.manifest.served,2);
  assert.equal(late.manifest.target,2);
  assert.equal(late.manifest.solo,true);
  send(late,2,'!cook rice');
  assert.equal(late.manifest.solo,false);
  assert.equal(late.manifest.target,3);
  assert.equal(late.manifest.boxes,1);
  advance(s,130000);
  assert.equal(s.manifest.served,2);
  assert.equal(s.manifest.real,1);
  assert.equal(s.manifest.boxes,1);
  assert.equal(s.seats.get(1).dishes,1);
  advance(s,220000);
  assert.equal(s.history[1].success,false);
});

test('a solo rush special still doubles its tip after the box is gone, later workers disable the bonus',()=>{
  const s=crew(1);
  pantry(s,1,0);
  advance(s,22000);
  const late=structuredClone(s);
  send(s,1,'!rush egg');
  advance(s,23000);
  send(s,1,'!finish');
  advance(s,44000);
  assert.equal(s.manifest.boxes,1);
  assert.equal(s.seats.get(1).tips,3);
  claim(late,'c2',23000);
  send(late,2,'!rush egg');
  advance(late,24000);
  send(late,2,'!finish');
  advance(late,45000);
  assert.equal(late.manifest.boxes,1);
  assert.equal(late.seats.get(2).tips,1);
});

test('one box remains in a same-time tie and follows the earliest reservation',()=>{
  const s=crew(4);
  for(const n of [1,2,3,4])send(s,n,n%2?'!cook egg':'!cook rice');
  advance(s,8000);
  send(s,1,'!pass 2');
  advance(s,14000);
  assert.equal(s.manifest.boxes,1);
  send(s,1,'!cook egg');
  send(s,2,'!cook rice');
  advance(s,22000);
  send(s,3,'!pass 4');
  send(s,1,'!pass 2B');
  advance(s,28000);
  assert.deepEqual(dishes(s).map(e=>[e.cooks,e.box]),[[[1,2],true],[[3,4],true],[[1,2],false]]);
  assert.equal(s.manifest.real,6);
  assert.equal(s.manifest.served,8);
  assert.equal(s.manifest.stock,2);
  assert.deepEqual([...s.seats.values()].map(h=>h.tips),[2,2,1,1]);
});

test('at midpoint relieve only quiet cooks without a batch and preserve demand for workers who left',()=>{
  const s=crew(20);
  advance(s,20000);
  assert.equal(s.manifest.target,40);
  assert.equal(s.manifest.gold,45);
  assert.equal(s.manifest.stock,10);
  const quiet=structuredClone(s);
  advance(quiet,55000);
  assert.equal(quiet.manifest.target,2);
  assert.equal(quiet.manifest.full.size,0);
  assert.equal(quiet.manifest.stock,10);
  for(let n=1;n<=20;n++)send(s,n,'!cook egg');
  advance(s,21000);
  for(let n=1;n<=20;n++)send(s,n,'!finish');
  advance(s,28000);
  park(s,'c3');
  advance(s,55000);
  assert.equal(s.manifest.target,40);
  assert.equal(s.manifest.served,20);
  assert.equal(s.seats.get(3).tips,1);
  advance(s,110000);
  assert.equal(s.manifest.full.size,0);
  const active=claim(s,'back',111000,3);
  send(s,5,'!cook egg');
  assert.deepEqual([...s.manifest.full],[3,5]);
  assert.equal(active.dishes,1);
});

test('a 98-cook surge after lock adds one place per worker only until midpoint',()=>{
  const s=crew(1);
  send(s,1,'!cook egg');
  for(let n=2;n<=99;n++)claim(s,'c'+n,21000);
  assert.equal(s.manifest.target,2);
  const late=structuredClone(s);
  for(let n=2;n<=99;n++)send(s,n,'!cook rice');
  assert.equal(s.manifest.target,100);
  assert.equal(s.manifest.gold,113);
  assert.equal(s.manifest.stock,1);
  assert.equal(s.manifest.late.size,98);
  send(late,2,'!cook rice');
  advance(late,55000);
  send(late,3,'!cook rice');
  assert.equal(late.manifest.target,3);
  assert.deepEqual([...late.manifest.late],[2]);
});

test('a parked carryover cannot inflate the next boat, returning work counts once',()=>{
  const s=crew(2);
  advance(s,97000);
  send(s,1,'!cook rice');
  send(s,2,'!cook egg');
  park(s,'c2');
  advance(s,110000);
  assert.deepEqual([...s.manifest.full],[1]);
  const early=structuredClone(s);
  claim(early,'back',115000,2);
  send(early,2,'!pass 1');
  advance(early,130000);
  assert.equal(early.manifest.target,4);
  claim(s,'back',131000,2);
  assert.equal(s.manifest.target,2);
  send(s,2,'!pass 1');
  assert.equal(s.manifest.target,3);
  park(s,'back');
  advance(s,165000);
  assert.equal(s.manifest.target,3);
  assert.equal(s.manifest.real,2);
  assert.equal(s.seats.get(2).tips,1);
  assert.deepEqual([...s.seats.get(1).partners],[2]);
});

test('the delayed 20-cook rescue feeds passenger 37, honours the rescuer and leaves one box',()=>{
  const s=crew(20);
  for(let n=1;n<=18;n++)send(s,n,n%2?'!cook egg':'!cook rice');
  advance(s,1000);
  for(let n=1;n<=18;n+=2)send(s,n,'!pass '+(n+1));
  advance(s,14000);
  const extra=[1,2,3,4,5,6,19,20];
  for(const n of extra)send(s,n,'!cook rice');
  advance(s,15000);
  for(const n of extra)send(s,n,'!finish');
  advance(s,52000);
  send(s,12,'!rush noodles');
  advance(s,60000);
  send(s,17,'!cook egg');
  send(s,8,'!cook rice');
  advance(s,68000);
  assert.equal(s.manifest.served,35);
  assert.equal(s.manifest.target,40);
  assert.equal(s.seats.get(12).pan.burnAt,92000);
  advance(s,81000);
  send(s,17,'!pass 12');
  assert.equal([...s.bookings.values()][0].dueAt,87000);
  advance(s,87000);
  const receipt=dishes(s).at(-1);
  assert.deepEqual(receipt.rescues,[17]);
  assert.equal(receipt.spare,5000);
  assert.equal(s.manifest.served,37);
  assert.equal(s.manifest.stock-s.manifest.boxes,1);
  assert.equal(s.seats.get(17).rescues,1);
  assert.equal(s.seats.get(12).tips,3);
  assert.equal(s.seats.get(12).scorches,0);
  assert.equal(s.seats.get(8).pan.phase,'open');
  advance(s,330000);
  assert.deepEqual(s.ending.honours.rescues,[17]);
  assert.deepEqual(s.ending.honours.partners,[12,17]);
});

test('both contributors earn a rescue at burn equality, tied honours include both even if shuttered',()=>{
  const s=crew(2);
  send(s,1,'!rush rice');
  send(s,2,'!rush egg');
  advance(s,34000);
  send(s,1,'!pass 2');
  advance(s,40000);
  assert.deepEqual(dishes(s)[0].rescues,[1,2]);
  assert.equal(dishes(s)[0].spare,0);
  for(const t of [110000,220000]){
    advance(s,t);
    send(s,1,'!rush rice');
  }
  advance(s,330000);
  assert.equal(s.seats.get(1).eliminated,true);
  assert.deepEqual(s.ending.honours,{tips:[1,2],rescues:[1,2],partners:[1,2]});
});

test('landing exactly at the first departure pays breakfast, the next command starts lunch',()=>{
  const s=crew(2);
  advance(s,96000);
  send(s,1,'!cook egg');
  send(s,2,'!cook rice');
  advance(s,104000);
  send(s,1,'!pass 2');
  advance(s,110000);
  assert.equal(s.history[0].served,3);
  assert.equal(s.history[0].boxes,1);
  assert.equal(s.manifest.served,0);
  assert.equal(dishes(s)[0].boat,1);
  send(s,1,'!cook egg');
  assert.equal(s.seats.get(1).pan.readyAt,118000);
});

test('a long advance matches 100 ms ticks over every schedule boundary and freezes the terminal result',()=>{
  const s=crew(4);
  send(s,1,'!cook egg');
  send(s,2,'!cook rice');
  send(s,3,'!rush egg');
  send(s,4,'!cook egg hold');
  advance(s,1000);
  send(s,1,'!pass 2');
  send(s,4,'!finish');
  const steps=structuredClone(s);
  for(let t=1100;t<=330000;t+=100)advance(steps,t);
  const result=advance(s,330000);
  assert.deepEqual(s,steps);
  assert.equal(result.win,false);
  assert.equal(s.history.length,3);
  assert.ok(s.events.every((e,i)=>i===0||e.id>s.events[i-1].id));
  assert.equal(advance(s,999999),null);
  assert.deepEqual(s,steps);
});

test('victory requires a fed last boat and one earlier boat, every failed opening still allows personal credit',()=>{
  for(const outcomes of [[true,false,true],[false,true,true],[true,true,false],[false,false,true]]){
    const s=crew(1);
    for(let i=0;i<3;i++){
      advance(s,110000*i);
      assert.equal(s.ending,null);
      if(!outcomes[i])continue;
      pantry(s,1,110000*i);
      pantry(s,1,110000*i+23000);
    }
    const result=advance(s,330000);
    assert.deepEqual(s.history.map(m=>m.success),outcomes);
    assert.equal(result.win,outcomes[2]&&(outcomes[0]||outcomes[1]));
    assert.equal(result.perfect,false);
    assert.deepEqual(result.honours,{tips:[1],rescues:[],partners:[]});
  }
});

test('every size from 1 to 99 can feed all three boats with delayed pantry orders',()=>{
  for(let count=1;count<=99;count++){
    const s=crew(count);
    for(const boat of [0,110000,220000]){
      for(const start of [boat+13000,boat+61000]){
        advance(s,start);
        for(let n=1;n<=count;n++)send(s,n,'!cook rice');
        advance(s,start+21000);
        for(let n=1;n<=count;n++)send(s,n,'!finish');
      }
    }
    const result=advance(s,330000);
    assert.equal(result.perfect,true);
    assert.equal(result.gold,count===1?2:0);
    for(const m of s.history){
      assert.equal(m.real,count*2);
      assert.equal(m.real,m.pantries+2*m.pairs);
      assert.equal(m.target,count*2);
      assert.equal(m.success,true);
    }
  }
});

test('a host stop cancels flights without victory or honours and a new shift clears every credit',()=>{
  const s=crew(1);
  pantry(s,1,0);
  pantry(s,1,23000);
  advance(s,32000);
  assert.equal(s.bookings.size,1);
  const result=stop(s);
  assert.equal(result.reason,'stopped');
  assert.equal(result.win,false);
  assert.deepEqual(result.honours,{tips:[],rescues:[],partners:[]});
  assert.equal(s.bookings.size,0);
  advance(s,330000);
  assert.equal(s.seats.get(1).tips,1);
  const fresh=crew(1);
  assert.equal(fresh.seats.get(1).tips,0);
  assert.equal(fresh.manifest.served,0);
});

test('only the due booking can deliver and the ledger cannot pay a repeated delivery',()=>{
  const s=crew(1);
  pantry(s,1,0);
  advance(s,8000);
  const booking=[...s.bookings.values()][0];
  settleDish(s,booking);
  assert.equal(s.manifest.real,0);
  advance(s,22000);
  settleDish(s,booking);
  assert.equal(s.manifest.real,1);
  assert.equal(s.seats.get(1).tips,1);
  assert.equal(dishes(s).length,1);
});
