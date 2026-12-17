import {createHash, randomUUID} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {chmod, lstat, mkdir, open, rename, rm} from 'node:fs/promises';
import {join, resolve} from 'node:path';

import {WorkspaceError} from './store.mjs';

const version = '2026.12.0';
const minimumSize = 1024 * 1024;
const maximumSize = 96 * 1024 * 1024;
const releaseHosts = new Set(['github.com','release-assets.githubusercontent.com','objects.githubusercontent.com']);
const releases = {
  'win32-x64': ['cloudflared-windows-amd64.exe','d0e5ea55d46d0d28e5b55029f5a960b08751594634eb75e43652aeeb0082bcba'],
  'linux-x64': ['cloudflared-linux-amd64','55a73f40dfac9bee4a3bde83d8e8ff9364ba35816c4921adca949dc4fb9ba3ef'],
  'linux-arm64': ['cloudflared-linux-arm64','113022beb797eb4bb1fa4a32f451aac7ea013dbfad1a55ee22b59c424bf2d373'],
};
const cancelled = () => new WorkspaceError(409,'Cloudflare Tunnel setup was cancelled.');

async function verified(path, checksum, signal) {
  signal?.throwIfAborted();
  let file;
  try { file = await lstat(path); }
  catch (error) {
    if (error.code === 'ENOENT') return false;
    throw error;
  }
  if (!file.isFile()) throw new WorkspaceError(409,'The local Cloudflare Tunnel path is not a regular file.');
  if (file.size < minimumSize || file.size > maximumSize) return false;
  const hash = createHash('sha256');
  let bytes = 0;
  for await (const chunk of createReadStream(path,{signal})) {
    bytes += chunk.byteLength;
    if (bytes > file.size) return false;
    hash.update(chunk);
  }
  return bytes === file.size && hash.digest('hex') === checksum;
}

async function downloadResponse(asset, fetcher, signal) {
  let url = new URL(`https://github.com/cloudflare/cloudflared/releases/download/${version}/${asset}`);
  for (let hop = 0; hop <= 3; hop++) {
    let response;
    try { response = await fetcher(url,{signal,redirect:'manual',headers:{'Accept-Encoding':'identity'}}); }
    catch {
      signal.throwIfAborted();
      throw new WorkspaceError(502,'Cloudflare Tunnel could not be downloaded. Check your connection and try again.');
    }
    if (response.status === 200 && response.body) return response;
    await response.body?.cancel().catch(() => {});
    const location = response.headers.get('location');
    if (![301,302,303,307,308].includes(response.status) || !location) break;
    try { url = new URL(location,url); }
    catch { break; }
    if (url.protocol !== 'https:' || url.username || url.password || url.port || !releaseHosts.has(url.hostname)) break;
  }
  throw new WorkspaceError(502,'Cloudflare Tunnel could not be downloaded from its release page.');
}

async function writeVerified(response, staged, checksum, signal) {
  const declaredSize = response.headers.get('content-length');
  if (declaredSize !== null && (!/^\d+$/u.test(declaredSize) || +declaredSize < minimumSize || +declaredSize > maximumSize)) {
    await response.body.cancel().catch(() => {});
    throw new WorkspaceError(502,'Cloudflare Tunnel returned an unexpected file size.');
  }
  let file;
  let bytes = 0;
  const hash = createHash('sha256');
  try {
    signal.throwIfAborted();
    file = await open(staged,'wx',0o700);
    for await (const chunk of response.body) {
      signal.throwIfAborted();
      bytes += chunk.byteLength;
      if (bytes > maximumSize || (declaredSize !== null && bytes > +declaredSize)) {
        throw new WorkspaceError(502,'Cloudflare Tunnel returned an unexpected file size.');
      }
      hash.update(chunk);
      await file.writeFile(chunk);
    }
    if (bytes < minimumSize || (declaredSize !== null && bytes !== +declaredSize)) {
      throw new WorkspaceError(502,'Cloudflare Tunnel returned an incomplete download.');
    }
    if (hash.digest('hex') !== checksum) throw new WorkspaceError(502,'Cloudflare Tunnel failed its download integrity check.');
    await file.sync();
  } finally {
    await file?.close();
    await response.body.cancel().catch(() => {});
  }
}

export function createMediaTunnelInstaller({directory, fetcher = fetch, platform = process.platform, arch = process.arch} = {}) {
  const release = releases[`${platform}-${arch}`];
  let preparing;

  async function install(signal) {
    if (!release) throw new WorkspaceError(409,'Automatic Cloudflare Tunnel setup is unavailable on this system. Use an existing HTTPS tunnel.');
    const [asset,checksum] = release;
    const cache = resolve(directory);
    const executable = join(cache,`cloudflared-${version}-${platform}-${arch}${platform === 'win32' ? '.exe' : ''}`);
    const staged = join(cache,`.cloudflared-${randomUUID()}.download`);
    try {
      signal?.throwIfAborted();
      await mkdir(cache,{recursive:true,mode:0o700});
      if (!await verified(executable,checksum,signal)) {
        const timeout = AbortSignal.timeout(90_000);
        const downloadSignal = signal ? AbortSignal.any([timeout,signal]) : timeout;
        await writeVerified(await downloadResponse(asset,fetcher,downloadSignal),staged,checksum,downloadSignal);
        // Another launcher can finish installing the same pinned release while this one downloads.
        if (!await verified(executable,checksum,signal)) await rename(staged,executable);
      }
      signal?.throwIfAborted();
      if (platform === 'linux') await chmod(executable,0o700);
      return executable;
    } catch (error) {
      if (signal?.aborted) throw cancelled();
      if (error instanceof WorkspaceError) throw error;
      if (error.code === 'ENOSPC') throw new WorkspaceError(507,'Free some disk space before setting up Cloudflare Tunnel.');
      if (['EACCES','EPERM','EROFS'].includes(error.code)) throw new WorkspaceError(507,'Lyv! could not write its local Cloudflare Tunnel files.');
      throw new WorkspaceError(502,'Cloudflare Tunnel setup was interrupted. Try again or use an existing HTTPS tunnel.');
    } finally {
      await rm(staged,{force:true}).catch(() => {});
    }
  }

  return {available:Boolean(release),prepare({signal} = {}) {
    if (signal?.aborted) return Promise.reject(cancelled());
    if (preparing && !preparing.signal?.aborted) return preparing.promise;
    const operation = {signal,promise:install(signal).finally(() => {
      if (preparing === operation) preparing = undefined;
    })};
    preparing = operation;
    return operation.promise;
  }};
}
