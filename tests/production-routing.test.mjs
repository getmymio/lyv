import test from 'node:test';
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {mkdtempSync,rmSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createLyvServer} from '../server.mjs';

async function desk(t) {
  const dir=mkdtempSync(join(tmpdir(),'lyv-approved-routing-'));
  const file=join(dir,'desk.json');
  let emit;
  const sent=[];
  const providers={twitch:{label:'Offline',fields:[],async connect(fields,ctx){
    emit=ctx.emit;
    return {label:'Fixture',capabilities:['reply']};
  },async execute(session,op,params){sent.push(params.text);return {message:'sent'};}}};
  const app=createLyvServer({file,providers});
  app.server.listen(0,'127.0.0.1');
  await once(app.server,'listening');
  const base='http://127.0.0.1:'+app.server.address().port;
  t.after(async()=>{await app.close();rmSync(dir,{recursive:true,force:true});});
  const {actionToken}=await (await fetch(base+'/api/session')).json();
  const api=async(path,body,mode='live')=>{
    const r=await fetch(base+path+(path.includes('?')?'&':'?')+'mode='+mode,{
      headers:{'X-Lyv-Action':actionToken,'X-Lyv-Mode':mode,'Content-Type':'application/json'},
      ...(body?{method:'POST',body:JSON.stringify(body)}:{})});
    const data=await r.json();
    assert.equal(r.status,200,JSON.stringify(data).slice(0,220));
    return data;
  };
  const run=async(command,mode='live')=>{
    const {revision}=await api('/api/state',null,mode);
    return api('/api/commands',{command,revision},mode);
  };
  await api('/api/live/commands',{action:'connect',provider:'twitch',fields:{}});
  let n=0;
  const say=text=>emit({type:'message',id:'evt'+(++n),authorId:'viewer',channelId:'channel',name:'River',text});
  return {base,api,run,say,sent,emit};
}

test('OBS chat uses fresh live approvals and provider removals without exposing the live inbox',async t=>{
  const {run,api,say,emit}=await desk(t);
  const read=()=>api('/api/output?source=live');
  await run({type:'chatFeed.save',enabled:true,platform:'any',lines:4,seconds:120});
  await run({type:'audience.filters',words:['private']});
  say('welcome');say('private note');say('!password');
  assert.deepEqual((await read()).chatFeed.map(r=>r.text),['welcome']);
  assert.deepEqual((await api('/api/output')).chatFeed,[]);
  const held=(await api('/api/live')).messages.find(m=>m.status==='held');
  await api('/api/live/commands',{action:'review',operation:'approve',id:held.id});
  assert.deepEqual((await read()).chatFeed.map(r=>r.text),['welcome','private note']);
  emit({type:'moderation',channelId:'channel',id:'evt2'});
  assert.deepEqual((await read()).chatFeed.map(r=>r.text),['welcome']);
  assert.doesNotMatch(JSON.stringify(await read()),/evt1|authorId|channelId|!password/);
});

test('operator-only Chat tools respect moderation, live opt-in, game precedence and room mode',async t=>{
  const {run,api,base,say,sent}=await desk(t);
  const path='/api/chat-tools';
  assert.equal((await fetch(base+path)).status,403);
  await api(path,{action:'enabled',enabled:true});
  await api(path,{action:'command.save',command:'!hello',reply:'Hi {user}',cooldown:5,platform:'any'});
  await run({type:'audience.filters',words:['private']});
  say('!hello private');
  assert.equal(sent.length,0);
  say('!hello');
  await new Promise(r=>setImmediate(r));
  assert.deepEqual(sent,['Hi River']);
  assert.equal((await api(path,null,'rehearsal')).enabled,false);
  await api(path,{action:'queue.open'},'rehearsal');
  await api(path,{action:'enabled',enabled:true},'rehearsal');
  const submit=text=>run({type:'audience.submit',name:'River',platform:'twitch',text},'rehearsal');
  await api('/api/games',{action:'start',id:'climber'},'rehearsal');
  await submit('!join');
  assert.equal((await api('/api/games',null,'rehearsal')).players,1);
  assert.equal((await api(path,null,'rehearsal')).queue.entries.length,0);
  await submit('!queue join');
  assert.equal((await api(path,null,'rehearsal')).queue.entries.length,1);
  assert.equal((await api(path)).queue.entries.length,0);
});
