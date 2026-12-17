import {openMediaSender, readMediaLink} from './media-peer.js';

const $ = id => document.getElementById(id);
let {key, phone} = readMediaLink();
const preview = $('camera-preview');
const screenPreview = $('screen-preview');
const hostAudio = $('host-audio');
const status = $('status');
const problem = $('problem');
const device = $('device');
const recording = $('recording');
const controls = {start: $('start'), share: $('share'), stop: $('stop'), listen: $('listen'), screen: $('screen'), mic: $('mic'), record: $('record')};
let kind = phone ? 'phone' : 'guest';
let name, busy = false, facing, capture, camera, screen, session, recorder, downloadUrl;
let listening = false, currentStatus = 'off', captureRequest = 0;
let recordingAllowed = false;

function sources() { return {...(capture ? {camera:capture} : {}),...(screen ? {screen} : {})}; }
const updateSources = () => session?.publish(sources(),recordingAllowed);

function issue(text = '') {
  problem.textContent = text;
  problem.hidden = !text;
}

function say(text) { status.textContent = text; }

function validateInvite() {
  if (!key) issue('Open the invite link sent by your host.');
  else if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) issue('Open the HTTPS invite in a browser with camera access.');
  else issue();
}

function refresh() {
  const running = Boolean(capture || screen);
  const sharing = Boolean(session);
  const recordingNow = Boolean(recorder && recorder.state !== 'inactive');
  const mic = capture?.getAudioTracks()[0];
  $('heading').textContent = name || (kind === 'phone' ? 'Phone camera' : 'Guest Room');
  $('intro').textContent = kind === 'phone' ? 'Use this device as another camera. The feed starts in a private preview.' : 'Check your camera privately. Your host decides when the feed appears on stream.';
  const mainPreview = capture ?? screen ?? null;
  if (preview.srcObject !== mainPreview) {
    preview.srcObject = mainPreview;
    if (mainPreview) void preview.play().catch(() => {});
  }
  const secondPreview = capture && screen ? screen : null;
  if (screenPreview.srcObject !== secondPreview) {
    screenPreview.srcObject = secondPreview;
    if (secondPreview) void screenPreview.play().catch(() => {});
  }
  $('screen-box').hidden = !secondPreview;
  $('placeholder').hidden = running;
  preview.hidden = !running;
  controls.start.hidden = Boolean(capture);
  controls.start.disabled = busy || !key || !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
  controls.share.hidden = !running || sharing;
  controls.share.disabled = busy || recordingNow;
  controls.stop.hidden = !running;
  controls.stop.disabled = busy;
  $('stop-camera').hidden = !capture || !screen;
  $('stop-camera').disabled = busy;
  controls.listen.hidden = !sharing || kind === 'phone';
  controls.listen.textContent = listening ? 'Mute host' : 'Hear host';
  controls.listen.setAttribute('aria-pressed', String(listening));
  controls.screen.hidden = kind === 'phone' || !navigator.mediaDevices?.getDisplayMedia;
  controls.screen.disabled = busy || recordingNow || !key || !window.isSecureContext;
  controls.screen.textContent = screen ? 'Stop screen' : 'Start screen';
  controls.screen.setAttribute('aria-pressed', String(Boolean(screen)));
  controls.mic.hidden = !mic || kind === 'phone';
  controls.mic.textContent = mic?.enabled ? 'Mute mic' : 'Unmute mic';
  controls.mic.setAttribute('aria-pressed', String(Boolean(mic?.enabled)));
  $('mic-choice').hidden = kind === 'phone' || Boolean(capture);
  $('screen-audio-choice').hidden = controls.screen.hidden || Boolean(screen);
  $('camera-choice').hidden = !capture || device.options.length < 2;
  device.disabled = busy || recordingNow;
  $('record-choice').hidden = !capture || !screen;
  $('record-source').disabled = recordingNow;
  $('stage').hidden = !sharing;
  $('stage').textContent = currentStatus === 'on-air' ? 'On air' : 'Backstage';
  $('stage').classList.toggle('on-air', currentStatus === 'on-air');
  if (window.MediaRecorder && running) recording.hidden = false;
  controls.record.disabled = !running || busy;
  controls.record.textContent = recordingNow ? 'Stop recording' : 'Start recording';
}

function messageFor(error, deviceName = 'camera') {
  if (error.name === 'NotAllowedError' || error.name === 'SecurityError') return `Allow access to the ${deviceName} in your browser, then try again.`;
  if (error.name === 'NotFoundError' || error.name === 'OverconstrainedError') return `A matching ${deviceName} was not found. Try a different device.`;
  if (error.name === 'NotReadableError') return `The ${deviceName} is unavailable. Close another app using it, then try again.`;
  return error.message || `The ${deviceName} could not start.`;
}

