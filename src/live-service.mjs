import {randomUUID} from 'node:crypto';
import {reactToMessage} from './automation.mjs';
import {twitchDeskActions,twitchDeskParams} from './providers/twitch-desk.mjs';

const hosts = new Set(['api.twitch.tv', 'id.twitch.tv', 'www.googleapis.com', 'youtube.googleapis.com',
  'oauth2.googleapis.com', 'api.kick.com', 'id.kick.com', 'api.restream.io']);
const capabilities = new Set(['status', 'reply', 'pin', 'delete', 'timeout', 'ban', 'poll', 'schedule', 'schedule.link',
  'schedule.update', 'schedule.cancel', 'route', ...twitchDeskActions]);
const actionCapabilities = {'poll.close':'poll','schedule.retry':'schedule'};
const scheduleActions = new Set(['schedule','schedule.retry','schedule.link','schedule.update','schedule.cancel']);
const moderationActions = new Set(['delete','timeout','ban']);
const definitiveRejections = new Set([400,401,403,404,409,422,429]);
const statuses = new Set(['ready', 'offline', 'reconnecting']);
const destinationStatuses = new Set([...statuses,'unknown','disabled','connecting','sending','live']);
const messageKey = /^[\p{L}\p{N}_.:-]{1,200}$/u;

export class LiveError extends Error {
  constructor(status, message, reason) {
    super(message);
    this.status = status;
    this.reason = reason;
  }
}

function clean(value, max) {
  return typeof value === 'string' ? value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/gu, '').trim().slice(0, max) : '';
}

function nonempty(value, label, max) {
  if (typeof value !== 'string' || value.trim().length > max || !clean(value, max)) throw new LiveError(422, `Enter ${label}.`);
  return clean(value, max);
}

const folded = value => value.normalize('NFKC').toLowerCase();
const visible = row => row?.status === 'visible';

function errorMessage(status, method) {
  if (status === 401) return 'The provider rejected the access token. Connect again with a valid token.';
  if (status === 403) return 'This account or access token lacks permission for that operation.';
  if (status === 404) return 'The provider could not find this channel, event, or message.';
  if (status === 429) return 'The provider is rate limiting this connection. Try again after the pause.';
  if (status >= 500) return method === 'GET' ? 'The provider is temporarily unavailable.' : 'The provider did not confirm this action. Check it before retrying.';
  return 'The provider rejected these settings. Review the selected channel and action.';
}

