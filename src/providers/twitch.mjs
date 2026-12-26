import {accessToken, choices, clock, endpoint, futureTime, health, integer, providerId, receivedAt, remember,
  scopedAction, text} from './twitch-youtube-utils.mjs';
import {WorkspaceError} from '../store.mjs';
import {twitchDeskActions,twitchDeskCapabilities,executeTwitchDesk} from './twitch-desk.mjs';

const helix = 'https://api.twitch.tv/helix/';
const validateUrl = 'https://id.twitch.tv/oauth2/validate';
const socketUrl = 'wss://eventsub.wss.twitch.tv/ws';
const sessions = new WeakMap();
const minute = 60000;
const readChat = 'user:read:chat';
const whisperScope = 'user:manage:whispers';
const chatSubscriptions = ['channel.chat.message','channel.chat.message_delete','channel.chat.clear_user_messages','channel.chat.clear'];
const pollSettings = {question:60,options:5,option:25,duration:{min:15,max:1800,default:120}};
const canReadPoll = scopes => scopes.includes('channel:read:polls') || scopes.includes('channel:manage:polls');
const operations = {
  reply: 'user:write:chat',
  delete: 'moderator:manage:chat_messages',
  timeout: 'moderator:manage:banned_users',
  ban: 'moderator:manage:banned_users',
  poll: 'channel:manage:polls',
  schedule: 'channel:manage:schedule',
};

function twitchId(value, label) {
  if (typeof value !== 'string' || !/^\d{1,30}$/.test(value)) throw new WorkspaceError(422,`Choose a valid ${label}.`);
  return value;
}

function helixRequest(state, ctx, path, query, method, body, expectedStatus) {
  return ctx.request(endpoint(helix, path, query), {
    method, headers: {Authorization: `Bearer ${state.token}`, 'Client-Id': state.clientId},
    ...(body === undefined ? {} : {body}), signal: ctx.signal,
    ...(expectedStatus === undefined ? {} : {expectedStatus}),
  });
}

async function request(state, ctx, path, query, method = 'GET', body, expectedStatus) {
  try {
    return await helixRequest(state, ctx, path, query, method, body, expectedStatus);
  } catch (error) {
    if (error.status === 401 && state.session && !state.authFailed) invalidate(state,state.session,ctx);
    throw error;
  }
}

function canWhisper(session) {
  const state = sessions.get(session);
  return Boolean(state?.whispers && !state.closed && !state.authFailed);
}

function earlier(callback, milliseconds) {
  const timer = setTimeout(callback, milliseconds);
  timer.unref?.();
  return timer;
}

function shutSocket(connection) {
  if (!connection) return;
  clearTimeout(connection.watchdog);
  try { connection.socket.close(); } catch {}
}

function stopChat(state) {
  clearTimeout(state.retryTimer);
  state.retryTimer = null;
  const {active, pending} = state;
  state.active = null;
  state.pending = null;
  state.chatReady = false;
  shutSocket(active);
  shutSocket(pending);
}

function stop(state) {
  if (state.closed) return;
  state.closed = true;
  state.token = '';
  state.removeAbort?.();
  stopChat(state);
}

function chatHealth(state, ctx, status, message) {
  if (state.authFailed) return;
  state.chatReady = status === 'ready' && Boolean(state.active?.accepted);
  health(state, ctx, status, message);
}

function invalidate(state, session, ctx) {
  stopChat(state);
  state.token = '';
  state.authFailed = true;
  state.live = null;
  reportPoll(state,ctx,null);
  session.capabilities = state.capabilities = [];
  health(state, ctx, 'offline', 'Twitch authorization expired or was revoked. Connect again with a new token.');
}

function reconnect(state, ctx) {
  if (state.closed || state.authFailed || ctx.signal?.aborted || state.active || state.pending || state.retryTimer) return;
  chatHealth(state, ctx, 'reconnecting', 'Reconnecting to Twitch chat.');
  const delay = Math.min(30000, 1000 * 2 ** Math.min(state.retryCount++, 5));
  state.retryTimer = earlier(() => {
    state.retryTimer = null;
    openSocket(state, ctx, socketUrl);
  }, delay);
}

function transferUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'wss:' && url.hostname === 'eventsub.wss.twitch.tv' && !url.port
      && !url.username && !url.password && !url.hash ? url.href : null;
  } catch {
    return null;
  }
}

function watchdog(connection, callback, milliseconds) {
  clearTimeout(connection.watchdog);
  connection.watchdog = earlier(callback, milliseconds);
}

function matchedConnection(state, connection) {
  return !state.closed && (state.active === connection || state.pending === connection);
}

function deliver(state, ctx, frame) {
  const row = frame.payload?.event;
  const type = frame.metadata?.subscription_type ?? frame.payload?.subscription?.type;
  if (!chatSubscriptions.includes(type) || frame.payload?.subscription?.condition?.broadcaster_user_id !== state.userId
      || row?.broadcaster_user_id !== state.userId) return;
  const at = receivedAt(frame.metadata.message_timestamp, ctx);
  if (type !== 'channel.chat.message') {
    if (type === 'channel.chat.clear') ctx.emit({type:'moderation',channelId:state.userId,all:true,at});
    else if (type === 'channel.chat.message_delete' && typeof row.message_id === 'string') {
      ctx.emit({type:'moderation',channelId:state.userId,id:row.message_id,at});
    } else if (type === 'channel.chat.clear_user_messages' && typeof row.target_user_id === 'string') {
      ctx.emit({type:'moderation',channelId:state.userId,authorId:row.target_user_id,at});
    }
    return;
  }
  if (typeof row.message_id !== 'string' || typeof row.chatter_user_id !== 'string' || typeof row.chatter_user_name !== 'string'
      || typeof row.message?.text !== 'string' || !row.message.text.trim()) return;
  if (row.source_broadcaster_user_id && row.source_broadcaster_user_id !== state.userId) return;
  if (!remember(state.seen, row.message_id, row.chatter_user_id)) return;
  const role = row.chatter_user_id === state.userId ? 'broadcaster' :
    Array.isArray(row.badges) && row.badges.some(badge => badge?.set_id === 'moderator') ? 'moderator' : null;
  ctx.emit({type: 'message', id: row.message_id, channelId: state.userId, authorId: row.chatter_user_id,
    name: row.chatter_user_name, text: row.message.text, at, ...(role ? {role} : {})});
}

