import {bindMomentary, bindWakeLock} from './pad-behaviors.js';

const get = id => document.getElementById(id);
const pairing = get('pairing');
const board = get('board');
const tiles = get('tiles');
const choice = get('board-select');
const status = get('pad-status');
const feedback = get('feedback');
const lock = get('lock');
const unpair = get('unpair');
const fullscreen = get('fullscreen');
const wide = matchMedia('(min-width:700px)');
let state;
let events;
let selected;
let page = 0;
let locked = false;
let online = false;
let sending = false;
let starts = new WeakMap();
let sequence = Promise.resolve();
let boardOptions;
let buttonLayout;

bindWakeLock(get('wake'),feedback);
const momentary = bindMomentary(tiles,{selector:'[data-behavior="momentary"]',send:enqueuePress,
  identity:button => JSON.stringify([button.dataset.owner,button.dataset.tile])});

function say(text) {
  feedback.textContent = text;
  feedback.hidden = !text;
}

async function request(path, value, keepalive = false) {
  const response = await fetch('/api/pad/'+path,value === undefined ? {cache:'no-store'} : {
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(value),cache:'no-store',keepalive,
  });
  const result = await response.json().catch(() => null);
  if (response.ok && result) return result;
  const error = new Error(result?.error || 'Could not reach the private Launchpad listener.');
  error.status = response.status;
  throw error;
}

function makeButton(item, owner, alternate = false) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = alternate ? 'hold' : 'tile';
  button.dataset.owner = owner.id;
  button.dataset.tile = item.id;
  button.dataset.behavior = item.behavior;
  if (alternate) {
    button.textContent = 'Hold action';
    button.setAttribute('aria-label','Hold action for '+item.label);
    button.dataset.hold = 'true';
  } else {
    const label = document.createElement('strong');
    label.textContent = item.label;
    button.append(label);
    if (item.nextLabel || ['hold','momentary'].includes(item.behavior) || item.pinned) {
      const meta = document.createElement('small');
      meta.textContent = [item.nextLabel ? 'Next · '+item.nextLabel : item.behavior === 'hold' ? 'Tap or hold' : item.behavior === 'momentary' ? 'Press / release' : '',item.pinned ? 'Pinned' : ''].filter(Boolean).join(' · ');
      button.append(meta);
    }
    if (item.cycleLength > 2) {
      const dots = document.createElement('span');
      dots.className = 'pad-dots';
      dots.setAttribute('aria-label',`Next option ${item.cycleNext + 1} of ${item.cycleLength}`);
      for (let index = 0; index < item.cycleLength; index++) {
        const dot = document.createElement('i');
        dot.toggleAttribute('data-next',index === item.cycleNext);
        dots.append(dot);
      }
      button.append(dots);
    }
  }
  return button;
}

function render() {
  pairing.hidden = Boolean(state);
  board.hidden = !state;
  if (!state) return;
  const mode = state.mode === 'live' ? 'Live' : 'Rehearsal';
  const statusText = online ? `${mode} · Connected` : `${mode} · Connecting`;
  if (status.textContent !== statusText) status.textContent = statusText;
  const expiry = get('expiry');
  expiry.textContent = Number.isFinite(state.expiresAt) ? 'Paired until '+new Date(state.expiresAt).toLocaleTimeString([],{
    hour:'numeric',minute:'2-digit',
  }) : '';
  const current = state.boards.find(item => item.id === selected) ??
    state.boards.find(item => item.id === state.activeBoardId) ?? state.boards[0];
  selected = current?.id;
  const options = state.boards.map(({id,name}) => [id,name]);
  const optionsKey = JSON.stringify(options);
  if (boardOptions !== optionsKey) {
    choice.replaceChildren(...options.map(([id,name]) => new Option(name,id)));
    boardOptions = optionsKey;
  }
  choice.value = selected ?? '';
  const pinned = state.boards.flatMap(owner => owner.buttons.filter(item => item.pinned).map(item => ({item,owner})));
  const list = current ? [...pinned,...current.buttons.filter(item => !item.pinned).map(item => ({item,owner:current}))] : [];
  const capacity = wide.matches ? 12 : 8;
  const pages = Math.max(1,Math.ceil(list.length/capacity));
  page = Math.min(page,pages-1);
  const shown = list.slice(page*capacity,(page+1)*capacity);
  const layoutKey = JSON.stringify(shown.map(({item,owner}) => [owner.id,item]));
  if (buttonLayout !== layoutKey) {
    tiles.replaceChildren(...shown.map(({item,owner}) => {
      const wrap = document.createElement('div');
      wrap.className = 'key';
      wrap.append(makeButton(item,owner));
      if (item.behavior === 'hold') wrap.append(makeButton(item,owner,true));
      return wrap;
    }));
    if (!list.length) tiles.textContent = 'This board has no paired controls.';
    buttonLayout = layoutKey;
  }
  for (const button of tiles.querySelectorAll('button')) button.disabled = locked || !online;
  tiles.setAttribute('aria-busy',String(sending));
  get('pages').hidden = pages === 1;
  get('previous').disabled = page === 0;
  get('next').disabled = page+1 === pages;
  get('page-label').textContent = `${page+1} / ${pages}`;
  lock.textContent = locked ? 'Unlock' : 'Lock';
  lock.setAttribute('aria-pressed',String(locked));
}

