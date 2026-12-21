import {gameCue,gameSound,hasGameAudio,songFile} from './game-sounds.js';

const gain=value=>(value/100)**2;
function fade(param,level,now){
  param.cancelScheduledValues(now);
  param.setTargetAtTime(gain(level),now,.012);
  if(!level)param.setValueAtTime(0,now+.08);
}

// Each OBS source receives the same snapshot. Only the designated one opens an audio device.
export function createGameAudio({Audio=globalThis.AudioContext,fetchTrack=globalThis.fetch}={}){
  let ctx,music,effects,duck,track,loading,previous,paused=false,variant=0,nextCue=0;
  const voices=new Set(),loops=new Set();
  function unlock(){
    if(ctx?.state==='suspended'&&!paused)void ctx.resume().catch(()=>{});
  }
  function open(mix){
    ctx=new Audio();
    music=ctx.createGain(); effects=ctx.createGain(); duck=ctx.createGain();
    music.gain.value=gain(mix.music);
    effects.gain.value=gain(mix.effects);
    const output=ctx.createGain();
    output.gain.value=.7;
    output.connect(ctx.destination);
    effects.connect(output);
    music.connect(duck);
    duck.connect(output);
    windowEvents('addEventListener');
    unlock();
  }
  function windowEvents(method){
    for(const event of ['pointerdown','keydown'])globalThis[method]?.(event,unlock);
  }
  function cancelLoad(){
    loading?.request.abort();
    loading=null;
  }
  function release(loop){
    loops.delete(loop);
    loop.source.disconnect();
    loop.volume.disconnect();
  }
  async function loop(id,song){
    const device=ctx, request=new AbortController();
    loading={song,request};
    try{
      const res=await fetchTrack('/games/music/'+songFile(id,song),{signal:request.signal});
      if(!res.ok)throw Error('Music file unavailable');
      const bytes=await res.arrayBuffer();
      if(device!==ctx||request.signal.aborted)return;
      const buffer=await device.decodeAudioData(bytes);
      if(device!==ctx||request.signal.aborted)return;
      const source=device.createBufferSource(),volume=device.createGain();
      const next={song,source,volume},now=device.currentTime;
      source.buffer=buffer;
      source.loop=true;
      source.connect(volume);
      volume.connect(music);
      source.onended=()=>release(next);
      // Keep the previous song playing until the new buffer is ready. Opposite
      // gain curves keep their combined level stable through rapid selections.
      volume.gain.value=0;
      volume.gain.setTargetAtTime(1,now,.075);
      source.start(now);
      loops.add(next);
      if(track){
        track.volume.gain.setTargetAtTime(0,now,.075);
        track.source.stop(now+.45);
      }
      track=next;
      loading=null;
    }catch(error){
      // Leave this request marked until the selection changes or the host
      // unmutes to retry. A failed decode must not cause a fetch on every tick.
      if(!request.signal.aborted)console.warn('Game music unavailable',id,song,error);
    }
  }
  function stopTrack(){
    cancelLoad();
    for(const playing of loops){
      playing.source.onended=null;
      playing.source.stop();
      release(playing);
    }
    track=null;
  }
  function silence(){
    for(const source of voices){source.onended=null;source.stop();source.disconnect();}
    voices.clear();
  }
  function stop(){
    previous=null;
    if(!ctx)return;
    windowEvents('removeEventListener');
    stopTrack();
    silence();
    void ctx.close().catch(()=>{});
    ctx=null; paused=false; nextCue=0;
  }
  function play(id,cue){
    const now=ctx.currentTime, ending=cue==='win'||cue==='loss';
    if(!ending&&(now<nextCue||voices.size>=3))return;
    nextCue=now+(cue==='move' ? .13 : .35);
    if(cue==='danger'||cue==='reward'){
      duck.gain.cancelScheduledValues(now);
      duck.gain.setTargetAtTime(.56,now,.025);
      duck.gain.setTargetAtTime(1,now+.3,.16);
    }
    const pcm=gameSound(id,cue,variant++,ctx.sampleRate);
    const buffer=ctx.createBuffer(1,pcm.length,ctx.sampleRate);
    buffer.copyToChannel(pcm,0);
    const source=ctx.createBufferSource();
    source.buffer=buffer;
    source.connect(effects);
    voices.add(source);
    source.onended=()=>{
      source.disconnect();
      voices.delete(source);
      if(ending)stop();
    };
    source.start();
  }
  function update(v,output){
    const mix=v?.mix;
    if(!Audio||!hasGameAudio(v?.id)||!mix||mix.output!==output||mix.output==='off'||v.phase==='idle')return stop();
    if(previous?.id!==v.id||(previous?.phase==='ended'&&v.phase==='open'))stop();
    const cue=gameCue(previous,v), before=previous;
    previous=v;
    if(v.phase==='ended'){
      if(before?.phase==='ended')return;
      if(!cue||!ctx||!mix.effects||ctx.state!=='running')return stop();
      stopTrack();
      silence();
      return play(v.id,cue);
    }
    const song=mix.song??1, audible=mix.track&&mix.music&&v.phase!=='paused';
    if(loading&&(!audible||loading.song!==song))cancelLoad();
    if(track&&(!mix.track||(!audible&&track.song!==song)))stopTrack();
    if(v.phase==='paused'){
      if(ctx&&!paused){paused=true;silence();void ctx.suspend().catch(()=>{});}
      return;
    }
    if(!ctx){
      if(!mix.effects&&(!mix.music||!mix.track))return;
      try{open(mix);}catch{return stop();}
    }
    if(paused||mix.music!==before?.mix.music)fade(music.gain,mix.music,ctx.currentTime);
    if(paused||mix.effects!==before?.mix.effects)fade(effects.gain,mix.effects,ctx.currentTime);
    if(paused){paused=false;unlock();}
    if(audible&&track?.song!==song&&!loading)void loop(v.id,song);
    if(mix.effects&&cue&&ctx.state==='running')play(v.id,cue);
  }
  return {update,stop};
}