function openSocket(state, ctx, address, transferring = false) {
  if (state.closed || state.authFailed || ctx.signal?.aborted) return;
  const Socket = ctx.WebSocket ?? globalThis.WebSocket;
  if (typeof Socket !== 'function') {
    chatHealth(state, ctx, 'offline', 'This Node runtime cannot open the Twitch chat connection.');
    return;
  }
  let socket;
  try { socket = new Socket(address); }
  catch { reconnect(state, ctx); return; }
  const connection = {socket, accepted: false, welcome: false, watchdog: null, interval: 15000, transferring};
  if (transferring) state.pending = connection;
  else state.active = connection;
  function lose() {
    if (!matchedConnection(state, connection)) return;
    if (state.active === connection) state.active = null;
    if (state.pending === connection) state.pending = null;
    shutSocket(connection);
    reconnect(state, ctx);
  }
  watchdog(connection, lose, 12000);
  socket.addEventListener('error', lose);
  socket.addEventListener('close', lose);
  socket.addEventListener('message', async event => {
    if (!matchedConnection(state, connection) || typeof event.data !== 'string' || event.data.length > 256000) return;
    let frame;
    try { frame = JSON.parse(event.data); } catch { return; }
    const type = frame?.metadata?.message_type;
    if (!type) return;
    if (type === 'session_welcome' && !connection.welcome) {
      const info = frame.payload?.session;
      if (typeof info?.id !== 'string' || !info.id) { lose(); return; }
      connection.welcome = true;
      const wait = Number(info.keepalive_timeout_seconds);
      connection.interval = Number.isFinite(wait) && wait >= 1 && wait <= 600 ? wait * 1000 + 2000 : 15000;
      watchdog(connection, lose, connection.interval);
      let moderation = state.moderation;
      try {
        if (!connection.transferring) {
          const subscribe = type => request(state, ctx, 'eventsub/subscriptions', undefined, 'POST', {
            type, version: '1',
            condition: {broadcaster_user_id: state.userId, user_id: state.userId},
            transport: {method: 'websocket', session_id: info.id},
          });
          const enabled = response => Array.isArray(response?.data) && response.data.some(item => item.status === 'enabled');
          if (!enabled(await subscribe(chatSubscriptions[0]))) {
            lose();
            return;
          }
          const results = await Promise.allSettled(chatSubscriptions.slice(1).map(subscribe));
          moderation = results.every(result => result.status === 'fulfilled' && enabled(result.value));
        }
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          stopChat(state);
          chatHealth(state, ctx, 'offline', 'Twitch chat access was rejected. Check the token’s chat permissions.');
        } else lose();
        return;
      }
      if (!matchedConnection(state, connection)) return;
      if (connection.transferring) {
        const old = state.active;
        state.active = connection;
        state.pending = null;
        shutSocket(old);
      }
      connection.accepted = true;
      state.retryCount = 0;
      state.moderation = moderation;
      chatHealth(state, ctx, 'ready', moderation ? 'Twitch chat and moderation connected.' :
        'Twitch chat connected. Removal notifications may be unavailable.');
      return;
    }
    if (!connection.accepted) return;
    if (type === 'session_keepalive' || type === 'notification') {
      watchdog(connection, lose, connection.interval);
      if (type === 'notification') deliver(state, ctx, frame);
    } else if (type === 'session_reconnect' && state.active === connection && !state.pending) {
      const url = transferUrl(frame.payload?.session?.reconnect_url);
      if (!url) { lose(); return; }
      watchdog(connection, lose, Math.max(12000, connection.interval));
      chatHealth(state, ctx, 'reconnecting', 'Twitch is moving the chat connection.');
      openSocket(state, ctx, url, true);
    } else if (type === 'revocation') {
      if (chatSubscriptions.slice(1).includes(frame.payload?.subscription?.type ?? frame.metadata?.subscription_type)) {
        state.moderation = false;
        chatHealth(state, ctx, 'ready', 'Twitch chat connected. Removal notifications may be unavailable.');
        return;
      }
      stopChat(state);
      chatHealth(state, ctx, 'offline', 'Twitch revoked the chat subscription. Reconnect with a valid token.');
    }
  });
}

function validateToken(token, ctx) {
  return ctx.request(validateUrl, {headers: {Authorization: `OAuth ${token}`}, signal: ctx.signal});
}

function allowed(state, scopes) {
  const granted = ['status', 'schedule.link', ...Object.entries(operations)
    .filter(([action, scope]) => scopes.includes(scope) && (!['poll', 'schedule'].includes(action) || state.affiliated))
    .map(([action]) => action)];
  if (granted.includes('reply') && granted.includes('delete')) granted.push('pin');
  granted.push(...twitchDeskCapabilities(scopes,state.affiliated));
  return granted.includes('schedule') ? [...granted,'schedule.update','schedule.cancel'] : granted;
}

async function checkBroadcast(state, ctx) {
  const result = await request(state, ctx, 'streams', {user_id: state.userId});
  if (!Array.isArray(result?.data)) throw new Error('Twitch did not return broadcast status.');
  state.live = result.data.some(stream => stream.user_id === state.userId && stream.type === 'live');
  if (state.healthStatus) health(state, ctx, state.healthStatus, state.healthMessage);
  return {message: state.live ? 'Twitch reports this channel is live.' : 'Twitch reports this channel is offline.',
    live: state.live};
}

function channelParams(state) {
  return {broadcaster_id: state.userId, moderator_id: state.userId};
}

function twitchPoll(row, previous, fallback) {
  const startedAt = Date.parse(row.started_at);
  const endsAt = Date.parse(row.ended_at);
  const open = row.status === 'ACTIVE';
  return {id:row.id, open, final:!open, question:row.title ?? previous?.question ?? fallback?.question,
    options:Array.isArray(row.choices) ? row.choices.map(choice => ({id:choice.id,label:choice.title,votes:choice.votes})) :
      previous?.options ?? fallback?.options?.map(label => ({label})),
    endsAt:Number.isFinite(endsAt) ? endsAt : Number.isFinite(startedAt) && Number.isFinite(row.duration) ?
      startedAt + row.duration*1000 : previous?.endsAt ?? fallback?.endsAt};
}

