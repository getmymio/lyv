import test from 'node:test';
import assert from 'node:assert/strict';
import {twitch} from '../src/providers/twitch.mjs';
import {youtube} from '../src/providers/youtube.mjs';

const time = Date.parse('2026-12-16T20:00:00Z');
const token = 'dummy-oauth-access-token';
const youtubeOwner = 'UCownedChannel';
const youtubeViewer = 'UCviewerChannel';
const requestNotFound = info => assert.fail(`Unexpected ${info.method} ${info.url.pathname}`);

function fixture(handler) {
  const events = [], requests = [], sockets = [];
  const controller = new AbortController();
  let now = time;
  class Socket extends EventTarget {
    constructor(url) { super(); this.url = url; this.closed = false; sockets.push(this); }
    close() { if (!this.closed) { this.closed = true; this.dispatchEvent(new Event('close')); } }
    receive(message_type, payload, subscription_type) {
      this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify({metadata: {
        message_type, subscription_type, message_timestamp: '2026-12-16T20:00:00.123456789Z',
      }, payload})}));
    }
  }
  return {events, requests, sockets, controller, advance: ms => { now += ms; },
    ctx: {now: () => now, signal: controller.signal, WebSocket: Socket, emit: event => events.push(event),
      request: async (path, options = {}) => {
        const url = new URL(path);
        assert.ok(['id.twitch.tv', 'api.twitch.tv', 'youtube.googleapis.com','oauth2.googleapis.com'].includes(url.hostname));
        assert.equal(url.href.includes(token), false);
        assert.equal(options.signal, controller.signal);
        const info = {url, method: options.method ?? 'GET', ...options};
        requests.push(info);
        return handler(info);
      }}};
}

const allTwitch = ['user:read:chat', 'user:write:chat', 'moderator:manage:chat_messages',
  'moderator:manage:banned_users', 'channel:manage:polls', 'channel:manage:schedule'];

