// Run in an isolated copy. The room receives simulated chat only.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']});
const errors=[],figures=[],cases=['opening','hook','drop','sweep','rescue','final','result'];
const page=await browser.newPage();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
page.on('requestfailed',r=>errors.push(r.url()));
try{
  await page.route('**/*',async r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><main></main><aside></aside>'});
    if(!/^\/(games|vendor)\/[a-z0-9_.\/-]+\.js$/i.test(path))return r.abort();
    return r.fulfill({contentType:'text/javascript',body:await readFile('public'+path)});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    const {createBoss}=await import('/games/boss-stage.js');
    window.views=['main','aside'].map(sel=>createBoss(document.querySelector(sel),{manual:true}));
    await Promise.all(views.map(v=>v.ready));
    window.layout=(await import('/games/boss-layout.js')).layoutBoss;
  });
  // The shared sprite atlas also contains retired accessories. Only Silt
  // should have a tail, and no fighter should assemble a wing layer.
  const accessories=await page.evaluate(async()=>{
    const {champions}=await import('/games/boss-champions.js');
    const {fighterSprites}=await import('/games/boss-fighter-art.js');
    return champions.flatMap(({id})=>Object.keys(fighterSprites(id))
      .filter(part=>/tail|wing|extension/i.test(part)).map(part=>id+'/'+part));
  });
  assert.deepEqual(accessories,['silt/tail']);
  for(const n of [1,20,99]){
    let now=0;
    const room=createGameRoom({clock:()=>now});
    room.control({action:'start',id:'boss'});
    const round=room.current().round;
    const host=cmd=>room.control({action:'practiceBoss',round,cmd});
    const say=(i,text)=>room.receive({name:['VexOnAir','chattyKat','brbCoffee','m1soSoup','tomatoGG','turboToast'][i]||'lurkTV'+i,provider:'local',text,at:now});
    const crew=cmd=>{for(let i=0;i<n;i++)say(i,cmd)};
    const capture=async(name,t)=>{
      now=t+2000;
      const snap=room.snapshot(true),b=snap.scene.boss;
      assert.equal(b.seats.length,n);
      if(name==='hook')assert.ok(b.flights.some(s=>s.n===1&&s.reason==='hook'));
      if(name==='drop')assert.ok(b.flights.some(s=>s.n===1&&s.reply==='drop'&&s.value===0));
      if(name==='sweep')assert.ok(b.guard.sweep);
      if(name==='rescue')assert.ok(b.events.some(e=>e.save)||b.seats.some(p=>p.net));
      if(name==='final')assert.ok(b.final);
      if(name==='result')assert.equal(snap.phase,'ended');
      if(name==='launcher')assert.equal(b.fight.last?.result,'hit');
      if(name==='flurry')assert.equal(b.fight.move?.name,'flurry');
      if(name==='parry')assert.equal(b.fight.last?.result,'parry');
      if(name==='super')assert.equal(b.fight.move?.name,'super');
      const paths=[];
      for(const tall of [false,true]){
        const scene=broadcastScene(snap,tall);
        const result=await page.evaluate(({scene,phase,turn,tall})=>{
          const stage=views[+tall];
          stage.update({scene,phase,turn});
          const c=stage.canvas,frame=layout(c.width,c.height,scene.boss);
          const data=c.getContext('2d').getImageData(0,0,c.width,c.height).data,cols=new Set();
          for(let i=0;i<data.length;i+=4092)cols.add(data[i]*256+data[i+1]);
          return {w:c.width,h:c.height,label:c.getAttribute('aria-label'),seats:frame.markers.map(m=>m.n),
            visible:frame.markers.every(p=>p.x>=p.r&&p.x<=c.width-p.r&&p.y>=p.r&&p.y<=c.height-p.r),
            colors:cols.size,png:c.toDataURL('image/png').split(',')[1]};
        },{scene,phase:snap.phase,turn:snap.turn,tall});
        assert.deepEqual([result.w,result.h],tall?[1080,1920]:[1920,1080]);
        assert.equal(new Set(result.seats).size,n);
        assert.ok(result.visible&&result.colors>80,name+' '+n+' '+result.colors);
        assert.doesNotMatch(result.label,/undefined|NaN|providerId/);
        if(b.fight?.active)assert.match(result.label,/stamina/);
        const path=(tall?'portrait':'landscape')+'-'+n+'-'+name+'.png';
        if(out)await writeFile(join(out,path),Buffer.from(result.png,'base64'));
        paths.push(path);
      }
      figures.push('<article><h2>'+n+' players · '+name+' · '+b.t+' ms</h2><div>'+paths.map(path=>'<a href="'+path+'"><img alt="'+path+'" src="'+path+'"></a>').join('')+'</div></article>');
    };
    crew('!cannon high hook');
    await capture('opening',400);
    now=8500;host('!catch high');
    await capture('hook',17790);
    now=24500;host('!return drop');
    // The high guard recovers from fatigue before the next drop.
    now=31000;crew('!cannon high hook');
    await capture('drop',32750);
    now=37000;host('!sweep low');
    await capture('sweep',38100);
    now=45000;crew('!sling mid spring');
    await capture('rescue',59500);
    now=64000;crew('!cannon mid rubber');
    await capture('final',150500);
    await capture('result',180000);
    // Exercise the streamer's real input path, including a buffered A S D
    // launcher timed for the first cannon impact at match time 2.5 seconds.
    room.control({action:'clear'});
    now=0;
    room.control({action:'start',id:'boss'});
    crew('!cannon high hook');
    const press=(t,press,held=press?[press]:[])=>{
      now=t+2000;
      room.snapshot(true);
      room.control({action:'bossInput',round:room.current().round,held,press});
    };
    press(-1100,'left');
    press(-1000,null);
    await capture('ready',210);
    press(320,'up');
    press(520,'s');
    await capture('air',670);
    press(1150,'down');
    press(1200,'s',['down','s']);
    await capture('low',1370);
    press(1750,'f');
    await capture('guard',1870);
    press(2000,'a');
    await capture('jab',2060);
    press(2120,'s');
    await capture('kick',2240);
    press(2290,'d');
    await capture('launcher',2560);
    press(3000,'right');
    press(3070,null);
    press(3170,'right');
    await capture('dash',3290);
    press(3750,'a');
    press(3840,null);
    press(3910,'a');
    press(4070,'s');
    await capture('flurry',4290);
    if(n===99){
      // Three right-side perfect guards earn the rest of a real super.
      for(const seat of [24,30,36]){
        const t=2500+Math.floor((seat-1)*12000/n);
        press(t-58,'f');
        if(seat===24)await capture('parry',t+45);
        press(t+80,null);
      }
      press(7080,'q');
      await capture('super',7500);
    }
    await capture('finish',180000);
    console.log(n+' viewers · '+cases.join(', ')+' · both layouts');
  }
  if(process.argv.includes('--profile')){
    // Full 3-minute match at the room's 4 Hz snapshot cadence. Time canvas
    // submissions only. Network, compositor and OBS encoding are separate.
    let now=0;
    const r=createGameRoom({clock:()=>now});
    r.control({action:'start',id:'boss'});
    const crowd=()=>{for(let i=1;i<=99;i++)r.receive({provider:'local',name:'acrobat'+i,at:now,text:'!cannon high rubber'})};
    crowd();
    r.control({action:'practiceBoss',cmd:'!catch high',round:r.current().round});
    const costs=[],sessions=[];
    for(let t=0;t<=180000;t+=250){
      now=2000+t;
      if(t&&t%45000===0&&t<180000)crowd();
      const snap=r.snapshot(true);
      if(t<180000)assert.equal(snap.phase,'open');
      else assert.equal(snap.phase,'ended');
      sessions.push({phase:snap.phase,turn:snap.turn,scene:broadcastScene(snap)});
      if(sessions.length===12||t===180000){
        costs.push(...await page.evaluate(steps=>steps.map(v=>{
          const start=performance.now();
          views[0].update(v);
          views[1].update({...v,scene:{...v.scene,viewport:{portrait:true,w:900,h:1600}}});
          return performance.now()-start;
        }),sessions));
        sessions.length=0;
      }
    }
    costs.sort((a,b)=>a-b);
    const timing={snapshots:costs.length,profile:'Combined JS draw time in ms for two layouts, excluding display and encoding',
      median:costs[Math.floor(costs.length*.5)],p95:costs[Math.floor(costs.length*.95)],max:costs.at(-1)};
    console.log(timing);
    if(out)await writeFile(join(out,'profile.json'),JSON.stringify(timing,null,2));
  }
  await page.evaluate(()=>views.forEach(v=>v.destroy()));
  assert.deepEqual(errors,[]);
  if(out)await writeFile(join(out,'index.html'),'<!doctype html><meta charset=utf-8><title>Boss, Catch! · Rehearsal</title><style>body{font:16px system-ui;background:#151329;color:#fff;margin:3%}div{display:grid;grid-template-columns:256fr 81fr;gap:1vw}img{width:100%}article{margin-bottom:5vw}h2{font-size:18px}</style><h1>Boss, Catch! · Rehearsal</h1>'+figures.join(''));
}finally{await browser.close()}
