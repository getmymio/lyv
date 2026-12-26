import {spawn} from 'node:child_process';
import {createServer,request as httpRequest} from 'node:http';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {findPython} from './python-finder.mjs';

const helper=fileURLToPath(new URL('../mymio-core/lan_name.py',import.meta.url));

export async function advertise(address,port,onExit) {
  const python=await findPython({discovery:true});
  if(!python)return {status:'unavailable',close(){}};
  return new Promise(resolve=>{
    const child=spawn(python,['-I','-B',helper,address,String(port)],{windowsHide:true,stdio:['pipe','pipe','ignore']});
    let state,output='',finished=false;
    const stopped=new Promise(done=>child.once('close',()=>{finished=true;done();}));
    async function close() {
      if (finished) return;
      child.stdin.end();
      await Promise.race([stopped,delay(2500,null,{ref:false})]);
      if (!finished) child.kill();
    }
    function finish(status) {
      if (state) return;
      clearTimeout(timer);
      state=status;
      if (status!=='ready') child.stdin.end();
      resolve({status,close});
    }
    const timer=setTimeout(()=>finish('unavailable'),6000);
    child.stdin.on('error',()=>{}); // Receiver can exit during a conflict probe.
    child.on('error',()=>finish('unavailable'));
    child.once('close',()=>{
      if (state==='ready') onExit();
      else finish('unavailable');
    });
    child.stdout.setEncoding('utf8');
    child.stdout.on('data',part=>{
      if (state) return;
      output+=part;
      if (output.includes('\n') || output.length>32) {
        const line=output.trim();
        finish(['ready','conflict'].includes(line)?line:'unavailable');
      }
    });
  });
}

function listen(server,address,port) {
  return new Promise(resolve=>{
    server.once('error',()=>resolve(false));
    server.listen({host:address,port,exclusive:true},()=>resolve(true));
  });
}

export function desktopHome() {
  const port=Number(process.env.MYMIO_HOME_PORT??80);
  if (!Number.isInteger(port) || port<1 || port>65535) return null;
  const host='mymio.localhost'+(port===80?'':':'+port);
  return new Promise(resolve=>{
    const probe=httpRequest({method:'HEAD',hostname:'127.0.0.1',port,headers:{Host:host},
      agent:false,signal:AbortSignal.timeout(900)},response=>{
      response.resume();
      resolve(response.statusCode===200 && response.headers['x-mymio-desktop']==='home-v1'?'http://'+host+'/':null);
    });
    probe.on('error',()=>resolve(null));
    probe.end();
  });
}

// The desktop may resolve the same mDNS name through its own LAN adapter.
// Only redirect its browser to loopback. Never proxy an operator request.
export async function shortcutDestination(request,numeric,lookup=desktopHome) {
  const {remoteAddress,localAddress}=request.socket;
  if (request.url!=='/' || !localAddress || remoteAddress!==localAddress ||
      localAddress==='127.0.0.1' || Object.keys(request.headers).some(k=>k==='forwarded'||k.startsWith('x-forwarded-'))) {
    return numeric;
  }
  return await lookup() || numeric;
}

export function createShortcut({address,port,origin,handler,announce=advertise,shortcutPort=80}) {
  let shortcut,registration,closed=false,withdrawn=false;
  let status='starting',name;
  const info=()=>({discovery:status,friendlyUrl:status==='ready'?'http://'+name+'/':null});
  const matches=host=>status==='ready' && typeof host==='string' &&
    host.toLowerCase().replace(/^mymio\.local\.(?=:|$)/,'mymio.local')===name;
  async function redirect(request,response) {
    const options={'Cache-Control':'no-store','Referrer-Policy':'no-referrer','Content-Length':0};
    if (!matches(request.headers.host)) return response.writeHead(403,options).end();
    if (!['GET','HEAD'].includes(request.method)) return response.writeHead(405,options).end();
    if (!['/','/launchpad','/launchpad/'].includes(request.url.split('?')[0])) return response.writeHead(404,options).end();
    const location=await shortcutDestination(request,origin()+'/');
    response.writeHead(302,{...options,Location:location}).end();
  }
  function unbind() {
    if (!shortcut?.listening) return;
    shortcut.close();
    shortcut.closeAllConnections();
  }
  function lost() {
    withdrawn=true;
    status='unavailable';
    unbind();
  }
  async function start() {
    let servicePort=port;
    try {
      if (port!==shortcutPort) {
        shortcut=createServer({requestTimeout:5000,headersTimeout:5000},(req,res)=>handler(req,res,redirect));
        if (await listen(shortcut,address,shortcutPort)) servicePort=shortcut.address().port;
      }
      if (closed) return unbind();
      name='mymio.local'+(servicePort===80?'':':'+servicePort);
      registration=await announce(address,servicePort,lost);
      status=withdrawn||closed?'unavailable':registration.status;
      if (status!=='ready') unbind();
    } catch { lost(); }
  }
  const started=start();
  return {info,matches,redirect,started,async close(){
    closed=true;
    unbind();
    await started;
    await registration?.close();
  }};
}