function reportPoll(state, ctx, poll) {
  if (state.poll?.id === poll?.id && state.poll?.final && poll?.open) return state.poll;
  state.poll = poll;
  ctx.emit({type:'poll',poll});
  return poll;
}

function requirePollConnection(state) {
  if (state.authFailed || state.closed) throw new WorkspaceError(409,'The Twitch connection closed. Check the poll on Twitch.');
}

async function refreshPoll(state, ctx) {
  const revision = state.pollRevision;
  const result = await request(state,ctx,'polls',{broadcaster_id:state.userId,first:1});
  if (revision !== state.pollRevision || state.pollBusy || state.closed || state.authFailed) return;
  if (!Array.isArray(result?.data)) throw new WorkspaceError(502,'Twitch did not return its channel polls.');
  const row = result.data[0];
  if (row?.broadcaster_id === state.userId && ['MODERATED','INVALID'].includes(row.status)) reportPoll(state,ctx,null);
  else if (row?.broadcaster_id === state.userId && typeof row.id === 'string') {
    const previous = state.poll?.id === row.id ? state.poll : null;
    reportPoll(state,ctx,twitchPoll(row,previous));
  } else if (state.poll?.open) reportPoll(state,ctx,{...state.poll,open:false,final:false});
}

async function pollAction(state, action, params, ctx) {
  if (state.pollBusy) throw new WorkspaceError(409,'Wait for the current Twitch poll change to finish.');
  state.pollBusy = true;
  try {
    return await changePoll(state, action, params, ctx);
  } finally {
    state.pollBusy = false;
    state.pollRevision++;
  }
}

async function changePoll(state, action, params, ctx) {
  if (action === 'poll.close') {
    const id = providerId(params.id || state.poll?.id, 'active Twitch poll');
    if (state.poll && (state.poll.id !== id || !state.poll.open)) throw new WorkspaceError(409,'Choose the current Twitch poll.');
    const result = await request(state, ctx, 'polls', undefined, 'PATCH',
      {broadcaster_id: state.userId, id, status: 'TERMINATED'});
    requirePollConnection(state);
    const row = result?.data?.find(item => item.id === id && item.broadcaster_id === state.userId);
    if (!row || row.status !== 'TERMINATED') throw new WorkspaceError(502,'Twitch did not confirm the poll ended.');
    const poll = reportPoll(state,ctx,twitchPoll(row,state.poll));
    return {message: 'Twitch poll closed.', id,poll};
  }
  if (state.poll?.open && (!state.poll.endsAt || state.poll.endsAt > clock(ctx))) {
    throw new WorkspaceError(409,'End the current Twitch poll before opening a new one.');
  }
  const title = text(params.question, 'a poll question', 60);
  const answers = choices(params.options, 5, 25);
  const duration = integer(params.seconds ?? 120, 'poll duration in seconds', 15, 1800);
  const result = await request(state, ctx, 'polls', undefined, 'POST', {
    broadcaster_id: state.userId, title, choices: answers.map(answer => ({title: answer})), duration,
  });
  requirePollConnection(state);
  const row = result?.data?.find(item => item.broadcaster_id === state.userId && item.status === 'ACTIVE');
  if (!row?.id) throw new WorkspaceError(502,'Twitch did not confirm the poll started.');
  const poll = reportPoll(state,ctx,twitchPoll(row,null,{...params,endsAt:clock(ctx)+duration*1000}));
  return {message: 'Twitch poll started.', id: row.id,poll};
}