export async function requestProvider(url, options = {}, transport = fetch) {
  const target = new URL(url);
  if (target.protocol !== 'https:' || target.port || target.username || target.password || !hosts.has(target.hostname)) {
    throw new LiveError(502, 'The provider address is unavailable.');
  }
  const method = options.method ?? 'GET';
  const timeout = AbortSignal.timeout(12000);
  const signal = options.signal ? AbortSignal.any([timeout, options.signal]) : timeout;
  const headers = new Headers(options.headers);
  headers.set('Accept', 'application/json');
  if (options.body !== undefined && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  let response;
  try {
    const body = options.body === undefined ? undefined : options.body instanceof URLSearchParams || typeof options.body === 'string'
      ? options.body : JSON.stringify(options.body);
    response = await transport(target, {method, headers, body, signal, redirect:'error'});
  } catch {
    if (options.signal?.aborted) {
      throw method === 'GET' ? new LiveError(409, 'The provider connection closed.') :
        new LiveError(503, 'The provider connection closed before confirming the action. Check it on the platform before retrying.');
    }
    throw new LiveError(503, method === 'GET' ? 'Could not reach the provider.' : 'The provider did not confirm this action. Check it before retrying.');
  }
  const data = response.status === 204 ? {} : await response.json().catch(() => null);
  if (!response.ok) {
    const error = data?.error;
    const reason = clean(error?.errors?.[0]?.reason ?? error?.status ?? data?.code, 64);
    throw new LiveError(response.status, errorMessage(response.status, method), reason);
  }
  if (options.expectedStatus !== undefined && response.status !== options.expectedStatus) {
    throw new LiveError(502,'The provider did not confirm this action.');
  }
  if (data === null && response.status !== 202 && options.allowEmpty !== true) throw new LiveError(502, 'The provider returned an unreadable response.');
  return data ?? {};
}

function publishedMessage(row) {
  return {name:row.name, text:row.text, platform:row.provider};
}

export function createLiveService({providers, request = requestProvider, WebSocket = globalThis.WebSocket,
  clock = Date.now, id = randomUUID, notify = () => {}, schedule = () => null, apply = () => {}, onApprovedMessage = () => {}, webhookUrl = '',
  publications = [], persistPublications = () => {}, recaps:priorRecaps = [], persistRecaps = () => {}}) {
  const sessions = new Map();
  const inbox = new Map();
  const seen = new Map();
  const cleared = new Map();
  const receipts = new Map();
  const pastResults = new Map(publications.map(row => [`${row.provider}:${row.eventId}`,row]));
  const scheduleBusy = new Set();
  const linkBusy = new Set();
  let featured = null;
  let featuredPoll = null;
  let filters = [];
  let automation = {enabled:false, rules:[], runs:[]};
  let automationOptIn = false;
  let activity = null;
  const activityDestinations = new Map();
  let recaps = priorRecaps;
  let queuedNotice;
  let closed = false;

  function changed() {
    if (queuedNotice || closed) return;
    queuedNotice = setTimeout(() => { queuedNotice = undefined; notify(); }, 200);
    queuedNotice.unref?.();
  }

  function rulesUpdate(ruleState) {
    const rules = (ruleState?.rules ?? []).map(rule => {
      const old = automation.rules.find(item => item.id === rule.id);
      const same = old && ['phrase','action','platform','points','cooldown'].every(key => old[key] === rule[key]);
      return {...rule, lastAt:same ? old.lastAt : null};
    });
    automation = {rules, runs:automation.runs, enabled:automationOptIn && Boolean(ruleState?.enabled)};
  }

  function snapshot() {
    return {
      providers: Object.entries(providers).map(([key, provider]) => {
        const slot = sessions.get(key);
        return {key, name:provider.label, fields:provider.fields, label:slot?.label ?? null, status:slot?.status ?? 'disconnected',
          message:slot?.message ?? '', capabilities:slot?.capabilities ?? [], destinations:slot?.destinations ?? [],
          ...(typeof slot?.chatReady === 'boolean' ? {chatReady:slot.chatReady} : {}),
          pollSettings:provider.pollSettings, webhookUrl:key === 'kick' ? webhookUrl : ''};
      }),
      messages: [...inbox.values()].slice(-240), featured, automationOptIn, recentRules:automation.runs.slice(0, 8),
      polls: [...sessions.values()].map(slot => slot.poll).filter(Boolean), featuredPoll,
      publications: [...pastResults.values()].slice(-50), activity, recaps,
    };
  }

  function setPoll(key, slot, poll) {
    const id = clean(poll?.id, 200);
    const question = clean(poll?.question, 120);
    const options = Array.isArray(poll?.options) ? poll.options.slice(0, 5).map((row,index) => ({
      id: clean(row?.id, 200) || String(index),
      label: clean(row?.label, 60),
      votes: Number.isSafeInteger(row?.votes) && row.votes >= 0 ? row.votes : null,
    })) : [];
    const current = slot.poll;
    const next = id && question && options.length >= 2 && options.every(row => row.label) ? {
      id, question, options, provider:key, open:poll.open === true, correct:null,
      total:options.every(row => row.votes !== null) ? options.reduce((sum,row) => sum+row.votes, 0) : null,
      endsAt:Number.isFinite(poll.endsAt) ? poll.endsAt : null, final:poll.final === true,
    } : null;
    if (current?.id === next?.id && current?.final && next?.open) return;
    if (JSON.stringify(current ?? null) === JSON.stringify(next)) return;
    if (featuredPoll?.provider === key && featuredPoll.id !== next?.id) featuredPoll = null;
    slot.poll = next;
    changed();
  }

  function removeMessages(key, channel, predicate) {
    let removed = 0;
    for (const [id,row] of inbox) {
      if (row.provider !== key || row.channelId !== channel || !predicate(row)) continue;
      if (featured === id) featured = null;
      inbox.delete(id);
      removed++;
    }
    if (removed) changed();
    return removed;
  }

  function rememberDestination(provider, slot) {
    if (!activity) return;
    activityDestinations.set(provider,{provider,status:slot.status,
      destinations:slot.destinations.map(({name,status}) => ({name,status}))});
  }

  function actionMessage(message) {
    if (!visible(message) || message.replayed) return;
    try { if (onApprovedMessage({...message}) === true) return; }
    catch { /* Failed viewer commands leave the chat message available. */ }
    if (!automation.enabled) return;
    const shadow = {automation};
    reactToMessage(shadow, {...message, platform:message.provider}, {now:clock(), id, apply:command => {
      if (command.type === 'audience.feature') {
        if (featured !== message.id && activity) activity.totals.featured++;
        featured = message.id;
      } else apply(command);
    }});
  }

  function onEvent(key, slot, event) {
    if (closed || sessions.get(key) !== slot || slot.abort.signal.aborted || !event) return;
    if (event.type === 'health') {
      if (statuses.has(event.status)) slot.status = event.status;
      if (typeof event.chatReady === 'boolean') slot.chatReady = event.chatReady;
      slot.message = clean(event.message, 240);
      if (Array.isArray(event.capabilities)) slot.capabilities = [...new Set(event.capabilities)].filter(value => capabilities.has(value));
      if (Array.isArray(event.destinations)) slot.destinations = event.destinations.slice(0, 100).map(row => ({
        id:clean(String(row.id ?? ''), 200), name:clean(row.name, 100), status:destinationStatuses.has(row.status) ? row.status : 'unknown',
        ...((typeof row.enabled === 'boolean') ? {enabled:row.enabled} : {}),
      })).filter(row => row.id && row.name);
      rememberDestination(key,slot);
      changed();
      return;
    }
    if (event.type === 'poll') { setPoll(key, slot, event.poll); return; }
    if (event.type === 'moderation') {
      const channel = clean(event.channelId, 200);
      const message = clean(event.id, 200);
      const author = clean(event.authorId, 200);
      if (!channel || (!message && !author && event.all !== true)) return;
      const at = Number.isFinite(event.at) ? event.at : clock();
      if (message) {
        seen.set(`${key}:${channel}:${message}`, true);
        if (seen.size > 2000) seen.delete(seen.keys().next().value);
      } else if (!event.cleanup) {
        const target = `${key}:${channel}:${event.all === true ? '' : author}`;
        cleared.set(target,Math.max(at,cleared.get(target) ?? 0));
        if (cleared.size > 2000) cleared.delete(cleared.keys().next().value);
      }
      const removed = removeMessages(key, channel, row => message ? row.providerId === message : row.at <= at &&
        (event.all === true || row.authorId === author));
      if (removed && activity && !event.cleanup) activity.totals.moderated++;
      return;
    }
    if (event.type !== 'message') return;
    const providerId = clean(event.id, 200);
    const channelId = clean(event.channelId,200);
    const authorId = clean(event.authorId,200);
    const scope = `${key}:${channelId}:`;
    const dedupe = scope+providerId;
    const text = clean(event.text, 1000);
    const at = Number.isFinite(event.at) ? event.at : clock();
    if (!providerId || !text || seen.has(dedupe) || at <= Math.max(cleared.get(scope) ?? -Infinity,
      cleared.get(scope+authorId) ?? -Infinity)) return;
    seen.set(dedupe, true);
    if (seen.size > 2000) seen.delete(seen.keys().next().value);
    const status = filters.some(word => folded(text).includes(word)) ? 'held' : 'visible';
    const row = {id:id(),provider:key,providerId,authorId,channelId,name:clean(event.name,80) || 'Viewer',text,at,status,
      ...(key === 'twitch' && ['moderator','broadcaster'].includes(event.role) ? {role:event.role} : {}),
      ...(event.replayed === true ? {replayed:true} : {})};
    if (inbox.size >= 240) {
      const oldest = [...inbox.values()].find(item => item.id !== featured && item.status !== 'held') ?? inbox.values().next().value;
      if (oldest.id === featured) featured = null;
      inbox.delete(oldest.id);
    }
    inbox.set(row.id, row);
    if (activity) {
      activity.totals.messages++;
      if (status === 'held') activity.totals.held++;
    }
    actionMessage(row);
    changed();
  }

  function context(key, slot) {
    return {request:(url, options = {}) => request(url,{...options, signal: options.signal
      ? AbortSignal.any([slot.abort.signal,options.signal]) : slot.abort.signal}),
    WebSocket, signal:slot.abort.signal, webhookUrl, now:clock, emit: event => onEvent(key, slot, event)};
  }

  function poll(key, slot, delay = 0) {
    const provider = providers[key];
    if (!provider.poll || slot.abort.signal.aborted) return;
    slot.timer = setTimeout(async () => {
      let next;
      try {
        next = await provider.poll(slot.session, context(key, slot));
      } catch (error) {
        if (slot.abort.signal.aborted) return;
        onEvent(key, slot, {type:'health', status:[401,403].includes(error.status) ? 'offline' : 'reconnecting', message:error.message});
        if ([401,403].includes(error.status)) return;
        next = 26000;
      }
      if (next !== false && !slot.abort.signal.aborted) poll(key, slot, Number.isFinite(next) ? Math.min(2147483647, Math.max(1000, next)) : 15000);
    }, delay);
    slot.timer.unref?.();
  }

  function active(key) {
    const slot = sessions.get(key);
    if (!slot?.session) throw new LiveError(409, 'Connect this provider first.');
    return slot;
  }

  function canWhisper() {
    const slot = sessions.get('twitch');
    return Boolean(!closed && slot?.session && !slot.abort.signal.aborted &&
      typeof providers.twitch.whisper === 'function' && providers.twitch.canWhisper?.(slot.session));
  }

  function actionParams(key, operation, input, slot) {
    const params = {};
    if(key==='twitch'&&twitchDeskActions.includes(operation))return twitchDeskParams(operation,input);
    if (['reply','delete','timeout','ban'].includes(operation) && input.id) {
      const row = inbox.get(input.id);
      if (!row || row.provider !== key) throw new LiveError(409, 'Choose a message from this connected provider.');
      if (row.status === 'dismissed') throw new LiveError(409, 'This message is already dismissed.');
      Object.assign(params, {id:row.providerId, authorId:row.authorId, channelId:row.channelId, name:row.name});
    } else if (['delete','timeout','ban'].includes(operation)) throw new LiveError(422, 'Choose a message to moderate.');
    const provider = providers[key];
    if (operation === 'reply' || operation === 'pin') params.text = nonempty(input.text,'a chat message',provider.messageLimit ?? 500);
    if (operation === 'timeout') {
      if (!Number.isSafeInteger(input.seconds) || input.seconds < 60 || input.seconds > 86400) throw new LiveError(422,'Choose a timeout of 1 minute to 24 hours.');
      params.seconds = input.seconds;
    }
    if (operation === 'poll') {
      const settings = provider.pollSettings ?? {question:120,options:5,option:60};
      params.question = nonempty(input.question,`a poll question up to ${settings.question} characters`,settings.question);
      if (!Array.isArray(input.options) || input.options.length < 2 || input.options.length > settings.options) {
        throw new LiveError(422,`Enter two to ${settings.options} poll options.`);
      }
      params.options = input.options.map(option => nonempty(option,`an answer option up to ${settings.option} characters`,settings.option));
      if (new Set(params.options.map(folded)).size !== params.options.length) throw new LiveError(422,'Use a different label for each poll option.');
      if (settings.duration) {
        const seconds = input.seconds ?? settings.duration.default;
        if (!Number.isSafeInteger(seconds) || seconds < settings.duration.min || seconds > settings.duration.max) {
          throw new LiveError(422,`Choose a poll duration from ${settings.duration.min} to ${settings.duration.max} seconds.`);
        }
        params.seconds = seconds;
      }
    }
    if (operation === 'poll.close') {
      if (!slot.poll?.open || (input.id && input.id !== slot.poll.id)) throw new LiveError(409,'Choose the current poll.');
      params.id = slot.poll.id;
    }
    if (scheduleActions.has(operation)) {
      const event = schedule(input.eventId);
      if (!event) throw new LiveError(404,'Choose a saved schedule entry.');
      Object.assign(params, {id:event.id, title:event.title, at:event.at, seconds:event.seconds ?? 3600});
      if (operation === 'schedule.link') {
        const reference = nonempty(input.reference,'the existing provider event ID',120);
        params.reference = provider.eventReference?.(reference) ?? reference;
      }
      if (['schedule','schedule.retry','schedule.update'].includes(operation) && Date.parse(params.at) <= clock()) {
        throw new LiveError(422,'Save a date and time in the future before publishing.');
      }
    }
    if (operation === 'route') {
      const channel = slot.destinations.find(item => item.id === input.id);
      if (!channel || typeof input.enabled !== 'boolean') throw new LiveError(422,'Choose a known destination and whether it should be enabled.');
      if (channel.enabled === input.enabled) throw new LiveError(409,'That destination is already in the selected state.');
      Object.assign(params, {id:channel.id, enabled:input.enabled});
    }
    return params;
  }

  function publication(key, row) {
    const previous = pastResults.get(key);
    if (row) pastResults.set(key,row);
    else pastResults.delete(key);
    try { persistPublications([...pastResults.values()].slice(-200)); }
    catch (error) {
      if (previous) pastResults.set(key,previous);
      else pastResults.delete(key);
      throw error;
    }
  }

  async function disconnect(key) {
    const slot = sessions.get(key);
    if (!slot) return;
    rememberDestination(key,slot);
    sessions.delete(key);
    if (featuredPoll?.provider === key) featuredPoll = null;
    slot.abort.abort();
    clearTimeout(slot.timer);
    for (const [id,row] of inbox) {
      if (row.provider !== key) continue;
      if (featured === id) featured = null;
      inbox.delete(id);
    }
    if (slot.session) await providers[key].close?.(slot.session);
    if (!sessions.size) {
      automationOptIn = false;
      automation.enabled = false;
    }
    changed();
  }

  return {
    snapshot,
    canWhisper,
    async whisper(authorId, text) {
      if (!canWhisper()) throw new LiveError(409,'Twitch whispers are unavailable.');
      const slot = sessions.get('twitch');
      await providers.twitch.whisper(slot.session, authorId, text, context('twitch',slot));
    },
    replaceRecords({publications,recaps:nextRecaps}) {
      if (sessions.size || activity || scheduleBusy.size) throw new LiveError(409,'Finish the live show and disconnect live accounts before restoring a workspace.');
      pastResults.clear();
      for (const row of publications ?? []) pastResults.set(`${row.provider}:${row.eventId}`,row);
      recaps = nextRecaps ?? [];
      changed();
    },
    output: () => visible(inbox.get(featured)) ? publishedMessage(inbox.get(featured)) : null,
    pollOutput: () => {
      const poll = sessions.get(featuredPoll?.provider)?.poll;
      return poll && poll.id === featuredPoll?.id ? poll : null;
    },
    policy(words, rules) {
      filters = (words ?? []).map(folded);
      rulesUpdate(rules);
    },
    automation(enabled, rules) {
      if (typeof enabled !== 'boolean') throw new LiveError(422, 'Choose whether to enable live rules.');
      if (enabled && !sessions.size) throw new LiveError(409, 'Connect a chat provider before enabling live rules.');
      automationOptIn = enabled;
      rulesUpdate(rules);
      changed();
    },
    recap(operation, title) {
      if (operation === 'start') {
        if (activity) throw new LiveError(409,'Finish the current show log first.');
        if (![...sessions.values()].some(slot => slot.session)) throw new LiveError(409,'Connect a provider before starting a live show log.');
        activity = {id:id(), title:nonempty(title,'a show name',100), startedAt:clock(),
          totals:{messages:0,held:0,approved:0,featured:0,posts:0,moderated:0}};
        for (const [provider,slot] of sessions) rememberDestination(provider,slot);
      } else if (operation === 'finish' && activity) {
        const destinations = [...activityDestinations.values()];
        const next = [{...activity,endedAt:clock(),destinations},...recaps].slice(0,30);
        persistRecaps(next);
        recaps = next;
        activity = null;
        activityDestinations.clear();
      } else throw new LiveError(409,'Choose an active show log to finish.');
      changed();
    },
    async connect(key, input) {
      if (!Object.hasOwn(providers,key) || !input || typeof input !== 'object' || Array.isArray(input)) throw new LiveError(422, 'Choose a provider and enter its connection details.');
      const provider = providers[key];
      const settings = {};
      for (const field of provider.fields) {
        settings[field.id] = field.required ? nonempty(input[field.id], field.label.toLowerCase(), 4000) : clean(input[field.id], 4000);
      }
      if (sessions.has(key)) throw new LiveError(409, 'Disconnect the current account before connecting another.');
      const slot = {id:id(), abort:new AbortController(), label:null, capabilities:[], destinations:[], status:'reconnecting', message:'Connecting…'};
      sessions.set(key, slot);
      changed();
      try {
        slot.session = await provider.connect(settings, context(key, slot));
        if (slot.abort.signal.aborted || sessions.get(key) !== slot) {
          await provider.close?.(slot.session);
          throw new LiveError(409, 'This connection was closed.');
        }
        slot.label = clean(slot.session.label, 120) || provider.label;
        slot.capabilities = [...new Set(slot.session.capabilities ?? [])].filter(value => capabilities.has(value));
        if (!slot.message || slot.message === 'Connecting…') {
          slot.status = 'ready';
          slot.message = 'Account connected.';
        }
        rememberDestination(key,slot);
        poll(key, slot);
        changed();
      } catch (error) {
        if (sessions.get(key) === slot) await disconnect(key);
        throw error;
      }
    },
    disconnect,
    review(input) {
      const row = inbox.get(input.id);
      if (input.operation === 'poll.feature') {
        if (input.id === null) featuredPoll = null;
        else {
          const poll = sessions.get(input.provider)?.poll;
          if (!poll || poll.id !== input.id) throw new LiveError(409, 'Choose the current native poll.');
          featuredPoll = {provider:poll.provider, id:poll.id};
        }
      }
      else if (input.operation === 'feature' && input.id === null) featured = null;
      else if (input.operation === 'feature' && visible(row)) {
        if (featured !== row.id && activity) activity.totals.featured++;
        featured = row.id;
      }
      else if (['approve','dismiss'].includes(input.operation) && row?.status === 'held') {
        row.status = input.operation === 'approve' ? 'visible' : 'dismissed';
        if (visible(row)) {
          if (activity) activity.totals.approved++;
          actionMessage(row);
        }
      } else throw new LiveError(409, 'Choose an approved message to feature or a held message to review.');
      changed();
    },
    clear() {
      inbox.clear();
      featured = null;
      changed();
    },
    async execute(key, operation, input, requestId) {
      const slot = active(key);
      const capability = Object.hasOwn(actionCapabilities,operation) ? actionCapabilities[operation] : operation;
      if (!slot.capabilities.includes(capability)) throw new LiveError(409, 'This action is unavailable for the connected account.');
      if (typeof requestId !== 'string' || !messageKey.test(requestId)) throw new LiveError(422, 'Refresh the control room before trying this action.');
      const keyForRequest = `${slot.id}:${requestId}`;
      const previous = receipts.get(keyForRequest);
      if (previous) return previous;
      const pollAction = capability === 'poll';
      if (pollAction && slot.pollBusy) {
        throw new LiveError(409,'A poll change is in progress. Wait for the provider to confirm it.');
      }
      const params = actionParams(key, operation, input, slot);
      const publishKey = scheduleActions.has(operation) ? `${key}:${params.id}` : '';
      const linkKey = operation === 'schedule.link' ? `${key}:${params.reference}` : '';
      const prior = publishKey && pastResults.get(publishKey);
      const retry = operation === 'schedule.retry';
      const scheduling = operation === 'schedule' || operation === 'schedule.link' || retry;
      if (retry && (prior?.status !== 'pending' || input.confirmMissing !== true)) {
        throw new LiveError(409,'Check the provider schedule for an existing event before retrying.');
      }
      if (scheduling && !retry && prior && prior.status !== 'cancelled' && (operation !== 'schedule.link' || prior.status === 'confirmed')) {
        throw new LiveError(409,'An event was already requested for this show. Check the provider or link its existing event.');
      }
      if (publishKey && !scheduling) {
        if (prior?.status !== 'confirmed' || !prior.id) throw new LiveError(409,'Publish or link this event first.');
        if (prior.editable === false) throw new LiveError(409,'Manage this event on its streaming platform.');
        params.reference = prior.id;
      }
      if (operation === 'schedule.link' && [...pastResults.values()].some(row =>
        row.provider === key && row.eventId !== params.id && row.status === 'confirmed' && row.id === params.reference)) {
        throw new LiveError(409,'This provider event is already linked to another show.');
      }
      if (linkKey && linkBusy.has(linkKey)) throw new LiveError(409,'Wait for the link to this provider event.');
      if (publishKey && scheduleBusy.has(publishKey)) throw new LiveError(409,'Wait for the current change to this event.');
      if (operation === 'schedule') publication(publishKey, {provider:key, eventId:params.id, status:'pending', id:null});
      if (publishKey) scheduleBusy.add(publishKey);
      if (linkKey) linkBusy.add(linkKey);
      if (pollAction) slot.pollBusy = true;
      const actionActivity = activity;
      const pending = (async () => {
        try {
          const providerOperation = operation === 'schedule.link' || retry ? 'schedule' : operation;
          const result = await providers[key].execute(slot.session, providerOperation, params, context(key, slot));
          const response = {message:clean(result?.message,240) || 'The provider confirmed the action.', id:clean(result?.id ?? result?.poll?.id,200)};
          if(key==='twitch'&&twitchDeskActions.includes(operation))response.desk=result.desk;
          if (operation === 'poll' && response.id) {
            onEvent(key,slot,{type:'poll',poll:result.poll ?? {id:response.id,question:params.question,open:true,
              options:params.options.map(label => ({label})),endsAt:params.seconds ? clock()+params.seconds*1000 : null}});
          } else if (operation === 'poll.close' && slot.poll?.id === params.id) {
            onEvent(key,slot,{type:'poll',poll:result.poll ?? {...slot.poll,open:false}});
          }
          if (moderationActions.has(operation)) {
            onEvent(key,slot,{type:'moderation',channelId:params.channelId,
              ...(operation === 'delete' ? {id:params.id} : {authorId:params.authorId})});
          }
          if (actionActivity && activity === actionActivity && sessions.get(key) === slot &&
              (operation === 'reply' || operation === 'pin')) {
            activity.totals.posts++;
          }
          if (publishKey) publication(publishKey,{provider:key,eventId:params.id,
            status:operation === 'schedule.cancel' ? 'cancelled' : 'confirmed',id:response.id || prior?.id,
            ...((result?.editable ?? prior?.editable) === false ? {editable:false} : {})});
          return response;
        } catch (error) {
          if (operation === 'schedule' && definitiveRejections.has(error.status)) publication(publishKey,prior || null);
          throw error;
        } finally {
          scheduleBusy.delete(publishKey);
          linkBusy.delete(linkKey);
          if (pollAction) slot.pollBusy = false;
          changed();
        }
      })();
      receipts.set(keyForRequest, pending);
      if (receipts.size > 150) receipts.delete(receipts.keys().next().value);
      return pending;
    },
    async webhook(headers, raw) {
      const slot = active('kick');
      if (!providers.kick.webhook) throw new LiveError(404, 'Kick chat notifications are unavailable.');
      return providers.kick.webhook(slot.session, {headers,raw}, context('kick', slot));
    },
    async close() {
      closed = true;
      clearTimeout(queuedNotice);
      await Promise.allSettled([...sessions.keys()].map(disconnect));
    },
  };
}
