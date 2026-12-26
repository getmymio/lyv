import {test} from 'node:test';
import assert from 'node:assert/strict';
import {findPython,pythonCandidates} from '../src/python-finder.mjs';
import {advertise} from '../src/pad-discovery.mjs';

const windows={
  platform:'win32',root:'C:\\My shows\\lyv-main',
  env:{Path:'C:\\Users\\someone\\AppData\\Local\\Microsoft\\WindowsApps;.;C:\\Windows;C:\\Python312'}
};
const posix={platform:'linux',root:'/tmp/lyv-main',env:{PATH:'.:/usr/local/bin::/usr/bin'}};

test('Windows prefers its own runtime, skips Store aliases and can ask py -3 for the real interpreter',()=>{
  const list=pythonCandidates(windows);
  assert.equal(list[0],'C:\\My shows\\lyv-main\\.runtime\\python\\python.exe');
  assert.ok(list.includes('C:\\Windows\\py.exe'));
  assert.ok(list.includes('C:\\Python312\\python.exe'));
  assert.ok(list.every(path=>!path.includes('WindowsApps') && /^[A-Z]:\\/i.test(path)));
});

test('POSIX prefers python3 and ignores empty and relative PATH entries',()=>{
  assert.deepEqual(pythonCandidates(posix),[
    '/usr/local/bin/python3','/usr/bin/python3','/usr/local/bin/python','/usr/bin/python'
  ]);
});

test('only explicitly configured Yap environments participate in mDNS',()=>{
  assert.deepEqual(pythonCandidates({...posix,discovery:true}),pythonCandidates(posix));
  const env={...posix.env,MYMIO_YAP_ROOT:'/opt/My Apps/Yap'};
  assert.equal(pythonCandidates({...posix,env,discovery:true})[0],'/opt/My Apps/Yap/.venv/bin/python');
  assert.deepEqual(pythonCandidates({...posix,env}),pythonCandidates(posix));
  const explicit={...env,LYV_PYTHON:'/opt/My Python/bin/python3'};
  for(const discovery of [false,true]){
    assert.deepEqual(pythonCandidates({...posix,env:explicit,discovery}),[explicit.LYV_PYTHON]);
  }
});

test('a missing interpreter leaves the numeric Launchpad URL available',async()=>{
  const previous=process.env.LYV_PYTHON;
  try {
    process.env.LYV_PYTHON='no-such-lyv-python';
    assert.equal(await findPython(),null);
    const registration=await advertise('127.0.0.1',1234);
    assert.equal(registration.status,'unavailable');
    await registration.close();
  } finally {
    if(previous===undefined) delete process.env.LYV_PYTHON;
    else process.env.LYV_PYTHON=previous;
  }
});

test('an invalid explicit interpreter is rejected instead of silently switching to another runtime',async()=>{
  assert.equal(await findPython({env:{...process.env,LYV_PYTHON:process.execPath}}),null);
});
