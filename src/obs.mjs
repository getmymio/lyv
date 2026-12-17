import {createHash, randomUUID} from 'node:crypto';
import {setTimeout as delay} from 'node:timers/promises';
import {WorkspaceError} from './store.mjs';

const hash = value => createHash('sha256').update(value).digest('base64');
const fail = (status,message) => new WorkspaceError(status,message);
const sceneNames = rows => Array.isArray(rows) ? rows.map(row => row?.sceneName).filter(value => typeof value === 'string') : [];
const recordingRequests = {'record.start':'StartRecord','record.stop':'StopRecord','record.pause':'PauseRecord','record.resume':'ResumeRecord'};

function connectSocket(WebSocket, port, password, onEvent, onClose) {
  if (typeof WebSocket !== 'function') throw fail(503,'The local runtime does not support WebSockets. Install a supported Node.js version and reopen Lyv!.');
  const socket = new WebSocket(`ws://127.0.0.1:${port}`,'obswebsocket.json');
  const requests = new Map();
  let accepted = false;
  let closed = false;
  let identified = false;
  let resolveReady;
  let rejectReady;
  const ready = new Promise((resolve,reject) => { resolveReady=resolve; rejectReady=reject; });
  const timeout = setTimeout(() => finish(fail(504,'OBS did not answer. Check its WebSocket server and port.')),5000);

  function finish(error) {
    if (closed) return;
    closed = true;
    password = '';
    clearTimeout(timeout);
    if (!accepted) rejectReady(error);
    for (const request of requests.values()) { clearTimeout(request.timer); request.reject(error); }
    requests.clear();
    if (socket.readyState < 2) socket.close();
    onClose();
  }

  socket.addEventListener('error',() => finish(fail(502,'Lyv! could not reach OBS. Enable the OBS WebSocket server and check its port.')));
  socket.addEventListener('close',({code}) => finish(fail(502,code === 4009 ? 'OBS rejected the password. Check it under WebSocket Server Settings.' : 'OBS disconnected.')));
  socket.addEventListener('message',({data}) => {
    if (typeof data !== 'string' || data.length > 2_000_000 || closed) return;
    let message;
    try { message = JSON.parse(data); } catch { return; }
    if (!message?.d || typeof message.d !== 'object') return;
    const d = message.d;
    if (message.op === 0 && !identified) {
      identified = true;
      const identify = {rpcVersion:1,eventSubscriptions:4|64};
      if (d.authentication) {
        const {salt,challenge} = d.authentication;
        if (typeof salt !== 'string' || typeof challenge !== 'string') return finish(fail(502,'OBS gave an invalid authentication request.'));
        identify.authentication = hash(hash(password+salt)+challenge);
      }
      password = '';
      try { socket.send(JSON.stringify({op:1,d:identify})); }
      catch { finish(fail(502,'OBS disconnected before identifying Lyv!.')); }
    } else if (message.op === 2 && identified && !accepted) {
      accepted = true;
      clearTimeout(timeout);
      resolveReady();
    } else if (message.op === 5 && accepted) onEvent(d.eventType,d.eventData ?? {});
    else if (message.op === 7 && accepted) {
      const request = requests.get(d.requestId);
      if (!request || request.type !== d.requestType) return;
      clearTimeout(request.timer);
      requests.delete(d.requestId);
      if (d.requestStatus?.result === true) request.resolve(d.responseData ?? {});
      else {
        const status = d.requestStatus;
        const detail = typeof status?.comment === 'string' ? status.comment.trim().slice(0,240) : '';
        request.reject(fail(409,detail ? `OBS could not complete the action. ${detail}` :
          `OBS rejected this action${Number.isInteger(status?.code) ? ` (code ${status.code})` : ''}.`));
      }
    }
  });

  return {ready,close:() => finish(fail(409,'The OBS connection closed.')),
    async request(type, data) {
      if (!accepted || closed) throw fail(409,'Connect OBS before using this control.');
      const requestId = randomUUID();
      return new Promise((resolve,reject) => {
        const timer = setTimeout(() => {
          requests.delete(requestId);
          reject(fail(504,'OBS did not confirm the action. Check its current state before trying again.'));
        },5000);
        requests.set(requestId,{timer,type,resolve,reject});
        try { socket.send(JSON.stringify({op:6,d:{requestType:type,requestId,...(data ? {requestData:data} : {})}})); }
        catch {
          clearTimeout(timer);
          requests.delete(requestId);
          reject(fail(502,'Lyv! could not send the action to OBS.'));
        }
      });
    },
  };
}

