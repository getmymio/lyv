export const navigation = Object.freeze({
  dashboard: ['Dashboard', '<rect x="3" y="4" width="7" height="7"/><rect x="14" y="4" width="7" height="11"/><rect x="3" y="15" width="7" height="5"/><path d="M14 19h7"/>'],
  livedesk: ['Live desk', '<circle cx="12" cy="12" r="2"/><path d="M16 6a7 7 0 0 1 0 12M8 6a7 7 0 0 0 0 12M19 3a12 12 0 0 1 0 18M5 3a12 12 0 0 0 0 18"/>'],
  chattools: ['Chat tools', '<path d="M4 4h16v12H9l-5 4V4Zm4 4h8m-8 4h5"/>'],
  guests: ['Guest Room', '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 5-3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1l-5-3"/>'],
  obs: ['OBS', '<circle cx="12" cy="11" r="8"/><path d="M9 10c-1-3 2-5 4-4m1 4c3-1 4 2 3 4m-5 1c-2 3-5 1-5-1M8 20h8"/>'],
  cues: ['Cue Cards', '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 8h6M9 12h6M9 16h4"/>'],
  launchpad: ['Launchpad', '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/>'],
  audience: ['Audience', '<path d="M4 5h16v12H9l-5 4zM8 9h8M8 13h4"/>'],
  widgets: ['Widgets', '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 9h18M9 9v11"/>'],
  quiz: ['Quiz', '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M9 10a3 3 0 1 1 4 3v1m0 3h.01"/>'],
  games: ['Games', '<path d="M7 6h10q3 0 4 6l1 5q0 5-6-1H8q-6 6-6 1l1-5q1-6 4-6Z M8 9v5m-2.5-2.5h5M15 12h.3M18 10h.3"/>'],
  fishing: ['Fishing', '<path d="M5 12c3-4 6-6 10-5 3 1 5 3 7 5-2 3-5 5-8 5-4 0-7-2-9-5Zm0 0L2 8v8l3-4m9-5c-1-2-4-3-6-2l1 3m0 8-1 3q4 1 6-2m3-9q-4 4 0 8m1-5h.1"/>'],
  schedule: ['Schedule', '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h2M14 14h2M8 18h2"/>'],
});

const escaped = {'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'};
export const html = value => String(value ?? '').replace(/[&<>"']/g, char => escaped[char]);
export const count = value => new Intl.NumberFormat().format(Number(value) || 0);
export const title = value => value === 'youtube' ? 'YouTube' : String(value ?? '').replace(/[._-]/g,' ').replace(/(^| )\p{L}/gu, match => match.toUpperCase());
export const date = value => value ? new Date(value).toLocaleString([], {dateStyle:'medium',timeStyle:'short'}) : '';
export const icon = path => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${path}</svg>`;

export function timecode(input) {
  const seconds = Math.max(0, Math.ceil(Number(input) || 0));
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export function localInput(value) {
  const point = new Date(value ?? Date.now() + 60 * 60 * 1000);
  return new Date(point.valueOf() - point.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function badge(text, variant = '') {
  return `<span class="badge ${variant}">${html(text)}</span>`;
}

export function command(text, type, data = {}, variant = '') {
  return `<button type="button" class="${variant}" data-command="${html(JSON.stringify({type,...data}))}">${html(text)}</button>`;
}

export const button = (label,type,params,variant='small') => command(label,type,params,variant);
export const detail = (label,body) => `<details data-details="${html(label)}"><summary>${html(label)}</summary>${body}</details>`;

export function editor(text, kind, id = '', variant = '') {
  return `<button type="button" class="${variant}" data-editor="${kind}" data-id="${html(id)}">${html(text)}</button>`;
}

export function section(label, body, {detail = '', actions = '', id = ''} = {}) {
  return `<section class="panel"${id ? ` id="${id}"` : ''}><div class="panel-heading"><div><h2>${html(label)}</h2>${detail ? `<p>${html(detail)}</p>` : ''}</div>${actions ? `<div class="actions">${actions}</div>` : ''}</div>${body}</section>`;
}

export function row(main, right = '', current = false) {
  return `<li class="list-row"${current ? ' aria-current="step"' : ''}><div class="item-copy">${main}</div>${right ? `<div class="row-actions">${right}</div>` : ''}</li>`;
}

export function rows(items, empty = 'Nothing here yet.') {
  return items.length ? `<ul class="list">${items.join('')}</ul>` : `<p class="muted">${html(empty)}</p>`;
}

export function selectOptions(items, value, label = item => item.name) {
  return items.map(item => `<option value="${html(item.id)}"${item.id === value ? ' selected' : ''}>${html(label(item))}</option>`).join('');
}
