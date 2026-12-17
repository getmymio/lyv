import {constants, createPublicKey, verify} from 'node:crypto';
import {WorkspaceError} from '../store.mjs';

const api = 'https://api.kick.com/public/v1';
const tokenCheck = 'https://id.kick.com/oauth/token/introspect';
const chatEvent = 'chat.message.sent';
const moderationEvent = 'moderation.banned';
const maxWebhookBytes = 128 * 1024;
const maxEventAge = 5 * 60 * 1000;
const keyLifetime = 6 * 60 * 60 * 1000;
const keyRetryInterval = 60 * 1000;
const graphemes = new Intl.Segmenter(undefined, {granularity: 'grapheme'});
const chatIdPattern = /^[A-Za-z0-9_-]{1,128}$/u;
const deliveryPattern = /^[0-9A-HJKMNP-TV-Z]{26}$/u;
const timestampPattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/u;
const actionScopes = {
  reply: 'chat:write', delete: 'moderation:chat_message:manage',
  timeout: 'moderation:ban', ban: 'moderation:ban',
};

function providerId(value) {
  if (typeof value === 'string' && /^[1-9][0-9]{0,15}$/u.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? value : null;
}

function clean(value, limit) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u001f\u007f]/gu, ' ').trim().slice(0, limit) : '';
}

function header(headers, name) {
  if (typeof headers?.get === 'function') return headers.get(name);
  const key = Object.keys(headers ?? {}).find(key => key.toLowerCase() === name);
  return key && typeof headers[key] === 'string' ? headers[key] : null;
}

function active(session) {
  return !session.closed && session.expiresAt > Date.now();
}

function authorization(token) {
  return {Authorization: `Bearer ${token}`};
}

function kickRequest(session, path, ctx, options = {}) {
  return ctx.request(`${api}${path}`, {...options, headers: authorization(session.token), signal: ctx.signal});
}

