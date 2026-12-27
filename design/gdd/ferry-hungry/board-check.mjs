// Inspect a static design sheet only. Does not load Lyv, Twitch or a game.
import {createRequire} from 'node:module'
import {mkdir} from 'node:fs/promises'
import {join} from 'node:path'
import assert from 'node:assert/strict'
const {chromium}=createRequire(process.env.LYV_PW||new URL('../../../.agents/package.json',import.meta.url))('playwright')
const out=process.argv[2]
if(out)await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking']})
const errors=[]
try{
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 page.on('pageerror',e=>errors.push(e.message))
 await page.route(/^https?:/,r=>r.abort())
 await page.goto(new URL('./board-study.html',import.meta.url).href)
 if(out)await page.screenshot({path:join(out,'study.png'),fullPage:true})
 for(const n of [1,20,99]){
  await page.locator('#size button').getByText(String(n),{exact:true}).click()
  for(let i=0;i<3;i++){
   await page.locator('#moment button').nth(i).click()
   for(const [id,w,h] of [['wide',1920,1080],['tall',1080,1920]]){
    const svg=page.locator('#'+id+' svg')
    const r=await svg.evaluate(el=>{
      const labels=[...el.querySelectorAll('text')]
      const rects=labels.map(e=>e.getBoundingClientRect()),frame=el.getBoundingClientRect()
      const overflow=[],overlap=[]
      rects.forEach((a,i)=>{
       if(a.left<frame.left||a.top<frame.top||a.right>frame.right||a.bottom>frame.bottom)overflow.push(labels[i].textContent)
       for(let j=0;j<i;j++){
        const b=rects[j]
        if(a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)overlap.push([labels[i].textContent,labels[j].textContent])
       }
      })
      return {overflow,overlap,addresses:[...el.querySelectorAll('.address')].map(e=>Number(e.textContent)).sort((a,b)=>a-b),
       actions:el.querySelectorAll('.order').length,dimensions:[el.viewBox.baseVal.width,el.viewBox.baseVal.height]}
    })
    assert.deepEqual(r.dimensions,[w,h]);assert.equal(r.actions,3)
    assert.deepEqual(r.addresses,Array.from({length:n},(_,k)=>k+1))
    if(r.overflow.length||r.overlap.length)errors.push({id,n,i,overflow:r.overflow,overlap:r.overlap.slice(0,3)})
    if(out){
      const uri=await svg.evaluate(el=>new XMLSerializer().serializeToString(el))
      const shot=await browser.newPage({viewport:{width:w,height:h}})
      await shot.setContent('<style>body{margin:0}svg{display:block;width:100%}</style>'+uri)
      await shot.screenshot({path:join(out,n+'-'+i+'-'+id+'.png')})
      await shot.close()
    }
   }
  }
 }
 for(const width of [320,390,768,1024,1440,1920]){
   await page.setViewportSize({width,height:900})
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),'overflow at '+width)
 }
 assert.deepEqual(errors,[])
 console.log('18 diagram states, 6 sheet widths. Unique IDs, three commands, text bounds and text intersections checked.')
}finally{await browser.close()}
