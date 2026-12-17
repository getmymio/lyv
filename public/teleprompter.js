import {html} from './ui.js';

const $ = name => document.getElementById('prompt-'+name);
const modeQuery = new URLSearchParams(location.search).get('mode') === 'live' ? '?mode=live' : '';
const controls = Object.fromEntries(['status','source','plans','cues','cue-options','manual','input','fullscreen',
  'speed','speed-value','size','size-value','mirror','play','reset','title','position','reader','script','reader-only','settings','back']
  .map(name => [name,$(name)]));
const storageKey = modeQuery ? 'lyv-prompter-live' : 'lyv-prompter-rehearsal';
const scriptKeyForTab = `${storageKey}-script`;
let show;
let latestRevision = -1;
let stream;
let available = false;
let scriptKey;
let animation = 0;
let scrollCursor = 0;
let previousFrame = 0;

function applyReaderSettings() {
  controls['speed-value'].textContent = controls.speed.value;
  controls['size-value'].textContent = controls.size.value;
  controls.script.style.setProperty('--reading-size',controls.size.value+'px');
  controls.reader.dataset.mirror = String(controls.mirror.checked);
  position();
}

function saveReaderSettings() {
  try {
    localStorage.setItem(storageKey,JSON.stringify({speed:controls.speed.value,size:controls.size.value,mirror:controls.mirror.checked}));
  } catch { /* The reader can still work without browser storage. */ }
}

function saveScriptDraft() {
  try { sessionStorage.setItem(scriptKeyForTab,JSON.stringify({source:controls.source.value,text:controls.input.value})); }
  catch { /* Pasting still works when session storage is unavailable. */ }
}

function toggleReaderOnly() {
  const hidden = !controls.settings.hidden;
  controls.settings.hidden = hidden;
  document.body.dataset.readerOnly = String(hidden);
  controls['reader-only'].setAttribute('aria-expanded',String(!hidden));
  controls['reader-only'].textContent = hidden ? 'Show controls' : 'Hide controls';
  if (hidden) controls.reader.focus({preventScroll:true});
  position();
}

controls.back.href = '/'+modeQuery+'#cues';
try {
  const saved = JSON.parse(localStorage.getItem(storageKey) ?? '{}');
  if (Number.isFinite(Number(saved?.speed))) controls.speed.value = saved.speed;
  if (Number.isFinite(Number(saved?.size))) controls.size.value = saved.size;
  controls.mirror.checked = saved?.mirror === true;
  const draft = JSON.parse(sessionStorage.getItem(scriptKeyForTab) ?? '{}');
  if (typeof draft?.text === 'string') controls.input.value = draft.text.slice(0,24000);
  if (draft?.source === 'manual') controls.source.value = 'manual';
} catch { /* Use the default settings when saved values are unavailable. */ }

function options(items, selected) {
  return items.map(item => `<option value="${html(item.id)}"${item.id === selected ? ' selected' : ''}>${html(item.name ?? item.title)}</option>`).join('');
}

function showConnection(online) {
  available = online;
  controls.status.textContent = online ? 'Connected to Cue Cards' : 'Cue Cards reconnecting';
}

function position() {
  const maximum = controls.reader.scrollHeight - controls.reader.clientHeight;
  controls.position.textContent = scriptKey && controls.play.disabled === false && maximum > 0
    ? `${Math.round(Math.min(1,controls.reader.scrollTop / maximum) * 100)}%` : '';
}

function stopScrolling() {
  if (animation) cancelAnimationFrame(animation);
  animation = 0;
  previousFrame = 0;
  controls.play.textContent = 'Start scrolling';
}

function render() {
  const mode = controls.source.value;
  controls.manual.hidden = mode !== 'manual';
  controls['cue-options'].hidden = mode !== 'browse';
  const plan = show?.plans.find(item => item.id === (mode === 'browse'
    ? controls.plans.value : show.run?.planId ?? show.planId)) ??
    show?.plans.find(item => item.id === show.planId) ?? show?.plans[0];
  const cue = mode === 'follow' ? plan?.cues[show?.run?.index ?? 0] :
    plan?.cues.find(item => item.id === controls.cues.value) ?? plan?.cues[0];
  if (mode === 'browse') {
    controls.plans.innerHTML = options(show?.plans ?? [],plan?.id);
    controls.cues.innerHTML = options(plan?.cues ?? [],cue?.id);
  }
  const script = mode === 'manual' ? controls.input.value : cue?.script;
  const key = JSON.stringify([mode,mode === 'manual' ? null : [plan?.id,cue?.id],script]);
  controls.title.textContent = mode === 'manual' ? 'Pasted script' : cue?.title || 'Script';
  controls.play.disabled = !script?.trim();
  controls.reset.disabled = controls.play.disabled;
  if (key === scriptKey) return;
  scriptKey = key;
  controls.script.textContent = script?.trim() || (mode === 'manual' ? 'Paste text in the script field to begin.' :
    !available && !show ? 'Connect Lyv! to follow a cue, or select Paste a script.' :
      cue ? 'This cue has no saved script. Add notes in Cue Cards or paste your own text here.' : 'Create a cue in Lyv! or paste a script.');
  controls.reader.scrollTop = 0;
  scrollCursor = 0;
  if (controls.play.disabled) stopScrolling();
  position();
}

