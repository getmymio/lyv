import test from 'node:test';
import assert from 'node:assert/strict';
import {openLedger,enrol,settleBell,standings} from '../src/games/cork-ledger.mjs';
import {cards} from '../src/games/cork-rules.mjs';

// The design's seven exact reference policies. Seat 1, offset 0 gets
// commissions at services 1 and 6. Each path has equal probability.
const policies=[
  ['licensed only',0,0,[100,0,0]],
  ['four standard',4,0,[100,19.75,0]],
  ['six standard',6,0,[98.22,68.04,35.12]],
  ['eight standard',8,0,[91.21,74.14,46.82]],
  ['four of each',4,4,[64.64,64.64,35.36]],
  ['ten standard',10,0,[78.69,55.93,29.91]],
  ['five of each',5,5,[36.85,36.85,36.85]],
];

test('solo odds match the paper balance across all 59,049 assignment sequences per policy',()=>{
  const paths=59049;
  for(const [name,standard,bold,want] of policies){
    let risks=0;
    const sales=cards.map(c=>{
      if((standard+bold<10&&(c.id===1||c.id===6))||risks>=standard+bold)return {recipe:[c.standard],route:'guild'};
      if(++risks<=standard)return {recipe:[c.standard],route:'back'};
      return {recipe:c.bold,route:c.id>5?'blend':'back'};
    });
    const outcomes=[0,0,0];
    for(let seed=0;seed<paths;seed++){
      const l=openLedger({round:'balance',offset:0}),m=enrol(l,1);
      let digits=seed;
      for(let service=1;!l.done;service++){
        const assignment=service===1?null:digits%3;
        if(service>1)digits=Math.floor(digits/3);
        const intervention=m.warning?(m.pearl?{kind:'mend',target:1}:m.slips?{kind:'recall'}:null):null;
        const orders=new Map([[1,{sale:sales[service-1],intervention}]]);
        settleBell(l,{service,orders,assignment});
      }
      if(!m.closed)outcomes[0]++;
      const result=standings(l);
      if(result.end==='won')outcomes[1]++;
      if(result.ending==='Master')outcomes[2]++;
    }
    for(let i=0;i<3;i++)assert.ok(Math.abs(outcomes[i]*100/paths-want[i])<0.01,name+' · '+i+' · '+outcomes);
  }
});
