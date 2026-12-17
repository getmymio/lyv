import assert from 'node:assert/strict';
import {EventEmitter, once} from 'node:events';
import {mkdtemp, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {PassThrough} from 'node:stream';
import {test} from 'node:test';

import {createLyvServer} from '../server.mjs';

async function fixture(t, mediaOptions = {}) {
  const dir = await mkdtemp(join(tmpdir(),'lyv-media-test-'));
  const app = createLyvServer({file:join(dir,'workspace.json'),mediaPort:0,mediaOptions});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async () => {
    await app.close();
    await rm(dir,{recursive:true,force:true});
  });
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  const {actionToken} = await (await fetch(`${origin}/api/session`)).json();
  const call = (path,value,headers={}) => fetch(origin+path, {
    method:'POST',headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(value),
  });
  const command = async value => {
    const response = await call('/api/media/commands',value,{'X-Lyv-Action':actionToken});
    assert.equal(response.status,200,JSON.stringify(await response.clone().json()));
    return response.json();
  };
  return {origin,call,command,actionToken};
}

test('the public video listener allows guest signaling and keeps studio and OBS credentials local',async t => {
  const {origin,call,command,actionToken} = await fixture(t);
  assert.equal((await call('/api/media/commands',{action:'create',name:'Phone',kind:'phone'})).status,403);
  const {slots:[slot]} = await command({action:'create',name:'Phone',kind:'phone'});
  const {listenerAddress,publicOrigin} = await command({action:'address',address:'https://guest.example.org'});
  const remote = (path,value,remoteOrigin = publicOrigin) => fetch(listenerAddress+path,{
    method:'POST',headers:{'Content-Type':'application/json',Origin:remoteOrigin},body:JSON.stringify(value),
  });
  assert.equal((await fetch(listenerAddress+'/api/session')).status,404);
  assert.equal((await fetch(listenerAddress+'/media/output')).status,404);
  assert.equal((await remote('/media/connect',{invite:slot.invite},'https://another.example')).status,403);
  const guest = await (await remote('/media/connect',{invite:slot.invite})).json();
  assert.equal(guest.kind,'phone');
  assert.equal((await remote('/api/media/commands',{action:'stage',id:slot.id,onAir:true})).status,404);
  assert.equal((await call('/api/media/connect',{role:'preview',id:slot.id})).status,403);
  const preview = await (await call('/api/media/connect',{role:'preview',id:slot.id},{'X-Lyv-Action':actionToken})).json();
  assert.equal((await remote('/media/poll',{token:preview.token})).status,403);
  const output = await (await call('/api/media/connect',{role:'output',key:slot.key})).json();
  assert.equal((await (await remote('/media/poll',{token:guest.token})).json()).events.length,1);
  assert.deepEqual((await (await call('/api/media/poll',{token:output.token})).json()).events,[]);
  assert.equal((await call('/api/media/commands',{action:'stage',id:slot.id,onAir:true},{'X-Lyv-Action':actionToken,'X-Lyv-Mode':'rehearsal'})).status,403);
  await command({action:'stage',id:slot.id,onAir:true});
  const stage = await (await remote('/media/poll',{token:guest.token})).json();
  assert.equal(stage.onAir,true);
  assert.equal(stage.events[0].type,'peer');
  const after = await command({action:'address',address:''});
  assert.equal(after.slots[0].onAir,false);
  assert.equal(after.receiving,false);
  assert.notEqual(after.slots[0].invite,slot.invite);
  assert.equal(after.slots[0].key,slot.key);
  assert.equal((await fetch(origin+'/api/status')).status,200);
});

test('the managed tunnel targets only the isolated guest port and closes on request',async t => {
  class FakeTunnel extends EventEmitter {
    stdout = new PassThrough();
    stderr = new PassThrough();
    exitCode = null;
    signalCode = null;
    kill() { this.signalCode='SIGTERM'; this.emit('exit'); }
  }
  const child = new FakeTunnel();
  let invocation;
  const started = new Promise(resolve => {
    child.once('launch',resolve);
  });
  const {origin,command} = await fixture(t,{
    executable:'cloudflared-fixture',startProcess:(name,args,options) => {invocation={name,args,options};child.emit('launch');return child;},
  });
  const start = await command({action:'tunnel.start'});
  assert.equal(start.tunnel,'starting');
  await started;
  const listened = await (await fetch(origin+'/api/media')).json();
  assert.notEqual(listened.listenerAddress,origin);
  assert.deepEqual(invocation.args,['tunnel','--no-autoupdate','--url',listened.listenerAddress]);
  assert.equal(invocation.options.shell,false);
  child.stderr.write(' Ready at https://lyv-test.trycloudflare.com ');
  const ready = await (await fetch(origin+'/api/media')).json();
  assert.equal(ready.publicOrigin,'https://lyv-test.trycloudflare.com');
  assert.equal(ready.tunnel,'ready');
  const stopped = await command({action:'tunnel.stop'});
  assert.equal(child.signalCode,'SIGTERM');
  assert.equal(stopped.receiving,false);
  assert.equal(stopped.publicOrigin,'');
});
