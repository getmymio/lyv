import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtemp, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';

import {createLyvServer} from '../server.mjs';

async function fixture(t, providers = {}) {
  const directory = await mkdtemp(join(tmpdir(),'lyv-games-test-'));
  const file = join(directory,'workspace.json');
  let now = Date.UTC(2026,11,18), app, base, actionToken;
  const advance = milliseconds => { now += milliseconds; };
  async function request(path, options, expected = 200) {
    const response = await fetch(base+path,options);
    const body = await response.json();
    assert.equal(response.status,expected,body.error ?? path);
    return body;
  }
  async function restart() {
    await app?.close();
    app = createLyvServer({file,providers,time:() => now});
    app.server.listen(0,'127.0.0.1');
    await once(app.server,'listening');
    base = `http://127.0.0.1:${app.server.address().port}`;
    actionToken = (await request('/api/session')).actionToken;
  }
  t.after(async () => {
    await app?.close();
    await rm(directory,{recursive:true,force:true});
  });
  await restart();
  const post = (path,body,mode = 'rehearsal',expected = 200,token = actionToken) => request(path,{
    method:'POST',headers:{'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':mode},
    body:JSON.stringify(body),
  },expected);
  async function command(command,mode = 'rehearsal') {
    const {revision} = await request(`/api/state?mode=${mode}`);
    return post('/api/commands',{revision,command},mode);
  }
  const chat = (name,text) => command({type:'audience.submit',platform:'local',name,text});

  const games = (mode = 'rehearsal',view = '') => request(`/api/games?mode=${mode}&view=${view}`);
  const control = (action,settings = {},mode,expected) => post('/api/games',{action,...settings},mode,expected);
  async function event(view) {
    const response = await fetch(base+'/api/events?view='+view,{signal:AbortSignal.timeout(5000)});
    const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
    try {
      let data = '';
      while (!data.includes('\n\n')) {
        const chunk = await reader.read();
        assert.ok(!chunk.done);
        data += chunk.value;
      }
      return JSON.parse(data.split('\n').find(line => line.startsWith('data: ')).slice(6));
    } finally { await reader.cancel(); }
  }
  return {file,advance,restart,get:request,post,command,chat,games,control,event};
}

async function liveFixture(t) {
  let emit;
  const calls = [];
  const twitch = {label:'Twitch',fields:[{id:'token',label:'Token',required:true}],
    async connect(fields,context) {
      emit = context.emit;
      return {label:'Private channel',token:fields.token,capabilities:['reply']};
    },
    async execute(session,operation,params) {
      calls.push({operation,...params});
      return {message:'Sent'};
    }};
  const desk = await fixture(t,{twitch});
  const live = body => desk.post('/api/live/commands',body,'live');
  await live({action:'connect',provider:'twitch',fields:{token:'private-secret'}});
  const say = (id,text,overrides = {}) => emit({type:'message',id:'private-'+id,authorId:'private-author',
    channelId:'private-channel',name:'Robin',text,...overrides});
  return {...desk,live,say,calls};
}

test('a 99-player rehearsal keeps the host’s numbered seat usable without exposing it to OBS',async t=>{
  const {control,games,chat}=await fixture(t);
  for(const id of ['tower','lastshop','climber','seal']){
    await control('start',{id,anonymous:true});
    await chat('Cedar','!join');
    const v=await control('crowd',{turn:0,size:99});
    assert.equal(v.players,99);
    assert.equal(v.simulated,98);
    assert.equal(v.practiceSeats.Cedar.number,1);
    const move={tower:'!power',lastshop:'!forge',climber:'!climb right',seal:'!escort'}[id];
    assert.ok(v.practiceSeats.Cedar.commands.includes(move));
    assert.ok(!v.practiceSeats.Cedar.commands.includes('!rush'));
    assert.ok(!v.practiceSeats.Cedar.commands.includes('!howl'));
    await chat('Cedar',move);
    assert.equal((await games()).turn,1);
    const screen=await games('rehearsal','output');
    assert.ok(!('practiceSeats' in screen));
    assert.doesNotMatch(JSON.stringify(screen),/Cedar/);
    await chat('Cedar','!game leave');
    assert.deepEqual((await games()).practiceSeats,{});
    await chat('Moss','!join');
    assert.equal((await games()).practiceSeats.Moss.number,100);
    await control('finish');
    await control('clear');
    const live=await control('start',{id},'live');
    assert.ok(!('practiceSeats' in live));
    await control('finish',{},'live');
    await control('clear',{},'live');
  }
});

