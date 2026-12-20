import {html, icon, navigation, timecode} from './ui.js';
import * as views from './views.js';
import {openEditor} from './editors.js';
import {bindAutomation} from './automation.js';
import {mountLiveDesk} from './live.js';
import {bindLaunchpad} from './launchpad.js';
import {quizFormCommand, refreshTimedControls, updateQuizOutputClock} from './quiz.js';
import {mountPadSetup} from './pad-setup.js';
import {mountMediaRoom} from './media-room.js';
import {mountFishing} from './fishing.js';
import {mountGames} from './games/desk.js';
import {mountObs} from './obs.js';

const overview = document.getElementById('content');
const nav = document.getElementById('navigation');
const pageTitle = document.getElementById('page-title');
const connection = document.getElementById('connection');
const feedback = document.getElementById('feedback');
const editor = document.getElementById('editor');
const clock = document.getElementById('clock');
const modeSelect = document.getElementById('workspace-mode');
const displayLink = document.getElementById('workspace-display');
const backupDialog = document.getElementById('backup-dialog');
const backupFile = document.getElementById('backup-file');
const backupStatus = document.getElementById('backup-status');
const backupRestore = document.getElementById('backup-restore');
let mode = new URLSearchParams(location.search).get('mode') === 'live' ? 'live' : 'rehearsal';
let closeObs;
let closeFishing;
let closeGames;
let modeRun = 0;
let sourceWidget = 'all';
let state;
let actionToken;
let busy = false;
let changingMode = false;
let saveFinished = Promise.resolve();
let displayedTab;
let events;
let dashboardEvents;
let dashboardSummary;
let dashboardPayload;
let sessionRequest;
let noticeTimer;
let closeLiveDesk;
let closeMediaRoom;
const drafts = new Map();
const expanded = new Set();
const forms = {};

const tab = () => {
  const key = location.hash.slice(1);
  return Object.hasOwn(navigation,key) ? key : 'dashboard';
};

const field = (form, name, value) => drafts.get(form)?.[name] ?? value;
const lines = value => value.split('\n').map(line => line.trim()).filter(Boolean);
const timeNow = () => Date.now();
const sourceWidgets = [['all','All visible widgets'],['lower-third','Lower third'],['countdown','Countdown'],
  ['goal','Goal'],['sponsor','Sponsor card'],['clock','Clock'],['graphic','Published graphic'],['chat','Featured chat'],
  ['poll','Poll'],['quiz','Quiz'],['games','Chat games'],['fishing','Fishing lake'],['title','Current show title']];

function sourceAddress() {
  const address = new URL('/display',location.origin);
  if (mode === 'live') address.searchParams.set('source','live');
  if (sourceWidget !== 'all') address.searchParams.set('widget',sourceWidget);
  return address;
}

function updateSource() {
  const address = sourceAddress();
  const field = overview.querySelector('[data-source-url]');
  if (!field) return;
  field.value = address.href;
  address.searchParams.set('monitor','1');
  overview.querySelector('[data-source-preview]').href = address.href;
}

function browserSources() {
  const choices = sourceWidgets.map(([value,label]) => `<option value="${value}"${sourceWidget === value ? ' selected' : ''}>${label}</option>`).join('');
  return `<section class="panel stack"><div class="panel-heading"><div><h2>Browser Sources</h2>
    <p>${mode === 'live' ? 'Copy a clean source to add the published widget to OBS.' : 'Use a rehearsal source in a private test scene.'}</p></div></div>
    <div class="field-row"><label>Show <select data-source-widget aria-label="Widget to show">${choices}</select></label>
      <label>Source URL <input data-source-url type="url" readonly></label></div>
    <div class="actions"><button type="button" data-source-copy>Copy source URL</button><a class="button quiet" data-source-preview target="_blank" rel="noopener">Open monitor ↗</a></div>
  </section>`;
}

function refreshMode() {
  modeSelect.value = mode;
  document.documentElement.dataset.mode = mode;
  displayLink.href = mode === 'live' ? '/display?source=live&monitor=1' : '/display?monitor=1';
  displayLink.textContent = mode === 'live' ? 'Open live display ↗' : 'Open rehearsal display ↗';
}

