// Deterministic mono foley shared by the live mixer and offline captures.
// Pitch, glide, noise, decay, strikes, two resonant partials, noise filter cutoff.
const voices={
  'ferry-hungry':[487,.08,.43,.31,2,2.27,4.36,.55], // wok and enamel bowl
  'borrowed-walls':[191,-.24,.26,.18,2,2.69,4.23,.38], // iron shoes and a bronze council bell
  millwater:[286,-.12,.18,.24,2,2.53,4.12,.34], // timber and iron
  boss:    [376,-.47,.11,.23,1,1.98,3.15,.29], // stretched sling
  wagons:  [327,-.075,.19,.19,2, 2.04,4.73,.39], // two wooden wheels over a dock plank
  aisle:   [302,-.22,.38,.22,2, 2.47,4.68,.63], // wooden pallet hitting the bay
  cork:    [472,.092,.23,.44,2, 2.72,5.23,.57], // glass and a cork popping free
  seal:     [196,.008,.42,.56,3, 2.01,4.09,.56], // metal stamp and low bell
  lastshop:[356,-.028,.29,.42,2, 2.61,5.18,.63], // smith's hammer, then the anvil ringing
  tower:   [183,-.38,.57,.27,2, 2.83,4.26,.48], // relay click and a squelch of static
  farm:    [438,-.16,.40,.18,2, 2.76,5.41,.45], // wooden tools in soil
  village: [224,-.20,.35,.44,1, 3.03,4.16,.69], // furnace door
  rift:    [494,-.59,.23,.28,1, 1.51,3.02,.47], // arcane bolt
  climber: [248,1.43,.13,.22,1, 2.00,3.00,.32], // rising jump
  dungeon: [286,-.41,.29,.34,1, 3.07,4.21,.72], // steel on stone
  estate:  [608,-.24,.28,.14,3, 2.73,5.40,.45], // rolling dice
};
export const hasGameAudio=id=>Object.hasOwn(voices,id);
// The courts share The Coal Line with Forest Village. Keep one copy on disk.
const sharedTracks={millwater:'farm.ogg',boss:'climber.ogg',wagons:'farm-3.ogg',aisle:'farm-2.ogg',cork:'village.ogg',seal:'village-2.ogg'};
export const songFile=(id,song=1)=>sharedTracks[id]??id+(song===1?'':'-'+song)+'.ogg';

const patterns={
  start:[0,7,12], join:[7,12], reward:[7,12,16], danger:[0,-6], win:[0,7,12,16,19], loss:[3,0,-5,-12],
};

// The shutter rattles more slowly as the last slats settle. The two scanner
// pulses stay short and higher than the softer two-tone service call.
function shopCue(cue,random,rate){
  const shutter=cue==='start',call=cue==='danger';
  const gap=call ? .23 : .106, pulse=call ? .23 : .074;
  const pcm=new Float32Array(Math.ceil(rate*(shutter ? .64 : gap+pulse)));
  let filtered=0;
  for(let i=0;i<pcm.length;i++){
    const t=i/rate;
    if(shutter){
      filtered+=.37*(random()*2-1-filtered);
      const slat=(t*(24-9*t))%1;
      const impact=Math.exp(-slat*5);
      pcm[i]=Math.sin(Math.PI*t/.64)*(.12*Math.sin(2*Math.PI*146*t)*impact+filtered*(.12+.28*impact));
    }else{
      const second=t>=gap;
      const time=second?t-gap:t;
      const frequency=call?(second?494:659):(second?1630:1470);
      const phase=2*Math.PI*frequency*time;
      const envelope=Math.min(1,time*440)*Math.max(0,1-time/pulse)**2;
      pcm[i]=envelope*(.18*Math.sin(phase)+.038*Math.sin(phase*2));
    }
  }
  return pcm;
}

// A close brass bell followed by a softer answer from the far bank.
function ferryBell(random,rate){
  const pcm=new Float32Array(Math.ceil(rate*.84));
  for(const [delay,hz,level] of [[0,714,.15],[.22,719,.102]]){
    const at=Math.floor(delay*rate),pitch=hz*(.99+random()*.02);
    for(let i=at;i<pcm.length;i++){
      const t=(i-at)/rate,a=t*pitch*Math.PI*2;
      const ring=Math.sin(a)+.28*Math.sin(a*2.37)*Math.exp(-12*t)+.16*Math.sin(a*3.68)*Math.exp(-20*t);
      pcm[i]+=level*ring*Math.min(1,t*320,(pcm.length-i-1)*40/rate)*Math.exp(-6.5*t);
    }
  }
  return pcm;
}