test('the tavern validates its own markets and publishes the same ticket on both outputs',async t=>{
  const {control,games,chat}=await fixture(t);
  await control('start',{id:'cork',campaign:'ironforge'},'rehearsal',422);
  for(const campaign of ['europe','undermine','zaun']){
    const {markets,scene}= (await games()).preview.cork;
    const v=await control('start',{id:'cork',campaign,pace:'relaxed',anonymous:true});
    assert.equal(scene.cork.ticket,v.scene.cork.ticket);
    assert.equal(markets[campaign].guest,v.scene.cork.guest);
    assert.deepEqual(markets[campaign].jobs,v.scene.cork.jobs);
    assert.equal(v.scene.cork.remainingMs,40000);
    assert.equal(v.scene.cork.campaign,campaign);
    await chat('Cedar','!join');
    const host=await games();
    assert.ok(host.practiceSeats.Cedar.commands.some(command=>command.startsWith('!brew ')));
    const out=await games('rehearsal','output');
    assert.equal(out.scene.cork.ticket,host.scene.cork.ticket);
    assert.equal(out.scene.cork.campaign,campaign);
    assert.doesNotMatch(JSON.stringify(out),/Cedar|practiceSeats/);
    await control('finish');
    await control('clear');
  }
});

test('the elected campaign is validated and visible to the director and OBS',async t=>{
  const {control,games}=await fixture(t);
  await control('start',{id:'seal',campaign:'unknown'},'rehearsal',422);
  for(const campaign of [undefined,'ironforge','demacia']){
    const v=await control('start',{id:'seal',campaign});
    assert.equal(v.scene.seal.campaign,campaign??'europe');
    assert.equal((await games('rehearsal','output')).scene.seal.campaign,campaign??'europe');
    await control('finish');
    await control('clear');
  }
});

test('Aisle 99 validates stakes, keeps a private rehearsal seat and leaves the live branch idle',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  const id='aisle';
  for(const stakes of ['quick',false,{},''])await control('start',{id,stakes},'rehearsal',422);
  const preview=(await games()).preview.aisle;
  assert.equal(preview.scene.aisle.stakes,'crew');
  assert.equal(preview.scene.aisle.started,false);
  for(const [pace,stakes,rate] of [['manual',undefined,1],['relaxed','high',.8]]){
    const v=await control('start',{id,pace,stakes,anonymous:true});
    assert.equal(v.pace,pace==='manual'?'normal':pace);
    assert.equal(v.scene.aisle.stakes,stakes??'crew');
    assert.equal(v.scene.aisle.rate,rate);
    await chat('Cedar','!join');
    advance(5000);
    const host=await games();
    assert.equal(host.practiceSeats.Cedar.number,1);
    assert.ok(host.practiceSeats.Cedar.commands.some(cmd=>cmd.startsWith('!')));
    const out=await games('rehearsal','output');
    assert.deepEqual(out.scene.aisle,host.scene.aisle);
    assert.equal(out.scene.aisle.elapsedMs,5000*rate);
    assert.doesNotMatch(JSON.stringify(out),/Cedar|practiceSeats|authorId|!password/);
    assert.equal((await games('live')).phase,'idle');
    await control('finish');
    await control('clear');
  }
});

