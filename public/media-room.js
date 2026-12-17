import {badge, html, icon} from './ui.js';

const cameraIcon = '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="m15 10 5-3a1 1 0 0 1 1 1v8a1 1 0 0 1-1 1l-5-3"/>';
const phoneIcon = '<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>';

const kindName = kind => kind === 'phone' ? 'Phone camera' : 'Video guest';
const viewStatus = feed => {
  if (!feed.connected) return ['Waiting for connection','warn'];
  if (!feed.onAir) return ['Backstage',''];
  if (feed.playing) return [feed.audioBlocked ? 'OBS video playing · Audio blocked' : 'OBS playing',feed.audioBlocked ? 'warn' : 'good'];
  return [feed.viewers ? 'Take live requested · Waiting for video' : 'Take live requested · Open OBS source','warn'];
};
const sourcesOf = slot => [['camera',slot.camera ?? slot], ...(slot.screen ? [['screen',slot.screen]] : [])];
const sourceName = source => source === 'screen' ? 'Screen share' : 'Camera';
const unsavedHostRecordings = new Map();
globalThis.window?.addEventListener('beforeunload',event => {
  if (unsavedHostRecordings.size) {
    event.preventDefault();
    event.returnValue = '';
  }
});

function safeOrigin(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && url.origin === value ? value : '';
  } catch { return ''; }
}

function panel() {
  return `<div class="stack media-room" data-media-room>
    <div class="panel media-room-bar">
      <div><h2>Bring another camera on stream</h2><p class="helper">Invite a guest or use your phone as a second camera. Check the feed backstage, then take it live in OBS.</p></div>
      <div class="actions"><button type="button" class="primary" data-media-action="guest">${icon(cameraIcon)} Invite guest</button>
        <button type="button" data-media-action="phone">${icon(phoneIcon)} Add phone camera</button></div>
    </div>
    <details class="panel media-room-network" data-network>
      <summary>Guest access <span class="badge" data-network-badge>Checking…</span></summary>
      <div class="media-network-body">
        <p class="helper" data-network-guide></p>
        <div class="actions" data-tunnel-actions>
          <button type="button" data-media-action="tunnel.start">Create temporary HTTPS link</button>
          <button type="button" class="quiet" data-media-action="tunnel.stop" hidden>Close managed link</button>
        </div>
        <p class="helper" data-tunnel-info>Lyv! may download a small Cloudflare helper the first time you create a temporary link.</p>
        <p class="helper" data-tunnel-install hidden>Install <a href="https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/downloads/" target="_blank" rel="noopener noreferrer">Cloudflare Tunnel</a> to create a temporary link, or use your own HTTPS address.</p>
        <p class="helper" data-tunnel-message role="status" hidden></p>
        <details class="media-room-advanced" data-manual-network>
          <summary>Use your own HTTPS address</summary>
          <p class="helper">Point an HTTPS tunnel or reverse proxy at the guest listener <code data-listener-address></code>. Share the resulting invitation with your guest. Keep Lyv! running while they connect.</p>
          <form data-media-form="address" autocomplete="off">
            <label>Public HTTPS address <input name="address" type="url" placeholder="https://guest.example.org" spellcheck="false" autocomplete="off"></label>
            <div class="actions"><button type="submit">Save HTTPS address</button><button type="button" class="quiet" data-media-action="address.clear">Use this computer only</button></div>
          </form>
        </details>
        <details class="media-room-advanced">
          <summary>Connection fallback (STUN / TURN)</summary>
          <p class="helper">If a guest joins but their video stays disconnected, your networks may need a TURN relay. Ask your TURN provider for the server URL and credentials. Reopen existing feeds after saving.</p>
          <form data-media-form="ice" autocomplete="off">
            <div class="field-row"><label>STUN URL <input name="stun" placeholder="stun:stun.example.org:3478" spellcheck="false"></label>
              <label>TURN URL <input name="turn" placeholder="turns:relay.example.org:5349" spellcheck="false"></label></div>
            <div class="field-row"><label>TURN username <input name="username" autocomplete="off"></label>
              <label>TURN password <input name="credential" type="password" autocomplete="new-password"></label></div>
            <div class="actions"><button type="submit">Save connection settings</button></div>
          </form>
        </details>
      </div>
    </details>
    <p class="media-room-notice" data-media-notice role="status" hidden></p>
    <div class="media-room-layout">
      <section class="panel media-room-feeds" aria-labelledby="media-feeds-title">
        <div class="panel-heading"><div><h2 id="media-feeds-title">Cameras</h2><p data-slot-count>Checking the room…</p></div></div>
        <div class="media-room-feed-list" data-slot-list></div>
        <div class="actions"><button type="button" class="quiet small" data-media-action="clear" hidden>End session</button></div>
        <details class="media-room-advanced">
          <summary>Camera presets</summary>
          <p class="helper">Save reusable OBS addresses and camera names in a private preset file.</p>
          <div class="actions"><button type="button" class="small" data-media-action="preset.export">Download presets</button>
          <button type="button" class="small" data-media-action="preset.import">Restore presets</button></div>
          <input type="file" data-preset-file accept=".json,application/json" hidden>
        </details>
      </section>
      <section class="panel media-room-stage" aria-label="Backstage preview">
        <div class="media-room-empty empty" data-stage-empty>${icon(cameraIcon)}<h2>Backstage preview</h2><p>Invite a guest or add a phone camera to open the preview.</p></div>
        <div data-stage-content hidden>
          <div class="panel-heading"><div><h2 data-stage-name></h2><p data-stage-kind></p></div><span class="badge" data-stage-badge></span></div>
          <div class="actions media-source-picker" data-source-picker hidden aria-label="Guest video source">
            <button type="button" class="quiet" data-source="camera">Camera</button>
            <button type="button" class="quiet" data-source="screen">Screen share</button>
          </div>
          <div class="media-stage-video">
            <video autoplay playsinline muted aria-label="Private camera preview"></video>
            <div data-video-hint><p data-video-state>Preview is off.</p></div>
          </div>
          <p class="media-preview-status helper" data-preview-status role="status" hidden></p>
          <div class="actions media-room-performance">
            <button type="button" class="quiet" data-media-action="preview">Start private preview</button>
            <button type="button" class="quiet" data-media-action="audio" aria-pressed="false">Listen to preview</button>
            <button type="button" class="quiet" data-media-action="talk" aria-pressed="false">Talk to guest</button>
            <button type="button" class="primary" data-media-action="stage">Take live</button>
            <button type="button" data-media-action="mute">Mute OBS audio</button>
            <button type="button" class="quiet" data-media-action="record">Record on host</button>
          </div>
          <p class="helper" data-record-help hidden></p>
          <p class="helper" data-stage-mode hidden>Preview and record in Rehearsal. <button type="button" class="small" data-switch-live>Switch to Live</button> to send this feed to OBS.</p>
          <div class="media-room-links">
            <div><h3 data-invite-title>Guest invitation</h3><p class="helper" data-invite-help></p>
              <div class="actions"><button type="button" class="small" data-media-action="copyInvite">Copy invite</button><a class="button quiet small" data-open-invite target="_blank" rel="noopener noreferrer">Open test invite ↗</a><button type="button" class="small" data-media-action="renew" hidden>Replace expired invite</button></div>
            </div>
            <div><h3 data-output-title>OBS Browser Source</h3><p class="helper">Add this address as a Browser source. It stays the same when a guest reconnects or Lyv! restarts.</p>
              <div class="actions"><button type="button" class="small" data-media-action="copyOutput">Copy OBS URL</button><a class="button quiet small" data-open-output target="_blank" rel="noopener noreferrer">Open output ↗</a></div>
            </div>
          </div>
          <details class="media-room-advanced media-room-camera-options"><summary>Camera access</summary>
            <div class="actions"><button type="button" class="small" data-media-action="rename">Rename</button><button type="button" class="small" data-media-action="rotate">Replace invite link</button><button type="button" class="small danger" data-media-action="remove">Remove camera</button></div>
          </details>
        </div>
      </section>
    </div>
    <details class="panel media-room-multiview" data-multiview>
      <summary>Multiview</summary>
      <p class="helper">Private, muted previews of each connected camera and screen.</p>
      <div class="media-monitor-grid" data-monitor-grid></div>
    </details>
    <details class="panel media-room-recordings" data-recordings hidden>
      <summary>Host recordings</summary>
      <p class="helper">Guest-approved recordings are saved on this computer. Camera and screen files include their capture time for alignment.</p>
      <div class="actions"><button type="button" class="small" data-media-action="record.all">Record ready feeds</button>
        <button type="button" class="small" data-media-action="record.stopAll" hidden>Stop all recordings</button></div>
      <div class="media-recording-list" data-recording-list></div>
    </details>
    <dialog class="media-room-dialog" data-media-dialog aria-labelledby="media-room-dialog-title"></dialog>
  </div>`;
}

