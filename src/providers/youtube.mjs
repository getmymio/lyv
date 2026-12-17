import {accessToken, choices, clock, endpoint, futureTime, health, integer, providerId, receivedAt, remember,
  scopedAction, text} from './twitch-youtube-utils.mjs';
import {WorkspaceError} from '../store.mjs';

const api = 'https://youtube.googleapis.com/youtube/v3/';
const liveParts = 'id,snippet,status';
const chatParts = 'id,snippet,authorDetails';
const sessions = new WeakMap();
const discoveryInterval = 60000;
const liveStates = new Set(['live', 'liveStarting', 'testing', 'testStarting']);
const finishedStates = new Set(['complete', 'revoked']);
const upcomingStates = new Set(['created','ready']);
const pollSettings = {question:100,options:4,option:35};
const accessReasons = new Set(['insufficientPermissions', 'forbidden', 'liveStreamingNotEnabled']);
const writeScopes = new Set(['https://www.googleapis.com/auth/youtube','https://www.googleapis.com/auth/youtube.force-ssl']);
const schedulePermissions = ['schedule','schedule.update','schedule.cancel'];
const chatPermissions = ['reply','delete','timeout','ban','poll'];

function report(state, ctx, status, message) {
  const hint = ' Write permission could not be verified. YouTube is connected in read-only mode.';
  health(state,ctx,status,state.scopeMissing && !message.endsWith(hint) ? message+hint : message);
}

function request(state, ctx, path, query, method = 'GET', body) {
  return ctx.request(endpoint(api, path, query), {method, headers: {Authorization: `Bearer ${state.token}`},
    ...(body === undefined ? {} : {body}), signal: ctx.signal});
}

function stop(state) {
  state.closed = true;
  state.token = '';
  state.seen.clear();
  state.removeAbort?.();
}

function invalidate(state, session, ctx) {
  state.live = null;
  state.token = '';
  chatFor(state,null,ctx);
  session.capabilities = state.capabilities = [];
  health(state, ctx, 'offline', 'YouTube authorization expired or was revoked. Connect again with a fresh token.');
}

function verifyChannelId(value, label) {
  const id = providerId(value, label);
  if (!/^UC[A-Za-z0-9_-]{6,64}$/.test(id)) throw new WorkspaceError(422,`Choose a valid ${label}.`);
  return id;
}

function verifyEventId(value) {
  const id = providerId(value, 'YouTube broadcast');
  if (!/^[A-Za-z0-9_-]{1,80}$/.test(id)) throw new WorkspaceError(422,'Enter a YouTube broadcast ID.');
  return id;
}

async function ownedBroadcasts(state, ctx, id) {
  const options = id ? {id} : {broadcastStatus: 'active', broadcastType: 'all', maxResults: 50};
  const result = await request(state, ctx, 'liveBroadcasts', {part: liveParts, ...options});
  if (!Array.isArray(result?.items)) throw new WorkspaceError(502,'YouTube did not report its live broadcasts.');
  return result.items.filter(item => item?.snippet?.channelId === state.ownerId && typeof item.id === 'string');
}

function setChatReady(state, ready) {
  state.chatReady = ready;
  state.session.capabilities = state.capabilities = ['status','schedule.link',
    ...(state.manage ? schedulePermissions : []),...(state.manage && ready ? chatPermissions : [])];
}

function chatFor(state, row, ctx) {
  const chatId = typeof row?.snippet?.liveChatId === 'string' && !finishedStates.has(row.status?.lifeCycleStatus)
    ? row.snippet.liveChatId : null;
  if (chatId === state.chatId) return false;
  if (state.chatId) {
    ctx.emit({type:'moderation',channelId:state.chatId,all:true,cleanup:true});
    publishPoll(state,ctx,null);
  }
  state.chatId = chatId;
  state.chatRevision++;
  state.chatOpenedAt = clock(ctx);
  setChatReady(state,false);
  state.pageToken = null;
  state.seen.clear();
  state.closedPolls.clear();
  return true;
}

function discover(state, ctx) {
  if (state.discovering) return state.discovering;
  state.discovering = discoverBroadcast(state,ctx).finally(() => { state.discovering = null; });
  return state.discovering;
}

