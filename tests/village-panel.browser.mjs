// Optional browser check. Run from an isolated checkout with Playwright and Chrome.
// All traffic stays on loopback. No credentials, Twitch providers or external tunnel.
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright';
import {createLyvServer} from '../server.mjs';

const directory=await mkdtemp(join(tmpdir(),'lyv-village-panel-'));
console.log('Screenshots in',directory);
let now=Date.UTC(2026,11,19);
const app=createLyvServer({file:join(directory,'workspace.json'),providers:{},time:()=>now});
const browser=await chromium.launch({channel:'chrome'});
try{
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const desk='http://127.0.0.1:'+app.server.address().port;
  const {actionToken}=await (await fetch(desk+'/api/session')).json();
  async function post(path,body){
    const headers={'X-Lyv-Mode':'rehearsal','X-Lyv-Action':actionToken,'Content-Type':'application/json'};
    const result=await fetch(desk+'/api/'+path,{method:'POST',headers,body:JSON.stringify(body)});
    assert.equal(result.status,200,path);
    return result.json();
  }
  const say=async(name,text)=>{
    const {revision}=await (await fetch(desk+'/api/state?mode=rehearsal')).json();
    await post('commands',{revision,command:{type:'audience.submit',platform:'local',name,text}});
  };
  await post('games',{action:'start',id:'village'});
  const name='Cedar';
  await say(name,'!fell');
  await say('OtherPrivateWorker','!hunt');
  now+=13000;
  const {url,code}=await post('game-panel',{action:'inbox',name});
  const origin=new URL(url).origin;
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\/play\/village$/);
  const page=await browser.newPage({hasTouch:true,reducedMotion:'reduce'});
  const errors=[],traffic=[];
  page.setDefaultTimeout(7500);
  page.on('pageerror',e=>errors.push(e.message));
  page.on('request',r=>traffic.push(r.url()));
  page.on('requestfailed',r=>errors.push(r.url()));
  // Intercept the platform clipboard boundary so the real user's contents are untouched.
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{
    value:{writeText:async text=>{window.copied=text}}
  }));
  const at=selector=>page.locator(selector);
  const capture=async(width,height,stage)=>{
    await page.setViewportSize({width,height});
    await page.screenshot({fullPage:true,path:join(directory,stage+'-'+width+'.png')});
    const mast=await at('.banner').boundingBox(),art=await at('#art').boundingBox();
    assert.ok(Math.abs(mast.x+mast.width-art.x-art.width)<3,'Winter artwork reaches the right edge');
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('button,summary')].filter(node=>{
      const b=node.getBoundingClientRect();
      return b.width&&b.height&&(b.width<44||b.height<44);
    }).map(node=>node.innerText)),[]);
  };
  await page.goto(url);
  await at('#gate').waitFor();
  await capture(375,812,'signin');
  await at('#code').fill(code);
  await at('#submit').tap();
  await at('#dashboard').waitFor();
  for(const [w,h] of [[1920,1080],[1080,1920],[1024,600],[375,812],[812,375],[320,640]])
    await capture(w,h,'watch');
  const panel=await at('#dashboard').innerText();
  assert.doesNotMatch(panel,/OtherPrivateWorker/);
  assert.match(panel,/cold/i);
  assert.match(panel,/Forecast/);
  assert.match(panel,/Hope/);
  assert.match(panel,/Batches/);
  await page.setViewportSize({width:390,height:844});
  for(const key of ['Wood','Coal','Meat']){
    const resource=at('#dashboard dt').filter({hasText:new RegExp('^'+key+'$')});
    assert.ok((await resource.boundingBox()).y<844,key+' should be visible before choosing a duty');
  }
  const duty=await at('#winter-duty').innerText();
  const button=page.getByRole('button',{name:/^Copy !hunt\b/}).first();
  await button.tap();
  await at('#toast').waitFor();
  assert.equal(await page.evaluate(()=>window.copied),'!hunt');
  assert.equal(await at('#winter-duty').innerText(),duty);
  await say(name,'!hunt');
  now+=6200;
  await page.waitForFunction(old=>document.querySelector('#winter-duty').innerText!==old,duty);
  await capture(390,844,'changed');
  // Check a real rescuer window and that the board handles a long display
  // name or the viewer's enlarged browser font without horizontal scrolling.
  now+=16000;
  await page.getByRole('button',{name:/^Copy !rescue\b/}).waitFor();
  assert.match(await at('#winter-alert').innerText(),/!rescue/);
  await capture(390,844,'flare');
  await capture(1024,600,'flare');
  await page.addStyleTag({content:':root {font-size: 25px !important}'});
  await capture(375,812,'large-text');
  await page.reload();
  await at('#dashboard').waitFor();
  await post('games',{action:'pause'});
  await page.waitForFunction(()=>document.querySelector('#phase').dataset.phase==='paused');
  assert.equal(await at('#dashboard .choice:visible').count(),0);
  await post('games',{action:'resume'});
  await at('#dashboard .choice:visible').first().waitFor();
  await post('games',{action:'finish'});
  await page.waitForFunction(()=>document.querySelector('#phase').dataset.phase==='ended');
  assert.equal(await at('#dashboard .choice:visible').count(),0);
  await at('#logout').tap();
  await at('#gate').waitFor();
  assert.doesNotMatch(await at('body').textContent(),/Cedar/);
  assert.ok(traffic.every(path=>new URL(path).origin===origin&&
    /^\/(play\/(village|login|status|logout)|player\.(css|js))$/.test(new URL(path).pathname)),traffic);
  assert.deepEqual(errors,[]);
  console.log('Passed rehearsal sign-in, copy, real chat state change, both layouts, pause, resume and sign-out.');
}finally{
  await browser.close();
  await app.close();
}
