import {randomUUID, timingSafeEqual} from 'node:crypto';
import {createReadStream,existsSync,mkdirSync,renameSync,rmSync,writeFileSync} from 'node:fs';
import {readFile,stat} from 'node:fs/promises';
import {createServer} from 'node:http';
import {networkInterfaces} from 'node:os';
import {dirname, extname, join, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

import {createStore, workspaceMode, WorkspaceError} from './src/store.mjs';
import {createLiveService, LiveError} from './src/live-service.mjs';
import {createChatTools} from './src/chat-tools.mjs';
import {createYapCore} from './src/yap-core.mjs';
import {providers as liveProviders} from './src/providers/index.mjs';
import {createPadRemote} from './src/pad-remote.mjs';
import {desktopHome} from './src/pad-discovery.mjs';
import {createMediaRoom} from './src/media-room.mjs';
import {createMediaAccess} from './src/media-access.mjs';
import {createMediaTunnelInstaller} from './src/media-tunnel-binary.mjs';
import {resolveTileAction} from './src/show.mjs';
import {createFishing} from './src/fishing.mjs';
import {createGameRoom,publishedGames} from './src/games/room.mjs';
import {createPlayerPanels} from './src/games/panels.mjs';
import {viewerQuizCommand} from './src/quiz.mjs';
import {createTrivioza} from './src/core-launch.mjs';
import {createObsControl} from './src/obs.mjs';

const root = fileURLToPath(new URL('.', import.meta.url));
const publicRoot = join(root, 'public');
const maxBody = 512 * 1024;
const mime = {'.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.ogg':'audio/ogg', '.mp4':'video/mp4', '.vtt':'text/vtt; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml', '.webp':'image/webp', '.png': 'image/png', '.ico': 'image/x-icon'};

const secureHeaders = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'X-Content-Type-Options': 'nosniff',
  'Referrer-Policy': 'no-referrer',
  'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
  'Cache-Control': 'no-store',
};
const mediaPageHeaders = {
  'Content-Security-Policy': "default-src 'self'; media-src 'self' blob:; style-src 'self' 'unsafe-inline'; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'Permissions-Policy': 'camera=(self), microphone=(self), display-capture=(self), geolocation=()',
};
const guestAssets = new Set(['/media-peer.css', '/media-peer.js', '/media-guest.js']);
const mediaActions = new Set(['connect','poll','signal','disconnect','publish','report']);

const loopback = address => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(address);
const padAddresses = () => [...new Set(Object.values(networkInterfaces()).flat().filter(row => row &&
  row.family === 'IPv4' && !row.internal && /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/u.test(row.address)).map(row => row.address))];

function localRequest(request) {
  const host = request.headers.host ?? '';
  if (!loopback(request.socket.remoteAddress) || !/^(127\.0\.0\.1|localhost|mymio\.localhost|\[::1\])(?::[0-9]{1,5})?$/iu.test(host)) {
    throw new WorkspaceError(403, 'Open Lyv! on this computer.');
  }
  if (request.headers.origin !== undefined && request.headers.origin !== `http://${host}`) {
    throw new WorkspaceError(403, 'Open the controls from the Lyv! workspace.');
  }
}

function json(response, status, value) {
  response.writeHead(status, {...secureHeaders, 'Content-Type': 'application/json; charset=utf-8'});
  response.end(JSON.stringify(value));
}

async function readBody(request, limit = maxBody) {
  const chunks = [];
  let bytes = 0;
  for await (const chunk of request) {
    bytes += chunk.length;
    if (bytes <= limit) chunks.push(chunk);
  }
  if (bytes > limit) throw new WorkspaceError(413, 'This request is too large.');
  return Buffer.concat(chunks);
}

