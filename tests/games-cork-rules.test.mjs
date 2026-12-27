import test from 'node:test';
import assert from 'node:assert/strict';
import {cards,stamps,quote,parseOrder} from '../src/games/cork-rules.mjs';

test('all guest cards price the two risks and accept only the listed licensed doses',()=>{
  assert.equal(cards.length,10);
  for(const {id,standard,bold,jobs,guest} of cards){
    assert.equal(jobs.length,3);
    assert.equal(guest,cards[(id+4)%10].guest);
    assert.deepEqual(quote(id,[standard],'guild',false),{price:4,risks:[]});
    assert.deepEqual(quote(id,[standard],'guild',true),{price:6,risks:[]});
    assert.deepEqual(quote(id,[standard],'back',true),{price:7,risks:[0]});
    assert.deepEqual(quote(id,bold,id>5?'blend':'back',false),{price:9,risks:[1,2]});
    assert.equal(quote(id,bold,'guild',false)?.price??null,id<=5?4:null);
  }
  assert.equal(quote(6,['hush','hush'],'blend',false),null);
  assert.deepEqual(quote(6,['ember','hush'],'blend',false),{price:9,risks:[1,2]});
  assert.deepEqual(quote(1,['veil'],'back',false),{price:9,risks:[1,2]});
});

test('each set of 25 stalls covers every commission pairing',()=>{
  assert.deepEqual(stamps(1,0),[1,6]);
  for(let offset=0;offset<25;offset++){
    const pairs=new Set();
    for(let n=1;n<=99;n++){
      const [a,b]=stamps(n,offset);
      assert.ok(a>=1&&a<=5&&b>=6&&b<=10);
      pairs.add([a,b].join());
    }
    assert.equal(pairs.size,25);
  }
});

test('ticket grammar fails closed across the 10s guard and expansion boundaries',()=>{
  const order=(text,service=3,elapsedMs=9999,campaign='europe')=>parseOrder(text,{service,ticket:40+service,elapsedMs,campaign});
  assert.equal(order(' !brew   HUSH ',1).route,'guild');
  assert.equal(order('!brew ember',2),null);
  assert.equal(order('!brew ember',2,10000).ticket,42);
  assert.equal(order('!brew ember 42',2).ticket,42);
  assert.equal(order('!mend 08 43').target,8);
  for(const text of ['!mend 8 42','!mend 0 43','!mend 100 43','!mend -1 43','!mend 1e1 43',
    '!brew veil 43 extra','!brew veil back','!recall','!mend 1','!brew hush 043x','!cancel +43'])assert.equal(order(text),null,text);
  assert.equal(order('!blend hush ember 46',6).route,'blend');
  for(const text of ['!blend hush ember cert 46','!filter upper 46'])assert.equal(order(text,6),null);
  assert.equal(order('!brew veil back cert 45',5,0,'undermine'),null);
  assert.equal(order('!brew veil cert 46',6,0,'undermine'),null);
  assert.equal(order('!blend ember hush cert 46',6,0,'undermine').cert,true);
  assert.equal(order('!filter lower 46',6,0,'zaun').route,'lower');
  assert.equal(order('!filter lower 47',7,0,'zaun'),null);
  assert.equal(order('!brew hush 51',11),null);
});
