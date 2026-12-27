import {test} from 'node:test';
import assert from 'node:assert/strict';
import {issue,parseOrder,quote,totals} from '../src/games/borrowed-walls-orders.mjs';
import {park,claim} from '../src/games/borrowed-walls-time.mjs';
import {trace} from './helpers/borrowed-walls.mjs';

function refused(s,n,text){
  const before=structuredClone(s),order=parseOrder(text);
  assert.equal(quote(s,n,order).ok,false);
  assert.ok(issue(s,n,order).error);
  assert.deepEqual(s,before);
}

test('Only exact incident codes, trades and numbered households parse',()=>{
  assert.equal(parseOrder('  !WaTCH   g2 ').canonical,'!watch G2');
  assert.equal(parseOrder('!host 08').canonical,parseOrder('!HOST 8').canonical);
  for(const cmd of ['!mend 17','!strip g','!watch G6','!host 0','!host 100','!make chains','!watch 17','!host Pat','!make','strip G2'])assert.equal(parseOrder(cmd),null);
});

test('Two slots, no craft reset exploit, no credit for blocked or parked time',()=>{
  const {at,s,house,send}=trace(),h=house(1);
  at(11999);
  assert.equal(h.shelf.length,0);
  refused(s,1,'!make chain');
  at(12000);
  assert.equal(h.shelf.length,1);
  send(1,'!make bread');
  send(1,'!make chain',14000);
  at(35999);
  assert.equal(h.shelf.length,1);
  at(36000);
  assert.equal(h.shelf.length,2);
  at(56000);
  assert.equal(h.workMs,36000);
  send(1,'!make stakes');
  park(s,'1');
  claim(s,'reconnected',63000,1);
  at(74999);
  assert.deepEqual(h.shelf.map(x=>x.good),['chain','chain']);
  at(75000);
  assert.deepEqual(h.shelf.map(x=>x.good),['chain','stakes']);
  at(110000);
  assert.equal(h.workMs,48000);
  const b=trace();
  b.send(1,'!make bread',12000);
  b.at(24000);
  assert.deepEqual(b.house(1).shelf.map(x=>x.good),['chain','bread']);
});

test('Last legal cart uses receipt time. Closed orders are side effect free',()=>{
  for(const t of [94999,95000,117000,117001]){
    const {s,at,send}=trace(20);
    at(t);
    for(const cmd of ['!strip G1','!strip B2','!strip G3','!strip G','!strip G2 17'])refused(s,1,cmd);
    if(t===95000||t===117000)send(1,'!strip G2');
    else refused(s,1,'!strip G2');
  }
});

test('One gap, two carts. Travellers reserve immediately in either receipt order',()=>{
  for(const [first,second] of [[17,19],[19,17]]){
    const {s,send,house,at}=trace(20);
    for(const n of [2,3,5,6,8])send(n,'!watch G2',96000);
    send(first,'!strip G2',110000);
    refused(s,second,'!strip G2');
    assert.equal(house(second).roof,'intact');
    assert.equal(totals(s,'G2').committed,8);
    assert.equal(totals(s,'G2').arrived,5);
    at(118000);
    assert.equal(totals(s,'G2').arrived,8);
  }
});

test('Change ends the early bargain and releases only a successful redirect',()=>{
  const {s,send,at,house}=trace(20);
  const h=house(1);
  h.favour=17;
  send(1,'!watch G2',78000);
  assert.equal(h.dispatch.early,true);
  assert.equal(h.dispatch.strength,3);
  refused(s,1,'!watch G2');
  send(1,'!watch M2',88000);
  assert.equal(h.dispatch.early,false);
  assert.equal(h.dispatch.watchStart,78000);
  assert.equal(h.dispatch.favour,17);
  assert.equal(h.dispatch.dueAt,96000);
  assert.equal(totals(s,'G2').committed,0);
  for(const n of [4,7,10,13])send(n,'!watch G2',90000);
  at(95000);
  refused(s,1,'!watch G2');
  refused(s,1,'!strip G2');
  send(1,'!strip M2');
  assert.equal(h.favour,null);
  assert.equal(h.dispatch.strength,3);
  assert.equal(h.shelf.length,2);
  refused(s,1,'!watch G2');
});

test('A roof must improve the watch and cover a real gap excluding its own guard',()=>{
  const {s,send,house,at}=trace(20);
  house(1).favour=17;
  for(const n of [1,2,3,5,6,8])send(n,'!watch G2',80000);
  at(95000);
  refused(s,1,'!strip G2');
  refused(s,2,'!strip G2');
  send(1,'!watch M2');
  send(2,'!strip G2');
  assert.equal(totals(s,'G2').committed,7);
  refused(s,10,'!strip G2');
});
