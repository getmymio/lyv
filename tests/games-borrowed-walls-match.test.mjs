import assert from 'node:assert/strict';
import {test} from 'node:test';
import {court} from './helpers/borrowed-walls.mjs';
import {walls} from '../src/games/borrowed-walls.mjs';

test('one human can change the succession without buying votes',()=>{
  const {read,move,at,seat}=court();
  assert.equal(read().card.title,'Market Fair');
  assert.equal(read().card.site,'ford');
  move(1,'!ride ford',5000);
  at(42000);
  assert.equal(read().crowns.hart,1);
  assert.equal(read().totals.hart,2);
  assert.equal(read().chronicle[0].winner,'hart');
  assert.equal(seat(1).points,3);
  move(1,'!back fox',43000);
  assert.equal(seat(1).points,2);
});
test('an estate needs a sole leader and a split council gains no crown',()=>{
  const {read,move,at}=court(3);
  move(1,'!ride abbey');
  move(2,'!ride ford');
  move(3,'!ride keep');
  at(42000);
  assert.deepEqual(read().crowns,{hart:0,fox:0,boar:0});
  assert.equal(read().chronicle[0].winner,null);
  assert.deepEqual(read().totals,{hart:1,fox:1,boar:1});
});
test('each day presents a fresh decree and repeats exactly with a fixed seed',()=>{
  const decks=new Set();
  for(let seed=0;seed<21;seed++){
    const cuts=[court(1,()=>seed/21),court(1,()=>seed/21)];
    const deck=new Set();
    for(let day=1;day<=5;day++){
      const [a,b]=cuts.map(c=>c.read());
      assert.deepEqual(a,b);
      assert.equal(a.day,day);
      deck.add(a.card.id);
      for(const c of cuts)c.at(day*42000);
      assert.deepEqual(a.nextCard,day<5?cuts[0].read().card:null);
    }
    assert.equal(deck.size,5);
    decks.add([...deck].join(','));
  }
  assert.ok(decks.size>=12);
});
test('an unattended solo court cannot inherit the saddle on default orders',()=>{
  let losses=0;
  for(let i=0;i<40;i++){
    const {at,read}=court(1,()=>i/40);
    at(42000);
    const courtBid=read().bid;
    assert.equal(courtBid.strength,3);
    assert.notEqual(courtBid.house,'hart');
    at(210000);
    if(read().ending==='lost')losses++;
  }
  assert.ok(losses>=20,'At least half the unattended solo rounds should go to a rival.');
});
test('a returning rider cannot recover spent coins or reroll their seat',()=>{
  const {read,s,move,player,at}=court(4);
  move(1,'!bribe');
  const saved=walls.checkout(s,player(1));
  walls.leave(s,player(1).key);
  assert.equal(read().seats[0].parked,true);
  at(3000);
  walls.join(s,player(91),{returning:saved});
  assert.equal(read().seats.length,4);
  assert.equal(walls.publicNumber(s,player(91)),1);
  assert.equal(read().seats[0].coins,1);
  assert.equal(read().seats[0].bribed,true);
});
