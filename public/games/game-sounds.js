// Deterministic mono foley shared by the live mixer and offline captures.
// Pitch, glide, noise, decay, strikes, two resonant partials, noise filter cutoff.
const voices={
  farm:    [438,-.16,.40,.18,2, 2.76,5.41,.45], // wooden tools in soil
  village: [224,-.20,.35,.44,1, 3.03,4.16,.69], // furnace door
  rift:    [494,-.59,.23,.28,1, 1.51,3.02,.47], // arcane bolt
  climber: [248,1.43,.13,.22,1, 2.00,3.00,.32], // rising jump
  dungeon: [286,-.41,.29,.34,1, 3.07,4.21,.72], // steel on stone
  estate:  [608,-.24,.28,.14,3, 2.73,5.40,.45], // rolling dice
};
export const hasGameAudio=id=>Object.hasOwn(voices,id);
export const songFile=(id,song=1)=>id+(song===1?'':'-'+song)+'.ogg';

const patterns={
  start:[0,7,12], join:[7,12], reward:[7,12,16], danger:[0,-6], win:[0,7,12,16,19], loss:[3,0,-5,-12],
};

export function gameSound(id,cue,variant=0,sampleRate=48000){
  if(!hasGameAudio(id)||(cue!=='move'&&!Object.hasOwn(patterns,cue)))return new Float32Array();
  const [pitch,glide,noise,decay,strikes,second,third,cut]=voices[id];
  const foley=cue==='move', dark=cue==='danger'||cue==='loss';
  const notes=foley?[0,-3,2].slice(0,strikes):patterns[cue];
  const gap=foley ? .062 : (dark||cue==='win' ? .144 : .087);
  const duration=foley ? decay : (cue==='win'||cue==='loss' ? .56 : .31);
  const pcm=new Float32Array(Math.ceil(sampleRate*(duration+gap*(notes.length-1))));
  let seed=pitch+Math.imul(variant,789221);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  const base=foley ? pitch*(.96+random()*.08) : Math.max(235,Math.min(pitch,555))*(dark ? .67 : 1);
  for(const [index,note] of notes.entries()){
    const at=Math.floor(index*gap*sampleRate);
    const step=2*Math.PI*base*2**(note/12)/sampleRate;
    const amplitude=foley ? .31-index*.064 : (cue==='join' ? .15 : .23);
    let phase=0, filtered=0;
    for(let i=0;i<duration*sampleRate;i++){
      const t=i/sampleRate, u=t/duration;
      phase+=step*(1+(foley?glide:dark?-.2:0)*Math.min(1,u*2.8));
      filtered+=cut*(random()*2-1-filtered);
      const transient=Math.exp(-u*10);
      const body=Math.sin(phase)+Math.sin(phase*second)*.34+Math.sin(phase*third)*(.1+.25*transient);
      const hiss=filtered*noise*(foley?3*transient:.3);
      const envelope=Math.min(1,t*450)*(1-u)**2*Math.exp(-u*2);
      let sample=(foley?1-noise:1)*body+hiss;
      if(foley){
        // Low scrape, furnace rush, electric shimmer and a short double impact.
        if(id==='farm')sample+=filtered*.42*Math.sin(Math.PI*u);
        if(id==='village')sample+=filtered*.65+Math.sin(phase*.5)*.32;
        if(id==='rift')sample+=Math.sin(phase*1.99+Math.sin(phase*.03)*3)*.32;
        if(id==='dungeon')sample+=Math.sin(phase*.67)*.32+filtered*Math.max(0,1-Math.abs(u-.2)*12);
      }
      pcm[at+i]+=amplitude*envelope*sample;
    }
  }
  // Soft knee keeps overlapping attacks in range without hard clipping.
  for(let i=0;i<pcm.length;i++)pcm[i]=.58*Math.tanh(pcm[i]/.58);
  return pcm;
}

const sum=items=>items?.reduce((total,n)=>total+n,0)??0;

// Ignore periodic countdown packets, reconnects to finished games and mixer-only updates.
export function gameCue(previous,current){
  if(!hasGameAudio(current?.id)||current.phase==='paused'||current.phase==='idle')return null;
  if(!previous||previous.id!==current.id||previous.phase==='idle'||previous.phase==='ended')
    return current.phase==='open'?'start':null;
  if(current.phase==='ended')return current.end==='lost'?'loss':current.end==='won'?'win':null;
  if(previous.phase==='paused')return null;
  if(current.players>previous.players)return 'join';
  const a=previous.scene??{}, b=current.scene??{};
  switch(current.id){
    case 'rift':
      if(sum(b.cores)<sum(a.cores))return 'danger';
      if(sum(b.kills)>sum(a.kills))return 'reward';
      if(b.wave>a.wave)return 'move';
      break;
    case 'village':
      if((b.storm&&!a.storm)||(b.heat<25&&a.heat>=25))return 'danger';
      if(b.rescued>a.rescued)return 'reward';
      break;
    case 'estate':
      if(b.seats?.some((s,i)=>s.delta>0&&s.delta!==a.seats?.[i]?.delta))return 'reward';
      break;
    case 'climber':
      if(b.cut>a.cut)return 'danger';
      if(b.high>a.high)return 'reward';
      break;
    case 'dungeon':
      if(!a.enraged&&b.enraged)return 'danger';
      if(b.floor>a.floor)return 'reward';
      break;
    case 'farm':
      if(b.output>a.output||b.quests>a.quests)return 'reward';
      break;
  }
  if(current.turn>previous.turn||current.votes>previous.votes||current.queued>previous.queued)return 'move';
  if(current.score>previous.score)return 'reward';
  return null;
}
