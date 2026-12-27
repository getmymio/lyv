// Design-time geometry check. Runs an isolated copy of the study with the local browser.
import { createRequire } from 'node:module'
import { copyFile, mkdir, mkdtemp, unlink, rmdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'

const { chromium } = createRequire(process.env.LYV_PW || new URL('../../../.agents/package.json', import.meta.url))('playwright')
const output = new URL('../../../artifacts/borrowed-walls/', import.meta.url)
const work = await mkdtemp(join(tmpdir(), 'borrowed-walls-'))
const file = join(work, 'board-study.html')
const browser = await chromium.launch({args:['--disable-background-networking','--mute-audio']})
const issues = new Set()
try {
  await mkdir(output, {recursive:true})
  await copyFile(new URL('./board-study.html', import.meta.url), file)
  const page = await browser.newPage({offline:true, viewport:{width:1600,height:900}})
  page.on('pageerror', e => issues.add(e.message))
  await page.goto(pathToFileURL(file).href)
  for (const n of [20,99,1]) {
    await page.click('#crew [value="'+n+'"]')
    let trades
    for (const [t,name] of ['risk','hold','shelter'].entries()) {
      await page.click('#moment [value="'+t+'"]')
      const [wide,tall] = await page.locator('canvas').evaluateAll(nodes=>nodes.map(c=>({...c.proof,width:c.width,height:c.height,id:c.id})))
      assert.deepEqual(wide.houses.map(({x,y,w,h,...row})=>row), tall.houses.map(({x,y,w,h,...row})=>row))
      assert.deepEqual(wide.fronts,tall.fronts)
      const donor=n===1?1:17
      assert.equal(wide.houses[donor-1].status,['focus','cold','guest'][t])
      assert.equal(wide.houses[donor-1].trade,2)
      if (n>1 && t===2) assert.equal(wide.houses[7].status,'host')
      const now=wide.houses.map(h=>h.trade)
      if (t===0) trades=now
      else assert.deepEqual(now,trades)
      assert.deepEqual(wide.fronts.map(f=>f.goal),({1:[2],20:[8,7],99:[25,25,25]})[n])
      for (const [i,f] of wide.fronts.entries()) {
        const owners=wide.houses.filter(h=>h.assignment===f.id)
        if (t===0) {
          assert.equal(owners.length,f.strength)
          assert.ok(owners.every(h=>h.trade!==i))
        } else {
          assert.equal(owners.length,0)
          assert.equal(f.strength,f.goal)
        }
      }
      for (const p of [wide,tall]) {
        const { width,height,labels,houses,wall,floor,id }=p
        assert.deepEqual([width,height],id==='wide'?[1920,1080]:[1080,1920])
        assert.equal(p.n,n)
        assert.equal(p.t,t)
        assert.equal(p.clock,['1:45','2:05','2:17'][t])
        assert.equal(p.fronts[0].strength,({1:[0,2],20:[5,8],99:[22,25]})[n][t?1:0])
        assert.deepEqual(houses.map(a=>a.id),Array.from({length:n},(_,i)=>i+1))
        assert.equal(labels.filter(l=>l.tag==='house').length,n)
        assert.equal(labels.filter(l=>l.tag==='command'&&l.y>floor).length,3)
        assert.equal(houses.find(h=>h.id===(n===1?1:17)).status,['focus','cold','guest'][t])
        assert.equal(houses.filter(h=>h.status==='host').length,n>1&&t===2?1:0)
        if(!t) {
          assert.match(labels.find(l=>l.tag==='signal').s,/Hit in 20s.+Send now/)
          for (const a of p.fronts) assert.equal(houses.filter(h=>h.assignment===a.id).length,a.strength)
        }
        assert.equal(labels.filter(l=>l.tag==='beam').length,t?1:0)
        for(const b of labels){
          const key=n+' '+id+' '+b.tag+' '+b.s
          if(b.x<0||b.x+b.w>width||b.y<0||b.y+b.h>height) issues.add('clipping '+key)
          if(b.fit<.89) issues.add('compressed '+key+' '+b.fit.toFixed(2))
          if(b.tag==='house') {
            const h=houses[Number(b.s)-1]
            if(b.px<36||b.y<wall||b.y+b.h>floor||b.x<h.x||b.x+b.w>h.x+h.w||b.y<h.y||b.y+b.h>h.y+h.h) issues.add('house '+key)
          }
          for(const a of labels.slice(0,labels.indexOf(b))){
            if(a.x+a.w>b.x&&b.x+b.w>a.x&&a.y+a.h>b.y&&b.y+b.h>a.y) issues.add('collision '+key+' / '+a.s)
          }
        }
        const png=await page.locator('#'+id).evaluate(canvas=>canvas.toDataURL().split(',')[1])
        await writeFile(new URL(n+'-'+name+'-'+id+'.png',output),Buffer.from(png,'base64'))
      }
    }
  }
  await page.click('#crew [value="20"]')
  await page.click('#moment [value="1"]')
  await page.screenshot({path:fileURLToPath(new URL('study.png',output)),fullPage:true})
  for(const id of ['wide','tall']) {
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#dl-'+id)])
    assert.equal(dl.suggestedFilename(),'borrowed-walls-20-hold-'+id+'.png')
    assert.equal(await dl.failure(),null)
  }
  for (const width of [320,390,768,1080,1366,1920]) {
    await page.setViewportSize({width,height:860})
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && [...document.querySelectorAll('a,button')].every(b=>b.offsetHeight>=44)), 'Study controls at '+width)
  }
  assert.deepEqual([...issues],[])
  console.log('Passed 18 native study frames, 6 review widths, paired households and targets, label bounds, collisions and house numbers ≥36 px.')
} finally {
  await browser.close()
  await unlink(file)
  await rmdir(work)
}
