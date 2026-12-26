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
      // Scenes, inputs, output state, scene items and Studio Mode changes.
      const identify = {rpcVersion:1,eventSubscriptions:4|8|64|128|1024};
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
  let preview = '';
  let replayActive = false;
  let inputs = [];
  let items = [];
  let recording = false;
  let recordingPaused = false;
  const snapshot = () => ({port,connected,scene,scenes:[...scenes],recording,recordingPaused,
    preview,replayActive,inputs:inputs.map(row=>({...row})),items:items.map(row=>({...row}))});

  function disconnect() {
    const previous = client;
    client = undefined;
    connected = false;
    scene = '';
    scenes = [];
    preview = '';
    replayActive = false;
    inputs = [];
    items = [];
    recording = false;
    recordingPaused = false;
    previous?.close();
  }

  async function placements(active,sceneName) {
    const data = await active.request('GetSceneItemList',{sceneName});
    if (client !== active) throw fail(409,'The OBS connection changed.');
    return (Array.isArray(data.sceneItems) ? data.sceneItems : [])
      .filter(row=>typeof row?.sourceName==='string' && Number.isInteger(row.sceneItemId) && typeof row.sceneItemEnabled==='boolean')
      .map(row=>({name:row.sourceName,id:row.sceneItemId,visible:row.sceneItemEnabled}));
  }

  async function refresh(active = client,discover = false) {
    if (!active || !connected) throw fail(409,'Connect OBS before using this control.');
    // Optional requests must not break existing scene and recording controls.
    const [sceneData,recordData,inputData,replayData] = await Promise.all([
      active.request('GetSceneList'),active.request('GetRecordStatus'),
      discover && active.request('GetInputList').catch(()=>null),
      discover && active.request('GetReplayBufferStatus').catch(()=>null),
    ]);
    if (client !== active) throw fail(409,'The OBS connection changed.');
    const previousScene = scene;
    scenes = sceneNames(sceneData.scenes);
    scene = typeof sceneData.currentProgramSceneName === 'string' ? sceneData.currentProgramSceneName : '';
    preview = typeof sceneData.currentPreviewSceneName === 'string' ? sceneData.currentPreviewSceneName : '';
    recording = recordData.outputActive === true;
    recordingPaused = recording && recordData.outputPaused === true;
    if (discover) {
      inputs = (Array.isArray(inputData?.inputs) ? inputData.inputs : []).filter(row=>typeof row?.inputName==='string')
        .map(row=>({name:row.inputName,kind:typeof row.inputKind==='string'?row.inputKind:''}));
      replayActive = replayData?.outputActive === true;
    }
    if (discover || scene !== previousScene) {
      const target=scene;
      items=[];
      const rows=target ? await placements(active,target).catch(()=>[]) : [];
      if (client !== active) throw fail(409,'The OBS connection changed.');
      if (scene===target) items=rows;
    }
    return snapshot();
  }

  async function uniqueItem(active,name,source) {
    const rows=await placements(active,name);
    if (scene===name) items=rows;
    const matches=rows.filter(item=>item.name===source);
    if (matches.length!==1) throw fail(409,'Choose a source placed exactly once in this scene. Refresh OBS sources and try again.');
    return matches[0];
  }

  async function readMute(active,inputName) {
    const {inputMuted}=await active.request('GetInputMute',{inputName});
    if (typeof inputMuted!=='boolean') throw fail(409,'Choose an OBS input with audio.');
    return inputMuted;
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
            if (type === 'CurrentProgramSceneChanged' && typeof data.sceneName === 'string' && data.sceneName!==scene) {
              scene=data.sceneName;
              items=[];
              void placements(channel,scene).then(rows=>{
                if (client===channel && scene===data.sceneName) items=rows;
              }).catch(()=>{});
            }
            if (type === 'CurrentPreviewSceneChanged' && typeof data.sceneName === 'string') preview=data.sceneName;
            if (type === 'StudioModeStateChanged') {
              preview='';
              if (data.studioModeEnabled) void channel.request('GetCurrentPreviewScene').then(row=>{
                if (client===channel && typeof row.currentPreviewSceneName==='string') preview=row.currentPreviewSceneName;
              }).catch(()=>{});
            }
            if (type === 'ReplayBufferStateChanged') replayActive=data.outputActive===true;
            if (type === 'SceneItemEnableStateChanged' && data.sceneName===scene && typeof data.sceneItemEnabled==='boolean') {
              const item=items.find(row=>row.id===data.sceneItemId);
              if (item) item.visible=data.sceneItemEnabled;
            }
            if (type === 'InputMuteStateChanged' && typeof data.inputMuted==='boolean') {
              const input=inputs.find(row=>row.name===data.inputName);
              if (input) input.muted=data.inputMuted;
            }
            if (type === 'RecordStateChanged') {
              recording = data.outputActive === true;
              recordingPaused = recording && data.outputState === 'OBS_WEBSOCKET_OUTPUT_PAUSED';
            }
            if (type === 'SceneListChanged' && Array.isArray(data.scenes)) scenes = sceneNames(data.scenes);
            if (type === 'SceneNameChanged' && typeof data.oldSceneName === 'string' && typeof data.sceneName === 'string') {
              scenes = scenes.map(name => name === data.oldSceneName ? data.sceneName : name);
              if (scene === data.oldSceneName) scene = data.sceneName;
              if (preview === data.oldSceneName) preview = data.sceneName;
            }
          },() => { if (client === channel) disconnect(); });
          client = channel;
          try { await channel.ready; connected = true; return await refresh(channel,true); }
          catch (error) { if (client === channel) disconnect(); throw error; }
        }
        case 'disconnect': disconnect(); return snapshot();
        case 'refresh': return await refresh(client,true);
        case 'studio.preview':
        case 'studio.take': {
          const active=client;
          await refresh(active);
          if (!preview) throw fail(409,'Enable Studio Mode in OBS and refresh the controls.');
          if (!scenes.includes(value.scene)) throw fail(422,'Choose a scene from the connected OBS instance.');
          if (value.operation==='studio.preview') {
            if (preview===value.scene) return snapshot();
            await active.request('SetCurrentPreviewScene',{sceneName:value.scene});
            return await confirm(active,row=>row.preview===value.scene,'Check the current preview in OBS.');
          }
          if (preview!==value.scene) throw fail(409,'The preview changed. Check it before taking it live.');
          if (scene===preview) return snapshot();
          await active.request('TriggerStudioModeTransition');
          return await confirm(active,row=>row.scene===value.scene,'Check the active scene in OBS before trying another transition.');
        }
        case 'replay.save': {
          const active=client;
          if (!active || !connected) throw fail(409,'Connect OBS before using this control.');
          const status=await active.request('GetReplayBufferStatus');
          replayActive=status.outputActive===true;
          if (!replayActive) throw fail(409,'Start Replay Buffer in OBS before saving a replay.');
          await active.request('SaveReplayBuffer');
          return snapshot();
        }
        case 'audio.mute':
        case 'audio.unmute':
        case 'audio.toggle':
        case 'media.play':
        case 'media.pause':
        case 'media.restart':
        case 'media.stop': {
          const active=client;
          if (!active || !connected) throw fail(409,'Connect OBS before using this control.');
          const inputName=value.source;
          const data=await active.request('GetInputList');
          if (typeof inputName!=='string' || !inputName || !Array.isArray(data.inputs) || !data.inputs.some(row=>row?.inputName===inputName))
            throw fail(422,'Choose an input from the connected OBS instance.');
          if (value.operation.startsWith('media.')) {
            const {mediaState}=await active.request('GetMediaInputStatus',{inputName});
            if (typeof mediaState!=='string') throw fail(409,'Choose a playable OBS media source.');
            await active.request('TriggerMediaInputAction',{inputName,mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_'+value.operation.slice(6).toUpperCase()});
          } else {
            const before=await readMute(active,inputName);
            const inputMuted=value.operation==='audio.toggle'?!before:value.operation==='audio.mute';
            if (inputMuted!==before) {
              await active.request('SetInputMute',{inputName,inputMuted});
              if (await readMute(active,inputName)!==inputMuted) throw fail(409,'Check the input mute state in OBS.');
            }
            const row=inputs.find(input=>input.name===inputName);
            if (row) row.muted=inputMuted;
          }
          return snapshot();
        }
        case 'source.show':
        case 'source.hide':
        case 'source.toggle': {
          const active=client;
          const {scene:sceneName,source}=value;
          if (typeof source!=='string' || !source) throw fail(422,'Choose an OBS source.');
          await refresh(active);
          if (!scenes.includes(sceneName)) throw fail(422,'Choose an existing scene.');
          const before=await uniqueItem(active,sceneName,source);
          const sceneItemEnabled=value.operation==='source.toggle'?!before.visible:value.operation==='source.show';
          if (sceneItemEnabled!==before.visible) {
            await active.request('SetSceneItemEnabled',{sceneName,sceneItemId:before.id,sceneItemEnabled});
            const after=await uniqueItem(active,sceneName,source);
            if (before.id!==after.id || after.visible!==sceneItemEnabled) throw fail(409,'Check the source visibility in OBS.');
          }
          return snapshot();
        }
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
