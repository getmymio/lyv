// In a big room, short instant-action boards run as a relay. The active
// board is never replaced until its own win or loss condition is reached.
export function relay(game,moves,noun){
  return {...game,
    act(s,cmd,ctx) {
      const result=game.act(s,cmd,ctx);
      if(result.error) return result;
      const size=Math.min(50,ctx.players||0);
      if(size>=8 && !s.relay) s.relay={count:0,wins:0,total:2};
      const run=s.relay;
      if(!run) return result;
      // Accommodate late arrivals, without lowering the target on departures.
      run.total=Math.max(run.total,Math.ceil(size/moves));
      if(!result.end) return result;
      run.count++;
      if(result.end==='won') run.wins++;
      const score=run.wins+'/'+run.total+' cleared';
      if(run.count>=run.total) {
        return {...result,note:score+' · '+result.note,end:run.wins*2>run.total?'won':run.wins*2===run.total?'draw':'lost'};
      }
      const next=game.create({...ctx,legacy:result.legacy??ctx.legacy});
      if(s.crew) next.crew=s.crew;
      if(s.claims) for(const [key,claim] of Object.entries(s.claims)){
        next.claims[key]={...claim,done:true};
      }
      Object.assign(s,next,{relay:run});
      const {end,...turn}=result;
      return {...turn,note:score+' · '+noun+' '+(run.count+1)+' opens'};
    },
    view(s,ctx) {
      const v=game.view(s,ctx);
      if(!s.relay) return v;
      const {count,wins,total}=s.relay;
      v.stats=[noun+' '+Math.min(total,count+1)+'/'+total,...v.stats.slice(0,2),wins+' wins'];
      v.hint+=' Clear more than half the boards together to win the relay.';
      return v;
    }
  };
}