function cameraSettings(deviceId) {
  return {width: {ideal: 1280}, height: {ideal: 720}, frameRate: {ideal: 24, max: 30},
    ...(deviceId ? {deviceId: {exact: deviceId}} : {facingMode: {ideal: facing || (kind === 'phone' ? 'environment' : 'user')}})};
}

async function listCameras() {
  const devices = (await navigator.mediaDevices.enumerateDevices()).filter(item => item.kind === 'videoinput');
  const current = camera?.getSettings().deviceId;
  device.replaceChildren(...devices.map((item, index) => new Option(item.label || `Camera ${index + 1}`, item.deviceId, false, item.deviceId === current)));
}

function watchCamera(track) {
  track.addEventListener('ended', () => {
    if (camera === track) void stopCamera('The camera disconnected.');
  }, {once: true});
}

async function start() {
  if (capture || busy || controls.start.disabled) return;
  busy = true;
  const request = ++captureRequest;
  refresh();
  issue();
  say('Waiting for camera permission…');
  try {
    const audio = kind !== 'phone' && $('include-mic').checked ? {echoCancellation: true, noiseSuppression: true} : false;
    const opened = await navigator.mediaDevices.getUserMedia({video: cameraSettings(), audio});
    if (request !== captureRequest) {
      for (const track of opened.getTracks()) track.stop();
      return;
    }
    capture = opened;
    camera = capture.getVideoTracks()[0];
    if (!camera || camera.readyState !== 'live') {
      finish('The camera disconnected. Reconnect it, then start the preview again.');
      return;
    }
    facing = camera.getSettings().facingMode;
    watchCamera(camera);
    await updateSources();
    void listCameras().catch(() => {}).finally(refresh);
    say(session ? 'Camera added to your share.' : 'Private preview. Share with host when ready.');
  } catch (error) {
    if (request === captureRequest) {
      capture?.getTracks().forEach(track => track.stop());
      capture = camera = null;
      issue(messageFor(error, $('include-mic').checked ? 'camera and microphone' : 'camera'));
      say(screen ? 'Screen preview is still running.' : 'Camera off');
    }
  } finally {
    if (request === captureRequest) {
      busy = false;
      refresh();
    }
  }
}

function share() {
  if (!(capture || screen) || session || controls.share.disabled) return;
  issue();
  let controller;
  controller = openMediaSender({key, sources:sources(),recordingAllowed,returnAudio:hostAudio,
    onStatus(event) {
      if (event.phase === 'closed' || event.phase === 'error') {
        if (session === controller) {
          session = null;
          finish(event.message);
        }
        return;
      }
      say(event.message);
      currentStatus = event.message === 'On air' ? 'on-air' : 'backstage';
      refresh();
    },
    onGuest(info) {
      kind = info.kind;
      name = info.name;
      refresh();
    },
    onHostRecording(active) { $('host-recording').hidden = !active; },
  });
  session = controller;
  refresh();
  void controller.ready.then(result => {
    if (!result && session === controller) finish('Could not connect to the host. Check your invite and try again.');
  });
}

async function replaceVideo(track) {
  if (session) await session.replaceVideo(track);
  else {
    for (const old of capture.getVideoTracks()) capture.removeTrack(old);
    capture.addTrack(track);
  }
}

async function switchCamera() {
  if (!capture || busy || device.disabled) return;
  const selected = device.value;
  const previous = camera;
  const current = capture;
  if (!selected || selected === previous.getSettings().deviceId) return;
  busy = true;
  refresh();
  issue();
  let replacement;
  try {
    replacement = (await navigator.mediaDevices.getUserMedia({video: cameraSettings(selected), audio: false})).getVideoTracks()[0];
    if (capture !== current) { replacement.stop(); return; }
    await replaceVideo(replacement);
    camera = replacement;
    facing = camera.getSettings().facingMode;
    watchCamera(camera);
    previous.stop();
  } catch (error) {
    replacement?.stop();
    device.value = previous.getSettings().deviceId;
    issue(messageFor(error));
  } finally {
    busy = false;
    refresh();
  }
}

async function stopCamera(message = 'Camera stopped. Your screen share is still active.') {
  if (!capture) return;
  if (recordingActive()) recorder.stop();
  if (!screen) { finish(message); return; }
  capture.getTracks().forEach(track => track.stop());
  capture = camera = null;
  try { await updateSources(); }
  catch { finish('The share stopped. Start a new screen preview to connect again.'); return; }
  say(message);
  refresh();
}

