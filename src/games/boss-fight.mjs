import {alternateCost,championFor} from '../../public/games/boss-champions.js';

// Times are match ms. The station on the left sends odd numbers, the right sends even.
// The bells remain vulnerable when the giant moves. Face the shot and cover its height.
const keys=new Set(['left','right','down','up','a','s','d','f','g','e','r','q']);
export const maxHeldKeys=keys.size;
const jumpMs=760,holdMs=650,bufferMs=150;
const axis=held=>Number(held.includes('right'))-Number(held.includes('left'));
const move=(label,zone,cost,startup,active,recovery)=>({label,zone,cost,startup,active,recovery});
const moves={
  jab:move('Jab','mid',6,45,155,90),
  cross:move('Cross','mid',6,50,160,100),
  kick:move('High kick','high',10,80,200,150),
  heavy:move('Hammer','high',14,125,245,225),
  sweep:move('Sweep','low',12,85,225,170),
  air:move('Flying kick','high',11,70,300,130),
  grab:move('Counterthrow','all',16,60,195,310),
  rush:move('Rush','all',19,90,250,240),
  launcher:move('Skybreaker','all',12,85,330,200),
  flurry:move('Flurry','all',14,75,280,220),
  breaker:move('Gatecrash','all',13,105,375,245),
  wheel:move('Heel Wheel','low',12,85,350,210),
  super:move('Shockwave','all',0,85,980,290),
  dash:move('Dash','mid',8,0,190,40)
};
const links={aa:'cross',as:'kick',sa:'jab',ad:'heavy'};
const finishers={aas:'flurry',asd:'launcher',sad:'breaker',ads:'wheel'};
// Minimum time for the outgoing strike to connect before cancelling it.
const cancelAt={a:135,s:145,aa:165,as:165,sa:155,ad:190};

// Each signature costs meter instead of stamina. Half-height attacks also cover
// the belt. A ranged attack still needs correct facing, unlike a two-sided wave.
const signature=(id,zone,reach,startup,active,recovery,speed=0)=>({
  ...move(championFor(id).signature,zone,0,startup,active,recovery),reach,speed
});
const signatures={
  jinra:signature('jinra','high','both',45,360,180),
  vey:signature('vey','all','front',65,340,180),
  brann:signature('brann','low','both',135,460,250),
  sova:signature('sova','all','front',15,270,135),
  raze:signature('raze','high','both',115,485,265,1.25),
  varro:signature('varro','all','front',95,395,245),
  silt:signature('silt','low','ranged',75,465,210,1.5),
  morrow:signature('morrow','all','ranged',85,310,220,2.5),
  orrin:signature('orrin','all','front',130,345,200)
};
const signatureCost=40;

const alternate=(id,zone,startup,active,recovery)=>move(championFor(id).alternate,zone,0,startup,active,recovery);
const alternates={
  jinra:alternate('jinra','low',85,465,220),
  vey:alternate('vey','all',55,415,220),
  brann:alternate('brann','all',135,590,275),
  sova:alternate('sova','all',90,420,240),
  raze:alternate('raze','low',125,920,245),
  varro:alternate('varro','high',110,440,245),
  silt:alternate('silt','high',90,705,185),
  morrow:alternate('morrow','all',50,840,175),
  orrin:alternate('orrin','all',170,325,270)
};

export function fighter(champion){
  return {champion:championFor(champion).id,active:false,t:0,warmup:0,x:0,facing:-1,jump:null,held:[],expires:0,
    stamina:100000,meter:0,parry:-Infinity,broken:false,combo:0,best:0,move:null,last:null,
    chain:'',chainUntil:0,buffer:null,tap:null,down:-Infinity,forward:-Infinity,followUps:[]};
}
const guarding=f=>f.held.includes('f')&&!f.broken&&!f.move&&f.jump===null;
const crouching=f=>f.jump===null&&(f.move?.name==='sweep'||(!f.move&&f.held.includes('down')));
function velocity(f){
  if(f.move?.name==='dash')return f.facing*3;
  if(f.move?.name==='rush'&&f.t<f.move.activeUntil)return f.facing*2;
  if(f.move?.name==='breaker'&&f.t<f.move.activeUntil)return f.facing*1.75;
  if(f.move?.name==='signature'&&f.t<f.move.activeUntil)return f.facing*signatures[f.champion].speed;
  const speed=f.jump!==null?1.5:f.move?0:(guarding(f)||crouching(f)) ? .5 : 2;
  return speed*axis(f.held);
}
function position(f){
  const u=f.jump===null?0:(f.t-f.jump)/jumpMs;
  return {x:f.x/1000,y:4*u*(1-u),facing:f.facing};
}
export function fightView(f){
  const {active,meter,combo,best,warmup}=f;
  const move=f.move&&{...f.move};
  if(move)for(const k of ['started','hitAt','activeUntil','endsAt'])move[k]-=warmup;
  const followUp=f.followUps.length?{...f.followUps[0]}:null;
  if(followUp)for(const k of ['started','hitAt','activeUntil'])followUp[k]-=warmup;
  const vx=velocity(f);
  return {champion:f.champion,active,...position(f),vx:f.x*Math.sign(vx)>=1000?0:vx,guard:guarding(f),crouch:crouching(f),
    jumpAt:f.jump===null?null:f.jump-warmup,jumpMs,
    meter,stamina:Math.ceil(f.stamina/1000),combo,best,move,followUp,last:f.last&&{...f.last,at:f.last.at-warmup}};
}

