import test from 'node:test';
import assert from 'node:assert/strict';
import {createGameRoom,publishedGames} from '../src/games/room.mjs';

function fixture(live=true,anonymous=false){
  let now=100000,id=0;
  const access=[],posts=[];
  const room=createGameRoom({clock:()=>now,live,onAccess:a=>access.push(a),post:a=>posts.push(a),lineup:publishedGames});
  room.control({action:'start',id:'boss',anonymous,bot:live});
  const round=room.current().round;
  function send(authorId,text,extras={}){
    room.receive({provider:'twitch',channelId:'channel',authorId,name:'Viewer'+authorId,
      providerId:'event'+(++id),text,at:now,...extras});
  }
  const host=(text,extras)=>send('channel',text,{role:'broadcaster',...extras});
  const read=()=>room.snapshot(true);
  return {send,host,read,access,posts,round,room,show:()=>read().scene.boss,skip:ms=>now+=ms};
}
test('Boss reserves all 99 seats and all credentials for viewers even when a broadcaster issues player commands',()=>{
  const {send,host,show,read,access}=fixture(true,true);
  host('!join');host('!password');host('!link 123456');
  send('mod','!bat low',{role:'moderator',name:'Viewerchannel'});
  send('fake','!stomp',{role:'broadcaster'});
  host('!catch mid',{provider:'youtube'});
  assert.equal(show().guard.pending,null);
  assert.equal(read().players,0);
  for(let i=0;i<100;i++)send('user'+i,'!cannon high hook');
  host('!catch high');
  assert.equal(show().guard.pending.zone,'high');
  assert.equal(read().players,99);
  assert.equal(access.length,99);
  assert.doesNotMatch(JSON.stringify(read()),/Vieweruser|Viewerchannel|authorId|!password|practiceSeats/);
});
test('Boss discards rewinds and held input and locks the broadcast command on launch',()=>{
  const {send,host,skip,show,room}=fixture();
  host('!catch high',{providerId:'guard'});
  send('1','!cannon high hook');
  skip(5000);
  host('!return drop',{providerId:'guard'});
  assert.equal(show().guard.reply,'cannon');
  assert.equal(show().bells.high,1); // The first departure beats the opening windup.
  room.control({action:'pause'});
  skip(10000);
  host('!bat low');send('1','!spawn fuse');
  room.control({action:'resume'});
  host('!return drop',{at:114999});
  skip(14000);
  host('!return drop',{at:115001});
  assert.equal(show().guard.pendingReply,null);
  assert.equal(show().seats[0].body,'hook');
  host('!return drop');
  skip(800);
  host('!return sling',{at:128999});
  skip(2200);
  assert.equal(show().guard.reply,'drop');
});
test('A player panel distinguishes an unclaimed offer from an in-flight team launch',()=>{
  const {room,round,send,skip}=fixture();
  send('1','!join');send('2','!join');
  skip(4400);send('2','!offer');
  const cmds=()=>room.profile(round,'1').choices.map(c=>c.cmd);
  assert.ok(cmds().includes('!fire 2'));
  send('1','!fire 2');
  assert.ok(cmds().includes('!cancel'));
  skip(14000);
  assert.ok(!cmds().includes('!cancel'));
  assert.ok(!cmds().includes('!offer'));
  skip(2000);
  assert.ok(cmds().includes('!offer'));
});

test('Boss practice giant needs a matching non-live round and the same cooldown',()=>{
  for(const live of [true,false]){
    const {room,show,round}=fixture(live);
    const cmd={action:'practiceBoss',cmd:'!stomp'};
    assert.throws(()=>room.control(cmd));
    assert.throws(()=>room.control({...cmd,round:'old'}));
    if(live)assert.throws(()=>room.control({...cmd,round}));
    else{
      room.control({...cmd,round});
      assert.equal(show().guard.pending.mode,'stomp');
      assert.throws(()=>room.control({...cmd,round,cmd:'!return drop'}));
      room.control({action:'pause'});
      assert.throws(()=>room.control({...cmd,round}));
    }
  }
});
test('Boss validates first orders before enrollment and preserves number and damage across reconnect',async()=>{
  const {send,read,skip,room,round,show,posts}=fixture();
  for(const text of ['!offer','!fire 1','!again','!spawn unicorn','!password','!cannon high more words'])send('1',text);
  assert.equal(read().players,0);
  send('1','!cannon mid'); skip(5000);
  assert.equal(show().seats[0].remaining,3);
  send('1','!join');
  send('1','!spawn fuse');
  assert.equal(show().seats[0].body,'rubber');
  assert.equal(show().seats[0].remaining,4);
  skip(1000);send('1','!game leave');
  send('2','!join');send('1','!join');
  assert.equal(room.profile(round,'3').number,1);
  assert.equal(show().seats.find(p=>p.n===1).credit,1);
  send('1','!me');
  assert.equal(read().focus,1);
  assert.ok(room.profile(round,'3').choices.some(c=>c.cmd==='!spawn hook'));
  await Promise.resolve();
  assert.equal(posts.length,1);
  assert.match(posts[0],/!cannon high hook/);
});
