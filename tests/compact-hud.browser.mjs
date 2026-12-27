// Run with the local Playwright tools. No live channel or desktop server is used.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {createGameRoom} from '../src/games/room.mjs';
import {broadcastScene} from '../public/games/stage.js';
import {design,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';
import {portLabels} from '../public/games/port-ink.js';
import {portLayout} from '../public/games/port-layout.js';

const {chromium}=createRequire(new URL('../.agents/package.json',import.meta.url))('playwright');
const moves={
  tower:['!power','!board','!search','!me'],
  lastshop:['!forge','!ward','!brew','!rune','!rush','!me','!shop'],
  seal:['!guard','!escort','!flank','!ransom'],
  cork:['!brew hush','!brew hush back 41','!brew veil back 41','!me'],
  estate:['!roll','!buy','!bid','!work','!portfolio'],
  rift:['!push','!cut','!guard','!gank','!hunt','!siege']
};
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({reducedMotion:'reduce'}),errors=[];
  page.on('pageerror',e=>errors.push(e.message));
  await page.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<div></div>'});
    if(!/^\/(?:games\/)?[a-z-]+\.(js|webp)$/.test(pathname))return route.abort();
    const contentType=pathname.endsWith('.js')?'text/javascript':'image/webp';
    return route.fulfill({contentType,body:await readFile(new URL('../public'+pathname,import.meta.url))});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    const modules=await Promise.all(['tower','last-shop','seal','cork'].map(id=>import('/games/'+id+'-stage.js')));
    const {createTower,createLastShop,createSeal,createCork}=Object.assign({},...modules);
    window.factories={tower:createTower,lastshop:createLastShop,seal:createSeal,cork:createCork};
  });
  for(const [id,commands] of Object.entries(moves)){
    let now=1000;
    const room=createGameRoom({clock:()=>now,random:()=>.42});
    room.control({action:'start',id});
    const count=id==='rift'?50:99;
    for(let n=1;n<=count;n++){
      room.receive({at:now,provider:'local',name:'WillowFox'+n,text:id==='seal'?'!guard':'!join'});
    }
    now+=3000;
    const v=room.snapshot(true);
    assert.equal(v.players,count);
    for(const portrait of [false,true]){
      const scene=broadcastScene(v,portrait);
      const [width,height]=portrait?[1080,1920]:[1920,1080];
      await page.setViewportSize({width,height});
      let labels;
      if(id==='estate'||id==='rift'){
        labels=id==='estate'?portLabels(portLayout(scene),scene,v):names(design(scenes.rift,scene));
        assert.equal(labels.match(/data-nameplate=/g)?.length,count,id);
        assert.equal(labels.match(/data-username=/g)?.length,count,id);
      }else{
        const painted=await page.evaluate(snapshot=>{
          const stage=window.factories[snapshot.id](document.querySelector('div'));
          const proto=CanvasRenderingContext2D.prototype,draw=proto.fillText,text=[];
          // Capture the actual strings drawn into cached badges, including shortened handles.
          proto.fillText=function(value,...args){
            text.push(String(value));
            return draw.call(this,value,...args);
          };
          try{stage.update(snapshot)}finally{proto.fillText=draw;stage.destroy()}
          return text;
        },{...v,scene});
        assert.equal(painted.filter(line=>line.includes('Wi')).length,count,id+' visible names at '+width);
        labels=painted.join(' ');
      }
      for(const cmd of commands)assert.ok(labels.includes(cmd),id+' missing '+cmd+' at '+width);
    }
  }
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
