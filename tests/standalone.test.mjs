import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {createServer} from 'node:net';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm,stat} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {once} from 'node:events';
import {createLyvServer} from '../server.mjs';

const run=promisify(execFile);
const doctor=fileURLToPath(new URL('../tools/check-setup.mjs',import.meta.url));
async function sandbox(t){
  const dir=await mkdtemp(join(tmpdir(),'Lyv [fresh] # café! '));
  t.after(()=>rm(dir,{recursive:true,force:true,maxRetries:3}));
  return dir;
}

test('setup check works outside the repo without a developer PATH or a sibling installation',async t=>{
  const cwd=await sandbox(t);
  const data=join(cwd,'new data','workspace.json');
  const env={...process.env,PATH:'',LYV_DATA:data,MYMIO_YAP_ROOT:'',LYV_PYTHON:join(cwd,'missing.exe')};
  const {stdout}=await run(process.execPath,[doctor],{cwd,env});
  assert.match(stdout,/Lyv.*ready/i);
  assert.match(stdout,/optional.*Python 3\.11/i);
  assert.doesNotMatch(stdout,/missing\.exe|actionToken|core\.json/);
  await assert.rejects(stat(data),{code:'ENOENT'});
  await assert.rejects(run(process.execPath,[doctor,'--require-quiz'],{cwd,env}),{code:1});
  assert.equal(JSON.parse((await run(process.execPath,[doctor,'--python'],{cwd,env})).stdout),null);
});

test('a clean standalone installation opens help even without MyMio Home',async t=>{
  const file=join(await sandbox(t),'data folder','workspace.json');
  const app=createLyvServer({file,providers:{},homeLookup:async()=>null});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(()=>app.close());
  const url='http://127.0.0.1:'+app.server.address().port;
  const html=await (await fetch(url)).text();
  assert.match(html,/href="\/home"/);
  const help=await fetch(url+'/home');
  assert.equal(help.status,200);
  assert.match(await help.text(),/Rehearsal/);
  const room=await (await fetch(url+'/api/state?mode=rehearsal')).json();
  assert.ok(room.show.plans.length);
  assert.equal(room.mode,'rehearsal');
});

test('portable startup command and launchers ship with the source tree',async()=>{
  const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  assert.equal(pkg.scripts.doctor,'node tools/check-setup.mjs');
  const cmd=await readFile(new URL('../Open Lyv!.cmd',import.meta.url),'utf8');
  assert.match(cmd,/-Interactive/i);
  assert.match(cmd,/DisableDelayedExpansion/i);
  for(const script of ['check-setup.mjs','setup-runtime.ps1','start-desktop.mjs','build-windows.ps1']){
    assert.ok((await stat(new URL('../tools/'+script,import.meta.url))).size>0);
  }
});

async function freePort(){
  const probe=createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const {port}=probe.address();
  await new Promise(done=>probe.close(done));
  return port;
}

test('Windows launcher starts with brackets and accents in the workspace path',{
  skip:process.platform!=='win32',timeout:30000
},async t=>{
  const dir=await sandbox(t);
  const file=join(dir,'workspace.json');
  const port=await freePort();
  const marker=file+'.'+port+'.desktop';
  const launcher=fileURLToPath(new URL('../Open Lyv!.ps1',import.meta.url));
  const url='http://127.0.0.1:'+port+'/api/status';
  const online=()=>fetch(url,{signal:AbortSignal.timeout(1200)}).then(r=>r.ok).catch(()=>false);
  try {
    // Check launcher exit directly. Waiting on inherited pipes can also wait
    // for the detached desktop server that we are about to exercise.
    const launcherProcess=spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',launcher,'-NoBrowser','-NoTray'],{
      cwd:tmpdir(),windowsHide:true,stdio:'ignore',timeout:22000,
      env:{...process.env,PATH:dirname(process.execPath)+';'+process.env.PATH,LYV_PORT:String(port),
        LYV_DATA:file,LYV_PYTHON:join(dir,'missing.exe'),LYV_KICK_WEBHOOK_URL:'',LYV_PAD_ADDRESS:''}
    });
    assert.equal((await once(launcherProcess,'exit'))[0],0);
    assert.ok(await online());
    assert.ok((await stat(marker)).isFile());
    assert.match(await readFile(join(dir,'server.log'),'utf8'),/ready/);
    assert.ok((await stat(join(dir,'server-error.log'))).isFile());
  } finally {
    await rm(marker,{force:true});
    for(let i=0;i<25&&await online();i++)await new Promise(done=>setTimeout(done,100));
  }
  assert.equal(await online(),false);
});

test('the tray can close its own portable server without a network shutdown endpoint',{timeout:12000},async t=>{
  const dir=await sandbox(t);
  const port=await freePort();
  const file=join(dir,'workspace.json');
  const server=fileURLToPath(new URL('../server.mjs',import.meta.url));
  const child=spawn(process.execPath,[server,'--desktop'],{
    cwd:tmpdir(),windowsHide:true,env:{...process.env,LYV_DATA:file,LYV_PORT:String(port),LYV_KICK_WEBHOOK_URL:'',LYV_PAD_ADDRESS:''}
  });
  t.after(()=>{if(child.exitCode===null)child.kill();});
  const exited=once(child,'exit');
  const [message]=await once(child.stdout,'data');
  assert.match(message.toString(),/ready/);
  const marker=file+'.'+port+'.desktop';
  assert.equal((await readFile(marker,'utf8')).trim(),String(child.pid));
  await rm(marker);
  assert.equal((await exited)[0],0);
});
