import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from '../src/games/room.mjs';
import {design,flat,names} from '../public/games/atlas.js';
import {scenes} from '../public/games/production.js';
import {broadcastScene} from '../public/games/stage.js';
import {identity,fitName,plateArt} from '../public/games/nameplates.js';

function lobby(id,count,anonymous=false){
  const room=createGameRoom({live:true,clock:()=>2400,random:()=>.33});
  room.control({action:'start',id,anonymous});
  for(let i=1;i<=count;i++)room.receive({
    name:'Fox'+i,text:'!join',provider:'twitch',channelId:'private-channel',authorId:'account-'+i,at:2400
  });
  return room.snapshot(true);
}

test('every 20-person broadcast pairs visible names with the correct seat in both orientations',()=>{
  for(const id of Object.keys(games)){
    const v=lobby(id,20);
    // Roster order changes as chat messages arrive.
    v.crew.reverse();
    for(const tall of [false,true]){
      const plan=design(scenes[id],broadcastScene(v,tall));
      const markup=names(plan);
      assert.equal((markup.match(/data-nameplate=/g)||[]).length,20,id);
      assert.equal((markup.match(/data-username=/g)||[]).length,20,id);
      for(const {number,label} of v.crew){
        const start=markup.indexOf(`data-nameplate="${number}"`);
        assert.notEqual(start,-1,id+' #'+number);
        const badge=markup.slice(start,markup.indexOf('</g>',start));
        assert.ok(badge.includes(`aria-label="#${number} ${label}"`),id+' '+label);
        assert.ok(badge.includes('>Fox'),id+' '+label);
      }
      assert.doesNotMatch(markup,/private-channel|account-|NaN|undefined|Infinity/);
    }
  }
});

test('hidden names stay hidden on actors and reserves including SVG fallback',()=>{
  for(const id of ['rift','aram','doom','dungeon','climber','farm','tower','lastshop','seal','cork','aisle','wagons','boss','millwater','borrowed-walls','ferry-hungry']){
    const plan=design(scenes[id],broadcastScene(lobby(id,20,true)));
    const markup=flat(plan);
    assert.equal((markup.match(/data-nameplate=/g)||[]).length,20,id);
    assert.doesNotMatch(markup,/data-username|Fox\d|account-/);
  }
});

test('plates preserve full readable labels, escape markup and fit international usernames',()=>{
  for(const label of ['Team_Copper_Forest_2026','長い名前です太陽の森','𐐀𐐀𐐀𐐀𐐀𐐀','E\u0301cho_7']){
    const box=fitName(identity(27,{label}),13,67);
    assert.ok(box.b<=67);
    assert.ok(box.text&&label.startsWith(box.text.replace(/…$/,'')));
    assert.doesNotMatch(box.text,/\p{Surrogate}/u);
    assert.ok(plateArt(box,0,0,'#fff').includes('aria-label="#27 '+label+'"'));
  }
  const escaped=plateArt(fitName(identity(2,{label:'"><svg onload="x">&'}),12,200),0,0,'#fff');
  assert.doesNotMatch(escaped,/<svg|onload="x"/);
  assert.match(escaped,/&lt;svg/);
});

test('99 long player names stay above the Farm and Dungeon command rows',()=>{
  for(const id of ['farm','dungeon']){
    const v=lobby(id,99);
    for(const p of v.crew)p.label='MountainRiverCaptain'+p.number;
    for(const tall of [false,true]){
      const plan=design(scenes[id],broadcastScene(v,tall)),markup=names(plan);
      const labels=[...markup.matchAll(/data-nameplate="\d+" transform="translate\([\d.]+ ([\d.]+)\)"[^>]+font-size="([\d.]+)"/g)];
      assert.equal(labels.length,99,id);
      assert.equal((markup.match(/data-username=/g)||[]).length,99,id);
      const bottom=plan.h-(tall?(id==='dungeon'?73:44):32);
      for(const [,y,font] of labels)assert.ok(Number(y)+Math.ceil(font*1.44)/2<=bottom,id+' label overlaps commands');
    }
  }
});

test('crowded climbing nameplates have an individual tap target that follows each climber',()=>{
  const v=lobby('climber',50);
  for(const tall of [false,true]){
    const markup=names(design(scenes.climber,broadcastScene(v,tall)));
    assert.equal((markup.match(/data-plate=/g)||[]).length,50);
    assert.equal((markup.match(/data-nameplate=/g)||[]).length,50);
    assert.equal((markup.match(/data-body=/g)||[]).length,50);
    assert.equal((markup.match(/data-vital=/g)||[]).length,50);
    assert.doesNotMatch(markup,/NaN|undefined|Infinity/);
  }
});