function accept(value, allowRestart = false) {
  if (!value?.show?.plans || !Number.isSafeInteger(value.revision) || value.revision < latestRevision && !allowRestart) return;
  latestRevision = value.revision;
  showConnection(true);
  if (controls.source.value === 'follow' && show?.run && !value.show.run) stopScrolling();
  show = value.show;
  render();
}

function subscribe() {
  stream?.close();
  let reconnecting = false;
  stream = new EventSource('/api/events'+modeQuery);
  stream.addEventListener('state',event => {
    try {
      accept(JSON.parse(event.data),reconnecting);
      reconnecting = false;
    } catch {
      showConnection(false);
    }
  });
  stream.onerror = () => {
    reconnecting = true;
    showConnection(false);
    render();
  };
}

function step(now) {
  const elapsed = previousFrame ? Math.min(80,now - previousFrame) : 0;
  previousFrame = now;
  const maximum = controls.reader.scrollHeight - controls.reader.clientHeight;
  scrollCursor = Math.min(maximum,scrollCursor + Number(controls.speed.value) * elapsed / 1000);
  controls.reader.scrollTop = scrollCursor;
  if (scrollCursor >= maximum) stopScrolling();
  else animation = requestAnimationFrame(step);
}

function toggleScrolling() {
  if (controls.play.disabled) return;
  if (animation) {
    stopScrolling();
    return;
  }
  if (controls.reader.scrollTop >= controls.reader.scrollHeight - controls.reader.clientHeight - 1) {
    controls.reader.scrollTop = 0;
  }
  scrollCursor = controls.reader.scrollTop;
  controls.play.textContent = 'Pause scrolling';
  animation = requestAnimationFrame(step);
}

function backToStart() {
  controls.reader.scrollTop = 0;
  scrollCursor = 0;
  position();
}

controls.source.addEventListener('change',() => { stopScrolling();saveScriptDraft();render(); });
controls.plans.addEventListener('change',() => { controls.cues.value = ''; render(); });
controls.cues.addEventListener('change',render);
controls.input.addEventListener('input',() => { saveScriptDraft();render(); });
for (const control of [controls.speed,controls.size,controls.mirror]) control.addEventListener('input',() => {
  applyReaderSettings();
  saveReaderSettings();
});
controls['reader-only'].addEventListener('click',toggleReaderOnly);
controls.play.addEventListener('click',toggleScrolling);
controls.reset.addEventListener('click',backToStart);
controls.reader.addEventListener('scroll',position,{passive:true});
controls.reader.addEventListener('wheel',stopScrolling,{passive:true});
controls.reader.addEventListener('touchstart',stopScrolling,{passive:true});
controls.fullscreen.addEventListener('click',async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {
    controls.status.textContent = 'The browser could not open full screen.';
  }
});
controls.fullscreen.hidden = !document.fullscreenEnabled;
document.addEventListener('fullscreenchange',() => {
  controls.fullscreen.textContent = document.fullscreenElement ? 'Leave full screen' : 'Full screen';
});
document.addEventListener('keydown',event => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.target.closest?.('input,textarea,select,button,a')) return;
  if (event.key.toLowerCase() === 'h') toggleReaderOnly();
  else if (event.key === ' ') toggleScrolling();
  else if (event.key === 'Home') backToStart();
  else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
    stopScrolling();
    controls.reader.scrollBy(0,event.key === 'ArrowDown' ? 70 : -70);
  } else return;
  event.preventDefault();
});
document.addEventListener('visibilitychange',() => { if (document.hidden) stopScrolling(); });
window.addEventListener('pagehide',() => { stream?.close(); stopScrolling(); });
window.addEventListener('pageshow',event => { if (event.persisted) subscribe(); });

applyReaderSettings();
render();
subscribe();
