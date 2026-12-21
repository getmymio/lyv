import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createGameRoom,games} from '../src/games/room.mjs';
import {gameCue,gameSound} from '../public/games/game-sounds.js';
import {createGameAudio} from '../public/games/game-audio.js';
const titles=['farm','rift','climber','village','estate','dungeon'];

test('Each scene has a distinct reproducible sound and varied takes at the browser sample rate',()=>{
  const fingerprints=new Set();
  for(const id of titles){
    const take=gameSound(id,'move');
    assert.ok(take instanceof Float32Array);
    assert.deepEqual(take,gameSound(id,'move',0,48000));
    assert.notDeepEqual(take,gameSound(id,'move',1));
    fingerprints.add(take.slice(1,6).join());
    for(const cue of ['start','join','move','reward','danger','win','loss']){
      const sound=gameSound(id,cue,3,44100);
      assert.ok(sound.length>3000 && sound.length<70000);
      let peak=0;
      for(const sample of sound) peak=Math.max(peak,Math.abs(sample));
      assert.ok(peak>0.025 && peak<=0.6,id+' '+cue+' peak '+peak);
      assert.ok(Math.abs(sound.at(-1))<0.001);
    }
  }
  assert.equal(fingerprints.size,titles.length);
  assert.equal(gameSound('farm',null).length,0);
  assert.equal(gameSound('tavern','move').length,0);
});

test('Effects follow gameplay events once, ignoring SSE refresh, pause, settings and manual close',()=>{
  for(const id of titles){
    const room=createGameRoom({clock:()=>1000,random:()=>0.42});
    room.control({action:'start',id});
    const start=room.snapshot(true);
    assert.equal(gameCue(null,start),'start');
    assert.equal(gameCue(start,{...start,revision:50}),null);
    assert.equal(gameCue(start,{...start,phase:'ended'}),null);
    assert.equal(gameCue(start,{...start,phase:'ended',end:'won'}),'win');
    assert.equal(gameCue(start,{...start,phase:'ended',end:'lost'}),'loss');
    assert.equal(gameCue(start,{...start,players:2}),'join');
    assert.equal(gameCue(start,{...start,turn:1}),'move');
    assert.equal(gameCue(start,{...start,votes:2}),'move');
    const paused={...start,phase:'paused'};
    assert.equal(gameCue(start,paused),null);
    assert.equal(gameCue(paused,start),null);
  }
  const change=(id,a,b)=>gameCue({id,phase:'open',scene:a},{id,phase:'open',scene:b});
  assert.equal(change('village',{storm:false},{storm:true}),'danger');
  assert.equal(change('farm',{output:3},{output:4}),'reward');
  assert.equal(change('rift',{kills:[1,0]},{kills:[1,1]}),'reward');
  assert.equal(change('climber',{cut:0},{cut:2}),'danger');
  assert.equal(change('dungeon',{floor:1},{floor:2}),'reward');
  assert.equal(change('estate',{seats:[{delta:0}]},{seats:[{delta:10}]}),'reward');
});

test('Rehearsal chat generates join and action cues in the six selected games',()=>{
  for(const id of titles){
    let now=1000;
    const room=createGameRoom({clock:()=>now,random:()=>.42});
    room.control({action:'start',id,pace:'manual'});
    const start=room.snapshot(true);
    room.control({action:'crowd',turn:start.turn});
    const joined=room.snapshot(true);
    assert.equal(gameCue(start,joined),'join',id);
    now+=1000;
    room.control({action:'crowd',turn:joined.turn});
    const played=room.snapshot(true);
    assert.ok(['move','reward','danger'].includes(gameCue(joined,played)),id);
    assert.equal(gameCue(played,room.snapshot(true)),null,id);
  }
});

test('Remaining games keep their existing snapshots and do not make sound',()=>{
  const room=createGameRoom();
  for(const id of Object.keys(games).filter(id=>!titles.includes(id))){
    assert.equal('mix' in room.snapshot().preview[id],false);
    assert.equal(gameCue(null,{id,phase:'open'}),null);
    room.control({action:'start',id});
    assert.equal('mix' in room.snapshot(true),false);
    assert.throws(()=>room.control({action:'mix',round:room.current().round,mix:{music:30,effects:45,output:'desk'}}));
    room.control({action:'finish'});
    room.control({action:'clear'});
  }
});

