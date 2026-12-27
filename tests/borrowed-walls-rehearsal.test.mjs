import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roomTrace} from './helpers/borrowed-walls.mjs';

test('five seconds each way leaves time for a ride, bribe and hostile audit',()=>{
  for(const count of [1,2,20,99]){
    const {send,at,read,snapshot}=roomTrace(count,{live:true,delay:5000});
    send(1,'!ride ford',10000);
    send(1,'!bribe',20000);
    if(count>1){
      send(2,'!ride ford',30000);
      send(2,'!expose',35000);
    }
    at(42000);
    assert.equal(read().chronicle[0].day,1);
    assert.equal(read().seats[0].coins,1);
    assert.equal(snapshot().turn,count>1?4:2);
    assert.equal(read().seats.length,count);
    at(210000);
    assert.equal(snapshot().phase,'ended');
  }
});

test('crowd orders pass through ordinary immediate chat without waiting on a ballot',()=>{
  const {room,snapshot,at,read}=roomTrace(0);
  const run=action=>room.control({action,turn:snapshot().turn,size:99});
  run('crowd');
  at(3000);
  run('crowd');
  at(10000);
  run('interact');
  assert.ok(snapshot().turn>=99);
  assert.equal(read().seats.length,99);
  assert.equal(snapshot().votes,0);
  assert.ok(read().events.length<=128);
});
