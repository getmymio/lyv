// Optional isolated Playwright check. No running server, Twitch connection or system clipboard.
import assert from 'node:assert/strict';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {createGameRoom} from '../src/games/room.mjs';

const {chromium}=await import(process.env.LYV_PLAYWRIGHT?pathToFileURL(process.env.LYV_PLAYWRIGHT):'playwright');
const browser=await chromium.launch({args:['--disable-background-networking','--renderer-process-limit=1']});
try{
  let now=1000;
  const room=createGameRoom({live:true,random:()=>.33,clock:()=>now});
  room.control({action:'start',id:'climber'});
  const say=(n,text)=>room.receive({provider:'twitch',name:'m0thbyte_'+n,authorId:String(n),text,at:now});
  const pass=ms=>{now+=ms;room.tick()};
  const profile=()=>room.profile(room.current().round,'1');
  for(let n=1;n<=99;n++)say(n,'!join');
  let data=profile();
  const page=await browser.newPage({hasTouch:true,viewport:{width:375,height:812},serviceWorkers:'block'});
  page.setDefaultTimeout(4000);
  const at=selector=>page.locator(selector);
  const origin='http://127.0.0.1:43210';
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  await page.addInitScript(()=>Object.defineProperty(navigator,'clipboard',{value:{writeText:async text=>{window.copied=text}}}));
  await page.route('**/*',route=>{
    const {origin:host,pathname}=new URL(route.request().url());
    if(host===origin){
      if(pathname==='/play/status')return route.fulfill({json:data});
      if(pathname==='/play/logout')return route.fulfill({json:{ok:true}});
      const file=pathname==='/play/climber'?'player.html':pathname.slice(1);
      if(['player.html','player.css','player.js'].includes(file))
        return route.fulfill({path:fileURLToPath(new URL('../public/'+file,import.meta.url))});
    }
    errors.push(route.request().url());
    return route.abort();
  });
  async function refresh(next,selector){
    data=next;
    await page.evaluate(()=>document.dispatchEvent(new Event('visibilitychange')));
    await at(selector).waitFor();
  }
  async function check(width,height,stage){
    await page.setViewportSize({width,height});
    assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
    if(await top.count()){
      const box=await top.boundingBox();
      assert.ok(box.y>=0&&box.y+box.height<=height,stage+' suggestion below the fold at '+width);
    }
    assert.deepEqual(await page.evaluate(()=>[...document.querySelectorAll('button,summary')].filter(el=>{
      const r=el.getBoundingClientRect();
      return r.width&&r.height&&(r.width<44||r.height<44);
    }).map(el=>el.innerText)),[]);
    if(process.env.LYV_CAPTURE)await page.screenshot({path:process.env.LYV_CAPTURE+'/'+stage+'-'+width+'.png'});
  }
  await page.goto(origin+'/play/climber');
  await at('#dashboard').waitFor();
  assert.equal(await at('#climb').isVisible(),true);
  const top=at('#choices .recommended');
  assert.equal(await top.locator('code').innerText(),'!vault left');
  assert.equal(await at('#climb-targets button').count(),49);
  await at('#climb-rivals summary').tap();
  await at('#climb-targets button').first().tap();
  assert.equal(await page.evaluate(()=>window.copied),'!push 3');
  await page.evaluate(()=>window.scrollTo(0,0));
  await top.tap();
  assert.equal(await page.evaluate(()=>window.copied),'!vault left');
  if(process.env.LYV_CAPTURE)await at('#toast').waitFor({state:'hidden'});
  say(1,'!vault left');
  for(let i=0;i<6;i++){pass(1000);say(1,'!hop right')}
  pass(10000);
  await refresh(profile(),'#climb-slide:has-text("Right in 6s")');
  assert.match(await at('#climb').innerText(),/Ledge 7/);
  assert.doesNotMatch(await at('#climb-line').innerText(),/Reach ledge 2/);
  assert.ok(await at('#climb-slide').getAttribute('data-risk')!==null);
  assert.equal(await at('#climb-rivals').isVisible(),false);
  for(const [w,h] of [[390,844],[320,640],[280,653],[812,375]])await check(w,h,'warning');
  say(1,'!brace');
  await refresh(profile(),'#prompt:has-text("Stay anchored")');
  assert.equal(await top.count(),0);
  await check(320,640,'anchor');
  room.control({action:'pause'});
  await refresh(profile(),'#phase:has-text("Paused")');
  assert.equal(await at('#choices button').count(),0);
  room.control({action:'resume'});pass(160000);
  await refresh(profile(),'#phase:has-text("Game over")');
  assert.equal(await at('#choices button').count(),0);
  assert.match(await at('#climb').innerText(),/Fallen/);
  room.control({action:'clear'});room.control({action:'start',id:'climber'});
  say(1,'!spikes');say(2,'!spikes');
  for(let i=0;i<190&&!room.snapshot(true).scene.finish;i++){
    pass(800);
    const scene=room.snapshot(true).scene;
    if(scene.units[0].level<27)say(1,'!hop '+(scene.storm.side?'left':'right'));
    say(2,'!hop '+(scene.storm.side?'left':'right'));
  }
  await refresh(profile(),'#climb-window:has-text("15s")');
  assert.equal(await top.locator('code').innerText(),'!hop');
  await check(390,844,'rescue');
  pass(800);say(1,'!hop');
  await refresh(profile(),'#climb-position:has-text("Escaped")');
  assert.equal(await at('#choices button').count(),0);
  await refresh({id:'farm',phase:'open',label:'Worker',personal:[],shared:[],choices:[{cmd:'!feed',label:'Feed'}]},'#choices code:has-text("!feed")');
  assert.equal(await at('#climb').isVisible(),false);
  assert.equal((await at('#climb').textContent()).trim(),'');
  await refresh(profile(),'#climb-position:has-text("Escaped")');
  await at('#logout').tap();
  await at('#gate').waitFor();
  assert.equal((await at('#climb').textContent()).trim(),'');
  assert.equal(await at('main.climber').count(),0);
  assert.deepEqual(errors,[]);
  console.log('Climber panel passed crowd, warning, anchor, pause, defeat, rescue, switch and logout checks.');
}finally{await browser.close()}