function twitchFixture({scopes = allTwitch, tier = 'affiliate', expired = () => false, shared = () => false, recurring = false} = {}) {
  let currentPoll = null;
  let segment = {id:'schedule-1',is_recurring:recurring,start_time:'2026-12-16T22:00:00.000Z',title:'Original'};
  return fixture(info => {
    const {url, headers, method, body} = info;
    if (url.pathname === '/oauth2/validate') {
      assert.equal(headers.Authorization, `OAuth ${token}`);
      if (expired()) throw Object.assign(new Error('Expired'), {status: 401});
      return {login: 'demo', client_id: 'fixture-client', user_id: '111', scopes, expires_in: 3600};
    }
    assert.equal(headers.Authorization, `Bearer ${token}`);
    assert.equal(headers['Client-Id'], 'fixture-client');
    switch (url.pathname) {
      case '/helix/users':
        assert.equal(url.searchParams.get('id'), '111');
        return {data: [{id: '111', display_name: 'Demo Twitch', broadcaster_type: tier}]};
      case '/helix/streams':
        assert.equal(url.searchParams.get('user_id'), '111');
        return {data: [{id: 'stream', type: 'live', user_id: '111'}]};
      case '/helix/eventsub/subscriptions':
        assert.equal(method, 'POST');
        assert.deepEqual(body.condition, {broadcaster_user_id: '111', user_id: '111'});
        assert.ok(['channel.chat.message','channel.chat.message_delete','channel.chat.clear_user_messages','channel.chat.clear'].includes(body.type));
        return {data: [{status: 'enabled'}]};
      case '/helix/chat/messages':
        assert.equal(method, 'POST');
        assert.deepEqual(body, {broadcaster_id:'111',sender_id:'111',message:'Thanks',
          ...(body.pin ? {pin:true} : {reply_parent_message_id:'m1'})});
        return {data: [{is_sent: true, message_id: 'sent-message'}]};
      case '/helix/shared_chat/session':
        assert.equal(method, 'GET');
        assert.equal(url.searchParams.get('broadcaster_id'), '111');
        return {data: shared() ? [{session_id: 'shared-room'}] : []};
      case '/helix/moderation/chat':
        assert.equal(method, 'DELETE');
        assert.deepEqual(Object.fromEntries(url.searchParams), {broadcaster_id: '111', moderator_id: '111', message_id: 'm1'});
        return {};
      case '/helix/moderation/bans':
        assert.equal(method, 'POST');
        assert.deepEqual(Object.fromEntries(url.searchParams), {broadcaster_id: '111', moderator_id: '111'});
        assert.equal(body.data.user_id, '222');
        assert.ok(body.data.duration === 120 || !Object.hasOwn(body.data, 'duration'));
        return {data: [{broadcaster_id: '111', user_id: '222'}]};
      case '/helix/polls':
        if (method === 'GET') {
          assert.equal(url.searchParams.get('broadcaster_id'),'111');
          return {data:currentPoll ? [currentPoll] : []};
        }
        assert.equal(body.broadcaster_id, '111');
        if (method === 'POST') {
          assert.deepEqual(body, {broadcaster_id: '111', title: 'Next?', choices: [{title: 'A'}, {title: 'B'}], duration: 45});
          currentPoll = {id:'twitch-poll',broadcaster_id:'111',status:'ACTIVE',title:body.title,duration:body.duration,
            started_at:new Date(time).toISOString(),choices:body.choices.map((choice,index) => ({...choice,id:String(index),votes:0}))};
        } else {
          assert.equal(method, 'PATCH');
          assert.deepEqual(body, {broadcaster_id: '111', id: 'twitch-poll', status: 'TERMINATED'});
          currentPoll = {...currentPoll,status:'TERMINATED',choices:currentPoll.choices.map((choice,index) => ({...choice,votes:index+1}))};
        }
        return {data:[currentPoll]};
      case '/helix/schedule':
        assert.equal(method, 'GET');
        assert.deepEqual(Object.fromEntries(url.searchParams), {broadcaster_id: '111', id: 'schedule-1'});
        return {data: {broadcaster_id: '111', segments:segment ? [segment] : []}};
      case '/helix/schedule/segment':
        if (method === 'PATCH') {
          assert.equal(url.searchParams.get('id'),'schedule-1');
          segment = {...segment,...body,
            end_time:new Date(Date.parse(body.start_time)+body.duration*60000).toISOString()};
          return {data:{broadcaster_id:'111',segments:[segment]}};
        }
        if (method === 'DELETE') {
          assert.equal(url.searchParams.get('id'),'schedule-1');
          segment = null;
          return {};
        }
        assert.equal(method, 'POST');
        assert.equal(url.searchParams.get('broadcaster_id'), '111');
        assert.deepEqual(body, {start_time: '2026-12-16T21:00:00.000Z', timezone: 'Etc/UTC',
          title: 'Community night', is_recurring: false, duration: 60});
        return {data: {broadcaster_id: '111', segments: [{id: 'schedule-2'}]}};
      default:
        return requestNotFound(info);
    }
  });
}

