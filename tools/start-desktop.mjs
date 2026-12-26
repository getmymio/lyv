// Start-Process on Windows PowerShell expands brackets twice when redirecting
// both streams. Give the detached server literal file handles instead.
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {closeSync,openSync} from 'node:fs';
import {dirname,join,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=fileURLToPath(new URL('../',import.meta.url));
const logs=process.env.LYV_DATA ? dirname(resolve(root,process.env.LYV_DATA)) : join(root,'.local');
const streams=[];
try {
  for(const name of ['server.log','server-error.log'])streams.push(openSync(join(logs,name),'w',0o600));
  const child=spawn(process.execPath,['server.mjs','--core-on-demand','--desktop'],{
    cwd:root,detached:true,windowsHide:true,stdio:['ignore',...streams]
  });
  await once(child,'spawn');
  child.unref();
  console.log(child.pid);
} finally {
  for(const fd of streams)closeSync(fd);
}
