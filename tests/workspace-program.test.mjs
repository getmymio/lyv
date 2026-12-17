import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {createLyvServer} from '../server.mjs';
import {createStore} from '../src/store.mjs';

async function directoryFor(t) {
  const directory = await mkdtemp(join(tmpdir(),'lyv-program-test-'));
  t.after(() => rm(directory,{recursive:true,force:true}));
  return directory;
}

test('rehearsal viewers, goal actions and graphics stay out of the live HTTP output',async t => {
  const directory = await mkdtemp(join(tmpdir(),'lyv-program-http-'));
  const app = createLyvServer({file:join(directory,'workspace.json')});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async () => {await app.close();await rm(directory,{recursive:true,force:true});});
  const address = `http://127.0.0.1:${app.server.address().port}`;
  const get = async path => (await fetch(address+path)).json();
  const {actionToken} = await get('/api/session');
  async function command(mode,command,expected = 200) {
    const {revision} = await get(`/api/state?mode=${mode}`);
    const receipt = await fetch(address+'/api/commands',{method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':actionToken,'X-Lyv-Mode':mode},body:JSON.stringify({revision,command})});
    const result = await receipt.json();
    assert.equal(receipt.status,expected,JSON.stringify(result));
    return result;
  }
  await command('rehearsal',{type:'automation.save',label:'Award practice points',phrase:'!practice',platform:'local',action:'points',cooldown:0,points:5});
  await command('rehearsal',{type:'automation.switch',enabled:true});
  const message = {type:'audience.submit',platform:'local',name:'Test viewer',text:'!practice'};
  await command('rehearsal',message);
  await command('live',message,422);
  await command('rehearsal',{type:'graphic.stage',title:'Practice',text:'Rehearsal only.',theme:'paper'});
  await command('rehearsal',{type:'graphic.take'});
  assert.equal((await get('/api/output')).widgets.goal.value,5);
  assert.equal((await get('/api/output')).graphic.title,'Practice');
  assert.equal((await get('/api/output?source=live')).widgets.goal.value,0);
  assert.equal((await get('/api/output?source=live')).graphic,null);
  await command('live',{type:'schedule.save',title:'Live show',at:'2030-01-02T15:00:00Z',seconds:5400});
  await command('live',{type:'graphic.stage',title:'Program',text:'On stream.',theme:'forest'});
  await command('live',{type:'graphic.take'});
  assert.equal((await get('/api/output?source=live')).graphic.title,'Program');
  assert.equal((await get('/api/output')).graphic.title,'Practice');
  assert.equal((await get('/api/state?mode=live')).room.schedule[0].seconds,5400);
});

test('two Lyv instances cannot overwrite competing saves at the same revision',async t => {
  const file = join(await directoryFor(t),'workspace.json');
  const first = createStore({file});
  const second = createStore({file});
  first.command(0,{type:'goal.adjust',delta:3});
  assert.throws(() => second.command(0,{type:'goal.adjust',delta:7}),{status:409});
  assert.equal(second.snapshot().room.widgets.goal.value,3);
  second.command(1,{type:'goal.adjust',delta:7},'live');
  assert.equal(createStore({file}).snapshot('live').room.widgets.goal.value,7);
  assert.equal(createStore({file}).snapshot().room.widgets.goal.value,3);
});

test('scheduled Live sessions can load their show setup, protect it from deletion, and never change Rehearsal',async t => {
  const file = join(await directoryFor(t),'workspace.json');
  const store = createStore({file});
  const live = command => store.command(store.snapshot('live').revision,command,'live');
  const session = {title:'Guest show',at:'2027-01-17T18:00:00.000Z',seconds:2700};
  assert.throws(() => live({type:'schedule.save',...session,setupId:'unknown'}),/saved show setup/u);
  const state = live({type:'schedule.save',...session,setupId:'setup-interview'});
  const id = state.room.schedule[0].id;
  live({type:'schedule.save',id,...session,title:'Updated guest show'});
  assert.throws(() => live({type:'setup.delete',setupId:'setup-interview'}),/scheduled sessions/u);
  live({type:'cue.start'});
  assert.throws(() => live({type:'schedule.load-setup',id}),/End the cue run/u);
  live({type:'cue.end'});
  const loaded = live({type:'schedule.load-setup',id});
  assert.equal(loaded.show.planId,'plan-interview');
  assert.equal(loaded.show.boardId,'board-interview');
  assert.equal(store.snapshot().show.planId,'plan-weekly');
  live({type:'setup.restore'});
  live({type:'schedule.save',id,...session,setupId:null});
  assert.throws(() => live({type:'schedule.load-setup',id}),/upcoming show/u);
  live({type:'setup.delete',setupId:'setup-interview'});
  assert.equal(createStore({file}).snapshot('live').show.setups.length,1);
  assert.equal(store.snapshot().show.setups.length,2);
});

test('Live dashboard receives a compact show state without chat history or provider fields',async t => {
  const file = join(await directoryFor(t),'workspace.json');
  let emit;
  const app = createLyvServer({file, providers:{twitch:{label:'Twitch',fields:[{id:'token',label:'Token',required:true}],async connect(fields,context) {
    emit = context.emit;
    return {label:'Private channel',token:fields.token,capabilities:[]};
  }}}});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(() => app.close());
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const {actionToken} = await (await fetch(base+'/api/session')).json();
  const post = async request => {
    const result = await fetch(base+'/api/live/commands',{method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':actionToken},body:JSON.stringify(request)});
    const body = await result.json();
    assert.equal(result.status,200,JSON.stringify(body));
    return body;
  };
  await post({action:'connect',provider:'twitch',fields:{token:'separate-secret'}});
  await post({action:'recap',operation:'start',title:'Live guest show'});
  emit({type:'message',id:'msg-1',authorId:'guest-id',name:'Guest',text:'Question for the show'});
  emit({type:'message',id:'msg-2',authorId:'priv-id',name:'Another guest',text:'example-spam stays in review'});
  const current = await (await fetch(base+'/api/live')).json();
  await post({action:'review',operation:'feature',id:current.messages[0].id});
  const controller = new AbortController();
  try {
    const response = await fetch(base+'/api/events?view=live-overview',{signal:controller.signal});
    const reader = response.body.getReader();
    const {value} = await reader.read();
    const chunk = new TextDecoder().decode(value);
    assert.doesNotMatch(chunk,/separate-secret|Private channel|guest-id|example-spam/u);
    assert.deepEqual(JSON.parse(chunk.split('\ndata: ')[1]),{show:'Live guest show',waiting:1,
      providers:[{name:'Twitch',status:'ready'}],message:{name:'Guest',text:'Question for the show',platform:'twitch'},poll:''});
    await reader.cancel();
  } finally { controller.abort(); }
});

test('workspace restore keeps both control modes and clears published graphics',async t => {
  const file = join(await directoryFor(t),'workspace.json');
  const store = createStore({file});
  store.command(0,{type:'goal.adjust',delta:3});
  store.command(1,{type:'goal.adjust',delta:7},'live');
  store.command(2,{type:'widget.toggle',id:'goal',visible:true},'live');
  const backup = store.backup();
  store.command(3,{type:'goal.adjust',delta:2},'live');
  assert.throws(() => store.restore(3,backup),{status:409});
  assert.throws(() => store.restore(4,{workspace:{}}),{status:422});
  const corrupt = structuredClone(backup);
  corrupt.workspace.room.poll = {open:true, question:'A damaged poll'};
  assert.throws(() => store.restore(4,corrupt),{status:422});
  corrupt.workspace.room.poll = null;
  corrupt.workspace.program.show.run = {planId:'plan-weekly', index:999};
  assert.throws(() => store.restore(4,corrupt),{status:422});
  store.restore(4,backup);
  assert.equal(store.snapshot().revision,5);
  assert.equal(store.snapshot().room.widgets.goal.value,3);
  assert.deepEqual(store.output('live').widgets.goal,{title:'Community points',target:25,value:7,visible:false});
});

test('opening a prior workspace preserves its rehearsal and starts live output hidden',async t => {
  const file = join(await directoryFor(t),'workspace.json');
  const first = createStore({file});
  first.command(0,{type:'widget.update',id:'lowerThird',data:{text:'Existing project'}});
  first.command(1,{type:'widget.toggle',id:'lowerThird',visible:true});
  const {program,...legacy} = first.backup().workspace;
  await writeFile(file,JSON.stringify(legacy));
  const migrated = createStore({file});
  assert.deepEqual(migrated.output().widgets.lowerThird,{text:'Existing project',visible:true});
  assert.deepEqual(migrated.output('live').widgets.lowerThird,{text:'Existing project',visible:false});
  assert.deepEqual(migrated.snapshot('live').room.messages,[]);
  assert.equal(migrated.snapshot('live').show.checklist[2].label,'Check channel connections in Live desk');
  assert.equal(migrated.snapshot().show.checklist[2].label,'Check the simulated destinations');
});