test('Twitch verifies a broadcaster, merges only their text chat and transfers the EventSub connection', async () => {
  const {ctx, sockets, events, requests, controller} = twitchFixture();
  const session = await twitch.connect({token}, ctx);
  const socket = sockets[0];
  assert.equal(session.label, 'Demo Twitch');
  assert.equal(JSON.stringify(session).includes(token), false);
  assert.equal(socket.url, 'wss://eventsub.wss.twitch.tv/ws');
  socket.receive('session_welcome', {session: {id: 'initial', keepalive_timeout_seconds: 10}});
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(requests.at(-1).body.transport.session_id, 'initial');
  const notification = (message_id, broadcaster_user_id, source_broadcaster_user_id) => ({
    subscription: {type: 'channel.chat.message', condition: {broadcaster_user_id: '111'}},
    event: {message_id, broadcaster_user_id, source_broadcaster_user_id, chatter_user_id: '222',
      chatter_user_name: 'Viewer', message: {text: 'Hello chat'}},
  });
  socket.receive('notification', notification('m1', '111'), 'channel.chat.message');
  socket.receive('notification', notification('m1', '111'), 'channel.chat.message');
  socket.receive('notification', notification('wrong-channel', '999'), 'channel.chat.message');
  socket.receive('notification', notification('shared-channel', '111', '999'), 'channel.chat.message');
  assert.deepEqual(events.filter(event => event.type === 'message'), [{type: 'message',
    id: 'm1', channelId: '111', authorId: '222', name: 'Viewer', text: 'Hello chat', at: time + 123}]);
  socket.receive('session_reconnect', {session: {reconnect_url: 'wss://eventsub.wss.twitch.tv/ws?move=server'}});
  assert.equal(sockets.length, 2);
  assert.equal(socket.closed, false);
  assert.equal(sockets[1].url, 'wss://eventsub.wss.twitch.tv/ws?move=server');
  sockets[1].receive('session_welcome', {session: {id: 'moved', keepalive_timeout_seconds: 10}});
  assert.equal(socket.closed, true);
  assert.equal(requests.filter(value => value.url.pathname.endsWith('/subscriptions')).length,4);
  sockets[1].receive('notification', notification('m2', '111'), 'channel.chat.message');
  assert.equal(events.filter(event => event.type === 'message').length, 2);
  sockets[1].receive('notification',{subscription:{condition:{broadcaster_user_id:'111'}},
    event:{broadcaster_user_id:'111',message_id:'m2'}},'channel.chat.message_delete');
  assert.deepEqual(events.at(-1),{type:'moderation',channelId:'111',id:'m2',at:time+123});
  controller.abort();
  assert.equal(sockets[1].closed, true);
  twitch.close(session);
});

test('Twitch applies explicit chat controls, polls, and schedule writes to the scoped broadcaster', async () => {
  let shared = false;
  const {ctx, controller, requests} = twitchFixture({shared: () => shared});
  try {
    const session = await twitch.connect({token}, ctx);
    assert.deepEqual(session.capabilities, ['status','schedule.link','reply','delete','timeout','ban','poll','schedule','pin','schedule.update','schedule.cancel']);
    assert.equal((await twitch.execute(session, 'status', {}, ctx)).live, true);
    assert.equal((await twitch.execute(session, 'reply', {channelId: '111', id: 'm1', text: 'Thanks'}, ctx)).id, 'sent-message');
    assert.match((await twitch.execute(session,'pin',{text:'Thanks'},ctx)).message,/20 minutes/);
    await twitch.execute(session, 'delete', {id: 'm1'}, ctx);
    await twitch.execute(session, 'timeout', {authorId: '222', seconds: 120}, ctx);
    await twitch.execute(session, 'ban', {authorId: '222'}, ctx);
    const opened = await twitch.execute(session, 'poll', {question: 'Next?', options: ['A', 'B'], seconds: 45}, ctx);
    assert.equal(opened.id, 'twitch-poll');
    await twitch.poll(session,ctx);
    assert.equal(opened.poll.endsAt,time+45000);
    const closed = await twitch.execute(session,'poll.close',{id:opened.id},ctx);
    assert.equal(closed.id,opened.id);
    assert.deepEqual(closed.poll.options.map(row => row.votes),[1,2]);
    assert.equal((await twitch.execute(session, 'schedule', {reference: 'schedule-1'}, ctx)).id, 'schedule-1');
    assert.equal((await twitch.execute(session, 'schedule', {title: 'Community night', at: time + 3600000}, ctx)).id, 'schedule-2');
    const count = requests.length;
    await assert.rejects(twitch.execute(session, 'delete', {channelId: '999', id: 'm1'}, ctx), /different Twitch channel/);
    await assert.rejects(twitch.execute(session, 'ban', {authorId: '111'}, ctx), /other than the broadcaster/);
    await assert.rejects(twitch.execute(session, 'poll', {question: 'Invalid', options: ['A', 'a']}, ctx), /different/);
    assert.equal(requests.length, count);
    shared = true;
    await assert.rejects(twitch.execute(session, 'reply', {id: 'm1', text: 'Thanks'}, ctx), /Shared Chat/);
    await assert.rejects(twitch.execute(session,'pin',{text:'Thanks'},ctx),/Shared Chat/);
    assert.equal(requests.filter(value => value.url.pathname.endsWith('/chat/messages')).length, 2);
  } finally { controller.abort(); }
});

