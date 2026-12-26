import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createChatTools} from '../src/chat-tools.mjs';

function rig(config={}) {
  let now=1_800_000_000_000, serial=0;
  const sent=[];
  const tools=createChatTools({time:()=>now,post:(provider,text)=>sent.push([provider,text]),...config});
  function chat(text,extra={},mode='live') {
    return tools.receive(mode,{id:String(++serial),name:'Player',provider:'twitch',channelId:'room',authorId:'viewer',
      at:now,status:'visible',text,...extra});
  }
  return {tools,sent,chat,run:(action,value={},mode='live')=>tools.execute(mode,{action,...value}),
    read:(mode='live')=>tools.snapshot(mode),advance:ms=>{now+=ms;tools.tick()}};
}
const flush=()=>new Promise(resolve=>setImmediate(resolve));

test('privileged commands and !addquote require a live Twitch moderator or broadcaster',async t=>{
  const {run,chat,read,sent,tools}=rig();
  t.after(()=>tools.close());
  run('enabled',{enabled:true});
  run('enabled',{enabled:true},'rehearsal');
  const mod={role:'moderator'},host={role:'broadcaster'};
  const cmd={command:'!mod',reply:'Moderator reply',permission:'moderator'};
  assert.throws(()=>run('command.save',{...cmd,permission:'guest'}));
  assert.throws(()=>run('command.save',{...cmd,platform:'kick'}));
  run('command.save',cmd);
  run('command.save',{command:'!host',reply:'Broadcaster reply',permission:'broadcaster'});
  chat('!mod',{name:'moderator'});
  chat('!mod',{...mod,provider:'youtube'});
  chat('!host',mod);
  chat('!addquote bad',{name:'broadcaster'});
  chat('!addquote bad',{...mod,provider:'kick'});
  chat('!addquote bad',mod,'rehearsal');
  chat('!addquote',mod);
  chat('!addquote '+'a'.repeat(241),host);
  await flush();
  assert.equal(read('rehearsal').quotes.length,0);
  assert.equal(read().quotes.length,0);
  assert.deepEqual(sent,[]);
  chat('!mod',mod);
  chat('!host',host);
  chat('!AdDQuote Hello Twitch!',mod);
  chat('!addquote Try Again',host);
  await flush();
  assert.deepEqual(read().quotes,[{id:1,text:'Hello Twitch!'}]);
  assert.deepEqual(sent.map(([,reply])=>reply),['Moderator reply','Broadcaster reply','Saved quote #1.']);
});

test('approved messages only, opt-in bot, isolated rooms, duplicate filtering and command cooldown',async()=>{
  const {run,chat,read,sent,advance,tools}=rig();
  const cmd={command:'!hello',reply:'Hi {user}',cooldown:10,platform:'twitch'};
  run('command.save',cmd);
  assert.equal(chat('!hello'),false);
  run('enabled',{enabled:true});
  for(const extra of [{status:'held'},{replayed:true},{status:'dismissed'},{own:true},{authorId:null},{provider:'kick'}])
    assert.equal(chat('!hello',extra),false);
  assert.equal(chat('!unknown'),false);
  assert.equal(chat('!Hello there',{providerId:'fixed'}),true);
  chat('!hello',{authorId:'two'});
  advance(10000);
  chat('!hello',{providerId:'fixed'});
  await flush();
  assert.deepEqual(sent,[['twitch','Hi Player']]);
  chat('!hello',{name:'Friend'});
  run('enabled',{enabled:true},'rehearsal');
  run('command.save',cmd,'rehearsal');
  assert(tools.receive('rehearsal',{id:'t',platform:'twitch',name:'Sim',status:'visible',text:'!hello'}));
  await flush();
  assert.equal(sent.length,2);
  assert.equal(read('rehearsal').log[0].text,'Hi Sim');
  assert.equal(read().log[0].text,'Hi Friend');
  assert.throws(()=>run('command.save',{...cmd,command:'!join'}));
  assert.throws(()=>run('command.save',{...cmd,reply:'/ban viewer'}));
  assert.throws(()=>read('invalid'));
  tools.close();
});

test('queue guards next viewer, accepts game-safe aliases and never conflates display names',()=>{
  const {run,chat,read,tools}=rig();
  run('enabled',{enabled:true});
  assert.equal(chat('!join'),false);
  run('queue.open');
  chat('!join');chat('!join');chat('!queue join',{authorId:'two'});
  const first=read().queue.entries[0].id;
  assert.equal(read().queue.entries.length,2);
  run('queue.close');
  chat('!join',{authorId:'three'});
  assert.equal(read().queue.entries.length,2);
  run('queue.next',{id:first});
  assert.throws(()=>run('queue.next',{id:first}));
  chat('!queue leave',{authorId:'two'});
  assert.equal(read().queue.entries.length,0);
  tools.close();
});

