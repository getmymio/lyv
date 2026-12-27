// Paper model only. No Lyv imports, live messages, graphics or persistent state.
// From Lyv root run node design/gdd/borrowed-walls/balance-check.mjs
import assert from 'node:assert/strict'

const pct = [60, 75, 90, 100, 110], solo = [1, 2, 2, 2, 2]
const hits = pct.map((_, i) => 55 + 70 * i)
const fronts = n => 1 + Number(n >= 12) + Number(n >= 45)
function needs(n, i) {
  const k = fronts(n)
  const total = n === 1 ? solo[i] : Math.ceil(n * pct[i] / 100)
  return Array.from({length:k}, (_, j) => Math.floor(total / k) + Number(j < total % k))
}
const prepared = parts => parts.reduce((sum, p) => sum + Math.ceil(p / 2), 0)
let cases = 0, ordinaryFail = 0
for (let n=1; n<=99; n++) {
  const rows = hits.map((_, i) => needs(n, i))
  for (const [i, row] of rows.entries()) {
    const sum = row.reduce((a,b) => a+b, 0)
    assert.equal(sum, n === 1 ? solo[i] : Math.ceil(n*pct[i]/100))
    assert.ok(Math.min(...row) >= 1 && Math.max(...row)-Math.min(...row) <= 1)
    assert.ok(prepared(row) <= n)
    if (i===4 && sum>n) ordinaryFail++
    cases++
  }
  if ([1,2,11,12,20,44,45,99].includes(n))
    console.log(String(n).padStart(2), rows.map(r=>r.join('+')).join(' | '), 'final prepared',prepared(rows[4]))
}
assert.deepEqual(hits, [55,125,195,265,335])
assert.deepEqual(needs(20,1), [8,7])
assert.deepEqual(needs(99,4), [37,36,36])
assert.equal(ordinaryFail,99)
console.log(cases,'demand splits feasible with stocked guards. Every final split needs extra strength.')

// Count the effect of one fewer sender in each group, with perfect distribution.
for (const n of [1,20,99]) {
  const last = needs(n,4)
  const fewest = prepared(last)
  const accessible = Math.floor(n*0.6)
  console.log(n, 'at 60% turnout:',accessible, 'equipped senders, margin', accessible-fewest)
  assert.ok(fewest > 0 && 2*(fewest-1) < last.reduce((a,b)=>a+b,0) + last.filter(p=>p%2).length)
}
const video=5, chat=5, cart=8, cold=55, repair=30, work=12
const budgets = {horn:30-video-chat-cart, scoutAndCraft:50-2*(video+chat)-work-cart,
  mend:cold-video-chat-repair, shelter:cold-video-chat}
assert.deepEqual(budgets,{horn:12,scoutAndCraft:10,mend:15,shelter:45})
assert.equal(hits.at(-1)+cold,390)
assert.equal(hits[1]-cart,117)
assert.equal(hits[1]-cart-chat-video,107)
assert.equal(hits[1]+cold-(hits[2]-cart-chat-video),3)
console.log('Decision budgets in seconds', budgets)

// Reservation snapshots. Other includes carts in transit. Own old guard is excluded.
function quote(need,other,received,hit) {
  return received>=hit-30 && received<=hit-cart && need-other>=Math.min(3,need)
    ? Math.min(3,need) : 0
}
for (const [need,before,ordinary] of [[2,0,1],[8,5,2],[11,8,2],[37,34,2]]) {
  assert.ok(before+ordinary<need)
  const first=quote(need,before,110,125)
  assert.equal(before+first,need)
  assert.equal(quote(need,before+first,110,125),0)
}
for (const [t,power] of [[94.999,0],[95,3],[117,3],[117.001,0]])
  assert.equal(quote(8,5,t,125),power)
assert.equal(quote(8,6,106,125),0)
assert.equal(105+chat+cart,118)
assert.equal(132+chat,137)
assert.equal(150+repair,180)
assert.equal(360+repair,390)
assert.equal(Math.min(143+repair,158+18),173)
console.log('Roof quotes, racing reservations, cutoffs, impact and recovery arithmetic passed.')

// Pattern-zero fixture. All 20 households join within the scout window.
// No one changes recipe after t=6. The three guards on each first front
// finish their first matching item before t=21 and receive an early refund.
const trades = Array.from({length:20},(_,i)=>['chain','stakes','bread'][i%3])
for (const n of [1,4,8,11,17]) {
  assert.notEqual(trades[n-1],'bread')
  trades[n-1]='bread'
}
const atSite=(group,item)=>group.reduce((sum,n)=>sum+1+Number(trades[n-1]===item),0)
assert.deepEqual([atSite([2,5,14],'stakes'),atSite([7,10,13],'chain')],needs(20,0))
assert.deepEqual([atSite([1,2,3,4,5],'chain'),atSite([6,7,8,9,10,11,12],'stakes')],[5,7])
assert.equal(trades[7], 'bread')
assert.equal(trades[16], 'bread')
assert.equal(137+24,161)
console.log('Second assault fixture: first hold 6/6 and 6/6, then 5/8 and 7/7 with two bakers.')

// Worked shelf ledger. Time here advances only while a workshop can work.
// The legacy second slot after hosting is allowed to drain, never refilled.
const shelf=[], made=new Map()
let generated=0, spent=0, refunded=0, exchanged=0, cap=2
function craft(good, workAt, explicit=false) {
  assert.ok(workAt-(made.get(good)??-Infinity)>=24)
  if (shelf.length>=cap) {
    assert.ok(explicit && shelf.length===cap)
    shelf.shift()
    exchanged++
  }
  made.set(good,workAt)
  generated++
  shelf.push(good)
}
function watch(good,early) {
  assert.ok(shelf.includes(good))
  shelf.splice(shelf.indexOf(good),1)
  spent++
  if (early && shelf.length<cap) { shelf.push(good); refunded++ }
}
craft('bread',12)
craft('bread',36)
craft('chain',48,true)
assert.deepEqual(shelf,['bread','chain'])
watch('chain',true)
cap=1
watch('bread',true)
assert.deepEqual(shelf,['chain'])
watch('chain',false)
assert.equal(generated+refunded-spent-exchanged,shelf.length)
assert.equal(shelf.length,0)
console.log('Shelf ledger', {generated,refunded,spent,exchanged,remaining:shelf.length})

// Same-stock cooldown under a rapid switch. New counters still take 12 seconds.
const next = (start, prior=-Infinity) => Math.max(start+work, prior+24)
assert.equal(next(15),27)
assert.equal(next(15,12),36)
assert.equal(next(12+0.8+0.8,12),36)

// Five consecutive solo choices on card 0. New trade started after seeing the scout.
// Both chat actions spend 3 seconds thinking, then take the full transport delay.
const jobs=['stakes','chain','bread','chain','stakes']
for (const [i,hit] of hits.entries()) {
  const start=hit-50+video+3+chat
  const ready=next(start)
  const dispatch=ready+video+3+chat
  assert.ok(dispatch+cart<=hit && (i===0 || start>hits[i-1]))
  assert.ok(2>=needs(1,i)[0])
  console.log('Solo',i+1, jobs[i], 'ready by',ready,'on wall by',dispatch+cart,'hit',hit)
}
console.log('Paper checks passed. No game code or human behaviour tested.')
