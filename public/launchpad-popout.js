import {bindLaunchpad, renderLaunchpad} from './launchpad.js';
import {bindWakeLock} from './pad-behaviors.js';
import {html} from './ui.js';

const $ = id => document.getElementById(`popout-${id}`);
const controls = $('controls');
const feedback = $('feedback');
const mode = new URLSearchParams(location.search).get('mode') === 'live' ? 'live' : 'rehearsal';
document.documentElement.dataset.mode = mode;
const suffix = mode === 'live' ? ' · Live' : ' · Rehearsal';
const route = mode === 'live' ? '?mode=live' : '';
let state;
let stream;
let locked = false;
let online = false;
let queue = Promise.resolve();
let boardId;
let lastMarkup;
const chat = $('chat');
const channel = $('chat-provider');
const chatMessages = $('chat-messages');
const chatStatus = $('chat-status');
let feed;
let desk;
let lastChatMarkup;
let lastChatOptions;

function notice(text) {
  feedback.textContent = text;
  feedback.hidden = !text;
}

function render() {
  $('state').textContent = (online ? 'Connected' : 'Connecting') + suffix;
  if (state) {
    const markup = renderLaunchpad({...state,mode},{compact:true,boardId});
    if (markup !== lastMarkup) {
      const active = document.activeElement;
      const selector = active?.dataset.padFocus ? `[data-pad-focus="${CSS.escape(active.dataset.padFocus)}"]` :
        active?.hasAttribute('data-popout-board') ? '[data-popout-board]' : null;
      controls.innerHTML = markup;
      lastMarkup = markup;
      if (selector) controls.querySelector(selector)?.focus({preventScroll:true});
    }
  }
  controls.inert = locked || !online;
}

async function json(url,options) {
  const response = await fetch(url,{cache:'no-store',...options});
  const result = await response.json();
  if (!response.ok) throw Object.assign(new Error(result?.error || 'Lyv! could not run this control.'),{status:response.status});
  return result;
}

function accept(next, replacing = false) {
  if (!(next?.show && Number.isInteger(next.revision))) return;
  online = true;
  if (replacing || next.revision >= (state?.revision ?? -1)) state = next;
  render();
}

function subscribe() {
  stream?.close();
  let reconnecting = true;
  stream = new EventSource('/api/events'+route);
  stream.addEventListener('state',event => {
    try { accept(JSON.parse(event.data),reconnecting); reconnecting = false; }
    catch { online = false; render(); }
  });
  stream.onerror = () => { reconnecting = true; online = false; render(); };
}

function execute(command) {
  const run = async () => {
    const release = command.gesture === 'up';
    if (!state || (!online || locked) && !release) return false;
    notice('');
    try {
      const {actionToken} = await json('/api/session');
      const headers = {'Content-Type':'application/json','X-Lyv-Action':actionToken};
      if (mode === 'live') headers['X-Lyv-Mode'] = 'live';
      const send = () => json('/api/commands',{method:'POST',headers,keepalive:release,body:JSON.stringify({revision:state.revision,command})});
      let next;
      try { next = await send(); }
      catch (error) {
        if (error.status !== 409 || !release) throw error;
        accept(await json('/api/state'+route),true);
        next = await send();
      }
      accept(next);
      return true;
    } catch (error) {
      notice(error.message);
      return false;
    }
  };
  const upcoming = queue.then(run);
  queue = upcoming.catch(() => {});
  return upcoming;
}

const releaseButtons = bindLaunchpad(controls,execute);
bindWakeLock($('wake'),feedback);
$('lock').addEventListener('click',() => {
  locked = !locked;
  if (locked) void releaseButtons();
  $('lock').textContent = locked ? 'Unlock controls' : 'Lock controls';
  $('lock').setAttribute('aria-pressed',String(locked));
  render();
});
controls.addEventListener('change',event => {
  if (event.target.hasAttribute('data-popout-board')) {
    void releaseButtons();
    boardId = event.target.value;
    render();
  }
});

function renderChat() {
  const selected = channel.value;
  const providers = new Map((desk?.providers ?? []).filter(provider => provider.label &&
    ['twitch','kick','youtube'].includes(provider.key)).map(provider => [provider.key,provider.name]));
  const options = '<option value="">All channels</option>'+[...providers].map(([key,name]) =>
    `<option value="${html(key)}">${html(name)}</option>`).join('');
  if (options !== lastChatOptions) {
    channel.innerHTML = options;
    channel.value = providers.has(selected) ? selected : '';
    lastChatOptions = options;
  }
  const selection = channel.value;
  const visible = (desk?.messages ?? []).filter(row => row.status === 'visible' && (!selection || row.provider === selection)).slice(-25).reverse();
  const messages = visible.map(row => `<li><small>${html(providers.get(row.provider) ?? row.provider)}</small>
    <strong>${html(row.name)}</strong><p>${html(row.text)}</p></li>`).join('');
  if (messages !== lastChatMarkup) {
    chatMessages.innerHTML = messages;
    lastChatMarkup = messages;
  }
  const message = visible.length ? '' : !desk ? 'Connecting to Live desk…' : providers.size ? 'Waiting for chat messages.' : 'Connect a chat channel in Live desk.';
  if (chatStatus.textContent !== message) chatStatus.textContent = message;
  chatStatus.hidden = !message;
}

function chatConnection() {
  feed?.close();
  feed = undefined;
  if (mode !== 'live' || !chat.open) return;
  feed = new EventSource('/api/events?view=live');
  feed.addEventListener('state',event => {
    try {
      const snapshot = JSON.parse(event.data);
      if (!Array.isArray(snapshot.providers) || !Array.isArray(snapshot.messages)) throw new Error();
      desk = snapshot;
      renderChat();
    }
    catch { chatStatus.textContent = 'Lyv! could not read the chat feed.'; chatStatus.hidden = false; }
  });
  feed.onerror = () => {
    chatStatus.textContent = 'Live desk reconnecting…';
    chatStatus.hidden = false;
  };
}

chat.hidden = mode !== 'live';
chat.addEventListener('toggle',chatConnection);
channel.addEventListener('change',renderChat);
window.addEventListener('pagehide',() => { stream?.close(); feed?.close(); });
window.addEventListener('pageshow',event => { if (event.persisted) { subscribe(); chatConnection(); } });
render();
subscribe();
