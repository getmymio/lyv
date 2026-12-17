import assert from 'node:assert/strict';
import {generateKeyPairSync, sign} from 'node:crypto';
import {test} from 'node:test';
import {kick} from '../src/providers/kick.mjs';
import {restream} from '../src/providers/restream.mjs';

function context(handler, extras = {}) {
  const calls = [], events = [];
  return {calls, events, request: async (url, init = {}) => {
    calls.push([url, init]);
    return handler(new URL(url), init);
  }, emit: event => events.push(event), ...extras};
}

const KICK_SUBSCRIPTION = '01KENS2MJDXT1M3WBYRZGMVK5P';
const KICK_DELIVERY = '01KENS2MJDXT1M3WBYRZGMVK5Q';
const KICK_MODERATION_SUBSCRIPTION = '01KENS2MJDXT1M3WBYRZGMVK5S';
const KICK_MESSAGE = '828f83bb-e391-4c78-9e91-af35a172840e';
const kickScopes = 'user:read chat:write moderation:chat_message:manage moderation:ban events:subscribe';

function kickMock(options = {}) {
  return context((url, init) => {
    switch (url.pathname) {
      case '/oauth/token/introspect':
        assert.equal(url.hostname, 'id.kick.com');
        assert.equal(init.method, 'POST');
        return {data: {active: true, token_type: options.type ?? 'user', client_id: 'test-app', scope: options.scopes ?? kickScopes,
          exp: Math.floor(Date.now() / 1000) + 3600}};
      case '/public/v1/users':
        return {data: [{user_id: 765, name: 'Streamer', email: 'unused@example.org'}]};
      case '/public/v1/events/subscriptions':
        assert.equal(url.searchParams.get('broadcaster_user_id'), '765');
        return {data: [{id: KICK_SUBSCRIPTION, app_id: 'test-app', broadcaster_user_id: 765, event: 'chat.message.sent', method: 'webhook', version: 1},
          {id:KICK_MODERATION_SUBSCRIPTION, app_id:'test-app',broadcaster_user_id:765,event:'moderation.banned',method:'webhook',version:1}]};
      case '/public/v1/public-key':
        assert.equal(init.headers, undefined);
        return {data: {public_key: options.publicKey()}};
      case '/public/v1/chat':
        return {data: {is_sent: true}};
      case `/public/v1/chat/${KICK_MESSAGE}`:
      case '/public/v1/moderation/bans':
        return null;
      default:
        assert.fail(`Unexpected mock endpoint ${url.pathname}`);
    }
  });
}

test('Kick verifies the owner and uses the documented reply and moderation requests', async () => {
  const ctx = kickMock();
  const session = await kick.connect({token: 'secret-Kick-token'}, ctx);
  assert.equal(session.label, 'Streamer');
  assert.equal(JSON.stringify(session).includes('secret-Kick-token'), false);
  assert.deepEqual(session.capabilities, ['status','reply','delete','timeout','ban']);
  await kick.execute(session, 'reply', {channelId: '765', id: KICK_MESSAGE, text: 'Thanks'}, ctx);
  assert.deepEqual(ctx.calls.at(-1)[1].body, {broadcaster_user_id: 765, type: 'user', content: 'Thanks', reply_to_message_id: KICK_MESSAGE});
  await kick.execute(session, 'delete', {channelId: '765', id: KICK_MESSAGE}, ctx);
  assert.equal(ctx.calls.at(-1)[1].method, 'DELETE');
  await kick.execute(session, 'timeout', {channelId: '765', authorId: '101', seconds: 90}, ctx);
  assert.deepEqual(ctx.calls.at(-1)[1].body, {broadcaster_user_id: 765, user_id: 101, duration: 2});
  await kick.execute(session, 'ban', {channelId: '765', authorId: '101'}, ctx);
  assert.deepEqual(ctx.calls.at(-1)[1].body, {broadcaster_user_id: 765, user_id: 101});
  const length = ctx.calls.length;
  await assert.rejects(kick.execute(session, 'reply', {channelId: '1', text: 'wrong channel'}, ctx), {status: 409});
  await assert.rejects(kick.execute(session, 'ban', {authorId: '765'}, ctx), {status: 422});
  assert.equal(ctx.calls.length, length);
  kick.close(session);
  await assert.rejects(kick.execute(session, 'status', {}, ctx), {status: 401});
});