// Close metal contact when a street connects. The departing car answers twice.
// Detune the coupled brass partials per strike and let the shell ring out.
function tramBell(random,rate,departure){
  const pcm=new Float32Array(Math.round(rate*(departure?1.18:.55)));
  for(const delay of departure?[0,.27]:[0]){
    const start=Math.round(delay*rate),hz=(departure?718:881)*(1+.018*(random()-.5));
    for(let i=start;i<pcm.length;i++){
      const t=(i-start)/rate,a=t*hz*2*Math.PI;
      const strike=(random()-.5)*.14*Math.exp(-240*t);
      const shell=.14*Math.sin(a)*Math.exp(-5*t)+.075*Math.sin(2.53*a)*Math.exp(-9*t)
        +.048*Math.sin(1.007*a)*Math.exp(-6.2*t)+.03*Math.sin(4.12*a)*Math.exp(-18*t);
      pcm[i]+=(strike+shell)*Math.min(1,t*800,(pcm.length-1-i)/(rate*.04));
    }
  }
  return pcm;
}

// The trot is uneven on packed ground. The council bell hangs over the
// next day. A raspy hunting horn cuts through it when a bribe is exposed.
function saddleCue(random,rate,cue){
  const ride=cue==='move',bell=cue==='reward';
  const pcm=new Float32Array(Math.ceil(rate*(ride?.41:bell?1.23:.81)));
  const hz=(ride?179:bell?484:141)*(.98+random()*.04);
  let air=0;
  for(let i=0;i<pcm.length;i++){
    const t=i/rate,u=i/(pcm.length-1);
    air+=.35*(random()*2-1-air);
    let sample;
    if(ride){
      const x=t<.091?t:t<.248?t-.091:t-.248;
      const p=2*Math.PI*hz*x*(1+.22*Math.exp(-31*x));
      const sole=(.22*Math.sin(p)+.09*Math.sin(1.65*p)+.26*air)*Math.exp(-41*x);
      const nail=.08*Math.sin(6.8*p)*Math.exp(-78*x);
      sample=(sole+nail)*Math.min(1,810*x)*(t<.091?1:t<.248?.58:.78);
    }else if(bell){
      const p=2*Math.PI*hz*t;
      sample=.15*Math.sin(p*.501)*Math.exp(-3*t)+.13*Math.sin(p)*Math.exp(-4*t)
        +.086*Math.sin(1.19*p)*Math.exp(-6*t)+.067*Math.sin(2.67*p)*Math.exp(-8*t)
        +.16*air*Math.exp(-86*t);
    }else{
      const p=2*Math.PI*hz*t*(1-.095*Math.exp(-20*t)-.024*u*u);
      const brass=.11*Math.sin(p)+.095*Math.sin(p*2)+.064*Math.sin(p*3)+.027*Math.sin(p*5);
      sample=Math.min(1,14*t,3*(1-u))*(brass+.05*air);
    }
    pcm[i]=sample*Math.min(1,520*t,20*(1-u));
  }
  return pcm;
}

// Short wok sizzle, double steamer warning and ceramic dish on the pass.
function kitchenCue(random,rate,cue){
  const heat=cue==='danger',plate=cue==='reward';
  const out=new Float32Array(Math.round(rate*(heat?.55:plate?.42:.31)));
  const hz=(heat?910:plate?782:381)*(.976+random()*.048);
  let air=0;
  for(let i=0;i<out.length;i++){
    const t=i/rate, u=i/out.length;
    air+=.54*(random()*2-1-air);
    const time=heat?t%.275:t, angle=2*Math.PI*hz*time;
    const ring=(Math.sin(angle)+.54*Math.sin(2.36*angle)+.21*Math.sin(4.12*angle));
    const hit=t-.084;
    const sample=heat?
      (.14*Math.sin(angle*(1-.028*Math.exp(-31*time)))+.05*air)*Math.sin(Math.PI*time/.275)**2:
      plate?.14*ring*Math.exp(-14*t)+(hit>0?.13*Math.sin(2*Math.PI*hz*1.45*hit)*Math.exp(-13*hit):0):
      .16*ring*Math.exp(-32*t)+.23*air*Math.sin(Math.PI*u)**.6;
    out[i]=sample*Math.min(1,600*t,24*(1-u));
  }
  return out;
}

