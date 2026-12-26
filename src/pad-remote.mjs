import {randomBytes, randomInt, timingSafeEqual} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {createServer} from 'node:http';
import {isIPv4} from 'node:net';
import {createShortcut} from './pad-discovery.mjs';

const pairWindow = 5 * 60_000;
const sessionWindow = 60 * 60_000;
const cookieName = 'lyv_pad_session';
const assets = new Map([
  ['/', ['pad.html','text/html; charset=utf-8']],
  ['/pad.html',['pad.html','text/html; charset=utf-8']],
  ['/pad.js',['pad.js','text/javascript; charset=utf-8']],
  ['/pad-behaviors.js',['pad-behaviors.js','text/javascript; charset=utf-8']],
  ['/pad.css',['pad.css','text/css; charset=utf-8']],
]);
const safeCommands = new Set(['cue.start','cue.next','cue.previous','cue.end','cue.reset',
  'checklist.toggle','checklist.reset','widget.toggle','timer.control','goal.adjust',
  'poll.close','graphic.take','graphic.clear','quiz.reveal','quiz.next']);
const headers = {
  'Cache-Control':'no-store',
  'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
  'X-Content-Type-Options':'nosniff',
  'X-Frame-Options':'DENY',
  'Referrer-Policy':'no-referrer',
  'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
};

function privateAddress(value) {
  if (!isIPv4(value)) return false;
  const [first,second] = value.split('.').map(Number);
  return value === '127.0.0.1' || first === 10 || first === 172 && second >= 16 && second <= 31 ||
    first === 192 && second === 168;
}

function safeTile(tile) {
  const valid = sequence => Array.isArray(sequence) && sequence.length >= 1 && sequence.length <= 6 &&
    sequence.every(command => safeCommands.has(command?.type) || command?.type === 'audience.feature' && command.id === null);
  const behavior = tile.behavior || 'press';
  return typeof tile.id === 'string' && typeof tile.label === 'string' && valid(tile.commands) &&
    (behavior === 'press' || ['hold','momentary','toggle'].includes(behavior) && valid(tile.alternateCommands) &&
      (behavior !== 'toggle' || (tile.variants ?? []).every(item => valid(item.commands))));
}

function publicTile(tile) {
  const behavior = tile.behavior || 'press';
  const labels = [tile.primaryLabel || 'First option',tile.alternateLabel || 'Second option',
    ...(tile.variants ?? []).map((item,index) => item.label || `Option ${index + 3}`)];
  const next = tile.next === 'alternate' ? 1 : Number(tile.next ?? 0);
  return {id:tile.id,label:tile.label,behavior,pinned:tile.pinned === true,
    nextLabel:behavior === 'toggle' ? labels[next] : null,
    ...(behavior === 'toggle' && labels.length > 2 ? {cycleLength:labels.length,cycleNext:next} : {})};
}

function limitedState({show,revision,mode}) {
  return {
    revision,
    mode:mode === 'live' ? 'live' : 'rehearsal',
    activeBoardId:show.boardId,
    boards:show.boards.map(board => ({
      id:board.id, name:board.name,
      buttons:board.tiles.filter(safeTile).map(publicTile),
    })),
  };
}

class PadError extends Error {
  constructor(status,message) {
    super(message);
    this.status = status;
  }
}

function json(response, status, body, extra = {}) {
  response.writeHead(status,{...headers,...extra,'Content-Type':'application/json; charset=utf-8'});
  response.end(JSON.stringify(body));
}

async function payload(request) {
  if (request.headers['content-type']?.split(';')[0].trim() !== 'application/json') throw new PadError(415,'Send a JSON request.');
  let size = 0;
  const chunks = [];
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 4096) throw new PadError(413,'The request is too large.');
    chunks.push(chunk);
  }
  try {
    const value = JSON.parse(Buffer.concat(chunks));
    if (value && typeof value === 'object' && !Array.isArray(value)) return value;
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
  }
  throw new PadError(400,'This request could not be read.');
}

