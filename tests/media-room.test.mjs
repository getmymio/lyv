import {strict as assert} from 'node:assert';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

import {createMediaRoom} from '../src/media-room.mjs';

const makeSlot = (room, name, kind = 'guest') => room.command({action:'create',name,kind}).slots.at(-1);
const offer = {type:'offer',sdp:'v=0\r\ns=-\r\n'};
const answer = {type:'answer',sdp:'v=0\r\ns=-\r\n'};
const candidate = {candidate:'candidate:1 1 udp 1 127.0.0.1 3478 typ host',sdpMid:'0',sdpMLineIndex:0,usernameFragment:null};
const status = code => ({status:code});

test('preview can connect backstage and the OBS source only receives authorized stage signaling', () => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  const preview = room.connect('preview',{id:slot.id});
  const output = room.connect('output',{key:slot.key});
  assert.throws(() => room.command({action:'stage',id:slot.id,onAir:true}),status(409));
  const guest = room.connect('guest',{invite:slot.invite});
  assert.equal(guest.name,'Guest');
  assert.equal(guest.kind,'guest');
  assert.throws(() => room.connect('guest',{invite:slot.invite}),status(409));

  const [{peer:backstage}] = room.poll(guest.token).events;
  room.signal(guest.token,{peer:backstage,description:offer});
  assert.deepEqual(room.poll(preview.token).events,[{type:'signal',peer:backstage,description:offer}]);
  assert.deepEqual(room.poll(output.token),{events:[],onAir:false,muted:false});
  assert.throws(() => room.signal(preview.token,{peer:backstage,talking:true}),status(422));
  room.signal(preview.token,{peer:backstage,description:answer});
  assert.deepEqual(room.poll(guest.token).events,[{type:'signal',peer:backstage,description:answer}]);
  room.signal(preview.token,{peer:backstage,talking:true});
  assert.deepEqual(room.poll(guest.token).events,[{type:'signal',peer:backstage,talking:true}]);
  assert.throws(() => room.signal(guest.token,{peer:backstage,talking:true}),status(422));

  room.command({action:'stage',id:slot.id,onAir:true});
  const [{peer:onAir}] = room.poll(guest.token).events;
  assert.notEqual(onAir,backstage);
  room.signal(guest.token,{peer:onAir,description:offer});
  assert.deepEqual(room.poll(output.token),{events:[{type:'signal',peer:onAir,description:offer}],onAir:true,muted:false});
  room.signal(output.token,{peer:onAir,description:answer});
  assert.throws(() => room.signal(output.token,{peer:onAir,talking:true}),status(422));
  room.command({action:'mute',id:slot.id,muted:true});
  assert.equal(room.poll(output.token).muted,true);

  room.signal(guest.token,{peer:onAir,candidate});
  room.command({action:'stage',id:slot.id,onAir:false});
  assert.deepEqual(room.poll(output.token),{events:[{type:'gone',peer:onAir}],onAir:false,muted:true});
  assert.throws(() => room.signal(guest.token,{peer:onAir,candidate}),status(409));
  assert.throws(() => room.signal(output.token,{peer:onAir,description:answer}),status(409));

  room.command({action:'stage',id:slot.id,onAir:true});
  const again = room.poll(guest.token).events.find(event => event.type === 'peer').peer;
  assert.notEqual(again,onAir);
  room.signal(guest.token,{peer:backstage,candidate});
  assert.deepEqual(room.poll(preview.token).events,[{type:'signal',peer:backstage,candidate}]);
});

test('tokens and signaling are scoped to roles and individual sources', () => {
  const room = createMediaRoom();
  const first = makeSlot(room,'First guest');
  const second = makeSlot(room,'My phone','phone');
  assert.notEqual(first.key,first.invite);
  assert.throws(() => room.connect('guest',{invite:first.key}),status(404));
  assert.throws(() => room.connect('output',{key:first.invite}),status(404));
  const guest = room.connect('guest',{invite:first.invite});
  const phone = room.connect('guest',{invite:second.invite});
  const preview = room.connect('preview',{id:first.id});
  const [{peer}] = room.poll(guest.token).events;
  assert.equal(phone.kind,'phone');
  assert.throws(() => room.requireRole(preview.token,'guest'),status(403));
  assert.doesNotThrow(() => room.requireRole(phone.token,'guest'));
  assert.throws(() => room.signal(phone.token,{peer,candidate}),status(409));
  assert.throws(() => room.signal(preview.token,{peer,description:offer}),status(422));
  assert.throws(() => room.signal(guest.token,{peer,description:{type:'offer',sdp:'test'}}),status(422));
  assert.deepEqual(room.poll(preview.token).events,[]);
});

