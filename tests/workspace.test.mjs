import assert from 'node:assert/strict';
import {mkdtempSync, readFileSync, rmdirSync, rmSync, writeFileSync} from 'node:fs';
import {once} from 'node:events';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import test from 'node:test';

import {createLyvServer} from '../server.mjs';
import {createStore} from '../src/store.mjs';

const initialTime = Date.parse('2026-12-16T18:00:00Z');

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), 'lyv-workspace-test-'));
  const file = join(directory, 'state.json');
  t.after(() => { rmSync(file, {force: true}); rmdirSync(directory); });
  let clock = initialTime;
  let sequence = 0;
  const config = {file, time: () => clock, createId: () => `test-${++sequence}`};
  const store = createStore(config);
  const apply = command => store.command(store.snapshot().revision, command);
  return {store, apply, file, config, advance: ms => { clock += ms; }};
}

test('review can publish an approved fixture message without projecting the private inbox', t => {
  const {store, apply} = fixture(t);
  apply({type: 'audience.filters', words: ['pattern']});
  const state = apply({type: 'audience.submit', name: 'Skye', platform: 'local', text: 'Example PATTERN question'});
  const row = state.room.messages.at(-1);
  assert.equal(row.status, 'held');
  assert.throws(() => apply({type: 'audience.feature', id: row.id}), /Approve/);
  assert.equal(store.output().featured, null);
  assert.equal(store.snapshot().revision, state.revision);
  apply({type: 'audience.review', id: row.id, decision: 'approve'});
  apply({type: 'audience.feature', id: row.id});
  const output = store.output();
  assert.deepEqual(output.featured, {name: 'Skye', text: row.text, platform: 'local'});
  assert.equal(output.messages, undefined);
  assert.equal(output.audit, undefined);
});

test('polls count one vote per fixture viewer and reveal a correct answer on close', t => {
  const {store, apply} = fixture(t);
  const state = apply({type: 'poll.create', question: 'Who goes first?', options: ['Guest', 'Host'], correct: 0});
  const second = state.room.poll.options[1].id;
  apply({type: 'poll.vote', id: second, voter: 'River'});
  assert.throws(() => apply({type: 'poll.vote', id: second, voter: 'RIVER'}), /already voted/);
  assert.equal(store.output().poll.correct, null);
  assert.equal(store.output().poll.total, 1);
  apply({type: 'poll.close'});
  assert.equal(store.output().poll.correct, 0);
  assert.equal(store.output().poll.options[1].votes, 1);
  assert.equal(store.output().poll.voters, undefined);
});

test('countdown pause and resume use the workspace clock', t => {
  const {store, apply, advance} = fixture(t);
  apply({type: 'widget.update', id: 'timer', data: {title: 'Next segment', duration: 30}});
  apply({type: 'timer.control', operation: 'start'});
  assert.equal(store.output().widgets.timer.endsAt, initialTime + 30000);
  advance(7000);
  apply({type: 'timer.control', operation: 'pause'});
  assert.equal(store.output().widgets.timer.remaining, 23);
  advance(5000);
  apply({type: 'timer.control', operation: 'start'});
  assert.equal(store.output().widgets.timer.endsAt, initialTime + 35000);
});

test('rehearsals keep a per-show recap with the destination state at finish', t => {
  const {store, apply, advance} = fixture(t);
  const [event] = apply({type: 'schedule.save', title: 'Practice show', at: new Date(initialTime).toISOString(),
    destinations: ['destination-twitch']}).room.schedule;
  apply({type: 'destination.set', id: 'destination-twitch', status: 'offline'});
  assert.throws(() => apply({type: 'broadcast.start', id: event.id}), /Ready/);
  apply({type: 'destination.set', id: 'destination-twitch', status: 'ready'});
  apply({type: 'broadcast.start', id: event.id});
  advance(9000);
  apply({type: 'audience.submit', name: 'Moss', text: 'Next cue?', platform: 'twitch'});
  apply({type: 'destination.set', id: 'destination-twitch', status: 'reconnecting'});
  apply({type: 'broadcast.end', id: event.id});
  const [recap] = store.snapshot().room.recap;
  assert.equal(recap.totals.received, 1);
  assert.equal(recap.endedAt - recap.startedAt, 9000);
  assert.equal(recap.destinations[0].status, 'reconnecting');
});