async function switchMode(next) {
  if (changingMode || next === mode) return refreshMode();
  changingMode = true;
  overview.inert = true;
  if (busy) await saveFinished;
  await releaseLaunchpadButtons();
  overview.inert = false;
  changingMode = false;
  mode = next;
  modeRun++;
  const url = new URL(location.href);
  if (mode === 'live') url.searchParams.set('mode','live');
  else url.searchParams.delete('mode');
  history.replaceState(null,'',url);
  editor.close();
  closeLiveDesk?.(); closeLiveDesk = undefined;
  closeMediaRoom?.(); closeMediaRoom = undefined;
  closeObs?.(); closeObs = undefined;
  closeFishing?.(); closeFishing = undefined;
  closeGames?.(); closeGames = undefined;
  events?.close();
  state = undefined;
  drafts.clear();
  expanded.clear();
  displayedTab = undefined;
  overview.innerHTML = '<section class="panel"><p role="status">Opening this control mode…</p></section>';
  refreshMode();
  showFeedback('');
  render();
  void load();
  subscribe();
}

function showFeedback(message, error = false) {
  clearTimeout(noticeTimer);
  feedback.textContent = message;
  feedback.hidden = !message;
  feedback.dataset.error = String(error);
  if (message && !error) noticeTimer = setTimeout(() => { feedback.hidden = true; }, 3600);
}

function connected(value, label = value ? 'Connected' : 'Reconnecting') {
  document.documentElement.dataset.connected = String(value);
  connection.textContent = label;
}

function focusKey(element) {
  if (!(element instanceof HTMLElement)) return null;
  if (element.name && element.form?.dataset.form) {
    return `[data-form="${CSS.escape(element.form.dataset.form)}"] [name="${CSS.escape(element.name)}"]`;
  }
  if (element.name && element.form?.hasAttribute('data-automation-form')) {
    return `[data-automation-form][data-rule="${CSS.escape(element.form.dataset.rule)}"] [name="${CSS.escape(element.name)}"]`;
  }
  for (const key of ['data-command','data-editor','data-destination','data-checklist','data-export','data-details','data-pad-focus']) {
    if (!element.hasAttribute(key)) continue;
    const secondary = key === 'data-editor' ? `[data-id="${CSS.escape(element.dataset.id)}"]` : '';
    return `[${key}="${CSS.escape(element.getAttribute(key))}"]${secondary}`;
  }
  const details = element.closest('details[data-details]');
  return details && element.tagName === 'SUMMARY' ? `[data-details="${CSS.escape(details.dataset.details)}"] summary` : null;
}

function dashboardConnection(active) {
  if (!active) {
    dashboardEvents?.close();
    dashboardEvents = dashboardSummary = dashboardPayload = undefined;
  } else if (!dashboardEvents) {
    dashboardEvents = new EventSource('/api/events?view=live-overview');
    dashboardEvents.addEventListener('state', event => {
      if (dashboardPayload === event.data) return;
      dashboardSummary = JSON.parse(event.data);
      dashboardPayload = event.data;
      render();
    });
    dashboardEvents.onerror = () => {
      if (!dashboardSummary) return;
      dashboardSummary = dashboardPayload = undefined;
      render();
    };
  }
}

