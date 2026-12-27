// Runs against an isolated local Lyv instance with no provider connections.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdtemp,mkdir,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {once} from 'node:events';
import {createLyvServer} from '../server.mjs';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const dir=await mkdtemp(join(tmpdir(),'lyv-boss-rehearsal-'));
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
  async function until(test){
    const deadline=Date.now()+6000;
    while(!test(await state())){
      assert.ok(Date.now()<deadline,String(test));
      await page.waitForTimeout(24);
    }
  }
  const button=id=>page.locator('[data-gm="'+id+'"]').first();
  await page.goto(base+'/#games');
  await page.locator('button.gm-card[data-game="boss"]').click();
  const portraits=page.locator('.gm-portraits');
  await portraits.waitFor();
  assert.equal(await portraits.locator('input[name=champion]').count(),9);
  assert.equal(await portraits.locator(':checked').inputValue(),'jinra');
  await portraits.locator('label').filter({hasText:'Orrin'}).click();
  await page.locator('#gm-technique small').filter({hasText:'Execution Arc'}).waitFor();
  assert.equal(await portraits.locator(':checked').inputValue(),'orrin');
  await button('start').click();
  await page.selectOption('select[name=giant]','!catch high');
  const first=await state();
  assert.equal(first.scene.boss.champion,'orrin');
  await Promise.all([
    page.waitForResponse(r=>r.url()===base+'/api/games'&&r.request().method()==='POST'&&r.request().postData()?.includes('practiceBoss')&&r.ok()),
    button('practiceBoss').click()
  ]);
  await page.locator('.gm-chat button:enabled').waitFor();
  assert.equal((await state()).scene.boss.guard.pending.zone,'high');
  await page.locator('input[name=chat]').fill('!cannon high hook');
  await page.locator('.gm-chat button').click();
  await page.waitForFunction(()=>document.querySelector('.gm-seat')?.textContent.includes('#1'));
  assert.equal((await state()).scene.boss.seats[0].body,'hook');
  await button('fight').click();
  await page.waitForFunction(()=>document.activeElement.matches('.gm-fight-seat'));
  assert.match(await page.locator('.gm-fight-bar').textContent(),/Execution Arc at 40/);
  assert.ok(await page.locator('.gm-ring').evaluate(el=>el.scrollHeight<=el.clientHeight+1));
  await until(v=>v.scene.boss.t>0);
  await page.keyboard.down('ArrowLeft');
  await until(v=>v.scene.boss.fight.x<0);
  await page.keyboard.up('ArrowLeft');
  for(const code of ['a','a','s']){
    await page.keyboard.press(code);
    await page.waitForTimeout(155);
  }
  await until(v=>v.scene.boss.fight.move?.name==='flurry');
  if(out)await page.screenshot({path:join(out,'fight.png')});
  await page.waitForTimeout(700);
  await page.keyboard.down('f');
  await until(v=>v.scene.boss.fight.guard);
  await page.keyboard.press('Escape');
  await page.keyboard.up('f');
  await page.locator('.gm-ring').waitFor({state:'hidden'});
  await until(v=>!v.scene.boss.fight.guard);
  const chat=page.locator('input[name=chat]');
  await chat.fill('');
  await chat.pressSequentially('asdfgeq');
  assert.equal(await chat.inputValue(),'asdfgeq');
  assert.equal((await state()).scene.boss.fight.move,null);
  await page.selectOption('[name=size]','99');
  await button('crowd').click();
  await page.waitForFunction(()=>document.querySelector('.gm-players')?.textContent.includes('99'));
  const outputs=[];
  for(const [layout,w,h] of [['landscape',1920,1080],['portrait',1080,1920]]){
    const p=await tab(w,h);
    await p.goto(base+'/display?widget=games&layout='+layout,{waitUntil:'domcontentloaded'});
    const canvas=p.locator('canvas.gm-boss-canvas');
    await p.waitForSelector('canvas.gm-boss-canvas[data-ready="true"]');
    assert.equal(await p.locator('.gm-fight-seat,.gm-fight-bar').count(),0);
    const dims=await canvas.evaluate(c=>[c.width,c.height,Math.round(c.getBoundingClientRect().width),Math.round(c.getBoundingClientRect().height)]);
    assert.deepEqual(dims,[w,h,w,h]);
    assert.match(await canvas.getAttribute('aria-label'),/99 players/);
    outputs.push(p);
    if(out)await p.screenshot({path:join(out,layout+'-obs.png')});
  }
  // Two independent OBS pages display the same fight. Only the focused host
  // can send inputs. Switching away from Lyv must not leave a held guard.
  const readGuard=(p,guard)=>p.waitForFunction(expectGuard=>
    document.querySelector('canvas.gm-boss-canvas').getAttribute('aria-label').includes('Guard')===expectGuard,guard);
  for(const p of outputs){
    await p.keyboard.down('f');
    await p.waitForTimeout(100);
    assert.equal((await state()).scene.boss.fight.guard,false);
    await p.keyboard.up('f');
  }
  await page.bringToFront();
  await button('fight').click();
  await page.keyboard.down('f');
  await until(v=>v.scene.boss.fight.guard);
  await Promise.all(outputs.map(p=>readGuard(p,true)));
  if(out)await Promise.all([page,...outputs].map((p,i)=>p.screenshot({path:join(out,['host','wide','tall'][i]+'-guard.png')})));
  await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
  await until(v=>!v.scene.boss.fight.guard);
  await Promise.all(outputs.map(p=>readGuard(p,false)));
  await page.keyboard.up('f');
  await page.keyboard.press('Escape');
  await page.locator('.gm-ring').waitFor({state:'hidden'});
  await button('interact').click();
  await until(v=>v.turn>=99);
  await until(v=>v.scene.boss.t>1000);
  await button('pause').click();
  await page.waitForFunction(()=>document.querySelector('.gm-phase')?.textContent.includes('Paused'));
  const frozen=await state();
  await page.waitForTimeout(350);
  assert.equal((await state()).scene.boss.t,frozen.scene.boss.t);
  await button('pause').click();
  await page.waitForFunction(()=>document.querySelector('.gm-phase')?.textContent.includes('running'));
  await page.waitForTimeout(800);
  assert.ok((await state()).scene.boss.t>frozen.scene.boss.t);
  page.once('dialog',d=>d.accept());
  await button('finish').click();
  await button('again').click();
  await page.locator('select[name=giant]').waitFor();
  const rematch=await state();
  assert.notEqual(rematch.round,first.round);
  assert.equal(rematch.players,0);
  assert.equal(rematch.scene.boss.champion,'orrin');
  assert.equal(rematch.scene.boss.fight.champion,'orrin');
  assert.equal(rematch.scene.boss.fight.meter,0);
  for(const p of outputs)await p.close();
  for(const [w,h] of [[1920,1080],[390,844]]){
    const p=await tab(w,h);
    await p.goto(base+'/games-help.html#boss-catch');
    const video=p.locator('#boss-catch + video');
    await video.scrollIntoViewIfNeeded();
    const info=await video.evaluate(async el=>{
      el.muted=true;
      el.textTracks[0].mode='hidden';
      await el.play();
      const captions=el.querySelector('track');
      if(captions.readyState<2)await new Promise((resolve,reject)=>{
        captions.addEventListener('load',resolve,{once:true});
        captions.addEventListener('error',()=>reject(new Error('Caption track failed to load.')),{once:true});
      });
      el.currentTime=105;
      await new Promise(resolve=>el.addEventListener('seeked',resolve,{once:true}));
      el.pause();
      return [el.videoWidth,el.videoHeight,el.duration,el.textTracks[0].cues?.length];
    });
    console.log(w,h,info);
    assert.deepEqual(info.slice(0,2),w>h?[1920,1080]:[1080,1920]);
    assert.ok(Math.abs(info[2]-119.90)<.09);
    assert.equal(info[3],38);
    if(out)await p.screenshot({path:join(out,'guide-'+w+'.png')});
    await p.close();
  }
  assert.deepEqual(errors,[]);
  console.log('Fighter selection, practice boss, 99 seats, OBS, pause, rematch, both video tracks, captions and seeking passed.');
}finally{
  if(errors.length)console.error(errors);
  if(out)await writeFile(join(out,'browser-errors.json'),JSON.stringify(errors));
  await browser.close();await app.close();
}
