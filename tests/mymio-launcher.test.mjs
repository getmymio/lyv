import test from 'node:test';
import assert from 'node:assert/strict';
import {execFile,spawn} from 'node:child_process';
import {once} from 'node:events';
import {copyFile,mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {createServer} from 'node:net';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';
import {createLyvServer} from '../server.mjs';
import {findPython} from '../src/python-finder.mjs';

const run=promisify(execFile);
const windows={skip:process.platform!=='win32',timeout:25000};
const python=await findPython();

async function workspace(t) {
  const root=await mkdtemp(join(tmpdir(),'Lyv! [Mymio] '));
  t.after(()=>rm(root,{recursive:true,force:true,maxRetries:5}));
  return root;
}

async function desktop(t) {
  const root=await workspace(t);
  const app=createLyvServer({file:join(root,'workspace.json'),providers:{},homeLookup:async()=>null});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(()=>app.close());
  const port=app.server.address().port;
  return {root,port,url:'http://127.0.0.1:'+port};
}

test('included tools open in rehearsal from standalone help and the tray page',async t=>{
  const {url}=await desktop(t);
  for (const path of ['/home','/start.html']) {
    const page=await fetch(url+path);
    assert.equal(page.status,200);
    const html=await page.text();
    const links=[...html.matchAll(/href="([^"]+)"/g)].map(match=>match[1]);
    for(const destination of ['/?mode=rehearsal#launchpad','/live/trivioza/?mode=rehearsal','/?mode=rehearsal#guests','/?mode=rehearsal#games']){
      assert.ok(links.includes(destination),path+' is missing '+destination);
      assert.equal((await fetch(url+destination)).status,200);
    }
    assert.ok(links.includes('https://github.com/getmymio/mymio-app/releases'));
  }
});

test('the Tools switch opens the local tools page on the configured port',windows,async t=>{
  const {root,port,url}=await desktop(t);
  const launcher=fileURLToPath(new URL('../Open Lyv!.ps1',import.meta.url));
  const result=await run('powershell.exe',['-NoProfile','-Command',
    'function Start-Process([string]$FilePath){ Write-Output $FilePath }; & $env:LYV_ENTRY -Tools -Interactive -NoTray'
  ],{windowsHide:true,env:{...process.env,LYV_ENTRY:launcher,LYV_DATA:join(root,'workspace.json'),LYV_PORT:String(port)}});
  assert.ok(result.stdout.trim().endsWith(url+'/start.html'),result.stdout);
});

test('direct launch hands off to the shared tray, with a standalone fallback',windows,async t=>{
  const {root,port}=await desktop(t);
  const launcher=join(root,'Open Lyv!.ps1');
  await mkdir(join(root,'mymio-core'));
  await mkdir(join(root,'launcher'));
  await copyFile(new URL('../Open Lyv!.ps1',import.meta.url),launcher);
  await copyFile(new URL('../mymio-core/paths.ps1',import.meta.url),join(root,'mymio-core','paths.ps1'));
  await writeFile(join(root,'server.mjs'),'');
  const fallback=join(root,'standalone');
  await writeFile(join(root,'mymio-core','tray.ps1'),'[IO.File]::WriteAllText($env:LYV_FALLBACK,"fallback")');
  const core=join(root,'launcher','core.ps1');
  const registered=join(root,'registered');
  // Stand in for the interactive desktop only. Never change an existing session's signal.
  await writeFile(core,String.raw`param([string]$Register, [switch]$Background)
    $created = $false
    $ready = [Threading.EventWaitHandle]::new($true, 'ManualReset', 'Local\Mymio.Core.Ready.v1', [ref]$created)
    try {
      [IO.File]::WriteAllText($env:LYV_REGISTERED,"$Register $Background")
      Start-Sleep -Milliseconds 900
    } finally { $ready.Dispose() }`);
  const launch=async()=>{
    const child=spawn('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',launcher,'-NoBrowser'],{
      windowsHide:true,stdio:'ignore',env:{...process.env,LYV_DATA:join(root,'workspace.json'),LYV_PORT:String(port),
        LYV_FALLBACK:fallback,LYV_REGISTERED:registered}
    });
    assert.equal((await once(child,'exit'))[0],0);
  };
  await launch();
  for(let i=0;i<35&&!await readFile(registered).catch(()=>null);i++)await delay(100);
  assert.equal(await readFile(registered,'utf8').catch(()=>''),'lyv True');
  await delay(1100);
  await assert.rejects(readFile(fallback),{code:'ENOENT'});
  await rm(core);
  await launch();
  for(let i=0;i<35&&!await readFile(fallback).catch(()=>null);i++)await delay(100);
  assert.equal(await readFile(fallback,'utf8'),'fallback');
});

test('stopping Lyv by its marker closes its on-demand quiz worker',{
  skip:python?false:'Requires Python 3.11+ with SQLite',timeout:20000
},async t=>{
  const root=await workspace(t);
  const file=join(root,'workspace.json');
  const probe=createServer();
  probe.listen(0,'127.0.0.1');
  await once(probe,'listening');
  const {port}=probe.address();
  await new Promise(done=>probe.close(done));
  const server=fileURLToPath(new URL('../server.mjs',import.meta.url));
  const child=spawn(process.execPath,[server,'--desktop','--core-on-demand'],{
    cwd:root,windowsHide:true,env:{...process.env,LYV_PORT:String(port),LYV_DATA:file,LYV_PYTHON:python,
      LYV_KICK_WEBHOOK_URL:'',LYV_PAD_ADDRESS:''}
  });
  const marker=file+'.'+port+'.desktop';
  const descriptor=file+'.core.json';
  const exited=once(child,'exit');
  t.after(async()=>{
    await rm(marker,{force:true});
    if(child.exitCode===null)await Promise.race([exited,delay(3500,undefined,{ref:false})]);
    if(child.exitCode===null)child.kill();
  });
  await once(child.stdout,'data');
  await assert.rejects(readFile(descriptor),{code:'ENOENT'});
  const response=await fetch('http://127.0.0.1:'+port+'/api/trivioza/state?mode=rehearsal');
  assert.equal(response.status,200);
  assert.equal((await response.json()).phase,'idle');
  assert.ok(JSON.parse(await readFile(descriptor,'utf8')).instance);
  await rm(marker);
  assert.equal((await exited)[0],0);
  await assert.rejects(readFile(descriptor),{code:'ENOENT'});
});
