import test from 'node:test';
import assert from 'node:assert/strict';
import {games,createGameRoom} from '../src/games/room.mjs';
import {artStyle,broadcastScene,catalogue,illustration,packs} from '../public/games/stage.js';
import {cues} from '../public/games/effects.js';
import {createGameRoom as classicRoom} from './classic-games.mjs';
import {existsSync} from 'node:fs';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';

test('the game library and OBS include every playable room',()=>{
  const all=Object.keys(games).sort();
  assert.deepEqual(Object.keys(catalogue).sort(),all);
  const added=Object.values(packs).flatMap(p=>Object.keys(p));
  assert.equal(new Set(added).size,24);
  assert.deepEqual([...new Set(added.map(artStyle))].sort(),[1,3,4,5]);
  const room=createGameRoom({random:()=>.36});
  for(const [id,value] of Object.entries(room.snapshot().preview)){
    const card=illustration(id);
    assert.ok(card.includes('src="/games/cards/'+id+'.webp"'),id);
    assert.ok(existsSync(new URL('../public/games/cards/'+id+'.webp',import.meta.url)),id);
    assert.doesNotMatch(card,/undefined|NaN/,id);
    assert.ok(value.choices.length&&value.choices.length<=7,id);
  }
});

for(const id of Object.keys(games)){
  test(id+' · the first live order, read-only profile and dual-stream scene agree',()=>{
    let access,now=45000;
    const room=createGameRoom({clock:()=>now,random:()=>.42,live:true,onAccess:a=>{access=a;}});
    const input=(text,name)=>room.receive({text,name,provider:'twitch',channelId:'private-channel',authorId:'private-author',at:now});
    room.control({action:'start',id,visible:true,anonymous:true,pace:'manual'});
    input('!join','Rosa');
    now+=2000;
    let v=room.snapshot(true);
    const move=v.choices[0].cmd;
    assert.equal(input(move,'Rosa'),true,id+' '+move);
    if(v.seconds){
      assert.equal(room.snapshot(true).votes,1);
      // Only the shared auto-battler draft shows votes on air.
      assert.equal(v.individual,id!=='battler');
      assert.deepEqual(room.snapshot(true).counts,id==='battler'?[{cmd:move,n:1}]:[]);
      room.control({action:'resolve'});
    }
    now+=10000;
    v=room.snapshot(true);
    assert.equal(v.turn,1,move);
    assert.equal(v.crew.length,1);
    assert.ok(v.crew[0].role);
    const panel=room.profile(access.round,access.key);
    assert.equal(panel.score,v.crew[0].score);
    assert.equal(panel.turn,v.turn);
    assert.ok(panel.personal.length>=2&&panel.shared.length>=3);
    assert.doesNotMatch(JSON.stringify([v,panel]),/private-channel|private-author|Rosa|NaN|undefined/);
    assert.doesNotMatch(illustration(id,v.scene),/NaN|undefined|private-author|Rosa/);
    for(const portrait of [false,true]){
      const plan=design(scenes[id],broadcastScene(v,portrait));
      assert.doesNotMatch(names(plan)+flat(plan,true),/NaN|undefined|private-author|Rosa/);
      assert.ok(plan.units.every(({x,y})=>Number.isFinite(x)&&Number.isFinite(y)));
    }
    room.control({action:'visibility',visible:false});
    assert.equal(room.snapshot(true).phase,'idle');
    assert.ok(room.profile(access.round,access.key));
    input('!game leave','Rosa');
    assert.equal(room.profile(access.round,access.key),null);
  });

  if(!catalogue[id][4]) continue;
  test(id+' ? classic effects anchor to finite coordinates',()=>{
    let now=1000;
    const room=classicRoom({clock:()=>now,random:()=>.42});
    room.control({action:'start',id,pace:'manual'});
    const v=room.snapshot();
    room.receive({at:now,text:v.choices[0].cmd,name:'Rose',platform:'local'});
    if(v.seconds) room.control({action:'resolve'});
    now+=10000;
    const result=room.snapshot(true);
    assert.equal(result.turn,1);
    assert.ok(cues(result).every(([,x,y])=>Number.isFinite(x)&&Number.isFinite(y)));
  });
}
