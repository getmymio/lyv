import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';

import {createLyvServer} from '../server.mjs';

async function fixture(t, providers = {}) {
  const directory = await mkdtemp(join(tmpdir(),'lyv-fishing-test-'));
  const file = join(directory,'workspace.json');
  let now = Date.UTC(2026,11,18), app, base, actionToken;
  const advance = milliseconds => { now += milliseconds; };
  async function request(path, options, expected = 200) {
    const response = await fetch(base+path,options);
    const body = await response.json();
    assert.equal(response.status,expected,body.error ?? path);
    return body;
  }
  async function restart() {
    await app?.close();
    app = createLyvServer({file,providers,time:() => now});
    app.server.listen(0,'127.0.0.1');
    await once(app.server,'listening');
    base = `http://127.0.0.1:${app.server.address().port}`;
    actionToken = (await request('/api/session')).actionToken;
  }
  t.after(async () => {
    await app?.close();
    await rm(directory,{recursive:true,force:true});
  });
  await restart();
  const post = (path,body,mode = 'rehearsal',expected = 200,token = actionToken) => request(path,{
    method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':mode},
    body:JSON.stringify(body),
  },expected);
  async function command(command,mode = 'rehearsal') {
    const {revision} = await request(`/api/state?mode=${mode}`);
    return post('/api/commands',{revision,command},mode);
  }
  const chat = (name,text) => command({type:'audience.submit',platform:'local',name,text});
  const pond = (mode = '') => request(mode ? `/api/fishing?mode=${mode}` : '/api/fishing');
  const control = (action,settings = {},mode) => post('/api/fishing',{action,...settings},mode);
  return {file,advance,restart,get:request,post,command,chat,pond,control};
}

async function liveFixture(t) {
  let emit;
  const twitch = {label:'Twitch',fields:[{id:'token',label:'Token',required:true}],
    async connect(fields,context) {
      emit = context.emit;
      return {label:'Private channel',token:fields.token,capabilities:[]};
    }};
  const desk = await fixture(t,{twitch});
  const live = body => desk.post('/api/live/commands',body,'live');
  await live({action:'connect',provider:'twitch',fields:{token:'private-secret'}});
  return {...desk,live,emit};
}

test('fishing controls require the action token and restart with both ponds idle',async t => {
  const {post,pond,control,chat,restart} = await fixture(t);
  const settings = {autoReel:false,minutes:0};
  await post('/api/fishing',{action:'start',...settings},'live',403,'wrong');
  await post('/api/fishing',{action:'start',autoReel:'false'},'live',422);
  assert.equal((await pond('live')).phase,'idle');
  await control('start',settings,'live');
  assert.equal((await pond('live')).phase,'open');
  assert.equal((await pond()).phase,'idle');
  await control('start',settings);
  await chat('Cedar','!fish');
  assert.equal((await pond()).anglers[0].state,'waiting');
  await restart();
  for (const mode of ['rehearsal','live']) {
    const snapshot = await pond(mode);
    assert.equal(snapshot.phase,'idle');
    assert.deepEqual(snapshot.anglers,[]);
    assert.deepEqual(snapshot.leaderboard,[]);
  }
});

test('approved rehearsal commands select a chair and bait, reel once and leave',async t => {
  const {control,command,chat,pond,advance} = await fixture(t);
  await control('start',{autoReel:false,minutes:0});
  await command({type:'audience.filters',words:['!chair']});
  const chair = async decision => {
    const row = (await chat('Moss','!chair')).room.messages.at(-1);
    assert.equal(row.status,'held');
    await command({type:'audience.review',decision,id:row.id});
  };
  await chair('dismiss');
  assert.deepEqual((await pond()).anglers,[]);
  await chair('approve');
  const [joined] = (await pond()).anglers;
  assert.equal(joined.label,'Moss');
  assert.equal(joined.chair,true);
  assert.equal(joined.state,'idle');
  await chair('approve');
  assert.equal((await pond()).anglers[0].chair,false);
  await chat('Moss','!bait fly');
  await chat('Moss','!fish');
  const [cast] = (await pond()).anglers;
  assert.equal(cast.bait,'fly');
  assert.equal(cast.state,'waiting');
  assert.equal(cast.catch,null);
  advance(9_000);
  assert.equal((await pond()).anglers[0].state,'bite');
  await chat('Moss','!reel');
  const [angler] = (await pond()).anglers;
  assert.equal(angler.state,'caught');
  assert.ok(angler.catch.fish && angler.catch.rarity && angler.catch.grams > 0);
  assert.ok(angler.score > 0);
  assert.equal(angler.score,angler.catch.points);
  await chat('Moss','!reel');
  await chat('Moss','!bucket');
  const snapshot = await pond();
  assert.match(snapshot.notice,/Moss.*1 caught/u);
  assert.equal(snapshot.anglers[0].score,angler.score);
  assert.equal(snapshot.leaderboard[0].label,'Moss');
  assert.equal(snapshot.leaderboard[0].score,angler.score);
  await chat('Moss','!leave');
  assert.deepEqual((await pond()).anglers,[]);
});

