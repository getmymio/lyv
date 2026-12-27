import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOrder, batchSize} from '../src/games/aisle-rules.mjs';
import {pickBasket, updateGate, routeAt} from '../src/games/aisle-traffic.mjs';
import {openLedger, addLot, move, sell, receipt} from '../src/games/aisle-ledger.mjs';

test('orders reject incomplete addresses, prices and accidental abandonment',()=>{
  for(const text of ['!dock B check','!lift c cold','!stock 4 long','!till 2 express','!trace A','!verify K7','!drop R42'])
    assert.ok(parseOrder(text),text);
  for(const text of ['!till 4','!drop','!drop 41','!watch 2','!deal 4 all','!stock 4 long extra','!verify Alex','!lift 1'])
    assert.equal(parseOrder(text),null,text);
});
test('forecast scales including compact crews and 99 to 1 departures',()=>{
  function count(n,drop=false){
    const s={carry:5};
    return 1+Array.from({length:12},(_,i)=>batchSize(s,drop&&i>=6?1:n,i+1)).reduce((a,b)=>a+b,0);
  }
  for(let n=1;n<=99;n++)assert.equal(count(n),1+2*Math.max(2,n));
  assert.equal(count(99,true),102);
});
test('third sale at the waiting boundary wins but one millisecond late forces the detour',()=>{
  const cage={depart:0};
  assert.equal(routeAt(cage,false,0).arrival,7000);
  assert.equal(routeAt(cage,true,5999),null);
  assert.equal(routeAt(cage,false,6000).arrival,13000);
  assert.equal(routeAt(cage,false,6001).arrival,23000);
  assert.equal(routeAt({...cage,long:true},true,0).arrival,17000);
  assert.equal(routeAt(cage,true,6000).arrival,23000);
  assert.equal(updateGate(false,5),true);
  assert.equal(updateGate(true,3),true);
  assert.equal(updateGate(true,2),false);
  const lane={served:3,queue:[{qty:1},{qty:3}]};
  assert.equal(pickBasket(lane,'express').qty,3);
});
test('one solo receipt values six packs once, including markdown and salvage',()=>{
  const book=openLedger();
  const units=Array.from({length:5},(_,i)=>addLot(book,i,4)).flat();
  for(const u of units.slice(0,25)){
    move(u,'dock','basket');
    assert.equal(sell(book,u,u.id<23?300:200),true);
    assert.equal(sell(book,u,300),false);
  }
  for(const u of units.slice(-3))move(u,'dock','waste');
  book.laneMs=360000;
  const close=receipt(book,0,1);
  assert.equal(close.sold,25);
  assert.equal(close.profit,540);
  assert.equal(close.required,23);
  assert.ok(close.won);
  assert.equal(receipt(book,1,1).won,false);
  assert.deepEqual(receipt(book,0,1),close);
});
