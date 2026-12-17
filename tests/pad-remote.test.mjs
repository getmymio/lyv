import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {get as httpGet} from 'node:http';
import {createPadRemote} from '../src/pad-remote.mjs';

async function setup(t) {
  const calls = [];
  const model = {revision:0,mode:'live',show:{boardId:'main',plans:[{script:'A private cue script'}],boards:[
    {id:'main',name:'Main',tiles:[
      {id:'safe',label:'Show timer',pinned:true,commands:[{type:'widget.toggle',id:'timer',visible:true}]},
      {id:'two',label:'Different branches',behavior:'hold',commands:[{type:'cue.next'}],
        alternateCommands:[{type:'audience.feature',id:'private-message'}]},
      {id:'holder',label:'Timer control',behavior:'hold',commands:[{type:'timer.control',operation:'start'}],
        alternateCommands:[{type:'timer.control',operation:'pause'}]},
      {id:'clear',label:'Clear featured message',commands:[{type:'audience.feature',id:null}]},
      {id:'close',label:'Close rehearsal poll',commands:[{type:'poll.close'}]},
      {id:'pulse',label:'Show while held',behavior:'momentary',commands:[{type:'widget.toggle',id:'clock',visible:true}],
        alternateCommands:[{type:'widget.toggle',id:'clock',visible:false}]},
      {id:'cycle',label:'Three views',behavior:'toggle',commands:[{type:'graphic.take'}],alternateCommands:[{type:'graphic.clear'}],
        next:2,variants:[{label:'Show goal',commands:[{type:'widget.toggle',id:'goal',visible:true}]}]},
      {id:'external',label:'Go live on provider',commands:[{type:'destination.set',id:'twitch',status:'ready'}]},
    ]},
  ]},room:{messages:[{text:'A private chat message'}]},credential:'A private token'};
  const remote = createPadRemote({address:'127.0.0.1',port:0,workspace:() => model,press:command => {
    assert.equal(command.expected,model.revision);
    calls.push(command);
    model.revision++;
  }});
  t.after(async () => {
    remote.server.closeAllConnections();
    await remote.close();
  });
  remote.server.listen(0,'127.0.0.1');
  await once(remote.server,'listening');
  const origin = 'http://127.0.0.1:'+remote.server.address().port;
  const get = (name,headers) => fetch(origin+name,{headers});
  const post = (name,body,headers = {}) => fetch(origin+name,{method:'POST',headers:{
    'Content-Type':'application/json',Origin:origin,...headers},body:JSON.stringify(body)});
  return {remote,calls,get,post,origin};
}

test('paired listener rejects a public bind and isolates the operator API', async t => {
  assert.throws(() => createPadRemote({address:'0.0.0.0',port:8781}),/explicit private IPv4/);
  assert.throws(() => createPadRemote({address:'8.8.8.8',port:8781}),/explicit private IPv4/);
  const {get,origin} = await setup(t);
  assert.equal((await get('/')).status,200);
  assert.equal((await get('/pad.js')).status,200);
  assert.equal((await get('/pad-behaviors.js')).status,200);
  assert.equal((await get('/api/state')).status,404);
  assert.equal((await get('/api/session')).status,404);
  assert.equal((await get('/api/pad/state')).status,401);
  assert.equal((await get('/api/pad/events')).status,401);
  const status = await new Promise((resolve,reject) => {
    httpGet(origin+'/api/pad/state',{headers:{Host:'mismatched.test'}},response => {
      response.resume();
      resolve(response.statusCode);
    }).on('error',reject);
  });
  assert.equal(status,403);
});