async function discoverBroadcast(state, ctx) {
  const broadcasts = await ownedBroadcasts(state, ctx, state.reference);
  if (state.closed || !state.token) return;
  const live = broadcasts.filter(item => liveStates.has(item.status?.lifeCycleStatus));
  const selected = state.reference ? broadcasts[0] : live.length === 1 ? live[0] : null;
  state.live = broadcasts.some(item => item.status?.lifeCycleStatus === 'live');
  state.broadcast = selected ?? null;
  const changedChat = chatFor(state, selected, ctx);
  if (state.reference && !selected) {
    report(state, ctx, 'offline', 'The selected YouTube broadcast is unavailable on this account.');
  } else if (live.length > 1 && !state.reference) {
    report(state, ctx, 'offline', 'Several YouTube broadcasts are active. Connect with a specific broadcast ID.');
  } else if (!state.chatId) {
    report(state, ctx, 'offline', 'YouTube is connected. Waiting for a broadcast with live chat.');
  } else if (changedChat) report(state, ctx, 'reconnecting', 'YouTube broadcast found. Checking live chat.');
  else if (state.healthStatus) health(state, ctx, state.healthStatus, state.healthMessage);
}

function deliver(state, ctx, item, readPollUpdates) {
  const snippet = item?.snippet;
  const author = item?.authorDetails;
  if (snippet?.liveChatId !== state.chatId || typeof item.id !== 'string') return;
  const at = receivedAt(snippet.publishedAt,ctx);
  const id = {
    tombstone:item.id, messageDeletedEvent:snippet.messageDeletedDetails?.deletedMessageId,
    messageRetractedEvent:snippet.messageRetractedDetails?.retractedMessageId,
  }[snippet.type];
  if (typeof id === 'string') {
    state.seen.delete(id);
    ctx.emit({type:'moderation',id,channelId:state.chatId,at});
    return;
  }
  if (snippet.type === 'userBannedEvent' && typeof snippet.userBannedDetails?.bannedUserDetails?.channelId === 'string') {
    ctx.emit({type:'moderation',authorId:snippet.userBannedDetails.bannedUserDetails.channelId,channelId:state.chatId,at});
    return;
  }
  if (snippet.type === 'pollEvent') {
    const poll = readPollUpdates ? youtubePoll(item,state.poll?.id === item.id ? state.poll : null) : null;
    if (poll) publishPoll(state,ctx,poll,!poll.open);
    return;
  }
  if (snippet.type !== 'textMessageEvent' || typeof author?.channelId !== 'string' || typeof author.displayName !== 'string'
      || typeof snippet.textMessageDetails?.messageText !== 'string') return;
  const message = snippet.textMessageDetails.messageText;
  if (!message.trim()) return;
  if (!remember(state.seen, item.id, {authorId: author.channelId, name: author.displayName})) return;
  ctx.emit({type: 'message', id: item.id, channelId: state.chatId, authorId: author.channelId,
    name: author.displayName, text: message, at, ...(at < state.chatOpenedAt ? {replayed:true} : {})});
}

function staleChat(state, ctx) {
  chatFor(state, null, ctx);
  state.broadcast = null;
  state.live = false;
  report(state, ctx, 'offline', 'The YouTube chat ended. Waiting for a broadcast with live chat.');
  return discoveryInterval;
}

async function fetchChat(state, ctx) {
  const chatId = state.chatId;
  const chatRevision = state.chatRevision;
  const pollRevision = state.pollRevision;
  const response = await request(state, ctx, 'liveChat/messages', {
    part: chatParts, liveChatId: chatId, pageToken: state.pageToken, maxResults: 200,
  });
  if (state.closed || !state.token) return false;
  if (state.chatRevision !== chatRevision) return 2000;
  if (!Array.isArray(response?.items)) throw new WorkspaceError(502,'YouTube did not return live chat messages.');
  const readPollUpdates = pollRevision === state.pollRevision && !state.pollBusy;
  for (const item of response.items) deliver(state, ctx, item, readPollUpdates);
  if (response.offlineAt || response.items.some(item => item?.snippet?.type === 'chatEndedEvent')) return staleChat(state, ctx);
  state.pageToken = typeof response.nextPageToken === 'string' ? response.nextPageToken : state.pageToken;
  if (readPollUpdates) {
    const poll = youtubePoll(response.activePollItem);
    if (poll?.open) publishPoll(state,ctx,poll);
    else if (state.poll?.open && clock(ctx) >= state.pollSeenAt + 10000) {
      publishPoll(state,ctx,{...state.poll,open:false,final:false});
    }
  }
  setChatReady(state,true);
  report(state, ctx, 'ready', 'YouTube chat connected.');
  const delay = response.pollingIntervalMillis;
  return Number.isSafeInteger(delay) && delay >= 1 ? Math.max(2000, delay) : 10000;
}