test('Older saves retain levels and output. Music selection follows a round through restarts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'lyv-song-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'rehearsal.json');
  const mix={music:27,effects:76,output:'desk'};
  writeFileSync(file,JSON.stringify({version:1,entries:{farm:{mix,plays:2,wins:1,best:7,legacy:{}}}}));
  const room=createGameRoom({file});
  const view=room.snapshot().preview;
  assert.deepEqual(view.farm.mix,{...mix,song:1,songs:[1,2,3],track:true});
  for(const song of [0,-1,1.5,4,'2',null]){
    assert.throws(()=>room.control({action:'start',id:'farm',mix:{...mix,song}}),{status:422});
  }
  room.control({action:'start',id:'farm',mix:{...mix,song:2}});
  assert.deepEqual(room.snapshot(true).mix,{...mix,song:2,track:true});
  const round=room.current().round;
  room.control({action:'mix',round,mix:{...mix,song:3}});
  assert.equal(room.snapshot(true).mix.song,3);
  room.control({action:'mix',round,mix:{...mix,music:50}});
  assert.equal(room.snapshot(true).mix.song,3,'Older control desks only update levels and routing');
  const restored=createGameRoom({file}).snapshot();
  assert.deepEqual(restored.preview.farm.mix,{...mix,music:50,song:3,songs:[1,2,3],track:true});
  assert.equal(restored.records.farm,1);
  assert.equal(restored.preview.village.mix.song,1);
});

