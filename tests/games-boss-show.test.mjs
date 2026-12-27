import test from 'node:test';
import assert from 'node:assert/strict';
import {open,arrive,park,order,advance,direct,project,closed,entryError,seat} from '../src/games/boss-show.mjs';

function add(s,n,cmd='!cannon mid'){
  arrive(s,{key:String(n),label:'Guest '+n});
  assert.ok(!order(s,n,cmd).error);
}
const to=(s,t)=>advance(s,2000+t);

test('standing shots prime, land once and park after four unless renewed in flight',()=>{
  const s=open();
  add(s,1);
  advance(s,1999);
  assert.equal(project(s).loadInMs,1);
  advance(s,4999);
  assert.equal(s.bells.mid,0);
  advance(s,5000);
  assert.equal(s.bells.mid,1);
  assert.equal(s.seats.get(1).remaining,3);
  to(s,46001);
  assert.equal(s.seats.get(1).remaining,0);
  const renewed=structuredClone(s);
  order(renewed,1,'!again');
  to(renewed,48000);
  assert.equal(renewed.seats.get(1).remaining,4);
  to(s,90000);
  assert.equal(s.seats.get(1).active,false);
  assert.equal(s.seats.get(1).shots,4);
  order(s,1,'!spawn spring');
  to(s,108000);
  assert.equal(s.seats.get(1).shots,5);
  assert.equal(s.seats.get(1).launcher,'cannon');
});
test('all 99 roster sizes apply one clean unit exactly, every seat acts once',()=>{
  for(let n=1;n<=99;n++){
    const s=open();
    for(let i=1;i<=n;i++)add(s,i);
    to(s,14999);
    assert.ok(Math.abs(s.bells.mid-1)<1e-9);
    assert.ok([...s.seats.values()].every(p=>p.shots===1));
    assert.equal(s.flights.length,0);
  }
});
test('rapid join and exit preserve shot weights and original numbers',()=>{
  const s=open();
  add(s,1);
  to(s,1300);
  for(let i=2;i<=99;i++)add(s,i);
  assert.ok(closed(s));
  assert.equal(s.flights[0].N,1);
  to(s,15000);
  assert.equal(s.bells.mid,1);
  assert.equal(project(s).seats[1].nextAt,16000);
  to(s,16000);
  assert.equal(s.flights[0].N,99);
  for(let i=2;i<=99;i++)park(s,String(i));
  arrive(s,{key:'again',label:'Guest 3'},{returning:{n:3}});
  assert.equal(seat(s,'again').n,3);
  park(s,'again');
  to(s,30000);
  assert.ok(Math.abs(s.bells.mid-1-2/99)<1e-9);
  to(s,33000);
  assert.ok(Math.abs(s.bells.mid-2-2/99)<1e-9);
});
test('a new player cannot claim seat 100, pair blindly or join during finale',()=>{
  const s=open();
  for(const cmd of ['!again','!offer','!fire 1','!cancel','!notreal'])assert.ok(entryError(s,cmd));
  add(s,1);
  to(s,150000);
  assert.ok(closed(s));
  assert.ok(entryError(s,'!join'));
  park(s,'1');
  assert.equal(entryError(s,'!again',{n:1}),null);
  assert.ok(!project(s).seats[0].active);
});
test('abandoned load-in clears the staged guard and timer',()=>{
  const s=open();
  direct(s,'!catch high');
  direct(s,'!sweep low');
  direct(s,'!sweep mid');
  assert.equal(project(s).guard.sweep.zone,'mid');
  add(s,1);
  park(s,'1');
  advance(s,150000);
  assert.equal(project(s).guard.pending,null);
  assert.equal(project(s).guard.sweep,null);
  assert.equal(project(s).started,false);
  assert.equal(s.t,0);
});
test('a locked hook survives delayed changes while an earlier drop defeats it',()=>{
  for(const sentAt of [10000,12999,13000,13001,16500]){
    const s=open();
    add(s,1);
    to(s,4000);
    direct(s,'!catch high');
    to(s,9000);
    order(s,1,'!cannon high hook');
    to(s,sentAt);
    direct(s,'!return drop');
    to(s,16500);
    order(s,1,'!spawn fuse');
    to(s,18000);
    assert.equal(s.bells.high,sentAt<=13000?0:1.5);
    assert.equal(s.events.at(-1).body,'hook');
    assert.equal(s.seats.get(1).body,'fuse');
  }
});
test('delayed orders change only shots after arrival, sweep can be dodged with a sling',()=>{
  for(const latency of [0,2500,5000,8000]){
    const s=open();
    add(s,1);
    to(s,0);
    direct(s,'!sweep mid');
    to(s,2*latency+3000);
    order(s,1,'!sling mid');
    to(s,33000);
    assert.equal(s.events[1].applied,latency===8000 ? .5 : .75);
    assert.equal(s.events[2].launcher,'sling');
  }
});
test('a completed bell clears guard and sweep, redirects aim and replaces tickets',()=>{
  const s=open();
  add(s,1);
  to(s,31200);
  direct(s,'!sweep mid');
  direct(s,'!catch mid');
  to(s,33000);
  assert.equal(s.floor,'mid');
  assert.equal(project(s).seats[0].target,'low');
  assert.equal(project(s).guard.pending,null);
  assert.equal(project(s).guard.sweep,null);
  assert.ok(direct(s,'!sweep low').error);
  assert.ok(direct(s,'!catch mid').error);
  to(s,48000);
  assert.equal(s.bells.low,1.25);
  order(s,1,'!again');
  to(s,78000);
  assert.equal(s.floor,'low');
  order(s,1,'!sling high');
  to(s,93000);
  assert.equal(s.bells.high,1);
});
test('helmet bowl bonus waits for a sling, ring clipping never earns spare credit',()=>{
  const s=open();
  add(s,1,'!cannon high');
  to(s,33000);
  assert.equal(s.floor,'high');
  to(s,48000);
  assert.equal(s.bells.mid,1);
  order(s,1,'!sling mid');
  to(s,63000);
  assert.equal(s.bells.mid,2);
  to(s,93000);
  assert.equal(s.bells.mid,3);
  assert.equal(s.bells.low,0);
  assert.equal(s.seats.get(1).credit,6);
});
test('fine and coarse ticks produce identical wins, frozen postgame and no projected secrets',()=>{
  function play(step){
    const s=open();
    for(let i=1;i<=20;i++)add(s,i);
    for(let start=0;start<180000;start+=45000){
      for(let i=1;i<=20;i++)order(s,i,'!again');
      for(let t=start+step;t<start+45000;t+=step)to(s,t);
      to(s,start+45000);
    }
    assert.equal(s.ending,'won');
    assert.equal(advance(s,500000),null);
    assert.deepEqual(s.bells,{high:3,mid:3,low:3});
    assert.ok(Math.abs([...s.seats.values()].reduce((v,p)=>v+p.credit,0)-9)<1e-9);
    assert.ok(!JSON.stringify(project(s)).includes('"key"'));
    return project(s);
  }
  assert.deepEqual(play(45000),play(37));
});
test('last legal settlement has priority over timeout, empty parked room loses at buzzer',()=>{
  const s=open();
  add(s,1);
  to(s,179999);
  assert.equal(s.ending,null);
  const near=structuredClone(s);
  assert.equal(to(s,180000).end,'lost');
  near.bells={high:3,low:3,mid:2};
  near.flights.push({...near.events.at(-1),n:1,id:55,zone:'mid',value:1,N:1,at:178000,due:180000});
  assert.equal(to(near,180000).end,'won');
});
test('an earlier guard change is committed before clearing a bell even across a long tick',()=>{
  const s=open();
  add(s,1);
  direct(s,'!catch high');
  to(s,29000);
  direct(s,'!bat mid');
  const fine=structuredClone(s);
  to(fine,32000);
  to(fine,33000);
  to(s,33000);
  assert.equal(s.bells.mid,3);
  assert.equal(project(s).guard.mode,'open');
  assert.deepEqual(project(s),project(fine));
});
test('target changes and reversals remain stable across a full delayed crowd show',()=>{
  for(const size of [1,2,5,20,99]){
    function run(step){
      const s=open();
      for(let n=1;n<=size;n++)add(s,n);
      const viewers=['!cannon high hook','!sling low spring','!cannon mid fuse','!cannon low rubber'];
      const boss=['!catch high','!return drop','!bat mid','!sweep low','!stomp','!return cannon'];
      for(let at=0;at<180000&&!s.ending;at+=5000){
        direct(s,boss[at/5000%boss.length]);
        for(let n=1;n<=size;n++)if((n+at/5000)%3===0)
          order(s,n,viewers[(n+at/5000)%viewers.length]);
        for(let t=at+step;t<at+5000;t+=step)to(s,t);
        to(s,at+5000);
        assert.ok(s.flights.length<=17);
      }
      const a=project(s);
      assert.ok(a.ending);
      const sum=a.seats.reduce((v,p)=>v+p.credit,0);
      assert.ok(Math.abs(sum-a.bells.high-a.bells.mid-a.bells.low)<1e-9);
      assert.ok(a.events.length<=24);
      return a;
    }
    assert.deepEqual(run(5000),run(173));
  }
});
