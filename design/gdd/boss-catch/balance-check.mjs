// Design worksheet only. No server, Twitch, renderer, timers or private data.
// Run from the Lyv! root with node design/gdd/boss-catch/balance-check.mjs
import assert from 'node:assert/strict'

const period = 15000, span = 12000, lead = 1000, settle = 2000, flight = 1500
const show = 180000, cycles = show / period, tolerance = 1e-9
const sum = list => list.reduce((s, x) => s + x, 0)
const slots = n => Array.from({length:n}, (_, i) => lead + Math.floor(span * i / n))
const peak = (times, ms) => Math.max(...times.map(t => times.filter(x => t-ms < x && x <= t).length))
const close = (x,y) => assert.ok(Math.abs(x-y) < tolerance)

// Isolate accuracy and clipping. Everyone focuses the same bell. Ignore fatigue,
// terrain and sweep. A shot chooses the first live target *at release*.
function focus(n, hp, pattern) {
  const bells = [hp,hp,hp], pending = []
  let shots = 0, waste = 0, end = null
  function settleThrough(t) {
    while (pending.length && pending[0].at <= t) {
      const {at, bell, value} = pending.shift()
      const applied = Math.min(bells[bell],value)
      waste += value - applied
      bells[bell] -= applied
      if (bells[bell] < tolerance) bells[bell] = 0
      if (bells.every(x => x === 0)) {end = at; return}
    }
  }
  for (let r=0; r<cycles; r++) {
    for (const offset of slots(n)) {
      const t = r*period+offset
      settleThrough(t)
      if (end !== null) break
      const bell = bells.findIndex(x=>x>0)
      const value = pattern[shots++ % pattern.length]/n
      pending.push({at:t+settle, bell, value})
    }
    if (end !== null) break
  }
  if (end === null) settleThrough(show)
  return end === null ? 'short '+sum(bells).toFixed(3) : (end/1000).toFixed(2)+'s'
}

for (let n=1;n<=99;n++) {
  const times = slots(n)
  close(sum(times.map(()=>1/n)),1)
  assert.ok(times.at(-1)+settle < period)
  assert.equal(new Set(times).size,n)
  assert.ok(peak(times,flight)<=13 && peak(times,settle)<=17)
  // A ledger can spend each seat only once even when every possible pair binds.
  for (let pairs=0;pairs<=Math.floor(n/2);pairs++)
    assert.ok((2.5*pairs+1.5*(n-2*pairs))/n <= 1.5+tolerance)
}
const raid = sum(slots(99).map((_,i)=>1/(i+1)))
console.log('rolling count vs fixed 1 to 99',raid.toFixed(6),'vs 1.000000')
console.log('N | maximum flying / resolving | direct | one miss in four | springs + slings | mixed counters')
for(const n of [1,20,99]){
  const profiles=[[1],[1,1,1,0],[.75],[1,1.5,1,0]]
  console.log(n,peak(slots(n),flight),peak(slots(n),settle),...profiles.map(p=>focus(n,3,p)))
}
for (const hp of [2.5,2.75,3,3.25])
  console.log('hp',hp,'mixed finish [1,20,99]',...[1,20,99].map(n=>focus(n,hp,[1,1.5,1,0])))
assert.equal(focus(1,3,[1]),'123.00s')
assert.ok(15000-5000-3000-5000===2000)
assert.ok(lead+span+settle===period)
console.log('All 99 sizes checked. Times are illustrative, never win rates.')
