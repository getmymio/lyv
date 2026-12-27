// Local simulated chat only. Optional argument is the destination for both views.
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2],errors=[],gallery=[];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--disable-background-networking','--mute-audio']});
try{
 const p=await browser.newPage();
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',async r=>{
   const path=new URL(r.request().url()).pathname;
   if(path==='/')return r.fulfill({contentType:'text/html',body:'<body style="margin:0"><main></main></body>'});
   if(!/^\/games\/cork-[a-z-]+\.(js|webp)$/.test(path))return r.abort();
   return r.fulfill({contentType:path.endsWith('.js')?'text/javascript':'image/webp',body:await readFile(new URL('../public'+path,import.meta.url))});
 });
 await p.goto('http://127.0.0.1/');
 await p.evaluate(async()=>{
   const {createCork}=await import('/games/cork-stage.js');
   window.stage=createCork(document.querySelector('main'),{manual:true});await stage.ready;
 });
 const viewers=['mothTV','gg_Biscuit','ctrlAltTea','heyNori','BobaRune','gr1t_tv','toastAFK','cr1tBaker','ByteBard','noScope_','emberOwO','Catjam','ThrowKat','Oat_Milk','Hello_LAG','just_lurk','FrogVibe','SodaKicks','Soup4gg','astroMint'];
 for(const [count,campaign] of [[20,'europe'],[1,'europe'],[3,'undermine'],[20,'zaun'],[99,'europe'],[99,'undermine'],[0,'europe']]){
   let now=10000;
   const room=createGameRoom({clock:()=>now,random:()=>.18});
   room.control({action:'start',id:'cork',campaign,visible:true});
   function say(i,text){
     const name=viewers[i%20]+(i<20?'':Math.floor(i/20));
     room.receive({name,provider:'local',text,at:now});
   }
   for(let i=0;i<count;i++)say(i,'!join');
   now+=1200;
   for(let i=0;i<count;i+=2)say(i,i%4?'!brew hush':'!brew hush back 41');
   async function take(name){
     const v=room.snapshot(true);
     assert.equal(v.crew.length,count);
     const key=[campaign,count,name].join('-');
     for(const portrait of [false,true]){
       const scene=broadcastScene(v,portrait);
       const [width,height]=portrait?[1080,1920]:[1920,1080];
       await p.setViewportSize({width,height});
       const {ready,src,w,h}=await p.evaluate(view=>{
         stage.update(view);
         const cv=stage.canvas;
         return {ready:cv.dataset.ready,src:cv.toDataURL('image/jpeg',.95).split(',')[1],w:cv.width,h:cv.height};
       },{...v,scene});
       assert.equal(ready,'true');
       assert.deepEqual([w,h],[width,height]);
       if(out)await writeFile(join(out,key+(portrait?'-tall':'-wide')+'.jpg'),Buffer.from(src,'base64'));
     }
     gallery.push(key);
   }
   await take('brew');
   if(count===20&&campaign==='europe'){
     now+=800;say(16,'!me');await take('marked');
     now=70000;room.tick();await take('returns');
     now+=1000;say(1,'!mend 17 43');now=100501;room.tick();await take('mended');
     now=440000;room.tick();await take('results');
   }
 }
 await p.evaluate(()=>stage.destroy());
 assert.deepEqual(errors,[]);
 if(out)await writeFile(join(out,'index.html'),'<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>The Crooked Cork</title><style>body{margin:2%;background:#211610;color:#ebcd99;font:18px Georgia}section{display:grid;grid-template-columns:3.16fr 1fr;gap:10px}img{width:100%}</style><h1>The Crooked Cork</h1>'+gallery.map(k=>'<h2>'+k.replaceAll('-',' ')+'</h2><section>'+['wide','tall'].map(o=>'<a href="'+k+'-'+o+'.jpg"><img src="'+k+'-'+o+'.jpg" alt="'+o+'"></a>').join('')+'</section>').join(''));
 console.log(gallery.length,'paired frames, no page errors');
}finally{await browser.close()}