// A second cast can begin before an earlier effect has expired. Each follow-up
// is spent on one contact, even when a coarse clock step spans several shots.
function arm(f,kind,label,delay,duration,side=0,source='signature'){
  const hitAt=f.t+delay;
  f.followUps.push({kind,label,side,source,started:f.t,hitAt,activeUntil:hitAt+duration});
}
function restore(f,amount){
  f.stamina=Math.min(100000,f.stamina+amount*1000);
}

function launch(f,cmd,finisher){
  const {name,chain='',reply}=cmd;
  const skill=name==='signature'?signatures[f.champion]:name==='alternate'?alternates[f.champion]:moves[name];
  const {label,zone,cost,startup,active,recovery}=skill;
  if(cost*1000>f.stamina||name==='air'&&f.jump===null)return;
  const spend=name==='signature'?signatureCost:name==='alternate'?alternateCost:name==='super'?100:0;
  if(f.meter<spend||spend&&f.jump!==null)return;
  f.meter-=spend;
  if(name==='signature'){
    f.restored=false;
    if(f.champion==='vey')f.x=f.facing*550;
    if(f.champion==='morrow'&&cmd.side)f.facing=cmd.side;
    if(f.champion==='raze')arm(f,'meteor','Falling ember',720,240);
    if(f.champion==='silt'&&f.combo>=2)arm(f,'bite','Second bite',670,320);
  }
  if(name==='dash')f.evaded=false;
  f.stamina-=cost*1000;
  f.chain=chain;
  f.chainUntil=f.t+485;
  const hitAt=f.t+startup,activeUntil=hitAt+active;
  f.move={name,label,zone,started:f.t,hitAt,activeUntil,endsAt:activeUntil+recovery,reply};
  if(name==='alternate'){
    if(f.champion==='jinra')arm(f,'echo','Bell echo',610,400,0,name);
    if(f.champion==='vey'){
      arm(f,'shade','Shadow guard',startup,720,f.facing,name);
      f.facing*=-1;
    }
    if(f.champion==='sova')arm(f,'shard','Returning shard',710,400,0,name);
    if(f.champion==='silt')f.move.charged=f.combo>=2;
    if(f.champion==='morrow')f.move.stops=2;
  }
  f.buffer=finisher?{at:f.t+cancelAt[chain],cmd:{name:finisher}}:null;
}

function attack(f,key,flights){
  const prefix=f.t<f.chainUntil?f.chain:'';
  const chain=prefix+key;
  const standing=f.jump===null,down=f.held.includes('down');
  const sweep=key==='s'&&down,rush=key==='d'&&f.t-f.forward<=260;
  // A very quick third tap can arrive before the second hit even starts.
  // Remember only a legal finisher for that exact buffered link.
  if(f.buffer){
    const pending=f.buffer.cmd.chain;
    if(pending&&standing&&!sweep&&!rush)f.buffer.finisher??=finishers[pending+key];
    return;
  }
  let cmd;
  if(!standing){
    if('asd'.includes(key))cmd={name:'air'};
    else return;
  }else if(key==='e'){
    cmd={name:'signature'};
    if(f.champion==='morrow'){
      const start=Math.max(f.t,f.move?.endsAt??0)-f.warmup;
      const earliest=start+signatures.morrow.startup;
      cmd.side=flights.find(shot=>!shot.resolved&&shot.contactAt>=earliest)?.side;
    }
  }else if(key==='r')cmd={name:'alternate'};
  else if(key==='q')cmd={name:'super'};
  else if(key==='g')cmd={name:'grab',reply:down?'sling':axis(f.held)?'drop':'cannon'};
  else if(sweep)cmd={name:'sweep'};
  else if(rush)cmd={name:'rush'};
  else if(finishers[chain])cmd={name:finishers[chain]};
  else if(links[chain])cmd={name:links[chain],chain};
  else if(key==='a')cmd={name:'jab',chain:'a'};
  else if(key==='s')cmd={name:'kick',chain:'s'};
  else cmd={name:'heavy'};
  const m=f.move;
  if(m){
    // Linked inputs can interrupt recovery. A mash cannot restart an active finisher.
    const link=cmd.name===links[chain]||cmd.name===finishers[chain];
    const ready=link?m.started+cancelAt[prefix]:m.endsAt;
    if(f.t<ready){
      if(link||ready-f.t<=bufferMs)f.buffer={at:ready,cmd};
      return;
    }
  }
  launch(f,cmd);
}

