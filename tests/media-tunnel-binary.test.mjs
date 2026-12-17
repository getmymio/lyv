import assert from 'node:assert/strict';
import {mkdtemp, readFile, readdir, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

import {createMediaTunnelInstaller} from '../src/media-tunnel-binary.mjs';

async function cache(t) {
  const directory = await mkdtemp(join(tmpdir(),'lyv-tunnel-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  return directory;
}

test('the installer waits for an explicit request and handles unsupported platforms', async t => {
  const directory = await cache(t);
  const fetcher = () => assert.fail('The installer should not fetch on initialization or an unsupported system');
  const supported = createMediaTunnelInstaller({directory,platform:'linux',arch:'x64',fetcher});
  assert.equal(supported.available,true);
  const unsupported = createMediaTunnelInstaller({directory,platform:'win32',arch:'arm64',fetcher});
  assert.equal(unsupported.available,false);
  await assert.rejects(unsupported.prepare(),{status:409});
  assert.deepEqual(await readdir(directory),[]);
});

test('simultaneous explicit requests share one pinned download and a bad checksum preserves the previous file', async t => {
  const directory = await cache(t);
  const filename = 'cloudflared-2026.12.0-win32-x64.exe';
  const prior = Buffer.from('unverified previous cache');
  await writeFile(join(directory,filename),prior);
  const requests = [];
  const installer = createMediaTunnelInstaller({directory,platform:'win32',arch:'x64',fetcher:async (url,options) => {
    requests.push(url.href);
    assert.equal(options.redirect,'manual');
    assert.ok(options.signal instanceof AbortSignal);
    if (url.hostname === 'github.com') return new Response(null,{status:302,
      headers:{location:'https://release-assets.githubusercontent.com/official-release-asset'}});
    return new Response(new Uint8Array(1024 * 1024));
  }});
  const pending = installer.prepare();
  assert.equal(installer.prepare(),pending);
  await assert.rejects(pending,{status:502,message:/integrity check/u});
  assert.deepEqual(requests,[
    'https://github.com/cloudflare/cloudflared/releases/download/2026.12.0/cloudflared-windows-amd64.exe',
    'https://release-assets.githubusercontent.com/official-release-asset',
  ]);
  assert.deepEqual(await readdir(directory),[filename]);
  assert.deepEqual(await readFile(join(directory,filename)),prior);
});

test('the installer checks the destination before following an asset redirect', async t => {
  const directory = await cache(t);
  let calls = 0;
  const installer = createMediaTunnelInstaller({directory,platform:'linux',arch:'arm64',fetcher:async url => {
    assert.equal(++calls,1);
    assert.match(url.href,/\/2026\.12\.0\/cloudflared-linux-arm64$/u);
    return new Response(null,{status:307,headers:{location:'https://release-assets.githubusercontent.com@127.0.0.1/wrong'}});
  }});
  await assert.rejects(installer.prepare(),{status:502,message:/release page/u});
  assert.deepEqual(await readdir(directory),[]);
});

test('oversize and truncated responses never leave a partially installed file and can be retried', async t => {
  const directory = await cache(t);
  const size = 1024 * 1024;
  let calls = 0;
  const installer = createMediaTunnelInstaller({directory,platform:'linux',arch:'x64',fetcher:async () => {
    if (++calls === 1) return new Response('oversize',{headers:{'content-length':String(size * 97)}});
    return new Response(new Uint8Array(size),{headers:{'content-length':String(size+1)}});
  }});
  await assert.rejects(installer.prepare(),{status:502,message:/unexpected file size/u});
  assert.deepEqual(await readdir(directory),[]);
  await assert.rejects(installer.prepare(),{status:502,message:/incomplete download/u});
  assert.deepEqual(await readdir(directory),[]);
});

test('stopping tunnel setup aborts the open download, cleans staging, and allows a later attempt', {timeout:5000}, async t => {
  const directory = await cache(t);
  const cancelled = new AbortController();
  let requestReady;
  const receiving = new Promise(resolve => { requestReady = resolve; });
  let calls = 0;
  const installer = createMediaTunnelInstaller({directory,platform:'linux',arch:'x64',fetcher:async (_, {signal}) => {
    if (++calls > 1) return new Response('subsequent attempt');
    const body = new ReadableStream({
      start(stream) {
        stream.enqueue(new Uint8Array(1024 * 1024));
        signal.addEventListener('abort',() => stream.error(signal.reason),{once:true});
      },
      pull() {
        requestReady();
        return new Promise(() => {});
      },
    });
    return new Response(body);
  }});
  const first = installer.prepare({signal:cancelled.signal});
  const stopped = assert.rejects(first,{status:409,message:/cancelled/u});
  await receiving;
  assert.match((await readdir(directory))[0],/\.download$/u);
  cancelled.abort();
  await stopped;
  assert.deepEqual(await readdir(directory),[]);
  await assert.rejects(installer.prepare(),{status:502,message:/incomplete download/u});
  assert.equal(calls,2);
});
