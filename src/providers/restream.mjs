import {WorkspaceError} from '../store.mjs';

const API = 'https://api.restream.io/v2/user';
const STREAM_UPDATES = 'wss://streaming.api.restream.io/ws';
const channelsRefresh = 60 * 1000;
const openDeadline = 10 * 1000;
const statusLifetime = 120 * 1000;
const relayStatus = new Map([['CONNECTING', 'connecting'], ['CONNECTED', 'sending'], ['DISCONNECTED', 'offline']]);

function channelId(value) {
  if (typeof value === 'string' && /^[1-9][0-9]{0,15}$/u.test(value)) value = Number(value);
  return Number.isSafeInteger(value) && value > 0 ? String(value) : null;
}

function channelRecord(row) {
  const id = channelId(row?.id);
  if (!id) return null;
  const fallback = `Destination ${id}`;
  const label = typeof row.displayName === 'string' ? row.displayName.replace(/[\u0000-\u001f\u007f]/gu, ' ').trim().slice(0, 100) : '';
  return {id, name: label || fallback, ...(typeof row.active === 'boolean' ? {enabled: row.active} : {})};
}

function request(token, path, ctx, options = {}) {
  return ctx.request(`${API}${path}`, {...options, signal: ctx.signal, headers: {Authorization: `Bearer ${token}`}});
}

async function listChannels(token, ctx) {
  const response = await request(token, '/channels', ctx);
  const rows = Array.isArray(response) ? response : response?.channels;
  if (!Array.isArray(rows)) throw new WorkspaceError(502, 'Restream did not return a destination list.');
  const result = new Map();
  for (const row of rows.slice(0, 1000)) {
    const item = channelRecord(row);
    if (item && !result.has(item.id)) result.set(item.id, item);
  }
  return result;
}

function destinations(session, now = Date.now()) {
  return [...session.channels.values()].map(channel => {
    const status = session.ready ? session.outgoing.get(channel.id) : null;
    const direct = status?.platformChecked;
    const live = status?.status === 'sending' && status.platformLive && direct <= now && now - direct <= statusLifetime;
    return {...channel, status: live ? 'live' : status?.status ?? (channel.enabled === false ? 'disabled' : 'unknown')};
  });
}

function healthSnapshot(session, ctx) {
  const base = session.ready ? 'Restream status updates connected.' : session.rejected ? 'Reconnect Restream with a current access token.' :
    typeof ctx.WebSocket === 'function' ? 'Destinations loaded. Connecting to Restream status updates.' :
      'Destinations loaded. This runtime cannot receive Restream status updates.';
  const access = !session.capabilities.includes('route') ? ' Connected in status-only mode. Reconnect with routing enabled and a channels.write token to change destinations.' : '';
  return {type: 'health', status: session.rejected ? 'offline' : session.ready || typeof ctx.WebSocket !== 'function' ? 'ready' : 'reconnecting',
    message: base + access, destinations: destinations(session), capabilities: session.capabilities};
}

async function publish(session, ctx) {
  if (session.closed) return;
  const snapshot = healthSnapshot(session, ctx);
  const hash = JSON.stringify(snapshot);
  if (hash === session.lastSnapshot) return;
  session.lastSnapshot = hash;
  try { await ctx.emit(snapshot); }
  catch (error) {
    if (session.lastSnapshot === hash) session.lastSnapshot = '';
    throw error;
  }
}

function reportFromSocket(session, ctx) {
  void publish(session, ctx).catch(() => {});
}

function applyUpdate(session, value, now) {
  const id = channelId(value?.channelId);
  const uid = value?.suid;
  const created = value?.createdAt;
  if (!id || !session.channels.has(id) || !Number.isSafeInteger(created) || created <= 0 || created > now / 1000 + 30 ||
      typeof uid !== 'string' || uid.length < 1 || uid.length > 128) return;
  const current = session.outgoing.get(id);
  if (current && (created < current.created || (created === current.created && (current.uid !== uid || current.ended)))) return;
  if (value.action === 'deleteOutgoing') {
    session.outgoing.set(id, {uid, created, status: 'offline', ended: true});
  } else if (value.action === 'updateOutgoing') {
    const status = relayStatus.get(value.streaming?.status);
    if (!status) return;
    const platform = current?.uid === uid && current.created === created && status === 'sending' ?
      {platformLive: current.platformLive, platformChecked: current.platformChecked} : {};
    session.outgoing.set(id, {uid, created, status, ...platform});
  } else if (value.action === 'updateStatuses' && current?.uid === uid && current.created === created && current.status === 'sending') {
    const checked = value.updatedAt * 1000;
    if (Number.isSafeInteger(value.updatedAt) && checked >= (current.platformChecked ?? 0) && checked <= now && typeof value.online === 'boolean') {
      current.platformLive = value.online;
      current.platformChecked = checked;
    }
  }
}

function resetSocket(session, ctx, socket) {
  if (session.socket !== socket) return;
  session.socket = null;
  session.ready = false;
  session.outgoing.clear();
  session.nextSocketAt = Date.now() + session.backoff;
  session.backoff = Math.min(60_000, session.backoff * 2);
  // The official Restream URL includes credentials. Use only fixed status text.
  try { socket?.close(); } catch {}
  reportFromSocket(session, ctx);
}