async function body(request, limit) {
  if (request.headers['content-type']?.split(';')[0].trim().toLowerCase() !== 'application/json') {
    throw new WorkspaceError(415, 'Send workspace changes as JSON.');
  }
  const data = await readBody(request, limit);
  try {
    const value = JSON.parse(data.toString('utf8'));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new WorkspaceError(400, 'The workspace change could not be read.');
}

// Browser players seek while the rest of the operator desk stays responsive.
async function lessonVideo(response,path,range,headers){
  const {size}=await stat(path);
  const base={...headers,'Accept-Ranges':'bytes','Content-Type':'video/mp4'};
  const part=range&&/^bytes=(\d*)-(\d*)$/.exec(range);
  let start=0,end=size-1;
  if(part&&(part[1]||part[2])){
    if(!part[1])start=Math.max(0,size-Number(part[2]));
    else {
      start=Number(part[1]);
      if(part[2])end=Math.min(end,Number(part[2]));
    }
    if(start>end){
      response.writeHead(416,{...base,'Content-Range':'bytes */'+size});
      response.end();
      return;
    }
    base['Content-Range']=`bytes ${start}-${end}/${size}`;
  }
  response.writeHead(base['Content-Range']?206:200,{...base,'Content-Length':end-start+1});
  const media=createReadStream(path,{start,end});
  response.once('close',()=>media.destroy());
  media.on('error',()=>response.destroy());
  media.pipe(response);
}

async function asset(response, pathname, extraHeaders = {},range) {
  let file = pathname === '/' ? 'index.html' : pathname === '/display' ? 'display.html' : pathname.slice(1);
  try {
    file = decodeURIComponent(file);
  } catch {
    throw new WorkspaceError(404, 'This page could not be found.');
  }
  const type = mime[extname(file)];
  if (!type || !file.split('/').every(part => /^[a-z0-9][a-z0-9._-]*$/iu.test(part))) {
    throw new WorkspaceError(404, 'This page could not be found.');
  }
  try {
    if(type==='video/mp4')return await lessonVideo(response,join(publicRoot,file),range,{...secureHeaders,...extraHeaders});
    const data = await readFile(join(publicRoot, file));
    response.writeHead(200, {...secureHeaders, ...extraHeaders, 'Content-Type': type});
    response.end(data);
  } catch (error) {
    if (error.code === 'ENOENT' || error.code === 'EISDIR') throw new WorkspaceError(404, 'This page could not be found.');
    throw error;
  }
}

export function createLyvServer({file = join(root, '.local', 'workspace.json'), time, createId,
  providers = liveProviders, providerRequest, providerWebSocket, webhookUrl = '', padAddress = '', padPort = 8782,
  mediaPort = 8783, mediaOptions = {}, gamePanelPort=8784, gamePanelOptions={}, obsWebSocket, yapRequest, homeLookup=desktopHome} = {}) {
  const store = createStore({file, time, createId});
  const yap = createYapCore({request:yapRequest});
  const chatTools = createChatTools({file:file+'.chat-tools.json',time,createId,
    post:(provider,text)=>live.execute(provider,'reply',{text},randomUUID())});
  const actionToken = randomUUID();
  const streams = new Map();
  const lakes = {rehearsal:createFishing({clock:time}),live:createFishing({clock:time})};
  const fishingView = mode => mode === 'live' ? 'live-fishing' : 'fishing';
  const panelHooks=mode=>({
    onAccess:entry=>panels[mode].request(entry),
    onPair:entry=>panels[mode].pair(entry),
    onLeave:key=>panels[mode].revoke(key)
  });
  const gameRooms = {
    rehearsal:createGameRoom({...panelHooks('rehearsal'),clock:time,file:file+'.games-rehearsal-campaigns.json',lineup:publishedGames}),
    live:createGameRoom({...panelHooks('live'),clock:time,file:file+'.games-live-campaigns.json',live:true,lineup:publishedGames,
      post:text=>live.execute('twitch','reply',{text},randomUUID())})
  };
  const gameViews = {rehearsal:['games','games-output'],live:['live-games','live-games-output']};
  const triviaViews = {rehearsal:'trivioza',live:'live-trivioza'};
  const trivia = createTrivioza({file,now:time,onState:mode => {
    notify([triviaViews[mode]]);
    if (padMode===mode) pad?.notify();
  },onUnavailable:() => {
    pad?.notify();
    for (const [client,view] of streams) {
      if (Object.values(triviaViews).includes(view)) client.end();
    }
  }});
  let triviaReferences;
  const send = (client, event) => {
    if (client.destroyed || client.writableLength > 512 * 1024) {
      streams.delete(client);
      client.destroy();
    } else client.write(event);
  };
  const encode = value => `event: state\ndata: ${JSON.stringify(value)}\n\n`;
  const output = isLive => {
    if (!isLive) return store.output();
    const {activity,messages} = live.snapshot();
    const program = store.output('live',messages);
    return {...program,showTitle:activity?.title ?? program.showTitle,featured:live.output(),poll:live.pollOutput()};
  };
  const valueFor = view => {
    if (view === triviaViews.rehearsal) return trivia.get('rehearsal');
    if (view === triviaViews.live) return trivia.get('live');
    if (gameViews.live.includes(view)) return gameRooms.live.snapshot(view.endsWith('-output'));
    if (gameViews.rehearsal.includes(view)) return gameRooms.rehearsal.snapshot(view.endsWith('-output'));
    if (view === 'fishing') return lakes.rehearsal.snapshot();
    if (view === 'live-fishing') return lakes.live.snapshot();
    if (view === 'live') return live.snapshot();
    if (view === 'live-overview') {
      const {activity,messages,providers} = live.snapshot();
      return {show:activity?.title ?? '',waiting:messages.filter(item => item.status === 'held').length,
        providers:providers.map(({name,status}) => ({name,status})),message:live.output(),poll:live.pollOutput()?.question ?? ''};
    }
    if (view === 'workspace') return store.snapshot();
    if (view === 'live-workspace') return store.snapshot('live');
    return output(view === 'live-output');
  };
  function notify(views) {
    const values = new Map();
    for (const [client, view] of streams) {
      if (!views.includes(view)) continue;
      if (!values.has(view)) values.set(view, encode(valueFor(view)));
      send(client, values.get(view));
    }
  }
  function updateWorkspace(mode) {
    if (mode === 'live') refreshPolicy(store.snapshot('live'));
    notify(['workspace','live-workspace',mode === 'live' ? 'live-output' : 'output']);
    pad?.notify();
  }
  function commitWorkspace(revision, command, mode = 'rehearsal', options) {
    const clearsChat = mode === 'live' && (command?.type === 'tile.press' ?
      resolveTileAction(store.snapshot(mode),command).actions : [command])
      .some(action => action?.type === 'audience.feature' && action.id === null);
    // Only play a simulated command once its entire workspace action has committed.
    const pending = [];
    const practice = [];
    const toolMessages = [];
    const claimMessage = message => {
      if (mode !== 'rehearsal') return false;
      if (!(lakes.rehearsal.claims(message) || gameRooms.rehearsal.claims(message))) {
        toolMessages.push(message);
        if (chatTools.claims(mode,message)) return true;
        if (message.platform === 'twitch' && trivia.get(mode)?.phase === 'open') practice.push(message);
        return false;
      }
      pending.push(message);
      return true;
    };
    const next = store.command(revision,command,mode,{...options,claimMessage});
    for (const message of toolMessages) chatTools.receive(mode,message);
    for (const message of pending) {
      if (!lakes.rehearsal.receive(message)) gameRooms.rehearsal.receive(message);
    }
    if (!next.room.quiz.game?.audience || next.room.quiz.game.phase !== 'question') {
      for (const {name,text,at} of practice) trivia.forward(mode,{user:'test:'+name.normalize('NFKC').toLowerCase(),display:name,text,at});
    }
    if (clearsChat) live.review({operation:'feature',id:null});
    updateWorkspace(mode);
    return next;
  }
  const live = createLiveService({providers, request:providerRequest, WebSocket:providerWebSocket, clock:time, id:createId, webhookUrl,
    publications:store.snapshot('live').room.publications ?? [], persistPublications:rows => {
      store.recordLive('publications',rows);
      notify(['workspace','live-workspace']);
      pad?.notify();
    },
    recaps:store.snapshot('live').room.liveRecaps ?? [], persistRecaps:rows => {
      store.recordLive('liveRecaps',rows);
      notify(['workspace','live-workspace']);
      pad?.notify();
    },
    notify:() => notify(['live','live-output','live-overview']), schedule:identifier => store.snapshot('live').room.schedule.find(event => event.id === identifier),
    onApprovedMessage:row => {
      if (!row.authorId) return;
      if (lakes.live.receive(row)) return true;
      if (gameRooms.live.receive(row)) return true;
      const workspace = store.snapshot('live');
      const answer = viewerQuizCommand(workspace.room.quiz,{text:row.text,viewerId:`${row.provider}:${row.authorId}`,now:workspace.clock});
      if (answer) {commitWorkspace(workspace.revision,answer,'live');return true;}
      if (chatTools.receive('live',row)) return true;
      if (row.provider === 'twitch') trivia.forward('live',{user:row.authorId,display:row.name,text:row.text,at:row.at});
    },
    apply:command => commitWorkspace(store.snapshot('live').revision,command,'live')});
  const refreshPolicy = snapshot => live.policy(snapshot.room.filters.words, snapshot.room.automation);
  refreshPolicy(store.snapshot('live'));
  let padMode = 'rehearsal';
  const makePad = (address,mode) => createPadRemote({address,port:padPort,workspace:() => store.snapshot(mode),
    quizState:()=>trivia.get(mode),quizControl:command=>trivia.control(mode,command),
    alertControl:mode==='live'?operation=>yap.run({operation}):undefined,
    press:({expected,boardId,tileId,gesture}) => commitWorkspace(expected,{type:'tile.press',boardId,tileId,gesture},mode)});
  let pad = padAddress ? makePad(padAddress,padMode) : null;
  let padWorking = false;
  const padInfo = mode => {
    if (!pad?.server.listening) return {enabled:false,addresses:padAddresses()};
    const info=pad.pairingInfo();
    if (mode!==undefined && mode!==padMode) {
      info.code=null;
      info.manualCode=null;
      info.allowQuiz=info.allowAlerts=false;
      info.expiresAt=null;
    }
    return {enabled:true,mode:padMode,...info};
  };
  const media = createMediaRoom({file:join(dirname(file),'media-room.json'),recordingsDirectory:join(dirname(file),'media-recordings')});
  const obs = createObsControl({WebSocket:obsWebSocket});
  const externalActions = new Set();

  async function runWorkspaceAction(revision, command, mode) {
    if (command?.type !== 'tile.press') return commitWorkspace(revision,command,mode);
    const snapshot = store.snapshot(mode);
    if (snapshot.revision !== revision) throw new WorkspaceError(409,'Another change was saved first. Review the controls, then try again.');
    let selection;
    try { selection = resolveTileAction(snapshot,command); }
    catch (error) { throw new WorkspaceError(422,error.message); }
    const action = selection.integration;
    if (!action) return commitWorkspace(revision,command,mode);
    if (mode !== 'live') throw new WorkspaceError(403,'Switch to Live before operating an external destination or device.');
    const key = `${selection.board.id}:${selection.button.id}`;
    if (externalActions.has(key)) throw new WorkspaceError(409,'Wait for this Launchpad action to finish.');
    externalActions.add(key);
    try {
      const {target,operation} = action;
      if (target === 'obs') await obs.execute(action);
      else if (target === 'yap') await yap.run({operation});
      else if (target === 'guest') media.command({...action,action:operation});
      else await live.execute(target,operation,{...action,id:action.destinationId,seconds:action.duration},randomUUID());
      try {
        return commitWorkspace(store.snapshot(mode).revision,{...command,type:'tile.commit-external',action},mode,{externalCommit:true});
      } catch {
        throw new WorkspaceError(409,'The external action completed. Lyv! could not update the button state. Check the destination before pressing again.');
      }
    } finally { externalActions.delete(key); }
  }

  function requireAction(request) {
    const received = Buffer.from(request.headers['x-lyv-action'] ?? '');
    const expected = Buffer.from(actionToken);
    if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
      throw new WorkspaceError(403, 'Refresh Lyv! before making another change.');
    }
  }

  function errorResponse(response, error) {
    const known = error instanceof WorkspaceError || error instanceof LiveError ||
      (Number.isInteger(error.status) && error.status >= 400 && error.status < 600 && typeof error.message === 'string');
    if (!response.headersSent) json(response, known ? error.status : 500,
      {error: known ? error.message : 'Lyv! could not complete this request.'});
    else response.end();
  }

  async function mediaRequest(request, response, pathname, fromGuest) {
    const action = pathname.slice((fromGuest ? '/media/' : '/api/media/').length);
    if (request.method !== 'POST' || !mediaActions.has(action)) throw new WorkspaceError(404, 'This guest link could not be found.');
    const value = await body(request, 96 * 1024);
    if (action === 'connect') {
      if (fromGuest) return json(response,200,media.connect('guest',value));
      if (value.role === 'preview') requireAction(request);
      else if (value.role !== 'output') throw new WorkspaceError(422, 'Choose Preview or OBS output.');
      return json(response,200,media.connect(value.role,value));
    }
    if (fromGuest) media.requireRole(value.token, 'guest');
    if (action === 'poll') return json(response,200,media.poll(value.token));
    if (action === 'publish' && fromGuest) return json(response,200,media.publish(value.token,value));
    if (action === 'report' && !fromGuest) {
      media.requireRole(value.token,'output');
      return json(response,200,media.report(value.token,value));
    }
    if (action === 'publish' || action === 'report') throw new WorkspaceError(404,'This media action is unavailable here.');
    if (action === 'signal') media.signal(value.token,value);
    else media.disconnect(value.token);
    return json(response,200,{ok:true});
  }

  async function guestPage(response, pathname) {
    if (pathname === '/media/guest') return asset(response, '/media-guest.html', mediaPageHeaders);
    if (guestAssets.has(pathname)) return asset(response, pathname);
    throw new WorkspaceError(404, 'This guest link could not be found.');
  }

  const mediaInstaller = createMediaTunnelInstaller({directory:join(dirname(file),'media-tools')});
  const panelInstaller=createMediaTunnelInstaller({directory:join(dirname(file),'player-tools')});
  const panelDeps={asset,json,body,errorResponse,clock:time};
  const panels={
    live:createPlayerPanels({...panelDeps,room:gameRooms.live,live,port:gamePanelPort,
      prepareExecutable:panelInstaller.available?panelInstaller.prepare:undefined,tunnelOptions:gamePanelOptions}),
    rehearsal:createPlayerPanels({...panelDeps,room:gameRooms.rehearsal})
  };
  const mediaAccess = createMediaAccess({prepareExecutable:mediaInstaller.available ? mediaInstaller.prepare : undefined,
    ...mediaOptions, port:mediaPort,
    onLinkClosed:() => media.command({action:'disconnectAll',revokeInvites:true}), handler:async (request,response) => {
    try {
      const url = new URL(request.url, 'http://localhost');
      if (request.method === 'GET') return await guestPage(response,url.pathname);
      const {publicOrigin} = mediaAccess.snapshot();
      if (!publicOrigin || request.headers.origin !== publicOrigin || request.headers['sec-fetch-site'] === 'cross-site') {
        throw new WorkspaceError(403, 'Open the invitation from its HTTPS guest link.');
      }
      if (!url.pathname.startsWith('/media/')) throw new WorkspaceError(404, 'This guest link could not be found.');
      await mediaRequest(request,response,url.pathname,true);
    } catch (error) { errorResponse(response,error); }
  }});
  const mediaInfo = () => ({...media.snapshot(), ...mediaAccess.snapshot()});
  const mediaAccessActions = new Set(['address','tunnel.start','tunnel.stop']);
  let mediaAccessChanging = false;

  async function changeMedia(value) {
    if (!mediaAccessActions.has(value.action)) {
      return {...media.command(value),...mediaAccess.snapshot()};
    }
    if (mediaAccessChanging) throw new WorkspaceError(409, 'Wait while Lyv! updates the guest link.');
    mediaAccessChanging = true;
    try {
      if (value.action === 'address') {
        const previous = mediaAccess.snapshot().publicOrigin;
        await mediaAccess.setAddress(value.address);
        if (previous && previous !== mediaAccess.snapshot().publicOrigin) media.command({action:'disconnectAll',revokeInvites:true});
      } else if (value.action === 'tunnel.start') await mediaAccess.start();
      else {
        media.command({action:'disconnectAll',revokeInvites:true});
        await mediaAccess.stop();
      }
    } finally { mediaAccessChanging = false; }
    return mediaInfo();
  }

  async function padCommand(value, mode) {
    if (padWorking) throw new WorkspaceError(409,'Wait while Launchpad changes its connection.');
    padWorking = true;
    try {
      if (value.action === 'enable') {
        if (pad) throw new WorkspaceError(409,'Launchpad is already configured.');
        if (!padAddresses().includes(value.address)) throw new WorkspaceError(422,'Choose a private address on this computer.');
        const next = makePad(value.address,mode);
        try {
          await new Promise((done,reject) => {
            next.server.once('error',reject);
            next.server.listen(padPort,value.address,() => {next.server.removeListener('error',reject);done();});
          });
          pad = next;
          padMode = mode;
          pad.issueCode();
        } catch {
          await next.close();
          throw new WorkspaceError(409,'Lyv! could not start Launchpad on that address. Check the selected interface and port.');
        }
      } else if (value.action === 'disable') {
        await pad?.close();
        pad = null;
      } else if (value.action === 'pair') {
        if (!pad?.server.listening) throw new WorkspaceError(409,'Enable the private-network Launchpad listener first.');
        if (mode!==padMode) throw new WorkspaceError(409,`Open ${padMode==='live'?'Live':'Rehearsal'} Launchpad to pair this device.`);
        pad.issueCode({allowQuiz:value.allowQuiz,allowAlerts:value.allowAlerts});
      } else throw new WorkspaceError(422,'Choose a Launchpad connection action.');
      return padInfo(mode);
    } finally { padWorking = false; }
  }
  // Coalesce a burst of commands into a single update per lake.
  const published = {rehearsal:0,live:0};
  function flushFishing(mode) {
    const revision = lakes[mode].tick();
    if (revision === published[mode]) return;
    published[mode] = revision;
    notify([fishingView(mode)]);
  }
  const gameRevision = {rehearsal:0,live:0};
  function flushGames(mode) {
    const revision=gameRooms[mode].tick();
    if (revision===gameRevision[mode]) return;
    gameRevision[mode]=revision;
    notify(gameViews[mode]);
  }
  // The local arcade fight has sub-200 ms strike windows. Use its own clock
  // only while a keyboard fight is underway. Other games keep their usual pace.
  let fightClock;
  function refreshFights(){
    const active=Object.keys(gameRooms).filter(mode=>gameRooms[mode].fastFrames());
    if(!active.length){clearInterval(fightClock);fightClock=null;return;}
    fightClock??=setInterval(refreshFights,40).unref();
    for(const mode of active)flushGames(mode);
  }
  const fishingClock = setInterval(() => {
    flushFishing('rehearsal');
    flushFishing('live');
    for(const mode of ['rehearsal','live']){
      if(!gameRooms[mode].fastFrames())flushGames(mode);
    }
    if(!fightClock)refreshFights();
    trivia.tick();
  },200);
  fishingClock.unref();
  const heartbeat = setInterval(() => {
    for (const client of streams.keys()) send(client, ': heartbeat\n\n');
  }, 15000);
  heartbeat.unref();

  const server = createServer({requestTimeout: 15000, headersTimeout: 10000}, async (request, response) => {
    try {
      localRequest(request);
      const url = new URL(request.url, 'http://localhost');
      const {pathname} = url;
      const mode = workspaceMode(request.method === 'GET' ? url.searchParams.get('mode') : request.headers['x-lyv-mode']);
      if (request.method==='GET') {
        const path=pathname.replace(/\/$/u,'');
        if (path==='/home') {
          const home=await homeLookup();
          if(!home)return await asset(response,'/start.html');
          response.writeHead(302,{...secureHeaders,Location:home}).end();
          return;
        }
        const selected=url.searchParams.has('mode') ? mode : 'live';
        const location=path==='/lyv' ? '/?mode='+selected :
          path==='/yap' ? 'http://mymio.localhost:8765/live/streamer/' :
          path==='/launchpad' ? '/?mode='+selected+'#launchpad' :
          path==='/trivioza/studio' ? '/live/trivioza/?mode='+selected :
          path==='/trivioza/overlay' ? '/trivioza/?mode='+selected :
          path==='/live/launchpad' ? '/launchpad-popout.html?mode=live' :
          path==='/live/launchpad/board' ? '/?mode=live#launchpad' :
          pathname==='/pad.html' ? (padInfo().url ?? '/?mode='+mode+'#launchpad') : null;
        if (location) {
          response.writeHead(302,{...secureHeaders,Location:location}).end();
          return;
        }
      }
      if (request.method === 'GET' && ['/live/trivioza','/live/trivioza/','/trivioza','/trivioza/'].includes(pathname)) {
        return await asset(response,pathname.startsWith('/live/') ? '/trivioza/studio.html' : '/trivioza/index.html');
      }
      if (pathname === '/api/trivioza/catalog' && request.method === 'GET') {
        triviaReferences ??= JSON.parse(await readFile(join(root,'vendor','trivioza','tv-references.json'),'utf8'));
        const catalog = await trivia.catalog(mode);
        const twitch = live.snapshot().providers.find(provider => provider.key === 'twitch');
        return json(response,200,{...catalog,tv_references:triviaReferences,
          twitch:{connected:mode === 'live' && twitch?.chatReady === true,channel:mode === 'live' ? twitch?.label : null}});
      }
      if (request.method === 'GET' && ['/api/trivioza/state','/trivioza/state'].includes(pathname)) {
        const selected = pathname === '/trivioza/state' && !url.searchParams.has('mode') ? 'live' : mode;
        return json(response,200,await trivia.state(selected));
      }
      if (request.method === 'POST' && ['/api/trivioza/control','/api/trivioza/simulate'].includes(pathname)) {
        requireAction(request);
        const options = await body(request,4096);
        return json(response,200,await (pathname.endsWith('/control') ? trivia.control(mode,options) : trivia.simulate(mode,options)));
      }
      if (pathname === '/api/yap') {
        if (request.method!=='POST') throw new WorkspaceError(405,'Use the desktop Launchpad.');
        requireAction(request);
        if (mode!=='live' || url.searchParams.get('mode')!=='live' || request.headers['x-lyv-mode']!=='live') {
          throw new WorkspaceError(403,'Switch to Live to use MyMio Core.');
        }
        return json(response,200,await yap.run(await body(request,4096)));
      }
      if (pathname === '/api/chat-tools') {
        requireAction(request);
        if (request.method==='GET') return json(response,200,chatTools.snapshot(mode));
        if (request.method!=='POST') throw new WorkspaceError(405,'This request method is unavailable.');
        if (request.headers['x-lyv-mode']!==url.searchParams.get('mode') || !['live','rehearsal'].includes(request.headers['x-lyv-mode'])) {
          throw new WorkspaceError(422,'Choose a matching Chat tools mode.');
        }
        return json(response,200,chatTools.execute(mode,await body(request,16384)));
      }
      if (pathname === '/api/game-panel') {
        if(request.method==='GET') return json(response,200,panels[mode].info());
        if(request.method!=='POST') throw new WorkspaceError(405,'This request method is unavailable.');
        requireAction(request);
        return json(response,200,await panels[mode].control(await body(request,2048)));
      }
      if (pathname === '/api/games') {
        const room=gameRooms[mode];
        if (request.method==='GET') return json(response,200,room.snapshot(url.searchParams.get('view')==='output'));
        if (request.method!=='POST') throw new WorkspaceError(405,'This request method is unavailable.');
        requireAction(request);
        const options=await body(request,4096);
        room.control(options);
        if(options.action==='clear') await panels[mode].stop();
        flushGames(mode);
        if(options.action==='bossInput'){
          if(!fightClock&&room.fastFrames())refreshFights();
          return json(response,200,{ok:true});
        }
        return json(response,200,room.snapshot());
      }
      if (pathname === '/api/fishing') {
        const lake = lakes[mode];
        if (request.method === 'GET') return json(response,200,lake.snapshot());
        if (request.method !== 'POST') throw new WorkspaceError(405,'This request method is unavailable.');
        requireAction(request);
        lake.control(await body(request,4096));
        flushFishing(mode);
        return json(response,200,lake.snapshot());
      }
      if (pathname === '/api/obs') {
        if (request.method === 'GET') return json(response,200,obs.snapshot());
        if (request.method !== 'POST') throw new WorkspaceError(405,'This request method is unavailable.');
        requireAction(request);
        const value = await body(request,4096);
        if (mode !== 'live' && !['connect','disconnect','refresh'].includes(value.operation)) throw new WorkspaceError(403,'Switch to Live before operating OBS.');
        return json(response,200,await obs.execute(value));
      }
      if (pathname === '/api/workspace/backup') {
        requireAction(request);
        if (request.method === 'GET') return json(response,200,store.backup());
        if (request.method !== 'POST') throw new WorkspaceError(405,'This request method is unavailable.');
        const {revision,backup} = await body(request,16*1024*1024);
        const status = live.snapshot();
        if (status.activity || status.providers.some(row => row.status !== 'disconnected') || externalActions.size ||
            media.snapshot().slots.some(slot => slot.onAir || slot.screen?.onAir)) throw new WorkspaceError(409,'Finish the live show and disconnect live accounts before restoring a backup.');
        store.restore(revision,backup);
        lakes.live.reset();
        lakes.rehearsal.reset();
        for (const key of ['live','rehearsal']) { gameRooms[key].reset(); await panels[key].stop(); flushGames(key); }
        const room = store.snapshot('live').room;
        live.replaceRecords({publications:room.publications,recaps:room.liveRecaps});
        refreshPolicy(store.snapshot('live'));
        notify(['workspace','live-workspace','output','live-output']);
        pad?.notify();
        return json(response,200,store.snapshot(mode));
      }
      const recording = /^\/api\/media\/recordings\/([\w-]{16,128})$/u.exec(pathname);
      if (recording) {
        const id = recording[1];
        if (request.method === 'PUT') {
          requireAction(request);
          return json(response,200,await media.saveRecording(id,request,request.headers['content-type'],{
            startedAt:url.searchParams.get('startedAt'),endedAt:url.searchParams.get('endedAt'),
          }));
        }
        if (request.method !== 'GET') throw new WorkspaceError(405,'This request method is unavailable.');
        const {path,mime,filename} = media.recording(id);
        const stream = createReadStream(path);
        stream.once('open',() => {
          response.writeHead(200,{...secureHeaders,'Content-Type':mime,'Content-Disposition':`attachment; filename*=UTF-8''${encodeURIComponent(filename)}`});
          stream.pipe(response);
        });
        stream.once('error',error => errorResponse(response,error));
        response.on('close',() => stream.destroy());
        return;
      }
      if (pathname === '/api/media') {
        if (request.method !== 'GET') throw new WorkspaceError(405, 'This request method is unavailable.');
        return json(response,200,mediaInfo());
      }
      if (pathname === '/api/media/commands' && request.method === 'POST') {
        requireAction(request);
        const value = await body(request,16*1024);
        if (request.headers['x-lyv-mode'] === 'rehearsal' && value.action === 'stage' && value.onAir === true) {
          throw new WorkspaceError(403,'Switch to Live before taking a camera or screen feed on air.');
        }
        return json(response,200,await changeMedia(value));
      }
      if (pathname.startsWith('/api/media/')) return await mediaRequest(request,response,pathname,false);
      if (pathname === '/media/output' && request.method === 'GET') return await asset(response, '/media-output.html', mediaPageHeaders);
      if (pathname.startsWith('/media/')) {
        if (request.method === 'GET') return await guestPage(response, pathname);
        return await mediaRequest(request,response,pathname,true);
      }
      if (request.method === 'POST' && ['/api/commands','/api/live/commands','/api/pad'].includes(pathname)) {
        requireAction(request);
        if (pathname === '/api/pad') {
          json(response,200,await padCommand(await body(request),mode));
        } else {
          const value = await body(request);
          if (pathname === '/api/commands') {
            json(response,200,await runWorkspaceAction(value.revision,value.command,mode));
          } else {
            let result;
            switch (value.action) {
              case 'connect': await live.connect(value.provider, value.fields); break;
              case 'disconnect': await live.disconnect(value.provider); break;
              case 'review': live.review(value); break;
              case 'clear': live.clear(); break;
              case 'rules': live.automation(value.enabled, store.snapshot('live').room.automation); break;
              case 'recap': live.recap(value.operation,value.title); break;
              case 'provider': result = await live.execute(value.provider, value.operation, value, value.requestId); break;
              default: throw new WorkspaceError(422, 'Choose a supported live desk action.');
            }
            json(response, 200, {...live.snapshot(), result});
          }
        }
        return;
      }
      if (request.method !== 'GET') throw new WorkspaceError(405, 'This request method is unavailable.');
      if (pathname === '/api/status') return json(response, 200, {product: 'Lyv! by Mymio', mode: 'production'});
      if (pathname === '/api/session') return json(response, 200, {actionToken});
      if (pathname === '/api/state') return json(response, 200, store.snapshot(mode));
      if (pathname === '/api/live') return json(response, 200, live.snapshot());
      if (pathname === '/api/pad') return json(response,200,padInfo(mode));
      if (pathname === '/api/output') return json(response, 200, output(url.searchParams.get('source') === 'live'));
      if (pathname === '/teleprompter') return asset(response, '/teleprompter.html');
      if (pathname === '/api/events' || pathname === '/trivioza/events') {
        const requested = url.searchParams.get('view');
        const triviaView = pathname === '/trivioza/events';
        const triviaMode = url.searchParams.has('mode') ? mode : 'live';
        if (triviaView) await trivia.state(triviaMode);
        if (streams.size >= 32) throw new WorkspaceError(503, 'Close an unused Lyv! tab before opening another.');
        const view = triviaView ? triviaViews[triviaMode] :
          ['live','output','live-output','live-overview','fishing','live-fishing',...gameViews.live,...gameViews.rehearsal].includes(requested) ? requested : mode === 'live' ? 'live-workspace' : 'workspace';
        response.writeHead(200, {...secureHeaders, 'Content-Type': 'text/event-stream; charset=utf-8'});
        response.on('close', () => streams.delete(response));
        streams.set(response, view);
        send(response, encode(valueFor(view)));
        return;
      }
      const operatorHeaders = pathname === '/' || pathname === '/index.html' ? {
        'Content-Security-Policy': `${secureHeaders['Content-Security-Policy']}; media-src 'self' blob:`,
        'Permissions-Policy': 'camera=(), microphone=(self), geolocation=()',
      } : {};
      await asset(response, pathname, operatorHeaders,request.headers.range);
    } catch (error) {
      errorResponse(response,error);
    }
  });
  server.on('close', () => { clearInterval(heartbeat); clearInterval(fishingClock); clearInterval(fightClock); });
  const webhookReceiver = webhookUrl ? createServer({requestTimeout:10000,headersTimeout:5000}, async (request,response) => {
    if (request.url !== '/kick/chat' || request.method !== 'POST') {
      response.writeHead(404).end();
      return;
    }
    try {
      await live.webhook(request.headers, await readBody(request));
      response.writeHead(204).end();
    } catch (error) {
      response.writeHead(error.status === 413 ? 413 : 403).end();
    }
  }) : null;
  return {
    server,
    webhookReceiver,
    get pad() { return pad; },
    async close() {
      clearInterval(fishingClock); clearInterval(fightClock);
      chatTools.close();
      clearInterval(heartbeat);
      await trivia.close();
      obs.close();
      await Promise.all(Object.values(panels).map(panel=>panel.close()));
      await live.close();
      await pad?.close();
      await mediaAccess.close();
      await media.close();
      for (const client of streams.keys()) client.end();
      if (webhookReceiver?.listening) await new Promise(done => webhookReceiver.close(done));
      return new Promise((done, reject) => server.close(error => error ? reject(error) : done()));
    },
  };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  const port = Number(process.env.LYV_PORT ?? '8780');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('Set LYV_PORT to a port from 1 to 65535.');
  const webhookUrl = process.env.LYV_KICK_WEBHOOK_URL ?? '';
  const webhookPort = Number(process.env.LYV_KICK_WEBHOOK_PORT ?? '8781');
  const padAddress = process.env.LYV_PAD_ADDRESS ?? '';
  const padPort = Number(process.env.LYV_PAD_PORT ?? '8782');
  const mediaPort = Number(process.env.LYV_MEDIA_PORT ?? '8783');
  if (webhookUrl) {
    const publicUrl = new URL(webhookUrl);
    if (publicUrl.protocol !== 'https:' || publicUrl.username || publicUrl.password || publicUrl.pathname !== '/kick/chat' || publicUrl.search || publicUrl.hash) {
      throw new Error('Set LYV_KICK_WEBHOOK_URL to an HTTPS callback ending in /kick/chat.');
    }
    if (!Number.isInteger(webhookPort) || webhookPort < 1 || webhookPort > 65535 || webhookPort === port) {
      throw new Error('Choose a dedicated port for the Kick webhook receiver.');
    }
  }
  if (padAddress && (!Number.isInteger(padPort) || padPort < 1 || padPort > 65535 || padPort === port || webhookUrl && padPort === webhookPort)) {
    throw new Error('Choose a dedicated port for paired Launchpad.');
  }
  if (!Number.isInteger(mediaPort) || mediaPort < 1 || mediaPort > 65535 ||
      [port,padPort,webhookUrl ? webhookPort : 0].includes(mediaPort)) {
    throw new Error('Choose a dedicated port for Guest Room.');
  }
  const file=process.env.LYV_DATA ? resolve(process.env.LYV_DATA) : join(root,'.local','workspace.json');
  const app = createLyvServer({file, webhookUrl, padAddress, padPort, mediaPort});
  app.server.once('error',error=>{
    if(error.code!=='EADDRINUSE')throw error;
    console.error(`Port ${port} is busy. Check http://127.0.0.1:${port} for an existing Lyv window or choose another LYV_PORT.`);
    process.exitCode=1;
    void app.close().catch(()=>{ /* The main listener never opened. */ });
  });
  app.server.listen(port, '127.0.0.1', () => {
    // A local tray can request a graceful exit without a remote stop API,
    // process enumeration or terminating any other Node application.
    if(process.argv.includes('--desktop')){
      const marker=file+'.'+port+'.desktop';
      const pending=marker+'.'+randomUUID()+'.tmp';
      mkdirSync(dirname(file),{recursive:true});
      writeFileSync(pending,String(process.pid),{flag:'wx',mode:0o600});
      renameSync(pending,marker);
      const timer=setInterval(()=>{
        if(!existsSync(marker)){
          clearInterval(timer);
          void app.close();
        }
      },750).unref();
      app.server.once('close',()=>{
        clearInterval(timer);
        rmSync(marker,{force:true});
      });
    }
    console.log(`Lyv! by Mymio is ready at http://127.0.0.1:${port}`);
  });
  app.webhookReceiver?.listen(webhookPort, '127.0.0.1', () => console.log(`Kick webhook receiver ready on port ${webhookPort}.`));
  app.pad?.server.listen(padPort, padAddress, () => console.log(`Paired Launchpad ready at ${app.pad.pairingInfo().url}`));
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void app.close());
}