async function pollOnce(state, session, ctx) {
  try {
    const now = clock(ctx);
    if (now >= state.nextDiscovery) {
      state.nextDiscovery = now + discoveryInterval;
      await discover(state, ctx);
    }
    if (state.closed || !state.token || ctx.signal?.aborted) return false;
    if (!state.chatId) return discoveryInterval;
    return await fetchChat(state, ctx);
  } catch (error) {
    if (state.closed || !state.token || ctx.signal?.aborted) return false;
    const reason = error.reason ?? error.code;
    if (error.status === 401) {
      invalidate(state, session, ctx);
      return false;
    }
    if (reason === 'liveChatEnded' || reason === 'liveChatNotFound' || reason === 'liveChatDisabled') {
      return staleChat(state, ctx);
    }
    if (reason === 'quotaExceeded' || reason === 'dailyLimitExceeded') {
      setChatReady(state,false);
      report(state, ctx, 'offline', 'The YouTube API quota is exhausted. Polling is paused for five minutes.');
      return 5 * discoveryInterval;
    }
    if (reason === 'invalidPageToken' && state.pageToken) state.pageToken = null;
    if (error.status === 403 && accessReasons.has(reason)) {
      setChatReady(state,false);
      report(state, ctx, 'offline', 'YouTube did not grant access to this broadcast’s chat.');
      return discoveryInterval;
    }
    setChatReady(state,false);
    report(state, ctx, 'reconnecting', 'Waiting to retry the YouTube chat connection.');
    return error.status === 429 || reason === 'rateLimitExceeded' ? discoveryInterval : 15000;
  }
}

function requireChat(state, params) {
  if (!state.chatId || !state.chatReady) throw new WorkspaceError(409,'Choose a YouTube broadcast with active chat first.');
  if (params.channelId && params.channelId !== state.chatId) {
    throw new WorkspaceError(409,'This action belongs to a different YouTube live chat.');
  }
}

function chatMessage(state, value) {
  const id = providerId(value, 'YouTube message');
  const row = state.seen.get(id);
  if (!row) throw new WorkspaceError(422,'Choose a recent message from the connected YouTube chat.');
  return {id, ...row};
}

async function sendChat(state, action, params, ctx) {
  requireChat(state, params);
  if (action === 'reply') {
    const prefix = params.id == null ? '' : '@' + chatMessage(state, params.id).name.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() + ' ';
    const messageText = text(prefix + text(params.text, 'a chat message', 200), 'a chat message including its mention', 200);
    const result = await request(state, ctx, 'liveChat/messages', {part: 'snippet'}, 'POST',
      {snippet: {liveChatId: state.chatId, type: 'textMessageEvent', textMessageDetails: {messageText}}});
    if (!result?.id) throw new WorkspaceError(502,'YouTube did not confirm the chat message was sent.');
    return {message: prefix ? 'Sent to YouTube chat with a plain-text mention.' : 'Sent to YouTube chat.', id: result.id};
  }
  if (action === 'delete') {
    const {id} = chatMessage(state, params.id);
    await request(state, ctx, 'liveChat/messages', {id}, 'DELETE');
    return {message: 'YouTube chat message removed.', id};
  }
  const authorId = verifyChannelId(params.authorId, 'YouTube viewer');
  if (authorId === state.ownerId) throw new WorkspaceError(422,'Choose a viewer other than the channel owner.');
  if (params.id != null && chatMessage(state, params.id).authorId !== authorId) {
    throw new WorkspaceError(422,'Choose the viewer who sent the selected YouTube message.');
  }
  const timeout = action === 'timeout';
  const banDurationSeconds = timeout ? integer(params.seconds ?? 300, 'timeout duration in seconds', 1, 86400) : null;
  const result = await request(state, ctx, 'liveChat/bans', {part: 'snippet'}, 'POST', {
    snippet: {liveChatId: state.chatId, type: timeout ? 'temporary' : 'permanent', bannedUserDetails: {channelId: authorId},
      ...(timeout ? {banDurationSeconds} : {})},
  });
  if (!result?.id) throw new WorkspaceError(502,'YouTube did not confirm the moderation action. Check YouTube before retrying.');
  return {message: timeout ? 'YouTube viewer timed out.' : 'YouTube viewer banned.', id: result.id};
}