test('Twitch only offers posting a pinned message when both chat writing and management are granted', async () => {
  for (const scope of ['user:write:chat','moderator:manage:chat_messages']) {
    const {ctx,requests} = twitchFixture({scopes:[scope]});
    const session = await twitch.connect({token},ctx);
    try {
      assert.equal(session.capabilities.includes('pin'),false);
      await assert.rejects(twitch.execute(session,'pin',{text:'Thanks'},ctx),{status:403});
      assert.equal(requests.some(value => value.url.pathname.endsWith('/chat/messages')),false);
    } finally { twitch.close(session); }
  }
});

test('Twitch revalidates authorization hourly and closes revoked chat', async () => {
  let expired = false;
  const {ctx, advance, events, sockets} = twitchFixture({scopes: ['user:read:chat'], tier: '', expired: () => expired});
  const session = await twitch.connect({token}, ctx);
  assert.deepEqual(session.capabilities, ['status', 'schedule.link']);
  await twitch.poll(session, ctx);
  advance(3600000);
  expired = true;
  await twitch.poll(session, ctx);
  assert.equal(sockets[0].closed, true);
  assert.equal(events.at(-1).status, 'offline');
  assert.deepEqual(session.capabilities, []);
  await assert.rejects(twitch.execute(session, 'status', {}, ctx), /Connect Twitch first/);
  twitch.close(session);
});

test('Twitch updates or cancels an upcoming one-time event without changing a recurring series', async () => {
  const {ctx,controller,requests} = twitchFixture();
  const session = await twitch.connect({token},ctx);
  try {
    const linked = await twitch.execute(session,'schedule.link',{reference:'schedule-1'},ctx);
    assert.equal(linked.editable,true);
    await twitch.execute(session,'schedule.update',{reference:linked.id,title:'New title',at:time+18000000,seconds:5400},ctx);
    assert.deepEqual(requests.at(-1).body,{title:'New title',start_time:'2026-12-17T01:00:00.000Z',timezone:'Etc/UTC',duration:90});
    await twitch.execute(session,'schedule.cancel',{reference:linked.id},ctx);
    assert.equal(requests.at(-1).method,'DELETE');
  } finally { controller.abort(); }
  const recurring = twitchFixture({recurring:true});
  const other = await twitch.connect({token},recurring.ctx);
  try {
    assert.equal((await twitch.execute(other,'schedule.link',{reference:'schedule-1'},recurring.ctx)).editable,false);
    await assert.rejects(twitch.execute(other,'schedule.cancel',{reference:'schedule-1'},recurring.ctx),{status:409});
    assert.equal(recurring.requests.some(request => request.method==='PATCH' || request.method==='DELETE'),false);
  } finally { recurring.controller.abort(); }
});

const broadcast = (id = 'event-owned', channelId = youtubeOwner, lifeCycleStatus = 'live') =>
  ({id, snippet: {channelId, title: 'Live test', liveChatId: 'chat-active'}, status: {lifeCycleStatus}});

