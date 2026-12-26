import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createTrivioza} from '../src/core-launch.mjs';
import {findPython} from '../src/python-finder.mjs';

const python=await findPython();
const requiresPython={skip:python?false:'Requires Python 3.11+ with SQLite for Trivioza'};

async function workspace(t) {
  const folder=await mkdtemp(join(tmpdir(),'lyv-core-test-'));
  const file=join(folder,'path with spaces','workspace.json');
  const clients=[];
  const open=(onDemand=true)=>{
    const client=createTrivioza({file,onDemand,onState:()=>{},onUnavailable:()=>{}});
    clients.push(client);
    return client;
  };
  const descriptor=async()=>JSON.parse(await readFile(file+'.core.json','utf8'));
  t.after(async()=>{
    for(const client of clients.reverse()) await client.close();
    await rm(folder,{recursive:true,force:true,maxRetries:3});
  });
  return {file,open,descriptor};
}

test('the terminal launcher opts into lazy Core startup and the library stays passive',async t=>{
  const {open,descriptor}=await workspace(t);
  const desktop=open(false);
  await assert.rejects(desktop.catalog('live'),{status:503});
  await assert.rejects(descriptor(),{code:'ENOENT'});
  const pkg=JSON.parse(await readFile(new URL('../package.json',import.meta.url),'utf8'));
  assert.match(pkg.scripts.start,/--core-on-demand/);
});

test('parallel first requests share a Core and a second terminal leaves it running',requiresPython,async t=>{
  const {open,descriptor}=await workspace(t);
  const owner=open();
  owner.tick();
  assert.equal(owner.get('live'),undefined);
  await assert.rejects(descriptor(),{code:'ENOENT'});
  const [catalog,state]=await Promise.all([owner.catalog('live'),owner.state('live')]);
  assert.equal(Object.keys(catalog.formats).length,7);
  assert.equal(state.phase,'idle');
  const first=await descriptor();
  const visitor=open();
  assert.equal((await visitor.state('rehearsal')).phase,'idle');
  assert.equal((await descriptor()).instance,first.instance);
  await visitor.close();
  assert.equal((await owner.state('live')).phase,'idle');
  await owner.close();
  await assert.rejects(descriptor(),{code:'ENOENT'});
});

test('an explicit Core quit is respected until a new terminal session',requiresPython,async t=>{
  const {open,descriptor}=await workspace(t);
  const owner=open();
  await owner.state('live');
  const core=await descriptor();
  const response=await fetch('http://127.0.0.1:'+core.port+'/quit',{
    method:'POST',headers:{'X-Mymio-Core-Token':core.token},signal:AbortSignal.timeout(2000),
  });
  assert.equal(response.ok,true);
  await assert.rejects(owner.catalog('live'),{status:503});
  await owner.close();
  await assert.rejects(descriptor(),{code:'ENOENT'});
});

test('a failed interpreter lookup does not poison the next quiz request',requiresPython,async t=>{
  const {open,file}=await workspace(t);
  const before=process.env.LYV_PYTHON;
  const client=open();
  try {
    process.env.LYV_PYTHON=file+'.missing';
    await assert.rejects(client.state('rehearsal'),{status:503,message:/LYV_PYTHON/});
  } finally {
    if(before===undefined)delete process.env.LYV_PYTHON;
    else process.env.LYV_PYTHON=before;
  }
  assert.equal((await client.state('rehearsal')).phase,'idle');
});

if(process.platform==='win32')test('a Windows virtual environment forwarding launcher leaves no orphan quiz worker',requiresPython,async t=>{
  const run=promisify(execFile);
  const {stdout}=await run(python,['-I','-B','-c','import importlib.util;print(int(importlib.util.find_spec("venv") is not None))'],{windowsHide:true});
  if(stdout.trim()!=='1')return t.skip('Requires the optional Python venv module');
  const {open,file,descriptor}=await workspace(t);
  const environment=file+'.venv';
  await run(python,['-I','-B','-m','venv','--without-pip',environment],{windowsHide:true});
  const before=process.env.LYV_PYTHON;
  const owner=open();
  try {
    process.env.LYV_PYTHON=join(environment,'Scripts','python.exe');
    await owner.state('live');
    const core=await descriptor();
    await owner.close();
    try {
      await assert.rejects(descriptor(),{code:'ENOENT'});
    } catch(error) {
      // Terminate only this test's isolated worker if ownership regresses.
      await fetch('http://127.0.0.1:'+core.port+'/quit',{method:'POST',headers:{'X-Mymio-Core-Token':core.token},
        signal:AbortSignal.timeout(2000),redirect:'error'}).catch(()=>{});
      throw error;
    }
  } finally {
    if(before===undefined)delete process.env.LYV_PYTHON;
    else process.env.LYV_PYTHON=before;
  }
});