function render() {
  const current = tab();
  dashboardConnection(current === 'dashboard' && mode === 'live');
  const sameTab = current === displayedTab;
  const active = document.activeElement;
  const key = sameTab && overview.contains(active) ? focusKey(active) : null;
  const caret = key && (active instanceof HTMLTextAreaElement || active instanceof HTMLInputElement) ? [active.selectionStart,active.selectionEnd] : null;
  for (const item of nav.querySelectorAll('a')) {
    if (item.hash === '#'+current) item.setAttribute('aria-current','page');
    else item.removeAttribute('aria-current');
  }
  pageTitle.textContent = navigation[current][0];
  document.title = `Lyv! · ${navigation[current][0]}`;
  if (current !== 'livedesk' && closeLiveDesk) { closeLiveDesk(); closeLiveDesk = undefined; }
  if (current !== 'fishing' && closeFishing) { closeFishing(); closeFishing = undefined; }
  if (current !== 'games' && closeGames) { closeGames(); closeGames = undefined; }
  if (current !== 'guests' && closeMediaRoom) { closeMediaRoom(); closeMediaRoom = undefined; }
  if (current !== 'obs' && closeObs) { closeObs(); closeObs = undefined; }
  if (mode === 'rehearsal' && ['livedesk','obs'].includes(current)) {
    if (!sameTab) overview.innerHTML = '<section class="panel"><p>Rehearsal controls use a separate workspace. Switch to Live to operate connected accounts or OBS.</p><button type="button" class="primary" data-switch-live>Switch to Live</button></section>';
    displayedTab = current;
    return;
  }
  if (current === 'livedesk') {
    if (!closeLiveDesk) closeLiveDesk = mountLiveDesk(overview,{json,session,workspace:() => state});
    displayedTab = current;
    updateClocks();
    return;
  }
  if (current === 'games' && state) {
    if (!closeGames) closeGames = mountGames(overview,{json,session,mode,send});
    displayedTab = current;
    return;
  }
  if (current === 'fishing' && state) {
    if (!closeFishing) closeFishing = mountFishing(overview,{json,session,mode,send});
    displayedTab = current;
    return;
  }
  if (current === 'obs') {
    if (!closeObs) closeObs = mountObs(overview,{json,session});
    displayedTab = current;
    return;
  }
  if (current === 'guests') {
    if (!closeMediaRoom) closeMediaRoom = mountMediaRoom(overview,{json,session,mode});
    displayedTab = current;
    updateClocks();
    return;
  }
  if (state) {
    for (const item of overview.querySelectorAll('details[data-details]:not([data-rule-edit])')) {
      if (item.open) expanded.add(item.dataset.details);
      else expanded.delete(item.dataset.details);
    }
    overview.innerHTML = views[current](current === 'dashboard' ? {...state,live:dashboardSummary} : state,field);
    if (current === 'widgets') { overview.insertAdjacentHTML('afterbegin',browserSources()); updateSource(); }
    if (current === 'audience') bindAutomation(overview,saveAutomation,mode,render);
    if (current === 'launchpad') mountPadSetup(overview,{json,session,mode});
    for (const item of overview.querySelectorAll('details[data-details]:not([data-rule-edit])')) {
      item.open = expanded.has(item.dataset.details);
    }
    if (key) {
      const target = overview.querySelector(key);
      target?.focus({preventScroll:true});
      if (caret?.[0] !== null && caret?.[0] !== undefined) target?.setSelectionRange?.(...caret);
    }
  }
  displayedTab = current;
  updateClocks();
}

function updateClocks() {
  clock.textContent = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'});
  for (const timer of overview.querySelectorAll('[data-timer]')) {
    const deadline = Number(timer.dataset.end);
    if (deadline) timer.textContent = timecode((deadline-timeNow()) / 1000);
  }
  if (displayedTab === 'quiz') updateQuizOutputClock(overview);
  refreshTimedControls(overview,timeNow());
}

function accept(snapshot) {
  if (!snapshot?.room || !snapshot?.show || !Number.isSafeInteger(snapshot.revision)) return;
  if ((snapshot.mode ?? 'rehearsal') !== mode) return;
  if (state && snapshot.revision <= state.revision) return;
  state = snapshot;
  render();
}

async function json(path, options) {
  const response = await fetch(path,{cache:'no-store', ...options});
  const result = await response.json().catch(() => null);
  if (!response.ok || !result) {
    const error = new Error(result?.error || 'Lyv! could not reach the local control room. Try reconnecting.');
    error.status = response.status;
    throw error;
  }
  return result;
}

async function session() {
  if (actionToken) return actionToken;
  if (!sessionRequest) sessionRequest = json('/api/session').then(value => {
    if (typeof value.actionToken !== 'string') throw new Error('The local service could not open an operator session.');
    actionToken = value.actionToken;
    return actionToken;
  }).finally(() => { sessionRequest = null; });
  return sessionRequest;
}

async function load() {
  const requested = modeRun;
  try {
    const snapshot = await json(`/api/state?mode=${mode}`);
    if (requested !== modeRun) return;
    accept(snapshot);
    connected(true);
  } catch (error) {
    if (requested !== modeRun) return;
    connected(false,'Offline');
    if (!state && tab() !== 'guests') overview.innerHTML = '<section class="panel empty"><h2>Control room is offline</h2><p>Open Lyv! on this computer to reconnect.</p><button type="button" data-reconnect>Try again</button></section>';
    showFeedback(error.message,true);
  }
}

function subscribe() {
  events?.close();
  let reconnected = false;
  events = new EventSource(`/api/events?mode=${mode}`);
  events.addEventListener('state', event => {
    try {
      const next = JSON.parse(event.data);
      if (reconnected && state && next.revision < state.revision) {
        state = undefined;
        actionToken = undefined;
      }
      reconnected = false;
      const first = !state;
      accept(next);
      connected(true);
      if (first && feedback.dataset.error === 'true') showFeedback('');
    } catch {
      connected(false);
    }
  });
  events.onerror = () => { reconnected = true; connected(false); actionToken = undefined; };
}

