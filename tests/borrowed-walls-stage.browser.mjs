// Run from an isolated copy with LYV_PW pointing to Playwright's package.
// Pass a directory to save a paired review gallery. No providers or servers.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {roomTrace} from './helpers/borrowed-walls.mjs';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';

const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv.slice(2).find(a=>!a.startsWith('--')),errors=[],figures=[];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']});
try{
  const page=await browser.newPage({serviceWorkers:'block'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin==='http://127.0.0.1'){
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><main></main><aside></aside>'});
      if(/^\/games\/borrowed-walls-[a-z-]+\.js$/.test(path)){
        return route.fulfill({contentType:'text/javascript',body:await readFile('public'+path)});
      }
    }
    errors.push('Unexpected request '+url);
    return route.abort();
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    const {createWalls}=await import('/games/borrowed-walls-stage.js');
    window.layout=(await import('/games/borrowed-walls-layout.js')).layoutWalls;
    window.views=['main','aside'].map(sel=>createWalls(document.querySelector(sel),{manual:true}));
    await Promise.all(views.map(v=>v.ready));
  });

  async function shot(v,title){
    const w=v.scene.walls,n=w.seats.length,pair=[],files=[];
    for(const portrait of [false,true]){
      const scene=broadcastScene(v,portrait);
      assert.doesNotMatch(JSON.stringify(scene),/private-|receipt-|authorId|providerId|channelId|practiceSeats/);
      const result=await page.evaluate(({scene,portrait,phase,save})=>{
        const a=views[+portrait],before=JSON.stringify(scene);
        a.update({scene,phase});
        const canvas=a.canvas,c=canvas.getContext('2d'),{width,height}=canvas;
        const palette=new Set(),bytes=c.getImageData(0,0,width,height).data;
        for(let i=0;i<bytes.length;i+=4092)palette.add(bytes[i]*256+bytes[i+1]);
        // Compare an unoccupied strip of terrain to distinguish the two
        // painted worlds even when both layouts use the same HUD.
        const pixels=c.getImageData(64,Math.floor(height*.25),30,40).data;
        return {width,height,owners:layout(scene.walls,width,height).seats.map(p=>p.n),
          unchanged:JSON.stringify(scene)===before,ready:canvas.dataset.ready,
          palette:palette.size,terrain:pixels.reduce((a,b)=>a+b,0),
          label:canvas.getAttribute('aria-label'),png:save?canvas.toDataURL().split(',')[1]:null};
      },{scene,portrait,phase:v.phase,save:!!out});
      assert.deepEqual([result.width,result.height],portrait?[1080,1920]:[1920,1080]);
      assert.equal(result.ready,'true');
      assert.ok(result.unchanged&&result.palette>100);
      assert.deepEqual(result.owners,w.seats.filter(s=>!s.parked).map(s=>s.n));
      assert.match(result.label,/The Empty Saddle/);
      assert.ok(result.label.includes('Day '+w.day));
      pair.push(result.terrain);
      const file=n+'-'+w.t+'-'+title.toLowerCase().replaceAll(' ','-')+'-'+(portrait?'portrait':'landscape')+'.png';
      if(out)await writeFile(join(out,file),Buffer.from(result.png,'base64'));
      files.push(file);
    }
    figures.push('<section><h2>'+n+' envoys, '+title+'</h2><div>'+files.map(f=>'<a href="'+f+'"><img loading="lazy" alt="'+f+'" src="'+f+'"></a>').join('')+'</div></section>');
    return pair;
  }

  // Both waiting rooms have the same clock, HUD, first edict and weather.
  const waiting=roomTrace(0);
  const summer=await shot(waiting.snapshot(),'Summer valley');
  const other=createGameRoom({clock:()=>100000,random:()=>15/4294967296});
  other.control({action:'start',id:'borrowed-walls'});
  const autumn=await shot(other.snapshot(true),'Autumn and highlands');
  assert.ok(summer.every((value,i)=>value!==autumn[i]));
  assert.deepEqual(await shot(waiting.snapshot(),'Rematch'),summer);

  const solo=roomTrace(1);
  solo.send(1,'!ride ford',5000);
  solo.at(7000);
  await shot(solo.snapshot(),'Riding to the ford');
  solo.at(42000);
  assert.equal(solo.read().crowns.hart,1);
  await shot(solo.snapshot(),'First crown');
  solo.at(210000);
  await shot(solo.snapshot(),'Succession');

  const r=roomTrace(20);
  r.send(1,'!pact 4',4000);
  r.send(4,'!pact 1',5500);
  assert.equal(r.read().seats[0].pact,4);
  await shot(r.snapshot(),'A divided pact');
  r.send(1,'!bribe',8000);
  await shot(r.snapshot(),'Bought influence');
  r.send(2,'!ride keep',10000);
  r.send(2,'!expose',15500);
  await shot(r.snapshot(),'Open books');
  r.send(3,'!score',17000);
  assert.equal(r.read().scoreFor,3);
  await shot(r.snapshot(),'Personal score');
  r.send(3,'!help',24000);
  assert.ok(r.read().showHelp);
  await shot(r.snapshot(),'Quick help');
  r.send(16,'!me',34000);
  assert.equal(r.read().locator.label,'rider16');
  await shot(r.snapshot(),'Named locator');
  r.room.control({action:'pause'});
  await shot(r.snapshot(),'Paused council');
  r.room.control({action:'finish'});
  await shot(r.snapshot(),'Host closed');

  const crowd=roomTrace(99,{anonymous:true});
  for(const h of crowd.read().seats)crowd.send(h.n,'!ride '+(h.site==='keep'?'ford':'keep'),10000);
  crowd.send(99,'!me',12000);
  const v=crowd.snapshot();
  assert.equal(v.scene.walls.seats.filter(h=>h.arriveAt>12000).length,99);
  assert.equal(v.scene.walls.locator.label,'Player 99');
  assert.doesNotMatch(JSON.stringify(broadcastScene(v)),/rider\d+/i);
  await shot(v,'All riders moving');
  if(process.argv.includes('--timings')){
    const times=await page.evaluate(async()=>{
      const samples=[];
      for(let i=0;i<105;i++){
        const start=performance.now();
        views.forEach(stage=>stage.drawAt(12000+i*16));
        if(i>=5)samples.push(performance.now()-start);
        await new Promise(resolve=>requestAnimationFrame(resolve));
      }
      return samples.sort((a,b)=>a-b)[94];
    });
    console.log('99 simultaneous riders, paired draw p95 ms',times);
  }
  crowd.at(15000);
  await shot(crowd.snapshot(),'Crowded keep');
  await page.evaluate(()=>views.reverse());
  await page.emulateMedia({reducedMotion:'reduce'});
  await shot(v,'Resized reduced motion');
  assert.ok(await page.evaluate(()=>views.every(a=>{
    const before=a.canvas.toDataURL();
    a.drawAt(13900);
    return a.canvas.toDataURL()===before;
  })));
  assert.equal(await page.evaluate(()=>{
    views.forEach(v=>{v.destroy();v.destroy();v.drawAt(0)});
    return document.querySelectorAll('canvas').length;
  }),0);
  assert.deepEqual(errors,[]);
  console.log(figures.length+' paired court captures passed at 1920 × 1080 and 1080 × 1920.');
  if(out)await writeFile(join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>The Empty Saddle</title>'+
    '<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#171411;color:#fff5de;margin:3vw;font:16px system-ui}div{display:grid;grid-template-columns:3.16fr 1fr;gap:10px}img{width:100%}h2{font-size:1.18rem;margin:2em 0 .6em}h1{font-family:Georgia}section{border-bottom:1px solid #746044;padding-bottom:1em}a:focus-visible{outline:3px solid #ffd07b}@media(max-width:760px){div{grid-template-columns:1fr}a+a{max-width:400px;margin:auto}}</style>'+
    '<h1>The Empty Saddle</h1><p>Local chat. Both views use the same snapshot. Open any image at native size.</p>'+figures.join(''));
}finally{await browser.close()}
