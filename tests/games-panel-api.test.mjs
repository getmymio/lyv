import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setImmediate} from 'node:timers/promises';
import test from 'node:test';
import {createLyvServer} from '../server.mjs';

const publicOrigin='https://games.example.test';
const ticket=/[A-Z0-9]{4}(?:-[A-Z0-9]{4}){3}/;
const loopback=/^http:\/\/127\.0\.0\.1:\d+$/;
const game='dungeon';
const start={action:'start',id:game,pace:'manual'};
const jsonHeaders={'Content-Type':'application/json'};
const codeFor=whisper=>{
  assert.match(whisper.text,ticket);
  return whisper.text.match(ticket)[0];
};

// The HTTPS address is only an Origin header. Every HTTP request goes to a
// loopback listener on an ephemeral port and Twitch is replaced with a stub.
async function fixture(t,{mode='live',canWhisper=true,failWhisper=false,gameId=game}={}) {
  const directory=await mkdtemp(join(tmpdir(),'lyv-player-tests-'));
  let now=Date.UTC(2026,11,18), emit, serial=0;
  const whispers=[],posts=[];
  const twitch={
    label:'Twitch',fields:[],
    async connect(_,ctx) {
      emit=ctx.emit;
      return {label:'Private channel',capabilities:['reply']};
    },
    canWhisper:()=>canWhisper,
    async whisper(_,authorId,text) {
      whispers.push({authorId,text});
      if(failWhisper) throw new Error('Private failure '+authorId+' '+text);
    },
    async execute(_,operation,params) { posts.push({operation,params}); return {}; },
  };
  const app=createLyvServer({file:join(directory,'workspace.json'),providers:{twitch},time:()=>now,gamePanelPort:0});
  t.after(async()=>{
    await app.close();
    await rm(directory,{recursive:true,force:true});
  });
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const desk='http://127.0.0.1:'+app.server.address().port;
  async function get(path) {
    const response=await fetch(desk+path,{redirect:'error'});
    assert.equal(response.status,200,path);
    return response.json();
  }
  const {actionToken}=await get('/api/session');
  async function post(path,data,expected=200,token=actionToken) {
    const headers={...jsonHeaders,'X-Lyv-Action':token,'X-Lyv-Mode':mode};
    const response=await fetch(desk+path,{method:'POST',headers,body:JSON.stringify(data),redirect:'error'});
    assert.equal(response.status,expected,path);
    return response.json();
  }
  const control=data=>post('/api/games',data);
  const panel=(data,...args)=>post('/api/game-panel',data,...args);
  const advance=ms=>{ now+=ms; };
  async function say(text,{name='Robin',authorId='9830274',...rest}={}) {
    if(mode==='live') {
      emit({type:'message',id:'message-'+(++serial),name,authorId,channelId:'private-channel',text,at:now,...rest});
    } else {
      const {revision}=await get('/api/state?mode=rehearsal');
      await post('/api/commands',{revision,command:{type:'audience.submit',platform:'local',name,text}});
    }
    await setImmediate();
  }
  let listener,config;
  async function enable() {
    config=await panel({action:'address',address:publicOrigin});
    assert.equal(config.canWhisper,canWhisper);
    assert.equal(config.url,publicOrigin+'/play/'+gameId);
    listener=config.listenerAddress;
    assert.match(listener,loopback);
    assert.notEqual(listener,desk);
  }
  if(mode==='live') await post('/api/live/commands',{action:'connect',provider:'twitch',fields:{}});
  await control({...start,id:gameId});
  if(mode==='live') await enable();
  else {
    await say('!join',{name:'Cedar'});
    config=await panel({action:'inbox',name:'Cedar'});
    listener=new URL(config.url).origin;
    assert.equal(config.url,listener+'/play/'+gameId);
  }
  assert.match(listener,loopback);
  assert.notEqual(listener,desk);
  const origin=mode==='live'?publicOrigin:listener;
  const visit=(path,options)=>fetch(listener+path,{...options,redirect:'error',signal:AbortSignal.timeout(3000)});
  async function play(path,data={},cookie='',expected=200,from=origin) {
    const headers={...jsonHeaders,Origin:from};
    if(cookie) headers.Cookie=cookie;
    const response=await visit('/play/'+path,{method:'POST',headers,body:JSON.stringify(data)});
    assert.equal(response.status,expected,path);
    const body=await response.json();
    const cookies=response.headers.getSetCookie().filter(value=>!value.includes('Max-Age=0'));
    const keys=cookies.map(value=>value.split(';')[0]).join('; ');
    assert.doesNotMatch(JSON.stringify(body),/private-channel|9830274|authorId|channelId|providerId|actionToken/);
    if(keys) {
      for(const value of cookies) {
        assert.match(value,/;\s*HttpOnly\b/i);
        if(mode==='live') assert.match(value,/;\s*Secure\b/i);
        assert.ok(!JSON.stringify(body).includes(value.split(';')[0].split('=')[1]));
      }
    }
    return {body,cookie:keys};
  }
  const login=(code,expected=200)=>play('login',{code,game:gameId},'',expected);
  return {get,control,panel,config,say,visit,play,login,advance,whispers,posts,enable};
}