async function schedule(state, params, ctx) {
  const channel = {broadcaster_id: state.userId};
  const reference = params.reference === undefined || params.reference === null || params.reference === ''
    ? null : providerId(params.reference, 'Twitch schedule segment');
  if (!reference && !state.affiliated) {
    throw new WorkspaceError(403,'Twitch allows one-time schedule entries for Affiliates and Partners. Link an existing segment instead.');
  }
  const result = reference
    ? await request(state, ctx, 'schedule', {...channel, id: reference})
    : await request(state, ctx, 'schedule/segment', channel, 'POST', {
        start_time: futureTime(params.at, ctx), timezone: 'Etc/UTC', title: text(params.title, 'a broadcast title', 140),
        is_recurring: false, duration: integer(params.minutes ?? (params.seconds === undefined ? 60 : params.seconds / 60),
          'broadcast duration in minutes', 30, 1380),
      });
  const row = result?.data?.broadcaster_id === state.userId
    && result.data.segments?.find(segment => typeof segment.id === 'string' && (!reference || segment.id === reference));
  if (!row || row.canceled_until) throw new WorkspaceError(reference ? 404 : 502,
    'Twitch did not confirm an available schedule segment on this channel.');
  return {message: reference ? 'Linked the Twitch schedule segment.' : 'Added the broadcast to the Twitch schedule.',
    id:row.id, editable:reference ? row.is_recurring === false && Date.parse(row.start_time) > clock(ctx) : true};
}

async function changeSchedule(state, action, params, ctx) {
  const reference = providerId(params.reference,'Twitch schedule segment');
  const query = {broadcaster_id:state.userId,id:reference};
  const owned = await request(state,ctx,'schedule',query);
  const row = owned?.data?.broadcaster_id === state.userId && owned.data.segments?.find(item => item.id === reference);
  if (!row) throw new WorkspaceError(404,'Choose a scheduled event on this Twitch channel.');
  if (row.is_recurring !== false || !(Date.parse(row.start_time) > clock(ctx))) {
    throw new WorkspaceError(409,'Only upcoming one-time events can be changed here. Manage recurring events in Twitch.');
  }
  const cancelling = action === 'schedule.cancel';
  if (row.canceled_until) {
    if (cancelling) return {id:reference,message:'The Twitch event was already cancelled.'};
    throw new WorkspaceError(409,'This Twitch event is already cancelled.');
  }
  if (cancelling) {
    await request(state,ctx,'schedule/segment',query,'DELETE');
    return {id:reference,message:'Cancelled and removed the one-time Twitch event.'};
  }
  const duration = params.seconds === undefined ? undefined : integer(params.seconds / 60,'broadcast duration in minutes',30,1380);
  const body = {start_time:futureTime(params.at,ctx),title:text(params.title,'a broadcast title',140),timezone:'Etc/UTC',
    ...(duration === undefined ? {} : {duration})};
  const result = await request(state,ctx,'schedule/segment',query,'PATCH',body);
  const updated = result?.data?.broadcaster_id === state.userId && result.data.segments?.find(item => item.id === reference);
  if (!updated || updated.title !== body.title || Date.parse(updated.start_time) !== Date.parse(body.start_time) ||
      (duration !== undefined && Date.parse(updated.end_time) - Date.parse(updated.start_time) !== duration * minute)) {
    throw new WorkspaceError(502,'Twitch did not confirm this change. Check the event on Twitch before retrying.');
  }
  return {id:reference,message:'Updated the Twitch event.'};
}

