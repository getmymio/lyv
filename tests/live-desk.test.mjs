import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync, readFileSync, rmSync, rmdirSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import test from 'node:test';

import {createLiveService, LiveError, requestProvider} from '../src/live-service.mjs';
import {createLyvServer} from '../server.mjs';

const fixtureProvider = overrides => ({label:'Test channel', fields:[{id:'token',label:'Access token',type:'password',required:true}],
  async connect(fields, ctx) {
    ctx.emit({type:'health',status:'ready',message:'Account confirmed.'});
    return {label:'Operator channel',token:fields.token,capabilities:['status','reply','delete','timeout','schedule','schedule.link','route']};
  }, async execute(session, action, params) { return {message:`Verified ${action}.`,id:params.id}; }, ...overrides});

test('live chat review, feature projection and idempotent confirmed writes', async t => {
  let source;
  const actions = [];
  const provider = fixtureProvider({
    async connect(filters, ctx) {
      source = ctx.emit;
      return {label:'Operator channel',token:filters.token,capabilities:['reply','delete']};
    },
    async execute(session, op, params) {
      actions.push({op,...params});
      assert.equal(session.token,'provider-access-secret');
      return {message:'Confirmed.'};
    },
  });
  const live = createLiveService({providers:{twitch:provider}});
  t.after(() => live.close());
  live.policy(['hold me'], null);
  await live.connect('twitch',{token:'provider-access-secret'});
  source({type:'message',id:'actual-1',authorId:'123',channelId:'456',name:'Testing',text:'Hold me for review',at:100});
  source({type:'message',id:'actual-1',authorId:'123',channelId:'456',name:'Testing',text:'duplicate'});
  const snapshot = live.snapshot();
  assert.equal(snapshot.messages.length,1);
  assert.doesNotMatch(JSON.stringify(snapshot),/provider-access-secret/);
  const [item] = snapshot.messages;
  assert.equal(item.status,'held');
  assert.throws(() => live.review({operation:'feature',id:item.id}),/approved/);
  live.review({operation:'approve',id:item.id});
  live.review({operation:'feature',id:item.id});
  assert.deepEqual(live.output(),{name:'Testing',text:'Hold me for review',platform:'twitch'});
  await Promise.all([live.execute('twitch','reply',{id:item.id,text:'Thanks'},'write1'),
    live.execute('twitch','reply',{id:item.id,text:'Thanks'},'write1')]);
  assert.equal(actions.length,1);
  assert.equal(actions[0].id,'actual-1');
  await live.execute('twitch','delete',{id:item.id},'write2');
  assert.equal(live.output(),null);
  await live.disconnect('twitch');
  assert.equal(live.snapshot().messages.length,0);
});

test('real chat rules are opt in and never run before approval', async t => {
  let emit;
  const applied = [];
  const live = createLiveService({providers:{twitch:fixtureProvider({async connect(_,ctx) {
    emit=ctx.emit;
    return {label:'Channel',capabilities:[]};
  }})},apply:action => applied.push(action)});
  t.after(() => live.close());
  const automation = {enabled:true,rules:[{id:'local', enabled:true, phrase:'!goal', label:'Goal',platform:'twitch',action:'points',points:5,cooldown:0}]};
  live.policy(['hold'],automation);
  await live.connect('twitch',{token:'sample'});
  emit({type:'message',id:'one',text:'!goal'});
  assert.equal(applied.length,0);
  live.automation(true,automation);
  emit({type:'message',id:'two',text:'!goal hold'});
  const held = live.snapshot().messages.find(row => row.status === 'held');
  assert.equal(applied.length,0);
  live.review({operation:'approve',id:held.id});
  assert.deepEqual(applied,[{type:'goal.adjust',delta:5}]);
});