test('pausing preserves a cast and a late reel cannot score after a missed bite',async t => {
  const {control,chat,pond,advance} = await fixture(t);
  await control('start',{autoReel:false,minutes:0});
  await chat('River','!fish');
  await control('pause');
  advance(60_000);
  await chat('Skye','!fish');
  const paused = await pond();
  assert.equal(paused.phase,'paused');
  assert.deepEqual(paused.anglers.map(row => row.label),['River']);
  assert.equal(paused.anglers[0].state,'waiting');
  await control('resume');
  // Measure the reel window from the first bite, which varies by cast.
  for (let second = 1; second <= 8; second++) {
    advance(1_000);
    if ((await pond()).anglers[0].state === 'bite') break;
  }
  assert.equal((await pond()).anglers[0].state,'bite');
  advance(18_000);
  await chat('River','!reel');
  const [missed] = (await pond()).anglers;
  assert.equal(missed.state,'missed');
  assert.equal(missed.score,0);
  assert.equal(missed.catch,null);
  await control('finish');
  await chat('Skye','!fish');
  const ended = await pond();
  assert.equal(ended.phase,'ended');
  assert.ok(!ended.anglers.some(row => row.label === 'Skye'));
  await control('clear');
  const cleared = await pond();
  assert.equal(cleared.phase,'idle');
  assert.deepEqual(cleared.anglers,[]);
  assert.deepEqual(cleared.leaderboard,[]);
});

test('Live auto-reels only approved new chat and keeps private data and rehearsal separate',async t => {
  const {file,advance,get,live,emit,command,chat,pond,control} = await liveFixture(t);
  await command({type:'audience.filters',words:['!fish']},'live');
  await control('start',{autoReel:true,minutes:0},'live');
  await control('start',{autoReel:false,minutes:0});
  await chat('Practice','!fish');
  const viewer = {type:'message',id:'private-message',authorId:'private-author',channelId:'private-channel',name:'Finley'};
  emit({...viewer,id:'history',text:'!chair',replayed:true});
  emit({...viewer,id:'anonymous',text:'!chair',authorId:''});
  emit({...viewer,id:'plain',text:'Private greeting'});
  emit({...viewer,text:'!fish'});
  assert.deepEqual((await pond('live')).anglers,[]);
  const held = (await get('/api/live')).messages.find(row => row.providerId === viewer.id);
  assert.equal(held.status,'held');
  await live({action:'review',operation:'approve',id:held.id});
  const open = await pond('live');
  assert.equal(open.autoReel,true);
  assert.deepEqual(open.anglers.map(row => row.label),['Finley']);
  assert.equal(open.anglers[0].state,'waiting');
  advance(10_000);
  const caught = await pond('live');
  assert.equal(caught.anglers[0].state,'caught');
  assert.ok(caught.anglers[0].score > 0);
  assert.equal(caught.leaderboard[0].score,caught.anglers[0].score);
  assert.doesNotMatch(JSON.stringify([open,caught]),/private-|Private greeting|authorId|channelId|viewerId|providerId/u);
  const practice = await pond();
  assert.equal(practice.autoReel,false);
  assert.deepEqual(practice.anglers.map(row => row.label),['Practice']);
  assert.equal(practice.anglers[0].state,'bite');
  await command({type:'goal.adjust',delta:1},'live');
  assert.doesNotMatch(JSON.stringify(await get('/api/state?mode=live')),/Finley|private-|Private greeting/u);
  assert.doesNotMatch(await readFile(file,'utf8'),/Finley|private-|Private greeting/u);
});

test('fishing reserves matching chat rules during play and releases them after the round',async t => {
  const {command,chat,control,pond,get,live,emit} = await liveFixture(t);
  for (const mode of ['rehearsal','live']) {
    await command({type:'automation.save',label:'Give points',phrase:'!fish',platform:'any',action:'points',points:5,cooldown:0},mode);
    await command({type:'automation.switch',enabled:true},mode);
    if (mode === 'live') await live({action:'rules',enabled:true});
    const cast = id => mode === 'live'
      ? emit({type:'message',id,authorId:'private-user',name:'Rowan',text:'!fish'})
      : chat('Rowan','!fish');
    const points = async () => (await get(`/api/state?mode=${mode}`)).room.widgets.goal.value;
    await control('start',{autoReel:true,minutes:0,anonymous:true},mode);
    await cast('first');
    const active = await pond(mode);
    assert.equal(active.anglers[0].state,'waiting');
    assert.doesNotMatch(JSON.stringify(active),/Rowan|private-user/u);
    await control('pause',{},mode);
    await cast('paused');
    assert.equal(await points(),0);
    await control('finish',{},mode);
    await cast('after');
    assert.equal(await points(),5);
  }
});