test('invite rotation, remote disconnect and removal revoke guests without serving their stale signals', () => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  const guest = room.connect('guest',{invite:slot.invite});
  const output = room.connect('output',{key:slot.key});
  room.command({action:'stage',id:slot.id,onAir:true});
  const oldPeer = room.poll(guest.token).events[0].peer;
  room.signal(guest.token,{peer:oldPeer,description:offer});
  const rotated = room.command({action:'rotate',id:slot.id}).slots[0];
  assert.equal(rotated.connected,false);
  assert.equal(rotated.onAir,false);
  assert.equal(rotated.key,slot.key);
  assert.notEqual(rotated.invite,slot.invite);
  assert.throws(() => room.connect('guest',{invite:slot.invite}),status(404));
  room.requireRole(guest.token,'guest');
  assert.equal(room.poll(guest.token).events[0].type,'ended');
  assert.deepEqual(room.poll(output.token).events,[{type:'gone',peer:oldPeer}]);

  const next = room.connect('guest',{invite:rotated.invite});
  room.command({action:'disconnectAll',revokeInvites:true});
  assert.equal(room.poll(next.token).events[0].type,'ended');
  assert.throws(() => room.connect('guest',{invite:rotated.invite}),status(404));
  assert.equal(room.snapshot().slots[0].key,slot.key);
  room.command({action:'remove',id:slot.id});
  assert.equal(room.poll(output.token).events[0].type,'ended');
  assert.throws(() => room.connect('output',{key:slot.key}),status(404));
});

test('expired signallers go off air and an expired invitation needs replacement', () => {
  let clock = 0;
  const room = createMediaRoom({clock:() => clock});
  const slot = makeSlot(room,'Phone','phone');
  const guest = room.connect('guest',{invite:slot.invite});
  const output = room.connect('output',{key:slot.key});
  room.command({action:'stage',id:slot.id,onAir:true});
  const [{peer}] = room.poll(guest.token).events;
  clock = 40_000;
  room.poll(output.token);
  clock = 46_000;
  assert.equal(room.snapshot().slots[0].onAir,false);
  assert.equal(room.poll(guest.token).events[0].type,'ended');
  assert.deepEqual(room.poll(output.token),{events:[{type:'gone',peer}],onAir:false,muted:false});
  assert.doesNotThrow(() => room.connect('guest',{invite:slot.invite}));
  clock = slot.inviteExpiresAt+1;
  assert.throws(() => room.connect('guest',{invite:slot.invite}),status(404));
});

test('ICE settings are validated and keep TURN credentials out of operator snapshots', () => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  assert.throws(() => room.command({action:'ice',stun:'https://example.invalid'}),status(422));
  assert.throws(() => room.command({action:'ice',turn:'turn:relay.example:3478'}),status(422));
  const result = room.command({action:'ice',stun:'',turn:'turns:relay.example:5349?transport=tcp',username:'relay',credential:'turn-secret'});
  assert.equal(result.ice.credentialConfigured,true);
  assert.doesNotMatch(JSON.stringify(result),/turn-secret/u);
  const guest = room.connect('guest',{invite:slot.invite});
  assert.deepEqual(guest.iceServers,[{urls:'turns:relay.example:5349?transport=tcp',username:'relay',credential:'turn-secret'}]);
  room.command({action:'stage',id:slot.id,onAir:true});
  assert.throws(() => room.command({action:'ice',stun:'',turn:''}),status(409));
});