test('an ambiguous schedule submission blocks duplicate creates and can link a confirmed event', async t => {
  const event = {id:'upcoming', title:'Test show',at:'2030-01-01T18:30:00Z'};
  const stored = [];
  const provider = fixtureProvider({async execute(session,op,params) {
    if (params.reference) return {id:params.reference,message:'Linked.'};
    throw new LiveError(503,'Request outcome is uncertain.');
  }});
  const options = {providers:{twitch:provider},schedule:id => id === event.id ? event : null,
    persistPublications:value => stored.push(value), clock:() => Date.parse('2026-12-16T00:00:00Z')};
  const active = createLiveService(options);
  t.after(() => active.close());
  await active.connect('twitch',{token:'sample'});
  await assert.rejects(active.execute('twitch','schedule',{eventId:event.id},'schedule-1'),/uncertain/);
  assert.equal(stored.at(-1)[0].status,'pending');
  const reopened = createLiveService({...options,publications:stored.at(-1)});
  t.after(() => reopened.close());
  await reopened.connect('twitch',{token:'sample'});
  await assert.rejects(reopened.execute('twitch','schedule',{eventId:event.id},'schedule-2'),/already requested/);
  await reopened.execute('twitch','schedule.link',{eventId:event.id,reference:'remote-123'},'schedule-3');
  assert.deepEqual(stored.at(-1),[{provider:'twitch',eventId:event.id,status:'confirmed',id:'remote-123'}]);
});

test('an uncertain schedule can be retried after the operator checks the destination', async t => {
  const show = {id:'checked',title:'Show',at:'2030-01-01T18:30:00Z'};
  let calls = 0;
  const provider = fixtureProvider({
    async execute() {
      calls++;
      if (calls === 1) throw new LiveError(503,'Check the platform.');
      return {id:'confirmed-event'};
    },
  });
  const live = createLiveService({providers:{twitch:provider},schedule:id => id === show.id ? show : null});
  t.after(() => live.close());
  await live.connect('twitch',{token:'sample'});
  await assert.rejects(live.execute('twitch','schedule',{eventId:show.id},'first-attempt'),{status:503});
  await assert.rejects(live.execute('twitch','schedule.retry',{eventId:show.id},'unconfirmed-retry'),/before retrying/);
  assert.equal(calls,1);
  const updated = await live.execute('twitch','schedule.retry',{eventId:show.id,confirmMissing:true},'confirmed-retry');
  assert.equal(updated.id,'confirmed-event');
  assert.equal(live.snapshot().publications[0].status,'confirmed');
  await assert.rejects(live.execute('twitch','schedule.retry',{eventId:show.id,confirmMissing:true},'another-retry'),{status:409});
  assert.equal(calls,2);
});

test('invalid event links leave publishing available and confirmed events support explicit updates and cancellation', async t => {
  const event = {id:'upcoming',title:'Test show',at:'2030-01-01T18:30:00Z'};
  const changes = [];
  const live = createLiveService({providers:{youtube:fixtureProvider({
    async connect() { return {label:'Channel',capabilities:['schedule','schedule.link','schedule.update','schedule.cancel']}; },
    eventReference(value) { if (value.includes(' ')) throw new LiveError(422,'Enter a broadcast ID.'); return value; },
    async execute(_,action,params) {
      changes.push({action,params});
      if (params.reference === 'unavailable') throw new LiveError(404,'Broadcast unavailable.');
      return {id:params.reference ?? 'confirmed-broadcast'};
    },
  })},schedule:id => id===event.id ? event : null});
  t.after(() => live.close());
  await live.connect('youtube',{token:'fixture'});
  await assert.rejects(live.execute('youtube','schedule.link',{eventId:event.id,reference:'bad ID'},'invalid'),{status:422});
  await assert.rejects(live.execute('youtube','schedule.link',{eventId:event.id,reference:'unavailable'},'missing'),{status:404});
  assert.deepEqual(live.snapshot().publications,[]);
  await live.execute('youtube','schedule',{eventId:event.id},'publish');
  await live.execute('youtube','schedule.update',{eventId:event.id},'edit');
  assert.equal(live.snapshot().publications[0].status,'confirmed');
  await live.execute('youtube','schedule.cancel',{eventId:event.id},'cancel');
  assert.equal(live.snapshot().publications[0].status,'cancelled');
  assert.deepEqual(changes.map(row => [row.action,row.params.reference]),
    [['schedule','unavailable'],['schedule',undefined],['schedule.update','confirmed-broadcast'],['schedule.cancel','confirmed-broadcast']]);
});

