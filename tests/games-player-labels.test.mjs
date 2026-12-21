import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,games} from '../src/games/room.mjs';

function start(id,options={}){
  const room=createGameRoom({clock:()=>1200,random:()=>.4,live:true});
  room.control({action:'start',id,...options});
  const join=(author,name)=>room.receive({at:1200,text:'!join',name,provider:'twitch',
    authorId:'private-user-'+author,channelId:'private-channel',providerId:'private-message-'+author});
  return {join,output:()=>room.snapshot(true)};
}

test('every game exposes distinguishable public names for seats without publishing chat identifiers',()=>{
  for(const id of Object.keys(games)){
    const {join,output}=start(id);
    join(1,'Mountain_Runner_West');
    join(2,'Mountain_Runner_East');
    const view=output();
    assert.deepEqual(view.crew.map(p=>[p.number,p.label]),[[1,'Mountain_Runner_West'],[2,'Mountain_Runner_East']],id);
    assert.doesNotMatch(JSON.stringify(view),/private-|authorId|channelId|providerId/,id);
  }
});

test('anonymous game broadcasts mask names in both the roster and the scene',()=>{
  for(const id of Object.keys(games)){
    const {join,output}=start(id,{anonymous:true});
    join(1,'Secret_Runner');
    join(2,'Secret_Runner');
    const view=output();
    assert.deepEqual(view.crew.map(p=>p.label),['Player 1','Player 2'],id);
    assert.doesNotMatch(JSON.stringify(view),/Secret_Runner|private-/,id);
  }
});

test('nameplates clean formatting, normalize duplicates and keep whole Unicode characters',()=>{
  const {join,output}=start('climber');
  join(1,'<Fie\u0301>\u202e');
  join(2,'FIÉ');
  join(3,'abcdefgh𐐀ijklmnopqrstuvwxyz');
  join(4,'abcdefgh𐐀ijklmnopqrstuvwxyz');
  join(5,'\uFE0F🎇');
  join(6,'Player 7');
  join(7,'🎊');
  assert.deepEqual(output().crew.map(p=>p.label),[
    'Fié','FIÉ#2','abcdefgh𐐀ijklmnopqrstuvwx','abcdefgh𐐀ijklmnopqrstuv#4','Player 5','Player 7#6','Player 7'
  ]);
});