function assertProfile(profile,name) {
  assert.equal(profile.id,game);
  assert.equal(profile.label,name);
  assert.equal(typeof profile.score,'number');
  assert.equal(typeof profile.turn,'number');
  assert.ok(profile.personal.length>=2);
  assert.ok(profile.shared.length>=3);
  for(const key of ['scene','events','leaders','round','password','code','token','session','votes']) {
    assert.equal(Object.hasOwn(profile,key),false,key);
  }
}

test('Boss panel shows fighter data without issuing orders or exposing the giant controls',async t=>{
  const {visit,config,play,login,get}=await fixture(t,{mode:'rehearsal',gameId:'boss'});
  assert.equal((await visit('/play/boss')).status,200);
  const {body,cookie}=await login(config.code);
  assert.equal(body.number,1);
  assert.ok(body.personal.some(r=>r.label==='Fighter'));
  assert.ok(body.choices.some(c=>c.cmd==='!spawn spring'));
  assert.ok(!body.choices.some(c=>c.cmd.startsWith('!catch')));
  assert.deepEqual((await play('status',{cmd:'!stomp'},cookie)).body,body);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,0);
});

test('Ferry Hungry keeps the queued dish on its owner’s panel, with chat as the only input',async t=>{
  const {visit,config,say,play,login,get,panel,advance}=await fixture(t,{mode:'rehearsal',gameId:'ferry-hungry'});
  assert.equal((await visit('/play/ferry-hungry')).status,200);
  const cedar=await login(config.code);
  assert.ok(cedar.body.choices.some(c=>c.cmd==='!cook egg'));
  await say('!join',{name:'Robin'});
  const robin=await login((await panel({action:'inbox',name:'Robin'})).code);
  await say('!cook egg',{name:'Robin'});
  advance(800);
  await say('!finish rice',{name:'Robin'});
  const {body}=await play('status',{key:'2',number:2,cmd:'!cook rice'},cedar.cookie);
  assert.equal(body.number,1);
  assert.doesNotMatch(JSON.stringify(body),/Robin|!finish rice/);
  const own=(await play('status',{},robin.cookie)).body;
  assert.equal(own.number,2);
  assert.equal(own.personal.find(x=>x.label==='Queue').value,'!finish rice');
  await play('move',{cmd:'!cook egg'},cedar.cookie,404);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,2);
  await say('!game leave',{name:'Robin'});
  await play('status',{},robin.cookie,401);
});

test('The Empty Saddle keeps one read-only pane per envoy and revokes both at restart',async t=>{
  const gameId='borrowed-walls';
  const {visit,config,say,play,login,get,panel,control}=await fixture(t,{mode:'rehearsal',gameId});
  assert.equal((await visit('/play/'+gameId)).status,200);
  assert.equal((await visit('/play/unknown-game')).status,404);
  const cedar=await login(config.code);
  assert.equal(cedar.body.id,gameId);
  const cmd=cedar.body.choices.find(c=>c.cmd.startsWith('!ride ')).cmd;
  assert.deepEqual((await play('status',{cmd},cedar.cookie)).body,cedar.body);
  await play('move',{cmd},cedar.cookie,404);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,0);
  await say('!join',{name:'Robin'});
  const robin=await login((await panel({action:'inbox',name:'Robin'})).code);
  for(const [{cookie},number,other] of [[cedar,1,'Robin'],[robin,2,'Cedar']]){
    const {body}=await play('status',{},cookie);
    assert.equal(body.number,number);
    const stats=new Map(body.personal.map(r=>[r.label,r.value]));
    for(const key of ['Envoy','House','Estate','Influence','Renown','Coins','Pact','Offer','Order'])assert.ok(stats.has(key),key);
    assert.doesNotMatch(JSON.stringify(body),new RegExp(other+'|practiceSeats|receipts|authorId'));
  }
  await control({action:'finish'});
  await control({action:'clear'});
  await control({action:'start',id:gameId});
  await say('!join',{name:'Cedar'});
  // Clearing also closes the rehearsal listener, which reopens on a new ephemeral port.
  const {url}=await panel({action:'inbox',name:'Cedar'});
  const origin=new URL(url).origin;
  assert.match(origin,loopback);
  for(const {cookie} of [cedar,robin]){
    const response=await fetch(origin+'/play/status',{method:'POST',redirect:'error',
      headers:{...jsonHeaders,Origin:origin,Cookie:cookie},body:'{}'});
    assert.equal(response.status,401);
  }
});