test('native polls keep provider state for reloaded desks and publish only after selection', async t => {
  let emit;
  const actions = [];
  const live = createLiveService({providers:{twitch:fixtureProvider({
    pollSettings:{question:60,options:5,option:25,duration:{min:15,max:1800,default:120}},
    async connect(_,ctx) { emit=ctx.emit; return {label:'Channel',capabilities:['poll']}; },
    async execute(_,action,params) {
      actions.push({action,...params});
      return {id:'native-id'};
    },
  })}});
  t.after(() => live.close());
  await live.connect('twitch',{token:'fixture'});
  await assert.rejects(live.execute('twitch','poll',{question:'Q',options:['A','B'],seconds:14},'bad-duration'),{status:422});
  await live.execute('twitch','poll',{question:'Q',options:['A','B'],seconds:210},'start');
  assert.equal(actions[0].seconds,210);
  assert.equal(live.snapshot().polls[0].open,true);
  assert.equal(live.pollOutput(),null);
  live.review({operation:'poll.feature',provider:'twitch',id:'native-id'});
  emit({type:'poll',poll:{id:'native-id',question:'Q',open:true,options:[{label:'A',votes:2},{label:'B',votes:5}]}});
  assert.equal(live.pollOutput().total,7);
  await live.execute('twitch','poll.close',{},'end');
  assert.equal(actions[1].id,'native-id');
  assert.equal(live.pollOutput().open,false);
  live.review({operation:'poll.feature',id:null});
  assert.equal(live.pollOutput(),null);
});

test('simultaneous operator controls submit only one native poll change and one link per provider event', async t => {
  const hold = Promise.withResolvers();
  const actions = [];
  const connected = fixtureProvider({
    async connect() { return {label:'Channel',capabilities:['poll','schedule.link']}; },
    async execute(_,operation,params) {
      actions.push(operation);
      await hold.promise;
      return {id:params.reference ?? 'poll-id'};
    },
  });
  const live = createLiveService({providers:{youtube:connected},schedule:id => ({id,title:'Show',at:'2030-01-01T18:30:00Z'})});
  t.after(() => live.close());
  await live.connect('youtube',{token:'sample'});
  const data = {question:'Ready?',options:['Yes','No']};
  const start = live.execute('youtube','poll',data,'start');
  const repeated = live.execute('youtube','poll',data,'start');
  await assert.rejects(live.execute('youtube','poll',data,'second-start'),/poll change is in progress/);
  const link = live.execute('youtube','schedule.link',{eventId:'show-one',reference:'remote'},'link-one');
  await assert.rejects(live.execute('youtube','schedule.link',{eventId:'show-two',reference:'remote'},'link-two'),/link to this provider event/);
  hold.resolve();
  assert.deepEqual(await start,await repeated);
  await link;
  assert.deepEqual(actions,['poll','schedule']);
});