function youtubeFixture({ended = () => false, denied = () => false, writable = true, extra = () => [],
  activePoll = () => null, delayChat = response => response} = {}) {
  let future = broadcast('future-event',youtubeOwner,'ready');
  future.snippet.scheduledStartTime = '2026-12-16T22:00:00.000Z';
  return fixture(info => {
    const {url, method, body, headers} = info;
    assert.equal(headers.Authorization, `Bearer ${token}`);
    if (url.pathname === '/tokeninfo') {
      assert.equal(method,'POST');
      return {scope:`https://www.googleapis.com/auth/youtube.${writable ? 'force-ssl' : 'readonly'}`};
    }
    if (url.pathname === '/youtube/v3/channels') {
      assert.equal(method, 'GET');
      assert.equal(url.searchParams.get('mine'), 'true');
      return {items: [{id: youtubeOwner, snippet: {title: 'Demo YouTube'}}]};
    }
    if (url.pathname === '/youtube/v3/liveBroadcasts') {
      if (method === 'PUT') {
        assert.equal(body.id,'future-event');
        assert.equal(url.searchParams.get('part'),'snippet');
        future = {...future,snippet:{...future.snippet,...body.snippet}};
        return future;
      }
      if (method === 'DELETE') {
        assert.equal(url.searchParams.get('id'),'future-event');
        future = null;
        return {};
      }
      if (method === 'POST') {
        assert.deepEqual(body, {snippet: {title: 'Community night', scheduledStartTime: '2026-12-16T21:00:00.000Z'},
          status: {privacyStatus: 'private'}, contentDetails: {enableAutoStart: false, enableAutoStop: false}});
        return {...broadcast('private-draft'), status: {privacyStatus: 'private'}};
      }
      assert.equal(method, 'GET');
      const id = url.searchParams.get('id');
      if (id === 'future-event') return {items:future ? [future] : []};
      if (id === 'foreign-event') return {items: [broadcast(id, 'UCforeignChannel')]};
      return {items: [broadcast(id ?? 'event-owned', youtubeOwner, ended() ? 'complete' : 'live')]};
    }
    if (url.pathname === '/youtube/v3/liveChat/messages') {
      if (method === 'GET') {
        if (denied()) throw Object.assign(new Error('Limit'), {status: 403, reason: 'quotaExceeded'});
        assert.equal(url.searchParams.get('liveChatId'), 'chat-active');
        return delayChat({pollingIntervalMillis:7500,nextPageToken:'next-page',activePollItem:activePoll(),
          ...(ended() ? {offlineAt:new Date(time).toISOString()} : {}),
          items: ['textMessageEvent', 'superChatEvent', 'pollEvent'].map((type, index) => ({
            id: `message-${index}`, snippet: {type, liveChatId: 'chat-active', textMessageDetails: {messageText: 'Hi'},
              publishedAt: new Date(time).toISOString()}, authorDetails: {channelId: youtubeViewer, displayName: 'Demo Viewer'},
          })).concat(extra())});
      }
      if (method === 'DELETE') {
        assert.equal(url.searchParams.get('id'), 'message-0');
        return {};
      }
      assert.equal(method, 'POST');
      assert.equal(body.snippet.liveChatId, 'chat-active');
      if (body.snippet.type === 'pollEvent') {
        assert.deepEqual(body.snippet.pollDetails, {metadata: {questionText: 'Next?', options: [{optionText: 'A'}, {optionText: 'B'}]}});
        return {id: 'youtube-poll', snippet: {pollDetails: {status: 'active'}}};
      }
      assert.equal(body.snippet.textMessageDetails.messageText, '@Demo Viewer Thanks');
      return {id: 'youtube-message'};
    }
    if (url.pathname === '/youtube/v3/liveChat/messages/transition') {
      assert.equal(method, 'POST');
      assert.equal(url.searchParams.get('status'), 'closed');
      assert.equal(url.searchParams.get('id'), 'youtube-poll');
      return {id: 'youtube-poll', snippet: {pollDetails: {status: 'closed'}}};
    }
    if (url.pathname === '/youtube/v3/liveChat/bans') {
      assert.equal(method, 'POST');
      assert.equal(body.snippet.liveChatId, 'chat-active');
      assert.equal(body.snippet.bannedUserDetails.channelId, youtubeViewer);
      assert.deepEqual(body.snippet.type === 'temporary' ? body.snippet.banDurationSeconds : null,
        body.snippet.type === 'temporary' ? 120 : null);
      return {id: 'youtube-moderation'};
    }
    return requestNotFound(info);
  });
}