test('Game mix is host-controlled, independent per game and saved through restarts',t=>{
  const dir=mkdtempSync(join(tmpdir(),'lyv-mix-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'rehearsal.json'), room=createGameRoom({file});
  const mix={music:0,effects:94,output:'portrait'};
  for(const id of titles){
    const {track,songs,...base}=room.snapshot().preview[id].mix;
    assert.equal(track,true);
    assert.ok(songs.includes(base.song),'The selected song must exist on disk for '+id);
    assert.deepEqual(base,{music:45,effects:65,output:'landscape',song:1});
  }
  const start={action:'start',id:'farm'};
  for(const invalid of [null,{}, {...mix,music:'4'}, {...mix,effects:101}, {...mix,music:-1}, {...mix,output:'other'}])
    assert.throws(()=>room.control({...start,mix:invalid}),{status:422});
  room.control({...start,mix});
  const {round,revision}=room.snapshot();
  assert.deepEqual(room.snapshot(true).mix,{...mix,track:true,song:1});
  const update={action:'mix',round,mix:{music:100,effects:0,output:'desk'}};
  assert.throws(()=>room.control({...update,round:null}));
  assert.throws(()=>room.control({...update,round:'stale'}));
  assert.throws(()=>room.control({...update,mix:{...mix,effects:1.5}}),{status:422});
  room.control(update);
  assert.ok(room.snapshot(true).revision>revision);
  room.control({action:'finish'});
  room.control({action:'clear'});
  const restored=createGameRoom({file}).snapshot().preview;
  assert.deepEqual(restored.farm.mix,{...update.mix,track:true,song:1,songs:[1,2,3]});
  assert.equal(restored.village.mix.output,'landscape');
});

function mixer(t){
  const sources=[],contexts=[],loads=[];
  class Audio{
    state='running'; sampleRate=48000; currentTime=0; destination={};
    constructor(){contexts.push(this);}
    createGain(){
      return {gain:{value:1,setTargetAtTime(x){this.value=x;},setValueAtTime(x){this.value=x;},cancelScheduledValues(){}},
        connect(out){this.out=out;},disconnect(){}};
    }
    createBuffer(){return {copyToChannel(){}};}
    async decodeAudioData(){return {};}
    createBufferSource(){
      const source={connect(out){this.bus=out;},start(){sources.push(this);},stop(at){this.stopped=true;this.stopAt=at;},disconnect(){}};
      return source;
    }
    async close(){this.state='closed';}
    async suspend(){this.state='suspended';}
    async resume(){this.state='running';}
  }
  const fetchTrack=url=>new Promise(resolve=>loads.push({url,finish:()=>resolve({ok:true,arrayBuffer:async()=>new ArrayBuffer(2)})}));
  const desk=createGameAudio({Audio,fetchTrack}),wide=createGameAudio({Audio,fetchTrack}),tall=createGameAudio({Audio,fetchTrack});
  t.after(()=>{desk.stop();wide.stop();tall.stop();});
  const view={id:'farm',scene:{},turn:0,phase:'open',mix:{output:'landscape',music:60,effects:40,track:true}};
  const render=v=>{desk.update(v,'desk');wide.update(v,'landscape');tall.update(v,'portrait');};
  const flush=()=>new Promise(resolve=>setImmediate(resolve));
  return {sources,contexts,loads,render,flush,view};
}

test('Changing songs discards slow decodes, crossfades once, and keeps pause and mute silent',async t=>{
  const {sources,contexts,loads,render,flush,view}=mixer(t);
  const pick=(song,music=70,phase='open')=>render({...view,phase,mix:{...view.mix,song,music}});
  const loops=()=>sources.filter(s=>s.loop);
  pick(1);
  loads[0].finish();
  await flush();
  const original=loops()[0];
  pick(2);
  pick(3);
  pick(3,65);
  assert.deepEqual(loads.map(l=>l.url),['/games/music/farm.ogg','/games/music/farm-2.ogg','/games/music/farm-3.ogg']);
  assert.ok(!original.stopped,'existing track continues until the replacement is ready');
  loads[2].finish();loads[1].finish();
  await flush();
  assert.equal(loops().length,2);
  assert.ok(original.stopped);
  assert.ok(original.stopAt>contexts[0].currentTime,'old track fades before disconnecting');
  pick(2);
  pick(2,0);
  loads[3].finish();
  await flush();
  assert.equal(loops().length,2,'pending download cannot start during mute');
  pick(2);
  pick(2,70,'paused');
  loads[4].finish();
  await flush();
  assert.equal(loops().length,2,'pending download cannot start during pause');
  pick(2);
  loads[5].finish();
  await flush();
  assert.equal(loops().length,3);
  assert.equal(contexts.length,1,'changing music leaves effects on the same audio device');
  render({...view,phase:'idle'});
  assert.ok(loops().every(source=>source.stopped));
});

test('Only the selected output plays, with separate gains, pause, stop and stale-load cleanup',async t=>{
  const {sources,contexts,loads,render,flush,view}=mixer(t);
  render(view);
  assert.equal(contexts.length,1);
  assert.equal(loads.length,1);
  assert.equal(loads[0].url,'/games/music/farm.ogg');
  const next={...view,mix:{...view.mix,output:'portrait'}};
  render(next);
  assert.equal(contexts[0].state,'closed');
  loads[0].finish(); loads[1].finish();
  await flush();
  const music=sources.filter(s=>s.loop);
  assert.equal(music.length,1,'stale decode cannot start a second track');
  const muted={...next,mix:{...next.mix,music:0}};
  render(muted);
  assert.equal(music[0].bus.out.gain.value,0);
  const ctx=contexts.at(-1);
  ctx.currentTime=2;
  render({...muted,turn:1});
  const fx=sources.at(-1);
  assert.ok(!fx.loop&&fx.bus.gain.value>0);
  render({...next,turn:1,mix:{...next.mix,effects:0}});
  assert.equal(fx.bus.gain.value,0);
  assert.ok(music[0].bus.out.gain.value>0);
  ctx.currentTime=4;
  const count=sources.length;
  for(let turn=2;turn<=20;turn++)render({...next,turn});
  assert.equal(sources.length,count+1,'one sound per burst');
  render({...next,phase:'paused'});
  assert.equal(ctx.state,'suspended');
  render(next);
  assert.equal(ctx.state,'running');
  render({...next,mix:{...next.mix,output:'off'}});
  assert.equal(ctx.state,'closed');
  assert.ok(music[0].stopped);
  const dry={...view,mix:{...view.mix,track:false}};
  render(dry);
  assert.equal(loads.length,2,'effects play even without a soundtrack');
  render({...dry,phase:'ended',end:'won'});
  const stinger=sources.at(-1);
  assert.ok(!stinger.loop);
  render({...dry,phase:'ended',end:'won'});
  assert.equal(sources.at(-1),stinger,'victory plays once');
  stinger.onended();
  assert.equal(contexts.at(-1).state,'closed');
});
