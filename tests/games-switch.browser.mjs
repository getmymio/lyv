// Reuse the public stage as a host preview, even for consecutive games with
// the same renderer factory. Force SVG so no GPU or remote assets are needed.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile} from 'node:fs/promises';
import {createGameRoom} from '../src/games/room.mjs';
const {chromium}=createRequire(new URL('../.agents/package.json',import.meta.url))('playwright');
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage({reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.route('**/*',async route=>{
    const {pathname}=new URL(route.request().url());
    if(pathname==='/')return route.fulfill({contentType:'text/html',body:'<main></main>'});
    if(pathname==='/games/world3d.js')return route.fulfill({contentType:'text/javascript',body:'export async function createWorld(){return null}'});
    if(!/^\/(games\/|vendor\/three\/)?[a-z0-9.-]+\.js$/.test(pathname))return route.abort();
    return route.fulfill({contentType:'text/javascript',body:await readFile(new URL('../public'+pathname,import.meta.url))});
  });
  await page.goto('http://127.0.0.1/');
  await page.evaluate(async()=>{
    const {stage}=await import('/games/stage.js');
    window.board=stage(document.querySelector('main'));
  });
  for(const id of ['farm','village','farm','climber','dungeon']){
    const room=createGameRoom({clock:()=>1000});
    room.control({action:'start',id});
    room.receive({name:'PixelToast',at:1000,provider:'local',text:'!join'});
    const result=await page.evaluate(v=>{
      window.board.update(v);
      return [document.querySelector('.gm-screen').dataset.game,!!document.querySelector('[data-farm-line]')];
    },room.snapshot(true));
    assert.deepEqual(result,[id,id==='farm']);
  }
  await page.evaluate(()=>window.board.destroy());
  assert.deepEqual(errors,[]);
}finally{await browser.close()}
