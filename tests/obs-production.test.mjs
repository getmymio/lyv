import assert from 'node:assert/strict';
import {test} from 'node:test';
import {createObsControl} from '../src/obs.mjs';

async function studio(t) {
  const state = {program:'Main',preview:'Main',muted:false,visible:true,replay:true,duplicate:false};
  const sent = [];
  const replies = {
    GetSceneList:()=>({currentProgramSceneName:state.program,currentPreviewSceneName:state.preview,
      scenes:['Main','Break','Guests'].map(sceneName=>({sceneName}))}),
    GetRecordStatus:()=>({outputActive:false}),
    GetReplayBufferStatus:()=>({outputActive:state.replay}),
    GetInputList:()=>({inputs:[{inputName:'Mic',inputKind:'wasapi_input_capture'},{inputName:'Clip',inputKind:'ffmpeg_source'}]}),
    GetSceneItemList:()=>({sceneItems:Array.from({length:state.duplicate?2:1},(_,i)=>({
      sceneItemId:i+8,sourceName:'Camera',sceneItemEnabled:state.visible}))}),
    GetInputMute:()=>({inputMuted:state.muted}),
    SetInputMute:d=>{state.muted=d.inputMuted;},
    SetSceneItemEnabled:d=>{state.visible=d.sceneItemEnabled;},
    GetMediaInputStatus:()=>({mediaState:'OBS_MEDIA_STATE_PLAYING'}),
    TriggerMediaInputAction:()=>({}),
    SaveReplayBuffer:()=>({}),
    SetCurrentPreviewScene:d=>{state.preview=d.sceneName;},
    TriggerStudioModeTransition:()=>{[state.program,state.preview]=[state.preview,state.program];},
  };
  class Fixture extends EventTarget {
    readyState=1;
    constructor(){super();this.reply(0,{rpcVersion:1});}
    reply(op,d){queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({op,d})})));}
    send(message){
      const {op,d}=JSON.parse(message);
      if(op===1)return this.reply(2,{negotiatedRpcVersion:1});
      const {requestType:kind,requestData:args,requestId}=d;
      sent.push([kind,args]);
      this.reply(7,{requestId,requestType:kind,responseData:replies[kind]?.(args)??{},requestStatus:{result:!!replies[kind]}});
    }
    close(){this.readyState=3;}
  }
  const obs=createObsControl({WebSocket:Fixture});
  t.after(()=>obs.close());
  const run=(operation,fields)=>obs.execute({operation,...fields});
  await run('connect');
  return {state,sent,obs,run};
}

test('preview is private and a stale Take never switches to another scene',async t=>{
  const {run,state,sent}=await studio(t);
  const staged=await run('studio.preview',{scene:'Break'});
  assert.equal(staged.preview,'Break');
  assert.equal(staged.scene,'Main');
  state.preview='Guests';
  await assert.rejects(run('studio.take',{scene:'Break'}),{status:409});
  assert.equal(state.program,'Main');
  const taken=await run('studio.take',{scene:'Guests'});
  assert.equal(taken.scene,'Guests');
  assert.equal(sent.filter(([op])=>op==='TriggerStudioModeTransition').length,1);
  state.preview=null;
  await assert.rejects(run('studio.preview',{scene:'Main'}),{status:409});
});

test('mute and visibility read current OBS state and reject ambiguous or missing sources',async t=>{
  const {run,state,sent,obs}=await studio(t);
  await run('audio.toggle',{source:'Mic'});
  assert.equal(state.muted,true);
  await run('audio.mute',{source:'Mic'});
  assert.equal(sent.filter(([op])=>op==='SetInputMute').length,1);
  await run('audio.unmute',{source:'Mic'});
  assert.equal(state.muted,false);
  await assert.rejects(run('audio.toggle',{source:'Missing'}),{status:422});
  const camera={scene:'Main',source:'Camera'};
  await run('source.hide',camera);
  assert.equal(state.visible,false);
  assert.deepEqual(sent.find(([op])=>op==='SetSceneItemEnabled')[1],{sceneName:'Main',sceneItemId:8,sceneItemEnabled:false});
  await run('source.toggle',camera);
  assert.equal(state.visible,true);
  state.duplicate=true;
  await assert.rejects(run('source.hide',camera),{status:409});
  assert.equal(state.visible,true);
  await run('disconnect');
  assert.deepEqual(obs.snapshot().inputs,[]);
  assert.deepEqual(obs.snapshot().items,[]);
});

test('media controls validate names and replay capture requires a running buffer',async t=>{
  const {run,state,sent}=await studio(t);
  for(const operation of ['play','pause','restart','stop']){
    await run('media.'+operation,{source:'Clip'});
    assert.deepEqual(sent.filter(([op])=>op==='TriggerMediaInputAction').at(-1)[1],
      {inputName:'Clip',mediaAction:'OBS_WEBSOCKET_MEDIA_INPUT_ACTION_'+operation.toUpperCase()});
  }
  await assert.rejects(run('media.restart',{source:'Missing'}),{status:422});
  await assert.rejects(run('media.delete',{source:'Clip'}),{status:422});
  await run('replay.save');
  state.replay=false;
  await assert.rejects(run('replay.save'),{status:409});
  assert.equal(sent.filter(([op])=>op==='SaveReplayBuffer').length,1);
});