test('a private Millwater panel suggests construction but only chat can place an order',async t=>{
  const {visit,config,say,play,login,get,panel}=await fixture(t,{mode:'rehearsal',gameId:'millwater'});
  assert.equal((await visit('/play/millwater')).status,200);
  const {body,cookie}=await login(config.code);
  assert.equal(body.number,1);
  assert.ok(body.personal.some(row=>String(row.value).includes('A1')));
  assert.ok(body.choices.some(c=>c.cmd==='!build mill'));
  assert.deepEqual((await play('status',{cmd:'!build mill'},cookie)).body,body);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,0);
  await say('!build works',{name:'Robin'});
  const other=await login((await panel({action:'inbox',name:'Robin'})).code);
  const profile=async key=>Object.fromEntries((await play('status',{},key)).body.personal.map(r=>[r.label,r.value]));
  const first=await profile(cookie),second=await profile(other.cookie);
  assert.deepEqual([first.Plot,second.Plot],['A1','A2']);
  assert.deepEqual([Number(first.Credits),Number(second.Credits)],[2,0]);
  assert.equal(first.Project,'Free');
  assert.match(second.Project,/!build works/);
  await say('!game leave',{name:'Cedar'});
  await play('status',{},cookie,401);
});

test('a wagon journal suggests actions without playing, then expires when parked',async t=>{
  const {visit,config,say,play,login,get}=await fixture(t,{mode:'rehearsal',gameId:'wagons'});
  assert.equal((await visit('/play/wagons')).status,200);
  const {body,cookie}=await login(config.code);
  assert.equal(body.number,1);
  const cmd=body.personal.find(row=>row.label==='Next step').value;
  assert.ok(cmd.startsWith('!gift 1 ')&&body.choices.some(c=>c.cmd===cmd));
  assert.deepEqual((await play('status',{cmd},cookie)).body,body);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,0);
  await say('!game leave',{name:'Cedar'});
  await play('status',{},cookie,401);
});

test('an Aisle 99 pass suggests work without issuing orders and loses access on leaving',async t=>{
  const {visit,config,say,play,login,get}=await fixture(t,{mode:'rehearsal',gameId:'aisle'});
  assert.equal((await visit('/play/aisle')).status,200);
  await play('status',{},'',401);
  const {body,cookie}=await login(config.code);
  assert.equal(body.id,'aisle');
  assert.equal(body.number,1);
  assert.equal(body.label,'Cedar');
  const cmd=body.personal.find(row=>row.label==='Next order')?.value;
  assert.ok(cmd&&body.choices.some(c=>c.cmd===cmd));
  const {body:refreshed}=await play('status',{cmd},cookie);
  assert.deepEqual(refreshed,body);
  assert.equal((await get('/api/games?mode=rehearsal')).turn,0);
  await say('!game leave',{name:'Cedar'});
  await play('status',{},cookie,401);
});

test('the loopback player listener serves only player pages and keeps workspace controls private', async t=>{
  const {visit,panel,play}=await fixture(t);
  for(const path of ['/play/dungeon','/player.css','/player.js']) {
    const response=await visit(path);
    assert.equal(response.status,200,path);
    assert.ok((await response.text()).length>0);
  }
  for(const path of ['/','/index.html','/api/session','/api/live','/api/games','/api/game-panel','/play/unknown']) {
    const response=await visit(path);
    assert.ok([403,404,405].includes(response.status),path);
    await response.text();
  }
  await panel({action:'address',address:publicOrigin},403,'wrong-token');
  await panel({action:'inbox',name:'Robin'},403);
  await play('status',{},'',401);
  await play('pair',{name:'Robin',game},'',403,'https://unrelated.example.test');
});

test('a whispered ticket opens one private session, tracks play and never enters live activity', async t=>{
  const {say,whispers,posts,play,get,login,control,advance}=await fixture(t);
  await say('!join',{replayed:true});
  await say('!join',{authorId:''});
  await say('!unknown');
  assert.equal(whispers.length,0);
  await say('!join');
  assert.equal(whispers.length,1);
  assert.equal(whispers[0].authorId,'9830274');
  const code=codeFor(whispers[0]);
  await play('login',{code,game},'',403,'https://unrelated.example.test');
  const {cookie,body}=await login(code);
  assert.ok(cookie);
  assertProfile(body,'Robin');
  await login(code,401);
  advance(2000);
  await say('!guard');
  await control({action:'resolve'});
  const profile=(await play('status',{},cookie)).body;
  assertProfile(profile,'Robin');
  assert.ok([1,2].includes(profile.score));
  assert.equal(profile.turn,1);
  assert.equal(whispers.length,1);
  assert.deepEqual(posts,[]);
  for(const path of ['/api/game-panel?mode=live','/api/games?mode=live','/api/games?mode=live&view=output','/api/live']) {
    const output=JSON.stringify(await get(path));
    assert.ok(!output.includes(code));
    assert.ok(!output.includes(cookie.split('=')[1]));
  }
  await play('logout',{},cookie);
  await play('status',{},cookie,401);
});