function youtubePoll(item, fallback) {
  const info = item?.snippet?.pollDetails;
  if (typeof item?.id !== 'string' || !['active','closed'].includes(info?.status)) return null;
  const question = info.metadata?.questionText ?? fallback?.question;
  const rows = info.metadata?.options ?? fallback?.options;
  if (!Array.isArray(rows)) return null;
  const options = rows.map((option,index) => {
    if (option == null || typeof option !== 'object') return {id:String(index)};
    const tally = option.tally ?? option.votes;
    return {id:String(index),label:option.optionText ?? option.label,
      votes:typeof tally === 'string' && /^\d+$/.test(tally) ? Number(tally) : tally};
  });
  return question && options.length >= 2 && options.every(option => typeof option.label === 'string') ? {id:item.id,question,options,open:info.status === 'active',
    final:info.status === 'closed' && options.every(option => Number.isSafeInteger(option.votes))} : null;
}

function publishPoll(state, ctx, poll, confirmedClose = false) {
  if (poll?.open && state.closedPolls.has(poll.id)) return state.poll;
  if (confirmedClose) remember(state.closedPolls,poll.id,true,32);
  state.poll = poll;
  if (poll?.open) state.pollSeenAt = clock(ctx);
  ctx.emit({type:'poll',poll});
  return poll;
}

async function pollAction(state, action, params, ctx) {
  requireChat(state, params);
  if (state.pollBusy) throw new WorkspaceError(409,'Wait for the current YouTube poll change to finish.');
  state.pollBusy = true;
  const chatRevision = state.chatRevision;
  try {
    return await changePoll(state, action, params, ctx, chatRevision);
  } finally {
    state.pollBusy = false;
    state.pollRevision++;
  }
}

async function changePoll(state, action, params, ctx, chatRevision) {
  const confirmChat = () => {
    if (state.closed || !state.token || state.chatRevision !== chatRevision) {
      throw new WorkspaceError(409,'The YouTube chat changed. Check the original broadcast for the poll.');
    }
  };
  if (action === 'poll.close') {
    const id = providerId(params.id || state.poll?.id, 'active YouTube poll');
    if (state.poll?.id !== id || !state.poll.open) throw new WorkspaceError(409,'Choose the active poll from this YouTube chat.');
    const response = await request(state, ctx, 'liveChat/messages/transition', {id, status: 'closed', part: 'snippet'}, 'POST');
    confirmChat();
    if (response?.id !== id || response?.snippet?.pollDetails?.status !== 'closed') {
      throw new WorkspaceError(502,'YouTube did not confirm the poll ended.');
    }
    const poll = youtubePoll(response,state.poll);
    if (!poll) throw new WorkspaceError(502,'YouTube did not return the closed poll. Check it on the platform.');
    publishPoll(state,ctx,poll,true);
    return {message: 'YouTube poll closed.', id,poll};
  }
  if (state.poll?.open) throw new WorkspaceError(409,'Close the active YouTube poll before starting another.');
  const questionText = text(params.question, 'a poll question', 100);
  const options = choices(params.options, 4, 35).map(optionText => ({optionText}));
  const response = await request(state, ctx, 'liveChat/messages', {part: 'snippet'}, 'POST',
    {snippet: {liveChatId: state.chatId, type: 'pollEvent', pollDetails: {metadata: {questionText, options}}}});
  confirmChat();
  if (!response?.id || response?.snippet?.pollDetails?.status !== 'active') {
    throw new WorkspaceError(502,'YouTube did not confirm the poll started.');
  }
  const poll = youtubePoll(response,{question:questionText,options});
  if (!poll) throw new WorkspaceError(502,'YouTube did not return the new poll. Check it on the platform.');
  publishPoll(state,ctx,poll);
  return {message: 'YouTube poll started. Close it manually when voting ends.', id: response.id,poll};
}

async function schedule(state, params, ctx) {
  const reference = params.reference === undefined || params.reference === null || params.reference === ''
    ? null : verifyEventId(params.reference);
  if (reference) {
    const owned = await ownedBroadcasts(state, ctx, reference);
    const row = owned.find(item => item.id === reference && !finishedStates.has(item.status?.lifeCycleStatus));
    if (!row) throw new WorkspaceError(404,'YouTube did not find an available broadcast owned by this account.');
    return {message: 'Linked the existing YouTube broadcast.', id:row.id,editable:canChangeEvent(row,ctx)};
  }
  if (!state.manage) throw new WorkspaceError(403,'Connect with a YouTube write-scoped token to create a broadcast.');
  const dates = scheduleDates(params,ctx);
  const row = await request(state, ctx, 'liveBroadcasts', {part: liveParts + ',contentDetails'}, 'POST', {
    snippet: {title: text(params.title, 'a broadcast title', 100),...dates},
    status: {privacyStatus: 'private'},
    contentDetails: {enableAutoStart: false, enableAutoStop: false},
  });
  if (!row?.id || row.snippet?.channelId !== state.ownerId || row.status?.privacyStatus !== 'private' ||
      (dates.scheduledEndTime && Date.parse(row.snippet.scheduledEndTime) !== Date.parse(dates.scheduledEndTime))) {
    throw new WorkspaceError(502,'YouTube did not confirm a private broadcast on this account. Check YouTube Studio before retrying.');
  }
  return {message: 'Private YouTube broadcast created. Finish its settings in YouTube Studio.', id: row.id};
}

