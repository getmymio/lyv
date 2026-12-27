// Independent pencil-and-paper examples, executable with Node 22+. No Lyv imports.
// Deliberately conservative: no terrain, imports, dividends or kiln discounts.
import assert from 'node:assert/strict';

const wards = n => Array.from({length:Math.min(9, Math.ceil(n/10))}, (_,i) =>
  Math.min(10, n-10*i) + Number(n>90+i));
const served = (homes, capacity) => Math.max(0,Math.min(homes,...capacity));
const grant = t => 2 + Math.min(11,Math.floor(t/30));

// Supply one extra occupied floor per owner. Cycle food, power and access.
// A tiny ward can use one municipal output per vacant specialist position.
// Stress the weakest service with the one-unit night load.
function ward(n){
  const workers=[0,0,0], annexes=[0,0,0];
  for(let i=0;i<n;i++) workers[i%3]++;
  for(let i=n;i<3;i++) annexes[i]++;
  const capacity = workers.map((k,i)=>3*(k+annexes[i]));
  const peak = capacity.indexOf(Math.min(...capacity));
  capacity[peak]--;
  const initial = served(n, capacity);
  let upgrades=0;
  const used=workers.map(()=>0);
  while (served(n,capacity)<n){
    const i=capacity.indexOf(Math.min(...capacity));
    assert.ok(used[i]<workers[i], 'No duplicate upgrades or upgraded civic annex');
    used[i]++; upgrades++; capacity[i]+=3;
  }
  return {initial, upgrades, final:served(n,capacity), track:Math.ceil(n/3)};
}

const rows=[];
for(let n=1;n<=99;n++){
  const sizes=wards(n);
  assert.equal(sizes.reduce((a,b)=>a+b),n);
  assert.ok(sizes.every(s=>s>0 && s<=11));
  const data=sizes.map(ward), sum=k=>data.reduce((v,w)=>v+w[k],0);
  assert.equal(sum('final'),n);
  assert.ok(sum('track')<=n);
  rows.push([n,sizes.join('+'),n+sum('initial'),sum('upgrades'),n+sum('final'),sum('track')]);
}
console.log('Owners | wards | lit before refits | upgrades | lit after | spans');
for(const row of rows.filter(([n])=>[1,2,3,4,5,11,20,50,90,99].includes(n))) console.log(row.join(' | '));

// Solo gold. A1 specializes in the announced load in each of the three maps.
// Account for the actual wallet cap and dividends from the completed loft.
for(let seed=0;seed<3;seed++) for(const lag of [0,5,10]){
  let wallet=2, paidThrough=0, free=0;
  for(const [sent,cost,duration] of [[0,2,10],[60,2,15],[120,2,15],[180,3,15],[240,3,15],[270,2,15]]){
    const t=sent+lag;
    for(let due=paidThrough+30;due<=t;due+=30){
      wallet=Math.min(8,wallet+1+Number(due%90===0 && due>=60+lag+15));
      paidThrough=due;
    }
    assert.ok(free<=t && wallet>=cost);
    wallet-=cost;
    free=t+duration;
  }
  const capacity=[3,3,3]; capacity[seed]=6+1-1;
  assert.ok(free<=300 && served(3,capacity)===3);
}
console.log('PASS: solo gold budget and peak headroom, all three sites and receipt delays.');

// The same owner can pay for all four jobs under five seconds each way.
// Times are game seconds on receipt. A 15 s job fits between receipts.
for(const lag of [0,5,10]){
  let paid=0, free=0;
  for(const [sent,cost] of [[0,2],[60,2],[150,3],[210,2]]){
    const at=sent+lag;
    assert.ok(at>=free && grant(at)-paid>=cost);
    paid+=cost;
    free=at+15;
  }
  assert.ok(free<=240);
}

// A 10-block ward with ten upper floors, plus its fully supplied neighbour.
// Three favoured sites supply one extra each. One neutral mill and a kiln switch.
function townCapacity(lots) {
  return ['B','P','A'].map((kind,i)=>{
    const count=lots.filter(k=>k===kind).length;
    return 3*count+Number(lots.some((k,lot)=>k===kind && lot%3===i));
  });
}
const plots=[...'BPABPABKAK'];
const neighbour=plots.with(7,'P');
assert.deepEqual(townCapacity(neighbour),[10,10,10]);
const switched=plots.with(3,'P');
const stages=[plots,switched,switched.with(7,'B')].map(townCapacity);
assert.deepEqual(stages,[[10,7,10],[7,10,10],[10,10,10]]);
assert.deepEqual(stages.map(c=>30+served(10,c)),[37,37,40]);
// A second storey for everyone with food alone leaves all upper floors vacant.
assert.equal(served(99,[297,0,0]),0);
// A single exporter cannot lend the same surplus unit to two wards.
const pool=[1,0,0];
const claim=()=>{const n=Math.min(1,pool[0]);pool[0]-=n;return n;};
assert.deepEqual([claim(),claim()],[1,0]);
console.log('PASS: 99 opening sizes, peak demand, three receipt delays and service examples.');
