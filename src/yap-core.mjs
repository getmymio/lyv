import http from 'node:http';
import {WorkspaceError} from './store.mjs';

const root='http://127.0.0.1:8765/api/lyv/';
const controls=['pause','resume','mute','unmute'];
const invalid=()=>new WorkspaceError(502,'Yap! returned an unexpected response. Check the local installation.');
const cancelled=()=>new WorkspaceError(409,'Yap! was disconnected.');

// Yap rejects browser Sec-Fetch headers. Use a direct socket without redirects or a proxy agent.
function localRequest(url,{method,headers,signal,body}){
  return new Promise((resolve,reject)=>{
    const req=http.request(url,{method,headers,signal,agent:false},response=>{
      const chunks=[];
      let size=0;
      response.on('error',reject);
      response.on('data',chunk=>{
        size+=chunk.length;
        if(size>8192){
          reject(invalid());
          response.destroy();
        }else chunks.push(chunk);
      });
      response.on('end',()=>{
        const status=response.statusCode;
        resolve({status,ok:status===200,json:async()=>JSON.parse(Buffer.concat(chunks).toString('utf8'))});
      });
    });
    req.on('error',reject);
    req.end(body);
  });
}

export function createYapCore({request=localRequest}={}){
  let state=null;
  const pending=new Map();
  const status=()=>state?{connected:true,...state}:{connected:false};
  async function run(value){
    const operation=value?.operation;
    if(operation==='status')return status();
    if(operation==='disconnect'){
      state=null;
      for(const controller of pending.values())controller.abort();
      pending.clear();
      return status();
    }
    const assist=operation==='assist';
    if(!assist&&!controls.includes(operation)&&!['connect','refresh'].includes(operation))
      throw new WorkspaceError(422,'Choose a Yap! operation.');
    if(!state&&operation!=='connect')throw new WorkspaceError(409,'Connect Yap! in Live Launchpad first.');
    const group=assist?'assist':'alerts';
    if(pending.has(group))throw new WorkspaceError(409,'Another Yap! request is in progress.');
    if(assist&&(typeof value.prompt!=='string'||!value.prompt.trim()||Array.from(value.prompt).length>600))
      throw new WorkspaceError(422,'Enter a private prompt of up to 600 characters.');

    const controller=new AbortController();
    pending.set(group,controller);
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(assist?32_000:4_000)]);
    try{
      const body=assist?{prompt:value.prompt.trim()}:controls.includes(operation)?{operation}:null;
      const response=await request(root+(assist?'assist':'alerts'),{
        method:body?'POST':'GET',redirect:'error',signal,
        headers:{'X-Lyv-Bridge':'alerts-v1',...(body?{'Content-Type':'application/json'}:{})},
        ...(body?{body:JSON.stringify(body)}:{})
      });
      signal.throwIfAborted();
      if(response.redirected)throw invalid();
      if(!response.ok){
        if(response.status===409)throw new WorkspaceError(409,'Yap! is busy. Try again shortly.');
        if(response.status===503)throw new WorkspaceError(503,assist?'Check the local Heart AI model in Yap!.':'Yap! is unavailable.');
        if(response.status===403)throw new WorkspaceError(403,'Yap! declined this local connection.');
        if(response.status===422)throw new WorkspaceError(422,'Yap! could not process this request.');
        throw invalid();
      }
      const result=await response.json();
      signal.throwIfAborted();
      if(result?.product!=='Yap!')throw invalid();
      if(assist){
        if(typeof result.draft!=='string'||!result.draft.trim()||Array.from(result.draft).length>280)throw invalid();
        // Never put a prompt or a draft in shared session state.
        return {...status(),draft:result.draft.trim()};
      }
      if(typeof result.paused!=='boolean'||typeof result.muted!=='boolean')throw invalid();
      state={paused:result.paused,muted:result.muted};
      return status();
    }catch(error){
      if(controller.signal.aborted)throw cancelled();
      if(signal.aborted||error?.name==='TimeoutError')throw new WorkspaceError(504,'Yap! timed out. Check the app and try again.');
      if(error instanceof WorkspaceError)throw error;
      if(error instanceof SyntaxError)throw invalid();
      throw new WorkspaceError(503,'Open Yap! on this computer and try again.');
    }finally{
      if(pending.get(group)===controller)pending.delete(group);
    }
  }
  return {run};
}
