import {createServer} from 'node:http';
import {randomBytes,createHash} from 'node:crypto';
import {createMediaAccess} from '../media-access.mjs';
import {WorkspaceError} from '../store.mjs';

const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const key=()=>randomBytes(32).toString('base64url');
const digest=value=>createHash('sha256').update(value).digest('hex');
const token=n=>Array.from(randomBytes(n),b=>alphabet[b&31]).join('');
const grouped=value=>value.match(/.{4}/g).join('-');
const normal=name=>String(name??'').normalize('NFKC').trim().replace(/^@/,'').toLowerCase();
const check=(ok,message='Sign in again with a fresh code.',status=401)=>{
  if(!ok) throw new WorkspaceError(status,message);
};
const expired='That code is invalid or expired. Request a fresh one with !password.';
const minute=60000;

// A separate listener exposes only the player page assets and the player's own
// read-only projection. Neither the dashboard nor its action token is served.
export function createPlayerPanels({room,live,clock=Date.now,port,prepareExecutable,
  asset,json,body,errorResponse,tunnelOptions={}}) {
  const tickets=new Map(), sessions=new Map(), pairs=new Map(), inbox=new Map();
  const recipients=new Map(), queue=new Map();
  const isLive=!!live;
  const cookieName=isLive?'__Host-lyv-player':'lyv-practice';
  const pairName=cookieName+'-pair';
  const access=isLive?createMediaAccess({...tunnelOptions,prepareExecutable,port,
    handler:serve,onLinkClosed:revokeAll}):null;
  const local=!isLive?createServer({requestTimeout:10000,headersTimeout:5000},serve):null;
  let notice='',busy=false,opening,queueTimer,nextSend=0,linkedRound='',generation=0;
  let requests=[];
  const origin=()=>isLive?access.snapshot().publicOrigin:
    local.listening?'http://127.0.0.1:'+local.address().port:'';
  const url=()=>origin() && room.current()?origin()+'/play/'+room.current().id:'';
  const active=()=>room.current() && (!isLive || linkedRound===room.current().round);
  const stale=entry=>!entry || entry.expires<=clock() || entry.round!==room.current()?.round;
  function prune(){
    for(const map of [sessions,pairs,tickets,inbox]){
      for(const [id,entry] of map) if(stale(entry)) map.delete(id);
    }
  }
  function revoke(player){
    for(const map of [sessions,pairs,tickets,inbox,queue]){
      for(const [id,entry] of map) if(entry.key===player) map.delete(id);
    }
  }
  function revokeAll(){
    generation++;
    linkedRound='';
    for(const map of [sessions,pairs,tickets,inbox,queue]) map.clear();
    clearTimeout(queueTimer);queueTimer=null;
    notice='';
  }
  function info(){
    const state=access?.snapshot()??{tunnel:'off',publicOrigin:'',tunnelAvailable:false};
    return {...state,canWhisper:!!live?.canWhisper(),notice,url:active()?url():''};
  }
  function issue(entry){
    prune();
    for(const [id,t] of tickets) if(t.key===entry.key) tickets.delete(id);
    const code=token(16);
    const ticket={round:entry.round,key:entry.key,expires:clock()+5*minute};
    tickets.set(digest(code),ticket);
    return {ticket,code:grouped(code)};
  }
  function dispatch(){
    clearTimeout(queueTimer);queueTimer=null;
    const wait=nextSend-clock();
    if(!queue.size) return;
    if(wait>0) {
      queueTimer=setTimeout(dispatch,wait);
      queueTimer.unref();
      return;
    }
    const [id,entry]=queue.entries().next().value;
    queue.delete(id);
    if(entry.round!==linkedRound || !active() || !origin() || !live.canWhisper()){
      if(queue.size) dispatch();
      return;
    }
    const {ticket,code}=issue(entry);
    nextSend=clock()+650;
    const text='Lyv! · Your private '+entry.id+' stats '+url()+' · One-time code '+code+
      ' expires in 5 minutes. Only enter it on that page. Never post it in chat.';
    Promise.resolve(live.whisper(entry.authorId,text)).catch(()=>{
      if(linkedRound!==entry.round) return;
      for(const [id,t] of tickets) if(t===ticket) tickets.delete(id);
      notice='Twitch could not send a private code. Viewers can pair from the shared player link.';
    });
    if(queue.size) dispatch();
  }
  function request(entry){
    if(!isLive){
      if(entry.provider!=='local') return;
      const {ticket,code}=issue(entry);
      inbox.set(normal(entry.name),{...ticket,code});
      return;
    }
    if(entry.provider!=='twitch'|| !active() || !origin() || !live.canWhisper()) return;
    const now=clock();
    for(const [id,time] of recipients) if(now-time>=1440*minute) recipients.delete(id);
    const id=digest(entry.authorId);
    if(!recipients.has(id) && recipients.size>=40) {
      notice='The daily Twitch recipient limit has been reached. Share the player link for chat pairing.';
      return;
    }
    if(recipients.has(id) && now-recipients.get(id)<25000){
      notice='Wait 25 seconds between private codes for the same viewer. Chat pairing remains available.';
      return;
    }
    recipients.set(id,now);
    queue.set(id,entry);
    notice='';
    dispatch();
  }
  function pair({name,provider,round,key:player,command}){
    if(!active() || !origin() || provider!==(isLive?'twitch':'local')) return false;
    const match=/^!link ([a-z2-9]{4})-?([a-z2-9]{4})$/i.exec(command);
    if(!match) return false;
    const code=(match[1]+match[2]).toUpperCase();
    for(const p of pairs.values()) {
      if(!p.key && p.code===code && p.name===normal(name) && p.round===round && !stale(p)) {
        p.key=player;
        return true;
      }
    }
    return false;
  }
  function cookie(name,value,seconds){
    return name+'='+value+'; Max-Age='+seconds+'; HttpOnly; Path='+(isLive?'/':'/play')+
      '; SameSite=Strict'+(isLive?'; Secure':'');
  }
  function sessionCookie(request,name){
    const part=request.headers.cookie?.split(/;\s*/).find(row=>row.startsWith(name+'='));
    return digest(part?.slice(name.length+1)??'');
  }
  function profile(entry){
    const result=!stale(entry)&&room.profile(entry.round,entry.key);
    check(result);
    return result;
  }
  function admit(response,entry){
    const result=profile(entry), credential=key();
    revoke(entry.key);
    sessions.set(digest(credential),{round:entry.round,key:entry.key,expires:clock()+60*minute});
    response.setHeader('Set-Cookie',[cookie(cookieName,credential,3600),cookie(pairName,'',0)]);
    json(response,200,result);
  }
  function throttle(){
    const now=clock();
    requests=requests.filter(t=>now-t<minute);
    check(requests.length<180,'Too many sign-in attempts. Try again in a minute.',429);
    requests.push(now);
  }
  async function serve(req,res){
    try{
      const path=new URL(req.url,'http://localhost').pathname;
      const round=room.current();
      check(active()&&origin(),'This game link is closed.',404);
      if(req.method==='GET'){
        const file=path==='/play'||path==='/play/'+round.id?'/player.html':path;
        const portrait=round.id==='dungeon'&&file==='/games/dungeon-portraits.webp';
        check(portrait||['/player.html','/player.js','/player.css'].includes(file),'Page unavailable.',404);
        return await asset(res,file,{'Content-Security-Policy':"default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"});
      }
      check(req.method==='POST' && ['/play/login','/play/status','/play/logout','/play/pair','/play/claim'].includes(path),'Page unavailable.',404);
      check(req.headers.origin===origin() && !['cross-site','same-site'].includes(req.headers['sec-fetch-site']),'Use the original player page.',403);
      const version=generation;
      const args=await body(req,1024);
      check(version===generation && round.round===room.current()?.round && active());
      prune();
      const sessionId=sessionCookie(req,cookieName);
      const challengeId=sessionCookie(req,pairName);
      if(path==='/play/status') return json(res,200,profile(sessions.get(sessionId)));
      if(path==='/play/logout'){
        sessions.delete(sessionId);pairs.delete(challengeId);
        res.setHeader('Set-Cookie',[cookie(cookieName,'',0),cookie(pairName,'',0)]);
        return json(res,200,{ok:true});
      }
      if(path==='/play/claim'){
        const challenge=pairs.get(challengeId);
        check(challenge,'Pairing expired. Request a new link code.');
        if(!challenge.key) return json(res,200,{waiting:true});
        return admit(res,challenge);
      }
      throttle();
      check(!args.game || args.game===round.id,expired);
      if(path==='/play/pair'){
        const name=normal(args.name);
        check(typeof args.name==='string'&&name.length>0&&name.length<=80,'Enter your chat display name.',422);
        check(round.phase!=='ended','That round is over.');
        let code;
        do {code=token(8);} while([...pairs.values()].some(p=>p.code===code));
        const secret=key();
        pairs.delete(challengeId);
        pairs.set(digest(secret),{round:round.round,name,code,expires:clock()+120000});
        res.setHeader('Set-Cookie',cookie(pairName,secret,120));
        return json(res,200,{command:'!link '+grouped(code),expires:120});
      }
      const plain=typeof args.code==='string'?args.code.toUpperCase().replace(/[-\s]/g,''):'';
      const ticket=tickets.get(digest(plain));
      check(ticket,expired);
      return admit(res,ticket);
    } catch(error){errorResponse(res,error);}
  }
  async function stop(){
    revokeAll();
    if(isLive){
      await access.stop();
      await access.setAddress('');
    } else {
      await opening?.catch(()=>{});
      if(local.listening) await new Promise(done=>{local.close(done);local.closeAllConnections();});
    }
  }
  async function control(args){
    check(!busy,'Wait for the previous link change.',409);
    busy=true;
    try{
      const round=room.current();
      if(args.action==='stop') { await stop(); return info(); }
      check(round,'Start a game first.',409);
      if(!isLive){
        check(args.action==='inbox' && typeof args.name==='string','Choose a simulated player.',422);
        if(!local.listening) {
          opening=new Promise((resolve,reject)=>{
            local.once('error',reject);
            local.listen(0,'127.0.0.1',()=>{local.removeListener('error',reject);resolve();});
          });
          await opening;
        }
        prune();
        return {url:url(),code:inbox.get(normal(args.name))?.code??''};
      }
      check(['start','address'].includes(args.action),'Only private Twitch delivery is available in Live.',403);
      check(round.phase!=='ended','Start a new round first.',409);
      check(!origin()&&access.snapshot().tunnel!=='starting','Close the current link before changing it.',409);
      const version=generation;
      if(args.action==='address'){
        check(typeof args.address==='string' && args.address.length<=240 && args.address.trim(),'Enter the public HTTPS origin.',422);
        await access.setAddress(args.address);
      } else access.start();
      if(generation!==version || round.round!==room.current()?.round) {
        await stop();throw new WorkspaceError(409,'The game changed.');
      }
      linkedRound=round.round;
      return info();
    } finally {busy=false;}
  }
  return {request,pair,revoke,info,control,stop,async close(){await stop();await access?.close();}};
}
