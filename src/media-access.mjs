import {spawn} from 'node:child_process';
import {accessSync, constants} from 'node:fs';
import {createServer} from 'node:http';
import {delimiter, isAbsolute, join} from 'node:path';

import {WorkspaceError} from './store.mjs';

function cloudflaredPath() {
  const executable = process.platform === 'win32' ? 'cloudflared.exe' : 'cloudflared';
  const configured = process.env.LYV_CLOUDFLARED;
  const paths = configured && isAbsolute(configured) ? [configured] :
    (process.env.PATH ?? '').split(delimiter).filter(isAbsolute).map(folder => join(folder, executable));
  return paths.find(path => {
    try { accessSync(path, constants.X_OK); return true; } catch { return false; }
  });
}

function originFrom(value) {
  if (typeof value !== 'string' || value.length > 512) throw new WorkspaceError(422, 'Enter an HTTPS address for guest links.');
  if (!value.trim()) return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol === 'https:' && url.pathname === '/' && !url.username && !url.password && !url.search && !url.hash) return url.origin;
  } catch { /* show the same address guidance */ }
  throw new WorkspaceError(422, 'Enter the HTTPS address without a path, query, or password.');
}

export function createMediaAccess({port, handler, executable = cloudflaredPath(), prepareExecutable,
  startProcess = spawn, onLinkClosed = () => {}}) {
  let manualOrigin = '';
  let tunnelOrigin = '';
  let state = 'off';
  let message = '';
  let process = null;
  let timeout = null;
  let listening = null;
  let closing = false;
  let setup = null;
  const listener = createServer({requestTimeout:10000, headersTimeout:5000, keepAliveTimeout:5000}, handler);
  listener.maxConnections = 64;

  function address() {
    return `http://127.0.0.1:${listener.address()?.port ?? port}`;
  }

  function open() {
    if (closing) throw new WorkspaceError(409, 'Lyv! is closing its guest listener.');
    if (listener.listening) return Promise.resolve();
    if (!listening) listening = new Promise((resolve, reject) => {
      const failed = () => reject(new WorkspaceError(409, 'Lyv! could not open its guest port. Check that the port is free.'));
      listener.once('error', failed);
      listener.listen(port, '127.0.0.1', () => {
        listener.removeListener('error', failed);
        resolve();
      });
    }).finally(() => { listening = null; });
    return listening;
  }

  async function closeListener() {
    await listening?.catch(() => {});
    if (!listener.listening) return;
    await new Promise(resolve => {
      listener.close(resolve);
      listener.closeAllConnections();
    });
  }

  function stopProcess() {
    setup?.abort();
    setup = null;
    clearTimeout(timeout);
    timeout = null;
    const child = process;
    process = null;
    tunnelOrigin = '';
    if (child && child.exitCode === null && child.signalCode === null) child.kill();
  }

  function fail(error) {
    const wasReachable = Boolean(tunnelOrigin);
    stopProcess();
    state = 'error';
    message = error;
    if (wasReachable) onLinkClosed();
  }

  function start() {
    if (!executable && !prepareExecutable) throw new WorkspaceError(409, 'Install cloudflared or connect an existing HTTPS tunnel.');
    if (manualOrigin) throw new WorkspaceError(409, 'Clear the current public address before opening a temporary link.');
    if (state === 'starting' || state === 'ready') return;
    state = 'starting';
    message = '';
    setup = new AbortController();
    void launch(setup);
  }

  async function launch(operation) {
    try {
      const binary = executable ?? await prepareExecutable({signal:operation.signal});
      if (setup !== operation) return;
      await open();
      if (setup !== operation) return;
      const child = startProcess(binary, ['tunnel', '--no-autoupdate', '--url', address()], {
        stdio:['ignore','pipe','pipe'], windowsHide:true, shell:false,
      });
      process = child;
      const inspect = stream => {
        let tail = '';
        stream.on('data', chunk => {
          if (process !== child || state !== 'starting') return;
          tail = (tail + chunk.toString()).slice(-4096);
          const url = tail.match(/https:\/\/[a-z0-9-]+\.trycloudflare\.com(?=\s|\||$)/u)?.[0];
          if (url) {
            clearTimeout(timeout);
            timeout = null;
            tunnelOrigin = url;
            state = 'ready';
          }
        });
      };
      inspect(child.stdout);
      inspect(child.stderr);
      child.once('error', () => {
        if (process === child) fail('Lyv! could not start cloudflared. Check the installation or use an existing HTTPS address.');
      });
      child.once('exit', () => {
        if (process === child) fail('The temporary link closed. Try again or use an existing HTTPS address.');
      });
      timeout = setTimeout(() => {
        if (process === child && state === 'starting') fail('A temporary link did not appear. Check your network or use an existing HTTPS address.');
      }, 35000);
      timeout.unref();
    } catch (error) {
      if (setup === operation) fail(error instanceof WorkspaceError ? error.message : 'Lyv! could not prepare the temporary guest link.');
    }
  }

  async function setAddress(value) {
    const next = originFrom(value);
    if (state === 'starting' || state === 'ready') throw new WorkspaceError(409, 'Stop the temporary link before changing the public address.');
    if (next) await open();
    manualOrigin = next;
    message = '';
    state = 'off';
    if (!next) await closeListener();
  }

  function snapshot() {
    return {publicOrigin: manualOrigin || tunnelOrigin, tunnel:state, tunnelAvailable:Boolean(executable || prepareExecutable),
      receiving:listener.listening, listenerAddress:address(), tunnelError:message};
  }

  return {snapshot, setAddress, start,
    async stop() {
      stopProcess();
      state = 'off';
      message = '';
      if (!manualOrigin) await closeListener();
    },
    async close() {
      closing = true;
      stopProcess();
      state = 'off';
      manualOrigin = '';
      await closeListener();
    },
  };
}