function scheduleDates(params,ctx) {
  const scheduledStartTime = futureTime(params.at,ctx);
  if (params.seconds === undefined) return {scheduledStartTime};
  const seconds = integer(params.seconds,'broadcast duration in seconds',60,86400);
  const end = new Date(Date.parse(scheduledStartTime) + seconds * 1000);
  if (!Number.isFinite(end.getTime())) throw new WorkspaceError(422,'Choose a broadcast end time within the calendar.');
  return {scheduledStartTime,scheduledEndTime:end.toISOString()};
}

function canChangeEvent(row, ctx) {
  return upcomingStates.has(row.status?.lifeCycleStatus) && row.snippet?.isDefaultBroadcast !== true &&
    !row.snippet?.actualStartTime && Date.parse(row.snippet?.scheduledStartTime) > clock(ctx);
}

async function changeSchedule(state, action, params, ctx) {
  const id = verifyEventId(params.reference);
  const owned = await ownedBroadcasts(state,ctx,id);
  const row = owned.find(item => item.id === id);
  if (!row) throw new WorkspaceError(404,'Choose an existing scheduled broadcast owned by this YouTube channel.');
  if (!canChangeEvent(row,ctx)) throw new WorkspaceError(409,'Only upcoming scheduled broadcasts can be changed here.');
  if (action === 'schedule.cancel') {
    await request(state,ctx,'liveBroadcasts',{id},'DELETE');
    return {id,message:'Cancelled and deleted the scheduled YouTube broadcast.'};
  }
  const dates = scheduleDates(params,ctx);
  if (!dates.scheduledEndTime && row.snippet.scheduledEndTime &&
      Date.parse(row.snippet.scheduledEndTime) <= Date.parse(dates.scheduledStartTime)) {
    throw new WorkspaceError(422,'The new start follows the existing end time. Change both in YouTube Studio.');
  }
  const title = text(params.title,'a broadcast title',100);
  const updated = await request(state,ctx,'liveBroadcasts',{part:'snippet'},'PUT',{id,snippet:{title,...dates}});
  if (updated?.id !== id || updated.snippet?.channelId !== state.ownerId || updated.snippet?.title !== title ||
      Date.parse(updated.snippet?.scheduledStartTime) !== Date.parse(dates.scheduledStartTime) ||
      (dates.scheduledEndTime && Date.parse(updated.snippet?.scheduledEndTime) !== Date.parse(dates.scheduledEndTime))) {
    throw new WorkspaceError(502,'YouTube did not confirm this change. Check YouTube Studio before retrying.');
  }
  return {id,message:'Updated the scheduled YouTube broadcast.'};
}

async function checkWriteScope(token, ctx) {
  try {
    const info = await ctx.request('https://oauth2.googleapis.com/tokeninfo',{method:'POST',signal:ctx.signal,
      headers:{Authorization:`Bearer ${token}`,'Content-Type':'application/x-www-form-urlencoded'}});
    return typeof info?.scope === 'string' && info.scope.split(/\s+/).some(scope => writeScopes.has(scope));
  } catch (error) {
    if (ctx.signal?.aborted) throw error;
    return false;
  }
}