function connectSocket(session, ctx) {
  const address = new URL(STREAM_UPDATES);
  address.searchParams.set('accessToken', session.token);
  let socket;
  try { socket = new ctx.WebSocket(address.href); }
  catch { resetSocket(session, ctx, null); return; }
  session.socket = socket;
  session.openStartedAt = Date.now();
  socket.addEventListener('open', () => {
    if (session.socket !== socket || session.closed) return;
    session.ready = true;
    session.backoff = 3000;
    reportFromSocket(session, ctx);
  });
  socket.addEventListener('message', event => {
    if (session.socket !== socket || session.closed || typeof event.data !== 'string' || event.data.length > 128 * 1024) return;
    let value;
    try { value = JSON.parse(event.data); }
    catch { return; }
    const now = Date.now();
    for (const item of Array.isArray(value) ? value.slice(0, 500) : [value]) applyUpdate(session, item, now);
    reportFromSocket(session, ctx);
  });
  for (const event of ['error','close']) socket.addEventListener(event, () => resetSocket(session, ctx, socket));
}

export const restream = {
  label: 'Restream',
  fields: [
    {id: 'token', label: 'Restream API access token', type: 'password', required: true},
    {id: 'access', label: 'Permissions', options: [
      {value:'read', label:'Status only'}, {value:'route', label:'Status and routing (channels.write)'},
    ]},
  ],

  async connect(fields, ctx) {
    const token = typeof fields.token === 'string' ? fields.token.trim() : '';
    if (!/^[A-Za-z0-9._~+\-/=]{1,4096}$/u.test(token)) throw new WorkspaceError(422, 'Enter a Restream API access token.');
    const channels = await listChannels(token, ctx);
    const session = {label: 'Restream', capabilities: fields.access === 'route' ? ['status','route'] : ['status'], channels, outgoing: new Map(),
      nextSocketAt: 0, openStartedAt: 0, ready: false, backoff: 3000, lastChannelsAt: Date.now(),
      lastSnapshot: '', routeBusy: new Set(), channelsVersion: 0, rejected: false, closed: false};
    Object.defineProperties(session, {token: {value: token, writable: true}, socket: {value: null, writable: true}});
    return session;
  },

  async poll(session, ctx) {
    if (session.closed || session.rejected) return;
    const now = Date.now();
    if (now - session.lastChannelsAt >= channelsRefresh && session.routeBusy.size === 0) {
      session.lastChannelsAt = now;
      const version = session.channelsVersion;
      try {
        const rows = await listChannels(session.token, ctx);
        if (!session.closed && version === session.channelsVersion) {
          session.channels = rows;
          for (const id of session.outgoing.keys()) if (!rows.has(id)) session.outgoing.delete(id);
        }
      } catch (error) {
        if (error?.status === 401 || error?.status === 403) {
          session.rejected = true;
          resetSocket(session, ctx, session.socket);
          await publish(session, ctx);
          return;
        }
        throw error;
      }
    }
    if (session.closed) return;
    if (session.socket && !session.ready && now - session.openStartedAt >= openDeadline) resetSocket(session, ctx, session.socket);
    if (!session.socket && typeof ctx.WebSocket === 'function' && now >= session.nextSocketAt) connectSocket(session, ctx);
    await publish(session, ctx);
  },

  async execute(session, action, params, ctx) {
    if (session.closed || session.rejected) throw new WorkspaceError(401, 'Reconnect Restream with a current access token.');
    if (action === 'status') {
      await restream.poll(session, ctx);
      const snapshot = healthSnapshot(session, ctx);
      return {message: snapshot.message, destinations: snapshot.destinations};
    }
    if (action !== 'route') throw new WorkspaceError(422, 'Choose a supported Restream action.');
    if (!session.capabilities.includes('route')) throw new WorkspaceError(403, 'The Restream token needs channels.write to change routing.');
    const id = channelId(params.id);
    const channel = session.channels.get(id);
    if (!channel || typeof params.enabled !== 'boolean') throw new WorkspaceError(422, 'Choose a known Restream destination and whether it should be enabled.');
    if (session.routeBusy.has(id)) throw new WorkspaceError(409, 'Wait for the current routing change to finish.');
    if (channel.enabled === params.enabled) return {message: `${channel.name} is already ${params.enabled ? 'enabled' : 'disabled'} in Restream.`};
    session.routeBusy.add(id);
    session.channelsVersion++;
    try {
      try {
        await request(session.token, `/channel/${id}`, ctx, {method: 'PATCH', body: {active: params.enabled}, allowEmpty: true});
      } catch (error) {
        if (error?.status === 403) {
          session.capabilities = session.capabilities.filter(value => value !== 'route');
          await publish(session, ctx);
          throw new WorkspaceError(403, 'Restream denied routing. Reconnect with a token that has channels.write.');
        }
        throw error;
      }
      let verified;
      try {
        const response = await request(session.token, `/channel/${id}`, ctx);
        verified = channelRecord(response?.channel ?? response);
      } catch {
        throw new WorkspaceError(502, 'Restream accepted the routing request. Check the destination there before retrying.');
      }
      if (verified?.id !== id || verified.enabled !== params.enabled) {
        if (verified?.id === id) session.channels.set(id, verified);
        await publish(session, ctx);
        throw new WorkspaceError(409, 'Restream has not confirmed the requested destination state. Check the destination before retrying.');
      }
      if (!session.closed) {
        session.channels.set(id, verified);
        await publish(session, ctx);
      }
      return {message: `${verified.name} ${verified.enabled ? 'enabled' : 'disabled'} in Restream.`, destinations: destinations(session)};
    } finally {
      session.routeBusy.delete(id);
    }
  },

  close(session) {
    session.closed = true;
    session.token = '';
    const socket = session.socket;
    session.socket = null;
    try { socket?.close(); } catch {}
    session.channels.clear();
    session.outgoing.clear();
  },
};
