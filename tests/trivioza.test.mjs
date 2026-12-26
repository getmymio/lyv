import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import test from 'node:test';
import {createLyvServer} from '../server.mjs';
import {findPython} from '../src/python-finder.mjs';

const agent = fileURLToPath(new URL('../mymio-core/agent.py',import.meta.url));

async function waitForCore(file, child) {
  for (let attempt = 0; attempt < 100; attempt++) {
    assert.equal(child.exitCode,null,'The MyMio Core agent exited before advertising its service.');
    try {
      return JSON.parse(await readFile(file+'.core.json','utf8'));
    } catch (error) {
      if (error.code !== 'ENOENT') throw error;
    }
    await delay(30);
  }
  assert.fail('MyMio Core did not advertise its endpoint.');
}

test('Trivioza serves all seven quiz formats and separates rehearsal from Twitch and OBS Live', async t => {
  const python=await findPython();
  if(!python)return t.skip('Requires Python 3.11+ with SQLite for Trivioza');
  const directory = await mkdtemp(join(tmpdir(),'lyv-trivioza-'));
  const file = join(directory,'workspace.json');
  const core = spawn(python,['-I','-B',agent,file],{stdio:['ignore','ignore','inherit'],windowsHide:true});
  const coreExit = once(core,'exit');
  let app;
  let coreInfo;
  t.after(async () => {
    await app?.close();
    if (core.exitCode === null) {
      if (coreInfo) {
        const quit = await fetch('http://127.0.0.1:'+coreInfo.port+'/quit',{
          method:'POST',headers:{'X-Mymio-Core-Token':coreInfo.token},signal:AbortSignal.timeout(2000),
        }).catch(() => null);
        if (!quit?.ok) core.kill();
      } else core.kill();
    }
    await coreExit;
    await rm(directory,{recursive:true,force:true});
  });
  coreInfo = await waitForCore(file,core);
  const coreUrl = 'http://127.0.0.1:'+coreInfo.port;
  const coreHeaders = {'Content-Type':'application/json','X-Mymio-Core-Token':coreInfo.token};
  const coreRequest = (operation,params={},headers=coreHeaders) => fetch(coreUrl+'/v1/trivioza',{
    method:'POST',headers,body:JSON.stringify({mode:'rehearsal',operation,...params}),
  });
  assert.equal((await coreRequest('state',{}, {'Content-Type':'application/json'})).status,403);
  assert.equal((await coreRequest('state',{}, {...coreHeaders,Origin:'https://example.com'})).status,403);
  let emit;
  const providers = {twitch:{label:'Test Twitch',fields:[],async connect(_, context) {
    emit = context.emit;
    emit({type:'health',status:'ready',chatReady:true,message:'Connected to chat.'});
    return {label:'Quiz channel',capabilities:[]};
  }}};
  async function startLyv() {
    app = createLyvServer({file,providers});
    app.server.listen(0,'127.0.0.1');
    await once(app.server,'listening');
    return 'http://127.0.0.1:'+app.server.address().port;
  }
  let base = await startLyv();
  async function get(path) {
    const response = await fetch(base+path);
    assert.equal(response.status,200,path);
    return response.json();
  }
  const {actionToken} = await get('/api/session');
  async function post(path, value, mode='rehearsal', expected=200, token=actionToken) {
    const response = await fetch(base+path,{method:'POST',headers:{
      'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':mode,
    },body:JSON.stringify(value)});
    const result = await response.json();
    assert.equal(response.status,expected,JSON.stringify(result));
    return result;
  }
  const act = (action,payload={},mode) => post('/api/trivioza/control',{action,payload},mode);
  const output = (mode='rehearsal') => get('/trivioza/state?mode='+mode);
  const catalog = await get('/api/trivioza/catalog');
  const formats = ['america','emogenius','feud','jeopardy','millionaire','pointless','price'];
  assert.deepEqual(Object.keys(catalog.formats).sort(),formats);
  assert.ok(catalog.stats.questions > 1000);
  assert.equal((await fetch(base+'/live/trivioza/')).status,200);
  assert.equal((await fetch(base+'/trivioza/')).status,200);
  await post('/api/trivioza/control',{action:'start'},'live',403,'');

  for (const format of formats) {
    await act('configure',{format,mode:'guided'});
    const started = await act('start');
    const round = format === 'jeopardy' ? await act('choose',{tile:started.board[0].cells[0].id}) : started;
    assert.ok(round.question?.prompt);
    assert.equal(round.question.answer,undefined);
    if (format === 'price') assert.equal(round.question.product.price,undefined);
    await act('stop');
  }

  await act('configure',{format:'millionaire'});
  await act('start');
  await act('open');
  const guess = (user,text) => post('/api/trivioza/simulate',{user,text});
  assert.equal((await guess('pixel_raccoon','!answer A')).accepted,true);
  assert.equal((await guess('PIXEL_RACCOON','!answer B')).accepted,false);
  const rehearsal = await output();
  assert.equal(rehearsal.answered,1);
  assert.equal(rehearsal.question.answer,undefined);
  assert.equal((await output('live')).phase,'idle');
  await act('lock');
  await act('reveal');
  assert.equal(typeof (await output()).question.answer,'string');

  await post('/api/live/commands',{action:'connect',provider:'twitch',fields:{}},'live');
  assert.equal((await get('/api/trivioza/catalog?mode=live')).twitch.connected,true);
  await act('configure',{format:'millionaire',mode:'guided'},'live');
  await act('start',{},'live');
  await act('open',{},'live');
  emit({type:'message',id:'replayed',authorId:'old',name:'stale_chat',text:'!answer A',replayed:true});
  emit({type:'message',id:'one',authorId:'one',name:'minty_chat',text:'!answer B'});
  emit({type:'message',id:'duplicate',authorId:'one',name:'minty_chat',text:'!answer C'});
  await post('/api/trivioza/simulate',{user:'practice',text:'!answer A'},'live',403);
  const live = await output('live');
  assert.equal(live.answered,1);
  assert.deepEqual(live.poll,[0,100,0,0]);
  assert.equal(live.question.answer,undefined);
  assert.equal((await output()).phase,'reveal');

  await act('stop');
  await act('configure',{mode:'autopilot',pacing:{intro:1}});
  await act('start');
  await app.close();
  app = null;
  let standalone;
  for (let attempt = 0; attempt < 40; attempt++) {
    standalone = await (await coreRequest('state')).json();
    if (standalone.phase === 'open') break;
    await delay(50);
  }
  assert.equal(standalone.phase,'open','Core must advance the timer while Lyv is closed.');
  assert.equal(core.exitCode,null);
  base = await startLyv();
  assert.equal((await output()).question.id,standalone.question.id);
  assert.equal((await output('live')).answered,1);
  assert.equal((await fetch(coreUrl+'/quit',{method:'POST',headers:coreHeaders})).status,200);
  await coreExit;
  const offline = await fetch(base+'/api/trivioza/catalog');
  assert.equal(offline.status,503);
  assert.match((await offline.json()).error,/MyMio Core is offline/u);
  assert.equal((await get('/api/status')).product,'Lyv! by Mymio');
});
