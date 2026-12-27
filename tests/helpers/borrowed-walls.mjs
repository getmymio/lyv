import assert from 'node:assert/strict';
import {createGameRoom} from '../../src/games/room.mjs';
import {walls,project} from '../../src/games/borrowed-walls.mjs';

export function court(count=1,random=()=>0){
  const s=walls.create({random});
  const player=n=>({key:'seat'+n,label:'rider'+n});
  for(let n=1;n<=count;n++)walls.join(s,player(n),{});
  const at=now=>walls.tick(s,{now});
  function move(n,text,now=s.now){
    at(now);
    const action=walls.parse(s,text);
    assert.ok(action,text);
    const result=walls.act(s,action,{player:player(n)});
    assert.ok(!result.error,text+' from '+n+' at '+now+' '+result.error);
    return result;
  }
  const read=()=>project(s);
  return {s,at,move,read,player,seat:n=>read().seats[n-1],site:id=>read().sites.find(a=>a.id===id)};
}

export function roomTrace(count=1,{anonymous=false,live=false,bot=false,delay=0}={}){
  let now=100000,seq=0;
  const posts=[],entries=[];
  const room=createGameRoom({clock:()=>now,random:()=>0,live,
    post:text=>posts.push({text,t:now-100000}),onAccess:p=>entries.push(p)});
  room.control({action:'start',id:'borrowed-walls',anonymous,bot});
  function at(t){now=100000+t;room.tick();}
  function send(n,text,t=now-100000,extra={}){
    at(t);
    return room.receive({name:'rider'+n,authorId:'private-'+n,provider:live?'twitch':'local',
      channelId:'private-channel',providerId:'receipt-'+(++seq),text,at:now-Math.min(t,delay),...extra});
  }
  for(let n=1;n<=count;n++)send(n,'!join',0);
  return {room,at,send,posts,entries,snapshot:()=>room.snapshot(true),read:()=>room.snapshot(true).scene.walls};
}