test('YouTube respects pagination, the polling interval and API quota backoff', async () => {
  let denied = false;
  const {ctx, requests, events, advance} = youtubeFixture({denied: () => denied});
  const session = await youtube.connect({token}, ctx);
  assert.deepEqual(session.capabilities, ['status', 'schedule.link']);
  assert.equal(JSON.stringify(session).includes(token), false);
  assert.equal(await youtube.poll(session, ctx), 7500);
  const count = requests.length;
  assert.equal(await youtube.poll(session, ctx), 7500);
  assert.equal(requests.length, count);
  advance(7500);
  assert.equal(await youtube.poll(session, ctx), 7500);
  assert.equal(requests.at(-1).url.searchParams.get('pageToken'), 'next-page');
  assert.deepEqual(events.filter(event => event.type === 'message'), [{type: 'message', id: 'message-0',
    channelId: 'chat-active', authorId: youtubeViewer, name: 'Demo Viewer', text: 'Hi', at: time}]);
  denied = true;
  advance(7500);
  assert.equal(await youtube.poll(session, ctx), 300000);
  assert.match(events.at(-1).message, /quota/);
  await assert.rejects(youtube.execute(session, 'reply', {text: 'Test'}, ctx), /permission/);
  youtube.close(session);
});

test('YouTube uses plain-text mentions, owned chat moderation, polls and private schedule drafts', async () => {
  const {ctx, requests, advance} = youtubeFixture();
  const session = await youtube.connect({token, eventId: 'event-owned', access: 'manage'}, ctx);
  await youtube.poll(session, ctx);
  assert.equal((await youtube.execute(session, 'status', {}, ctx)).live, true);
  assert.equal((await youtube.execute(session, 'reply', {id: 'message-0', text: 'Thanks'}, ctx)).id, 'youtube-message');
  await youtube.execute(session, 'delete', {id: 'message-0'}, ctx);
  await youtube.execute(session, 'timeout', {id: 'message-0', authorId: youtubeViewer, seconds: 120}, ctx);
  await youtube.execute(session, 'ban', {authorId: youtubeViewer}, ctx);
  const poll = await youtube.execute(session, 'poll', {question: 'Next?', options: ['A', 'B']}, ctx);
  assert.equal((await youtube.execute(session, 'poll.close', {id: poll.id}, ctx)).id, 'youtube-poll');
  assert.equal((await youtube.execute(session, 'schedule', {reference: 'event-owned'}, ctx)).id, 'event-owned');
  assert.equal((await youtube.execute(session, 'schedule', {title: 'Community night', at: time + 3600000}, ctx)).id, 'private-draft');
  const count = requests.length;
  await assert.rejects(youtube.execute(session, 'delete', {id: 'unseen'}, ctx), /recent message/);
  await assert.rejects(youtube.execute(session, 'ban', {authorId: youtubeOwner}, ctx), /other than the channel owner/);
  assert.equal(requests.length, count);
  await assert.rejects(youtube.execute(session, 'schedule', {reference: 'foreign-event'}, ctx), /owned by this account/);
  advance(10000);
  youtube.close(session);
});

test('YouTube validates explicit event ownership and stops reading when the chat ends', async () => {
  let ended = false;
  const {ctx, advance, events} = youtubeFixture({ended: () => ended});
  await assert.rejects(youtube.connect({token, eventId: 'foreign-event'}, ctx), /owned by this account/);
  const session = await youtube.connect({token, eventId: 'event-owned'}, ctx);
  await youtube.poll(session, ctx);
  advance(7500);
  ended = true;
  assert.equal(await youtube.poll(session, ctx), 60000);
  assert.match(events.at(-1).message, /chat ended/);
  youtube.close(session);
});

test('YouTube exposes only confirmed permissions, sends native poll tallies and ingests provider moderation', async () => {
  const readOnly = youtubeFixture({writable:false});
  const limited = await youtube.connect({token,access:'manage'},readOnly.ctx);
  await youtube.poll(limited,readOnly.ctx);
  assert.deepEqual(limited.capabilities,['status','schedule.link']);
  assert.match(readOnly.events.at(-1).message,/read-only/);
  youtube.close(limited);

  const checked = youtubeFixture({activePoll:() => ({id:'discovered-poll',snippet:{pollDetails:{status:'active',
    metadata:{questionText:'Choose one',options:[{optionText:'First',tally:'3'},{optionText:'Second',tally:'4'}]}}}}),
    extra:() => [{id:'deletion',snippet:{type:'messageDeletedEvent',liveChatId:'chat-active',messageDeletedDetails:{deletedMessageId:'message-0'}}}]});
  const writable = await youtube.connect({token,access:'manage'},checked.ctx);
  assert.equal(writable.capabilities.includes('poll'),false);
  assert.equal(writable.capabilities.includes('schedule'),true);
  await youtube.poll(writable,checked.ctx);
  assert.equal(writable.capabilities.includes('poll'),true);
  assert.deepEqual(checked.events.find(event => event.type==='poll').poll.options.map(row => row.votes),[3,4]);
  assert.deepEqual(checked.events.find(event => event.type==='moderation'),{type:'moderation',channelId:'chat-active',id:'message-0',at:time});
  youtube.close(writable);
});

