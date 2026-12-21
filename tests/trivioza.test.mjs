import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createLyvServer} from '../server.mjs';

test('Trivioza serves all seven quiz formats and separates rehearsal from Twitch and OBS Live', async t => {
  const directory = await mkdtemp(join(tmpdir(),'lyv-trivioza-'));
  let emit;
  const providers = {twitch:{label:'Test Twitch',fields:[],async connect(_, context) {
    emit = context.emit;
    emit({type:'health',status:'ready',chatReady:true,message:'Connected to chat.'});
    return {label:'Quiz channel',capabilities:[]};
  }}};
  const app = createLyvServer({file:join(directory,'workspace.json'),providers});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async () => {await app.close(); await rm(directory,{recursive:true,force:true});});
  const base = 'http://127.0.0.1:'+app.server.address().port;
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
});
