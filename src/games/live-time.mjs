// Only the authoritative clock advances gameplay. Chat timestamps are for
// replay filtering. They cannot be used to shorten a player's cooldown.
export const actionMs=800;

export function createLiveClock(read=()=>performance.now()){
  const ready=new Map();
  let origin=read(),stopped=null,elapsed=0;
  function time(){
    if(stopped===null)elapsed=Math.max(elapsed,read()-origin);
    return elapsed;
  }
  return {
    time,
    pause(){if(stopped===null)stopped=time();},
    resume(){
      if(stopped===null)return;
      origin=read()-stopped;
      stopped=null;
    },
    remaining(key,at=time()){
      const due=ready.get(key);
      if(due==null)return 0;
      if(at<due)return due-at;
      ready.delete(key);
      return 0;
    },
    commit(key,at=time()){
      // Deadlines are recorded in monotonic arrival order. Discard expired
      // entries even when a participant never sends another command.
      for(const [seat,deadline] of ready){
        if(deadline>at)break;
        ready.delete(seat);
      }
      ready.set(key,at+actionMs);
    }
  };
}
