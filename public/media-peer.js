const activeStates = new Set(['connected', 'completed']);
const terminalStatuses = new Set([400, 401, 403, 404, 410, 422]);
const statusDelay = 650;

function active(connection) {
  return activeStates.has(connection.connectionState) || activeStates.has(connection.iceConnectionState);
}

export function readMediaLink(hash = location.hash) {
  const [key, ...options] = hash.slice(1).split('&');
  return {key: /^[\w-]{16,160}$/.test(key) ? key : '', phone: options.includes('mode=phone'), monitor: options.includes('monitor=1')};
}

async function post(base, operation, body, {actionToken, signal, keepalive = false} = {}) {
  const request = new AbortController();
  const abort = () => request.abort();
  const timer = setTimeout(abort, 6000);
  if (signal?.aborted) abort();
  else signal?.addEventListener('abort', abort, {once: true});
  try {
    const response = await fetch(`${base}/${operation}`, {
      method: 'POST', cache: 'no-store', credentials: 'same-origin', keepalive,
      headers: {'Content-Type': 'application/json', ...(actionToken ? {'X-Lyv-Action': actionToken} : {})},
      signal: request.signal,
      body: JSON.stringify(body),
    });
    const data = await response.json().catch(() => null);
    if (!response.ok || !data) {
      const error = new Error(data?.error || 'Could not reach the Lyv! media room.');
      error.status = response.status;
      throw error;
    }
    return data;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener('abort', abort);
  }
}

export function openMediaReceiver(options) {
  return openSession(options);
}

export function openMediaSender(options) {
  return openSession({...options, role: 'guest'});
}