function release(f){
  f.held=[];
  f.broken=false;
  f.expires=0;
}
export function input(f,packet,flights=[]){
  if(packet===null){
    release(f);
    f.buffer=f.tap=null;
    f.forward=f.down=-Infinity;
    return {};
  }
  const {held,press=null}=packet??{};
  if(!Array.isArray(held)||held.length>keys.size||new Set(held).size!==held.length||
    !held.every(k=>keys.has(k))||(press!==null&&!held.includes(press)))return {error:'Invalid fighting input.'};
  if(packet.activate===true)f.active=true;
  if(!press&&!held.length){release(f);return {};}
  const edge=press&&!f.held.includes(press);
  f.active=true;
  f.held=[...held];
  f.expires=f.t+holdMs;
  if(!f.move)f.facing=axis(held)||f.facing;
  if(!held.includes('f'))f.broken=false;
  if(!edge)return {};
  if(press==='left'||press==='right'){
    const dir=press==='left'?-1:1;
    if(f.t-f.down<=300){
      f.forward=f.t;
      f.down=-Infinity;
      f.tap=null;
    }else if(f.tap?.dir===dir&&f.t-f.tap.at<=235&&!f.move&&f.jump===null){
      launch(f,{name:'dash'});
      f.tap=null;
    }else f.tap={dir,at:f.t};
  }else if(press==='up'){
    if(!f.move&&f.jump===null){f.jump=f.t;f.chain='';}
  }else if(press==='down')f.down=f.t;
  else if(press==='f'){
    if(f.stamina<12000)f.broken=true;
    if(guarding(f)&&f.t-f.parry>=430)f.parry=f.t;
  }else{
    if(press==='q'&&f.meter<100)return {error:'Build 100 meter first.'};
    if(press==='e'||press==='r'){
      const cost=press==='e'?signatureCost:alternateCost;
      if(f.meter<cost)return {error:'Build '+cost+' meter first.'};
      if(f.jump!==null)return {error:'Land before using your special.'};
    }
    attack(f,press,flights);
  }
  return {};
}

// Integrate between actual transitions, not render frames. Units are thousandths
// so a suspended tab and the 30 Hz stream agree exactly at every contact.
export function step(f,elapsed){
  const until=elapsed+f.warmup;
  if(!f.active){f.t=until;return;}
  while(f.t<until){
    const m=f.move,guard=guarding(f);
    const next=Math.min(until,f.held.length?f.expires:Infinity,
      m?.endsAt??Infinity,m?.activeUntil>f.t?m.activeUntil:Infinity,
      f.buffer?.at??Infinity,f.jump===null?Infinity:f.jump+jumpMs,
      guard?f.t+Math.ceil(f.stamina/36):Infinity);
    const dt=next-f.t;
    f.x=Math.max(-1000,Math.min(1000,f.x+velocity(f)*dt));
    f.stamina=Math.max(0,Math.min(100000,f.stamina+dt*(guard?-36:m?7:32)));
    if(guard&&!f.stamina)f.broken=true;
    f.t=next;
    if(f.held.length&&next>=f.expires)release(f);
    while(f.followUps[0]?.activeUntil<=next)f.followUps.shift();
    if(f.jump!==null&&next>=f.jump+jumpMs)f.jump=null;
    if(m&&next>=m.endsAt){
      f.move=null;
      f.facing=axis(f.held)||f.facing;
    }
    if(f.buffer?.at===next){
      const {cmd,finisher}=f.buffer;
      f.buffer=null;
      launch(f,cmd,finisher);
    }
    if(f.last&&next-f.last.at>6500)f.combo=0;
  }
}

function coversAlternate(f,{zone,side,launcher}){
  switch(f.champion){
    case 'jinra':return zone!=='high';
    case 'vey':
    case 'sova':return side===f.facing;
    case 'brann':return launcher==='cannon';
    case 'raze':return zone==='low';
    case 'varro':return zone!=='low';
    case 'silt':return zone==='high'||zone==='mid'&&f.move.charged;
    case 'morrow':return f.move.stops>0;
    case 'orrin':return true;
  }
}