test('chat rules wait for approval, honor cooldowns, and keep the command trace', t => {
  const {store, apply, advance} = fixture(t);
  apply({type:'automation.save', label:'Community points', phrase:'!points', platform:'local', action:'points', points:3, cooldown:10});
  apply({type:'automation.switch', enabled:true});
  const submitted = apply({type:'audience.submit', name:'River', platform:'local', text:'!points example-spam'});
  assert.equal(submitted.room.widgets.goal.value, 0);
  apply({type:'audience.review', id:submitted.room.messages.at(-1).id, decision:'approve'});
  assert.equal(store.output().widgets.goal.value, 3);
  const handle = message => apply({type:'audience.submit', name:'River', platform:'local', text:message});
  assert.equal(handle('!points').room.automation.runs[0].status, 'skipped');
  const {id} = store.snapshot().room.automation.rules[0];
  apply({type:'automation.save',id,label:'Renamed points rule',phrase:'!points',platform:'local',action:'points',points:3,cooldown:10});
  assert.equal(handle('!points').room.automation.runs[0].status, 'skipped');
  advance(11000);
  const next = handle('!points');
  assert.equal(next.room.widgets.goal.value, 6);
  assert.deepEqual(next.audit[0].actions, ['goal.adjust']);
  handle('Mentioning !points within a sentence.');
  assert.equal(store.output().widgets.goal.value, 6);
});

test('workspace changes survive reload and a failed macro leaves its first action unapplied', t => {
  const {apply, store, config} = fixture(t);
  const board = apply({type: 'board.create', name: 'Rollback test', tiles: [{label: 'Two steps', commands: [
    {type: 'goal.adjust', delta: 5}, {type: 'poll.close'},
  ]}]}).show.boards.find(row => row.name === 'Rollback test');
  const revision = store.snapshot().revision;
  assert.throws(() => apply({type: 'tile.press', boardId: board.id, tileId: board.tiles[0].id}), /open poll/);
  assert.equal(store.snapshot().revision, revision);
  assert.equal(store.output().widgets.goal.value, 0);
  const reopened = createStore(config);
  assert.equal(reopened.snapshot().show.boards.at(-1).id, board.id);
  assert.equal(reopened.snapshot().revision, revision);
});

test('a damaged workspace remains on disk so it can be recovered', t => {
  const {file, config} = fixture(t);
  writeFileSync(file, 'damaged state');
  assert.throws(() => createStore(config), /Could not load the workspace/);
  assert.equal(readFileSync(file, 'utf8'), 'damaged state');
});

test('localhost commands require the session header and reject stale edits', async t => {
  const {config} = fixture(t);
  const app = createLyvServer(config);
  app.server.listen(0, '127.0.0.1');
  await once(app.server, 'listening');
  t.after(() => app.close());
  const origin = `http://127.0.0.1:${app.server.address().port}`;
  assert.deepEqual(await (await fetch(`${origin}/api/status`)).json(), {product: 'Lyv! by Mymio', mode: 'production'});
  assert.equal((await fetch(`${origin}/api/session`, {headers: {Origin: 'https://external.test'}})).status, 403);
  const {actionToken} = await (await fetch(`${origin}/api/session`)).json();
  const body = JSON.stringify({revision: 0, command: {type: 'cue.start'}});
  const send = headers => fetch(`${origin}/api/commands`, {method: 'POST', headers: {'Content-Type': 'application/json', ...headers}, body});
  assert.equal((await send({})).status, 403);
  const first = await send({'X-Lyv-Action': actionToken});
  assert.equal(first.status, 200);
  assert.equal((await first.json()).show.run.index, 0);
  assert.equal((await send({'X-Lyv-Action': actionToken})).status, 409);
  const request = await fetch(`${origin}/api/events?view=output`);
  const reader = request.body.getReader();
  const chunk = new TextDecoder().decode((await reader.read()).value);
  await reader.cancel();
  assert.match(chunk, /event: state/);
  assert.match(chunk, /Weekly stream/);
  assert.doesNotMatch(chunk, /Welcome in|fixture viewers|audit/);
});
