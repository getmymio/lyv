// Design arithmetic only. No game engine, API, account or simulated human input.
import assert from 'node:assert/strict'
const leg=110, prep=8, pantry=14, fuse=32, local=6, far=12, reaction=5+3+5
const target=(full,late=0)=>Math.max(2,2*full+late)
const gold=n=>n+Math.ceil(n/8)
const success=(plates,boxes,goal)=>plates>=2&&plates+boxes>=goal
const cycle=delay=>2*delay+prep+pantry
assert.equal(cycle(reaction),48)
assert.equal(2*cycle(reaction),96)
assert.ok(2*cycle(reaction)<=leg)
assert.ok(2*cycle(8+3+8)>leg)
assert.ok(2*cycle(8+3+8)<=135)
assert.equal(fuse-reaction-pantry,5)
assert.equal(fuse-(2*reaction+pantry),-8)
assert.equal(fuse-2*reaction,6)
assert.equal(68+reaction+local,87)
assert.equal(92-(68+reaction+local),5)
assert.equal(92-(68+reaction+far),-1)
assert.equal(leg-fuse-prep,70)
assert.ok(!success(1,1,2))
assert.ok(success(2,0,2))
assert.equal(target(1,98),100)
assert.deepEqual([1,20,99].map(n=>gold(target(n))),[3,45,223])
let rosters=0
for(let n=1;n<=99;n++){
  const pairs=Math.floor(n/2),spare=n%2,stock=Math.ceil(n/2),need=target(n)
  assert.ok(pairs<=stock)
  assert.equal(2*pairs+spare,n)
  assert.ok(success(2*n,0,need))
  assert.ok(!success(n,0,need))
  assert.ok(2*n+stock>=gold(need))
  assert.ok(n===1||2*n+pairs>=gold(need))
  assert.ok(2*n<gold(need))
  for(let late=0;late+n<=99;late++){
    assert.ok(target(n,late)<=2*(n+late))
    assert.ok(target(n,late)>=target(n))
    rosters++
  }
}
assert.equal(49*3+1+25*2,198)
assert.equal(98-1,97)
console.log('All 99 stable sizes and '+rosters+' full/late splits satisfy the design inequalities.')
console.log('Default solo two dishes 96s. Rescue arrives at 87s, 5s clear locally, 1s late across a raised bridge.')
console.log('These checks do not simulate real players, test code or predict win rates.')