test('Wagons validates pace, keeps suggestions private and protects the live room',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  const id='wagons';
  await control('start',{id,stakes:'fast'},'rehearsal',422);
  const v=await control('start',{id,pace:'relaxed',stakes:'high',anonymous:true});
  assert.equal(v.scene.wagons.stakes,'high');
  await chat('Cedar','!gift 1 new');
  advance(5000);
  const desk=await games(),output=await games('rehearsal','output');
  assert.equal(desk.practiceSeats.Cedar.number,1);
  assert.equal(output.scene.wagons.elapsedMs,4000);
  assert.deepEqual(output.scene.wagons,desk.scene.wagons);
  assert.doesNotMatch(JSON.stringify(output),/Cedar|practiceSeats|authorId|!password/);
  assert.equal((await games('live')).phase,'idle');
});

test('Millwater serves the same city to a private rehearsal desk and both outputs',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  const id='millwater';
  await control('start',{id,stakes:'high'},'rehearsal',422);
  await control('start',{id,stakes:'charter',anonymous:true});
  await chat('Cedar','!build mill');
  advance(11000);
  const desk=await games(),air=await games('rehearsal','output');
  assert.equal(air.scene.millwater.stakes,'charter');
  assert.equal(air.scene.millwater.seats[0].business,'mill');
  assert.equal(desk.practiceSeats.Cedar.number,1);
  assert.deepEqual(air.scene.millwater,desk.scene.millwater);
  assert.doesNotMatch(JSON.stringify(air),/Cedar|practiceSeats|wallet|password|authorId/i);
  assert.equal((await games('live')).phase,'idle');
});

test('Boss through the simulated Twitch provider recognizes the channel owner and posts no private identifiers',async t=>{
  const {say,control,games,advance,calls}=await liveFixture(t);
  await control('start',{id:'boss',anonymous:true,bot:true},'live');
  say('impostor','!stomp',{name:'Owner',role:'moderator'});
  say('boss','!catch high',{name:'Owner',authorId:'private-channel',role:'broadcaster'});
  say('hook','!cannon high hook');
  advance(20000);
  const out=await games('live','output');
  assert.equal(out.players,1);
  assert.equal(out.scene.boss.bells.high,2.5);
  assert.doesNotMatch(JSON.stringify(out),/private-|Robin|Owner|authorId|providerId|channelId/);
  assert.ok(calls.some(row=>JSON.stringify(row).includes('!cannon high hook')));
});

test('Boss commands require a current rehearsal, never a live desk or a viewer',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  const {round}=await control('start',{id:'boss',anonymous:true});
  await control('practiceBoss',{cmd:'!stomp'},'rehearsal',409);
  await control('practiceBoss',{round:'old',cmd:'!stomp'},'rehearsal',409);
  await control('practiceBoss',{round,cmd:'!catch high'});
  await chat('Cedar','!cannon high hook');
  advance(20000);
  const output=await games('rehearsal','output');
  assert.equal(output.scene.boss.bells.high,2.5);
  assert.doesNotMatch(JSON.stringify(output),/Cedar|practiceSeats|authorId|!password/);
  const live=await control('start',{id:'boss'},'live');
  await control('practiceBoss',{round:live.round,cmd:'!stomp'},'live',409);
});

test('Borrowed Walls keeps rehearsal households off air while hidden',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  const id='borrowed-walls';
  await control('start',{id,anonymous:true,visible:false});
  await chat('Cedar','!join');
  advance(6000);
  assert.equal((await games('rehearsal','output')).phase,'idle');
  await control('visibility',{visible:true});
  const desk=await games(),air=await games('rehearsal','output');
  assert.equal(desk.practiceSeats.Cedar.number,1);
  assert.equal(air.scene.walls.seats[0].n,1);
  assert.deepEqual(air.scene.walls,desk.scene.walls);
  assert.doesNotMatch(JSON.stringify(air),/Cedar|practiceSeats|password|authorId|receipts/i);
  assert.equal((await games('live')).phase,'idle');
});