export const twitch = {
  label: 'Twitch',
  pollSettings,
  eventReference:value => providerId(value,'Twitch schedule segment'),
  fields: [{id: 'token', label: 'Broadcaster OAuth access token', type: 'password', required: true,
    placeholder: 'Game passwords need user:manage:whispers'}],
  async connect(fields, ctx) {
    const token = accessToken(fields?.token);
    const identity = await validateToken(token, ctx);
    if (typeof identity?.client_id !== 'string' || !identity.client_id
        || typeof identity.login !== 'string' || !identity.login || !Array.isArray(identity.scopes)) {
      throw new WorkspaceError(401,'Use a Twitch user token authorized by the broadcaster.');
    }
    const userId = twitchId(identity.user_id, 'Twitch broadcaster');
    const state = {token, userId, clientId: identity.client_id, validatedAt: clock(ctx), retryCount: 0,
      whispers:identity.scopes.includes(whisperScope),
      seen:new Map(),live:null,closed:false,nextStatus:0,nextPoll:0,pollRevision:0,readPoll:canReadPoll(identity.scopes)};
    const details = await request(state, ctx, 'users', {id: userId});
    const user = details?.data?.find(row => row.id === userId);
    if (!user || typeof user.display_name !== 'string') throw new WorkspaceError(502,'Twitch did not verify the broadcaster account.');
    state.affiliated = user.broadcaster_type === 'affiliate' || user.broadcaster_type === 'partner';
    state.destination = {id: userId, name: `${user.display_name} on Twitch`};
    state.capabilities = allowed(state, identity.scopes);
    const session = state.session = {label:user.display_name, capabilities:state.capabilities};
    sessions.set(session, state);
    const abort = () => stop(state);
    ctx.signal?.addEventListener('abort', abort, {once: true});
    state.removeAbort = () => ctx.signal?.removeEventListener('abort', abort);
    if (ctx.signal?.aborted) { stop(state); throw new WorkspaceError(409,'The Twitch connection was closed.'); }
    if (identity.scopes.includes(readChat)) {
      chatHealth(state, ctx, 'reconnecting', 'Connecting to Twitch chat.');
      openSocket(state, ctx, socketUrl);
    } else chatHealth(state, ctx, 'ready', 'Twitch account verified. The token does not include chat reading.');
    return session;
  },
  async poll(session, ctx) {
    const state = sessions.get(session);
    if (!state || state.closed || state.authFailed || ctx.signal?.aborted) return false;
    const now = clock(ctx);
    if (now - state.validatedAt >= 60 * minute) {
      try {
        const info = await validateToken(state.token, ctx);
        if (info.user_id !== state.userId || info.client_id !== state.clientId) {
          throw Object.assign(new Error('Twitch identity changed.'), {status: 401});
        }
        const scopes = Array.isArray(info.scopes) ? info.scopes : [];
        session.capabilities = state.capabilities = allowed(state, scopes);
        state.whispers = scopes.includes(whisperScope);
        state.readPoll = canReadPoll(scopes);
        if (!state.readPoll && state.poll?.open) reportPoll(state,ctx,null);
        if (!scopes.includes(readChat)) {
          stopChat(state);
          chatHealth(state, ctx, 'ready', 'Twitch account verified. The token does not include chat reading.');
        } else if (state.healthStatus) health(state, ctx, state.healthStatus, state.healthMessage);
        state.validatedAt = now;
      } catch (error) {
        if (error.status !== 401) throw error;
        invalidate(state, session, ctx);
        return false;
      }
    }
    if (now >= state.nextStatus) {
      state.nextStatus = now + minute;
      try {
        await checkBroadcast(state, ctx);
      } catch (error) {
        if (error.status !== 401) throw error;
        return false;
      }
    }
    if (state.readPoll && now >= state.nextPoll) {
      state.nextPoll = now+15000;
      try {
        await refreshPoll(state,ctx);
        if (state.poll?.open) state.nextPoll = now+5000;
      } catch (error) {
        if (error.status === 401) return false;
        if (error.status === 403) {
          state.readPoll = false;
          if (state.poll?.open) reportPoll(state,ctx,null);
        } else if (error.status === 429) state.nextPoll = now+minute;
        else throw error;
      }
    }
    return Math.max(1000, Math.min(state.nextStatus - now, 60 * minute - (now - state.validatedAt),
      state.readPoll ? state.nextPoll-now : Infinity));
  },
  // Private game credentials never go through chat actions or their receipts.
  canWhisper,
  async whisper(session, authorId, value, ctx) {
    if (!canWhisper(session) || ctx.signal?.aborted) throw new WorkspaceError(409,'Twitch whispers are unavailable.');
    const state = sessions.get(session);
    const recipient = twitchId(authorId,'Twitch viewer');
    if (recipient === state.userId || recipient.startsWith('0')) throw new WorkspaceError(422,'Choose another Twitch viewer.');
    const message = text(value,'a private game message',500);
    try {
      // Twitch can silently drop an accepted whisper. Never retry via public chat.
      await helixRequest(state,ctx,'whispers',{from_user_id:state.userId,to_user_id:recipient},'POST',{message},204);
    } catch (error) {
      // A whisper 401 can mean an unverified phone. Keep other features connected.
      if (error?.status === 401) state.whispers = false;
      const status = [400,401,403,404,409,429,503].includes(error?.status) ? error.status : 502;
      throw new WorkspaceError(status,'Twitch did not confirm the private message.');
    }
    if (!canWhisper(session) || ctx.signal?.aborted) throw new WorkspaceError(409,'Twitch whispers are unavailable.');
  },
  async execute(session, action, params = {}, ctx) {
    const state = sessions.get(session);
    if (!state || state.closed || state.authFailed || ctx.signal?.aborted) throw new WorkspaceError(409,'Connect Twitch first.');
    scopedAction(session, action === 'schedule' && params.reference ? 'schedule.link' : action);
    if (params.channelId && params.channelId !== state.userId) throw new WorkspaceError(409,'This action belongs to a different Twitch channel.');
    if(twitchDeskActions.includes(action)){
      if(state.deskBusy)throw new WorkspaceError(409,'Wait for the current Twitch channel action to complete.');
      state.deskBusy=true;
      try{
        return await executeTwitchDesk(action,params,state,(...args)=>request(state,ctx,...args));
      }finally{state.deskBusy=false}
    }
    switch (action) {
      case 'status':
        return checkBroadcast(state, ctx);
      case 'reply':
      case 'pin': {
        const pin = action === 'pin';
        if (pin && params.id != null) throw new WorkspaceError(422,'Write a new message to pin in Twitch chat.');
        const parent = params.id == null ? null : providerId(params.id, 'Twitch message');
        const message = text(params.text, 'a chat message', 500);
        const shared = await request(state, ctx, 'shared_chat/session', {broadcaster_id: state.userId});
        if (!Array.isArray(shared?.data)) throw new WorkspaceError(502,'Twitch did not confirm whether this chat is shared.');
        if (shared.data.length > 0) {
          if (pin) throw new WorkspaceError(409,'Pin this message in Twitch while Shared Chat is active.');
          throw new WorkspaceError(409,'Reply in Twitch while Shared Chat is active.');
        }
        const result = await request(state, ctx, 'chat/messages', undefined, 'POST', {
          broadcaster_id: state.userId, sender_id: state.userId, message,
          ...(parent ? {reply_parent_message_id: parent} : {}),...(pin ? {pin:true} : {}),
        });
        if (result?.data?.[0]?.is_sent !== true) throw new WorkspaceError(409,'Twitch did not send the chat message. Check the chat restrictions.');
        return {message:pin ? 'Posted and pinned for 20 minutes on Twitch.' : 'Sent to Twitch chat.', id:result.data[0].message_id};
      }
      case 'delete': {
        const id = providerId(params.id, 'Twitch message');
        await request(state, ctx, 'moderation/chat', {...channelParams(state), message_id: id}, 'DELETE');
        return {message: 'Twitch chat message removed.', id};
      }
      case 'timeout':
      case 'ban': {
        const authorId = twitchId(params.authorId, 'Twitch viewer');
        if (authorId === state.userId) throw new WorkspaceError(422,'Choose a viewer other than the broadcaster.');
        const duration = action === 'timeout' ? integer(params.seconds ?? 300, 'timeout duration in seconds', 1, 1209600) : null;
        const result = await request(state, ctx, 'moderation/bans', channelParams(state), 'POST',
          {data: {user_id: authorId, ...(duration === null ? {} : {duration})}});
        if (!result?.data?.some(row => row.user_id === authorId && row.broadcaster_id === state.userId)) {
          throw new WorkspaceError(502,'Twitch did not confirm the moderation action. Check Twitch before retrying.');
        }
        return {message: action === 'timeout' ? 'Twitch viewer timed out.' : 'Twitch viewer banned.'};
      }
      case 'poll':
      case 'poll.close':
        return pollAction(state, action, params, ctx);
      case 'schedule':
      case 'schedule.link':
        if (action === 'schedule.link' && !params.reference) throw new WorkspaceError(422,'Choose an existing Twitch schedule segment.');
        return schedule(state, params, ctx);
      case 'schedule.update':
      case 'schedule.cancel':
        return changeSchedule(state,action,params,ctx);
      default:
        throw new WorkspaceError(422,'This Twitch action is unavailable.');
    }
  },
  close(session) {
    const state = sessions.get(session);
    if (state) stop(state);
    sessions.delete(session);
  },
};