async function loadSigningKey(session, ctx) {
  if (session.keyRequest) return session.keyRequest;
  session.keyRequestedAt = Date.now();
  session.keyRequest = (async () => {
    const result = await ctx.request(`${api}/public-key`, {signal: ctx.signal});
    const pem = result?.data?.public_key;
    if (typeof pem !== 'string' || pem.length > 8192) throw new WorkspaceError(503, 'Kick did not supply its webhook signing key.');
    let key;
    try { key = createPublicKey(pem); }
    catch { throw new WorkspaceError(503, 'Kick did not supply a usable webhook signing key.'); }
    if (key.asymmetricKeyType !== 'rsa' || (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048) {
      throw new WorkspaceError(503, 'Kick did not supply a usable webhook signing key.');
    }
    if (session.closed) throw new WorkspaceError(409, 'The Kick connection has closed.');
    session.signingKey = key;
    session.keyExpiresAt = Date.now() + keyLifetime;
    return key;
  })();
  try { return await session.keyRequest; }
  finally { session.keyRequest = null; }
}

function validSignature(key, body, signature) {
  return verify('sha256', body, {key, padding: constants.RSA_PKCS1_PADDING}, signature);
}

async function receiveWebhook(session, {headers, raw}, ctx) {
  if (!active(session) || !session.subscriptions.size) {
    throw new WorkspaceError(409, 'Enable a Kick webhook subscription for the connected channel.');
  }
  if (!Buffer.isBuffer(raw) && !(raw instanceof Uint8Array)) {
    throw new WorkspaceError(400, 'Kick events must include the original request bytes.');
  }
  if (raw.byteLength > maxWebhookBytes) throw new WorkspaceError(413, 'This Kick event is too large.');
  const delivery = header(headers, 'kick-event-message-id');
  const timestamp = header(headers, 'kick-event-message-timestamp');
  const encoded = header(headers, 'kick-event-signature');
  const subscription = header(headers, 'kick-event-subscription-id');
  const eventType = header(headers,'kick-event-type');
  const sentAt = timestampPattern.test(timestamp ?? '') ? Date.parse(timestamp) : NaN;
  const now = Date.now();
  if (!deliveryPattern.test(delivery ?? '') || !Number.isFinite(sentAt) || Math.abs(now - sentAt) > maxEventAge ||
      !subscription || subscription !== session.subscriptions.get(eventType) ||
      !encoded || encoded.length > 2048 || !/^[A-Za-z0-9+/]+={0,2}$/u.test(encoded)) {
    throw new WorkspaceError(401, 'Kick event authentication failed.');
  }
  const signature = Buffer.from(encoded, 'base64');
  if (signature.toString('base64') !== encoded) throw new WorkspaceError(401, 'Kick event authentication failed.');
  const bytes = Buffer.concat([Buffer.from(`${delivery}.${timestamp}.`), Buffer.from(raw)]);
  let key = session.signingKey;
  if (!key || session.keyExpiresAt <= now) {
    if (!session.keyRequest && now - session.keyRequestedAt < keyRetryInterval) {
      throw new WorkspaceError(503, 'Kick’s webhook key is temporarily unavailable.');
    }
    key = await loadSigningKey(session, ctx);
  }
  let verified = validSignature(key, bytes, signature);
  if (!verified && Date.now() - session.keyRequestedAt >= keyRetryInterval) {
    key = await loadSigningKey(session, ctx);
    verified = validSignature(key, bytes, signature);
  }
  if (!verified || !active(session)) throw new WorkspaceError(401, 'Kick event authentication failed.');
  if (header(headers, 'kick-event-version') !== '1') {
    return {accepted: false};
  }

  let data;
  try { data = JSON.parse(new TextDecoder('utf-8', {fatal: true}).decode(raw)); }
  catch { throw new WorkspaceError(400, 'Kick sent an unreadable event.'); }
  if (providerId(data?.broadcaster?.user_id) !== session.channel) {
    throw new WorkspaceError(400,'Kick event does not belong to the connected channel.');
  }
  const ageLimit = now - maxEventAge * 2;
  for (const [id, added] of session.received) {
    if (added >= ageLimit && session.received.size < 3000) break;
    session.received.delete(id);
  }
  const channelId = String(session.channel);
  const parseTime = value => typeof value === 'string' && timestampPattern.test(value) ? Date.parse(value) : NaN;
  let event;
  let messageKey;
  if (eventType === moderationEvent) {
    const authorId = providerId(data?.banned_user?.user_id);
    if (!authorId || authorId === session.channel) throw new WorkspaceError(400,'Kick did not identify the moderated viewer.');
    const created = parseTime(data?.metadata?.created_at);
    event = {type:'moderation',channelId,authorId:String(authorId),
      at:Number.isFinite(created) && Math.abs(created-sentAt) <= maxEventAge ? created : sentAt};
  } else {
    const authorId = providerId(data?.sender?.user_id);
    const text = clean(data?.content,2048);
    const name = clean(data?.sender?.username,80);
    const messageId = data?.message_id;
    if (!authorId || !name || !text || typeof messageId !== 'string' || !chatIdPattern.test(messageId)) {
      throw new WorkspaceError(400,'Kick did not identify a chat message.');
    }
    const created = parseTime(data.created_at);
    event = {type:'message',id:messageId,channelId,authorId:String(authorId),name,text,
      at:Number.isFinite(created) && Math.abs(created-sentAt) <= maxEventAge ? created : sentAt};
    messageKey = `chat:${messageId}`;
  }
  if (session.received.has(delivery) || (messageKey && session.received.has(messageKey))) return {accepted:true,duplicate:true};
  session.received.set(delivery, now);
  if (messageKey) session.received.set(messageKey,now);
  try {
    await ctx.emit(event);
  } catch (error) {
    session.received.delete(delivery);
    if (messageKey) session.received.delete(messageKey);
    throw error;
  }
  return {accepted: true};
}

export const kick = {
  label: 'Kick',
  fields: [
    {id: 'token', label: 'Kick user access token', type: 'password', required: true},
    {id: 'subscriptionId', label: 'Chat webhook subscription ID', type: 'text', required: false},
    {id: 'moderationSubscriptionId', label: 'Moderation webhook subscription ID (optional)', type:'text'},
  ],

  async connect(fields, ctx) {
    const token = typeof fields.token === 'string' ? fields.token.trim() : '';
    const requested = new Map([[chatEvent,fields.subscriptionId],[moderationEvent,fields.moderationSubscriptionId]]
      .filter(([,value]) => typeof value === 'string' && value.trim()).map(([key,value]) => [key,value.trim()]));
    if (!/^[A-Za-z0-9._~+\-/=]{1,4096}$/u.test(token)) throw new WorkspaceError(422, 'Enter a Kick user access token.');
    if ([...requested.values()].some(value => !chatIdPattern.test(value))) {
      throw new WorkspaceError(422,'Enter the subscription IDs shown by Kick.');
    }
    const headers = authorization(token);
    const check = await ctx.request(tokenCheck, {method: 'POST', headers, signal: ctx.signal});
    const identity = check?.data;
    if (identity?.active !== true || identity.token_type !== 'user' || !Number.isSafeInteger(identity.exp) || identity.exp * 1000 <= Date.now()) {
      throw new WorkspaceError(401, 'Use a current Kick user token for your channel.');
    }
    const scopes = new Set(typeof identity.scope === 'string' ? identity.scope.trim().split(/\s+/u) : []);
    if (!scopes.has('user:read')) throw new WorkspaceError(403, 'The Kick token needs user:read to verify your account.');
    const accounts = await ctx.request(`${api}/users`, {headers, signal: ctx.signal});
    const owner = Array.isArray(accounts?.data) && accounts.data.length === 1 ? accounts.data[0] : null;
    const channel = providerId(owner?.user_id);
    if (!channel) throw new WorkspaceError(502, 'Kick could not verify the account attached to this token.');
    const capabilities = ['status', ...Object.keys(actionScopes).filter(action => scopes.has(actionScopes[action]))];
    if (requested.size && !scopes.has('events:subscribe')) throw new WorkspaceError(403,'The Kick token needs events:subscribe to receive webhooks.');
    if (requested.size) {
      const response = await ctx.request(`${api}/events/subscriptions?broadcaster_user_id=${channel}`, {headers, signal: ctx.signal});
      const registrations = response?.data;
      for (const [event,id] of requested) {
        const found = Array.isArray(registrations) && registrations.some(row => row?.id === id &&
          row.event === event && row.method === 'webhook' && row.version === 1 && providerId(row.broadcaster_user_id) === channel &&
          (!row.app_id || !identity.client_id || row.app_id === identity.client_id));
        if (!found) throw new WorkspaceError(404,`Kick could not confirm the ${event} subscription for this channel.`);
      }
    }
    const label = clean(owner.name, 80) || `Kick channel ${channel}`;
    const session = {label, capabilities, channelId: String(channel), channel, subscriptions:requested, expiresAt: identity.exp * 1000,
      signingKey: null, keyExpiresAt: 0, keyRequestedAt: -Infinity, keyRequest: null, received: new Map(), closed: false};
    Object.defineProperty(session, 'token', {value: token, writable: true});
    return session;
  },

  async poll(session, ctx) {
    if (session.closed) return;
    const status = active(session) ? 'ready' : 'offline';
    if (session.lastStatus === status) return;
    session.lastStatus = status;
    const inbound = session.subscriptions.size && ctx.webhookUrl ? 'Kick is connected with verified webhook subscriptions.' :
      session.subscriptions.size ? 'Kick is connected. Start the HTTPS webhook receiver to receive events.' :
        'Kick is connected. Add a webhook subscription to receive chat.';
    await ctx.emit({type: 'health', status, message: status === 'offline' ? 'Reconnect Kick with a fresh token.' : inbound,
      capabilities:status === 'offline' ? [] : session.capabilities});
  },

  async execute(session, action, params, ctx) {
    if (!active(session)) throw new WorkspaceError(401, 'Reconnect Kick with a fresh user token.');
    if (action === 'status') return {message: 'The Kick user connection is active.'};
    if (!Object.hasOwn(actionScopes, action)) throw new WorkspaceError(422, 'Choose a supported Kick action.');
    if (!session.capabilities.includes(action)) throw new WorkspaceError(403, `The Kick token needs ${actionScopes[action]} permission.`);
    if (params.channelId != null && providerId(params.channelId) !== session.channel) {
      throw new WorkspaceError(409, 'Choose a message from the connected Kick channel.');
    }
    if (action === 'reply') {
      const content = typeof params.text === 'string' ? params.text.trim() : '';
      if (!content || Buffer.byteLength(content, 'utf8') > 2048 || [...graphemes.segment(content)].length > 500) {
        throw new WorkspaceError(422, 'Enter a Kick reply up to 500 characters and 2 KB.');
      }
      const body = {type: 'user', broadcaster_user_id: session.channel, content};
      if (params.id != null && params.id !== '') {
        if (typeof params.id !== 'string' || !chatIdPattern.test(params.id)) throw new WorkspaceError(422, 'Choose a valid Kick message to reply to.');
        body.reply_to_message_id = params.id;
      }
      const response = await kickRequest(session, '/chat', ctx, {method: 'POST', body});
      if (response?.data?.is_sent !== true) throw new WorkspaceError(409, 'Kick did not confirm the reply. Check chat before trying again.');
      return {message: 'Reply sent to Kick.'};
    }
    if (action === 'delete') {
      if (typeof params.id !== 'string' || !chatIdPattern.test(params.id)) throw new WorkspaceError(422, 'Choose a valid Kick message to delete.');
      await kickRequest(session, `/chat/${encodeURIComponent(params.id)}`, ctx, {method: 'DELETE'});
      return {message: 'Kick deleted the message.'};
    }
    const viewer = providerId(params.authorId);
    if (!viewer || viewer === session.channel) throw new WorkspaceError(422, 'Choose a viewer in the connected Kick channel.');
    const body = {broadcaster_user_id: session.channel, user_id: viewer};
    if (action === 'timeout') {
      if (!Number.isSafeInteger(params.seconds) || params.seconds < 1 || params.seconds > 604800) {
        throw new WorkspaceError(422, 'Choose a Kick timeout up to seven days.');
      }
      body.duration = Math.ceil(params.seconds / 60);
    }
    await kickRequest(session, '/moderation/bans', ctx, {method: 'POST', body});
    return {message: action === 'ban' ? 'Kick banned the viewer.' : `Kick timed out the viewer for ${body.duration} min.`};
  },

  webhook: receiveWebhook,

  close(session) {
    session.closed = true;
    session.token = '';
    session.received.clear();
    session.signingKey = null;
  },
};
