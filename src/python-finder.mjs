import {execFile} from 'node:child_process';
import {stat} from 'node:fs/promises';
import {posix,win32} from 'node:path';
import {fileURLToPath} from 'node:url';
import {promisify} from 'node:util';

const projectRoot=fileURLToPath(new URL('../',import.meta.url));
const run=promisify(execFile);

// Resolve absolute paths before spawning. Windows otherwise also searches
// the current directory, and its Microsoft Store aliases can open a window.
export function pythonCandidates({discovery=false,env=process.env,platform=process.platform,root=projectRoot}={}){
  const windows=platform==='win32';
  const path=windows?win32:posix;
  const dirs=(env.PATH??env.Path??'').split(path.delimiter)
    .map(dir=>dir.replace(/^"(.+)"$/,'$1')).filter(dir=>path.isAbsolute(dir));
  const options=[];
  function search(name){
    const file=windows&&!name.toLowerCase().endsWith('.exe')?name+'.exe':name;
    for(const dir of dirs)options.push(path.join(dir,file));
  }
  const explicit=env.LYV_PYTHON?.trim();
  if(explicit){
    if(path.basename(explicit)!==explicit)options.push(path.resolve(root,explicit));
    else search(explicit);
  }else{
    if(discovery && env.MYMIO_YAP_ROOT && path.isAbsolute(env.MYMIO_YAP_ROOT)){
      options.push(path.join(env.MYMIO_YAP_ROOT,'.venv',windows?'Scripts/python.exe':'bin/python'));
    }
    if(windows)options.push(path.join(root,'.runtime','python','python.exe'));
    for(const name of windows?['python','py','python3']:['python3','python'])search(name);
  }
  return [...new Set(options)].filter(file=>!windows||!/[\\/]Microsoft[\\/]WindowsApps(?:[\\/]|$)/i.test(file));
}

// Return the interpreter itself, not the py launcher. Core uses the child's
// PID to decide if this Lyv instance owns the worker and may shut it down.
export async function findPython(options={}){
  const check=options.discovery
    ? 'from zeroconf import AddressResolver, NonUniqueNameException, ServiceInfo, IPVersion; from zeroconf.asyncio import AsyncZeroconf'
    : 'import sqlite3';
  const script='import sys,json\nif sys.version_info < (3,11): sys.exit(1)\n'+check+'\nprint(json.dumps(sys.executable))';
  const env={...(options.env??process.env)};
  delete env.PYLAUNCHER_ALLOW_INSTALL;
  for(const file of pythonCandidates(options)){
    try {
      if(!(await stat(file)).isFile())continue;
      const launcher=/[\\/]py\.exe$/i.test(file)?['-3']:[];
      const {stdout}=await run(file,[...launcher,'-I','-B','-c',script],{
        windowsHide:true,timeout:2500,maxBuffer:8192,env
      });
      const executable=JSON.parse(stdout);
      if(typeof executable==='string' && (await stat(executable)).isFile())return executable;
    } catch {
      // A stale PATH entry or an interpreter missing a module is not fatal.
    }
  }
  return null;
}
