// Run with the optional local Playwright tools. Synthetic snapshots only.
// Pass an output directory to save both projections for visual review.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {openShift,employ,advance,project} from '../src/games/aisle-shift.mjs';
const {chromium}=createRequire(new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader']});
const errors=[];
const page=await browser.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
const locations=['B','t2','4','1','t1','A','C','cold','security','E','5','3','gate'];
function shift(count,portrait,elapsedMs=33600){
  const workers=Array.from({length:count},(_,i)=>({n:i+1,zone:locations[i%13],from:'B',startMs:24000,dueMs:40000,
    job:'stock',role:'Porter',connected:true,carrying:i===0}));
  return {phase:'open',scene:{viewport:{portrait},focus:count>1?2:0,crew:workers.map(({n})=>({number:n,label:'Fox'+n})),
    aisle:{workers,remainingMs:360000-elapsedMs,elapsedMs,started:count>0,rate:1,stakes:'crew',
      receipt:{profit:4220,sold:35,required:45,requested:60,service:58},
      docks:{A:3,B:1,C:4},shelfCounts:{1:5,3:9,4:1,5:6},lots:[{id:'M2',dock:'B',dept:4,state:'waiting'}],
      commands:['!join','!till 2 express','!stock 4 long'],lastEvent:{n:2,text:'Till 2 · Express',id:'sale-5'},
      notices:[],gate:{blocked:true,waiting:5,needed:3,route:'waiting',mode:'express',lotId:'M2'},
      tills:[{id:2,waiting:5,baskets:[1,1,1,1,1],staffed:true,bank:2,progress:.2}]}}};
}
async function draw(v,name){
  const result=await page.evaluate(v=>{
    window.stage.update(v);
    const c=document.querySelector('canvas');
    const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height);
    const colors=new Set();
    for(let i=0;i<pixels.data.length;i+=4004)colors.add(pixels.data[i]*256+pixels.data[i+1]);
    return {size:[c.width,c.height],label:c.getAttribute('aria-label'),colors:colors.size,renderer:c.dataset.renderer};
  },v);
  assert.ok(result.colors>100);
  if(out&&name)await page.locator('canvas').screenshot({path:join(out,name+'.png')});
  return result;
}
try{
  await page.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><div></div>'});
    if(!/^\/(games\/aisle-[a-z-]+|vendor\/three\/three\.(module|core)\.min)\.js$/.test(pathname))return route.abort();
    await route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../public'+pathname,import.meta.url))});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    window.__aisleCapture=true;
    const {createAisle}=await import('/games/aisle-stage.js');
    window.stage=createAisle(document.querySelector('div'));
  });
  let first;
  for(const portrait of [false,true]){
    const width=portrait?1080:1920,height=portrait?1920:1080;
    await page.setViewportSize({width,height});
    const v=shift(20,portrait);
    v.scene.crew[0].name='PrivateHandle';
    const snap=await draw(v,'blocked-'+width);
    assert.deepEqual(snap.size,[width,height]);
    assert.match(snap.label,/M2/);
    assert.match(snap.label,/#01 Fox1/);
    assert.doesNotMatch(snap.label,/PrivateHandle/);
    assert.match(snap.label,/blocked/i);
    if(first)assert.equal(snap.label,first.label);
    first=snap;
    const start=await page.locator('canvas').screenshot();
    await draw(v);
    assert.ok((await page.locator('canvas').screenshot()).equals(start),'Repeated snapshot restarted motion');
    Object.assign(v.scene.aisle.gate,{blocked:false,route:'short',waiting:2,needed:0,progress:.6});
    v.scene.aisle.elapsedMs+=4500;
    const next=await draw(v,'open-'+width);
    assert.match(next.label,/gate open/i);
    assert.ok(!(await page.locator('canvas').screenshot()).equals(start));
    await draw(shift(99,portrait),'full-'+width);
    await draw(shift(1,portrait),'solo-'+width);
    await draw(shift(0,portrait),'empty-'+width);
    const s=openShift({rate:.8,seed:17});
    for(let i=1;i<=20;i++)employ(s,i);
    for(const t of [0,32000,39200,360000]){
      advance(s,t);
      v.phase=s.ending?'ended':'open';
      v.scene.aisle=project(s);
      const scene=await draw(v,'shift-'+width+'-'+t);
      if(!t)assert.match(scene.label,/7:30/);
      if(t===32000)assert.match(scene.label,/blocked/i);
      if(t===39200)assert.match(scene.label,/gate open/i);
      if(t===360000)assert.ok(scene.label.includes(s.ending));
    }
  }
  console.log('Atlas rendering',first.renderer);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.evaluate(()=>{window.__aisleCapture=false});
  const paused=shift(6,true);
  paused.phase='paused';
  paused.scene.aisle.notices=[{target:'E',kind:'exit',command:'!clear E'}];
  const frozen=await draw(paused);
  assert.match(frozen.label,/paused/i);
  assert.match(frozen.label,/!clear E/);
  const before=await page.locator('canvas').screenshot();
  await page.waitForTimeout(175);
  assert.ok((await page.locator('canvas').screenshot()).equals(before),'Paused shift moved');
  await page.evaluate(()=>{window.stage.destroy()});
  assert.equal(await page.locator('canvas').count(),0);
  await page.evaluate(async()=>{
    const get=HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext=function(type,...rest){return type==='webgl2'?null:get.call(this,type,...rest)};
    const {createAisle}=await import('/games/aisle-stage.js');
    window.stage=createAisle(document.querySelector('div'));
  });
  const fallback=await draw(shift(20,true),'fallback');
  assert.equal(fallback.label,first.label);
  assert.equal(fallback.renderer,'canvas');
  await page.evaluate(()=>window.stage.destroy());
  assert.deepEqual(errors,[]);
  console.log('Aisle 99 • same milk, both layouts, deterministic replay, gate, pause, reduced motion, fallback and cleanup passed.');
}finally{await browser.close()}