export function contact(f,shot){
  const {zone,side,body}=shot,m=f.move;
  const front=f.facing===side&&side*f.x>=-350;
  const active=m&&m.hitAt<=f.t&&f.t<m.activeUntil;
  const sig=m?.name==='signature'?signatures[f.champion]:null;
  const follow=f.followUps.find(a=>f.t>=a.hitAt&&f.t<a.activeUntil&&(!a.side||a.side===side)&&
    (a.kind!=='bite'||zone!=='high')&&(a.kind!=='echo'||zone==='high'));
  let result='miss',label='Through',reason=shot.launcher==='sling'?'arc':'direct';
  let moveName=m?.name??null;
  let value=shot.launcher==='sling'||body==='spring' ? .75 : 1;
  if(active&&m.name==='dash'&&f.champion==='vey'&&front&&!f.evaded&&f.t-m.started<110){
    result='parry';
    reason='evade';
    label='Shadow slip';
    f.evaded=true;
    value=0;
  }else if(front&&guarding(f)&&(zone==='mid'||zone===(crouching(f)?'low':'high'))){
    const parry=f.t-f.parry<140;
    value=parry?0:value*.5;
    result=reason=parry?'parry':'guard';
    label=parry?'Parry':'Guard';
    f.stamina=Math.max(0,f.stamina-(parry?4500:15000));
    if(!f.stamina)f.broken=true;
  }else if(active&&sig){
    const inReach=front||sig.reach==='both'||sig.reach==='ranged'&&f.facing===side;
    if(inReach&&(sig.zone==='all'||zone===sig.zone||zone==='mid')){
      label=m.label;
      reason='signature';
      value=0;
      result='hit';
      if(f.champion==='sova'){
        result='parry';
        if(!f.restored){
          restore(f,30);
          arm(f,'frost','Frost shield',0,720,-f.facing);
          f.restored=true;
        }
      }else if(f.champion==='varro'){
        result='counter';
        restore(f,12);
      }else if(f.champion==='morrow'){
        restore(f,12);
      }
    }
  }else if(active&&m.name==='alternate'){
    if(coversAlternate(f,shot)){
      label=m.label;
      reason='alternate';
      result=f.champion==='brann'?'counter':'hit';
      if(f.champion==='varro')restore(f,12);
      if(f.champion==='morrow')m.stops--;
      value=0;
    }
  }else if(active&&m.name!=='dash'&&
    (front||m.name==='super'||m.name==='flurry'||m.name==='wheel'||m.name==='breaker'&&side===f.facing)&&
    (m.zone==='all'||m.zone===zone||(m.name==='kick'||m.name==='wheel')&&zone==='mid')&&
    (m.name!=='air'||f.jump!==null)){
    const reply=m.reply;
    const reverse=m.name==='grab'?{cannon:'hook',sling:'rubber',drop:'fuse'}[reply]:
      m.name==='jab'?'rubber':m.name==='heavy'?'fuse':null;
    if(reverse===body||m.name==='sweep'&&shot.launcher==='sling'){
      reason=reverse??'ramp';
      value=reverse?1.5:1.25;
      label=reverse?'Reversal':'Over sweep';
    }else{
      result=m.name==='grab'?'counter':'hit';
      reason=m.name==='grab'?'catch':m.name;
      label=m.label;
      value=0;
      if(f.champion==='brann'&&m.name==='grab')restore(f,12);
      if(f.champion==='varro'&&m.name==='heavy')restore(f,10);
      if(f.champion==='morrow'&&m.name==='rush')restore(f,12);
    }
  }
  // A manual clean hit has priority. Save the effect for the first leak.
  if(value&&follow){
    f.followUps.splice(f.followUps.indexOf(follow),1);
    moveName=follow.source;
    label=follow.label;
    reason=follow.kind;
    result=reason==='frost'||reason==='shade'?'parry':'hit';
    value=0;
  }
  const execution=f.champion==='orrin'&&reason==='signature'?
    {arcAt:m.started-f.warmup,chained:f.combo>0}:{};
  if(!value){
    f.best=Math.max(f.best,++f.combo);
    if(moveName!=='super'&&moveName!=='signature'&&moveName!=='alternate'&&moveName!=='dash'){
      const gain=result==='counter'?32:result==='parry'?26:m?.name==='jab'?14:20;
      f.meter=Math.min(100,f.meter+gain+(side*f.x>350?6:0));
    }
  }else f.combo=0;
  f.last={id:shot.id,n:shot.n,at:f.t,side,zone,move:moveName,label,result};
  if(value&&shot.ticket)value+=.25;
  if(value&&shot.loader)value=Math.min(2.5,value*2+.25);
  return {...shot,...execution,contact:position(f),resolved:true,result,reason,value,reply:m?.reply??'cannon',
    guard:result==='counter'?'catch':result==='hit'?'bat':'open'};
}

// Only a settled landing knows whether a safety net prevented the ring-out.
export function settleArc(f,event){
  if(event.arcAt==null||event.reason==='closed'||event.arcAt===f.refundedArc)return;
  if(!event.chained&&!event.fatal)return;
  f.refundedArc=event.arcAt;
  f.meter=Math.min(100,f.meter+15);
}
