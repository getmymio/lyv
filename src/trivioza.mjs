import {spawn} from 'node:child_process';
import {createInterface} from 'node:readline';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {WorkspaceError} from './store.mjs';

const bridge = fileURLToPath(new URL('../vendor/trivioza/bridge.py',import.meta.url));
const unavailable = () => new WorkspaceError(503,'Trivioza needs Python 3.11 or newer. Install it on your PATH, or set LYV_PYTHON to its executable, then reopen the quiz.');

export function createTrivioza({file, onState, onUnavailable, now=Date.now}) {
  const pending = new Map();
  const states = new Map();
  const ticking = new Set();
  let child;
  let sequence = 0;
  let closed = false;

  function start() {
    const python = process.env.LYV_PYTHON || (process.platform === 'win32' ? 'python' : 'python3');
    const processHandle = spawn(python,['-B','-X','utf8','-u',bridge,resolve(file)],{
      stdio:['pipe','pipe','inherit'],windowsHide:true,
    });
    const reader = createInterface({input:processHandle.stdout,crlfDelay:Infinity});
    const reset = () => {
      if (processHandle !== child) return;
      child = undefined;
      reader.close();
      states.clear();
      onUnavailable();
      for (const job of pending.values()) {
        clearTimeout(job.timer);
        job.reject(unavailable());
      }
      pending.clear();
    };
    processHandle.on('error',reset);
    processHandle.on('close',reset);
    processHandle.stdin.on('error',() => processHandle.kill());
    reader.on('line',line => {
      let message;
      try { message = JSON.parse(line); }
      catch { processHandle.kill(); return; }
      const {id,result,error,status} = message;
      const job = pending.get(id);
      if (!job) return;
      clearTimeout(job.timer);
      pending.delete(id);
      if (error) job.reject(new WorkspaceError(status,error));
      else job.resolve(result);
    });
    return processHandle;
  }

  async function request(mode,operation,params) {
    if (closed) throw unavailable();
    if (pending.size >= 128) throw new WorkspaceError(429,'Trivioza is busy. Try again in a moment.');
    child ??= start();
    const running = child;
    const id = ++sequence;
    return new Promise((resolve,reject) => {
      const timer = setTimeout(() => running.kill(),10000);
      timer.unref();
      pending.set(id,{resolve,reject,timer});
      running.stdin.write(JSON.stringify({id,mode,operation,...params})+'\n');
    });
  }

  function publish(mode,state) {
    if (!state || state.revision <= (states.get(mode)?.revision ?? -1)) return;
    states.set(mode,state);
    onState(mode);
  }

  async function guess(mode,payload) {
    const result = await request(mode,'guess',payload);
    publish(mode,result.state);
    return {...result,state:states.get(mode)};
  }

  return {
    get:mode => states.get(mode),
    catalog:mode => request(mode,'catalog'),
    async state(mode) {
      const state = await request(mode,'state');
      publish(mode,state);
      return states.get(mode);
    },
    async control(mode,{action,payload={}}) {
      const state = await request(mode,'control',{action,payload});
      publish(mode,state);
      return states.get(mode);
    },
    simulate(mode,{user,text}) {
      if (mode !== 'rehearsal') throw new WorkspaceError(403,'Switch to Rehearsal to send a test answer.');
      if (typeof user !== 'string' || !user.trim() || user.length > 40 || typeof text !== 'string' || text.length > 140) {
        throw new WorkspaceError(422,'Enter a test viewer name and quiz answer.');
      }
      return guess(mode,{user:'test:'+user.trim().toLowerCase(),display:user.trim(),text});
    },
    forward(mode,{user,display,text,at=now()}) {
      if (states.get(mode)?.phase === 'open' && text.length <= 140) {
        void guess(mode,{user,display,text,at:Math.trunc(at)}).catch(() => {});
      }
    },
    tick() {
      for (const [mode,state] of states) {
        if (state.phase === 'idle' || state.complete || ticking.has(mode)) continue;
        ticking.add(mode);
        void request(mode,'tick').then(updated => publish(mode,updated)).catch(() => {}).finally(() => ticking.delete(mode));
      }
    },
    async close() {
      closed = true;
      if (!child) return;
      const running = child;
      const done = new Promise(resolve => running.once('close',resolve));
      const timer = setTimeout(() => running.kill(),2000);
      running.stdin.end();
      await done;
      clearTimeout(timer);
    },
  };
}
