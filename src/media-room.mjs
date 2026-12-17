import {randomBytes} from 'node:crypto';
import {isIP} from 'node:net';

import {WorkspaceError} from './store.mjs';
import {readMediaFile, writeMediaFile} from './media-storage.mjs';
import {createMediaRecordings} from './media-recordings.mjs';

const inviteLifetime = 4 * 60 * 60_000;
const idleLifetime = 45_000;
const maxSlots = 6;
const maxReceiversPerRole = 3;
const maxEvents = 128;
const maxInbox = 384 * 1024;
const defaultStun = 'stun:stun.l.google.com:19302';

const secret = () => randomBytes(24).toString('base64url');
const object = value => value && typeof value === 'object' && !Array.isArray(value);
const failure = (status, message) => new WorkspaceError(status, message);
const keyPattern = /^[\w-]{16,160}$/u;
const feeds = ['camera','screen'];
const configOf = ({id,name,kind,key,screenKey,muted,screenMuted}) => ({id,name,kind,key,screenKey,muted,screenMuted});

function iceAddress(value, allowed) {
  if (typeof value !== 'string' || value.length > 300) throw failure(422, 'Check the ICE server address.');
  if (!value.trim()) return '';
  const url = value.trim();
  const match = /^(stun|stuns|turn|turns):(\[[\da-f:.]+\]|[a-z0-9][a-z0-9.-]*)(?::(\d{1,5}))?(?:\?transport=(udp|tcp))?$/iu.exec(url);
  if (!match || !allowed.includes(match[1].toLowerCase()) || (match[4] && !match[1].toLowerCase().startsWith('turn')) ||
      (match[3] && (+match[3] < 1 || +match[3] > 65535)) || (match[2].startsWith('[') && isIP(match[2].slice(1,-1)) !== 6)) {
    throw failure(422, `Use a valid ${allowed[0].toUpperCase()} address and port.`);
  }
  return url;
}

function iceConfiguration(value) {
  const stun = iceAddress(value.stun ?? '', ['stun','stuns']);
  const turn = iceAddress(value.turn ?? '', ['turn','turns']);
  const username = value.username ?? '';
  const credential = value.credential ?? '';
  if (typeof username !== 'string' || typeof credential !== 'string' || username.length > 256 || credential.length > 512 ||
      (turn && (!username.trim() || !credential))) throw failure(422, 'Enter a username and password for the TURN relay.');
  return {stun,turn,username:turn ? username.trim() : '',credential:turn ? credential : ''};
}

function checkedSignal(value, role, link) {
  if (value.talking !== undefined) {
    if (role !== 'preview' || link.state !== 'answered' || typeof value.talking !== 'boolean' ||
        value.description !== undefined || value.candidate !== undefined) throw failure(422,'This private talkback state is invalid.');
    return {talking:value.talking};
  }
  if (object(value.description) && value.candidate === undefined) {
    const {sdp,type} = value.description;
    if (type !== (role === 'guest' ? 'offer' : 'answer') || typeof sdp !== 'string' ||
        sdp.length > 48 * 1024 || !/^v=0\r?\n/u.test(sdp)) throw failure(422, 'This camera session description is invalid.');
    if ((type === 'offer' && link.state !== 'new') || (type === 'answer' && link.state !== 'offered')) {
      throw failure(409, 'The camera connection has already moved to the next step.');
    }
    return {description:{type,sdp}};
  }
  if (object(value.candidate) && value.description === undefined) {
    const {candidate,sdpMid = null,sdpMLineIndex = null,usernameFragment = null} = value.candidate;
    if (typeof candidate !== 'string' || !candidate.startsWith('candidate:') || candidate.length > 2048 ||
        (sdpMid !== null && (typeof sdpMid !== 'string' || sdpMid.length > 128)) ||
        (sdpMLineIndex !== null && (!Number.isSafeInteger(sdpMLineIndex) || sdpMLineIndex < 0 || sdpMLineIndex > 32)) ||
        (usernameFragment !== null && (typeof usernameFragment !== 'string' || usernameFragment.length > 256))) {
      throw failure(422, 'This camera network candidate is invalid.');
    }
    return {candidate:{candidate,sdpMid,sdpMLineIndex,usernameFragment}};
  }
  throw failure(422, 'Send a camera session description or network candidate.');
}