async function send(command) {
  const release = command.gesture === 'up';
  while (release && busy) await saveFinished;
  if (!state) throw new Error('Connect to the local service before using this control.');
  if (busy || changingMode && !release) throw new Error('Wait for the current action to finish.');
  busy = true;
  let finishSave;
  saveFinished = new Promise(resolve => { finishSave = resolve; });
  document.documentElement.dataset.saving = 'true';
  try {
    const token = await session();
    accept(await json('/api/commands',{
      method:'POST',
      keepalive:release,
      headers:{'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':mode},
      body:JSON.stringify({revision:state.revision,command}),
    }));
  } catch (error) {
    if (error.status === 403) actionToken = undefined;
    if (error.status === 409) await load();
    throw error;
  } finally {
    busy = false;
    document.documentElement.dataset.saving = 'false';
    finishSave();
  }
}

async function execute(command) {
  try {
    try { await send(command); }
    catch (error) {
      if (error.status !== 409 || command.gesture !== 'up') throw error;
      await send(command);
    }
    showFeedback('Updated.');
    return true;
  } catch (error) {
    render();
    showFeedback(error.message,true);
    return false;
  }
}

const releaseLaunchpadButtons = bindLaunchpad(overview,execute);

async function saveAutomation(command) {
  await send(command);
  showFeedback('Rule saved.');
}

function exportPlan(id) {
  const plan = state.show.plans.find(item => item.id === id);
  if (!plan) {
    showFeedback('This plan is no longer available.',true);
    return;
  }
  const document = {name:plan.name,cues:plan.cues};
  downloadJson(document,(plan.name.replace(/[^\w-]+/g,'-').replace(/^-|-$/g,'') || 'cue-plan')+'.json');
}

function downloadJson(value,name) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)],{type:'application/json'}));
  const download = document.createElement('a');
  download.href = url;
  download.download = name;
  download.click();
  setTimeout(() => URL.revokeObjectURL(url),1000);
}

async function importPlan(input) {
  const file = input.files?.[0];
  if (!file) return;
  if (file.size > 1024 * 1024) {
    showFeedback('Choose an exported JSON plan smaller than 1 MB.',true);
    input.value = '';
    return;
  }
  try {
    const parsed = JSON.parse(await file.text());
    const item = parsed?.plan ?? parsed;
    const name = item?.name ?? item?.title;
    if (typeof name !== 'string' || !Array.isArray(item.cues)) throw new Error('Choose an exported Lyv! or Mymio cue plan.');
    const cues = item.cues.map(row => ({title:row?.title,script:row?.script ?? '',seconds:row?.seconds ?? null}));
    await send({type:'plan.save',name,cues});
    showFeedback('Imported '+name+'.');
  } catch (error) {
    showFeedback(error instanceof SyntaxError ? 'This file could not be read as a JSON cue plan.' : error.message,true);
  } finally {
    input.value = '';
  }
}

forms.message = value => ({type:'audience.submit',name:value.name,text:value.text,platform:value.platform});
forms.filters = value => ({type:'audience.filters',words:lines(value.words)});
forms.sponsor = value => ({type:'widget.update',id:'sponsor',data:{title:value.title,text:value.text}});
forms.clock = value => ({type:'widget.update',id:'clock',data:{title:value.title}});
forms.graphic = value => ({type:'graphic.stage',title:value.title,text:value.text,theme:value.theme});
forms.poll = value => ({type:'poll.create',question:value.question,options:lines(value.options),...(value.correct ? {correct:Number(value.correct)-1} : {})});
forms.vote = value => ({type:'poll.vote',id:value.id,voter:value.voter});
forms.lowerThird = value => ({type:'widget.update',id:'lowerThird',data:{text:value.text}});
forms.timer = value => ({type:'widget.update',id:'timer',data:{title:value.title,duration:Number(value.duration)}});
forms.goal = value => ({type:'widget.update',id:'goal',data:{title:value.title,target:Number(value.target)}});

overview.addEventListener('click', event => {
  const control = event.target.closest('button');
  if (!control) return;
  if (control.hasAttribute('data-reconnect')) {
    showFeedback('');
    void load();
    subscribe();
    return;
  }
  if (control.hasAttribute('data-switch-live')) return switchMode('live');
  if (!state) return;
  if (control.hasAttribute('data-source-copy')) {
    const input = overview.querySelector('[data-source-url]');
    if (navigator.clipboard?.writeText) void navigator.clipboard.writeText(input.value).then(() => showFeedback('Source URL copied.'),() => {input.focus();input.select();});
    else { input.focus(); input.select(); }
  } else if (control.hasAttribute('data-command')) {
    const command = JSON.parse(control.dataset.command);
    void execute(command).then(ok => { if (ok && command.type === 'schedule.load-setup' && tab() === 'schedule') location.hash = 'cues'; });
  }
  else if (control.hasAttribute('data-editor')) openEditor(editor,state,control.dataset.editor,control.dataset.id,send);
  else if (control.hasAttribute('data-export')) exportPlan(control.dataset.export);
});