function accept(next) {
  if (!next?.boards || state && next.revision < state.revision) return;
  if (next.revision === state?.revision && online) return;
  state = next;
  render();
}

function unpaired() {
  events?.close();
  events = undefined;
  state = undefined;
  selected = undefined;
  page = 0;
  locked = false;
  online = false;
  status.textContent = 'Pairing required';
  render();
}

function openEvents() {
  events?.close();
  const stream = new EventSource('/api/pad/events');
  events = stream;
  stream.addEventListener('state',event => {
    if (stream !== events) return;
    try {
      const current = JSON.parse(event.data);
      accept(current);
      if (!online) {
        online = true;
        render();
      }
    } catch {
      status.textContent = 'Waiting for the board';
    }
  });
  stream.onerror = async () => {
    if (stream !== events) return;
    online = false;
    render();
    try {
      const current = await request('state');
      if (stream === events) { online = true; accept(current); render(); }
    } catch (error) {
      if (stream === events && error.status === 401) unpaired();
    }
  };
  render();
}

const invitation = new URLSearchParams(location.hash.slice(1)).get('pair');
if (invitation) {
  get('pairing-code').value = invitation;
  history.replaceState(null,'',location.pathname+location.search);
}
pairing.addEventListener('submit',async event => {
  event.preventDefault();
  const submit = pairing.querySelector('button[type="submit"]');
  if (submit.disabled) return;
  submit.disabled = true;
  say('');
  try {
    accept(await request('pair',{code:get('pairing-code').value}));
    get('pairing-code').value = '';
    openEvents();
  } catch (error) {
    say(error.message);
  } finally {
    submit.disabled = false;
  }
});

choice.addEventListener('change',() => { void momentary.releaseAll(); selected = choice.value; page = 0; render(); });
lock.addEventListener('click',() => { locked = !locked; if (locked) void momentary.releaseAll(); starts = new WeakMap(); render(); });
get('previous').addEventListener('click',() => { void momentary.releaseAll(); page = Math.max(0,page-1); render(); });
get('next').addEventListener('click',() => { void momentary.releaseAll(); page++; render(); });
wide.addEventListener('change',() => { page = 0; render(); });
unpair.addEventListener('click',async () => {
  unpair.disabled = true;
  locked = true;
  render();
  try {
    await momentary.releaseAll();
    await sequence;
    await request('unpair',{});
    unpaired();
    say('This device was disconnected. Generate a new code in Lyv! to pair again.');
  } catch (error) {
    if (error.status === 401) unpaired();
    else { locked = false; render(); say(error.message); }
  } finally { unpair.disabled = false; }
});
fullscreen.hidden = !document.fullscreenEnabled;
fullscreen.addEventListener('click',async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    say('Full screen is unavailable in this browser.');
  }
});
document.addEventListener('fullscreenchange',() => { fullscreen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen'; });

tiles.addEventListener('pointerdown',event => {
  const button = event.target.closest('[data-tile]');
  if (!button || !event.isPrimary || event.button !== 0 || button.disabled || button.dataset.behavior !== 'hold' || button.dataset.hold) return;
  starts.set(button,{pointer:event.pointerId,time:performance.now()});
  button.dataset.held = '';
});
tiles.addEventListener('pointerup',event => {
  const button = event.target.closest('[data-tile]');
  const press = button && starts.get(button);
  if (!press || press.pointer !== event.pointerId) return;
  press.end = performance.now();
  delete button.dataset.held;
});
const cancel = event => {
  const button = event.target.closest('[data-tile]');
  if (!button || event.relatedTarget instanceof Node && button.contains(event.relatedTarget)) return;
  starts.delete(button);
  delete button.dataset.held;
};
tiles.addEventListener('pointercancel',cancel);
tiles.addEventListener('pointerout',cancel);
tiles.addEventListener('contextmenu',event => { if (event.target.closest('[data-held]')) event.preventDefault(); });
tiles.addEventListener('click',async event => {
  const button = event.target.closest('[data-tile]');
  if (!button || !state || locked || sending || !online || button.dataset.behavior === 'momentary') return;
  const press = starts.get(button);
  starts.delete(button);
  const long = event.detail > 0 && press?.end && press.end - press.time >= 600;
  void enqueuePress(button,button.dataset.hold || long ? 'hold' : 'tap');
});

function enqueuePress(button,gesture) {
  const target = {boardId:button.dataset.owner,tileId:button.dataset.tile,gesture};
  const pending = sequence.then(() => sendPress(target));
  sequence = pending.catch(() => {});
  return pending;
}

async function sendPress(target) {
  const release = target.gesture === 'up';
  if (!state || (!online || locked) && !release) return false;
  sending = true;
  render();
  say('');
  try {
    accept(await request('press',{...target,expected:state.revision},release));
    return true;
  } catch (error) {
    if (error.status === 401) unpaired();
    else if (error.status === 409) {
      await request('state').then(accept).catch(() => {});
      if (release && state) {
        try { accept(await request('press',{...target,expected:state.revision},true)); return true; } catch { /* show the changed state below */ }
      }
    }
    say(error.message);
    return false;
  } finally {
    sending = false;
    render();
  }
}
window.addEventListener('pagehide',() => { events?.close(); events = undefined; online = false; });
window.addEventListener('pageshow',event => { if (event.persisted && state) openEvents(); });

void request('state').then(value => { accept(value); openEvents(); }).catch(error => {
  if (error.status !== 401) say(error.message);
  unpaired();
});