test('moderation hides delayed messages and late results cannot clear a reconnected channel', async t => {
  const hold = Promise.withResolvers();
  let emit;
  let delayed = false;
  const provider = fixtureProvider({
    async connect(_,ctx) {
      emit = ctx.emit;
      return {label:'Channel',capabilities:['timeout']};
    },
    async execute() {
      if (delayed) await hold.promise;
      return {message:'Confirmed.'};
    },
  });
  let now = 200;
  const live = createLiveService({providers:{twitch:provider},clock:() => now});
  const message = (id,at) => emit({type:'message',channelId:'channel',authorId:'viewer',id,text:id,at});
  t.after(() => live.close());
  await live.connect('twitch',{token:'initial'});
  message('first',100);
  await live.execute('twitch','timeout',{id:live.snapshot().messages[0].id,seconds:60},'first-timeout');
  message('queued-before-timeout',195);
  assert.equal(live.snapshot().messages.length,0);
  now = 300;
  message('next',225);
  delayed = true;
  const stale = live.execute('twitch','timeout',{id:live.snapshot().messages[0].id,seconds:60},'late-timeout');
  await live.disconnect('twitch');
  await live.connect('twitch',{token:'another'});
  message('current',275);
  hold.resolve();
  await stale;
  assert.deepEqual(live.snapshot().messages.map(row => row.text),['current']);
});

test('operator chat includes YouTube history without triggering viewer commands or live rules', async t => {
  let emit;
  const applied = [];
  const approved = [];
  const live = createLiveService({providers:{youtube:fixtureProvider({async connect(_,ctx) {
    emit=ctx.emit;
    return {label:'Channel',capabilities:[]};
  }})},apply:action => applied.push(action),onApprovedMessage:row => approved.push(row.providerId)});
  t.after(() => live.close());
  const rules = {enabled:true,rules:[{id:'goal',enabled:true,phrase:'!goal',label:'Goal',platform:'youtube',action:'points',points:5,cooldown:0}]};
  await live.connect('youtube',{token:'sample'});
  live.automation(true,rules);
  emit({type:'message',id:'prior',text:'!goal',replayed:true});
  const [prior] = live.snapshot().messages;
  live.review({operation:'feature',id:prior.id});
  assert.equal(live.output().text,'!goal');
  assert.deepEqual(approved,[]);
  emit({type:'message',id:'fresh',text:'!goal'});
  assert.deepEqual(approved,['fresh']);
  assert.deepEqual(applied,[{type:'goal.adjust',delta:5}]);
});

test('upstream moderation retracts matching chat and keeps approval hooks scoped to visible messages', async t => {
  let emit;
  const observed = [];
  const live = createLiveService({providers:{twitch:fixtureProvider({async connect(_,ctx) {
    emit=ctx.emit; return {label:'Channel',capabilities:[]};
  }})},onApprovedMessage:row => observed.push(row.text)});
  t.after(() => live.close());
  live.policy(['hold'],null);
  await live.connect('twitch',{token:'fixture'});
  emit({type:'message',channelId:'one',authorId:'viewer',id:'target',text:'hold this',at:100});
  emit({type:'message',channelId:'two',authorId:'viewer',id:'other',text:'approved chat'});
  const target = live.snapshot().messages[0];
  assert.deepEqual(observed,['approved chat']);
  live.review({operation:'approve',id:target.id});
  assert.deepEqual(observed,['approved chat','hold this']);
  live.review({operation:'feature',id:target.id});
  emit({type:'moderation',channelId:'one',authorId:'viewer',at:200});
  assert.equal(live.output(),null);
  assert.deepEqual(live.snapshot().messages.map(row => row.providerId),['other']);
  emit({type:'message',channelId:'one',authorId:'viewer',id:'late-before-ban',text:'Prior chat',at:199});
  emit({type:'moderation',channelId:'one',id:'already-removed',at:300});
  emit({type:'message',channelId:'one',authorId:'viewer',id:'already-removed',text:'Late removed message'});
  assert.equal(live.snapshot().messages.length,1);
});