export const youtube = {
  label: 'YouTube',
  pollSettings,
  messageLimit:200,
  eventReference:verifyEventId,
  fields: [
    {id: 'token', label: 'Channel OAuth access token', type: 'password', required: true},
    {id: 'eventId', label: 'Broadcast ID (optional)', type: 'text'},
    {id:'access',label:'Permissions',options:[{value:'read',label:'Read only'},
      {value:'manage',label:'Manage broadcast and live chat (write-scoped token)'}]},
  ],
  async connect(fields, ctx) {
    const token = accessToken(fields?.token);
    const access = typeof fields?.access === 'string' ? fields.access.trim().toLowerCase() : '';
    if (access && access !== 'read' && access !== 'manage') throw new WorkspaceError(422,'Choose read or manage access.');
    const state = {token, manage:false, reference:fields?.eventId?.trim() ? verifyEventId(fields.eventId.trim()) : null,
      closed:false, live:null, nextPoll:0, nextDiscovery:0, chatId:null, chatRevision:0, pollRevision:0,
      seen:new Map(),closedPolls:new Map()};
    const channels = await request(state, ctx, 'channels', {part: 'id,snippet', mine: true});
    if (!Array.isArray(channels?.items) || channels.items.length !== 1) {
      throw new WorkspaceError(403,'Authorize the token for exactly one YouTube channel.');
    }
    const channel = channels.items[0];
    state.ownerId = verifyChannelId(channel.id, 'YouTube channel');
    const label = typeof channel.snippet?.title === 'string' ? channel.snippet.title : 'YouTube channel';
    state.destination = {id: state.ownerId, name: `${label} on YouTube`};
    state.manage = access === 'manage' && await checkWriteScope(token,ctx);
    state.scopeMissing = access === 'manage' && !state.manage;
    const session = state.session = {label};
    setChatReady(state,false);
    if (state.reference) {
      const owned = await ownedBroadcasts(state, ctx, state.reference);
      const row = owned.find(item => item.id === state.reference && !finishedStates.has(item.status?.lifeCycleStatus));
      if (!row) throw new WorkspaceError(404,'Enter an available YouTube broadcast owned by this account.');
      state.broadcast = row;
      state.live = row.status?.lifeCycleStatus === 'live';
      chatFor(state,row,ctx);
      state.nextDiscovery = clock(ctx) + discoveryInterval;
    }
    if (ctx.signal?.aborted) { stop(state); throw new WorkspaceError(409,'The YouTube connection was closed.'); }
    sessions.set(session, state);
    const abort = () => stop(state);
    ctx.signal?.addEventListener('abort', abort, {once: true});
    state.removeAbort = () => ctx.signal?.removeEventListener('abort', abort);
    report(state,ctx,'reconnecting','YouTube channel verified. Checking live chat.');
    return session;
  },
  async poll(session, ctx) {
    const state = sessions.get(session);
    if (!state?.token || state.closed || ctx.signal?.aborted) return false;
    if (state.polling) return state.polling;
    const now = clock(ctx);
    if (now < state.nextPoll) return state.nextPoll - now;
    state.polling = pollOnce(state, session, ctx).then(delay => {
      if (delay !== false) state.nextPoll = clock(ctx) + delay;
      return delay;
    }).finally(() => { state.polling = null; });
    return state.polling;
  },
  async execute(session, action, params = {}, ctx) {
    const state = sessions.get(session);
    if (!state?.token || state.closed || ctx.signal?.aborted) throw new WorkspaceError(409,'Connect YouTube first.');
    scopedAction(session, action === 'schedule' && params.reference ? 'schedule.link' : action);
    try {
      if (action === 'status') {
        await discover(state, ctx);
        return {message: state.live ? 'YouTube reports this broadcast is live.' : 'YouTube reports this broadcast is offline.',
          live: state.live};
      }
      if (action === 'schedule' || action === 'schedule.link') {
        if (action === 'schedule.link' && !params.reference) throw new WorkspaceError(422,'Choose an existing YouTube broadcast.');
        return await schedule(state, params, ctx);
      }
      if (action === 'schedule.update' || action === 'schedule.cancel') return await changeSchedule(state,action,params,ctx);
      if (action === 'poll' || action === 'poll.close') return await pollAction(state, action, params, ctx);
      if (['reply', 'delete', 'timeout', 'ban'].includes(action)) return await sendChat(state, action, params, ctx);
      throw new WorkspaceError(422,'This YouTube action is unavailable.');
    } catch (error) {
      if (error.status === 401) invalidate(state, session, ctx);
      if (error.status === 403 && ['insufficientPermissions','ACCESS_TOKEN_SCOPE_INSUFFICIENT'].includes(error.reason) && state.manage) {
        state.manage = false;
        state.scopeMissing = true;
        setChatReady(state,state.chatReady);
        report(state,ctx,state.healthStatus ?? 'ready','YouTube authorization changed.');
      }
      throw error;
    }
  },
  close(session) {
    const state = sessions.get(session);
    if (state) stop(state);
    sessions.delete(session);
  },
};
