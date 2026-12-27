// Run in a disposable Lyv tree. Send local messages to the real room and render both feeds at the same instant.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2],errors=[],figures=[];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']});
try{
  const page=await browser.newPage();
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
  await page.route('**/*',async r=>{
    const path=new URL(r.request().url()).pathname;
    if(path==='/')return r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><main></main><aside></aside>'});
    if(/^\/games\/millwater-(homes|land|industry|terraces)\.webp$/.test(path))return r.fulfill({contentType:'image/webp',body:await readFile('public'+path)});
    if(!/^\/(games|vendor)\/[a-z0-9_.\/-]+\.js$/i.test(path))return r.abort();
    return r.fulfill({contentType:'text/javascript',body:await readFile('public'+path)});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    const {createMillwater}=await import('/games/millwater-stage.js');
    window.views=['main','aside'].map(sel=>createMillwater(document.querySelector(sel),{manual:true}));
    await Promise.all(views.map(v=>v.ready));
    if(views.some(v=>v.canvas.dataset.materials!=='ready'))throw Error('Missing local Millwater atlas');
    window.layout=(await import('/games/millwater-layout.js')).layoutMillwater;
  });
  const logins=['VexOnAir','chattyKat','brbCoffee','m1soSoup','tomatoGG','turboToast','lurkMode','sourdoughTV','ggWillow','ctrlPigeon','tiny_mic','potatoPc','xxNoScope','toastBRB','PlsNoFlood','omgPixel','itsMochi','cloud_irl','yeetBoat','duskTV'];
  const jobs={B:'mill',P:'works',A:'depot',K:'kiln'};
  for(const n of [20,1,99]){
    let now=50000;
    const room=createGameRoom({clock:()=>now,random:()=>.01});
    room.control({action:'start',id:'millwater',visible:true});
    const say=(i,text)=>room.receive({name:logins[i-1]||'lurkTV'+i,provider:'local',text,at:now});
    const each=fn=>{for(let i=1;i<=n;i++)fn(i)};
    const at=t=>{now=t*1000+50000;room.tick()};
    const shot=async(t,title)=>{
      at(t);
      const v=room.snapshot(true),m=v.scene.millwater;
      assert.equal(m.seats.length,n);
      assert.equal(m.t,t*1000);
      if(t===360){
        assert.equal(m.ending,'won',m.reason);
        if(n===1)assert.ok(m.seats[0].gold);
      }
      const files=[];
      for(const tall of [false,true]){
        const scene=broadcastScene(v,tall);
        const img=await page.evaluate(({scene,tall,phase,turn})=>{
          const a=views[+tall];
          a.update({scene,phase,turn});
          a.drawAt(scene.millwater.t);
          const c=a.canvas,map=layout(scene.millwater,c.width,c.height);
          const bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data,palette=new Set();
          for(let i=0;i<bytes.length;i+=4092)palette.add(bytes[i]*256+bytes[i+1]);
          return {w:c.width,h:c.height,plots:map.lots.map(p=>p.address),palette:palette.size,
            visible:map.lots.every(p=>[p.roofBounds,p.labelBounds].every(b=>b.x>=0&&b.y>=map.hud.top.h&&b.x+b.w<=c.width&&b.y+b.h<=map.hud.bottom.y)),
            png:c.toDataURL().split(',')[1]};
        },{scene,tall,phase:v.phase,turn:v.turn});
        assert.deepEqual([img.w,img.h],tall?[1080,1920]:[1920,1080]);
        assert.deepEqual(img.plots,m.seats.map(p=>p.address));
        assert.ok(img.visible&&img.palette>100,n+' '+t+' '+tall);
        const name=n+'-'+t+'-'+(tall?'portrait':'landscape')+'.png';
        if(out)await writeFile(join(out,name),Buffer.from(img.png,'base64'));
        files.push(name);
      }
      console.log(n,t,m.lit+'/'+m.target,m.spans+'/'+m.required,title);
      figures.push(`<section><h2>${n} ${n===1?'owner':'owners'} · ${Math.floor(t/60)}:${String(t%60).padStart(2,'0')} · ${title}</h2><div>${files.map(f=>'<a href="'+f+'"><img loading="lazy" src="'+f+'" alt="'+f+'"></a>').join('')}</div></section>`);
      return m;
    };
    each(i=>say(i,'!build '+jobs[n===20?'BPABPABKAKBPABPABPAK'[i-1]:'BPABPABPAK'[(i-1)%10]]));
    await shot(5,'Businesses under construction');
    if(n===1){at(12);say(1,'!floor 2');await shot(28,'Waiting for credits');}
    at(60);each(i=>{if(n!==1&&(n!==20||![3,6,10].includes(i)))say(i,'!floor 2')});
    if(n===20){
      at(62);for(const i of [3,6,10])say(i,'!floor 2');
      at(120);say(4,'!fit dynamo');say(8,'!fit oven');
      at(130);for(const i of [1,2,11,12])say(i,'!works tram');
      const low=await shot(265,'Three lofts need power');
      assert.equal(low.lit,37);
      at(270);say(4,'!mode power');
      const flipped=await shot(273,'The mill switches to power');
      assert.equal(flipped.seats.filter(p=>p.missing==='bread').length,3);
      at(276);say(8,'!mode bread');
      assert.equal((await shot(279,'The kiln supplies bread')).lit,40);
      at(280);say(1,'!upgrade');say(12,'!upgrade');
    }else{
      await shot(82,n===1?'A loft under civic supply':'Find the bottlenecks');
      at(120);each(i=>say(i,'!works tram'));
      at(180);each(i=>say(i,'!upgrade'));
      if(n===1){at(212);say(1,'!floor 3')}
      at(n===1?270:235);each(i=>say(i,'!works clock'));
      if(n===99){at(250);say(99,'!me');await shot(251,'Locate the last plot with !me');}
    }
    await shot(340,'Night service');
    await shot(360,'Final inspection');
  }
  await page.evaluate(()=>views.forEach(v=>v.destroy()));
  assert.deepEqual(errors,[]);
  if(out){
    const captions=(await readFile('public/games/millwater.vtt')).toString('base64');
    const films=['','-vertical'].map((suffix,i)=>`<video controls playsinline preload="none" aria-label="${i?'Portrait':'Landscape'} guide" poster="20-279-${i?'portrait':'landscape'}.png" src="../../../public/games/millwater${suffix}.mp4"><track kind="captions" srclang="en" label="English" src="data:text/vtt;base64,${captions}"></video>`);
    await writeFile(join(out,'index.html'),`<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Millwater · Review</title><style>body{margin:3vw auto;background:#102022;color:#fff2ce;width:94%;font:17px system-ui}a{color:#8de4c4}h2{font-size:1.1em;margin-top:2em}div{display:grid;grid-template-columns:3.16fr 1fr;gap:1vw}img,video{width:100%;border-radius:5px}video{background:#071516;aspect-ratio:16/9}video+video{aspect-ratio:9/16}p{line-height:1.6}@media(max-width:700px){div{display:block}}</style>
<h1>Millwater</h1><p><a href="../../../public/games/millwater.mp4">Landscape guide</a> · <a href="../../../public/games/millwater-vertical.mp4">Portrait guide</a> · <a href="../../../public/games/millwater.vtt">English captions</a></p>
<div>${films.join('')}</div>
<p>Local simulated chat. Each pair shows the same instant. Open a frame to inspect it at full size.</p>${figures.join('')}</html>`);
  }
}finally{await browser.close()}