test('Kick rejects application tokens and write actions missing their permission', async () => {
  await assert.rejects(kick.connect({token: 'app-token'}, kickMock({type: 'app'})), {status: 401});
  await assert.rejects(kick.connect({token: 'read-token', subscriptionId: KICK_SUBSCRIPTION}, kickMock({scopes: 'user:read'})), {status: 403});
  const ctx = kickMock({scopes: 'user:read'});
  const session = await kick.connect({token: 'read-token'}, ctx);
  await assert.rejects(kick.execute(session, 'reply', {text: 'hello'}, ctx), {status: 403});
  assert.equal(ctx.calls.length, 2);
});

test('Kick webhooks verify the original bytes, channel, subscription, delivery age and replay', async () => {
  const first = generateKeyPairSync('rsa', {modulusLength: 2048});
  const replacement = generateKeyPairSync('rsa', {modulusLength: 2048});
  let key = first;
  const ctx = kickMock({publicKey: () => key.publicKey.export({format: 'pem', type: 'spki'})});
  const session = await kick.connect({token: 'webhook-token', subscriptionId: KICK_SUBSCRIPTION}, ctx);

  function event({channel = 765, secondsAgo = 0, message = KICK_MESSAGE, delivery = KICK_DELIVERY} = {}) {
    const timestamp = new Date(Date.now() - secondsAgo * 1000).toISOString();
    const raw = Buffer.from(JSON.stringify({broadcaster: {user_id: channel}, sender: {user_id: 342, username: 'Żaba'},
      message_id: message, content: 'Cześć Żaba'}));
    return {raw, headers: {'kick-event-message-id': delivery, 'kick-event-subscription-id': KICK_SUBSCRIPTION,
      'kick-event-message-timestamp': timestamp, 'kick-event-type': 'chat.message.sent', 'kick-event-version': '1',
      'kick-event-signature': sign('sha256', Buffer.concat([Buffer.from(`${delivery}.${timestamp}.`), raw]), key.privateKey).toString('base64')}};
  }

  const signed = event();
  await assert.rejects(kick.webhook(session, {headers: {}, raw: signed.raw}, ctx), {status: 401});
  await assert.rejects(kick.webhook(session, {...signed, raw: Buffer.concat([signed.raw, Buffer.from(' ')])}, ctx), {status: 401});
  await assert.rejects(kick.webhook(session, {...signed, headers: {...signed.headers, 'kick-event-subscription-id': 'different'}}, ctx), {status: 401});
  await assert.rejects(kick.webhook(session, event({secondsAgo: 301}), ctx), {status: 401});
  await assert.rejects(kick.webhook(session, event({channel: 22}), ctx), {status: 400});
  assert.deepEqual(await kick.webhook(session, signed, ctx), {accepted: true});
  assert.deepEqual(await kick.webhook(session, signed, ctx), {accepted: true, duplicate: true});
  assert.equal(ctx.events.length, 1);
  assert.equal(ctx.events[0].authorId, '342');
  assert.equal(ctx.events[0].text, 'Cześć Żaba');
  key = replacement;
  session.keyRequestedAt -= 61_000;
  assert.deepEqual(await kick.webhook(session, event({delivery: KICK_DELIVERY.slice(0,-1) + 'R', message: 'new-message'}), ctx), {accepted: true});
  assert.equal(ctx.events.length, 2);
});

test('Kick uses a verified separate subscription to synchronize moderation', async () => {
  const key = generateKeyPairSync('rsa',{modulusLength:2048});
  const ctx = kickMock({publicKey:() => key.publicKey.export({format:'pem',type:'spki'})});
  const session = await kick.connect({token:'webhook-token',subscriptionId:KICK_SUBSCRIPTION,
    moderationSubscriptionId:KICK_MODERATION_SUBSCRIPTION},ctx);
  const timestamp = new Date().toISOString();
  const raw = Buffer.from(JSON.stringify({broadcaster:{user_id:765},banned_user:{user_id:342},
    metadata:{created_at:timestamp,reason:'Fixture reason'}}));
  const signature = sign('sha256',Buffer.concat([Buffer.from(`${KICK_DELIVERY}.${timestamp}.`),raw]),key.privateKey).toString('base64');
  const headers = {'kick-event-message-id':KICK_DELIVERY,'kick-event-message-timestamp':timestamp,
    'kick-event-type':'moderation.banned','kick-event-version':'1','kick-event-signature':signature};
  await assert.rejects(kick.webhook(session,{raw,headers:{...headers,'kick-event-subscription-id':KICK_SUBSCRIPTION}},ctx),{status:401});
  await kick.webhook(session,{raw,headers:{...headers,'kick-event-subscription-id':KICK_MODERATION_SUBSCRIPTION}},ctx);
  assert.deepEqual(ctx.events,[{type:'moderation',channelId:'765',authorId:'342',at:Date.parse(timestamp)}]);
});

