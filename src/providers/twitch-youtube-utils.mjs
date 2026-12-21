import {WorkspaceError} from '../store.mjs';

export const clock = ctx => typeof ctx.now === 'function' ? ctx.now() : Date.now();

export function endpoint(base, path, query) {
  const url = new URL(path, base);
  for (const [key, value] of Object.entries(query ?? {})) {
    if (value !== undefined && value !== null) url.searchParams.set(key, String(value));
  }
  return url.href;
}

export function accessToken(value) {
  const token = typeof value === 'string' ? value.trim() : '';
  if (token.length > 4096 || !/^[A-Za-z0-9._~+\/-]{4,4096}=*$/.test(token)) {
    throw new WorkspaceError(422, 'Enter a valid OAuth user access token.');
  }
  return token;
}

export function providerId(value, label) {
  if (typeof value !== 'string' || !/^[A-Za-z0-9._:+=\/-]{1,512}$/.test(value)) {
    throw new WorkspaceError(422, `Choose a valid ${label}.`);
  }
  return value;
}

export function text(value, label, limit) {
  const normalized = typeof value === 'string' ? value.trim() : '';
  if (!normalized || [...normalized].length > limit || /[\u0000-\u001f\u007f]/.test(normalized)) {
    throw new WorkspaceError(422, `Enter ${label} of up to ${limit} characters on one line.`);
  }
  return normalized;
}

export function integer(value, label, minimum, maximum) {
  if (!Number.isInteger(value) || value < minimum || value > maximum) {
    throw new WorkspaceError(422, `Enter ${label} from ${minimum} to ${maximum}.`);
  }
  return value;
}

export function choices(values, maximum, limit) {
  if (!Array.isArray(values) || values.length < 2 || values.length > maximum) {
    throw new WorkspaceError(422, `Enter between 2 and ${maximum} poll answers.`);
  }
  const options = values.map(value => text(value, 'a poll answer', limit));
  if (new Set(options.map(value => value.toLocaleLowerCase('en'))).size !== options.length) {
    throw new WorkspaceError(422, 'Each poll answer needs to be different.');
  }
  return options;
}

export function futureTime(value, ctx) {
  const timestamp = typeof value === 'number' ? value : Date.parse(value);
  if (!Number.isFinite(timestamp) || timestamp <= clock(ctx) || timestamp > 8.64e15) {
    throw new WorkspaceError(422, 'Choose a future date and time for the broadcast.');
  }
  return new Date(timestamp).toISOString();
}

export function receivedAt(value, ctx) {
  const date = Date.parse(value);
  return Number.isFinite(date) ? date : clock(ctx);
}

export function remember(map, id, item, limit = 1000) {
  if (map.has(id)) return false;
  map.set(id, item);
  if (map.size > limit) map.delete(map.keys().next().value);
  return true;
}

export function health(state, ctx, status, message) {
  if (state.closed || ctx.signal?.aborted) return;
  const destinations = state.destination && typeof state.live === 'boolean'
    ? [{...state.destination, status: state.live ? 'live' : 'offline'}] : [];
  const key = JSON.stringify([status, message, destinations, state.capabilities, state.chatReady]);
  if (key === state.healthKey) return;
  state.healthKey = key;
  state.healthStatus = status;
  state.healthMessage = message;
  ctx.emit({type: 'health', status, message, live: state.live, destinations,
    ...(typeof state.chatReady === 'boolean' ? {chatReady:state.chatReady} : {}),
    ...(state.capabilities ? {capabilities: state.capabilities} : {})});
}

export function scopedAction(session, action) {
  if (!session.capabilities.includes(action === 'poll.close' ? 'poll' : action)) {
    throw new WorkspaceError(403, `This connection does not have permission for ${action === 'poll.close' ? 'poll management' : action}.`);
  }
}
