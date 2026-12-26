import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';
import {WorkspaceError} from './store.mjs';
import {createTrivioza as createClient} from './trivioza.mjs';
import {findPython} from './python-finder.mjs';

const agent = fileURLToPath(new URL('../mymio-core/agent.py',import.meta.url));
const failed = () => new WorkspaceError(503,'Could not start MyMio Core. Check that the workspace is writable and the bundled Trivioza files are present.');

async function runningCore(file) {
  try {
    const info = JSON.parse(await readFile(file+'.core.json','utf8'));
    if (info.product!=='MyMio Core' || info.version!==1 || !Number.isInteger(info.port) || info.port<1 || info.port>65535 ||
        !/^[a-f0-9]{32}$/u.test(info.instance) || !/^[a-f0-9]{64}$/u.test(info.token)) return;
    const base = 'http://127.0.0.1:'+info.port;
    const reply = await fetch(base+'/health',{redirect:'error',signal:AbortSignal.timeout(1000)});
    if (!reply.ok) return;
    const health = await reply.json();
    if (health.instance===info.instance && health.product===info.product && health.version===info.version) return {...info,base};
  } catch { /* No descriptor yet, or the previous process has stopped. */ }
}

async function attach(file) {
  if (await runningCore(file)) return;
  const python = await findPython();
  if(!python)throw new WorkspaceError(503,'Trivioza needs Python 3.11 or newer with SQLite. Install Python or set LYV_PYTHON to its executable, then restart Lyv!.');
  const child = spawn(python,['-I','-B',agent,file],{windowsHide:true,stdio:['ignore','pipe','ignore']});
  // Windows venv's python.exe forwards to a separate process, so it has a
  // different PID. Only the worker holding the workspace lock prints its
  // bound address on this private pipe. A competing tray cannot print here.
  let ready='';
  child.stdout.setEncoding('utf8').on('data',chunk=>{
    if(ready.length<256 && !ready.includes('\n'))ready+=chunk;
  });
  let ended = false;
  const stopped = new Promise(done=>{
    const finish = () => {ended=true;done();};
    child.once('error',finish);
    child.once('exit',finish);
  });
  const until=Date.now()+6000;
  // Core owns a workspace lock. Another launcher may win while Python is loading.
  do {
    await delay(60);
    const core=await runningCore(file);
    if (core) {
      if (ended) return;
      if (core.pid!==child.pid) {
        if(!ready.includes('\n'))continue;
        if(ready.trim()!=='MyMio Core ready on '+new URL(core.base).host)return;
      }
      return async () => {
        if (ended) return;
        // Address the exact instance we started. Never stop a later tray agent.
        try {
          await fetch(core.base+'/quit',{method:'POST',redirect:'error',signal:AbortSignal.timeout(1500),
            headers:{'X-Mymio-Core-Token':core.token}});
        } catch { /* Core may have exited with the terminal. */ }
        await Promise.race([stopped,delay(1800,undefined,{ref:false})]);
        if (!ended) child.kill();
        await stopped;
      };
    }
  } while (!ended && Date.now()<until);
  if (!ended) child.kill();
  throw failed();
}

export function createTrivioza({onDemand=process.argv.includes('--core-on-demand'),...options}) {
  const client = createClient(options);
  if (!onDemand) return client;
  let startup,closed=false;
  const wrapped={...client};
  // Only a real quiz request can launch Core. Keep one startup promise across
  // studio, OBS and catalog requests. Respect an explicit quit for this session.
  for (const method of ['catalog','state','control','simulate']) {
    wrapped[method]=async (...args)=>{
      if (closed) throw new WorkspaceError(503,'Lyv! is closing.');
      startup ??= attach(resolve(options.file)).catch(error=>{
        // Retry a failed start, but never relaunch a worker the user quit.
        startup=undefined;
        throw error;
      });
      await startup;
      return client[method](...args);
    };
  }
  wrapped.close=async ()=>{
    if (closed) return;
    closed=true;
    await client.close();
    const stop=await startup?.catch(()=>undefined);
    await stop?.();
  };
  return wrapped;
}
