// Run inside a disposable Lyv copy. Only real room commands change game state.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';
const {chromium}=createRequire(process.env.LYV_PW||new URL('../.agents/package.json',import.meta.url))('playwright');
const out=process.argv[2];
if(out)await mkdir(out,{recursive:true});
const browser=await chromium.launch({channel:'chrome',args:['--enable-unsafe-swiftshader','--disable-background-networking']});
const errors=[];
const page=await browser.newPage({viewport:{width:1920,height:1080}});
page.on('pageerror',e=>errors.push(e.message));
page.on('console',e=>{if(e.type()==='error')errors.push(e.text())});
const names=['foxgloveGG','toastyTV','xMochi','kettlePog','miso_soup','tinyBeans','RaePlays','orbit_chai','ggToast','junoXD'];
async function render(v,name,tall){
  const snap=await page.evaluate(({scene,phase,turn})=>{
    stage.update({scene,phase,turn});
    const c=document.querySelector('canvas'),ctx=c.getContext('2d');
    const pixels=ctx.getImageData(0,0,c.width,c.height).data;
    const colours=new Set();
    for(let i=0;i<pixels.length;i+=4664)colours.add(pixels[i]*256+pixels[i+1]);
    return {width:c.width,height:c.height,colors:colours.size,label:c.getAttribute('aria-label'),renderer:c.dataset.renderer,photo:c.toDataURL()};
  },{scene:broadcastScene(v,tall),phase:v.phase,turn:v.turn});
  assert.equal(snap.width,tall?1080:1920);
  assert.equal(snap.height,tall?1920:1080);
  assert.ok(snap.colors>180);
  assert.match(snap.label,new RegExp(v.scene.wagons.seats.length+' wagons'));
  assert.doesNotMatch(snap.label,/undefined|NaN|private-author/);
  if(out)await writeFile(join(out,(tall?'tall-':'wide-')+name+'.png'),Buffer.from(snap.photo.split(',')[1],'base64'));
  return snap.renderer;
}
try{
  await page.route('**/*',async r=>{
    const u=new URL(r.request().url());
    if(u.pathname==='/')return r.fulfill({contentType:'text/html',body:'<style>body{margin:0}</style><main></main>'});
    if(!/^\/(games|vendor)\/[a-z0-9_./-]+\.js$/i.test(u.pathname))return r.abort();
    return r.fulfill({contentType:'text/javascript',body:await readFile(new URL('../public'+u.pathname,import.meta.url))});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{window.__wagonsCapture=true;window.stage=(await import('/games/wagons-stage.js')).createWagons(document.querySelector('main'))});
  async function both(v,name){
    const driver=await render(v,name,false);
    assert.equal(await render(v,name,true),driver);
    console.log(name,v.scene.wagons.seats.length,driver,v.scene.wagons.chairs,v.scene.wagons.ending);
  }
  for(const count of [1,20,99]){
    let t=1000;
    const room=createGameRoom({clock:()=>t,random:()=>0});
    room.control({action:'start',id:'wagons'});
    const say=(n,text)=>room.receive({provider:'twitch',authorId:'private-author-'+n,name:names[(n-1)%10]+(n>10?n:''),at:t,text});
    const snap=()=>room.snapshot(true);
    if(count===1)await both(snap(),'waiting');
    for(let n=1;n<=count;n++)say(n,'!join');
    for(let k=1;k<=3;k++){
      t=1000+(k-1)*110000+2500;
      for(let n=1;n<=count;n++)say(n,'!gift '+k+' '+(n%2?'new':'pack'));
      t+=1200;
      for(let n=2;n<=count;n+=2)say(n,'!lend '+k+' '+(n-1));
      if(count%2)say(count,'!echo '+k);
      if(count===1&&k===1)await both(snap(),'solo-echo');
      t+=13200;
      const state=snap().scene.wagons;
      assert.equal(state.chairs,count);
      for(const p of state.seats){
        if(p.n%3!==0)say(p.n,'!trail '+k+' '+state.sites.find(s=>s.clue===p.clue).place);
      }
      say(count,'!me');
      await both(snap(),count+'-stop'+k);
      // Exercise the largest possible simultaneous movement on each terrain.
      t+=6100;
      for(let n=1;n<=count;n++)say(n,'!fish '+k);
      t+=2900;
      const anglers=snap();
      assert.ok(anglers.scene.wagons.seats.every(a=>a.nature.action==='fish'));
      await both(anglers,count+'-cast'+k);
      t+=3400;
      for(let n=1;n<=count;n++)say(n,(k===2?'!forage ':'!plant ')+k);
      t+=6400;
      if(k===3){
        for(let n=1;n<=count;n++)say(n,'!forage 3');
        t+=6400;
      }
      for(let n=1;n<=count;n++)say(n,'!build '+k+' '+['pond','nest','garden'][k-1]);
      assert.ok(snap().scene.wagons.seats.every(a=>a.nature.homes.length===k));
      if(k===1){
        t+=2500;
        const gardens=snap();
        assert.ok(gardens.scene.wagons.seats.every(a=>a.nature.visitors.includes('duck')));
        await both(gardens,count+'-ponds');
      }
    }
    t=337000;
    await both(snap(),count+'-supper');
    t=361000;
    assert.equal(snap().end,'won');
    room.control({action:'clear'});
    room.control({action:'start',id:'wagons'});
    say(1,'!join');say(1,'!gift 1 bell');
    assert.equal(snap().scene.wagons.seats[0].gift,null);
    t+=361000;assert.equal(snap().end,'lost');
  }
  assert.deepEqual(errors,[]);
} finally {await browser.close()}
