import assert from 'node:assert/strict';
import {createGameRoom} from '../../src/games/room.mjs';
import {issue,parseOrder} from '../../src/games/borrowed-walls-orders.mjs';
import {open,claim,advance} from '../../src/games/borrowed-walls-time.mjs';

export function village(count=1){
  const s=open({random:()=>0});
  for(let n=1;n<=count;n++)assert.equal(claim(s,String(n),0).n,n);
  return s;
}

export function secondAssault(send){
  for(const n of [1,4,8,11,17])send(n,'!make bread',6000);
  for(const n of [2,5,14])send(n,'!watch G1',21000);
  for(const n of [7,10,13])send(n,'!watch B1',21000);
  for(let n=1;n<=12;n++)send(n,n<=5?'!watch G2':'!watch M2',96000);
}

export function trace(count=1,step=Infinity){
  const s=village(count);
  function at(t){
    for(let next=s.t+step;next<t&&!s.ending;next+=step){
      const result=advance(s,next);
      if(result?.end)return result;
    }
    return advance(s,t);
  }
  function send(n,text,t=s.t){
    at(t);
    const result=issue(s,n,parseOrder(text));
    assert.ok(!result.error,text+' from '+n+' at '+t+' '+result.error);
    return result;
  }
  return {s,at,send,house:n=>s.seats.get(n)};
}

export function roomTrace(count=20,{anonymous=false,live=false,bot=false,delay=0,pace='normal'}={}){
  let now=100000,seq=0;
  const posts=[],entries=[];
  const room=createGameRoom({clock:()=>now,random:()=>0,live,
    post:text=>posts.push({text,t:now-100000}),onAccess:p=>entries.push(p)});
  room.control({action:'start',id:'borrowed-walls',anonymous,pace,bot});
  function at(t){now=100000+t;room.tick();}
  function send(n,text,t=now-100000,extra={}){
    at(t);
    return room.receive({name:'Cottager'+n,authorId:'private-'+n,provider:live?'twitch':'local',
      channelId:'private-channel',providerId:'receipt-'+(++seq),text,at:now-Math.min(t,delay),...extra});
  }
  for(let n=1;n<=count;n++)send(n,'!join',Math.min(3800,(n-1)*200));
  return {room,at,send,posts,entries,snapshot:()=>room.snapshot(true)};
}

export function secondBell(options){
  const r=roomTrace(20,options);
  secondAssault(r.send);
  r.at(105000);
  return r;
}
