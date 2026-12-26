import {test} from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import {EventEmitter} from 'node:events';
import {Readable} from 'node:stream';
import {WorkspaceError} from '../src/store.mjs';
import {createYapCore} from '../src/yap-core.mjs';

const alerts='http://127.0.0.1:8765/api/lyv/alerts';
const assist='http://127.0.0.1:8765/api/lyv/assist';
const known={product:'Yap!',paused:false,muted:true};
const rejects=(promise,status)=>assert.rejects(promise,e=>e instanceof WorkspaceError&&e.status===status);

test('Yap requires explicit session opt-in and never contacts a service for local status',async()=>{
  const calls=[];
  const {run}=createYapCore({request:async (...args)=>{calls.push(args);return Response.json(known)}});
  assert.deepEqual(await run({operation:'status'}),{connected:false});
  for(const operation of ['pause','resume','mute','unmute','assist','refresh']){
    await rejects(run({operation,prompt:'Help me write'}),409);
  }
  await rejects(run({operation:'start'}),422);
  await rejects(run(null),422);
  await run({operation:'disconnect'});
  assert.equal(calls.length,0);
  const result=await run({operation:'connect',url:'https://unexpected.invalid',prompt:'private'});
  assert.deepEqual(result,{connected:true,paused:false,muted:true});
  result.muted=false;
  assert.equal((await run({operation:'status'})).muted,true);
  assert.deepEqual(await run({operation:'disconnect'}),{connected:false});
  await rejects(run({operation:'assist',prompt:'No consent'}),409);
  assert.equal(calls.length,1);
  assert.equal(calls[0][0],alerts);
  assert.equal(calls[0][1].method,'GET');
  assert.equal(calls[0][1].body,undefined);
});

test('alerts and a private Heart draft use separate fixed routes, operations and outputs',async()=>{
  const calls=[];
  const {run}=createYapCore({request:async (url,options)=>{
    assert.equal(options.headers['X-Lyv-Bridge'],'alerts-v1');
    assert.equal(options.redirect,'error');
    assert.ok(options.signal instanceof AbortSignal);
    calls.push([url,options.method,options.body&&JSON.parse(options.body)]);
    return Response.json(url===assist?{product:'Yap!',draft:'Private reply',secret:'omit'}:{...known,secret:'omit'});
  }});
  await run({operation:'connect'});
  for(const operation of ['pause','resume','mute','unmute']){
    assert.deepEqual(await run({operation,prompt:'ignore'}),{connected:true,paused:false,muted:true});
    assert.deepEqual(calls.at(-1),[alerts,'POST',{operation}]);
  }
  await run({operation:'refresh'});
  assert.deepEqual(calls.at(-1),[alerts,'GET',undefined]);
  for(const prompt of ['',false,{},'    ','x'.repeat(601)])await rejects(run({operation:'assist',prompt}),422);
  assert.equal(calls.length,6);
  const prompt='x'.repeat(600);
  assert.deepEqual(await run({operation:'assist',prompt}),{connected:true,paused:false,muted:true,draft:'Private reply'});
  assert.deepEqual(calls.at(-1),[assist,'POST',{prompt}]);
  assert.deepEqual(await run({operation:'status'}),{connected:true,paused:false,muted:true});
});

test('Yap rejects redirects, invalid identities and malformed responses without exposing provider errors',async()=>{
  let result;
  const {run}=createYapCore({request:async ()=>{if(result instanceof Error)throw result;return result}});
  for(result of [Response.redirect('https://unexpected.invalid'),Response.json({...known,product:'Other'}),
    Response.json({...known,paused:1}),new Response('not JSON')]){
    await rejects(run({operation:'connect'}),502);
    assert.deepEqual(await run({operation:'status'}),{connected:false});
  }
  result=Response.json(known);
  await run({operation:'connect'});
  const unicode='🐾'.repeat(280);
  result=Response.json({product:'Yap!',draft:unicode});
  assert.equal((await run({operation:'assist',prompt:'💬'.repeat(600)})).draft,unicode);
  for(const draft of [123,' ','x'.repeat(281)]){
    result=Response.json({product:'Yap!',draft});
    await rejects(run({operation:'assist',prompt:'private'}),502);
  }
  for(result of [new Error('private'),Response.json({error:'private'},{status:503})]){
    await assert.rejects(run({operation:'assist',prompt:'private'}),
      e=>e instanceof WorkspaceError&&e.status===503&&!e.message.includes('private'));
  }
  result=new DOMException('Timeout','TimeoutError');
  await rejects(run({operation:'assist',prompt:'private'}),504);
});

test('disconnect cancels pending work and late replies cannot restore consent',async()=>{
  let resolve,signal;
  const {run}=createYapCore({request:async (url,opts)=>{
    signal=opts.signal;
    return new Promise(done=>{resolve=done});
  }});
  const pending=run({operation:'connect'});
  await rejects(run({operation:'connect'}),409);
  await run({operation:'disconnect'});
  assert.equal(signal.aborted,true);
  resolve(Response.json(known));
  await rejects(pending,409);
  assert.deepEqual(await run({operation:'status'}),{connected:false});
});

test('a slow draft leaves alert controls usable and disconnect cancels both requests',async()=>{
  const pending=new Map();
  const {run}=createYapCore({request:(url,options)=>{
    if(!options.body)return Response.json(known);
    const key=JSON.parse(options.body).operation??'assist';
    if(key==='mute')return Response.json({...known,muted:true});
    return new Promise(resolve=>pending.set(key,{signal:options.signal,resolve}));
  }});
  await run({operation:'connect'});
  const assist=run({operation:'assist',prompt:'first'});
  await rejects(run({operation:'assist',prompt:'duplicate'}),409);
  assert.equal((await run({operation:'mute'})).muted,true);
  const pause=run({operation:'pause'});
  await rejects(run({operation:'resume'}),409);
  await run({operation:'disconnect'});
  for(const item of pending.values()){
    assert.equal(item.signal.aborted,true);
    item.resolve(Response.json(known));
  }
  await Promise.all([rejects(assist,409),rejects(pause,409)]);
});

test('native request uses a direct loopback socket with no browser or proxy headers',async t=>{
  let target,opts;
  t.mock.method(http,'request',(url,options,callback)=>{
    target=String(url);opts=options;
    const stream=new EventEmitter();
    stream.end=()=>{
      const response=Readable.from([Buffer.from(JSON.stringify(known))]);
      response.statusCode=200;
      callback(response);
    };
    return stream;
  });
  const core=createYapCore();
  assert.equal((await core.run({operation:'connect'})).connected,true);
  assert.equal(target,alerts);
  assert.equal(opts.agent,false);
  assert.deepEqual(opts.headers,{'X-Lyv-Bridge':'alerts-v1'});
});