test('Ferry Hungry exposes one anonymous public board and no private queues',async t=>{
  const {control,games,chat,advance}=await fixture(t);
  await control('start',{id:'ferry-hungry',anonymous:true,visible:false});
  await chat('Cedar','!join');
  await chat('Cedar','!cook egg hold');
  advance(800);
  await chat('Cedar','!finish rice');
  assert.equal((await games('rehearsal','output')).phase,'idle');
  await control('visibility',{visible:true});
  const desk=await games(),air=await games('rehearsal','output');
  assert.equal(desk.practiceSeats.Cedar.number,1);
  assert.deepEqual(air.scene.ferry,desk.scene.ferry);
  assert.equal(air.scene.ferry.seats[0].pan.phase,'prep');
  assert.equal(air.crew[0].label,'Player 1');
  assert.doesNotMatch(JSON.stringify(air),/Cedar|practiceSeats|password|authorId|providerId|intent|pairing/i);
  assert.equal((await games('live')).phase,'idle');
});

test('both modes expose the sixteen available games and reject archived games',async t => {
  const {file,games,control,restart}=await fixture(t);
  const available=['dungeon','climber','farm','village','rift','estate','tower','lastshop','seal','cork','aisle','wagons','boss','millwater','borrowed-walls','ferry-hungry'];
  const campaignFile=file+'.games-rehearsal-campaigns.json';
  const archived={plays:4,wins:2,best:17,legacy:{stamps:10}};
  await writeFile(campaignFile,JSON.stringify({version:1,entries:{train:archived}}));
  await restart();
  for(const mode of ['rehearsal','live']){
    const idle=await games(mode);
    assert.deepEqual(Object.keys(idle.preview),available);
    assert.deepEqual(Object.keys(idle.records),available);
    await control('start',{id:'train'},mode,422);
    for(const id of available){
      const current=await control('start',{id},mode);
      assert.equal(current.id,id);
      if(id==='farm'&&mode==='rehearsal')
        await control('mix',{round:current.round,mix:{music:20,effects:40,output:'landscape'}},mode);
      await control('finish',{},mode);
      await control('clear',{},mode);
    }
  }
  assert.deepEqual(JSON.parse(await readFile(campaignFile,'utf8')).entries.train,archived);
});

test('game controls require a session token, validate settings and reject stale rounds and turns',async t => {
  const {get,games,control,chat,post} = await fixture(t);
  const start = {action:'start',id:'dungeon'};
  await post('/api/games',start,'live',403,'wrong');
  await get('/api/games',{method:'DELETE'},405);
  for (const options of [{id:'unknown'},{id:['train']},{anonymous:'false'},{bot:true},{pace:'fast'}]) {
    await control('start',{...start,...options},'rehearsal',422);
  }
  const idle = await games();
  assert.equal(idle.phase,'idle');
  assert.equal((await games('live')).phase,'idle');
  const {round,turn} = await control('start',start);
  await control('start',start,'rehearsal',409);
  await chat('Clover','!guard');
  await control('resolve',{round:'another-round',turn},'rehearsal',409);
  const resolved = await control('resolve',{round,turn});
  assert.equal(resolved.turn,1);
  assert.ok([1,2].includes(resolved.score));
  assert.equal(resolved.leaders[0].score,resolved.score);
  await control('resolve',{round,turn},'rehearsal',409);
  assert.equal((await games('live')).phase,'idle');
});

test('Host mixer reaches OBS, stays out of hidden output and is saved separately from live',async t=>{
  const {games,control,post,restart}=await fixture(t);
  const {round}=await control('start',{id:'farm'});
  const mix={music:24,effects:0,output:'portrait',song:2};
  await post('/api/games',{action:'mix',round,mix},'rehearsal',403,'wrong');
  await control('mix',{round,mix});
  assert.deepEqual((await games('rehearsal','output')).mix,{...mix,track:(await games()).mix.track});
  await control('visibility',{round,visible:false});
  assert.equal((await games('rehearsal','output')).mix,undefined);
  await restart();
  assert.equal((await games()).preview.farm.mix.output,'portrait');
  assert.equal((await games()).preview.farm.mix.song,2);
  assert.equal((await games('live')).preview.farm.mix.song,1);
  assert.equal((await games('live')).preview.farm.mix.output,'landscape');
});

