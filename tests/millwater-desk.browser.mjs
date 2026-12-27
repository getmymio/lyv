// Runs against an isolated local Lyv instance with no provider connections.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createLyvServer} from '../server.mjs';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const dir=await mkdtemp(join(tmpdir(),'lyv-millwater-rehearsal-'));
const app=createLyvServer({file:join(dir,'room.json'),providers:{},homeLookup:async()=>null,gamePanelPort:0,mediaPort:0,padPort:0});
app.server.listen(0,'127.0.0.1');
await once(app.server,'listening');
const base='http://127.0.0.1:'+app.server.address().port;
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio','--disable-background-timer-throttling']});
const errors=[],out=process.argv[2];
try{
  if(out)await mkdir(out,{recursive:true});
  async function tab(width=1920,height=1080){
    const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    p.setDefaultTimeout(8000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
    p.on('response',r=>{if(r.status()>=400)errors.push(new URL(r.url()).pathname+' '+r.status())});
    await p.route('**/*',r=>r.request().url().startsWith(base+'/')?r.continue():r.abort());
    await p.addInitScript(()=>localStorage.setItem('lyv.guides.auto','off'));
    return p;
  }
  const page=await tab();
  const state=async()=>fetch(base+'/api/games?mode=rehearsal').then(r=>r.json());
  const button=id=>page.locator('[data-gm="'+id+'"]').first();
  await page.goto(base+'/#games');
  await page.locator('button.gm-card[data-game="millwater"]').click();

  assert.equal(await page.locator('[name=stakes]').inputValue(),'crew');
  await page.selectOption('[name=stakes]','charter');
  assert.match(await page.locator('#gm-stakes-note').textContent(),/borrow/);
  await button('start').click();
  await page.locator('input[name=chat]').fill('!build mill');
  await page.locator('.gm-chat button').click();
  await page.waitForFunction(()=>document.querySelector('.gm-seat')?.textContent.includes('A1'));
  const city=(await state()).scene.millwater;
  assert.equal(city.stakes,'charter');
  assert.equal(city.seats[0].job.cmd,'!build mill');
  await page.selectOption('[name=size]','99');
  await button('crowd').click();
  await page.waitForFunction(()=>document.querySelector('.gm-players')?.textContent.includes('99'));
  const outputs=[];
  for(const [layout,w,h] of [['landscape',1920,1080],['portrait',1080,1920]]){
    const p=await tab(w,h);
    await p.goto(base+'/display?widget=games&layout='+layout,{waitUntil:'domcontentloaded'});
    const canvas=p.locator('canvas.gm-millwater-canvas');
    await canvas.waitFor();
    await p.waitForFunction(()=>document.querySelector('.gm-millwater-canvas')?.dataset.ready==='true');
    assert.equal(await canvas.getAttribute('data-materials'),'ready');
    const dims=await canvas.evaluate(c=>[c.width,c.height,Math.round(c.getBoundingClientRect().width),Math.round(c.getBoundingClientRect().height)]);
    assert.deepEqual(dims,[w,h,w,h]);
    assert.match(await canvas.getAttribute('aria-label'),/99 builders/);
    outputs.push(p);
    if(out)await p.screenshot({path:join(out,layout+'-obs.png')});
  }
  await button('interact').click();
  await page.waitForFunction(async()=> (await fetch('/api/games?mode=rehearsal').then(r=>r.json())).turn>=99);
  await page.waitForFunction(async()=> (await fetch('/api/games?mode=rehearsal').then(r=>r.json())).scene.millwater.t>1000);
  await button('pause').click();
  await page.waitForFunction(()=>document.querySelector('.gm-phase')?.textContent.includes('Paused'));
  const frozen=await state();
  await page.waitForTimeout(350);
  assert.equal((await state()).scene.millwater.t,frozen.scene.millwater.t);
  await button('pause').click();
  await page.waitForFunction(()=>document.querySelector('.gm-phase')?.textContent.includes('running'));
  await page.waitForTimeout(800);
  assert.ok((await state()).scene.millwater.t>frozen.scene.millwater.t);
  page.once('dialog',d=>d.accept());
  await button('finish').click();
  await button('again').click();

  await page.locator('.gm-chat button:enabled').waitFor();
  assert.equal((await state()).scene.millwater.stakes,'charter');
  assert.equal((await state()).players,0);
  for(const p of outputs)await p.close();
  for(const [w,h] of [[1920,1080],[390,844]]){
    const p=await tab(w,h);
    await p.goto(base+'/games-help.html#millwater');
    const video=p.locator('#millwater + video');
    await video.scrollIntoViewIfNeeded();
    const info=await video.evaluate(async el=>{
      el.muted=true;
      el.textTracks[0].mode='hidden';
      await el.play();
      el.currentTime=el.duration-3;
      await new Promise(resolve=>el.addEventListener('seeked',resolve,{once:true}));
      el.pause();
      return [el.videoWidth,el.videoHeight,el.duration,el.textTracks[0].cues?.length];
    });
    console.log(w,h,info);
    assert.deepEqual(info.slice(0,2),w>h?[1920,1080]:[1080,1920]);
    assert.ok(Math.abs(info[2]-1796/30)<.09);
    assert.equal(info[3],25);
    if(out)await p.screenshot({path:join(out,'guide-'+w+'.png')});
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Desk, plot order, Charter, 99 seats, OBS, pause, restart, both films, captions and seeking passed.');
}finally{
  if(errors.length)console.error(errors);
  if(out)await writeFile(join(out,'browser-errors.json'),JSON.stringify(errors));
  await browser.close();await app.close();
}
