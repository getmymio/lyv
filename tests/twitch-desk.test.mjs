import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createLiveService} from '../src/live-service.mjs';
import {twitch} from '../src/providers/twitch.mjs';

test('Live passes roles only for channel moderators and the authenticated broadcaster',async t=>{
  let socket;
  const messages=[];
  class FakeSocket extends EventTarget{
    constructor(){super();socket=this}
    close(){}
    receive(message_type,payload){
      const metadata={message_type,subscription_type:'channel.chat.message'};
      this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({metadata,payload})}));
    }
  }
  const live=createLiveService({providers:{twitch},WebSocket:FakeSocket,
    onApprovedMessage:row=>messages.push(row),request:async address=>{
      switch(new URL(address).pathname){
        case '/oauth2/validate':return {user_id:'111',client_id:'client',login:'demo',scopes:['user:read:chat']};
        case '/helix/users':return {data:[{id:'111',display_name:'Demo',broadcaster_type:'affiliate'}]};
        case '/helix/streams':return {data:[]};
        case '/helix/eventsub/subscriptions':return {data:[{status:'enabled'}]};
        default:throw Error('Unexpected provider request');
      }
    }});
  t.after(()=>live.close());
  await live.connect('twitch',{token:'dummy.fixture'});
  socket.receive('session_welcome',{session:{id:'test',keepalive_timeout_seconds:10}});
  await new Promise(resolve=>setImmediate(resolve));
  function chat(message_id,chatter_user_id,badges,source_broadcaster_user_id){
    socket.receive('notification',{subscription:{type:'channel.chat.message',condition:{broadcaster_user_id:'111'}},
      event:{message_id,chatter_user_id,badges,source_broadcaster_user_id,broadcaster_user_id:'111',
        chatter_user_name:'Viewer',message:{text:'!mod'}}});
  }
  chat('1','222',[{set_id:'broadcaster'}]);
  chat('2','333',[{set_id:'moderator'}]);
  chat('3','111',[]);
  chat('4','444',[{set_id:'moderator'}],'999');
  assert.deepEqual(messages.map(row=>row.role),[undefined,'moderator','broadcaster']);
});

async function fixture(t,scopes=[],tier='affiliate'){
  const calls=[];
  let seq=0,channel={broadcaster_id:'111',title:'Opening',game_name:'Chess',game_id:'88'},prediction;
  const stats={next_ad_at:1800000000,snooze_count:2,snooze_refresh_at:1800003600,duration:60};
  const live=createLiveService({providers:{twitch},request:async (address,{method='GET',body,expectedStatus})=>{
    const url=new URL(address);
    if(url.pathname==='/oauth2/validate')return {user_id:'111',client_id:'client',login:'demo',scopes};
    const path=url.pathname.slice('/helix/'.length);
    if(path==='users')return {data:[{id:'111',display_name:'Demo',broadcaster_type:tier}]};
    if(path==='streams')return {data:[]};
    calls.push({path,method,query:Object.fromEntries(url.searchParams),body,expectedStatus});
    if(path==='channels'){
      if(method==='GET')return {data:[channel]};
      channel={...channel,...body,game_name:'Town'};return {};
    }
    if(path==='search/categories')return {data:[{id:'55',name:'Town',secret:'omit'}]};
    if(path==='predictions'){
      if(method==='POST')prediction={...body,id:'p1',status:'ACTIVE',outcomes:body.outcomes.map((item,i)=>({...item,id:'o'+i,top_predictors:['private']}))};
      if(method==='PATCH')prediction={...prediction,...body};
      return {data:prediction?[prediction]:[]};
    }
    if(path==='channels/ads/schedule/snooze'){stats.next_ad_at+=300;stats.snooze_count--}
    if(path.startsWith('channels/ads'))return {data:[{...stats}]};
    throw Error('Unexpected path '+path);
  }});
  await live.connect('twitch',{token:'dummy.fixture'});
  t.after(()=>live.close());
  const command=(operation,input={},id='req'+ ++seq)=>live.execute('twitch','twitch.'+operation,input,id);
  return {calls,command,live};
}

