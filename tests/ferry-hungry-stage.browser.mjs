// Isolated rehearsal only. No HTTP server, accounts or provider connections.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';

const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv.slice(2).find(s=>!s.startsWith('--')),errors=[],figures=[];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.route('**/*',async route=>{
    const url=new URL(route.request().url()),path=url.pathname;
    if(url.origin==='http://127.0.0.1'){
      if(path==='/')return route.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><main></main><aside></aside>'});
      if(/^\/games\/ferry-hungry-(sun|pier|night|food|cooks|kit)\.webp$/.test(path))return route.fulfill({contentType:'image/webp',body:await readFile('public'+path)});
      if(/^\/(games|vendor)\/[a-z0-9_.\/-]+\.js$/i.test(path)){
        return route.fulfill({contentType:'text/javascript',body:await readFile('public'+path).catch(()=>Buffer.alloc(0))});
      }
    }
    errors.push('Unexpected request '+url);
    return route.abort();
  });
  await page.goto('http://127.0.0.1/');
  async function mount(fallback=false){
    await page.evaluate(async fallback=>{
      const {createFerry}=await import('/games/ferry-hungry-stage.js');
      window.layout=(await import('/games/ferry-hungry-layout.js')).layoutFerry;
      window.contexts=[];
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==='webgl2'&&fallback)return null;
        const ctx=get.call(this,type,...args);
        if(type==='webgl2'&&ctx)contexts.push(ctx);
        return ctx;
      };
      try{
        window.views=['main','aside'].map(sel=>createFerry(document.querySelector(sel),{manual:true}));
        await Promise.all(views.map(v=>v.ready));
        if(views.some(v=>v.canvas.dataset.materials!=='ready'))throw Error('Kitchen art unavailable');
      }finally{HTMLCanvasElement.prototype.getContext=get}
    },fallback);
  }
  async function dispose(){
    assert.equal(await page.evaluate(()=>{
      views.forEach(v=>{v.destroy();v.destroy();v.drawAt(0)});
      return document.querySelectorAll('canvas').length;
    }),0);
  }
  await mount();
  const {roomTrace,rescueTrace,serviceTrace}=await import('./helpers/ferry-hungry.mjs');
  const {broadcastScene}=await import('../public/games/stage.js');
  async function shot(v,title,expected=[]){
    const f=v.scene.ferry,files=[];
    for(const tall of [false,true]){
      const scene=broadcastScene(v,tall);
      const result=await page.evaluate(({scene,tall,phase,save})=>{
        const a=views[+tall],before=JSON.stringify(scene);
        const canvas=a.canvas,c=canvas.getContext('2d'),texts=[];
        const native=c.fillText;
        c.fillText=function(value,x,y,maxWidth){
          texts.push({value:String(value),x,y,maxWidth});
          return native.apply(this,arguments);
        };
        const start=performance.now();
        a.update({scene,phase});
        const ms=performance.now()-start;
        c.fillText=native;
        const {width,height}=canvas,bytes=c.getImageData(0,0,width,height).data,palette=new Set();
        for(let i=0;i<bytes.length;i+=4092)palette.add(bytes[i]*256+bytes[i+1]);
        const map=layout(scene.ferry,width,height);
        const hits=s=>texts.filter(t=>Math.abs(t.x-s.x-s.w/2)<2&&Math.abs(t.y-s.y-s.h/2)<4);
        const ids=map.stoves.map(s=>hits(s.labelBounds).find(t=>/^\d{2}/.test(t.value))?.value.slice(0,2));
        return {width,height,ids,palette:palette.size,ms,events:canvas.dataset.events,
          text:texts.map(t=>t.value).join(' | '),
          commands:texts.filter(t=>t.y>=map.bottom.y&&t.value.startsWith('!')).map(t=>t.value),
          unchanged:JSON.stringify(scene)===before,renderer:canvas.dataset.renderer,
          png:save?canvas.toDataURL().split(',')[1]:null};
      },{scene,tall,phase:v.phase,save:!!out});
      assert.deepEqual([result.width,result.height],tall?[1080,1920]:[1920,1080]);
      assert.ok(result.unchanged&&result.palette>100);
      assert.deepEqual(result.ids,f.seats.map(s=>String(s.n).padStart(2,'0')),title);
      assert.deepEqual(result.commands,f.commands,title);
      assert.equal(result.events,f.events.map(e=>e.id).join(','));
      for(const pattern of expected)assert.match(result.text,pattern,title);
      if(title==='No WebGL')assert.equal(result.renderer,'canvas');
      const file=f.seats.length+'-'+f.t+'-'+title.toLowerCase().replaceAll(' ','-')+'-'+(tall?'portrait':'landscape')+'.png';
      if(out)await writeFile(join(out,file),Buffer.from(result.png,'base64'));
      files.push(file);
    }
    console.log(f.seats.length,f.t,title);
    figures.push('<section><h2>'+f.seats.length+' cooks · '+title+'</h2><div>'+files.map(file=>'<a href="'+file+'"><img loading="lazy" alt="'+file+'" src="'+file+'"></a>').join('')+'</div></section>');
    return f;
  }
  await shot(roomTrace(0).snapshot(),'Waiting');
  for(const anonymous of [false,true]){
    const solo=roomTrace(1,{anonymous});
    solo.send(1,'!cook egg',13000);
    solo.at(21000);
    await shot(solo.snapshot(),anonymous?'Solo hidden names':'Solo pantry');
    solo.send(1,'!finish rice',34000);
    solo.at(48000);
    const first=await shot(solo.snapshot(),anonymous?'One meal anonymous':'One meal');
    assert.equal(first.manifest.real,1);
    assert.equal(first.manifest.boxes,1);
    for(const count of [20,99]){
      const frame=await shot(rescueTrace(count,{anonymous}),anonymous?'Anonymous heat':'Choose a partner');
      assert.equal(frame.seats[11].pan.burnAt,92000);
    }
  }
  // A locator can keep its outline without hiding somebody else's score.
  const scores=roomTrace(2,{bot:false});
  scores.send(1,'!rush rice',1000);
  scores.send(2,'!cook egg',1000);
  scores.send(2,'!me',12500);
  scores.send(1,'!score',13000);
  await shot(scores.snapshot(),'Score after locator',[/01\s+·\s+Cook1/,/0 tips/,/! 28s/]);
  scores.send(2,'!pass 01',14000);
  scores.send(1,'!score',15000);
  await shot(scores.snapshot(),'Score during pass',[/01\s+·\s+Cook1/,/0 tips/,/↔02/]);
  const flight=rescueTrace(20,{at:84000});
  assert.ok((await shot(flight,'Catch')).flights.some(f=>f.cooks.join(',')==='17,12'));
  const served=await shot(rescueTrace(20,{at:87000}),'Saved');
  assert.equal(served.manifest.served,37);
  assert.ok(served.events.some(e=>e.kind==='dish'&&e.spare===5000));
  await shot(rescueTrace(20,{at:93000,miss:true}),'Miss');
  const failed=roomTrace(99);
  failed.send(99,'!rush egg',12000);
  failed.send(99,'!rush noodles',112000);
  failed.send(98,'!rush egg',130000);
  failed.send(97,'!me',152000);
  assert.ok((await shot(failed.snapshot(),'Closed and urgent')).seats[98].eliminated);
  failed.at(330000);
  assert.equal((await shot(failed.snapshot(),'Defeat')).ending.win,false);
  const crossing=await shot(serviceTrace(20,{strategy:'paired',at:259000}),'Last crossing');
  assert.ok(crossing.flights.some(f=>f.dueAt-f.committedAt===12000));
  assert.equal((await shot(serviceTrace(1),'Victory')).ending.win,true);
  const rush=serviceTrace(99,{strategy:'paired',at:37000});
  assert.ok((await shot(rush,'Mass dispatch')).flights.length>=49);
  if(process.argv.includes('--timings')){
    const metrics=await page.evaluate(async long=>{
      const intervals=[],draw=[];
      let last=performance.now(),begin=last;
      do{
        await new Promise(resolve=>requestAnimationFrame(resolve));
        const now=performance.now();
        if(now-last<30)continue;
        for(const a of views)a.drawAt(37000+((now-begin)%2800));
        draw.push(performance.now()-now);
        intervals.push(now-last);last=now;
      }while(long?last-begin<60000:intervals.length<115);
      const p95=a=>a.slice(15).sort((a,b)=>a-b)[Math.floor(.95*(a.length-15))];
      return {renderer:views[0].canvas.dataset.renderer,duration:last-begin,
        samples:intervals.length,drawP95:p95(draw),frameP95:p95(intervals)};
    },process.argv.includes('--minute'));
    console.log(metrics);
    if(out)await writeFile(join(out,'timings.json'),JSON.stringify(metrics,null,2));
  }
  await page.evaluate(()=>{
    for(const ctx of contexts)ctx.getExtension('WEBGL_lose_context')?.loseContext();
    views.reverse();
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await shot(flight,'Resized reduced motion');
  await dispose();
  await page.reload();await mount(true);
  await shot(flight,'No WebGL');
  await dispose();
  assert.deepEqual(errors,[]);
  if(out)await writeFile(join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>Ferry Hungry</title>'+
    '<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#0e2334;color:#fff6d2;margin:3vw;font:16px system-ui}div{display:grid;grid-template-columns:3.16fr 1fr;gap:10px}img{width:100%}h2{font-size:1.18rem;margin:2em 0 .6em}section{border-bottom:1px solid #415366;padding-bottom:1em}a:focus-visible{outline:3px solid #ffd07b}@media(max-width:760px){div{grid-template-columns:1fr}a+a{max-width:400px;margin:auto}}</style>'+
    '<h1>Ferry Hungry</h1><p>Local chat. Both views use the same snapshot. Open each for native size.</p>'+figures.join(''));
}finally{await browser.close()}
