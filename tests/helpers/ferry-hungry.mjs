import {createGameRoom} from '../../src/games/room.mjs';

// Every test owns a fresh in-memory room and record book. Even in provider
// mode all input, outgoing posts, identities and time come from this fixture.
export function roomTrace(count=20,{anonymous=false,live=false,bot=false,delay=0,pace='normal',visible=true,step=Infinity}={}){
  const base=100000,posts=[],entries=[];
  let t=0,serial=0;
  const room=createGameRoom({clock:()=>base+t,random:()=>0,live,
    post:text=>posts.push({text,t}),onAccess:p=>entries.push(p)});
  room.control({action:'start',id:'ferry-hungry',anonymous,pace,bot,visible});
  function at(ms){
    if(ms<t||step<=0)throw Error('The rehearsal clock must advance.');
    while(t+step<ms){t+=step;room.tick();}
    t=ms;
    room.tick();
  }
  function send(n,text,ms=t,extra={}){
    at(ms);
    return room.receive({name:'Cook'+n,authorId:'private-'+n,provider:live?'twitch':'local',
      channelId:'private-channel',providerId:'receipt-'+(++serial),text,at:base+Math.max(0,t-delay),...extra});
  }
  for(let n=1;n<=count;n++)send(n,'!join');
  return {room,at,send,posts,entries,snapshot:()=>room.snapshot(true)};
}

// The twenty-cook study uses nine paired breakfasts and eight individual
// dishes. All 35 passengers are earned in the room before 17 sees the choice.
export function rescueTrace(count=20,{at=68000,miss=false,...options}={}){
  if(count<17)return serviceTrace(count,{...options,at,strategy:'pantry'});
  const r=roomTrace(count,options);
  function send(n,text,t){if(t<=at)r.send(n,text,t);}
  const paired=Math.min(count-count%2,18);
  for(let n=1;n<=count;n++)send(n,n%2?'!cook egg':'!cook rice',13000);
  for(let n=1;n<=paired;n+=2)send(n,'!pass '+(n+1),34000);
  for(let n=paired+1;n<=count;n++)send(n,'!finish',34000);
  for(let n=1;n<=6;n++)send(n,'!cook egg',42000);
  for(let n=1;n<=6;n++)send(n,'!finish rice',45000);
  send(8,'!cook rice',52000);
  send(12,'!rush noodles',52000);
  send(17,'!cook egg',60000);
  send(17,'!pass 12',miss?86001:81000);
  r.at(at);
  return r.snapshot();
}

// Each decision observes one public frame, then spends five seconds on
// video, three on typing and five in transit. Partners agree on numbered
// neighbours. An unmatched stove always uses its own pantry.
export function serviceTrace(count=20,{at=330000,strategy='mixed',cycles=2,...options}={}){
  const r=roomTrace(count,{live:true,delay:5000,...options});
  const pair=n=>n%2===1?n+1:n-1;
  const paired=n=>strategy!=='pantry'&&pair(n)<=count&&(strategy==='paired'||Math.ceil(n/2)%2===1);
  function decide(t,cook){
    if(t+13000>at)return;
    r.at(t);
    const frame=r.snapshot().scene.ferry;
    for(const seat of frame.seats){
      const partner=frame.seats[pair(seat.n)-1];
      let text;
      if(cook){
        const ingredients=frame.boat===1?['egg','rice']:frame.boat===2?['egg','noodles']:['prawn','rice'];
        text='!cook '+ingredients[(seat.n-1)%2];
      }else if(!paired(seat.n))text='!finish';
      else if(seat.n%2&&partner?.pan?.phase==='open')text='!pass '+partner.address;
      if(text)r.send(seat.n,text,t+13000);
    }
  }
  for(const leg of [0,110000,220000]){
    for(let cycle=0;cycle<cycles;cycle++){
      decide(leg+cycle*48000,true);
      decide(leg+cycle*48000+21000,false);
    }
  }
  r.at(at);
  return r.snapshot();
}