overview.addEventListener('input', event => {
  const {form,name,value,type,checked} = event.target;
  if (!form?.dataset.form || !name) return;
  drafts.set(form.dataset.form,{...drafts.get(form.dataset.form),[name]:type === 'checkbox' ? checked : value});
});

overview.addEventListener('change', event => {
  const input = event.target;
  if (input.hasAttribute('data-source-widget') && sourceWidgets.some(([value]) => value === input.value)) {
    sourceWidget = input.value;
    updateSource();
  }
  if (input.dataset.destination) void execute({type:'destination.set',id:input.dataset.destination,status:input.value});
  if (input.dataset.checklist) void execute({type:'checklist.toggle',id:input.dataset.checklist,done:input.checked});
  if (input.id === 'import-plan') void importPlan(input);
});

overview.addEventListener('submit', async event => {
  const form = event.target;
  const key = form.dataset.form;
  if (!Object.hasOwn(forms,key) && !key?.startsWith('quiz-')) return;
  event.preventDefault();
  const before = drafts.get(key);
  try {
    const values = Object.fromEntries(new FormData(form));
    const command = forms[key] ? forms[key](values) : quizFormCommand(key,values);
    if (!command) return;
    await send(command);
    if (drafts.get(key) === before) drafts.delete(key);
    render();
    showFeedback('Saved.');
  } catch (error) {
    showFeedback(error.message,true);
  }
});

nav.innerHTML = Object.entries(navigation).map(([name,[label,path]]) =>
  `<a class="nav-link" href="#${name}">${icon(path)}${html(label)}</a>`).join('');
pageTitle.tabIndex = -1;
modeSelect.addEventListener('change',() => switchMode(modeSelect.value));
document.getElementById('workspace-backup').addEventListener('click',() => {
  backupStatus.textContent = '';
  backupFile.value = '';
  backupRestore.disabled = true;
  backupDialog.showModal();
});
backupFile.addEventListener('change',() => {backupRestore.disabled = !backupFile.files.length;});
document.getElementById('backup-download').addEventListener('click',async () => {
  try {
    const backup = await json('/api/workspace/backup',{headers:{'X-Lyv-Action':await session()}});
    downloadJson(backup,`lyv-workspace-${new Date().toLocaleDateString('en-CA')}.json`);
    backupStatus.textContent = 'Workspace backup downloaded.';
  } catch (error) { backupStatus.textContent = error.message; }
});
backupRestore.addEventListener('click',async () => {
  const file = backupFile.files?.[0];
  if (!file || !state || busy) return;
  if (file.size > 16*1024*1024) { backupStatus.textContent = 'Choose a Lyv! backup smaller than 16 MB.'; return; }
  busy = true;
  backupRestore.disabled = true;
  try {
    const backup = JSON.parse(await file.text());
    const next = await json('/api/workspace/backup',{method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':await session(),'X-Lyv-Mode':mode},body:JSON.stringify({revision:state.revision,backup})});
    accept(next);
    backupFile.value = '';
    backupStatus.textContent = 'Workspace restored. Live graphics are off until published again.';
  } catch (error) {
    if (error.status === 409) await load();
    backupStatus.textContent = error instanceof SyntaxError ? 'This file is not a valid JSON backup.' : error.message;
  } finally { busy = false; backupRestore.disabled = !backupFile.files.length; }
});
window.addEventListener('hashchange', () => {
  if (tab() === displayedTab) return;
  showFeedback('');
  render();
  window.scrollTo(0,0);
  pageTitle.focus({preventScroll:true});
});
window.addEventListener('pagehide', () => {
  events?.close();
  dashboardConnection(false);
  if (closeFishing) { closeFishing(); closeFishing = undefined; }
  if (closeGames) { closeGames(); closeGames = undefined; }
  if (closeMediaRoom) { closeMediaRoom(); closeMediaRoom = undefined; }
});
window.addEventListener('pageshow', event => {
  if (event.persisted) { render(); subscribe(); }
});
refreshMode();
render();
setInterval(updateClocks,500);
void load();
subscribe();