test('first move issues access, password cooldown prevents spam and replacement revokes the old code', async t=>{
  const {say,whispers,advance,login}=await fixture(t);
  await say('!strike');
  assert.equal(whispers.length,1);
  const old=codeFor(whispers[0]);
  advance(24_000);
  await say('!password');
  assert.equal(whispers.length,1);
  advance(2_000);
  await say('!password');
  assert.equal(whispers.length,2);
  const fresh=codeFor(whispers[1]);
  assert.notEqual(fresh,old);
  await login(old,401);
  advance(300_001);
  await login(fresh,401);
});

test('leaving and starting a later round revoke browser access even for the same game and name',async t=>{
  const {say,whispers,advance,login,play,control,enable,get}=await fixture(t);
  await say('!password');
  const first=await login(codeFor(whispers[0]));
  await say('!leave');
  await play('status',{},first.cookie,401);
  advance(26_000);
  await say('!join');
  const second=await login(codeFor(whispers[1]));
  await control({action:'finish'});
  await control({action:'clear'});
  assert.equal((await get('/api/game-panel?mode=live')).receiving,false);
  await control(start);
  await enable();
  await play('status',{},second.cookie,401);
});

test('a rejected whisper revokes the ticket without disclosing it to chat or control room',async t=>{
  const {say,whispers,login,get,posts}=await fixture(t,{failWhisper:true});
  await say('!join');
  const failed=codeFor(whispers[0]);
  await login(failed,401);
  const info=await get('/api/game-panel?mode=live');
  assert.ok(info.notice);
  assert.doesNotMatch(JSON.stringify(info),/Private failure|9830274/);
  assert.ok(!JSON.stringify(info).includes(failed));
  assert.deepEqual(posts,[]);
});

test('chat pairing works without whispers and binds the named Twitch player to the requesting browser',async t=>{
  const {play,say,posts,whispers}=await fixture(t,{canWhisper:false});
  const {cookie,body}=await play('pair',{name:'Robin',game});
  assert.ok(cookie);
  assert.match(body.command,/^!link [A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(body.expires,120);
  const waiting=async()=>assert.equal((await play('claim',{},cookie)).body.waiting,true);
  await waiting();
  await say(body.command,{name:'SomeoneElse',authorId:'674230'});
  await say('just visiting');
  await waiting();
  await say(body.command);
  await play('claim',{},'',401);
  const session=await play('claim',{},cookie);
  assert.ok(session.cookie);
  assert.notEqual(session.cookie,cookie);
  assertProfile(session.body,'Robin');
  await play('claim',{},cookie,401);
  assertProfile((await play('status',{},session.cookie)).body,'Robin');
  assert.deepEqual(whispers,[]);
  assert.deepEqual(posts,[]);
});

test('a stale chat link cannot pair after its two minute window',async t=>{
  const {play,say,advance}=await fixture(t,{canWhisper:false});
  const {cookie,body}=await play('pair',{name:'Robin',game});
  advance(120_001);
  await say(body.command);
  await play('claim',{},cookie,401);
});

test('browser pairing remains available after the daily Twitch recipient limit',async t=>{
  const {say,advance,play,whispers,posts}=await fixture(t);
  for(let i=1;i<=41;i++) {
    await say('!join',{name:'Viewer'+i,authorId:String(i)});
    advance(1000);
  }
  assert.equal(whispers.length,40);
  const {cookie,body}=await play('pair',{name:'Viewer41',game});
  await say(body.command,{name:'Viewer41',authorId:'41'});
  assertProfile((await play('claim',{},cookie)).body,'Viewer41');
  assert.equal(whispers.length,40);
  assert.deepEqual(posts,[]);
});

test('a simulated rehearsal whisper can sign in locally with no Twitch account',async t=>{
  const {config,login,whispers,posts}=await fixture(t,{mode:'rehearsal'});
  assert.match(config.code,ticket);
  const {cookie,body}=await login(config.code);
  assert.ok(cookie);
  assertProfile(body,'Cedar');
  await login(config.code,401);
  assert.deepEqual(whispers,[]);
  assert.deepEqual(posts,[]);
});