test('completed live show logs store counts and destination status without chat text', async t => {
  let emit;
  let recorded;
  const live = createLiveService({providers:{twitch:fixtureProvider({async connect(_,ctx) {
    emit = ctx.emit;
    return {label:'Channel',capabilities:['reply']};
  }})},persistRecaps:recaps => { recorded = recaps; }});
  t.after(() => live.close());
  await live.connect('twitch',{token:'sample'});
  live.policy(['hold'],null);
  live.recap('start','First live show');
  emit({type:'health',status:'offline',destinations:[{id:'1',name:'Primary',status:'offline'}]});
  emit({type:'message',id:'one',text:'hold this message'});
  const item = live.snapshot().messages[0];
  live.review({operation:'approve',id:item.id});
  live.review({operation:'feature',id:item.id});
  await live.disconnect('twitch');
  live.recap('finish');
  assert.deepEqual(recorded[0].totals,{messages:1,held:1,approved:1,featured:1,posts:0,moderated:0});
  assert.equal(recorded[0].destinations[0].destinations[0].status,'offline');
  assert.doesNotMatch(JSON.stringify(recorded),/hold this message/);
});

test('upstream requests are limited to fixed provider hosts and redact failure content', async () => {
  await assert.rejects(requestProvider('https://invalid.example/internal'),/address/);
  const bad = async () => new Response(JSON.stringify({error:{message:'private upstream details',errors:[{reason:'forbidden'}]}}),{status:403});
  await assert.rejects(requestProvider('https://api.twitch.tv/helix/streams',{},bad), error =>
    error.status === 403 && error.reason === 'forbidden' && !error.message.includes('private'));
  const empty = async () => new Response(null,{status:200});
  assert.deepEqual(await requestProvider('https://api.restream.io/v2/user/channel/1',{allowEmpty:true},empty),{});
});

test('the authenticated browser route keeps real chat and tokens out of workspace snapshots', async t => {
  const directory = mkdtempSync(join(tmpdir(),'lyv-live-test-'));
  const file = join(directory,'workspace.json');
  let emit;
  let upstream;
  const app = createLyvServer({file,providers:{twitch:fixtureProvider({async connect(settings,ctx) {
    emit=ctx.emit;
    return {label:'Browser test',token:settings.token,capabilities:['reply']};
  }, async execute(session,action,params) {
    upstream={action,params};
    return {message:'Confirmed by fixture.'};
  }})}});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  t.after(async () => { await app.close(); rmSync(file,{force:true}); rmdirSync(directory); });
  const base = `http://127.0.0.1:${app.server.address().port}`;
  const {actionToken} = await (await fetch(`${base}/api/session`)).json();
  const post = (payload, token = actionToken) => fetch(`${base}/api/live/commands`,{method:'POST',
    headers:{'Content-Type':'application/json','X-Lyv-Action':token}, body:JSON.stringify(payload)});
  assert.equal((await post({action:'connect',provider:'twitch',fields:{token:'secret-token'}},'wrong')).status,403);
  const connection = await post({action:'connect',provider:'twitch',fields:{token:'secret-token'}});
  assert.equal(connection.status,200);
  assert.doesNotMatch(await connection.text(),/secret-token/);
  emit({type:'message',id:'evt1',authorId:'user',channelId:'broadcaster',name:'Visitor',text:'A real message from the fixture.'});
  const live = await (await fetch(`${base}/api/live`)).json();
  const [row] = live.messages;
  assert.equal((await post({action:'review',operation:'feature',id:row.id})).status,200);
  const output = await (await fetch(`${base}/api/output?source=live`)).json();
  assert.equal(output.featured.text,row.text);
  assert.equal((await (await fetch(`${base}/api/output`)).json()).featured,null);
  assert.doesNotMatch(await (await fetch(`${base}/api/state`)).text(),/real message|secret-token/);
  const reply = await post({action:'provider',provider:'twitch',operation:'reply',id:row.id,text:'Thanks',requestId:'test-reply'});
  assert.equal(reply.status,200);
  assert.equal(upstream.params.id,'evt1');
  const local = await fetch(`${base}/api/commands`,{method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':actionToken},
    body:JSON.stringify({revision:0,command:{type:'cue.start'}})});
  assert.equal(local.status,200);
  assert.doesNotMatch(readFileSync(file,'utf8'),/real message|secret-token/);
});
