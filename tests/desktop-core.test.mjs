import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {request} from 'node:http';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLyvServer} from '../server.mjs';
import {integrationAction} from '../src/show.mjs';

async function setup(t) {
  const dir=mkdtempSync(join(tmpdir(),'lyv-desktop-'));
  const calls=[];
  const app=createLyvServer({file:join(dir,'state.json'),yapRequest:async (url,opts)=>{
    calls.push([String(url),opts.body]);
    return Response.json({product:'Yap!',paused:false,muted:false});
  }});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async()=>{await app.close();rmSync(dir,{recursive:true,force:true});});
  const port=app.server.address().port;
  const host='mymio.localhost:'+port;
  const ask=(path,headers={},body)=>new Promise((resolve,reject)=>{
    const req=request({host:'127.0.0.1',port,path,method:body?'POST':'GET',
      headers:{host,...headers}},res=>{
      let data='';
      res.on('data',chunk=>data+=chunk);
      res.on('end',()=>resolve({status:res.statusCode,location:res.headers.location,data}));
    });
    req.on('error',reject);
    req.end(body&&JSON.stringify(body));
  });
  return {host,calls,ask};
}

test('named desktop origin accepts same-origin controls, rejects lookalikes and other app origins',async t=>{
  const {ask,host}=await setup(t);
  assert.equal((await ask('/',{origin:'http://'+host})).status,200);
  for (const bad of ['mymio.localhost.invalid','anything.localhost','mymio.local','127.0.0.1.invalid']) {
    assert.equal((await ask('/api/session',{host:bad})).status,403);
  }
  assert.equal((await ask('/api/session',{origin:'http://mymio.localhost:8765'})).status,403);
  for (const [path,target] of Object.entries({
    '/lyv/':'/?mode=live','/launchpad/?secret=no':'/?mode=live#launchpad',
    '/trivioza/studio?mode=rehearsal':'/live/trivioza/?mode=rehearsal',
    '/trivioza/overlay/?token=no':'/trivioza/?mode=live','/yap/':'http://mymio.localhost:8765/live/streamer/',
  })) assert.equal((await ask(path)).location,target);
});

test('Core operations require an explicit live session, desktop action token and live query',async t=>{
  const {ask,host,calls}=await setup(t);
  const token=JSON.parse((await ask('/api/session')).data).actionToken;
  const headers={'content-type':'application/json',origin:'http://'+host,'x-lyv-action':token,'x-lyv-mode':'live'};
  const call=(override={},mode='live')=>ask('/api/yap?mode='+mode,{...headers,...override},{operation:'connect'});
  for (const response of [await call({'x-lyv-mode':'rehearsal'}),await call({},'rehearsal'),await call({'x-lyv-action':''})]) {
    assert.equal(response.status,403);
  }
  assert.equal(calls.length,0);
  assert.equal((await call()).status,200);
  assert.equal(calls.length,1);
  const action={type:'integration.run',target:'yap',operation:'pause'};
  assert.deepEqual(integrationAction(action),action);
  assert.throws(()=>integrationAction({...action,operation:'assist'}));
  assert.throws(()=>integrationAction({...action,operation:'connect'}));
});
