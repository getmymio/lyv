// A climb has one pausable game clock. Deadlines never depend on how often
// the host, either camera or a player's phone polls the room.
export const summit=28;
export const strideMs=4000;
const rescueMs=15000;
const direction=side=>side?'right':'left';
export const roof=s=>Math.min(summit,s.cut+7);
export const climbing=m=>!m.out&&!m.safe;
export function begin(s){
  if(s.startedAt!=null)return;
  s.startedAt=s.now;
  s.riseAt=s.now+14000;
  s.slideAt=s.now+22000;
}
export function pull(s){
  if(!s.cut||s.pulled||s.cut>=summit-7||s.high<roof(s))return;
  // The leader can only shorten each interval once. Keep the opening grace
  // and never surprise the pack with a second advance on the same tick.
  s.riseAt=Math.min(s.riseAt,Math.max(s.now+3000,s.riseAt-1000));
  s.pulled=true;
}
export function forecast(s){
  const seconds=at=>at==null||s.ended?null:Math.max(0,Math.ceil((at-s.now)/1000));
  return {max:roof(s),nextCut:Math.min(summit,s.cut+1),side:s.side,
    riseIn:seconds(s.riseAt),avalancheIn:seconds(s.slideAt),
    escapeIn:seconds(s.closeAt),safe:s.escaped.length,ended:!!s.ended};
}
export function finish(s){
  if(Object.values(s.members).some(climbing))return null;
  s.ended=true;
  const winners=s.escaped.map(String);
  return winners.length?{winners,end:'won',note:winners.length+' escaped · First up #'+s.finish.n}:
    {end:'lost',note:'The mountain took the last climber.'};
}
export function escape(s,m,n){
  m.safe=true;
  if(!s.finish){
    s.finish={n,elapsedMs:Math.round(s.now-s.startedAt)};
    s.closeAt=s.now+rescueMs;
  }
  s.escaped.push(n);
}

// Resolve all due legs together. An exact tie lands before the hazard.
// No polling gap can skip an avalanche, a successful escape or a knockout.
export function advance(s,until,batch){
  const points=new Map();
  let note,dirty=false,conclusion;
  while(!s.ended){
    let due=Math.min(s.riseAt,s.slideAt,s.closeAt??Infinity);
    for(const m of Object.values(s.members))if(m.steps)due=Math.min(due,m.stepAt);
    if(due>until)break;
    dirty=true;
    s.now=due;
    const rise=due===s.riseAt,slide=due===s.slideAt,close=due===s.closeAt;
    const result=batch(s,{rise,slide,close});
    if(rise){
      s.pulled=false;
      s.riseAt=due+(s.cut<9?6000:s.cut<18?5000:4000);
    }
    if(slide){
      s.slides[s.side]++;
      s.side=1-s.side;
      s.slideAt+=18000;
    }
    pull(s);
    if(result.note)note=result.note;
    for(const {key,points:gain} of result.awards)points.set(key,(points.get(key)||0)+gain);
    if(result.end)conclusion=result;
  }
  if(!dirty)return null;
  const awards=Array.from(points,([key,points])=>({key,points}));
  return {...conclusion,awards,points:awards.reduce((n,a)=>n+a.points,0),note};
}

// The summit is safe on both ridges. With chat delay, a second step
// or a rest can miss the rescue deadline even from the last ledge.
export function summitMove(s,m){
  if(roof(s)<summit)return;
  const gap=summit-m.level;
  if(gap===1)return '!hop';
  if(gap===2&&m.energy>=2)return '!vault';
  if(gap===3&&m.energy>=4)return '!dash';
}

const suggest=(cmd,reason)=>({cmd,text:cmd+' '+reason});
export function routePlan(s,m){
  const f=forecast(s);
  if(!m&&s.finish)return {text:'The rescue window is open. Join the next climb.'};
  if(!m)return {text:'Type !climb '+direction(1-f.side)+' to join and take three steps.'};
  if(m.safe)return {text:'Safe at the summit.'};
  if(m.out)return {text:'Out of the climb. Join the next climb.'};
  const jump=summitMove(s,m);
  if(jump)return suggest(jump,'to reach the summit now');
  const side=direction(1-f.side);
  const urgent=f.avalancheIn!=null&&f.avalancheIn<=7;
  if(m.anchored&&urgent&&m.level>s.cut+1)return {text:'Stay anchored until the avalanche.'};
  if(m.frost&&m.level>=s.cut+4&&(!urgent||m.side!==f.side))return suggest('!rest','to clear 1 frost');
  if(m.anchored&&m.level===f.max)return {text:'Stay anchored until the next ledge opens.'};
  if(m.level===f.max)return m.side===f.side?
    (urgent?suggest('!brace','to anchor now'):suggest('!turn','to cross '+side)):suggest('!brace','or wait for the next ledge');
  if(m.side===f.side&&urgent&&m.level>s.cut+1)return suggest('!turn','to dodge '+side);
  if(m.level<=s.cut+1&&m.energy>=2)return suggest('!vault '+side,'to gain height');
  return suggest('!climb '+side,'for three steps');
}

export const route=(s,m)=>routePlan(s,m).text;

export function climbBulletin(scene,end,reports){
  const f=scene.storm;
  if(!f)return;
  if(end&&!reports.has('end'))return {id:'end',text:f.safe?
    f.safe+' escaped. First to the summit was #'+scene.finish.n+'.':'The storm caught everyone. Try !climb on the safe ridge next time.'};
  if(f.escapeIn!=null&&!reports.has('escape'))return {id:'escape',text:'Summit open! '+f.escapeIn+'s left. Reach ledge 28 to escape.'};
  if(!end&&f.avalancheIn>=9&&f.avalancheIn<=16){
    const id='slide'+(scene.now+f.avalancheIn*1000);
    if(!reports.has(id))return {id,text:'Avalanche on the '+direction(f.side)+' in '+f.avalancheIn+'s. !climb '+
      direction(1-f.side)+' or !brace. Stay above the red line.'};
  }
}
