import test from 'node:test';
import assert from 'node:assert/strict';
import {roomTrace} from './helpers/borrowed-walls.mjs';
import {broadcastScene} from '../public/games/stage.js';
import {layoutWalls} from '../public/games/borrowed-walls-layout.js';
import {drawHud} from '../public/games/borrowed-walls-hud.js';

function labels(r,tall=false){
  const v=r.snapshot(),{walls:w}=broadcastScene(v,tall);
  const map=layoutWalls(w,tall?1080:1920,tall?1920:1080);
  const words=[];
  const c={save(){},restore(){},beginPath(){},closePath(){},moveTo(){},lineTo(){},
    translate(){},fillRect(){},stroke(){},fill(){},fillText(value,x,y,width){
      assert.ok(y>0&&y<map.height&&x-width/2>=0&&x+width/2<=map.width);
      words.push(value);
    }};
  drawHud(c,map,w,w.t,v.phase);
  return words.join(' ');
}

test('joining, paying for influence and exposing the books are visible on both streams',()=>{
  const r=roomTrace(0);
  for(const tall of [false,true])assert.match(labels(r,tall),/The Empty Saddle/);
  r.send(1,'!join');
  r.send(2,'!join');
  r.send(1,'!bribe',5000);
  for(const tall of [false,true]){
    const words=labels(r,tall);
    assert.match(words,/1 paid/);
    assert.match(words,/Hart 6/);
    assert.match(words,/Dusk in 37s/);
    assert.match(words,/Market Fair/);
  }
  r.send(2,'!ride keep',6000);
  r.send(2,'!expose',12000);
  for(const tall of [false,true])assert.match(labels(r,tall),/Exposed/);
});

test('locator uses the public roster and expires while the council timer remains visible',()=>{
  for(const anonymous of [true,false]){
    const r=roomTrace(20,{anonymous});
    r.send(16,'!me',9000);
    for(const tall of [false,true]){
      const scene=broadcastScene(r.snapshot(),tall);
      const label=anonymous?'Player 16':'rider16';
      assert.equal(scene.walls.locator.label,label);
      assert.equal(scene.walls.seats[15].label,label);
      assert.doesNotMatch(JSON.stringify(scene),/receipt-|private-|authorId|providerId/);
      if(anonymous)assert.doesNotMatch(JSON.stringify(scene),/rider\d+/);
      assert.match(labels(r,tall),/Dusk in 33s/);
      assert.ok(labels(r,tall).includes(label));
    }
    r.at(15000);
    assert.equal(r.read().locator,null);
    assert.doesNotMatch(labels(r),/rider16|Player 16/);
  }
});

test('the dusk recap yields to the next decree and completed councils close input',()=>{
  const r=roomTrace(1);
  r.send(1,'!ride ford',5000);
  r.at(42000);
  assert.match(labels(r),/Hart wins the crown/);
  r.at(47000);
  assert.ok(labels(r,true).includes(r.read().card.title));
  r.at(210000);
  const {round,key}=r.entries[0];
  assert.deepEqual(r.room.profile(round,key).choices,[]);
  for(const tall of [false,true]){
    assert.match(labels(r,tall),/Final council/);
    assert.doesNotMatch(labels(r,tall),/!join|!ride|!bribe/);
  }
});

test('a host closing the council stops its clock without declaring a victor',()=>{
  const r=roomTrace(20);
  r.send(1,'!me',13000);
  r.room.control({action:'finish'});
  r.at(210000);
  assert.equal(r.read().t,13000);
  assert.equal(r.read().ending,'closed');
  assert.equal(r.read().locator,null);
  assert.deepEqual(r.read().commands,[]);
  assert.match(labels(r),/host/i);
});