test('raffle requires closure, one entry per identity, platform filtering and one draw',()=>{
  const {run,chat,read,tools}=rig();
  run('enabled',{enabled:true});
  run('raffle.open',{title:'Demo prize',platform:'twitch'});
  chat('!raffle');chat('!raffle');chat('!raffle',{provider:'kick'});
  const {id,count}=read().raffle;
  assert.equal(count,1);
  assert.throws(()=>run('raffle.draw',{id}));
  run('raffle.close',{id});
  chat('!raffle',{authorId:'two'});
  const won=run('raffle.draw',{id});
  assert.equal(won.raffle.winner,'Player');
  assert.throws(()=>run('raffle.draw',{id}));
  assert(!JSON.stringify(won).includes('"authorId"'));
  tools.close();
});

test('loyalty credits only once per interval, isolates channels and refunds precisely once',()=>{
  const {run,chat,read,advance,tools}=rig();
  run('enabled',{enabled:true});
  run('loyalty.configure',{enabled:true,points:5,interval:60});
  run('reward.save',{code:'song',name:'Pick a song',cost:10});
  assert.equal(chat('hi'),false);
  chat('another');chat('another',{channelId:'other'});chat('!redeem song');
  assert.deepEqual(read().loyalty.leaders.map(m=>m.balance),[5,5]);
  advance(60000);chat('hello');chat('!redeem song');chat('!redeem song');
  const pending=read().loyalty.pending;
  assert.equal(pending.length,1);
  run('reward.resolve',{id:pending[0].id,decision:'refunded'});
  assert.throws(()=>run('reward.resolve',{id:pending[0].id,decision:'refunded'}));
  assert.equal(read().loyalty.leaders[0].balance,10);
  chat('!redeem song');
  run('reward.resolve',{id:read().loyalty.pending[0].id,decision:'fulfilled'});
  assert.equal(read().loyalty.pending.length,0);
  assert.equal(read().loyalty.leaders[0].balance,5);
  tools.close();
});

test('quote lookup and timer replies use the configured provider, with no catch-up flood',async()=>{
  const {run,chat,sent,advance,read,tools}=rig();
  run('enabled',{enabled:true});
  run('quote.add',{text:'A moment in chat'});
  chat('!quote #1');
  run('timer.save',{platform:'youtube',text:'Remember to follow',interval:60});
  advance(59000);await flush();
  assert.equal(sent.length,1);
  assert.match(sent[0][1],/A moment in chat/);
  advance(120000);await flush();
  assert.deepEqual(sent[1],['youtube','Remember to follow']);
  run('timer.remove',{id:read().timers[0].id});
  run('quote.remove',{id:1});
  advance(61000);await flush();
  assert.equal(sent.length,2);
  assert.equal(read().quotes.length,0);
  tools.close();
});

test('chat poll closes on deadline, prevents duplicate votes and keeps native polls separate',()=>{
  const {run,chat,advance,read,tools}=rig();
  run('enabled',{enabled:true});
  run('poll.start',{question:'What next?',platform:'twitch',options:['Rift','Farm'],seconds:30});
  chat('!vote 1');chat('!vote 2');chat('!vote farm',{authorId:'two'});
  advance(30000);chat('!vote 1',{authorId:'three'});
  assert.deepEqual(read().poll.counts,[1,1]);assert.equal(read().poll.open,false);
  tools.close();
});

test('persist settings and balances, keep live posts off on restart, protect corrupt state',t=>{
  const dir=mkdtempSync(join(tmpdir(),'lyv-chat-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'tools.json');
  const a=rig({file});
  a.run('enabled',{enabled:true});a.run('loyalty.configure',{enabled:true,points:3,interval:60});
  a.chat('first');a.run('quote.add',{text:'Keep this'});
  a.tools.close();
  const b=rig({file});
  assert.equal(b.read().enabled,false);
  assert.equal(b.read().loyalty.leaders[0].balance,3);
  assert.equal(b.read().quotes.length,1);
  assert.equal(b.read('rehearsal').quotes.length,0);
  b.tools.close();
  writeFileSync(file,'broken');
  const c=rig({file});
  assert.match(c.read().warning,/load/i);
  assert.throws(()=>c.run('enabled',{enabled:true}));
  c.tools.close();
});

test('YouTube truncates expanded replies safely and failed posts remain visible to the operator',async()=>{
  const {run,chat,tools,sent,read}=rig();
  run('enabled',{enabled:true});
  run('command.save',{command:'!test',reply:'x'.repeat(199)+'😀{user}'});
  chat('!test',{provider:'youtube'});
  await flush();
  assert(sent[0][1].length<=200);
  assert(sent[0][1].isWellFormed());
  tools.close();
  const b=rig({post:()=>{throw Error('Secret provider text')}});
  b.run('enabled',{enabled:true});
  b.chat('!quote');
  await flush();
  assert.equal(b.read().log[0].status,'failed');
  assert(!JSON.stringify(b.read()).includes('Secret provider text'));
  b.tools.close();
});

test('timed posts can require fresh chat activity on the selected provider',async()=>{
  const {run,chat,sent,tools,advance}=rig();
  run('enabled',{enabled:true});
  run('timer.save',{platform:'twitch',text:'Hello chat',interval:60,minLines:2});
  chat('one');chat('other',{provider:'kick'});
  advance(60000);await flush();
  assert.equal(sent.length,0);
  chat('two');advance(60000);await flush();
  assert.equal(sent.length,1);
  advance(60000);await flush();
  assert.equal(sent.length,1);
  tools.close();
});
