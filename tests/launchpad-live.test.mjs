import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createLyvServer} from '../server.mjs';

test('only a successful Live Launchpad sequence clears the featured chat overlay',async t => {
  const directory = await mkdtemp(join(tmpdir(),'lyv-live-pad-'));
  let emit;
  const providers = {twitch:{label:'Test channel',fields:[],async connect(_, context) {
    emit = context.emit;
    return {label:'Test channel',capabilities:[]};
  }}};
  const app = createLyvServer({file:join(directory,'workspace.json'),providers});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async () => { await app.close(); await rm(directory,{recursive:true,force:true}); });
  const address = `http://127.0.0.1:${app.server.address().port}`;
  const get = async path => (await fetch(address+path)).json();
  const {actionToken} = await get('/api/session');
  const post = (path, body, mode = 'live') => fetch(address+path,{method:'POST',headers:{
    'Content-Type':'application/json','X-Lyv-Action':actionToken,'X-Lyv-Mode':mode,
  },body:JSON.stringify(body)});
  const command = async (item, status = 200, mode = 'live') => {
    const {revision} = await get(`/api/state?mode=${mode}`);
    const response = await post('/api/commands',{revision,command:item},mode);
    const value = await response.json();
    assert.equal(response.status,status,JSON.stringify(value));
    return value;
  };
  assert.equal((await post('/api/live/commands',{action:'connect',provider:'twitch',fields:{}})).status,200);
  emit({type:'message',id:'test-message',name:'Viewer',text:'Hello, Lyv!'});
  const {messages:[message]} = await get('/api/live');
  assert.equal((await post('/api/live/commands',{action:'review',operation:'feature',id:message.id})).status,200);
  const featured = async () => (await get('/api/output?source=live')).featured;
  assert.equal((await featured()).text,'Hello, Lyv!');
  const clear = {type:'audience.feature',id:null};
  const {show} = await command({type:'board.create',name:'Chat',tiles:[
    {id:'bad',label:'Clear and advance',commands:[clear,{type:'cue.next'}]},
    {id:'clear',label:'Clear featured chat',commands:[clear]},
  ]});
  await command(clear,200,'rehearsal');
  await command({type:'tile.press',tileId:'bad',boardId:show.boardId},422);
  assert.equal((await featured()).text,'Hello, Lyv!');
  await command({type:'tile.press',tileId:'clear',boardId:show.boardId});
  assert.equal(await featured(),null);
  assert.equal((await get('/api/live')).messages.length,1);
});
