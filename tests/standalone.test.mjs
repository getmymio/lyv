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

test('portable setup reports missing music, artwork, tutorials and captions before going live',async t=>{
  const cwd=await sandbox(t);
  // Simulate an incomplete extraction without deleting the actual game assets.
  const preload=`
    import fs from 'node:fs/promises';
    import {syncBuiltinESMExports} from 'node:module';
    const stat=fs.stat;
    fs.stat=(path,...args)=>String(path).endsWith(process.env.MISSING_ASSET)?Promise.resolve(null):stat(path,...args);
    syncBuiltinESMExports();
  `;
  for(const name of ['tower.ogg','last-shop-hall.webp','last-shop-spire.webp','climber-3.ogg',
    'where-the-wagons-were.mp4','where-the-wagons-were-vertical.mp4','where-the-wagons-were.vtt','boss-catch.mp4','boss-catch-vertical.mp4','boss-catch.vtt','millwater.mp4','millwater-vertical.mp4','millwater.vtt',
    'borrowed-walls.mp4','borrowed-walls-vertical.mp4','borrowed-walls.vtt',
    'ferry-hungry.mp4','ferry-hungry-vertical.mp4','ferry-hungry.vtt']){
    const env={...process.env,LYV_DATA:join(cwd,'workspace.json'),MISSING_ASSET:name};
    const args=['--import','data:text/javascript,'+encodeURIComponent(preload),doctor];
    if(name.endsWith('.ogg'))await run(process.execPath,args,{cwd,env});
    await assert.rejects(run(process.execPath,[...args,'--require-media'],{cwd,env}),
      error=>error.code===1&&error.stderr.includes(name));
  }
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
  const guide=await (await fetch(url+'/games-help.html')).text();
  assert.match(guide,/href="#aisle-99"/);
  assert.match(guide,/href="#ferry-hungry"/);
  assert.ok(guide.includes('src="/games/ferry-hungry.vtt"'));
  const ferryText=await fetch(url+'/games/ferry-hungry.vtt');
  assert.match(ferryText.headers.get('content-type'),/^text\/vtt/);
  assert.match(await ferryText.text(),/^WEBVTT[\s\S]*!join[\s\S]*!finish rice[\s\S]*!pass 12[\s\S]*!cool/);
  for(const file of ['aisle-99.mp4','aisle-99-vertical.mp4','ferry-hungry.mp4','ferry-hungry-vertical.mp4']){
    assert.ok(guide.includes('src="/games/'+file+'"'));
    const lesson=await fetch(url+'/games/'+file,{headers:{Range:'bytes=4-7'}});
    assert.equal(lesson.status,206);
    assert.equal(await lesson.text(),'ftyp');
  }
  assert.ok(guide.includes('src="/games/aisle-99.vtt"'));
  const aisleText=await fetch(url+'/games/aisle-99.vtt');
  assert.match(aisleText.headers.get('content-type'),/^text\/vtt/);
  assert.match(await aisleText.text(),/^WEBVTT[\s\S]*!join/);
  assert.match(guide,/src="\/games\/fourth-seal\.mp4"/);
  assert.match(guide,/src="\/games\/fourth-seal\.vtt"/);
  assert.ok(guide.includes('src="/games/crooked-cork-vertical.mp4"'));
  assert.ok(guide.includes('src="/games/crooked-cork.mp4"'));
  assert.ok(guide.includes('src="/games/crooked-cork.vtt"'));
  const corkText=await fetch(url+'/games/crooked-cork.vtt');
  assert.match(await corkText.text(),/!mend 17 43/);
  const clip=await fetch(url+'/games/crooked-cork.mp4',{headers:{Range:'bytes=4-7'}});
  assert.equal(clip.status,206);
  assert.equal(await clip.text(),'ftyp');
  const captions=await fetch(url+'/games/fourth-seal.vtt');
  assert.match(captions.headers.get('content-type'),/^text\/vtt/);
  assert.match(await captions.text(),/^WEBVTT[\s\S]*!join[\s\S]*!ransom 17/);
  const seek=range=>fetch(url+'/games/fourth-seal.mp4',{headers:{Range:'bytes='+range}});
  const head=await seek('0-15');
  assert.equal(head.status,206);
  assert.equal(head.headers.get('content-type'),'video/mp4');
  assert.equal(head.headers.get('accept-ranges'),'bytes');
  assert.match(head.headers.get('content-range'),/^bytes 0-15\/\d+$/);
  const size=Number(head.headers.get('content-range').split('/')[1]);
  assert.equal(Buffer.from(await head.arrayBuffer()).toString('ascii',4,8),'ftyp');
  const tail=await seek('-16');
  assert.equal(tail.status,206);
  assert.equal(tail.headers.get('content-range'),'bytes '+(size-16)+'-'+(size-1)+'/'+size);
  assert.equal((await tail.arrayBuffer()).byteLength,16);
  const invalid=await seek(size+'-');
  assert.equal(invalid.status,416);
  assert.equal(invalid.headers.get('content-range'),'bytes */'+size);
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