// Drum-like body impact, bright steel deflection, or a bell taking damage.
function combatSound(cue,seed,rate){
  const metal=cue==='deflect',bell=cue==='breach';
  const out=new Float32Array(Math.round(rate*(bell?.47:metal?.22:.29)));
  let air=0;
  for(let i=0;i<out.length;i++){
    const t=i/rate,u=i/out.length;
    seed=Math.imul(seed,1664525)+1013904223|0;
    const impulse=seed/2147483648;
    air+=.46*(impulse-air);
    const a=2*Math.PI*(metal?756:bell?322:78)*t;
    const crack=(metal?.29*impulse:.35*air)*Math.exp(-46*t);
    const body=metal||bell?(.21*Math.sin(a)+.12*Math.sin(a*2.49)+.055*Math.sin(a*4.3))*Math.exp(-(metal?21:8)*t):
      (.47*Math.sin(a+4.2*(1-Math.exp(-100*t)))+.12*air)*Math.exp(-18*t);
    out[i]=(body+crack)*Math.min(1,1800*t,(1-u)*16);
  }
  return out;
}

export function gameSound(id,cue,variant=0,sampleRate=48000){
  if(id==='boss'&&['strike','deflect','breach'].includes(cue))return combatSound(cue,variant,sampleRate);
  if(!hasGameAudio(id)||(cue!=='move'&&!Object.hasOwn(patterns,cue)))return new Float32Array();
  const [pitch,glide,noise,decay,strikes,second,third,cut]=voices[id];
  let seed=pitch+Math.imul(variant,789221);
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223|0)>>>0)/4294967296;
  if(id==='ferry-hungry'&&['danger','reward','move'].includes(cue))return kitchenCue(random,sampleRate,cue);
  if(id==='borrowed-walls'&&['move','reward','danger'].includes(cue))return saddleCue(random,sampleRate,cue);
  if(id==='millwater'&&(cue==='win'||cue==='reward'))return tramBell(random,sampleRate,cue==='win');
  if(id==='wagons'&&cue==='reward')return ferryBell(random,sampleRate);
  if(id==='aisle'&&['start','reward','danger'].includes(cue))return shopCue(cue,random,sampleRate);
  const foley=cue==='move', dark=cue==='danger'||cue==='loss';
  const notes=foley?[0,-3,2].slice(0,strikes):patterns[cue];
  const gap=foley ? .062 : (dark||cue==='win' ? .144 : .087);
  const duration=foley ? decay : (cue==='win'||cue==='loss' ? .56 : .31);
  const pcm=new Float32Array(Math.ceil(sampleRate*(duration+gap*(notes.length-1))));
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
        if(id==='cork')sample+=.42*Math.sin(phase*(.48+.23*u))*Math.exp(-u*5)+.29*transient*filtered;
        if(id==='lastshop')sample+=.38*Math.sin(phase*3.72)*Math.exp(-u*2)+.78*transient*filtered;
        if(id==='tower')sample+=filtered*.85*Math.sin(Math.PI*u)+.33*Math.sin(phase*6.3)*transient;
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
  if(current.id==='ferry-hungry'&&current.scene?.ferry?.events?.length&&
    (!previous||previous.id!==current.id||previous.round!==current.round||previous.phase==='idle'||previous.phase==='ended'))return null;
  if(!previous||previous.id!==current.id||previous.phase==='idle'||previous.phase==='ended')
    return current.phase==='open'?'start':null;
  if(current.phase==='ended')return current.end==='lost'?'loss':current.end==='won'?'win':null;
  if(previous.phase==='paused')return null;
  if(current.id==='ferry-hungry'){
    const cursor=previous.scene?.ferry?.events?.at(-1)?.id??0;
    const events=current.scene?.ferry?.events?.filter(e=>e.id>cursor)??[];
    if(events.some(e=>['heat','burn','shutter'].includes(e.kind)))return 'danger';
    if(events.some(e=>e.kind==='dish'||e.kind==='box'))return 'reward';
    if(events.some(e=>e.kind==='join'))return 'join';
    if(events.some(e=>['cook','rush','flight','cool'].includes(e.kind)))return 'move';
    if(events.length)return null;
  }
  if(current.id==='borrowed-walls'){
    const cursor=previous.scene?.walls?.events?.at(-1)?.id??0;
    const events=current.scene?.walls?.events?.filter(e=>e.id>cursor)??[];
    if(events.some(e=>e.type==='expose'))return 'danger';
    if(events.some(e=>e.type==='dusk'||e.type==='pact'))return 'reward';
    if(events.some(e=>e.type==='join'))return 'join';
    if(events.some(e=>['ride','bribe','back','offer'].includes(e.type)))return 'move';
    // Arrival and dawn have already sounded at departure and dusk.
    if(events.length)return null;
  }
  if(current.players>previous.players)return 'join';
  const a=previous.scene??{}, b=current.scene??{};
  switch(current.id){
    case 'millwater': {
      const before=a.millwater, now=b.millwater;
      if(before&&now){
        if(now.lit<before.lit||now.peak&&!before.peak)return 'danger';
        if(now.spans>before.spans||now.lit>before.lit)return 'reward';
      }
      break;
    }
    case 'boss': {
      const before=a.boss,now=b.boss;
      if(now?.final&&!before?.final)return 'danger';
      const contact=now?.fight?.last;
      if(contact&&contact.id!==before?.fight?.last?.id){
        return contact.result==='miss'?'breach':['guard','parry'].includes(contact.result)?'deflect':'strike';
      }
      const cursor=before?.events?.at(-1)?.id??0;
      const hits=now?.events?.filter(e=>e.id>cursor)??[];
      if(hits.some(e=>e.ring||e.save))return 'reward';
      if(hits.some(e=>e.out))return 'danger';
      if(hits.some(e=>e.applied>0&&e.value>=1.5))return 'reward';
      if(now?.flights?.some(f=>!before?.flights?.some(x=>x.id===f.id)))return 'move';
      break;
    }
    case 'wagons': {
      const trip=b.wagons, event=trip?.lastEvent;
      if(a.wagons&&trip&&trip.stop===a.wagons.stop&&trip.chairs>a.wagons.chairs)return 'reward';
      if(event&&event.id!==a.wagons?.lastEvent?.id){
        if(event.kind==='miss')return 'danger';
        if(['rescue','lend','trail','supper','ripe','gather','build'].includes(event.kind))return 'reward';
        return event.kind==='join'?'join':'move';
      }
      break;
    }
    case 'aisle': {
      const event=b.aisle?.lastEvent;
      if(event&&event.id!==a.aisle?.lastEvent?.id&&['join','move','reward','danger'].includes(event.kind))return event.kind;
      if(b.aisle?.receipt?.sold>a.aisle?.receipt?.sold)return 'reward';
      break;
    }
    case 'cork': {
      const event=b.cork?.lastEvent;
      if(event&&event.id!==a.cork?.lastEvent?.id){
        if(['warning','fine','closed'].includes(event.kind))return 'danger';
        if(['mend','regular','safe','sale','cert'].includes(event.kind))return 'reward';
        return 'move';
      }
      break;
    }
    case 'seal':
      if(sum(b.seal?.seals)>sum(a.seal?.seals))return 'reward';
      if(b.seal?.units?.some(u=>u.status==='captive'&&!a.seal?.units?.some(old=>old.n===u.n&&old.status==='captive')))return 'danger';
      if(sum(b.seal?.points)>sum(a.seal?.points))return 'reward';
      break;
    case 'lastshop':
      if(b.shop?.phase==='clash'&&a.shop?.phase==='craft')return 'danger';
      if(b.shop?.round>a.shop?.round||b.shop?.boss<a.shop?.boss)return 'reward';
      if(b.shop?.stations?.some((s,i)=>s.stock>a.shop?.stations?.[i]?.stock))return 'move';
      break;
    case 'tower':
      if(b.tower?.wave>a.tower?.wave||b.tower?.infected>a.tower?.infected)return 'danger';
      if(Math.floor(b.tower?.power/25)>Math.floor(a.tower?.power/25))return 'reward';
      if(current.turn>previous.turn||current.votes>previous.votes)return 'move';
      return null;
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