test('YouTube updates and cancels upcoming owned broadcasts while protecting live ones', async () => {
  const {ctx,requests} = youtubeFixture();
  const session = await youtube.connect({token,access:'manage'},ctx);
  try {
    const linked = await youtube.execute(session,'schedule.link',{reference:'future-event'},ctx);
    assert.equal(linked.editable,true);
    await youtube.execute(session,'schedule.update',{reference:linked.id,title:'Changed',at:time+18000000,seconds:5400},ctx);
    assert.deepEqual(requests.at(-1).body,{id:'future-event',snippet:{title:'Changed',scheduledStartTime:'2026-12-17T01:00:00.000Z',
      scheduledEndTime:'2026-12-17T02:30:00.000Z'}});
    await assert.rejects(youtube.execute(session,'schedule.cancel',{reference:'event-owned'},ctx),{status:409});
    assert.equal(requests.some(request => request.method==='DELETE'),false);
    await youtube.execute(session,'schedule.cancel',{reference:linked.id},ctx);
    assert.equal(requests.at(-1).method,'DELETE');
  } finally { youtube.close(session); }
});

test('YouTube preserves a confirmed close when an in-flight chat read and delayed poll events report it active', async () => {
  const hold = Promise.withResolvers();
  let delayed;
  const poll = {id:'youtube-poll',snippet:{liveChatId:'chat-active',type:'pollEvent',
    pollDetails:{status:'active',metadata:{questionText:'Next?',options:[{optionText:'A'},{optionText:'B'}]}}}};
  const {ctx,events,advance} = youtubeFixture({activePoll:() => poll,extra:() => [poll],
    delayChat:response => delayed ? hold.promise.then(() => response) : response});
  const session = await youtube.connect({token,eventId:'event-owned',access:'manage'},ctx);
  try {
    await youtube.poll(session,ctx);
    assert.equal(events.findLast(event => event.type==='poll').poll.open,true);
    advance(7500);
    delayed = true;
    const staleRead = youtube.poll(session,ctx);
    await youtube.execute(session,'poll.close',{id:poll.id},ctx);
    hold.resolve();
    await staleRead;
    assert.equal(events.findLast(event => event.type==='poll').poll.open,false);
    advance(7500);
    await youtube.poll(session,ctx);
    assert.equal(events.findLast(event => event.type==='poll').poll.open,false);
  } finally { hold.resolve(); youtube.close(session); }
});

test('YouTube reads queued chat without replaying commands and stops polling if authorization expires', async () => {
  let expired = false;
  const {ctx,advance,events,requests} = youtubeFixture({
    extra:() => [{id:'old-message',snippet:{type:'textMessageEvent',liveChatId:'chat-active',
      textMessageDetails:{messageText:'!answer A'},publishedAt:new Date(time-60000).toISOString()},
    authorDetails:{channelId:youtubeViewer,displayName:'Demo Viewer'}}],
    delayChat(response) {
      if (expired) throw Object.assign(new Error('Revoked'),{status:401});
      return response;
    },
  });
  const session = await youtube.connect({token,eventId:'event-owned',access:'manage'},ctx);
  try {
    await youtube.poll(session,ctx);
    assert.equal(events.find(event => event.id==='old-message')?.replayed,true);
    expired = true;
    advance(7500);
    assert.equal(await youtube.poll(session,ctx),false);
    assert.deepEqual(session.capabilities,[]);
    const count = requests.length;
    await youtube.poll(session,ctx);
    assert.equal(requests.length,count);
  } finally { youtube.close(session); }
});