export function createObsControl({WebSocket = globalThis.WebSocket} = {}) {
  let client;
  let port = 4455;
  let connected = false;
  let writing = false;
  let scene = '';
  let scenes = [];
  let recording = false;
  let recordingPaused = false;
  const snapshot = () => ({port,connected,scene,scenes:[...scenes],recording,recordingPaused});

  function disconnect() {
    const previous = client;
    client = undefined;
    connected = false;
    scene = '';
    scenes = [];
    recording = false;
    recordingPaused = false;
    previous?.close();
  }

  async function refresh(active = client) {
    if (!active || !connected) throw fail(409,'Connect OBS before using this control.');
    const [sceneData,recordData] = await Promise.all([active.request('GetSceneList'),active.request('GetRecordStatus')]);
    if (client !== active) throw fail(409,'The OBS connection changed.');
    scenes = sceneNames(sceneData.scenes);
    scene = typeof sceneData.currentProgramSceneName === 'string' ? sceneData.currentProgramSceneName : '';
    recording = recordData.outputActive === true;
    recordingPaused = recording && recordData.outputPaused === true;
    return snapshot();
  }

  async function confirm(active, matches, message) {
    for (const wait of [0,100,250,500,850]) {
      if (wait) await delay(wait);
      const result = await refresh(active);
      if (matches(result)) return result;
    }
    throw fail(409,message);
  }

  async function execute(value) {
    if (!value || typeof value.operation !== 'string') throw fail(422,'Choose a supported OBS action.');
    if (writing) throw fail(409,'Wait for the current OBS action to finish.');
    writing = true;
    try {
      switch (value.operation) {
        case 'connect': {
          const nextPort = Number(value.port ?? 4455);
          const password = value.password ?? '';
          if (!Number.isInteger(nextPort) || nextPort < 1 || nextPort > 65535 || typeof password !== 'string' || password.length > 256) {
            throw fail(422,'Enter the OBS WebSocket port and password.');
          }
          disconnect();
          port = nextPort;
          const channel = connectSocket(WebSocket,port,password,(type,data) => {
            if (client !== channel) return;
            if (type === 'CurrentProgramSceneChanged' && typeof data.sceneName === 'string') scene = data.sceneName;
            if (type === 'RecordStateChanged') {
              recording = data.outputActive === true;
              recordingPaused = recording && data.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED';
            }
            if (type === 'SceneListChanged' && Array.isArray(data.scenes)) scenes = sceneNames(data.scenes);
            if (type === 'SceneNameChanged' && typeof data.oldSceneName === 'string' && typeof data.sceneName === 'string') {
              scenes = scenes.map(name => name === data.oldSceneName ? data.sceneName : name);
              if (scene === data.oldSceneName) scene = data.sceneName;
            }
          },() => { if (client === channel) disconnect(); });
          client = channel;
          try { await channel.ready; connected = true; return await refresh(channel); }
          catch (error) { if (client === channel) disconnect(); throw error; }
        }
        case 'disconnect': disconnect(); return snapshot();
        case 'refresh': return await refresh();
        case 'scene': {
          const active = client;
          await refresh(active);
          if (!scenes.includes(value.scene)) throw fail(422,'Choose a scene from the connected OBS instance.');
          if (scene === value.scene) return snapshot();
          await active.request('SetCurrentProgramScene',{sceneName:value.scene});
          return await confirm(active,state => state.scene === value.scene,'OBS accepted the command, but a different scene is active. Check OBS.');
        }
        case 'record.start':
        case 'record.stop':
        case 'record.pause':
        case 'record.resume': {
          const active = client;
          await refresh(active);
          const adjustPause = ['record.pause','record.resume'].includes(value.operation);
          if (adjustPause && !recording) throw fail(409,'Start an OBS recording before using pause or resume.');
          const target = value.operation !== 'record.stop';
          const targetPaused = value.operation === 'record.pause';
          const matches = state => state.recording === target && (!adjustPause || state.recordingPaused === targetPaused);
          if (matches(snapshot())) return snapshot();
          await active.request(recordingRequests[value.operation]);
          return await confirm(active,matches,'OBS has not reached the requested recording state. Check OBS before repeating the command.');
        }
        default: throw fail(422,'Choose a supported OBS action.');
      }
    } finally { writing = false; }
  }

  return {snapshot,execute,close:disconnect};
}
