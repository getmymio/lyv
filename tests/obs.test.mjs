import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {test} from 'node:test';
import {createObsControl} from '../src/obs.mjs';

const digest = value => createHash('sha256').update(value).digest('base64');

test('OBS session authenticates locally, confirms scene and recording changes, and sanitizes state',async () => {
  const records = [];
  const scenes = [{sceneName:'Desk'},{sceneName:'Interview'}];
  let selected = 'Desk';
  let recording = false;
  let paused = false;
  let socket;
  class Fixture extends EventTarget {
    readyState = 1;
    constructor(url,protocol) {
      super();
      socket = this;
      assert.equal(url,'ws://127.0.0.1:4455');
      assert.equal(protocol,'obswebsocket.json');
      queueMicrotask(() => this.sendToClient(0,{rpcVersion:1,authentication:{salt:'salt',challenge:'challenge'}}));
    }
    sendToClient(op,d) { this.dispatchEvent(new MessageEvent('message',{data:JSON.stringify({op,d})})); }
    send(input) {
      const {op,d} = JSON.parse(input);
      if (op === 1) {
        assert.equal(d.authentication,digest(digest('secret'+'salt')+'challenge'));
        queueMicrotask(() => this.sendToClient(2,{negotiatedRpcVersion:1}));
        return;
      }
      records.push(d.requestType);
      let data = {};
      if (d.requestType === 'GetSceneList') data = {currentProgramSceneName:selected,scenes};
      if (d.requestType === 'GetRecordStatus') data = {outputActive:recording,outputPaused:paused};
      if (d.requestType === 'SetCurrentProgramScene') setTimeout(() => { selected = d.requestData.sceneName; },50);
      if (d.requestType === 'StartRecord') recording = true;
      if (d.requestType === 'StopRecord') recording = paused = false;
      if (d.requestType === 'PauseRecord') paused = true;
      if (d.requestType === 'ResumeRecord') paused = false;
      queueMicrotask(() => this.sendToClient(7,{...d,responseData:data,requestStatus:{result:true,code:100}}));
    }
    close() { this.readyState = 3; this.dispatchEvent(new Event('close')); }
  }
  const obs = createObsControl({WebSocket:Fixture});
  try {
    const state = await obs.execute({operation:'connect',password:'secret'});
    assert.equal(state.connected,true);
    assert.doesNotMatch(JSON.stringify(state),/secret/);
    assert.equal((await obs.execute({operation:'scene',scene:'Interview'})).scene,'Interview');
    await assert.rejects(obs.execute({operation:'scene',scene:'Missing'}),{status:422});
    socket.sendToClient(5,{eventType:'SceneNameChanged',eventData:{oldSceneName:'Interview',sceneName:'Guest'}});
    assert.equal(obs.snapshot().scene,'Guest');
    assert.deepEqual(obs.snapshot().scenes,['Desk','Guest']);
    await assert.rejects(obs.execute({operation:'record.pause'}),{status:409});
    assert.equal((await obs.execute({operation:'record.start'})).recording,true);
    assert.equal((await obs.execute({operation:'record.start'})).recording,true);
    assert.equal(records.filter(item => item === 'StartRecord').length,1);
    assert.equal((await obs.execute({operation:'record.pause'})).recordingPaused,true);
    assert.equal((await obs.execute({operation:'record.pause'})).recordingPaused,true);
    assert.equal(records.filter(item => item === 'PauseRecord').length,1);
    assert.equal((await obs.execute({operation:'record.resume'})).recordingPaused,false);
    socket.sendToClient(5,{eventType:'RecordStateChanged',eventData:{outputActive:true,outputState:'OBS_WEBSOCKET_OUTPUT_PAUSED'}});
    assert.equal(obs.snapshot().recordingPaused,true);
    assert.equal((await obs.execute({operation:'record.stop'})).recording,false);
    assert.equal((await obs.execute({operation:'disconnect'})).connected,false);
  } finally { obs.close(); }
});
