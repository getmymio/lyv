import {html} from './ui.js';

export function mountObs(container,{json,session}) {
  container.innerHTML = `<div class="stack" data-obs>
    <section class="panel stack">
      <div class="panel-heading"><div><h2>OBS connection</h2><p>Enable the WebSocket server in OBS under Tools → WebSocket Server Settings.</p></div><span class="badge" data-obs-status>Checking…</span></div>
      <form data-obs-connect autocomplete="off"><div class="field-row">
        <label>Port <input name="port" type="number" min="1" max="65535" value="4455" required></label>
        <label>OBS password <input name="password" type="password" maxlength="256" autocomplete="off"></label>
      </div><div class="actions"><button type="submit" class="primary">Connect to OBS</button><button type="button" class="quiet" data-obs-operation="disconnect" hidden>Disconnect</button></div></form>
      <p role="status" data-obs-feedback hidden></p>
    </section>
    <section class="panel stack" data-obs-controls hidden>
      <div class="panel-heading"><div><h2>Program scene</h2><p data-obs-scene></p></div><button type="button" class="small quiet" data-obs-operation="refresh">Refresh scenes and sources</button></div>
      <form data-obs-scene-form class="actions"><label>Scene <select name="scene" aria-label="Scene" required></select></label><button type="submit">Switch scene</button></form>
      <div class="actions">
        <button type="button" data-obs-operation="studio.preview">Preview selected scene</button>
        <button type="button" data-obs-operation="studio.take">Take preview live</button>
        <span class="muted" data-obs-preview></span>
      </div>
    </section>
    <section class="panel stack" data-obs-controls hidden>
      <h2>Sources and sound</h2>
      <div class="actions">
        <label>Program source <select name="item"></select></label>
        <button type="button" data-obs-operation="source.show">Show source</button>
        <button type="button" data-obs-operation="source.hide">Hide source</button>
        <span data-obs-visible class="muted"></span>
      </div>
      <div class="actions">
        <label>Audio input <select name="audio"></select></label>
        <button type="button" data-obs-operation="audio.mute">Mute</button>
        <button type="button" data-obs-operation="audio.unmute">Unmute</button>
        <span data-obs-muted class="muted"></span>
      </div>
      <div class="actions">
        <label>Media input <select name="media"></select></label>
        <button type="button" data-obs-operation="media.play">Play</button>
        <button type="button" data-obs-operation="media.pause">Pause</button>
        <button type="button" data-obs-operation="media.restart">Restart</button>
        <button type="button" data-obs-operation="media.stop">Stop</button>
      </div>
      <p class="muted">Choose the matching input type in OBS. Refresh after adding, renaming or removing a source.</p>
    </section>
    <section class="panel stack" data-obs-controls hidden>
      <div class="panel-heading"><div><h2>Recording</h2><p data-obs-recording></p></div><div class="actions">
        <button type="button" class="quiet" data-obs-pause data-obs-operation="record.pause" hidden>Pause recording</button>
        <button type="button" data-obs-operation="record.start">Start recording</button></div></div>
      <div class="actions"><button type="button" data-obs-operation="replay.save">Save replay</button><span class="muted" data-obs-replay></span></div>
      <p class="muted">Assign these actions to Live Launchpad buttons on this computer. Paired devices cannot operate OBS.</p>
    </section>
  </div>`;
  const root = container.firstElementChild;
  const find = selector => root.querySelector(selector);
  const report = find('[data-obs-feedback]');
  const port = find('[name=port]');
  const password = find('[name=password]');
  const selector = find('[name=scene]');
  const item = find('[name=item]');
  const audio = find('[name=audio]');
  const media = find('[name=media]');
  const record = find('[data-obs-operation="record.start"]');
  const pause = find('[data-obs-pause]');
  const stop = new AbortController();
  let snapshot;
  let pending = false;
  let revision = 0;
  let chosenScene = '';

  function options(field, names, placeholder) {
    const key = JSON.stringify(names);
    if (field.dataset.key===key) return;
    const old = field.value;
    field.dataset.key=key;
    field.replaceChildren(new Option(placeholder,''),...names.map(name=>new Option(name,name)));
    if (names.includes(old)) field.value=old;
  }

  function renderProduction(next) {
    const button = order => find(`[data-obs-operation="${order}"]`);
    button('studio.preview').disabled = pending || !next.preview || !selector.value || selector.value===next.preview;
    button('studio.take').disabled = pending || !next.preview || next.scene===next.preview;
    find('[data-obs-preview]').textContent = next.preview ? 'In preview · '+next.preview : 'Enable Studio Mode in OBS to preview a scene.';
    const inputs=next.inputs ?? [];
    const items=next.items ?? [];
    options(item,[...new Set(items.map(row=>row.name))],'Choose a source');
    options(audio,inputs.map(row=>row.name),'Choose an input');
    options(media,inputs.filter(row=>/ffmpeg_source|vlc_source/.test(row.kind)).map(row=>row.name),'Choose media');
    const matches=items.filter(row=>row.name===item.value);
    const visible=matches.length===1?matches[0].visible:undefined;
    find('[data-obs-visible]').textContent=matches.length>1 ? 'This source has multiple placements.' :
      visible===undefined?'':visible?'Visible':'Hidden';
    button('source.show').disabled=pending || visible!==false;
    button('source.hide').disabled=pending || visible!==true;
    const muted=inputs.find(row=>row.name===audio.value)?.muted;
    find('[data-obs-muted]').textContent=muted===undefined?'':muted?'Muted':'Unmuted';
    for (const operation of ['audio.mute','audio.unmute']) button(operation).disabled=pending || !audio.value;
    for (const operation of ['media.play','media.pause','media.restart','media.stop']) button(operation).disabled=pending || !media.value;
    button('replay.save').disabled=pending || !next.replayActive;
    find('[data-obs-replay]').textContent=next.replayActive?'Replay buffer running':'Start Replay Buffer in OBS to save a clip.';
  }

  function render(next) {
    if (stop.signal.aborted) return;
    const previous = snapshot;
    snapshot = next;
    find('[data-obs-status]').textContent = next.connected ? 'Connected' : 'Disconnected';
    find('[data-obs-status]').classList.toggle('good',next.connected);
    find('[data-obs-operation="disconnect"]').hidden = !next.connected;
    root.querySelectorAll('[data-obs-controls]').forEach(section=>{section.hidden=!next.connected;});
    if (next.port !== previous?.port && document.activeElement !== port) port.value = next.port;
    if (!next.scenes.includes(chosenScene) || chosenScene === next.scene) chosenScene = '';
    if (next.scenes.join('\0') !== previous?.scenes.join('\0')) {
      selector.innerHTML = next.scenes.map(name => `<option>${html(name)}</option>`).join('');
    }
    selector.value = chosenScene || (next.scenes.includes(next.scene) ? next.scene : next.scenes[0] ?? '');
    find('[data-obs-scene-form] button').disabled = pending || !selector.value || selector.value === next.scene;
    find('[data-obs-scene]').textContent = next.scene ? `${next.scene} is on program.` : 'Choose a scene to switch.';
    find('[data-obs-recording]').textContent = next.recordingPaused ? 'OBS recording is paused.' : next.recording ? 'OBS is recording.' : 'OBS is ready to record.';
    record.textContent = next.recording ? 'Stop recording' : 'Start recording';
    record.dataset.obsOperation = next.recording ? 'record.stop' : 'record.start';
    pause.hidden = !next.recording;
    pause.textContent = next.recordingPaused ? 'Resume recording' : 'Pause recording';
    pause.dataset.obsOperation = next.recordingPaused ? 'record.resume' : 'record.pause';
    if (previous?.scene!==next.scene) item.value='';
    renderProduction(next);
  }

  function message(text,error = false) {
    if (stop.signal.aborted) return;
    report.hidden = !text;
    report.textContent = text;
    report.dataset.error = String(error);
  }

  async function read() {
    if (pending || stop.signal.aborted) return;
    const started = ++revision;
    try {
      const next = await json('/api/obs',{signal:stop.signal});
      if (started === revision) render(next);
    } catch (error) { if (started === revision && !snapshot) message(error.message,true); }
  }

  async function run(operation,fields = {}) {
    if (pending) return;
    pending = true;
    revision++;
    root.querySelectorAll('button').forEach(button => {button.disabled = true;});
    message(operation.startsWith('record.') ? 'Waiting for OBS to confirm the recording state…' : 'Waiting for OBS…');
    try {
      const next = await json('/api/obs',{method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':await session(),'X-Lyv-Mode':'live'},
        body:JSON.stringify({operation,...fields})});
      render(next);
      password.value = '';
      message(operation === 'connect' ? 'Connected to OBS.' : 'OBS confirmed the action.');
    } catch (error) { message(error.message,true); }
    finally {
      pending = false;
      root.querySelectorAll('button').forEach(button => {button.disabled = false;});
      if (snapshot) render(snapshot);
      void read();
    }
  }

  root.addEventListener('submit',event => {
    event.preventDefault();
    if (event.target.hasAttribute('data-obs-connect')) void run('connect',{port:Number(port.value),password:password.value});
    else if (event.target.hasAttribute('data-obs-scene-form')) void run('scene',{scene:selector.value});
  });
  root.addEventListener('click',event => {
    const operation = event.target.closest('[data-obs-operation]')?.dataset.obsOperation;
    if (!operation) return;
    let fields={};
    if (operation==='studio.preview') fields={scene:selector.value};
    if (operation==='studio.take') fields={scene:snapshot.preview};
    if (operation.startsWith('source.')) fields={scene:snapshot.scene,source:item.value};
    if (operation.startsWith('audio.')) fields={source:audio.value};
    if (operation.startsWith('media.')) fields={source:media.value};
    void run(operation,fields);
  });
  for (const field of [audio,media,item]) field.addEventListener('change',()=>{ if(snapshot)renderProduction(snapshot); });
  selector.addEventListener('change',() => {
    chosenScene = selector.value;
    if (snapshot) render(snapshot);
  });
  void read();
  const timer = setInterval(read,2200);
  return () => { clearInterval(timer); stop.abort(); password.value = ''; };
}
