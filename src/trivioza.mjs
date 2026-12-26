import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {WorkspaceError} from './store.mjs';

const unavailable = () => new WorkspaceError(503,'MyMio Core is offline. Open MyMio Core from your Lyv folder, then reload Trivioza.');

export function createTrivioza({file, onState, onUnavailable, now=Date.now}) {
  const descriptor = resolve(file)+'.core.json';
  const states = new Map();
  const ticking = new Set();
  let instance;
  let pending = 0;
  let queue = Promise.resolve();
  let closed = false;

  function disconnect() {
    instance = undefined;
    if (!states.size) return;
    states.clear();
    onUnavailable();
  }

  async function send(mode,operation,params) {
    if (closed) throw unavailable();
    let response;
    let result;
    try {
      const core = JSON.parse(await readFile(descriptor,'utf8'));
      if (core.product !== 'MyMio Core' || core.version !== 1 ||
          !Number.isInteger(core.port) || core.port < 1 || core.port > 65535 ||
          typeof core.instance !== 'string' || !/^[a-f0-9]{32}$/u.test(core.instance) ||
          typeof core.token !== 'string' || !/^[a-f0-9]{64}$/u.test(core.token)) throw unavailable();
      const base = 'http://127.0.0.1:'+core.port;
      const options = {redirect:'error',signal:AbortSignal.timeout(4000)};
      if (instance !== core.instance) {
        disconnect();
        const info = await fetch(base+'/health',options);
        const health = await info.json();
        if (!info.ok || health.product !== core.product || health.version !== core.version ||
            health.instance !== core.instance) throw unavailable();
        instance = core.instance;
      }
      response = await fetch(base+'/v1/trivioza',{...options,method:'POST',headers:{
        'Content-Type':'application/json','X-Mymio-Core-Token':core.token,
      },body:JSON.stringify({mode,operation,...params})});
      result = await response.json();
      if (response.status === 403 || response.status === 404) throw unavailable();
    } catch {
      disconnect();
      throw unavailable();
    }
    if (!response.ok) throw new WorkspaceError(response.status,result.error);
    return result;
  }

  async function request(mode,operation,params) {
    if (pending >= 128) throw new WorkspaceError(429,'Trivioza is busy. Try again in a moment.');
    pending++;
    // Preserve chat arrival order even when several viewers answer together.
    const result = queue.then(() => send(mode,operation,params));
    queue = result.catch(() => {});
    try { return await result; }
    finally { pending--; }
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
    async control(mode,{action,payload={},expected}) {
      const state = await request(mode,'control',{action,payload,expected});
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
        void request(mode,'state').then(updated => publish(mode,updated)).catch(() => {}).finally(() => ticking.delete(mode));
      }
    },
    async close() {
      closed = true;
      await queue;
    },
  };
}