class FakeSocket extends EventTarget {
  constructor(url) { super(); this.url = url; }
  push(event) { this.dispatchEvent(new MessageEvent('message', {data: JSON.stringify(event)})); }
  close() { this.closed = true; }
}

test('Restream distinguishes routing, relay and downstream status and verifies a requested state', async () => {
  let active = true;
  const ctx = context((url, init) => {
    if (url.pathname === '/v2/user/channels') return [{id: 15, displayName: 'Community channel', active, streamKey: 'secret-stream-key'}];
    assert.equal(url.pathname, '/v2/user/channel/15');
    if (init.method === 'PATCH') {
      assert.deepEqual(init.body, {active: false});
      active = false;
      return null;
    }
    return {id: 15, displayName: 'Community channel', active};
  }, {WebSocket: FakeSocket});
  const session = await restream.connect({token:'restream-token',access:'route'},ctx);
  await restream.poll(session, ctx);
  assert.equal(ctx.events.at(-1).status, 'reconnecting');
  assert.equal(ctx.events.at(-1).destinations[0].status, 'unknown');
  assert.equal(JSON.stringify(ctx.events).includes('secret-stream-key'), false);
  assert.equal(new URL(session.socket.url).searchParams.get('accessToken'), 'restream-token');
  session.socket.dispatchEvent(new Event('open'));
  const core = {channelId: 15, suid: 'session-id', createdAt: Math.floor(Date.now() / 1000) - 5};
  session.socket.push({...core, action: 'updateOutgoing', streaming: {status: 'CONNECTED'}});
  assert.equal(ctx.events.at(-1).destinations[0].status, 'sending');
  session.socket.push({...core, action: 'updateStatuses', updatedAt: core.createdAt + 1, online: true});
  assert.equal(ctx.events.at(-1).destinations[0].status, 'live');
  session.socket.push({...core, action: 'deleteOutgoing'});
  session.socket.push({...core, action: 'updateOutgoing', streaming: {status: 'CONNECTED'}});
  assert.equal(ctx.events.at(-1).destinations[0].status, 'offline');
  const response = await restream.execute(session, 'route', {id: '15', enabled: false}, ctx);
  assert.equal(response.destinations[0].enabled, false);
  assert.equal(ctx.calls.at(-2)[1].method, 'PATCH');
  assert.equal(ctx.calls.at(-1)[1].method, undefined);
  await assert.rejects(restream.execute(session, 'route', {id: '20', enabled: true}, ctx), {status: 422});
  const socket = session.socket;
  restream.close(session);
  assert.equal(socket.closed, true);
});

test('Restream falls back to read-only when its token lacks write permission', async () => {
  const ctx = context((url, init) => {
    if (url.pathname === '/v2/user/channels') return {channels: [{id: 28, displayName: 'No route scope'}]};
    assert.equal(init.method, 'PATCH');
    throw Object.assign(new Error('Permission denied'), {status: 403});
  });
  const statusOnly = await restream.connect({token:'readonly'},ctx);
  assert.deepEqual(statusOnly.capabilities,['status']);
  await assert.rejects(restream.execute(statusOnly,'route',{id:'28',enabled:true},ctx),{status:403});
  assert.equal(ctx.calls.length,1);
  const session = await restream.connect({token:'readonly',access:'route'},ctx);
  await assert.rejects(restream.execute(session, 'route', {id: '28', enabled: true}, ctx), {status: 403});
  assert.deepEqual(session.capabilities, ['status']);
  const snapshot = await restream.execute(session, 'status', {}, ctx);
  assert.match(snapshot.message, /channels.write/u);
  assert.equal(snapshot.destinations[0].enabled, undefined);
});