test('codes are single-use, origin-gated, and expose only permitted board information', async t => {
  const {remote,get,post} = await setup(t);
  const {code,expiresAt,url} = remote.issueCode();
  assert.match(code,/^[A-Za-z0-9_-]{22}$/u);
  assert.ok(expiresAt > Date.now());
  assert.match(url,/^http:\/\/127\.0\.0\.1:\d+\//u);
  assert.equal((await post('/api/pad/pair',{code},{Origin:'http://other.test'})).status,403);
  assert.equal((await post('/api/pad/pair',{code:'wrong'})).status,403);
  const paired = await post('/api/pad/pair',{code});
  assert.equal(paired.status,200);
  const cookie = paired.headers.get('set-cookie');
  assert.match(cookie,/HttpOnly; SameSite=Strict; Path=\/api\/pad\//u);
  const body = await paired.json();
  assert.equal(body.mode,'live');
  assert.ok(body.expiresAt > Date.now());
  assert.deepEqual(body.boards[0].buttons.map(tile => tile.id),['safe','holder','clear','close','pulse','cycle']);
  assert.deepEqual(body.boards[0].buttons.find(tile => tile.id === 'cycle'),{id:'cycle',label:'Three views',behavior:'toggle',
    pinned:false,nextLabel:'Show goal',cycleLength:3,cycleNext:2});
  assert.doesNotMatch(JSON.stringify(body),/private|commands|credential|provider/iu);
  assert.equal(remote.pairingInfo().paired,1);
  assert.equal(remote.pairingInfo().code,null);
  assert.equal((await post('/api/pad/pair',{code})).status,403);
  assert.equal((await get('/api/pad/state',{Cookie:cookie.split(';')[0]})).status,200);
});

test('a paired device can revoke only its own session', async t => {
  const {remote,get,post} = await setup(t);
  const pair = async () => {
    const response = await post('/api/pad/pair',{code:remote.issueCode().code});
    assert.equal(response.status,200);
    return {Cookie:response.headers.get('set-cookie').split(';')[0]};
  };
  const first = await pair();
  const second = await pair();
  assert.equal(remote.pairingInfo().paired,2);
  assert.equal((await post('/api/pad/unpair',{})).status,401);
  const revoked = await post('/api/pad/unpair',{},first);
  assert.equal(revoked.status,200);
  assert.match(revoked.headers.get('set-cookie'),/Max-Age=0/u);
  assert.equal((await get('/api/pad/state',first)).status,401);
  assert.equal((await get('/api/pad/state',second)).status,200);
  assert.equal(remote.pairingInfo().paired,1);
});

test('paired devices can clear rehearsal output and run only valid momentary gestures', async t => {
  const {remote,calls,post} = await setup(t);
  const {code} = remote.issueCode();
  const paired = await post('/api/pad/pair',{code});
  const cookie = {Cookie:paired.headers.get('set-cookie').split(';')[0]};
  const send = (tileId,gesture) => post('/api/pad/press',{expected:calls.length,boardId:'main',tileId,gesture},cookie);
  assert.equal((await send('pulse','tap')).status,403);
  assert.equal((await send('close','down')).status,403);
  for (const command of [['clear','tap'],['close','tap'],['pulse','down'],['pulse','up']]) assert.equal((await send(...command)).status,200);
  assert.equal(calls.length,4);
});

test('remote presses validate the whole macro, revision, and gesture before dispatch and publish updates', async t => {
  const {remote,calls,get,post} = await setup(t);
  const {code} = remote.issueCode();
  const paired = await post('/api/pad/pair',{code});
  const cookie = {Cookie:paired.headers.get('set-cookie').split(';')[0]};
  const path = '/api/pad/press';
  const base = {expected:0,boardId:'main',tileId:'holder',gesture:'hold'};
  assert.equal((await post(path,base)).status,401);
  assert.equal((await post(path,{...base,tileId:'two',gesture:'tap'},cookie)).status,403);
  assert.equal((await post(path,{...base,tileId:'safe'},cookie)).status,403);
  assert.equal((await post(path,{...base,expected:1},cookie)).status,409);
  assert.equal(calls.length,0);
  const events = await get('/api/pad/events',cookie);
  const reader = events.body.getReader();
  try {
    assert.match(Buffer.from((await reader.read()).value).toString(),/"revision":0/u);
    const used = await post(path,base,cookie);
    assert.equal(used.status,200);
    assert.equal((await used.json()).revision,1);
    assert.deepEqual(calls,[base]);
    assert.match(Buffer.from((await reader.read()).value).toString(),/"revision":1/u);
    assert.equal((await post(path,base,cookie)).status,409);
  } finally {
    await reader.cancel();
  }
});