test('signaling mailboxes close a connection that cannot consume its events', () => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  const guest = room.connect('guest',{invite:slot.invite});
  const viewer = room.connect('preview',{id:slot.id});
  const [{peer}] = room.poll(guest.token).events;
  for (let count = 0; count < 128; count++) room.signal(guest.token,{peer,candidate});
  assert.throws(() => room.signal(guest.token,{peer,candidate}),status(409));
  assert.equal(room.poll(viewer.token).events[0].type,'ended');
  assert.deepEqual(room.poll(guest.token).events,[{type:'gone',peer}]);
});

test('OBS addresses survive a restart while invitations and stage state reset',async t => {
  const directory = await mkdtemp(join(tmpdir(),'lyv-guest-preset-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  const file = join(directory,'guest-room.json');
  const first = createMediaRoom({file});
  const slot = makeSlot(first,'Guest');
  first.connect('guest',{invite:slot.invite,sources:['camera','screen']});
  first.command({action:'stage',id:slot.id,onAir:true,source:'screen'});
  first.command({action:'mute',id:slot.id,muted:true,source:'screen'});
  const renamed = first.command({action:'rename',id:slot.id,name:'Interview guest'}).slots[0];
  assert.equal(renamed.invite,slot.invite);
  assert.equal(renamed.screen.onAir,true);
  const persisted = await readFile(file,'utf8');
  assert.ok(!persisted.includes(slot.invite));
  assert.ok(!persisted.includes('onAir'));
  first.close();
  const second = createMediaRoom({file});
  const [restored] = second.snapshot().slots;
  assert.equal(restored.key,slot.key);
  assert.equal(restored.screen.key,slot.screen.key);
  assert.equal(restored.name,'Interview guest');
  assert.equal(restored.screen.onAir,false);
  assert.equal(restored.screen.muted,true);
  assert.notEqual(restored.invite,slot.invite);
  assert.throws(() => second.connect('guest',{invite:slot.invite}),status(404));
  assert.equal(second.connect('output',{key:slot.key}).source,'camera');
  assert.equal(second.connect('output',{key:slot.screen.key}).source,'screen');
  second.command({action:'disconnectAll',revokeInvites:true});
  const [ended] = second.snapshot().slots;
  assert.notEqual(ended.invite,restored.invite);
  assert.equal(ended.screen.key,restored.screen.key);
});

test('camera and screen have separate OBS links, stage controls and playback confirmations',() => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  const guest = room.connect('guest',{invite:slot.invite,sources:['screen']});
  const camera = room.connect('output',{key:slot.key});
  const screen = room.connect('output',{key:slot.screen.key});
  assert.throws(() => room.command({action:'stage',id:slot.id,onAir:true}),status(409));
  room.command({action:'stage',id:slot.id,onAir:true,source:'screen'});
  assert.equal(room.snapshot().slots[0].screen.playing,false);
  assert.equal(room.report(screen.token,{playback:'playing'}).ok,true);
  assert.equal(room.snapshot().slots[0].screen.playing,false);
  const [{peer,source}] = room.poll(guest.token).events;
  assert.equal(source,'screen');
  room.signal(guest.token,{peer,description:offer});
  assert.deepEqual(room.poll(camera.token).events,[]);
  room.signal(screen.token,{peer,description:answer});
  room.report(screen.token,{playback:'playing'});
  assert.equal(room.snapshot().slots[0].screen.playing,true);
  assert.equal(room.snapshot().slots[0].camera.playing,false);
  assert.throws(() => room.publish(screen.token,{sources:['camera']}),status(403));
  room.publish(guest.token,{sources:['camera','screen']});
  room.command({action:'stage',id:slot.id,onAir:true});
  assert.equal(room.poll(guest.token).events.at(-1).source,undefined);
  room.publish(guest.token,{sources:['camera']});
  assert.equal(room.snapshot().slots[0].screen.onAir,false);
  assert.equal(room.snapshot().slots[0].camera.onAir,true);
  assert.throws(() => room.report(guest.token,{playback:'playing'}),status(403));
});

test('a diagnostics tab can play the staged feed without claiming OBS playback',() => {
  const room = createMediaRoom();
  const slot = makeSlot(room,'Guest');
  const guest = room.connect('guest',{invite:slot.invite});
  const diagnostic = room.connect('output',{key:slot.key,monitor:true});
  room.command({action:'stage',id:slot.id,onAir:true});
  const [{peer}] = room.poll(guest.token).events;
  room.signal(guest.token,{peer,description:offer});
  room.signal(diagnostic.token,{peer,description:answer});
  room.report(diagnostic.token,{playback:'playing'});
  assert.equal(room.snapshot().slots[0].camera.viewers,0);
  assert.equal(room.snapshot().slots[0].camera.playing,false);
});

test('camera preset backups keep OBS URLs and omit guest invitations and network credentials',() => {
  const first = createMediaRoom();
  const slot = makeSlot(first,'Guest');
  first.command({action:'ice',turn:'turn:relay.example:3478',username:'test-user',credential:'test-private'});
  const {presets} = first.command({action:'preset.export'});
  assert.doesNotMatch(JSON.stringify(presets),new RegExp(slot.invite+'|test-private|test-user'));
  const second = createMediaRoom();
  const existing = makeSlot(second,'Phone','phone');
  const guest = second.connect('guest',{invite:existing.invite});
  assert.throws(() => second.command({action:'preset.restore',presets}),status(409));
  second.disconnect(guest.token);
  assert.throws(() => second.command({action:'preset.restore',presets:{...presets,slots:[...presets.slots,...presets.slots]}}),status(422));
  assert.equal(second.snapshot().slots[0].id,existing.id);
  const [restored] = second.command({action:'preset.restore',presets}).slots;
  assert.equal(restored.key,slot.key);
  assert.equal(restored.screen.key,slot.screen.key);
  assert.notEqual(restored.invite,slot.invite);
});

test('host recordings require consent and retain capture times and files across room restarts',async t => {
  const directory = await mkdtemp(join(tmpdir(),'lyv-camera-archive-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  let clock = 1000;
  const config = {clock:() => clock,file:join(directory,'room.json'),recordingsDirectory:join(directory,'recordings')};
  const room = createMediaRoom(config);
  const slot = makeSlot(room,'Guest');
  const guest = room.connect('guest',{invite:slot.invite,sources:['screen']});
  assert.throws(() => room.command({action:'record.start',id:slot.id,source:'screen'}),status(409));
  room.publish(guest.token,{sources:['screen'],recordingAllowed:true});
  const {reservation} = room.command({action:'record.start',id:slot.id,source:'screen'});
  assert.equal(room.poll(guest.token).hostRecording,undefined);
  room.command({action:'record.begin',recordingId:reservation.id});
  assert.equal(room.poll(guest.token).hostRecording,true);
  room.publish(guest.token,{sources:['screen'],recordingAllowed:false});
  assert.equal(room.poll(guest.token).hostRecording,undefined);
  assert.throws(() => room.command({action:'record.begin',recordingId:reservation.id}),status(409));
  room.publish(guest.token,{sources:['screen'],recordingAllowed:true});
  assert.equal(room.poll(guest.token).hostRecording,undefined);
  room.command({action:'record.begin',recordingId:reservation.id});
  room.command({action:'record.finish',recordingId:reservation.id});
  assert.equal(room.poll(guest.token).hostRecording,undefined);
  clock = 6000;
  const media = Buffer.from('1a45dfa300000010','hex');
  await assert.rejects(room.saveRecording(reservation.id,[Buffer.from('text')],'video/webm'),status(415));
  const before = await room.saveRecording(reservation.id,[media.subarray(0,2),media.subarray(2)],'video/webm;codecs=vp8',{
    startedAt:'1100',endedAt:'5100',
  });
  assert.equal(room.poll(guest.token).hostRecording,undefined);
  assert.equal(before.durationMs,4000);
  assert.equal(before.source,'screen');
  const restored = createMediaRoom(config);
  assert.deepEqual(restored.snapshot().recordings,[before]);
  const file = restored.recording(before.id);
  assert.deepEqual(await readFile(file.path),media);
  restored.command({action:'record.remove',recordingId:before.id});
  assert.throws(() => restored.recording(before.id),status(404));
});