test('only approved rehearsal commands vote. An approval after the turn changes is ignored',async t => {
  const {command,chat,games,control,advance} = await fixture(t);
  await control('start',{id:'dungeon'});
  await command({type:'audience.filters',words:['!strike']});
  async function hold() {
    const row = (await chat('Fern','!strike')).room.messages.at(-1);
    assert.equal(row.status,'held');
    return decision => command({type:'audience.review',decision,id:row.id});
  }
  const first = await hold();
  assert.equal((await games()).votes,0);
  await first('dismiss');
  assert.equal((await games()).votes,0);
  await (await hold())('approve');
  assert.equal((await games()).leading,'!strike');
  const old = await hold();
  await chat('Fern','!GUARD');
  const changed = await games();
  assert.deepEqual(changed.counts,[{cmd:'!guard',n:1}]);
  advance(30_000);
  assert.equal((await games()).turn,1);
  advance(4_000);
  await old('approve');
  assert.equal((await games()).votes,0);
});

test('approving a held leave from an earlier game cannot remove a new vote',async t => {
  const {command,chat,games,control,advance} = await fixture(t);
  await control('start',{id:'estate'});
  await command({type:'audience.filters',words:['!leave']});
  const row = (await chat('Robin','!leave')).room.messages.at(-1);
  await control('finish');
  await control('clear');
  advance(1_000);
  await control('start',{id:'dungeon'});
  await chat('Robin','!strike');
  assert.equal((await games()).votes,1);
  await command({type:'audience.review',decision:'approve',id:row.id});
  assert.equal((await games()).votes,1);
});

test('active and paused games reserve commands and !game leave keeps the fishing chair',async t => {
  const {command,post,chat,games,control,get} = await fixture(t);
  const points = async () => (await get('/api/state')).room.widgets.goal.value;
  await command({type:'automation.save',label:'Award points',phrase:'!guard',platform:'any',action:'points',points:5,cooldown:0});
  await command({type:'automation.switch',enabled:true});
  await post('/api/fishing',{action:'start',minutes:0,autoReel:false});
  await control('start',{id:'dungeon'});
  await chat('Rowan','!chair');
  await chat('Rowan','!guard');
  assert.equal((await games()).votes,1);
  await control('pause');
  await chat('Robin','!guard');
  assert.equal((await games()).votes,1);
  await chat('Rowan','!game leave');
  assert.equal((await games()).votes,0);
  assert.equal((await get('/api/fishing')).anglers[0].chair,true);
  assert.equal(await points(),0);
  await control('finish');
  await chat('Robin','!guard');
  assert.equal(await points(),5);
});

test('Live isolates rooms, filters history, anonymous authors and duplicates, and honors moderation',async t => {
  const {say,live,command,control,games,chat,get,advance} = await liveFixture(t);
  await command({type:'audience.filters',words:['!strike']},'live');
  await control('start',{id:'dungeon',anonymous:true},'live');
  await control('start',{id:'estate'});
  await chat('Rehearsal','!roll 2');
  say('replay','!guard',{replayed:true});
  say('anonymous','!guard',{authorId:''});
  say('noise','private greeting');
  say('discard','!strike');
  say('kept','!strike');
  const rows = (await get('/api/live')).messages;
  async function review(key,operation) {
    const row = rows.find(item => item.providerId==='private-'+key);
    assert.equal(row.status,'held');
    await live({action:'review',operation,id:row.id});
  }
  await review('discard','dismiss');
  assert.equal((await games('live')).players,0);
  await review('kept','approve');
  const current = await games('live');
  assert.equal(current.leading,'!strike');
  assert.deepEqual(current.leaders,[{label:'Player 1',score:0}]);
  assert.doesNotMatch(JSON.stringify(current),/Robin|private-|private greeting|Rehearsal|authorId|channelId|providerId/u);
  advance(2_000);
  say('kept','!guard');
  assert.equal((await games('live')).leading,'!strike');
  say('changed','!guard',{name:'Renamed'});
  assert.deepEqual((await games('live')).counts,[{cmd:'!guard',n:1}]);
  assert.equal((await games()).leading,'!roll 2');
});

