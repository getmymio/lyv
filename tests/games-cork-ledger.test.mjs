import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,enrol,settleBell,standings} from '../src/games/cork-ledger.mjs';

function night(size,campaign='europe'){
  const ledger=openLedger({round:'A',offset:0,campaign});
  const stalls=Array.from({length:size},(_,i)=>enrol(ledger,i+1));
  const bell=(orders=[],assignment=0)=>settleBell(ledger,{service:ledger.bell+1,assignment,orders:new Map(orders)});
  return {ledger,stalls,bell};
}
const sell=(n,herb='hush',route='back',cert=false)=>[n,{sale:{recipe:herb.split(' '),route,cert}}];
const help=(n,target)=>[n,{intervention:{kind:'mend',target}}];
const recall=n=>[n,{intervention:{kind:'recall'}}];

test('the courier’s debt has one recipient, one pearl and a preserved recall',()=>{
  const {ledger,stalls,bell}=night(17);
  bell([sell(17)]);
  assert.equal(stalls[16].silver,7);
  assert.equal(bell()[0].kind,'warning');
  const [event]=bell([recall(17),help(8,17)]);
  assert.equal(event.helper,8);
  assert.equal(stalls[16].silver,5);
  assert.equal(stalls[7].silver,2);
  assert.equal(stalls[16].slips,2);
  assert.equal(stalls[7].pearl,0);
  const copy=structuredClone(ledger);
  settleBell(ledger,{service:3,assignment:0,orders:new Map([recall(17)])});
  assert.deepEqual(ledger,copy);
});

test('a stale order cannot suppress another stall’s payout or leave settlement half applied',()=>{
  const {bell,stalls}=night(2);
  const stale=sell(1);
  stale[1].sale.ticket=40;
  bell([stale,sell(2)]);
  assert.deepEqual(stalls.map(m=>m.silver),[0,7]);
  bell();
  const bad=help(1,2);
  bad[1].intervention.ticket=42;
  bell([bad,recall(2)]);
  assert.deepEqual(stalls.map(m=>m.silver),[0,2]);
});

test('solo endings apply to the exact final balance, and apprentice is a loss',()=>{
  for(const [silver,ending,end] of [[54,'Apprentice','lost'],[55,'Royal warrant','won'],[60,'Master','won']]){
    const {ledger,stalls,bell}=night(1);
    bell([sell(1,'hush','guild')]);
    for(let i=2;i<=11;i++)bell();
    stalls[0].silver=silver;
    assert.deepEqual(standings(ledger),{score:silver,ending,end,winningSeats:end==='won'?[1]:[]});
  }
});

test('98 reversed offers pay the same cyclic helper and a recipient cannot be mended twice',()=>{
  for(const reverse of [true,false]){
    const {stalls,bell}=night(99);
    bell([sell(17)]);bell([sell(17,'ember')]);
    const offers=stalls.filter(m=>m.n!==17).map(m=>help(m.n,17));
    bell(reverse?offers.reverse():offers);
    assert.equal(stalls[2].silver,2);
    assert.equal(stalls.reduce((sum,m)=>sum+m.silver,0),14);
    bell(offers);
    assert.equal(stalls[16].citations,1);
    assert.equal(stalls.reduce((sum,m)=>sum+m.pearl,0),98);
  }
});

test('reciprocal offers settle together, then shutters precede sales',()=>{
  const {ledger,stalls,bell}=night(2);
  bell([sell(1),sell(2)]);bell([sell(1,'ember')]);
  bell([help(1,2),help(2,1)],0);
  assert.deepEqual(stalls.map(m=>[m.silver,m.pearl,m.fees]),[[14,0,2],[7,0,2]]);
  bell([sell(1)]);bell([sell(1,'veil')]);bell([sell(1,'veil')]);
  assert.equal(stalls[0].closed,true);
  assert.equal(stalls[0].receipts.length,4);
  assert.equal(stalls[0].receipts.at(-1).status,'void');
  assert.equal(standings(ledger).end,null);
});

test('only a connected licensed seller wins, same ranks share and last claim precedes crown',()=>{
  const {ledger,stalls,bell}=night(3);
  for(let i=0;i<9;i++)bell();
  bell([sell(1,'ember'),sell(2,'ember')]);bell();
  assert.equal(standings(ledger).end,null);
  bell();
  assert.deepEqual(standings(ledger).winningSeats,[1,2]);
  assert.deepEqual(stalls.map(m=>m.silver),[2,2,0]);
  const empty=night(1);
  for(let i=0;i<11;i++)empty.bell();
  assert.deepEqual(standings(empty.ledger).winningSeats,[]);
});

test('inspection nets seven once and lower station absorbs just one impending warning',()=>{
  const a=night(1,'undermine');
  for(let i=0;i<5;i++)a.bell();
  a.bell([sell(1,'ember hush','blend',true)]);
  a.bell([sell(1,'ember','back',true)],1);
  assert.equal(a.stalls[0].silver,7);
  assert.equal(a.stalls[0].warning,null);
  assert.equal(a.stalls[0].cert,false);
  const b=night(2,'zaun');
  for(let i=0;i<4;i++)b.bell();
  b.bell([sell(1,'veil')]);
  b.bell([sell(1,'','lower'),sell(2,'','upper')]);
  assert.deepEqual(b.stalls.map(m=>m.silver),[11,7]);
  assert.equal(b.stalls[0].warning,null);
  assert.equal(b.stalls[0].pearl,1);
  b.bell([sell(1,'ember')]);b.bell();
  assert.ok(b.stalls[0].warning);
});
