// Times are elapsed match milliseconds. Chat and animation clocks never enter these rules.
export const showMs=180000,finalAt=150000,period=15000,loadIn=2000,settleMs=2000,charges=4;
export const zones=['high','mid','low'];
const bodies=['rubber','hook','fuse','spring'];
const tokens=text=>typeof text==='string'&&text.length<=100?text.trim().toLowerCase().split(/\s+/):[];

export function parseViewer(text){
  const [name,a,b,extra]=tokens(text);
  if(!name?.startsWith('!')||extra)return null;
  const verb=name.slice(1);
  if(['cannon','sling'].includes(verb)&&zones.includes(a)&&(!b||bodies.includes(b)))
    return {verb,zone:a,...(b?{body:b}:{})};
  if(b)return null;
  if(verb==='spawn'&&bodies.includes(a))return {verb,body:a};
  if(verb==='fire'&&/^[1-9]\d?$/.test(a))return {verb,n:Number(a)};
  return !a&&['join','again','offer','cancel'].includes(verb)?{verb}:null;
}
export function parseBoss(text){
  const [name,a,extra]=tokens(text);
  if(!name?.startsWith('!')||extra)return null;
  const verb=name.slice(1);
  if(verb==='stomp'&&!a)return {verb,zone:'low'};
  if(verb==='return'&&['cannon','sling','drop'].includes(a))return {verb,reply:a};
  return ['catch','bat','sweep'].includes(verb)&&zones.includes(a)?{verb,zone:a}:null;
}

const counter={cannon:'hook',sling:'rubber',drop:'fuse'};
export function impact({guard,reply,body,launcher,swept,ticket,loader}){
  const arc=launcher==='sling';
  let reason=arc?'arc':'direct',value=(arc||body==='spring') ? .75 : 1;
  if(guard==='catch'){
    const reverse=body===counter[reply];
    value=reverse?1.5:0;
    reason=reverse?body:'catch';
  }else if(guard==='bat'&&!arc){
    value=body==='rubber'?1.5:0;
    reason=value?'rubber':'bat';
  }else if(guard==='stomp'){
    value=arc?1.25:0;
    reason=arc?'ramp':'stomp';
  }
  if(swept&&!arc)value=Math.max(0,value-.5);
  if(value&&ticket)value+=.25;
  if(value&&loader)value=Math.min(2.5,value*2+.25);
  return {value,reason};
}

export function makeGuard(){
  return {mode:'open',zone:null,reply:'cannon',since:0,hold:0,returnHold:0,
    pending:null,pendingReply:null,sweep:null,sweepReady:0};
}

// Commit due orders before accepting a message. The read-only projection uses a copy.
export function commitGuard(g,t){
  if(g.pending&&t>=g.pending.at){
    const {mode,zone,at}=g.pending;
    if(g.zone!==zone)g.since=at;
    Object.assign(g,{mode,zone,hold:at+8000,pending:null});
  }
  if(g.pendingReply&&t>=g.pendingReply.at){
    g.reply=g.pendingReply.reply;
    g.returnHold=g.pendingReply.at+8000;
    g.pendingReply=null;
  }
  if(g.sweep&&t>=g.sweep.until)g.sweep=null;
  return g;
}
export function guardAt(guard,t){
  const g=commitGuard({...guard},t);
  const fatigue=g.zone?(t-g.since)%20000:0;
  const tiredUntil=fatigue>=15000?t+20000-fatigue:null;
  return {...g,mode:tiredUntil?'open':g.mode,tiredUntil,
    sweep:g.sweep?{...g.sweep,active:t>=g.sweep.at}:null};
}
export function requestGuard(g,cmd,t,opening=false){
  commitGuard(g,t);
  const {verb,zone,reply}=cmd;
  if(verb==='sweep'){
    if(!opening&&t<g.sweepReady)return {error:'Sweep is cooling down.'};
    if(t+15000>=showMs)return {error:'Too late to sweep.'};
    g.sweep={zone,at:t+15000,until:t+25000};
    g.sweepReady=t+30000;
    return {note:'Sweep '+zone+' in 15s. Slings clear the stripe.'};
  }
  if(verb==='return'){
    g.pendingReply=reply===g.reply?null:{reply,at:Math.max(t+3000,g.returnHold)};
    return {note:'Return · '+reply};
  }
  g.pending=verb===g.mode&&zone===g.zone?null:{mode:verb,zone,at:Math.max(t+3000,g.hold)};
  return {note:verb+' · '+zone};
}
export function clearZone(g,zone){
  if(g.zone===zone)Object.assign(g,{zone:null,mode:'open',hold:0});
  if(g.pending?.zone===zone)g.pending=null;
  if(g.sweep?.zone===zone)g.sweep=null;
}