export function createMediaRoom({clock = Date.now, file, recordingsDirectory} = {}) {
  const stored = readMediaFile(file, {version:1,slots:[]});
  function makeSlot(value) {
    return {...configOf(value),invite:secret(),inviteExpiresAt:clock()+inviteLifetime,
      onAir:false,screenOnAir:false,guest:null,sessions:new Set()};
  }
  function decodePresets(fileData) {
    if (fileData?.version !== 1 || !Array.isArray(fileData.slots) || fileData.slots.length > maxSlots) {
      throw failure(422,'Guest Room presets have an unsupported format.');
    }
    const used = new Set();
    return fileData.slots.map(value => {
      const keys = [value?.id,value?.key,value?.screenKey];
      if (!value || typeof value.name !== 'string' || !value.name.trim() || value.name.length > 60 ||
          !['guest','phone'].includes(value.kind) ||
          new Set(keys).size !== keys.length ||
          keys.some(key => typeof key !== 'string' || !keyPattern.test(key) || used.has(key))) {
        throw failure(422,'Guest Room presets contain an invalid camera.');
      }
      for (const key of keys) used.add(key);
      return makeSlot({...value,muted:value.muted === true,screenMuted:value.screenMuted === true});
    });
  }
  const slots = new Map(decodePresets(stored).map(slot => [slot.id,slot]));
  const sessions = new Map();
  const ended = new Map();
  const recordings = createMediaRecordings(recordingsDirectory,clock);
  let ice = {stun:defaultStun,turn:'',username:'',credential:''};

  function save(nextSlots) {
    try { writeMediaFile(file,{version:1,slots:[...nextSlots].map(configOf)}); }
    catch { throw failure(507, 'Lyv! could not save the camera presets. Check local workspace storage.'); }
  }
  const backup = () => ({version:1,slots:[...slots.values()].map(configOf)});

  function restore(presets) {
    if ([...slots.values()].some(slot => slot.guest)) throw failure(409,'End the guest session before restoring camera presets.');
    const next = decodePresets(presets);
    save(next);
    clearSlots('The host restored the video presets.');
    for (const slot of next) slots.set(slot.id,slot);
  }

  function onAir(slot, source) { return source === 'screen' ? slot.screenOnAir : slot.onAir; }
  function muted(slot, source) { return source === 'screen' ? slot.screenMuted : slot.muted; }
  function isSource(value,kind) { return value === 'camera' || value === 'screen' && kind === 'guest'; }

  function requestedSources(value,kind) {
    if (value === undefined) return new Set(['camera']);
    if (!Array.isArray(value) || value.length > 2 || value.some(source => !isSource(source,kind))) {
      throw failure(422,'Choose camera or screen video for this feed.');
    }
    return new Set(value);
  }

  function enqueue(session, event) {
    const bytes = Buffer.byteLength(JSON.stringify(event));
    if (session.events.length >= maxEvents || session.inboxBytes + bytes > maxInbox) return false;
    session.events.push(event);
    session.inboxBytes += bytes;
    return true;
  }

  function unlink(link) {
    for (const session of [link.guest,link.viewer]) {
      session.links.delete(link.id);
      if (session.role === 'output') session.playback = null;
      session.events = session.events.filter(event => event.peer !== link.id);
      session.inboxBytes = session.events.reduce((bytes,event) => bytes + Buffer.byteLength(JSON.stringify(event)),0);
      if (sessions.has(session.token) && !enqueue(session,{type:'gone',peer:link.id})) {
        endSession(session, 'This video connection could not keep up. Reconnect to try again.');
      }
    }
  }

  function endSession(session, reason) {
    if (!sessions.delete(session.token)) return;
    session.slot.sessions.delete(session);
    if (session.role === 'guest') {
      recordings.stopCapture(session);
      session.slot.guest = null;
      session.slot.onAir = false;
      session.slot.screenOnAir = false;
    }
    for (const link of session.links.values()) unlink(link);
    session.events = [];
    while (ended.size >= 256) ended.delete(ended.keys().next().value);
    ended.set(session.token,{role:session.role,reason,expires:clock()+idleLifetime});
  }

  function expire() {
    const now = clock();
    for (const session of sessions.values()) if (now - session.seen >= idleLifetime) {
      endSession(session, 'This video connection timed out. Reconnect to try again.');
    }
    for (const [token,record] of ended) if (record.expires <= now) ended.delete(token);
  }

  function linkViewers(slot) {
    const guest = slot.guest;
    if (!guest) return;
    for (const viewer of slot.sessions) {
      if (viewer.role === 'guest') continue;
      if (!guest.sources.has(viewer.source) || viewer.role === 'output' && !onAir(slot,viewer.source)) {
        for (const link of viewer.links.values()) unlink(link);
      } else if (viewer.links.size === 0) {
        const link = {id:secret(),guest,viewer,state:'new'};
        guest.links.set(link.id,link);
        viewer.links.set(link.id,link);
        const event = {type:'peer',peer:link.id,...(viewer.source === 'screen' ? {source:'screen'} : {})};
        if (!enqueue(guest,event)) {
          endSession(guest,'This video connection could not keep up. Reconnect to try again.');
          return;
        }
      }
    }
  }

  function lookup(token) {
    if (typeof token !== 'string') throw failure(401, 'Reconnect to this Lyv! video source.');
    const session = sessions.get(token);
    if (!session) throw failure(410, 'This video connection has ended. Reconnect to try again.');
    session.seen = clock();
    return session;
  }

  function requireRole(token, role) {
    expire();
    const record = sessions.get(token) ?? ended.get(token);
    if (!record) throw failure(401, 'Reconnect to this Lyv! video source.');
    if (record.role !== role) throw failure(403, 'That video session is unavailable here.');
  }

  function snapshot() {
    expire();
    function describe(slot, source) {
      const viewers = [...slot.sessions].filter(session => session.role === 'output' && session.source === source && !session.diagnostic);
      const recent = viewers.filter(session => session.playback && clock() - session.playback.at <= 20_000);
      return {connected:Boolean(slot.guest?.sources.has(source)),onAir:onAir(slot,source),muted:muted(slot,source),
        viewers:viewers.length, playing:recent.some(session => session.playback.state !== 'waiting'),
        audioBlocked:recent.some(session => session.playback.state === 'blocked')};
    }
    return {slots:[...slots.values()].map(slot => ({id:slot.id,name:slot.name,kind:slot.kind,invite:slot.invite,
      key:slot.key,inviteExpiresAt:slot.inviteExpiresAt,connected:Boolean(slot.guest),onAir:slot.onAir,muted:slot.muted,
      recordingAllowed:slot.guest?.recordingAllowed === true,
      camera:describe(slot,'camera'), ...(slot.kind === 'guest' ? {screen:{key:slot.screenKey,...describe(slot,'screen')}} : {})})),
    ice:{stun:ice.stun,turn:ice.turn,username:ice.username,credentialConfigured:Boolean(ice.credential)},
    recordingsEnabled:recordings.enabled,recordings:recordings.list()};
  }

  function clearSlots(reason) {
    for (const session of sessions.values()) endSession(session, reason);
    slots.clear();
  }

  function command(value) {
    expire();
    if (!object(value)) throw failure(422, 'Choose a video room action.');
    const {action} = value;
    if (action === 'preset.export') return {...snapshot(),presets:backup()};
    if (action === 'preset.restore') restore(value.presets);
    else if (action === 'create') {
      const name = typeof value.name === 'string' ? value.name.trim() : '';
      if (!name || name.length > 60 || !['guest','phone'].includes(value.kind)) {
        throw failure(422, 'Choose a guest or phone camera and enter a name up to 60 characters.');
      }
      if (slots.size >= maxSlots) throw failure(409, `Remove a source before adding another. A room supports up to ${maxSlots}.`);
      const id = secret();
      const slot = makeSlot({id,name,kind:value.kind,key:secret(),screenKey:secret(),muted:false,screenMuted:false});
      save([...slots.values(),slot]);
      slots.set(id,slot);
    } else if (action === 'clear') {
      save([]);
      clearSlots('The host closed the video room.');
    } else if (action === 'disconnectAll') {
      for (const slot of slots.values()) {
        if (slot.guest) endSession(slot.guest,'The host disconnected the camera. Open the invitation to reconnect.');
        if (value.revokeInvites === true) {
          slot.invite = secret();
          slot.inviteExpiresAt = clock()+inviteLifetime;
        }
      }
    } else if (action === 'ice') {
      if ([...slots.values()].some(slot => slot.onAir || slot.screenOnAir)) throw failure(409, 'Take the video sources off air before changing network settings.');
      const credential = value.turn === ice.turn && !value.credential ? ice.credential : value.credential;
      const next = iceConfiguration({...value,credential});
      if (JSON.stringify(next) !== JSON.stringify(ice)) {
        ice = next;
        for (const session of sessions.values()) endSession(session,'The host changed video network settings. Reconnect to continue.');
      }
    } else if (action === 'record.cancel') {
      recordings.cancel(value.recordingId);
    } else if (action === 'record.begin') {
      recordings.begin(value.recordingId,slots.get(recordings.slotFor(value.recordingId))?.guest);
    } else if (action === 'record.finish') {
      recordings.finish(value.recordingId);
    } else if (action === 'record.remove') {
      recordings.remove(value.recordingId);
    } else if (['stage','mute','remove','rotate','rename','record.start'].includes(action)) {
      const slot = slots.get(value.id);
      if (!slot) throw failure(404, 'This video source no longer exists.');
      const source = value.source ?? 'camera';
      if (!isSource(source,slot.kind)) throw failure(422,'Choose camera or screen video for this feed.');
      if (action === 'stage') {
        if (typeof value.onAir !== 'boolean') throw failure(422, 'Choose whether to put this source on air.');
        if (value.onAir && !slot.guest?.sources.has(source)) throw failure(409, 'Wait for this video source to connect before putting it on air.');
        const property = source === 'screen' ? 'screenOnAir' : 'onAir';
        slot[property] = value.onAir;
        linkViewers(slot);
      } else if (action === 'mute') {
        if (typeof value.muted !== 'boolean') throw failure(422, 'Choose whether to mute this source.');
        const property = source === 'screen' ? 'screenMuted' : 'muted';
        save([...slots.values()].map(item => item === slot ? {...slot,[property]:value.muted} : item));
        slot[property] = value.muted;
      } else if (action === 'remove') {
        save([...slots.values()].filter(item => item !== slot));
        slots.delete(slot.id);
        for (const session of slot.sessions) endSession(session,'The host removed this video source.');
      } else if (action === 'rename') {
        const name = typeof value.name === 'string' ? value.name.trim() : '';
        if (!name || name.length > 60) throw failure(422,'Enter a camera name up to 60 characters.');
        save([...slots.values()].map(item => item === slot ? {...slot,name} : item));
        slot.name = name;
      } else if (action === 'record.start') {
        if (!slot.guest?.sources.has(source) || !slot.guest.recordingAllowed) {
          throw failure(409, 'Ask the guest to enable host recording for this video source.');
        }
        return {...snapshot(),reservation:recordings.start(slot,source)};
      } else {
        slot.invite = secret();
        slot.inviteExpiresAt = clock()+inviteLifetime;
        if (slot.guest) endSession(slot.guest,'The host replaced this invitation. Ask for the new link.');
      }
    } else throw failure(422, 'Choose a supported video room action.');
    return snapshot();
  }

  function connect(role, value) {
    expire();
    if (!object(value) || !['guest','preview','output'].includes(role)) throw failure(422, 'Choose a valid video connection.');
    const slot = role === 'preview' ? slots.get(value.id) : [...slots.values()].find(item => role === 'guest' ?
      item.invite === value.invite : item.key === value.key || item.kind === 'guest' && item.screenKey === value.key);
    if (!slot || (role === 'guest' && slot.inviteExpiresAt <= clock())) {
      throw failure(404, role === 'guest' ? 'This invitation is invalid or has expired. Ask the host for a new link.' : 'This video source is unavailable.');
    }
    if (role === 'guest' && slot.guest) throw failure(409, 'This invitation is already connected. Stop the other camera or ask the host for a new link.');
    const source = role === 'output' ? (value.key === slot.screenKey ? 'screen' : 'camera') : value.source ?? 'camera';
    if (!isSource(source,slot.kind)) throw failure(422,'Choose camera or screen video for this feed.');
    const diagnostic = role === 'output' && value.monitor === true;
    const receivers = [...slot.sessions].filter(session => session.role === role && session.source === source && session.diagnostic === diagnostic);
    if (role !== 'guest' && receivers.length >= (diagnostic ? 1 : maxReceiversPerRole)) {
      throw failure(409, 'Close an unused preview or OBS source and try again.');
    }
    const token = secret();
    const session = {token,slot,role,source,diagnostic,seen:clock(),events:[],inboxBytes:0,links:new Map(),playback:null,
      ...(role === 'guest' ? {sources:requestedSources(value.sources,slot.kind),recordingAllowed:value.recordingAllowed === true} : {})};
    sessions.set(token,session);
    slot.sessions.add(session);
    if (role === 'guest') slot.guest = session;
    linkViewers(slot);
    const iceServers = [];
    if (ice.stun) iceServers.push({urls:ice.stun});
    if (ice.turn) iceServers.push({urls:ice.turn,username:ice.username,credential:ice.credential});
    return {token,iceServers,name:slot.name,kind:slot.kind,source,onAir:onAir(slot,source),muted:muted(slot,source)};
  }

  function poll(token) {
    expire();
    const record = ended.get(token);
    if (record) return {events:[{type:'ended',reason:record.reason}],onAir:false,muted:true};
    const session = lookup(token);
    const {events,slot} = session;
    session.events = [];
    session.inboxBytes = 0;
    const program = session.role === 'guest' ? slot.onAir || slot.screenOnAir : onAir(slot,session.source);
    const hostRecording = session.role === 'guest' && session.recordingAllowed && recordings.capturing(session);
    return {events,onAir:program,muted:muted(slot,session.source),...(session.role === 'guest' ? {guestName:slot.name} : {}),
      ...(hostRecording ? {hostRecording:true} : {})};
  }

  function publish(token,value) {
    expire();
    const session = lookup(token);
    if (session.role !== 'guest') throw failure(403, 'Only the guest can publish camera and screen tracks.');
    session.sources = requestedSources(value.sources,session.slot.kind);
    if (typeof value.recordingAllowed === 'boolean') session.recordingAllowed = value.recordingAllowed;
    if (!session.recordingAllowed) recordings.stopCapture(session);
    for (const source of feeds) {
      if (session.sources.has(source)) continue;
      recordings.stopCapture(session,source);
      if (source === 'screen') session.slot.screenOnAir = false;
      else session.slot.onAir = false;
    }
    linkViewers(session.slot);
    return {ok:true};
  }

  function report(token,value) {
    expire();
    const session = lookup(token);
    if (session.role !== 'output') throw failure(403,'Only an OBS output can report playback.');
    if (!['playing','waiting','blocked'].includes(value.playback)) throw failure(422,'Choose a valid playback status.');
    const live = onAir(session.slot,session.source) && [...session.links.values()].some(link => link.state === 'answered');
    session.playback = {state:live ? value.playback : 'waiting',at:clock()};
    return {ok:true};
  }

  function signal(token, value) {
    expire();
    const session = lookup(token);
    const link = object(value) ? session.links.get(value.peer) : null;
    if (!link) throw failure(409, 'This viewer is no longer connected.');
    const target = session === link.guest ? link.viewer : link.guest;
    const fields = checkedSignal(value,session.role,link);
    if (!enqueue(target,{type:'signal',peer:link.id,...fields})) {
      endSession(target,'This video connection could not keep up. Reconnect to try again.');
      throw failure(409, 'This viewer is no longer connected.');
    }
    if (fields.description) link.state = fields.description.type === 'offer' ? 'offered' : 'answered';
    return {ok:true};
  }

  function disconnect(token) {
    expire();
    if (sessions.has(token)) endSession(sessions.get(token),'This video connection was closed.');
    return {ok:true};
  }

  return {snapshot,command,connect,poll,signal,publish,report,disconnect,requireRole,backup,restore,
    recording:recordings.recording,saveRecording:recordings.save,close() {
    clearSlots('The host closed the video room.');
    ice = {stun:defaultStun,turn:'',username:'',credential:''};
  }};
}
