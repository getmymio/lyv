import test from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate as nextTask} from 'node:timers/promises';
import {createTerrain} from '../public/games/terrain.js';

test('a browser with no WebGPU adapter tries WebGL2 without a second rejection',async t=>{
  const attempts=[];
  const globals={
    location:{search:''},
    navigator:{gpu:{async requestAdapter(){attempts.push('webgpu');return null;}}},
    document:{createElement(){
      return {width:300,height:150,style:{},getContext(kind){attempts.push(kind);return null;}};
    }},
  };
  for(const [key,value] of Object.entries(globals)){
    const previous=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{value,configurable:true});
    t.after(()=>{
      if(previous)Object.defineProperty(globalThis,key,previous);
      else delete globalThis[key];
    });
  }
  assert.equal(await createTerrain('farm',false,()=>{}),null);
  // Three's async loop cleanup can reject after the fallback already returned.
  await nextTask();
  assert.deepEqual(attempts,['webgpu','webgl2']);
});
