import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createOperator} from './com.getmymio.lyv.sdPlugin/operator.mjs';
import {createController,actionId,register} from './com.getmymio.lyv.sdPlugin/plugin.mjs';

const binding={port:8780,mode:'rehearsal',boardId:'desk',tileId:'cue',behavior:'press',label:'Next'};
function fixture() {
  const calls=[];
  const tile={id:'cue',label:'Next',commands:[{type:'cue.next'}]};
  let revision=2;
  const state=mode=>({mode,revision,room:{private:'private-message'},show:{boards:[{id:'desk',name:'Show',tiles:[tile]}]}});
  const api={status:'Lyv! by Mymio',conflict:false};
  const fetcher=async (url,options)=>{
    assert.equal(options.redirect,'error');
    const {origin,pathname,searchParams}=new URL(url);
    assert.equal(origin,'http://127.0.0.1:8780');
    calls.push({pathname,options,mode:searchParams.get('mode')});
    if(pathname==='/api/status')return Response.json({product:api.status});
    if(pathname==='/api/state')return Response.json(state(searchParams.get('mode')));
    if(pathname==='/api/session')return Response.json({actionToken:'token-'+revision});
    assert.equal(pathname,'/api/commands');
    assert.equal(options.method,'POST');
    assert.equal(options.headers['X-Lyv-Action'],'token-'+revision);
    assert.equal(JSON.parse(options.body).revision,revision++);
    if(api.conflict)return Response.json({error:'Another action completed.'},{status:409});
    return Response.json(state(options.headers['X-Lyv-Mode']));
  };
  return {calls,tile,api,operator:createOperator(fetcher),posts:()=>calls.filter(c=>c.pathname==='/api/commands')};
}

test('the inspector sees only sanitized local button metadata',async()=>{
  const {operator,calls}=fixture();
  const result=await operator.browse(binding);
  assert.equal(result[0].buttons[0].label,'Next');
  assert.doesNotMatch(JSON.stringify(result),/private-message|cue.next|token-|commands/);
  assert.equal(calls.at(-1).mode,'rehearsal');
  await assert.rejects(operator.browse({...binding,port:'8780/path'}));
  await assert.rejects(operator.browse({...binding,mode:'LIVE'}));
  assert.equal(calls.length,2);
});

test('a key uses the chosen mode, a fresh session and revision, and never retries a conflict',async()=>{
  const {operator,api,posts}=fixture();
  await operator.press(binding,'tap');
  assert.equal(posts()[0].options.headers['X-Lyv-Mode'],'rehearsal');
  assert.deepEqual(JSON.parse(posts()[0].options.body).command,{type:'tile.press',boardId:'desk',tileId:'cue',gesture:'tap'});
  await operator.press({...binding,mode:'live'},'tap');
  assert.equal(posts()[1].options.headers['X-Lyv-Mode'],'live');
  api.conflict=true;
  await assert.rejects(operator.press(binding,'tap'),/Another action/);
  assert.equal(posts().length,3);
});

test('reject unexpected services, renamed bindings, missing controls and rehearsal integrations',async()=>{
  const {operator,api,tile,posts}=fixture();
  api.status='Other';
  await assert.rejects(operator.press(binding,'tap'));
  api.status='Lyv! by Mymio';
  await assert.rejects(operator.press({...binding,tileId:'missing'},'tap'));
  await assert.rejects(operator.press({...binding,label:'Different'},'tap'));
  await assert.rejects(operator.press({...binding,behavior:'toggle'},'tap'));
  await assert.rejects(operator.press(binding,'hold'));
  tile.commands=[{type:'integration.run',target:'obs',operation:'scene',scene:'Main'}];
  await assert.rejects(operator.press(binding,'tap'),/Live/);
  assert.equal(posts().length,0);
});

test('a held key selects hold, momentary releases on disappearance and double keydown never fires twice',async()=>{
  const {operator,tile,posts}=fixture();
  const messages=[];
  let now=0;
  const deck=createController({send:message=>messages.push(message),operator,clock:()=>now});
  const emit=event=>deck.handle({event,context:'key',action:actionId,payload:{settings:{...binding,behavior:tile.behavior??'press'}}});
  await emit('keyDown');await emit('keyDown');await emit('keyUp');
  tile.behavior='hold';tile.alternateCommands=tile.commands;
  await emit('keyDown');now=800;await emit('keyUp');
  await emit('keyDown');now=900;await emit('keyUp');
  tile.behavior='momentary';
  await Promise.all([emit('keyDown'),emit('willDisappear')]);
  assert.deepEqual(posts().map(p=>JSON.parse(p.options.body).command.gesture),['tap','hold','tap','down','up']);
  assert(!messages.some(m=>m.event==='showAlert'));
  assert.doesNotMatch(JSON.stringify(messages),/token-|private-message|cue.next/);
});

test('a rejected momentary press never executes its release actions',async()=>{
  const {operator,api,tile,posts}=fixture();
  tile.behavior='momentary';tile.alternateCommands=tile.commands;
  api.conflict=true;
  const messages=[];
  const deck=createController({operator,send:m=>messages.push(m)});
  const emit=event=>deck.handle({event,context:'key',action:actionId,payload:{settings:{...binding,behavior:'momentary'}}});
  await Promise.all([emit('keyDown'),emit('keyUp')]);
  assert.equal(posts().length,1);
  assert.equal(messages.filter(m=>m.event==='showAlert').length,1);
});

test('plugin registration and title are scoped to the Stream Deck action',()=>{
  const messages=[];
  class FakeSocket extends EventTarget {
    constructor(address){super();assert.equal(address,'ws://127.0.0.1:5999');this.readyState=1;}
    send(data){messages.push(JSON.parse(data));}
  }
  const socket=register(['-port','5999','-registerEvent','registerPlugin','-pluginUUID','lyv-plugin'],FakeSocket);
  socket.dispatchEvent(new Event('open'));
  assert.deepEqual(messages.shift(),{event:'registerPlugin',uuid:'lyv-plugin'});
  const appear=(action,mode)=>socket.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({
    event:'willAppear',context:'my-key',action,payload:{settings:{...binding,mode}},
  })}));
  appear('wrong.action','live');
  appear(actionId,'rehearsal');appear(actionId,'live');
  assert.deepEqual(messages.map(m=>m.payload.title),['TEST\nNext','LIVE\nNext']);
});
