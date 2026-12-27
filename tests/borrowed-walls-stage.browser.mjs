// Run from an isolated copy. All chat uses the room's local provider. The
// synthetic origin has no server, cookies or access to external resources.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {roomTrace,secondBell} from './helpers/borrowed-walls.mjs';
import {broadcastScene} from '../public/games/stage.js';

const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2],errors=[],figures=[];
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
      if(/^\/(games|vendor)\/[a-z0-9_.\/-]+\.js$/i.test(path)){
        return route.fulfill({contentType:'text/javascript',body:await readFile('public'+path)});
      }
    }
    errors.push('Unexpected request '+url);
    return route.abort();
  });
  await page.goto('http://127.0.0.1/');
  async function mount(fallback=false){
    await page.evaluate(async fallback=>{
      const {createWalls}=await import('/games/borrowed-walls-stage.js');
      window.layout=(await import('/games/borrowed-walls-layout.js')).layoutWalls;
      window.contexts=[];
      const get=HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext=function(type,...args){
        if(type==='webgl2'&&fallback)return null;
        const ctx=get.call(this,type,...args);
        if(type==='webgl2'&&ctx)contexts.push(ctx);
        return ctx;
      };
      try{
        window.views=['main','aside'].map(sel=>createWalls(document.querySelector(sel),{manual:true}));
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
  async function shot(room,t,title){
    room.at(t);
    const v=room.snapshot(),walls=v.scene.walls,n=walls.seats.length;
    assert.equal(walls.t,t);
    const files=[];
    for(const tall of [false,true]){
      const scene=broadcastScene(v,tall);
      const result=await page.evaluate(({scene,tall,phase,save})=>{
        const a=views[+tall],before=JSON.stringify(scene);
        a.update({scene,phase});a.drawAt(scene.walls.t);
        const canvas=a.canvas,c=canvas.getContext('2d'),{width,height}=canvas;
        const map=layout(scene.walls,width,height),palette=new Set();
        const bytes=c.getImageData(0,0,width,height).data;
        for(let i=0;i<bytes.length;i+=4092)palette.add(bytes[i]*256+bytes[i+1]);
        return {width,height,owners:map.lots.map(p=>p.n),palette:palette.size,
          unchanged:JSON.stringify(scene)===before,renderer:canvas.dataset.renderer,
          png:save?canvas.toDataURL().split(',')[1]:null};
      },{scene,tall,phase:v.phase,save:!!out});
      assert.deepEqual([result.width,result.height],tall?[1080,1920]:[1920,1080]);
      assert.ok(result.unchanged&&result.palette>100);
      assert.deepEqual(result.owners,walls.seats.map(s=>s.n));
      if(title==='No WebGL')assert.equal(result.renderer,'canvas');
      const file=n+'-'+t+'-'+title.toLowerCase().replaceAll(' ','-')+'-'+(tall?'portrait':'landscape')+'.png';
      if(out)await writeFile(join(out,file),Buffer.from(result.png,'base64'));
      files.push(file);
    }
    console.log(n,t,title);
    figures.push('<section><h2>'+n+' households · '+Math.floor(t/60000)+':'+String(Math.floor(t/1000)%60).padStart(2,'0')+
      ' · '+title+'</h2><div>'+files.map(f=>'<a href="'+f+'"><img loading="lazy" alt="'+f+'" src="'+f+'"></a>').join('')+'</div></section>');
    return walls;
  }
  await shot(roomTrace(0),0,'Waiting');
  for(const anonymous of [false,true]){
    const r=roomTrace(20,{anonymous});
    r.send(16,'!me',76000);
    const m=await shot(r,77000,anonymous?'Anonymous locator':'Named locator');
    assert.equal(m.locator.n,16);assert.deepEqual(m.locator.targets,['G2']);
    assert.equal(m.locator.label.includes('Cottager'),!anonymous);
  }
  const r=secondBell();
  assert.equal((await shot(r,105000,'Short gate')).fronts[0].arrived,5);
  r.send(17,'!strip G2',110000);
  assert.equal((await shot(r,114000,'Cart on the road')).fronts[0].committed,8);
  assert.equal((await shot(r,118000,'Beam arrived')).fronts[0].arrived,8);
  assert.equal((await shot(r,125000,'Cold clock')).seats[16].coldAt,180000);
  r.send(8,'!host 17',137000);
  assert.equal((await shot(r,137600,'Two lanterns')).seats[7].guest,17);
  r.send(8,'!watch M3',150000);
  assert.equal((await shot(r,153000,'Neighbour returns the favour')).seats[7].dispatch.favour,17);
  const late=secondBell();
  late.send(17,'!strip G2',117001);
  assert.equal((await shot(late,125000,'Late roof kept')).seats[16].roof,'intact');
  for(const repair of [false,true]){
    const cold=secondBell();
    cold.send(17,'!strip G2',110000);
    if(repair){cold.send(17,'!mend',150000);await shot(cold,169000,'Mending')}
    assert.equal((await shot(cold,180000,repair?'Repaired':'Shuttered')).seats[16].eliminated,!repair);
  }
  const cancelled=secondBell();
  cancelled.room.control({action:'finish'});
  assert.equal((await shot(cancelled,105000,'Host closed')).ending,'closed');
  const score=secondBell();
  score.send(3,'!score');
  assert.equal((await shot(score,105500,'Personal score')).scoreFor,3);
  score.send(3,'!help');
  await shot(score,106200,'Quick help');
  const rush=roomTrace(99);
  for(let n=1;n<=99;n++)rush.send(n,'!watch '+['G1','B1','M1'][n%3],16000+20*n);
  const wave=await shot(rush,19200,'All guards moving');
  assert.equal(wave.seats.filter(h=>h.dispatch).length,99);
  if(process.argv.includes('--timings')){
    const timings=await page.evaluate(async()=>{
      const intervals=[],cpu=[];
      for(let i=0;i<115;i++){
        const start=performance.now();
        for(const stage of views)stage.drawAt(19200+i*33);
        cpu.push(performance.now()-start);
        await new Promise(resolve=>requestAnimationFrame(resolve));
        intervals.push(performance.now()-start);
      }
      const p95=a=>a.slice(15).sort((a,b)=>a-b)[94];
      return {renderer:views[0].canvas.dataset.renderer,pairedDrawP95Ms:p95(cpu),pairedFrameP95Ms:p95(intervals)};
    });
    console.log('Both canvases, 99 simultaneous guards',timings);
    if(out)await writeFile(join(out,'timings.json'),JSON.stringify(timings,null,2));
  }
  const crowd=roomTrace(99);
  crowd.send(99,'!me',31000);
  await shot(crowd,32000,'Last address');
  assert.equal((await shot(crowd,55000,'Defeat')).ending,'lost');
  const solo=roomTrace(1);
  await shot(solo,10000,'Watch the flags');
  for(const [t,cmd] of [[19,'watch G1'],[80,'watch G2'],[145,'make bread'],[158,'watch M3'],
    [215,'make chain'],[230,'watch B4'],[285,'make stakes'],[300,'watch B5']])solo.send(1,'!'+cmd,t*1000);
  await shot(solo,310000,'Answer the final bell');
  assert.equal((await shot(solo,335000,'Victory')).ending,'won');
  await page.evaluate(()=>{
    for(const ctx of contexts)ctx.getExtension('WEBGL_lose_context')?.loseContext();
    views.reverse();
  });
  await page.emulateMedia({reducedMotion:'reduce'});
  await shot(r,154000,'Resized reduced motion');
  await dispose();
  await page.reload();await mount(true);
  await shot(r,155000,'No WebGL');
  await dispose();
  assert.deepEqual(errors,[]);
  if(out)await writeFile(join(out,'index.html'),'<!doctype html><meta charset="utf-8"><title>Borrowed Walls</title>'+
    '<meta name="viewport" content="width=device-width, initial-scale=1"><style>body{background:#122532;color:#fff5de;margin:3vw;font:16px system-ui}div{display:grid;grid-template-columns:3.16fr 1fr;gap:10px}img{width:100%}h2{font-size:1.18rem;margin:2em 0 .6em}h1{font-family:Georgia}section{border-bottom:1px solid #415366;padding-bottom:1em}a:focus-visible{outline:3px solid #ffd07b}@media(max-width:760px){div{grid-template-columns:1fr}a+a{max-width:400px;margin:auto}}</style>'+
    '<h1>Borrowed Walls</h1><p>Local chat. Both views use the same snapshot. Open any image at native size.</p>'+figures.join(''));
}finally{await browser.close()}