async function shareScreen() {
  if (controls.screen.disabled) return;
  const request = ++captureRequest;
  busy = true;
  refresh();
  issue();
  let next;
  try {
    if (screen) await stopScreen();
    else {
      const audio = $('include-screen-audio').checked;
      next = await navigator.mediaDevices.getDisplayMedia({video:{width:{max:1280},height:{max:720},frameRate:{max:30}},audio});
      if (captureRequest !== request) { next.getTracks().forEach(track => track.stop()); return; }
      screen = next;
      await updateSources();
      screen.getVideoTracks()[0]?.addEventListener('ended', () => {
        if (screen === next) void stopScreen();
      }, {once:true});
      say(session ? 'Screen added as a separate feed.' : 'Private screen preview. Share with host when ready.');
      if (audio && !next.getAudioTracks().length) issue('The browser shared video only. Select a tab or screen with audio sharing enabled to include system audio.');
    }
  } catch (error) {
    next?.getTracks().forEach(track => track.stop());
    if (next && screen === next) screen = null;
    if (error.name !== 'NotAllowedError') issue(messageFor(error, 'screen'));
  } finally {
    if (captureRequest === request) { busy = false; refresh(); }
  }
}

async function stopScreen() {
  if (!screen) return;
  if (recordingActive()) recorder.stop();
  if (!capture) { finish('Screen share stopped.'); return; }
  screen.getTracks().forEach(track => track.stop());
  screen = null;
  try { await updateSources(); }
  catch { finish('The share stopped. Start a new camera preview to connect again.'); return; }
  say('Screen share stopped. Your camera is still active.');
  refresh();
}

function recordingActive() { return recorder && recorder.state !== 'inactive'; }

function toggleRecording() {
  if (recordingActive()) { recorder.stop(); return; }
  const recordCapture = capture && screen ? sources()[$('record-source').value] : capture ?? screen;
  if (!recordCapture || !window.MediaRecorder) return;
  issue();
  try {
    const mimeType = ['video/webm;codecs=vp8,opus', 'video/webm', 'video/mp4'].find(type => MediaRecorder.isTypeSupported(type));
    const chunks = [];
    let bytes = 0;
    recorder = new MediaRecorder(recordCapture, {videoBitsPerSecond: 1_600_000, ...(mimeType ? {mimeType} : {})});
    const item = recorder;
    item.ondataavailable = ({data}) => {
      if (data.size) { chunks.push(data); bytes += data.size; }
      if (bytes >= 128 * 1024 * 1024 && item.state !== 'inactive') {
        item.stop();
        issue('This take reached the local recording limit. Download it before starting another.');
      }
    };
    item.onerror = () => issue('The browser could not finish recording.');
    item.onstop = () => {
      if (chunks.length) {
        if (downloadUrl) URL.revokeObjectURL(downloadUrl);
        const type = item.mimeType || chunks[0].type;
        downloadUrl = URL.createObjectURL(new Blob(chunks, {type}));
        $('download').href = downloadUrl;
        $('download').download = `lyv-${kind}-recording.${type.includes('mp4') ? 'mp4' : 'webm'}`;
        $('download').hidden = false;
      }
      if (recorder === item) recorder = null;
      refresh();
    };
    item.start(1000);
    refresh();
  } catch (error) {
    issue(messageFor(error, 'recorder'));
  }
}

function finish(message = 'Camera off. A new preview can be started at any time.') {
  captureRequest++;
  busy = false;
  if (recordingActive()) recorder.stop();
  const previous = session;
  session = null;
  previous?.close();
  screen?.getTracks().forEach(track => track.stop());
  camera?.stop();
  for (const track of capture?.getTracks() || []) track.stop();
  capture = camera = screen = null;
  listening = false;
  $('host-recording').hidden = true;
  currentStatus = 'off';
  preview.srcObject = null;
  refresh();
  say(message);
}

controls.start.addEventListener('click', start);
controls.share.addEventListener('click', share);
controls.stop.addEventListener('click', () => finish());
$('stop-camera').addEventListener('click', () => { void stopCamera(); });
controls.screen.addEventListener('click', shareScreen);
controls.mic.addEventListener('click', () => {
  const track = capture?.getAudioTracks()[0];
  if (track) track.enabled = !track.enabled;
  refresh();
});
controls.listen.addEventListener('click', () => {
  listening = !listening;
  session?.listenToHost(listening);
  refresh();
});
controls.record.addEventListener('click', toggleRecording);
$('recording-consent').addEventListener('change', async event => {
  const previous = recordingAllowed;
  recordingAllowed = event.target.checked;
  event.target.disabled = true;
  try { await updateSources(); }
  catch (error) { recordingAllowed = previous; event.target.checked = previous; issue(error.message); }
  finally { event.target.disabled = false; }
});
device.addEventListener('change', switchCamera);
window.addEventListener('pagehide', () => finish());
window.addEventListener('hashchange', () => {
  const next = readMediaLink();
  if (next.key === key && next.phone === phone) return;
  ({key, phone} = next);
  kind = phone ? 'phone' : 'guest';
  name = facing = undefined;
  $('include-mic').checked = false;
  $('include-screen-audio').checked = false;
  $('recording-consent').checked = recordingAllowed = false;
  finish('Ready to check your camera.');
  validateInvite();
});
validateInvite();
refresh();
