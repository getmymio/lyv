import {test} from 'node:test';
import assert from 'node:assert/strict';
import {openShift,employ,advance,project,assign,advice} from '../src/games/aisle-shift.mjs';
import {parseOrder} from '../src/games/aisle-rules.mjs';
import {aisle} from '../src/games/aisle.mjs';

test('the public strip keeps finding your apron and help accessible while the shift changes',()=>{
  const s=openShift({seed:27});
  for(const t of [0,5000,32000,120000,315000]){
    if(t===5000)employ(s,1);
    advance(s,t);
    const {commands,closed}=project(s);
    assert.ok(commands.includes('!me')&&commands.includes('!help'));
    assert.equal(commands.includes('!join'),!closed);
    if(advice(s))assert.ok(commands.includes(advice(s)));
    assert.equal(new Set(commands).size,commands.length);
  }
  for(const cmd of ['!perk','!deal','!dock','!stock','!me','!lift','!cover'])assert.ok(aisle.view(s).help.includes(cmd));
});

test('small, typical and packed crews can contribute and close under delayed orders',()=>{
  for(const n of [1,2,6,7,8,20,50,97,98,99]){
    const s=openShift({seed:27+n});
    for(let i=1;i<=n;i++)employ(s,i);
    for(let j=0;j<360;j++){
      if(j===5)assign(s,1,parseOrder('!till 2 express'));
      if(j%30===15)for(let i=1;i<=n;i++)assign(s,i,parseOrder('!cover'));
      if(j%10===4&&advice(s))assign(s,1,parseOrder(advice(s)));
      advance(s,(j+1)*1000);
    }
    const {receipt:b,workers,winners,ending}=project(s);
    assert.equal(workers.length,n);
    assert.ok(b.won,n+' crew, '+ending);
    assert.equal(winners.length,n);
    assert.equal(new Set(winners).size,n);
    assert.equal(b.sold,s.book.units.filter(u=>u.where==='sold').length);
    assert.ok(b.sold<=b.requested);
  }
});