test('Twitch desk only exposes account-authorized operations',async t=>{
  const a=await fixture(t);
  for(const op of ['channel.update','prediction.start','ads','ads.snooze'])await assert.rejects(a.command(op),{status:409});
  assert.equal(a.calls.length,0);
  const b=await fixture(t,['channel:read:predictions','channel:read:ads']);
  assert.equal((await b.command('predictions')).desk.prediction,null);
  await assert.rejects(b.command('prediction.start'),{status:409});
  await assert.rejects(b.command('ads.snooze'),{status:409});
});

test('Twitch channel edit reads back sanitized metadata, preserves unspecified fields and checks the displayed account',async t=>{
  const {calls,command}=await fixture(t,['channel:manage:broadcast'],'');
  const read=await command('channel');
  assert.equal(read.desk.channel.title,'Opening');
  assert.equal(read.desk.channelId,'111');
  assert.deepEqual((await command('categories',{query:'Town'})).desk.categories,[{id:'55',name:'Town'}]);
  await assert.rejects(command('channel.update',{channelId:'222',title:'Other'}),{status:409});
  await assert.rejects(command('channel.update',{channelId:'111',title:' '}),{status:422});
  await assert.rejects(command('channel.update',{channelId:'111',category:'bad'}),{status:422});
  const result=await command('channel.update',{channelId:'111',category:'55',broadcaster_id:'999'});
  assert.equal(result.desk.channel.category,'55');
  assert.equal(result.desk.channel.title,'Opening');
  assert.deepEqual(calls.find(c=>c.method==='PATCH'),{path:'channels',query:{broadcaster_id:'111'},body:{game_id:'55'},method:'PATCH',expectedStatus:204});
  assert.equal((await command('channel.update',{channelId:'111',title:'New title'})).desk.channel.title,'New title');
});

test('Twitch prediction creation, locking and resolving require legal outcomes with no private predictor data',async t=>{
  const {calls,command}=await fixture(t,['channel:manage:predictions']);
  const input={channelId:'111',question:'Who wins?',options:['Blue','Gold'],seconds:30};
  await assert.rejects(command('prediction.start',{...input,options:['A','a']}),{status:422});
  await assert.rejects(command('prediction.start',{...input,seconds:1801}),{status:422});
  const started=await command('prediction.start',input);
  assert.equal(started.desk.prediction.status,'ACTIVE');
  assert(!JSON.stringify(started).includes('private'));
  const current={channelId:'111',id:'p1'};
  const locked=await command('prediction.end',{...current,status:'LOCKED'});
  assert.equal(locked.desk.prediction.status,'LOCKED');
  await assert.rejects(command('prediction.end',{...current,status:'RESOLVED',winner:'other'}));
  const won=await command('prediction.end',{...current,status:'RESOLVED',winner:'o0'});
  assert.equal(won.desk.prediction.winner,'o0');
  assert.deepEqual(calls.filter(c=>c.method==='PATCH').map(c=>c.body.status),['LOCKED','RESOLVED']);
  await assert.rejects(command('prediction.end',{...current,status:'CANCELED'}));
});

test('Twitch ad snooze is idempotent and requires matching schedule',async t=>{
  const {calls,command}=await fixture(t,['channel:read:ads','channel:manage:ads']);
  const initial=await command('ads');
  const update={channelId:initial.desk.channelId,next:initial.desk.ads.next};
  const later=await command('ads.snooze',update,'once');
  assert.equal(later.desk.ads.next,1800000300);
  await command('ads.snooze',update,'once');
  await assert.rejects(command('ads.snooze',update,'new'),{status:409});
  assert.equal(calls.filter(c=>c.method==='POST').length,1);
});