function messages({action, slot}) {
  if (action === 'rotate') return ['Replace invite link?', `This disconnects ${slot.name}. Share the replacement link to reconnect.`, 'Replace link'];
  if (action === 'remove') return ['Remove this camera?', `${slot.name} and the OBS source stop receiving video immediately.`, 'Remove camera'];
  if (action === 'record.remove') return ['Remove this recording?', 'The file will be deleted from local storage.', 'Remove recording'];
  if (action === 'record.discard') return ['Discard this unsaved take?', 'Download a copy first if you want to keep it.', 'Discard take'];
  if (action === 'preset.restore') return ['Restore camera presets?', 'This replaces your saved camera slots and OBS addresses. The imported slots receive fresh guest links.', 'Restore presets'];
  return ['End this guest session?', 'This disconnects the guests and replaces their invitations. The camera and screen OBS addresses are kept.', 'End session'];
}

async function clipboard(value) {
  if (navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(value);
    return true;
  }
  return false;
}

export function mountMediaRoom(content,{json,session,mode = 'live'}) {
  content.innerHTML = panel();
  const root = content.firstElementChild;
  const find = selector => root.querySelector(selector);
  const control = action => find(`[data-media-action="${action}"]`);
  const localOrigin = location.origin;
  const video = find('video');
  const dialog = find('[data-media-dialog]');
  const notice = find('[data-media-notice]');
  const list = find('[data-slot-list]');
  let model;
  let selectedId;
  let selectedSource = 'camera';
  let preview;
  let previewStarting = false;
  let previewRevision = 0;
  let hostMic;
  let requestingMic = false;
  let listSignature = '';
  let writing = false;
  let readFailed = false;
  let requestEpoch = 0;
  let disposed = false;
  let refreshTimer;
  let summaryOpened = false;
  const lifecycle = new AbortController();
  const monitors = new Map();
  const pendingRecords = new Map();
  const unsavedRecords = unsavedHostRecordings;
  let archiveSignature = '';
  let importedPresets;
  const selected = () => model?.slots.find(slot => slot.id === selectedId);
  const sourceFor = (slot,source) => slot && sourcesOf(slot).find(([name]) => name === source)?.[1];
  const feedKey = (slot,source) => `${slot.id}:${source}`;
  const guestUrl = slot => `${safeOrigin(model.publicOrigin) || localOrigin}/media/guest#${encodeURIComponent(slot.invite)}${slot.kind === 'phone' ? '&mode=phone' : ''}`;
  const outputUrl = (slot,source = selectedSource) => `${localOrigin}/media/output#${encodeURIComponent(source === 'screen' ? slot.screen.key : slot.key)}`;

  function setText(node, text) {
    if (node.textContent !== text) node.textContent = text;
  }

  function tell(message,isError = false) {
    if (disposed) return;
    setText(notice,message);
    notice.dataset.error = String(isError);
    notice.hidden = !message;
  }

  function renderList() {
    const slots = model?.slots ?? [];
    const stage = slot => sourcesOf(slot).find(([,source]) => source.onAir)?.[1] ??
      sourcesOf(slot).find(([,source]) => source.connected)?.[1] ?? slot;
    const signature = JSON.stringify(slots.map(slot => [slot.id,slot.name,slot.kind,viewStatus(stage(slot)),slot.id === selectedId]));
    if (listSignature === signature) return;
    listSignature = signature;
    const activeId = list.contains(document.activeElement) ? document.activeElement.dataset.slot : null;
    list.innerHTML = slots.length ? slots.map(slot => {
      const [status,variant] = viewStatus(stage(slot));
      const selected = slot.id === selectedId;
      return `<button type="button" class="media-feed-button" data-slot="${html(slot.id)}" aria-pressed="${selected}">
        <span class="media-feed-icon">${icon(slot.kind === 'phone' ? phoneIcon : cameraIcon)}</span>
        <span class="media-feed-name"><strong>${html(slot.name)}</strong><small>${kindName(slot.kind)}</small></span>${badge(status,variant)}
      </button>`;
    }).join('') : '<p class="muted media-list-empty">No cameras in the room.</p>';
    if (activeId) list.querySelector(`[data-slot="${CSS.escape(activeId)}"]`)?.focus({preventScroll:true});
  }

  function renderNetwork() {
    if (!model) return;
    const publicOrigin = safeOrigin(model.publicOrigin);
    const status = model.tunnel;
    const managed = status === 'starting' || status === 'ready';
    const statusNode = find('[data-network-badge]');
    setText(statusNode,publicOrigin ? 'HTTPS ready' : status === 'starting' ? 'Starting' : status === 'error' ? 'Link unavailable' : 'This computer only');
    statusNode.className = `badge${publicOrigin ? ' good' : status === 'error' ? ' warn' : ''}`;
    setText(find('[data-network-guide]'),publicOrigin
      ? `Guests and phones can open invites at ${publicOrigin}. Keep your guest listener running during the stream.`
      : 'A phone or remote guest needs an HTTPS invitation to grant camera access. Set up a link below, or open a test invite on this computer.');
    setText(find('[data-listener-address]'),model.listenerAddress || 'shown when the guest listener is running');
    const message = find('[data-tunnel-message]');
    const tunnelError = status === 'error' ? model.tunnelError || 'The HTTPS link could not be started.' : '';
    message.hidden = !tunnelError;
    setText(message,tunnelError);
    control('tunnel.start').hidden = Boolean(publicOrigin) || model.tunnelAvailable === false || status === 'starting';
    control('tunnel.stop').hidden = !managed;
    control('address.clear').hidden = !publicOrigin;
    find('[data-manual-network]').hidden = managed;
    find('[data-tunnel-actions]').hidden = control('tunnel.start').hidden && control('tunnel.stop').hidden;
    find('[data-tunnel-info]').hidden = Boolean(publicOrigin) || model.tunnelAvailable === false;
    find('[data-tunnel-install]').hidden = Boolean(publicOrigin) || model.tunnelAvailable !== false;
    const address = find('form[data-media-form="address"] input');
    if (address.dataset.source !== publicOrigin && document.activeElement !== address && !address.dataset.edited) {
      address.dataset.source = publicOrigin;
      address.value = publicOrigin;
    }
    if (model.ice) {
      const iceForm = find('form[data-media-form="ice"]');
      for (const name of ['stun','turn','username']) {
        const field = iceForm.elements.namedItem(name);
        if (document.activeElement !== field && !field.dataset.edited) field.value = model.ice[name] ?? '';
      }
      iceForm.elements.namedItem('credential').placeholder = model.ice.credentialConfigured ? 'Saved password' : '';
    }
  }

  function renderStage() {
    const slot = selected();
    find('[data-stage-empty]').hidden = Boolean(slot);
    find('[data-stage-content]').hidden = !slot;
    if (!slot) return;
    const feed = sourceFor(slot,selectedSource);
    if (!feed) return;
    const [status,variant] = viewStatus(feed);
    setText(find('[data-stage-name]'),slot.name);
    setText(find('[data-stage-kind]'),kindName(slot.kind));
    find('[data-source-picker]').hidden = !slot.screen;
    for (const button of root.querySelectorAll('[data-source]')) {
      button.setAttribute('aria-pressed',String(button.dataset.source === selectedSource));
    }
    const statusNode = find('[data-stage-badge]');
    setText(statusNode,status);
    statusNode.className = `badge ${variant}`;
    setText(find('[data-invite-title]'),slot.kind === 'phone' ? 'Phone camera invitation' : 'Guest invitation');
    const expired = Number.isFinite(slot.inviteExpiresAt) && slot.inviteExpiresAt <= Date.now();
    setText(find('[data-invite-help]'),expired ? 'This invitation has expired. Replace it to let the camera reconnect.' : safeOrigin(model.publicOrigin)
      ? 'Send the link to the guest or open it on your phone. They choose when to start sharing.'
      : 'This invitation opens on this computer. Set up HTTPS in Guest access before sharing it remotely.');
    control('copyInvite').hidden = expired;
    find('[data-open-invite]').hidden = expired;
    control('renew').hidden = !expired;
    find('[data-open-invite]').href = guestUrl(slot);
    find('[data-open-output]').href = `${outputUrl(slot)}&monitor=1`;
    setText(find('[data-output-title]'),`${sourceName(selectedSource)} OBS Browser Source`);
    control('stage').disabled = writing || readFailed || (!feed.onAir && (!feed.connected || mode !== 'live'));
    find('[data-stage-mode]').hidden = mode === 'live' || feed.onAir;
    control('stage').classList.toggle('primary',!feed.onAir);
    setText(control('stage'),feed.onAir ? 'Take off air' : 'Take live');
    control('mute').disabled = writing || readFailed;
    setText(control('mute'),feed.muted ? 'Unmute OBS audio' : 'Mute OBS audio');
    control('mute').setAttribute('aria-pressed',String(feed.muted));
    control('preview').disabled = !preview && !previewStarting && !feed.connected;
    setText(control('preview'),preview || previewStarting ? 'Stop private preview' : 'Start private preview');
    control('audio').disabled = !preview || !video.srcObject;
    control('audio').setAttribute('aria-pressed',String(!video.muted));
    setText(control('audio'),video.muted ? 'Listen to preview' : 'Mute preview');
    control('talk').hidden = slot.kind === 'phone';
    control('talk').disabled = !preview || !video.srcObject || requestingMic;
    control('talk').setAttribute('aria-pressed',String(Boolean(hostMic)));
    setText(control('talk'),hostMic ? 'Stop talking' : requestingMic ? 'Waiting for microphone…' : 'Talk to guest');
    const currentRecord = pendingRecords.get(feedKey(slot,selectedSource));
    control('record').hidden = !model.recordingsEnabled || !window.MediaRecorder;
    control('record').disabled = currentRecord ? currentRecord.stopped : (!feed.connected || !slot.recordingAllowed);
    setText(control('record'),currentRecord?.stopped ? 'Saving recording…' : currentRecord ? 'Stop host recording' : 'Record on host');
    const hint = find('[data-record-help]');
    hint.hidden = control('record').hidden || !feed.connected || slot.recordingAllowed;
    setText(hint,'Ask the guest to allow host recording on their invitation page.');
  }

  function render() {
    const count = model?.slots.length;
    if (count !== undefined) {
      const playing = model.slots.flatMap(sourcesOf).filter(([,feed]) => feed.onAir).length;
      setText(find('[data-slot-count]'),`${count} ${count === 1 ? 'slot' : 'slots'} · ${playing} taken live`);
      control('clear').hidden = !count;
    }
    renderNetwork();
    renderList();
    renderStage();
    renderArchive();
    syncMonitors();
    control('guest').disabled = !model || writing || readFailed;
    control('phone').disabled = !model || writing || readFailed;
  }

  function closeMonitor(monitor) {
    monitor.closed = true;
    monitor.receiver?.close();
    monitor.panel.remove();
  }

  function syncMonitors() {
    const grid = find('[data-monitor-grid]');
    const active = find('[data-multiview]').open ? (model?.slots ?? []).flatMap(slot => sourcesOf(slot)
      .filter(([,feed]) => feed.connected).map(([source,feed]) => ({slot,source,feed}))) : [];
    const visible = new Set(active.map(({slot,source}) => feedKey(slot,source)));
    for (const [key,monitor] of monitors) if (!visible.has(key)) {
      closeMonitor(monitor);
      monitors.delete(key);
    }
    let empty = find('[data-monitor-empty]');
    if (!active.length) {
      if (!empty) {
        empty = document.createElement('p');
        empty.dataset.monitorEmpty = '';
        empty.className = 'muted';
        empty.textContent = 'Connected feeds appear here.';
        grid.append(empty);
      }
      return;
    }
    empty?.remove();
    for (const {slot,source,feed} of active) {
      const key = feedKey(slot,source);
      let monitor = monitors.get(key);
      if (!monitor) {
        const panel = document.createElement('article');
        panel.className = 'media-monitor';
        panel.innerHTML = `<h3 data-monitor-title>${html(slot.name)} · ${sourceName(source)}</h3>
          <video autoplay playsinline muted aria-label="${html(slot.name)} · ${sourceName(source)}"></video>
          <p class="helper" data-monitor-status>Connecting…</p><div class="actions">
          <button type="button" class="small" data-monitor-select>Open feed</button>
          <button type="button" class="small" data-monitor-record>Record on host</button></div>`;
        const monitorVideo = panel.querySelector('video');
        monitor = {panel,closed:false};
        monitors.set(key,monitor);
        const item = monitor;
        panel.querySelector('[data-monitor-select]').addEventListener('click',() => {
          if (selectedId !== slot.id || selectedSource !== source) {
            stopPreview();
            selectedId = slot.id;
            selectedSource = source;
            render();
          }
          find('[data-stage-name]').scrollIntoView({block:'nearest'});
        });
        panel.querySelector('[data-monitor-record]').addEventListener('click',() => {
          const liveSlot = model?.slots.find(value => value.id === slot.id);
          if (liveSlot) void toggleHostRecording(liveSlot,source);
        });
        grid.append(panel);
        void Promise.all([import('./media-peer.js'),session()]).then(([module,actionToken]) => {
          if (item.closed || disposed) return;
          item.receiver = module.openMediaReceiver({role:'preview',id:slot.id,source,actionToken,video:monitorVideo,
            onStatus:({phase,message}) => {
              if (!item.closed) setText(panel.querySelector('[data-monitor-status]'),phase === 'connected' ? viewStatus(sourceFor(model?.slots.find(row => row.id === slot.id),source) ?? feed)[0] : message);
            }});
        }).catch(error => { if (!item.closed) setText(panel.querySelector('[data-monitor-status]'),error.message); });
      }
      const monitorTitle = `${slot.name} · ${sourceName(source)}`;
      setText(monitor.panel.querySelector('[data-monitor-title]'),monitorTitle);
      monitor.panel.querySelector('video').setAttribute('aria-label',monitorTitle);
      if (monitor.panel.querySelector('video').srcObject) setText(monitor.panel.querySelector('[data-monitor-status]'),viewStatus(feed)[0]);
      const captureControl = monitor.panel.querySelector('[data-monitor-record]');
      const recording = pendingRecords.get(key);
      captureControl.hidden = !model.recordingsEnabled || !window.MediaRecorder;
      captureControl.disabled = recording ? recording.stopped : !slot.recordingAllowed;
      setText(captureControl,recording?.stopped ? 'Saving recording…' : recording ? 'Stop host recording' : 'Record on host');
    }
  }

  function renderArchive() {
    const archive = find('[data-recordings]');
    const entries = model?.recordings ?? [];
    archive.hidden = !model?.recordingsEnabled;
    control('record.all').hidden = !window.MediaRecorder;
    control('record.all').disabled = !readyFeeds().length;
    control('record.stopAll').hidden = ![...pendingRecords.values()].some(record => !record.stopped);
    const signature = JSON.stringify([entries.map(item => item.id),[...pendingRecords.values()].map(item => [item.key,item.stopped]),[...unsavedRecords.keys()]]);
    if (signature === archiveSignature) return;
    archiveSignature = signature;
    const content = find('[data-recording-list]');
    const saved = entries.map(item => `<article>
      <div><strong>${html(item.name)} · ${sourceName(item.source)}</strong><p class="helper">${html(new Date(item.startedAt).toLocaleString())} ·
        ${Math.round(item.durationMs/1000)} s · ${(item.bytes/1024/1024).toFixed(1)} MiB</p></div>
      <div class="actions"><a href="/api/media/recordings/${encodeURIComponent(item.id)}" class="button small" download>Download</a>
      <button type="button" class="small danger" data-media-action="record.remove" data-take-id="${html(item.id)}">Remove</button></div>
      </article>`).join('');
    const pending = [...pendingRecords.values()].map(record => `<article><strong>${html(record.slot.name)} · ${sourceName(record.source)}</strong>
      <button type="button" class="small" data-media-action="record.stop" data-record-key="${html(record.key)}"${record.stopped ? ' disabled' : ''}>${record.stopped ? 'Saving…' : 'Stop and save'}</button></article>`).join('');
    const unsaved = [...unsavedRecords.values()].map(record => `<article><strong>${html(record.slot.name)} · Save pending</strong>
      <div class="actions"><button type="button" class="small" data-media-action="record.retry" data-take-id="${html(record.reservation.id)}">Retry save</button>
      <a class="button small" download="lyv-camera.${record.blob.type.includes('mp4') ? 'mp4' : 'webm'}" href="${html(record.objectUrl)}">Download copy</a>
      <button type="button" class="small danger" data-media-action="record.discard" data-take-id="${html(record.reservation.id)}">Discard</button></div></article>`).join('');
    const timeline = entries.length ? '<button type="button" class="small" data-media-action="record.timeline">Download capture times</button>' : '';
    content.innerHTML = timeline + pending + unsaved + saved || '<p class="muted">Saved camera and screen recordings appear here.</p>';
  }

  function readyFeeds() {
    return (model?.slots ?? []).filter(slot => slot.recordingAllowed).flatMap(slot =>
      sourcesOf(slot).filter(([source,feed]) => feed.connected && !pendingRecords.has(feedKey(slot,source)))
        .map(([source]) => ({slot,source})));
  }

  async function mediaCommand(command, signal) {
    const token = await session();
    return json('/api/media/commands',{method:'POST',signal,headers:{'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':mode},body:JSON.stringify(command)});
  }

  function downloadJson(value,name) {
    const url = URL.createObjectURL(new Blob([JSON.stringify(value,null,2)+'\n'],{type:'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = name;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url),1000);
  }

  function releaseRecord(record) {
    if (pendingRecords.get(record.key) === record) pendingRecords.delete(record.key);
    record.receiver?.close();
    if (!disposed) render();
  }

  function stopRecording(record) {
    if (!record || record.stopped) return;
    record.stopped = true;
    record.endedAt = Date.now();
    if (record.recorder?.state === 'recording') {
      record.recorder.stop();
      if (!disposed) render();
    }
    else {
      record.reject?.(new Error('Recording stopped before video arrived.'));
      releaseRecord(record);
    }
  }

  async function savingRecording(record) {
    if (record.saving) return;
    record.saving = true;
    try {
      const token = await session();
      const timing = new URLSearchParams({startedAt:record.startedAt,endedAt:record.endedAt});
      const item = await json(`/api/media/recordings/${encodeURIComponent(record.reservation.id)}?${timing}`,{
        method:'PUT',headers:{'Content-Type':record.blob.type,'X-Lyv-Action':token},body:record.blob,
      });
      if (record.objectUrl) URL.revokeObjectURL(record.objectUrl);
      unsavedRecords.delete(record.reservation.id);
      if (!disposed && model) {
        model.recordings = [item,...(model.recordings ?? []).filter(value => value.id !== item.id)];
        tell('Camera recording saved.');
      }
    } catch (error) {
      record.objectUrl ??= URL.createObjectURL(record.blob);
      unsavedRecords.set(record.reservation.id,record);
      tell(`Lyv! could not save the take. Retry or download a local copy. ${error.message}`,true);
    } finally {
      record.saving = false;
      releaseRecord(record);
    }
  }

  async function toggleHostRecording(slot,source) {
    const key = feedKey(slot,source);
    if (pendingRecords.has(key)) { stopRecording(pendingRecords.get(key)); return; }
    if (disposed) return;
    const record = {key,slot,source,stopped:false,chunks:[],bytes:0};
    pendingRecords.set(key,record);
    find('[data-recordings]').open = true;
    render();
    try {
      const result = await mediaCommand({action:'record.start',id:slot.id,source});
      record.reservation = result.reservation;
      if (record.stopped || disposed) throw new Error('Recording cancelled.');
      const [module,actionToken] = await Promise.all([import('./media-peer.js'),session()]);
      if (record.stopped || disposed) throw new Error('Recording cancelled.');
      const monitor = document.createElement('video');
      monitor.muted = true;
      monitor.autoplay = true;
      monitor.playsInline = true;
      const stream = await new Promise((resolve,reject) => {
        const timer = setTimeout(() => reject(new Error('The video did not arrive. Check the guest connection and retry.')),12_000);
        function fail(error) { clearTimeout(timer); reject(error); }
        record.reject = fail;
        record.receiver = module.openMediaReceiver({role:'preview',id:slot.id,source,actionToken,video:monitor,
          onStatus:({phase,message}) => {
            if (phase === 'connected' && monitor.srcObject) { clearTimeout(timer); resolve(monitor.srcObject); }
            if (phase === 'error' || phase === 'closed') {
              if (record.recorder) stopRecording(record);
              else fail(new Error(message));
            }
          }});
      });
      if (record.stopped || disposed) throw new Error('Recording cancelled.');
      const mimeType = ['video/webm;codecs=vp8,opus','video/webm','video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream,{videoBitsPerSecond:1_600_000,...(mimeType ? {mimeType} : {})});
      record.recorder = recorder;
      recorder.ondataavailable = ({data}) => {
        if (data.size && record.bytes+data.size <= 128*1024*1024) { record.chunks.push(data); record.bytes += data.size; }
        if (record.bytes >= 125*1024*1024) stopRecording(record);
      };
      recorder.onerror = () => { tell('The host recording ended unexpectedly.',true); stopRecording(record); };
      recorder.onstop = () => {
        record.endedAt ??= Date.now();
        void mediaCommand({action:'record.finish',recordingId:record.reservation.id}).catch(() => {});
        record.blob = new Blob(record.chunks,{type:recorder.mimeType || record.chunks[0]?.type || 'video/webm'});
        record.chunks = [];
        record.receiver?.close();
        if (record.blob.size) void savingRecording(record);
        else {
          void mediaCommand({action:'record.cancel',recordingId:record.reservation.id}).catch(() => {});
          releaseRecord(record);
          tell('There was no video in this recording.',true);
        }
      };
      await mediaCommand({action:'record.begin',recordingId:record.reservation.id});
      if (record.stopped || disposed) throw new Error('Recording cancelled.');
      record.startedAt = Date.now();
      recorder.start(1000);
      tell(`Recording ${slot.name} · ${sourceName(source)}.`);
    } catch (error) {
      if (record.reservation?.id) void mediaCommand({action:'record.cancel',recordingId:record.reservation.id}).catch(() => {});
      releaseRecord(record);
      if (!record.stopped) tell(error.message,true);
    }
  }

  function sayPreview(message,phase) {
    const hint = find('[data-video-hint]');
    const status = find('[data-preview-status]');
    hint.hidden = phase === 'connected' && Boolean(video.srcObject);
    status.hidden = !hint.hidden;
    setText(find('[data-video-state]'),message);
    setText(status,message);
    renderStage();
  }

  function stopPreview(message = 'Preview is off.') {
    previewRevision++;
    previewStarting = false;
    requestingMic = false;
    hostMic?.stop();
    hostMic = undefined;
    preview?.close();
    preview = undefined;
    video.muted = true;
    video.srcObject = null;
    sayPreview(message,'waiting');
  }

  async function talkToGuest() {
    const connection = preview;
    if (!connection || requestingMic) return;
    const revision = previewRevision;
    requestingMic = true;
    renderStage();
    let track;
    try {
      if (hostMic) {
        hostMic.stop();
        hostMic = undefined;
        await connection.setTalkback(null);
      } else {
        if (!navigator.mediaDevices?.getUserMedia) throw new Error('Open Lyv! on this computer to use your microphone.');
        const stream = await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:true},video:false});
        track = stream.getAudioTracks()[0];
        if (!track) throw new Error('Select an available microphone to talk to your guest.');
        if (disposed || revision !== previewRevision) { track.stop(); return; }
        await connection.setTalkback(track);
        if (disposed || revision !== previewRevision) { track.stop(); return; }
        hostMic = track;
        track.addEventListener('ended',() => {
          if (hostMic !== track) return;
          hostMic = undefined;
          renderStage();
        },{once:true});
      }
    } catch (error) {
      track?.stop();
      if (!disposed && revision === previewRevision) tell(error.name === 'NotAllowedError' ? 'Microphone permission was not granted.' : error.message,true);
    } finally {
      if (!disposed && revision === previewRevision) { requestingMic = false; renderStage(); }
    }
  }

  async function startPreview(slot, source = selectedSource) {
    const revision = ++previewRevision;
    previewStarting = true;
    sayPreview('Connecting to the private camera preview…','connecting');
    try {
      const [{openMediaReceiver},actionToken] = await Promise.all([import('./media-peer.js'),session()]);
      if (disposed || revision !== previewRevision) return;
      preview = openMediaReceiver({role:'preview',id:slot.id,source,actionToken,video,talkbackEnabled:slot.kind !== 'phone',onStatus:({phase,message}) => {
        if (disposed || revision !== previewRevision) return;
        if (phase === 'error' || phase === 'closed') stopPreview(message);
        else sayPreview(message,phase);
      }});
      await preview.ready;
    } catch (error) {
      if (!disposed && revision === previewRevision) stopPreview(error.message);
    } finally {
      if (!disposed && revision === previewRevision) { previewStarting = false; renderStage(); }
    }
  }

  function accept(value) {
    if (disposed || !Array.isArray(value?.slots)) return;
    model = value;
    if (!selected()) {
      if (preview || previewStarting) stopPreview();
      selectedId = model.slots[0]?.id;
      selectedSource = 'camera';
    }
    if (selected() && !sourceFor(selected(),selectedSource)?.connected && (preview || previewStarting)) {
      stopPreview('The video feed disconnected. Start the preview again when it reconnects.');
    }
    for (const record of pendingRecords.values()) {
      const slot = model.slots.find(item => item.id === record.slot.id);
      if (!slot?.recordingAllowed || !sourceFor(slot,record.source)?.connected) stopRecording(record);
    }
    render();
  }

  async function read() {
    const startedAt = requestEpoch;
    try {
      if (!writing) {
        const value = await json('/api/media',{signal:lifecycle.signal});
        if (disposed || startedAt !== requestEpoch) return;
        if (readFailed) { readFailed = false; tell(''); }
        accept(value);
      }
    } catch (error) {
      if (!disposed && startedAt === requestEpoch) { readFailed = true; tell(error.message,true); render(); }
    } finally {
      if (!disposed) refreshTimer = setTimeout(read,1500);
    }
  }

  async function submit(command) {
    if (writing || disposed) return;
    requestEpoch++;
    writing = true;
    tell('');
    render();
    try {
      const oldIds = new Set(model?.slots.map(slot => slot.id));
      const result = await mediaCommand(command,lifecycle.signal);
      if (command.action === 'create' && Array.isArray(result.slots)) {
        const made = result.slots.find(slot => !oldIds.has(slot.id));
        if (made) {
          stopPreview();
          selectedId = made.id;
          selectedSource = 'camera';
        }
      }
      if (command.action === 'address') delete find('form[data-media-form="address"] input').dataset.edited;
      if (command.action === 'ice') {
        for (const field of find('form[data-media-form="ice"]').elements) delete field.dataset.edited;
      }
      accept(result);
      if (command.action === 'create') {
        if (!safeOrigin(model.publicOrigin) && !summaryOpened) {
          find('[data-network]').open = true;
          summaryOpened = true;
        }
        control('copyInvite').focus();
        const created = selected();
        tell(created?.kind === 'phone' ? 'Phone invitation ready.' : 'Guest invitation ready.');
      } else if (command.action === 'tunnel.start') tell('Preparing an HTTPS invitation address.');
      else if (command.action === 'rename') tell('Name updated. The invitation and OBS source links still work.');
      else if (command.action === 'stage') tell(command.onAir ? 'Take live requested. Look for OBS playing to confirm video.' : 'This feed is backstage.');
      else if (command.action === 'ice') {
        find('form[data-media-form="ice"] input[name="credential"]').value = '';
        tell('Connection settings saved.');
      } else tell('Guest Room updated.');
    } catch (error) {
      tell(error.message,true);
    } finally {
      writing = false;
      if (!disposed) render();
    }
  }

  function createDialog(kind) {
    const title = kind === 'phone' ? 'Add phone camera' : 'Invite guest';
    dialog.innerHTML = `<form data-media-form="create" data-kind="${kind}">
      <h2 id="media-room-dialog-title">${title}</h2>
      <label>${kind === 'phone' ? 'Camera name' : 'Guest name'} <input name="name" maxlength="60" required placeholder="${kind === 'phone' ? 'Desk camera' : 'Alex'}"></label>
      <div class="actions"><button type="submit" class="primary">Create invite</button><button type="button" data-media-action="cancel">Cancel</button></div>
    </form>`;
    dialog.showModal();
    dialog.querySelector('input').focus();
  }

  function renameDialog(slot) {
    dialog.innerHTML = `<form data-media-form="rename" data-id="${html(slot.id)}">
      <h2 id="media-room-dialog-title">${slot.kind === 'phone' ? 'Rename phone camera' : 'Rename guest'}</h2>
      <label>Name <input name="name" maxlength="60" required value="${html(slot.name)}"></label>
      <div class="actions"><button type="submit" class="primary">Save name</button><button type="button" data-media-action="cancel">Cancel</button></div>
    </form>`;
    dialog.showModal();
    dialog.querySelector('input').select();
  }

  function confirmDialog(action,slot) {
    const [title,description,label] = messages({action,slot});
    dialog.innerHTML = `<form data-media-form="confirm" data-confirm-action="${action}" data-confirm-id="${html(slot?.id)}">
      <h2 id="media-room-dialog-title">${title}</h2><p>${html(description)}</p>
      <div class="actions"><button type="submit" class="danger">${label}</button><button type="button" data-media-action="cancel">Cancel</button></div>
    </form>`;
    dialog.showModal();
    dialog.querySelector('[data-media-action="cancel"]').focus();
  }

  async function copy(action,slot) {
    const guest = action === 'copyInvite';
    const value = guest ? guestUrl(slot) : outputUrl(slot);
    try {
      if (await clipboard(value)) {
        tell(guest ? 'Invitation copied.' : 'OBS Browser Source URL copied.');
        return;
      }
    } catch { /* The selectable address also works when the browser denies clipboard access. */ }
    dialog.innerHTML = `<div class="stack"><h2 id="media-room-dialog-title">${guest ? 'Invitation link' : 'OBS Browser Source URL'}</h2>
      <label>Copy this address <input readonly value="${html(value)}"></label>
      <div class="actions"><button type="button" data-media-action="cancel">Close</button></div></div>`;
    dialog.showModal();
    dialog.querySelector('input').select();
  }

  root.addEventListener('click',event => {
    const button = event.target.closest('button');
    if (!button) return;
    if (button.dataset.source) {
      if (selectedSource !== button.dataset.source) {
        stopPreview();
        selectedSource = button.dataset.source;
        renderStage();
      }
      return;
    }
    if (button.dataset.slot) {
      if (button.dataset.slot !== selectedId) {
        stopPreview();
        selectedId = button.dataset.slot;
        selectedSource = 'camera';
        render();
      }
      return;
    }
    const {mediaAction:action} = button.dataset;
    const slot = selected();
    const feed = sourceFor(slot,selectedSource);
    switch (action) {
      case 'guest': case 'phone': createDialog(action); break;
      case 'cancel': dialog.close(); break;
      case 'tunnel.start': case 'tunnel.stop': void submit({action}); break;
      case 'address.clear': void submit({action:'address',address:''}); break;
      case 'preview':
        if (preview || previewStarting) stopPreview();
        else if (feed?.connected) void startPreview(slot);
        break;
      case 'audio':
        video.muted = !video.muted;
        if (!video.muted) void video.play().catch(() => { video.muted = true; renderStage(); });
        renderStage();
        break;
      case 'talk': void talkToGuest(); break;
      case 'stage': if (feed) void submit({action,id:slot.id,source:selectedSource,onAir:!feed.onAir}); break;
      case 'mute': if (feed) void submit({action,id:slot.id,source:selectedSource,muted:!feed.muted}); break;
      case 'record': if (feed) void toggleHostRecording(slot,selectedSource); break;
      case 'record.all':
        for (const item of readyFeeds()) void toggleHostRecording(item.slot,item.source);
        break;
      case 'record.stopAll':
        for (const record of pendingRecords.values()) stopRecording(record);
        break;
      case 'record.stop': stopRecording(pendingRecords.get(button.dataset.recordKey)); break;
      case 'record.retry': {
        const record = unsavedRecords.get(button.dataset.takeId);
        if (record) void savingRecording(record);
        break;
      }
      case 'record.remove': confirmDialog(action,{id:button.dataset.takeId}); break;
      case 'record.discard': confirmDialog(action,{id:button.dataset.takeId}); break;
      case 'record.timeline': downloadJson(model?.recordings ?? [],'lyv-camera-capture-times.json'); break;
      case 'rename': if (slot) renameDialog(slot); break;
      case 'preset.export':
        void mediaCommand({action}).then(result => {
          if (!disposed) downloadJson(result.presets,'lyv-camera-presets.json');
        }).catch(error => tell(error.message,true));
        break;
      case 'preset.import': find('[data-preset-file]').click(); break;
      case 'renew': if (slot) confirmDialog('rotate',slot); break;
      case 'rotate': case 'remove': if (slot) confirmDialog(action,slot); break;
      case 'clear': confirmDialog(action); break;
      case 'copyInvite': case 'copyOutput': if (slot) void copy(action,slot); break;
    }
  });
  find('[data-preset-file]').addEventListener('change',async event => {
    const [file] = event.target.files;
    event.target.value = '';
    if (!file) return;
    try {
      if (file.size > 4096) throw new Error('Choose a Lyv! camera preset file under 4 KiB.');
      importedPresets = JSON.parse(await file.text());
      if (!disposed) confirmDialog('preset.restore');
    } catch { tell('Choose a valid Lyv! camera preset JSON file.',true); }
  });

  root.addEventListener('input',event => {
    const field = event.target;
    if (['address','ice'].includes(field.form?.dataset.mediaForm)) field.dataset.edited = 'true';
  });
  root.addEventListener('submit',event => {
    const form = event.target;
    const action = form.dataset.mediaForm;
    if (!action) return;
    event.preventDefault();
    const fields = Object.fromEntries(new FormData(form));
    if (action === 'create') {
      dialog.close();
      void submit({action,name:fields.name.trim(),kind:form.dataset.kind});
    } else if (action === 'rename') {
      dialog.close();
      void submit({action,name:fields.name.trim(),id:form.dataset.id});
    } else if (action === 'confirm') {
      dialog.close();
      const operation = form.dataset.confirmAction;
      const id = form.dataset.confirmId || undefined;
      if (operation === 'record.remove') void submit({action:operation,recordingId:id});
      else if (operation === 'record.discard') {
        const record = unsavedRecords.get(id);
        if (record?.saving) { tell('Wait for the current save attempt to finish.',true); return; }
        if (record) {
          URL.revokeObjectURL(record.objectUrl);
          unsavedRecords.delete(id);
          void mediaCommand({action:'record.cancel',recordingId:id}).catch(() => {});
          renderArchive();
        }
      }
      else if (operation === 'clear') void submit({action:'disconnectAll',revokeInvites:true});
      else if (operation === 'preset.restore') {
        void submit({action:operation,presets:importedPresets});
        importedPresets = undefined;
      }
      else void submit({action:operation,id});
    } else void submit({action,...fields});
  });
  video.addEventListener('playing',() => sayPreview('Private preview is playing.','connected'));
  find('[data-multiview]').addEventListener('toggle',syncMonitors);
  const warnUnfinished = event => {
    if (pendingRecords.size) {
      event.preventDefault();
      event.returnValue = '';
    }
  };
  window.addEventListener('beforeunload',warnUnfinished);
  render();
  void read();
  return () => {
    disposed = true;
    lifecycle.abort();
    window.removeEventListener('beforeunload',warnUnfinished);
    clearTimeout(refreshTimer);
    stopPreview();
    for (const monitor of monitors.values()) closeMonitor(monitor);
    for (const recording of pendingRecords.values()) stopRecording(recording);
    if (dialog.open) dialog.close();
    root.remove();
  };
}