function openSession({role, id, key, source = 'camera', monitor = false, actionToken, video, stream, sources, recordingAllowed = false,
  returnAudio, talkbackEnabled = false, onStatus = () => {}, onGuest = () => {}, onHostRecording = () => {}}) {
  const guest = role === 'guest';
  const program = role === 'output';
  const base = guest ? '/media' : '/api/media';
  const cancel = new AbortController();
  const peers = new Map();
  const retired = new Set();
  let token, iceServers, timer, waitingForOutput, guestKind, guestName, talkback;
  let closed = false, started = false, onAir = false, serverMuted = false, networkLost = false;
  let statusKey, wantsAudio = program, audioBlocked = false;
  let capture = sources ?? (stream ? {camera:stream} : {});
  let publishing = Promise.resolve();
  let frameCallback, frameStream, lastFrameAt = 0, lastPlayTime = 0, reportedAt = 0, playback;

  function captureKeys() {
    return Object.entries(capture).filter(([,item]) => item?.getVideoTracks().some(track => track.readyState === 'live')).map(([key]) => key);
  }

  function watchPlayback() {
    if (!program || !video.requestVideoFrameCallback) return;
    if (frameCallback !== undefined) video.cancelVideoFrameCallback?.(frameCallback);
    frameCallback = undefined;
    frameStream = video.srcObject;
    const watched = frameStream;
    if (!watched) return;
    const frame = () => {
      if (closed || video.srcObject !== watched) return;
      lastFrameAt = performance.now();
      frameCallback = video.requestVideoFrameCallback(frame);
    };
    frameCallback = video.requestVideoFrameCallback(frame);
  }

  function reportPlayback() {
    if (!program || !token || closed) return;
    const now = performance.now();
    if (!video.requestVideoFrameCallback && video.currentTime !== lastPlayTime) {
      lastPlayTime = video.currentTime;
      lastFrameAt = now;
    }
    const receiving = onAir && video.srcObject && video.videoWidth > 0 && lastFrameAt > 0 && now-lastFrameAt < 3000;
    const next = receiving ? (audioBlocked ? 'blocked' : 'playing') : 'waiting';
    if (next === playback && now-reportedAt < 5000) return;
    playback = next;
    reportedAt = now;
    void post(base,'report',{token,playback},{signal:cancel.signal}).catch(() => {});
  }

  function show(phase, message, extra = {}) {
    const next = `${phase}:${message}:${Boolean(extra.audioBlocked)}`;
    if (next !== statusKey) {
      statusKey = next;
      onStatus({phase, message, ...extra});
    }
  }

  function updateMedia() {
    if (closed) return;
    const openPeers = [...peers.values()];
    const current = openPeers.find(peer => active(peer.connection));
    if (program && onAir && !current) {
      waitingForOutput ??= setTimeout(() => stop('The OBS feed did not establish a connection. Trying again…','error'),12_000);
    } else if (waitingForOutput !== undefined) {
      clearTimeout(waitingForOutput);
      waitingForOutput = undefined;
    }
    if (guest && returnAudio) {
      const listening = !networkLost && openPeers.find(peer => peer.talking && active(peer.connection) && peer.remote.getAudioTracks().length)?.remote;
      const output = listening || null;
      returnAudio.muted = !wantsAudio;
      if (returnAudio.srcObject !== output) {
        returnAudio.srcObject = output;
        if (output && wantsAudio) void returnAudio.play().catch(() => {});
      }
    } else if (!guest) {
      const visible = !networkLost && (!program || onAir) && current?.remote.getTracks().length ? current.remote : null;
      if (program) video.muted = !wantsAudio || serverMuted || !visible || audioBlocked;
      if (video.srcObject !== visible) {
        video.srcObject = visible;
        audioBlocked = false;
        if (program) video.muted = !wantsAudio || serverMuted || !visible;
        if (visible) play();
      }
      if (frameStream !== video.srcObject) {
        lastFrameAt = 0;
        watchPlayback();
        frameStream = video.srcObject;
      }
      reportPlayback();
    }
    if (!started) return;
    if (networkLost) show('disconnected', 'Reconnecting to the Lyv! media room…');
    else if (program && !onAir) show('waiting', 'Waiting for the host to put this source on air.');
    else if (current) show('connected', guest ? (onAir ? 'On air' : 'Sharing with the host') : 'Feed connected', {audioBlocked});
    else if (openPeers.some(peer => ['failed','disconnected'].includes(peer.connection.connectionState) ||
        ['failed','disconnected'].includes(peer.connection.iceConnectionState))) {
      show('disconnected', 'The devices could not establish a media connection. Reconnect or ask the host to check the TURN relay.');
    } else if (openPeers.length) show('connecting', 'Connecting the camera feed…');
    else show('waiting', guest ? 'Waiting for the host to open your feed.' : 'Waiting for the camera to join.');
  }

  function play() {
    video?.play().catch(() => {
      if (!program || !video.srcObject || video.muted) return;
      audioBlocked = true;
      video.muted = true;
      void video.play().catch(() => {});
      updateMedia();
    });
  }

  function send(peer, data) {
    return post(base, 'signal', {token, peer, ...data}, {actionToken, signal: cancel.signal});
  }

  function createPeer(id, peerSource = source) {
    if (retired.has(id)) return null;
    if (peers.has(id)) return peers.get(id);
    if (peers.size >= 14) return null;
    const connection = new RTCPeerConnection({iceServers});
    const local = guest ? capture[peerSource] : null;
    if (guest && !local) { connection.close(); return null; }
    const peer = {id, source:peerSource, connection, remote: new MediaStream(), remoteCandidates: [], localCandidates: [], described: false, outgoing: Promise.resolve()};
    peers.set(id, peer);
    if (guest) {
      for (const track of local.getTracks()) connection.addTrack(track, local);
      if (guestKind !== 'phone' && !local.getAudioTracks().length) connection.addTransceiver('audio', {direction: 'recvonly'});
    }
    connection.ontrack = ({track}) => {
      if (guest && (guestKind === 'phone' || track.kind !== 'audio')) return;
      peer.remote.addTrack(track);
      updateMedia();
    };
    connection.onconnectionstatechange = updateMedia;
    connection.oniceconnectionstatechange = updateMedia;
    connection.onicecandidate = ({candidate}) => {
      if (!candidate?.candidate || closed || !peers.has(id)) return;
      const value = candidate.toJSON();
      if (peer.described) enqueueCandidate(peer, value);
      else if (peer.localCandidates.length < 64) peer.localCandidates.push(value);
    };
    updateMedia();
    return peer;
  }

  function enqueueCandidate(peer, candidate) {
    peer.outgoing = peer.outgoing.then(() => {
      if (!closed && peers.get(peer.id) === peer) return send(peer.id, {candidate});
    }).catch(() => {});
  }

  async function sendDescription(peer, description) {
    const {connection} = peer;
    await connection.setLocalDescription(description);
    await send(peer.id, {description: connection.localDescription.toJSON()});
    peer.described = true;
    for (const candidate of peer.localCandidates.splice(0)) enqueueCandidate(peer, candidate);
  }

  function removePeer(id) {
    const peer = peers.get(id);
    retired.add(id);
    if (retired.size > 256) retired.delete(retired.values().next().value);
    if (peer) {
      peers.delete(id);
      peer.connection.close();
      for (const track of peer.remote.getTracks()) track.stop();
    }
    updateMedia();
  }

  async function process(event) {
    if (event.type === 'ended') {
      stop(event.reason || 'This feed was closed by the host.');
      return;
    }
    if (!event.peer || retired.has(event.peer)) return;
    if (event.type === 'gone') {
      removePeer(event.peer);
      return;
    }
    if (event.type === 'peer' && guest) {
      const peer = createPeer(event.peer,event.source ?? 'camera');
      if (peer) await sendDescription(peer, await peer.connection.createOffer());
      return;
    }
    if (event.type !== 'signal') return;
    const peer = guest ? peers.get(event.peer) : createPeer(event.peer);
    if (!peer) return;
    const {connection} = peer;
    if (guest && typeof event.talking === 'boolean') {
      peer.talking = event.talking;
      updateMedia();
    } else if (event.description?.type === (guest ? 'answer' : 'offer')) {
      await connection.setRemoteDescription(event.description);
      for (const candidate of peer.remoteCandidates.splice(0)) await connection.addIceCandidate(candidate).catch(() => {});
      if (role === 'preview' && talkbackEnabled) {
        const audio = connection.getTransceivers().find(item => item.receiver.track.kind === 'audio');
        if (audio) {
          audio.direction = 'sendrecv';
          peer.talkback = audio.sender;
          if (talkback) await peer.talkback.replaceTrack(talkback);
        }
      }
      if (!guest) {
        await sendDescription(peer, await connection.createAnswer());
        if (peer.talkback && talkback) await send(peer.id,{talking:true});
      }
    } else if (event.candidate) {
      if (connection.remoteDescription) await connection.addIceCandidate(event.candidate).catch(() => {});
      else if (peer.remoteCandidates.length < 64) peer.remoteCandidates.push(event.candidate);
    }
  }

  const stop = (message, phase = 'closed') => {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    clearTimeout(waitingForOutput);
    cancel.abort();
    if (frameCallback !== undefined) video?.cancelVideoFrameCallback?.(frameCallback);
    for (const id of peers.keys()) removePeer(id);
    if (video && !guest) { video.srcObject = null; video.muted = true; }
    if (returnAudio) { returnAudio.srcObject = null; returnAudio.muted = true; }
    talkback?.stop();
    if (token) void post(base, 'disconnect', {token}, {actionToken, keepalive: true}).catch(() => {});
    show(phase, message || 'Camera connection closed.');
  };

  let failures = 0;
  async function poll() {
    let data;
    try {
      data = await post(base, 'poll', {token}, {actionToken, signal: cancel.signal});
    } catch (error) {
      if (closed) return;
      if (terminalStatuses.has(error.status) || ++failures >= 5) {
        stop(error.message, 'error');
        return;
      }
      networkLost = true;
      updateMedia();
      timer = setTimeout(poll, Math.min(failures * 650, 2000));
      return;
    }
    if (closed) return;
    failures = 0;
    onAir = Boolean(data.onAir);
    serverMuted = Boolean(data.muted);
    if (guest) {
      onHostRecording(Boolean(data.hostRecording));
      if (data.guestName && data.guestName !== guestName) {
        guestName = data.guestName;
        onGuest({name:guestName,kind:guestKind});
      }
    }
    for (const event of data.events) {
      if (closed) return;
      try { await process(event); }
      catch {
        if (event.peer) removePeer(event.peer);
        if (!guest && !closed) stop('This camera connection failed. Close and reopen the feed to try again.','error');
      }
    }
    networkLost = false;
    updateMedia();
    if (!closed) timer = setTimeout(poll, statusDelay);
  }

  const ready = (async () => {
    if (!window.RTCPeerConnection) {
      stop('Open this page in a browser that supports WebRTC.', 'error');
      return null;
    }
    show('connecting', 'Opening the Lyv! media room…');
    try {
      const connectValue = guest ? {invite:key,sources:captureKeys(),recordingAllowed} : program ? {role,key,monitor} : {role,id,source};
      const response = await post(base, 'connect', connectValue, {actionToken});
      token = response.token;
      if (closed) {
        void post(base, 'disconnect', {token}, {actionToken, keepalive: true}).catch(() => {});
        return null;
      }
      iceServers = response.iceServers;
      guestKind = response.kind;
      guestName = response.name;
      if (guest && response.kind === 'phone') {
        for (const track of capture.camera?.getAudioTracks() ?? []) { capture.camera.removeTrack(track); track.stop(); }
      }
      if (guest) onGuest(response);
      onAir = Boolean(response.onAir);
      serverMuted = Boolean(response.muted);
      started = true;
      updateMedia();
      void poll();
      return response;
    } catch (error) {
      if (!closed) stop(error.message, 'error');
      return null;
    }
  })();

  return {
    ready,
    close: stop,
    allowAudio() {
      if (!program || closed) return;
      wantsAudio = true;
      audioBlocked = false;
      updateMedia();
      play();
    },
    listenToHost(enabled) {
      if (!guest || closed || !returnAudio) return;
      wantsAudio = Boolean(enabled);
      updateMedia();
      if (wantsAudio) void returnAudio.play().catch(() => {});
    },
    async setTalkback(track) {
      if (role !== 'preview' || !talkbackEnabled || closed) throw new Error('Open a private camera preview first.');
      if (track && track.kind !== 'audio') throw new Error('Choose a microphone for talkback.');
      if (talkback === track) return;
      const previous = talkback;
      talkback = track;
      const routes = [...peers.values()].filter(peer => peer.talkback);
      try {
        await Promise.all(routes.map(async peer => {
          await peer.talkback.replaceTrack(track);
          if (peer.described) await send(peer.id,{talking:Boolean(track)});
        }));
        previous?.stop();
      } catch (error) {
        if (!closed) {
          talkback = previous;
          await Promise.allSettled(routes.map(async peer => {
            await peer.talkback.replaceTrack(previous ?? null);
            if (peer.described) await send(peer.id,{talking:Boolean(previous)});
          }));
        }
        track?.stop();
        throw error;
      }
    },
    publish(nextSources, allowRecording) {
      const operation = publishing.then(async () => {
        if (!guest || closed) throw new Error('Connect the video feed first.');
        const previous = capture;
        const previousConsent = recordingAllowed;
        capture = nextSources;
        recordingAllowed = Boolean(allowRecording);
        try {
          if (!token) await ready;
          if (closed || !token) throw new Error('Reconnect to change your video feeds.');
          await post(base,'publish',{token,sources:captureKeys(),recordingAllowed},{signal:cancel.signal});
        } catch (error) {
          capture = previous;
          recordingAllowed = previousConsent;
          throw error;
        }
      });
      publishing = operation.catch(() => {});
      return operation;
    },
    async replaceVideo(track, selectedSource = 'camera') {
      if (!guest || closed) throw new Error('Connect the camera feed first.');
      const current = capture[selectedSource];
      if (!current) throw new Error('Connect the video feed first.');
      const previous = current.getVideoTracks()[0];
      if (previous === track) return;
      const replaced = [];
      try {
        for (const peer of peers.values()) {
          if (peer.source !== selectedSource) continue;
          const sender = peer.connection.getSenders().find(item => item.track?.kind === 'video');
          if (sender) { await sender.replaceTrack(track); replaced.push(sender); }
        }
      } catch (error) {
        await Promise.allSettled(replaced.map(sender => sender.replaceTrack(previous)));
        throw error;
      }
      if (previous) current.removeTrack(previous);
      current.addTrack(track);
    },
  };
}
