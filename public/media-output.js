import {openMediaReceiver, readMediaLink} from './media-peer.js';

let {key, monitor} = readMediaLink();
const video = document.getElementById('program');
const status = document.getElementById('output-status');
const retry = document.getElementById('retry-output');
const audio = document.getElementById('enable-audio');
let session, retryTimer, generation = 0, attempts = 0;
const controls = document.getElementById('output-controls');
controls.hidden = !monitor;

function connect() {
  const current = ++generation;
  clearTimeout(retryTimer);
  retryTimer = undefined;
  session?.close();
  if (!key) { status.textContent = 'Use the OBS source link from Lyv!.'; return; }
  session = openMediaReceiver({role: 'output', key, monitor, video, onStatus: event => {
    if (current !== generation) return;
    status.textContent = event.message;
    audio.hidden = !event.audioBlocked;
    const lost = ['error','closed','disconnected'].includes(event.phase);
    retry.hidden = !lost;
    if (!lost) {
      clearTimeout(retryTimer);
      retryTimer = undefined;
      if (event.phase === 'connected') attempts = 0;
    } else if (retryTimer === undefined) {
      const delay = Math.min(30_000, (event.phase === 'disconnected' ? 5000 : 1200) * 2**attempts);
      attempts = Math.min(attempts+1,5);
      retryTimer = setTimeout(connect,delay);
    }
  }});
}

retry.addEventListener('click', connect);
audio.addEventListener('click', () => session?.allowAudio());
window.addEventListener('pagehide', () => {
  generation++;
  clearTimeout(retryTimer);
  retryTimer = undefined;
  session?.close();
});
window.addEventListener('pageshow', event => { if (event.persisted) connect(); });
window.addEventListener('hashchange', () => {
  const next = readMediaLink();
  controls.hidden = !next.monitor;
  if (next.key !== key || next.monitor !== monitor) {
    ({key,monitor} = next);
    attempts = 0;
    connect();
  }
});
connect();