function tokenFrom(request) {
  const cookie = request.headers.cookie?.split(';').map(part => part.trim()).find(part => part.startsWith(cookieName+'='));
  return cookie?.slice(cookieName.length+1) ?? '';
}

// Never send the question bank, answers or any general Core request to a paired device.
function quizView(state) {
  const {phase='idle',revision=0,complete,config}=state ?? {};
  const next={intro:'open',open:'lock',locked:'reveal',reveal:'scoreboard',scoreboard:'next'};
  return {phase,revision,operation:complete || config?.mode==='autopilot' ? null : next[phase] ?? null};
}

export function createPadRemote({address,port,workspace,press,quizState,quizControl,alertControl,discovery}) {
  if (!privateAddress(address) || !Number.isInteger(port) || port < 0 || port > 65535) {
    throw new Error('Choose an explicit private IPv4 address and a valid Launchpad port.');
  }
  let invitation;
  let shortcut;
  const sessions = new Map();
  const attempts = new Map();
  const streams = new Map();
  const host = () => {
    const number = server.address()?.port ?? port;
    return number === 80 ? address : `${address}:${number}`;
  };
  const origin = () => 'http://'+host();
  const sweep = () => {
    const now = Date.now();
    if (invitation?.expiresAt <= now) invitation = undefined;
    for (const [key,session] of sessions) if (session.expiresAt <= now) sessions.delete(key);
    for (const [peer,limit] of attempts) if (limit.until <= now) attempts.delete(peer);
    for (const [client,key] of streams) {
      if (!sessions.has(key)) {
        client.end();
        streams.delete(client);
      }
    }
  };
  function pairingInfo() {
    sweep();
    return {url:origin()+'/',...shortcut?.info(),code:invitation?.code ?? null,manualCode:invitation?.manualCode ?? null,
      allowQuiz:invitation?.allowQuiz ?? false,allowAlerts:invitation?.allowAlerts ?? false,
      expiresAt:invitation?.expiresAt ?? null,paired:sessions.size};
  }
  function issueCode({allowQuiz=false,allowAlerts=false}={}) {
    invitation = {code:randomBytes(16).toString('base64url'),manualCode:String(randomInt(100_000_000)).padStart(8,'0'),
      allowQuiz:allowQuiz===true && Boolean(quizState && quizControl),
      allowAlerts:allowAlerts===true && Boolean(alertControl) && workspace().mode==='live',
      attempts:0,expiresAt:Date.now()+pairWindow};
    attempts.clear();
    return pairingInfo();
  }
  function authenticate(request) {
    sweep();
    const key = tokenFrom(request);
    if (sessions.get(key)?.peer !== request.socket.remoteAddress) {
      throw new PadError(401,'Pair this device from the Lyv! operator workspace.');
    }
    return key;
  }
  function pair(request, supplied) {
    sweep();
    const peer = request.socket.remoteAddress;
    if (!attempts.has(peer) && attempts.size >= 128) throw new PadError(429,'Try pairing again in one minute.');
    const rate = attempts.get(peer) ?? {used:0,until:Date.now()+60_000};
    if (rate.used >= 6) throw new PadError(429,'Try pairing again in one minute.');
    rate.used++;
    attempts.set(peer,rate);
    const text = typeof supplied === 'string' ? supplied.trim() : '';
    const candidate = Buffer.from(text.replace(/^(\d{4})[ -](\d{4})$/u,'$1$2'));
    const expected = invitation && Buffer.from(candidate.length===8 ? invitation.manualCode : invitation.code);
    if (!expected || candidate.length !== expected.length || !timingSafeEqual(candidate,expected)) {
      if (invitation && ++invitation.attempts>=12) invitation=undefined;
      throw new PadError(403,'This pairing code is invalid or has expired. Ask for a fresh code in Lyv!.');
    }
    const previous = tokenFrom(request);
    if (!sessions.has(previous) && sessions.size >= 8) throw new PadError(409,'Wait for a paired session to expire before adding another device.');
    const {allowQuiz,allowAlerts}=invitation;
    invitation = undefined;
    sessions.delete(previous);
    sweep();
    const key = randomBytes(32).toString('base64url');
    sessions.set(key,{peer,expiresAt:Date.now()+sessionWindow,allowQuiz,allowAlerts});
    return key;
  }
  const cookie = (key, maxAge) => `${cookieName}=${key}; HttpOnly; SameSite=Strict; Path=/api/pad/; Max-Age=${maxAge}`;
  function stateFor(state,key) {
    const {expiresAt,allowQuiz,allowAlerts}=sessions.get(key);
    return {...state,expiresAt,...(allowQuiz?{quiz:quizView(quizState())}:{}),...(allowAlerts?{alerts:true}:{})};
  }
  const packet = data => `event: state\ndata: ${JSON.stringify(data)}\n\n`;
  function send(client, value) {
    if (client.destroyed || client.writableLength > 64 * 1024) {
      streams.delete(client);
      client.destroy();
    } else client.write(value);
  }
  function notify() {
    sweep();
    if (!streams.size) return;
    const state = limitedState(workspace());
    for (const [client,key] of streams) send(client,packet(stateFor(state,key)));
  }
  const heartbeat = setInterval(() => {
    sweep();
    for (const client of streams.keys()) send(client,': heartbeat\n\n');
  },15_000);
  heartbeat.unref();

  function localPeer(request) {
    const remote = request.socket.remoteAddress?.replace(/^::ffff:/u,'') ?? '';
    return request.socket.localAddress===address && privateAddress(remote);
  }
  async function route(request, response) {
    if (localPeer(request) && shortcut?.matches(request.headers.host)) return shortcut.redirect(request,response);
    if (!localPeer(request) || request.headers.host !== host()) {
      throw new PadError(403,'Open the private Launchpad address shown in Lyv!.');
    }
    const pathname = new URL(request.url,origin()).pathname;
    const navigation = request.method === 'GET' && ['/', '/pad.html'].includes(pathname) &&
      request.headers['sec-fetch-mode'] === 'navigate' && request.headers['sec-fetch-dest'] === 'document';
    if (request.headers['sec-fetch-site'] === 'cross-site' && !navigation ||
        (request.headers.origin !== undefined || request.method === 'POST') && request.headers.origin !== origin()) {
      throw new PadError(403,'Open Launchpad directly to use its controls.');
    }
    if (request.method === 'GET' && assets.has(pathname)) {
      const [file,type] = assets.get(pathname);
      const content = await readFile(new URL('../public/'+file,import.meta.url));
      response.writeHead(200,{...headers,'Content-Type':type});
      response.end(content);
      return;
    }
    if (request.method === 'POST' && pathname === '/api/pad/pair') {
      const {code} = await payload(request);
      const key = pair(request,code);
      return json(response,200,stateFor(limitedState(workspace()),key),{'Set-Cookie':cookie(key,sessionWindow/1000)});
    }
    if (request.method === 'POST' && pathname === '/api/pad/unpair') {
      const key = authenticate(request);
      sessions.delete(key);
      sweep();
      return json(response,200,{unpaired:true},{'Set-Cookie':cookie('',0)});
    }
    if (request.method === 'GET' && pathname === '/api/pad/state') {
      const key = authenticate(request);
      return json(response,200,stateFor(limitedState(workspace()),key));
    }
    if (request.method === 'GET' && pathname === '/api/pad/events') {
      const key = authenticate(request);
      if (streams.size >= 16) throw new PadError(429,'Close an unused Launchpad tab before opening another.');
      const value = packet(stateFor(limitedState(workspace()),key));
      streams.set(response,key);
      response.on('close',() => streams.delete(response));
      response.writeHead(200,{...headers,'Content-Type':'text/event-stream; charset=utf-8'});
      send(response,value);
      return;
    }
    if (request.method === 'POST' && pathname === '/api/pad/control') {
      authenticate(request);
      const {target,operation,expected}=await payload(request);
      const key=authenticate(request);
      const session=sessions.get(key);
      if (session.busy) throw new PadError(409,'Wait for the previous action to finish.');
      session.busy=true;
      try {
        if (target==='quiz' && session.allowQuiz) {
          const current=quizView(quizState());
          if (expected!==current.revision) throw new PadError(409,'The quiz changed. Check the current question.');
          if (!current.operation || operation!==current.operation) throw new PadError(403,'Use the current guided quiz step.');
          await quizControl({action:operation,expected});
        } else if (target==='alerts' && session.allowAlerts && ['pause','resume','mute','unmute'].includes(operation)) {
          await alertControl(operation);
        } else throw new PadError(403,'This device cannot use that control.');
      } catch (error) {
        if (error instanceof PadError) throw error;
        throw new PadError(409,target==='quiz'?'Check Trivioza on the host PC.':'Check the Yap! connection in Live Launchpad.');
      } finally { session.busy=false; }
      authenticate(request);
      return json(response,200,stateFor(limitedState(workspace()),key));
    }
    if (request.method === 'POST' && pathname === '/api/pad/press') {
      const key = authenticate(request);
      const {expected,boardId,tileId,gesture} = await payload(request);
      authenticate(request);
      if (!Number.isSafeInteger(expected) || typeof boardId !== 'string' || typeof tileId !== 'string' ||
          !['tap','hold','down','up'].includes(gesture)) throw new PadError(422,'Choose a visible button and a supported gesture.');
      const snapshot = workspace();
      if (snapshot.revision !== expected) throw new PadError(409,'The board changed. Refresh it before pressing another button.');
      const tile = snapshot.show.boards.find(board => board.id === boardId)?.tiles.find(tile => tile.id === tileId);
      const gestures = tile?.behavior === 'momentary' ? ['down','up'] : tile?.behavior === 'hold' ? ['tap','hold'] : ['tap'];
      if (!tile || !safeTile(tile) || !gestures.includes(gesture)) {
        throw new PadError(403,'This button is unavailable on paired Launchpad.');
      }
      try {
        await press({expected,boardId,tileId,gesture});
      } catch (error) {
        throw error.status === 409 ? new PadError(409,'The board changed. Refresh it and try again.') :
          new PadError(422,'Lyv! could not run that button. Check the cue or widget in the operator workspace.');
      }
      notify();
      if (!sessions.has(key)) throw new PadError(401,'Pair this device from the Lyv! operator workspace.');
      return json(response,200,stateFor(limitedState(workspace()),key));
    }
    throw new PadError(404,'This page is unavailable on paired Launchpad.');
  }

  const server = createServer({requestTimeout:10_000,headersTimeout:10_000,maxHeaderSize:8192},(request,response) => {
    void route(request,response).catch(error => {
      if (!response.headersSent) json(response,error instanceof PadError ? error.status : 500,
        {error:error instanceof PadError ? error.message : 'Paired Launchpad could not finish this request.'});
      else response.end();
    });
  });
  server.once('listening',()=>{
    if (discovery===false || address==='127.0.0.1' && !discovery?.announce) return;
    shortcut=createShortcut({...discovery,address,port:server.address().port,origin,
      handler:(request,response,redirect)=>localPeer(request)?redirect(request,response):response.writeHead(403).end()});
  });
  let withdrawing;
  const withdraw=()=>withdrawing??=shortcut?.close();
  server.on('close',() => {clearInterval(heartbeat);void withdraw();});
  return {server,pairingInfo,issueCode,notify,get discovered(){return shortcut?.started;},async close() {
    clearInterval(heartbeat);
    for (const client of streams.keys()) client.end();
    sessions.clear();
    invitation = undefined;
    await Promise.all([withdraw(),new Promise((resolve,reject) => {
      if (!server.listening) return resolve();
      server.close(error => error ? reject(error) : resolve());
      server.closeAllConnections();
    })]);
  }};
}
