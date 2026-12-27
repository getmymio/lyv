// Run in a disposable installation. The server clock and all chat are local to this test.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdir,mkdtemp,writeFile,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createLyvServer} from '../server.mjs';

const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const dir=await mkdtemp(join(tmpdir(),'lyv-walls-desk-'));
const out=process.argv[2],errors=[];
let now=Date.UTC(2026,11,27);
const app=createLyvServer({file:join(dir,'room.json'),time:()=>now,providers:{},homeLookup:async()=>null,
  gamePanelPort:0,mediaPort:0,padPort:0});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio','--disable-background-timer-throttling']});
try{
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const base='http://127.0.0.1:'+app.server.address().port;
  if(out)await mkdir(out,{recursive:true});
  const shot=async(p,name)=>{if(out)await p.screenshot({path:join(out,'desk-'+name+'.png')});};
  async function tab(width,height,origin=base){
    const p=await browser.newPage({viewport:{width,height},serviceWorkers:'block'});
    p.setDefaultTimeout(12000);
    p.on('pageerror',e=>errors.push(e.message));
    p.on('console',e=>{
      if(e.type()==='error'&&!(e.location().url===origin+'/play/status'&&e.text().includes('401')))errors.push(e.text());
    });
    p.on('response',r=>{
      if(r.status()>=400&&!(r.status()===401&&r.url()===origin+'/play/status'))
        errors.push(new URL(r.url()).pathname+' '+r.status());
    });
    await p.route('**/*',r=>{
      const url=new URL(r.request().url());
      if(url.origin===origin&&!url.pathname.startsWith('/games/music/'))return r.continue();
      errors.push('Blocked request '+url.pathname);
      return r.abort();
    });
    await p.addInitScript(()=>{
      localStorage.setItem('lyv.guides.auto','off');
      Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text;}}});
    });
    return p;
  }
  const desk=await tab(1440,900);
  const at=selector=>desk.locator(selector);
  const button=action=>at('[data-gm="'+action+'"]').first();
  const state=async(output=false)=>(await fetch(base+'/api/games?mode=rehearsal'+(output?'&view=output':''))).json();
  const send=async text=>{
    await at('[name=chat]').fill(text);
    await at('.gm-chat button[type=submit]').click();
    await desk.waitForFunction(()=>document.querySelector('[name=chat]').value==='');
  };
  await desk.goto(base+'/#games',{waitUntil:'domcontentloaded'});
  await at('.gm-search input').fill('politics');
  await at('button.gm-card[data-game="borrowed-walls"]').click();
  assert.equal(await at('.gm-bar a').getAttribute('href'),'/games-help.html#borrowed-walls');
  assert.equal(await at('[name=pace]').count(),0);
  for(const key of ['song','music'])assert.ok(await at('[name='+key+']').isDisabled());
  assert.ok(await at('[name=effects]').isEnabled());
  await at('[name=visible]').uncheck();
  await at('[name=anonymous]').check();
  await shot(desk,'setup');
  await button('start').click();
  await at('[data-move="!join"]').waitFor();
  assert.deepEqual(await at('[data-move]').allTextContents(),['!join']);
  await send('!join');
  await at('.gm-seat').filter({hasText:'Envoy 01'}).waitFor();
  assert.equal((await state(true)).phase,'idle');
  await at('[data-panel=inbox]').click();
  const link=at('[data-inbox] a');
  await link.waitFor();
  const url=await link.getAttribute('href');
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/play\/borrowed-walls$/);
  const origin=new URL(url).origin;
  const first=await tab(375,812,origin),second=await tab(812,375,origin);
  assert.equal((await first.request.get(origin+'/play/unknown-game',{maxRedirects:0})).status(),404);
  for(const p of [first,second]){
    await p.goto(url);
    await p.locator('#gate').waitFor();
    assert.equal(await p.locator('#title').textContent(),'The Empty Saddle');
    assert.match(await p.locator('#gate-intro').textContent(),/!join/);
  }
  await first.locator('#code').fill(await at('[data-inbox] code').textContent());
  await first.locator('#submit').click();
  await first.locator('#dashboard').waitFor();
  await desk.selectOption('[name=viewer]','Moss');
  now+=1000;
  await send('!join');
  await second.locator('#pair-tab').click();
  await second.locator('#name').fill('Moss');
  await second.locator('#start-pair').click();
  await second.locator('#command').waitFor();
  await send(await second.locator('#command').textContent());
  await second.locator('#dashboard').waitFor();
  for(const [p,address] of [[first,'01'],[second,'02']]){
    assert.match(await p.locator('#user').textContent(),new RegExp('Envoy '+address));
    assert.match(await p.locator('#personal').textContent(),/Renown/);
    assert.ok(await p.locator('#choices button').evaluateAll(list=>list.every(b=>b.offsetHeight>=44&&b.offsetWidth>=44)));
    assert.ok(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    await shot(p,'envoy-'+address);
  }
  const choice=second.locator('#choices button').filter({hasText:'!ride '}).first();
  const order=await choice.locator('code').textContent();
  await choice.click();
  assert.equal(await second.evaluate(()=>window.copied),order);
  assert.equal((await state()).turn,0);
  now+=1000;
  await send(order);
  await at('.gm-seat').filter({hasText:order.split(' ')[1]}).waitFor();
  assert.equal((await state()).scene.walls.seats[1].site,order.split(' ')[1]);
  await desk.selectOption('[name=size]','20');
  await button('crowd').click();
  await at('.gm-players').filter({hasText:'20/99'}).waitFor();
  now+=4000;
  await button('interact').click();
  await desk.waitForFunction(async()=>(await fetch('/api/games?mode=rehearsal').then(r=>r.json())).turn>1);
  now+=1000;
  await send('!me');
  await button('visibility').click();
  await at('.gm-state').filter({hasText:'OBS on'}).waitFor();
  const air=await state(true);
  assert.equal(air.scene.walls.locator.n,2);
  assert.doesNotMatch(JSON.stringify(air),/Cedar|Moss|practiceSeats|authorId|!link |password|receipts/i);
  assert.deepEqual(air.scene.walls,(await state()).scene.walls);
  const change=(await state()).practiceSeats.Moss.commands.find(c=>c.startsWith('!back '));
  assert.ok(change,'the selected envoy can switch houses before a first intrigue');
  const outputs=[];
  for(const [layout,w,h] of [['landscape',1920,1080],['portrait',1080,1920]]){
    const p=await tab(w,h);
    await p.goto(base+'/display?widget=games&layout='+layout,{waitUntil:'domcontentloaded'});
    const canvas=p.locator('canvas.gm-borrowed-walls-canvas');
    await p.waitForSelector('canvas.gm-borrowed-walls-canvas[data-ready="true"]');
    assert.deepEqual(await canvas.evaluate(c=>[c.width,c.height,c.clientWidth,c.clientHeight]),[w,h,w,h]);
    assert.match(await canvas.getAttribute('aria-label'),/20 envoys/);
    assert.equal(await p.locator('.gm-head:visible,.gm-notice:visible,.gm-options:visible').count(),0);
    await shot(p,layout);
    outputs.push(p);
  }
  await at('[data-move="'+change+'"]').click();
  await at('.gm-seat').filter({hasText:change.split(' ')[1]}).waitFor();
  assert.equal((await state()).scene.walls.seats[1].house,change.split(' ')[1]);
  await button('pause').click();
  await at('.gm-phase').filter({hasText:'Paused'}).waitFor();
  const frozen=(await state()).scene.walls.t;
  now+=9000;
  assert.equal((await state()).scene.walls.t,frozen);
  await button('pause').click();
  await at('.gm-phase').filter({hasText:'running'}).waitFor();
  now+=2000;
  assert.equal((await state()).scene.walls.t,frozen+2000);
  for(const p of [first,second,...outputs])await p.close();
  desk.once('dialog',d=>d.accept());
  await button('finish').click();
  await button('again').click();
  await at('[data-move="!join"]').waitFor();
  const fresh=await state();
  assert.equal(fresh.players,0);
  assert.equal(fresh.scene.walls.t,0);
  assert.deepEqual(fresh.scene.walls.events,[]);
  const guide=await tab(390,844);
  await guide.goto(base+'/games-help.html#borrowed-walls');
  assert.match(await guide.locator('section[aria-labelledby=borrowed-walls]').innerText(),/!bribe[\s\S]*!expose/);
  assert.equal(await guide.locator('#borrowed-walls + video source').count(),2);
  await shot(guide,'guide');
  assert.deepEqual(errors,[]);
  console.log('The Empty Saddle passed hidden rehearsal, independent sign-ins, chat, locator, both outputs, pause and restart.');
}finally{
  if(errors.length)console.error(errors);
  if(out)await writeFile(join(out,'desk-errors.json'),JSON.stringify(errors));
  await browser.close();
  await app.close();
  await rm(dir,{recursive:true,force:true});
}