test('OBS snapshots and event streams exclude desk data and respect visibility in each room',async t => {
  const {control,games,chat,event,say} = await liveFixture(t);
  await control('start',{id:'estate',anonymous:true});
  await control('start',{id:'dungeon',anonymous:true},'live');
  await chat('Clover','!roll 2');
  say('viewer','!guard');
  for (const mode of ['rehearsal','live']) {
    const view = mode==='live' ? 'live-games-output' : 'games-output';
    const desk = await games(mode);
    const output = await games(mode,'output');
    assert.equal(output.id,mode==='live' ? 'dungeon' : 'estate');
    assert.equal(output.votes,1);
    assert.deepEqual(output.scene,desk.scene);
    assert.deepEqual(await event(view),output);
    assert.doesNotMatch(JSON.stringify(output),/Clover|Robin|private-|providerId|authorId|channelId/u);
    for (const key of ['events','leaders','warning','round','preview','records','bot','anonymous','legacy']) {
      assert.ok(!Object.hasOwn(output,key),key);
    }
    await control('visibility',{visible:false},mode);
    const hidden = await games(mode,'output');
    assert.deepEqual(hidden,{phase:'idle',revision:hidden.revision});
    assert.deepEqual(await event(view),hidden);
    assert.equal((await games(mode)).votes,1);
  }
});

test('Twitch help posts are opt-in, rate limited and respect anonymous labels',async t => {
  const {control,say,calls,games,advance} = await liveFixture(t);
  await control('start',{id:'estate'},'live');
  say('off','!game');
  await control('finish',{},'live');
  await control('clear',{},'live');
  assert.equal(calls.length,0);
  await control('start',{id:'dungeon',anonymous:true,bot:true},'live');
  say('vote','!strike');
  say('on','!game');
  say('rapid','!score');
  await games('live');
  assert.equal(calls.length,1);
  assert.equal(calls[0].operation,'reply');
  assert.match(calls[0].text,/!strike.*!guard/u);
  advance(20_000);
  say('score','!score');
  await games('live');
  assert.equal(calls.length,2);
  assert.match(calls[1].text,/Player 1.*0 pts/u);
  assert.doesNotMatch(JSON.stringify(calls),/Robin|private-/u);
});

test('only shared results survive a restart, separately for Live and rehearsal',async t => {
  const {file,control,games,chat,say,advance,restart} = await liveFixture(t);
  await control('start',{id:'estate'},'live');
  await control('start',{id:'estate'});
  say('join','!join',{authorId:'second-author',name:'Second trader'});
  let current=await games('live');
  for(let market=0;market<16;market++){
    say(String(market),'!work 1');
    current=await control('resolve',{},'live');
    advance(4_000);
  }
  assert.equal(current.end,'won');
  assert.equal(current.scene.done,true);
  assert.ok(current.score>0);
  await chat('Practice','!roll 2');
  const saved = await readFile(file+'.games-live-campaigns.json','utf8');
  assert.doesNotMatch(saved,/Robin|Practice|private-|authorId|channelId|!work|!roll|players|events/u);
  await restart();
  for (const mode of ['live','rehearsal']) {
    const idle = await games(mode);
    assert.equal(idle.phase,'idle');
    assert.equal(idle.records.estate,mode==='live' ? 1 : 0);
    const next = await control('start',{id:'estate'},mode);
    assert.equal(next.players,0);
    assert.equal(next.votes,0);
    assert.equal(next.score,0);
    assert.equal(next.best,mode==='live' ? current.score : 0);
  }
});
