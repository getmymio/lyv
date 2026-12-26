import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';
import {createLyvServer} from '../server.mjs';

test('Mymio Launchpad bookmarks and the local pairing page reach the right Lyv listener', async t => {
  const directory=await mkdtemp(join(tmpdir(),'lyv-pad-routes-'));
  const app=createLyvServer({file:join(directory,'workspace.json'),providers:{},padAddress:'127.0.0.1',padPort:0});
  app.server.listen(0,'127.0.0.1');
  app.pad.server.listen(0,'127.0.0.1');
  await Promise.all([once(app.server,'listening'),once(app.pad.server,'listening')]);
  t.after(async()=>{await app.close();await rm(directory,{recursive:true,force:true});});
  const host='http://127.0.0.1:'+app.server.address().port;
  const paired='http://127.0.0.1:'+app.pad.server.address().port+'/';
  for(const [path,target] of [
    ['/live/launchpad/','/launchpad-popout.html?mode=live'],
    ['/live/launchpad/board/','/?mode=live#launchpad'],
    ['/pad.html',paired]
  ]){
    const response=await fetch(host+path,{redirect:'manual'});
    assert.equal(response.status,302,path);
    assert.equal(response.headers.get('location'),target);
  }
  const {actionToken}=await (await fetch(host+'/api/session')).json();
  const pair=mode=>fetch(host+'/api/pad',{method:'POST',headers:{
    'Content-Type':'application/json','X-Lyv-Action':actionToken,'X-Lyv-Mode':mode
  },body:JSON.stringify({action:'pair'})});
  assert.equal((await pair('live')).status,409);
  assert.equal((await pair('rehearsal')).status,200);
  const other=await (await fetch(host+'/api/pad?mode=live')).json();
  assert.equal(other.mode,'rehearsal');
  assert.equal(other.code,null);
  assert.equal(other.manualCode,null);
  assert.equal((await fetch(paired+'api/pad/state')).status,401);
});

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
