import {arrive,advance,closed,direct,entryError,open,order,park,project,seat} from './boss-show.mjs';
import {available} from './boss-stunts.mjs';
import {parseBoss,parseViewer,zones} from './boss-rules.mjs';

const tips={
  '!again':'Renew four launches','!offer':'Volunteer for a team shot','!me':'Find my fighter','!cancel':'Withdraw before launch',
  '!spawn hook':'Snag a cannon return','!spawn rubber':'Bounce off a bat or sling','!spawn fuse':'Punish a drop','!spawn spring':'Land a hit to place a net'
};
const choice=cmd=>({cmd,label:tips[cmd]??(cmd.startsWith('!fire ')?'Launch volunteer #'+cmd.slice(6):cmd.slice(1))});
const intro='Ring all three bells in 3 minutes. Try !cannon high hook against a cannon return. !me finds your number.';
const help='!join · !cannon high hook · !sling mid · !spawn rubber / hook / fuse / spring · !again renews four shots · !offer then a partner uses !fire NUMBER · !cancel · !me · !game leave';
const menu=['!cannon high hook','!cannon mid','!sling low','!spawn spring'];
const bodies=['hook','fuse','rubber','spring'];
const impact=value=>Number(value.toFixed(4)).toString();
const status=w=>w.eliminated?'Out':w.away?'Away':!w.active?'Parked':w.body+' · '+w.launcher+' '+w.zone;
const count=a=>zones.filter(z=>a.bells[z]>=3).length;
function view(s){
  const a=project(s);
  a.name=s.giantName??'Boss';
  const rings=count(a),guard=a.guard;
  const prompt=a.ending?(a.ending==='won'?'Chat rang all three bells!':'The giant held the ring!'):
    !a.started?'Ring the helmet, belt and boot':a.final?'Final 30s · A blocked solo shot can knock you out':'Ring all three bells';
  const hint=guard.mode==='catch'?'Caught at '+guard.zone+'? Try !spawn '+({cannon:'hook',sling:'rubber',drop:'fuse'}[guard.reply]):
    guard.mode==='stomp'?'!sling low clears the stomp':guard.mode==='bat'?'!spawn rubber bounces off the bat':intro;
  return {scene:{now:s.now,realtime:true,started:a.started,elapsed:a.t,locate:s.locate??0,boss:a},
    choices:menu.map(choice),actions:['!spawn rubber','!spawn fuse','!spawn hook','!offer','!again'].map(choice),
    prompt,hint,help,seconds:0,stats:[rings+'/3 bells',a.seats.filter(w=>w.active).length+' active',Math.ceil(a.remainingMs/1000)+'s']};
}
function next(s,p){
  const w=seat(s,p);
  if(!w||w.eliminated)return null;
  const live=zones.filter(z=>s.bells[z]<3);
  if(!live.length)return null;
  const i=w.n-1;
  return choice('!'+(i%3===2?'sling':'cannon')+' '+live[i%live.length]+' '+bodies[i%4]);
}
function playerChoices(s,p){
  const w=seat(s,p);
  if(!w||w.eliminated)return [];
  const list=['!again',...zones.filter(z=>s.bells[z]<3).flatMap(z=>['!cannon '+z,'!sling '+z]),...bodies.map(b=>'!spawn '+b)];
  if(w.active){
    const pair=s.pairs.get(w.n),offering=s.offers.get(w.n)>s.t;
    if((pair&&!pair.launched)||offering)list.push('!cancel');
    if(available(s,w.n)){
      if(!offering)list.push('!offer');
      for(const [n,until] of s.offers){
        if(n!==w.n&&until>s.t&&available(s,n))list.push('!fire '+n);
      }
    }
  }
  return [...new Set([next(s,p)?.cmd,...list,'!me'].filter(Boolean))].map(choice);
}
function query(s,p,text){
  if(text==='!help')return help;
  if(!['!me','!score'].includes(text))return null;
  const w=p&&seat(s,p);
  if(!w)return closed(s)?'Entry closed. Join the next show.':intro;
  return ['#'+w.n,status(w),impact(w.credit)+' impact',w.remaining+' launches',w.net?'Net from #'+w.net:'',w.last].filter(Boolean).join(' · ');
}
function stats(s,p,v){
  const w=seat(s,p),a=v.scene.boss,d=a.seats.find(x=>x.n===w.n);
  return {personal:{Fighter:status(w),Impact:impact(w.credit),Launches:w.shots,Remaining:w.remaining,
    'Next shot':d?.nextAt!=null?Math.max(0,Math.ceil((d.nextAt-a.t)/1000))+'s':w.eliminated?'Out':w.active?'Loading':'!again',
    Net:w.net?'From #'+w.net:'None',Saves:w.saves,Assists:w.assists,Partner:d?.partner?'#'+d.partner:d?.offerUntil>a.t?'Offering':'Solo',
    'Last result':w.last||'Loading','Floor bonus':w.ticket?({high:'Sling',mid:'Cannon',low:'Any route'}[a.floor]??'Ready'):'None'},shared:{Bells:count(a)+'/3',Guard:a.guard.mode+' '+(a.guard.zone||''),Return:a.guard.reply,Time:Math.ceil(a.remainingMs/1000)+'s'}};
}
function scoreView(s){
  const byKey=new Map();
  for(const [key,n] of s.people)byKey.set(key,Math.round(s.seats.get(n).credit*1000));
  return {best:Math.max(0,...byKey.values()),byKey};
}
export function bossBulletin(scene,end,seen){
  const a=scene.boss,rings=count(a);
  if(!a.started&&!a.seats.length)return null;
  const id=end?'result':a.final?'final':rings?'bell'+rings:'start';
  if(seen.has(id))return null;
  const text=end?(end==='won'?'All three bells rang! Chat wins.':'The giant held! '+rings+'/3 bells.'):
    a.final?'Last 30 seconds. An unprotected block knocks you out. !again renews your orders.':
    rings?rings+'/3 bells! Aim for '+zones.filter(z=>a.bells[z]<3).join(' or ')+'. Try !sling or !cannon with that target.':intro;
  return {id,text};
}
export const boss={
  realtime:true,individual:true,keepProgress:true,capacity:99,
  verbs:['spawn','sling','cannon','offer','cancel','fire','again','me','help'],
  bossVerbs:['catch','bat','return','stomp','sweep'],interactions:['!spawn','!cannon','!sling'],
  create:open,join:arrive,leave:park,closed,view,query,stats,next,playerChoices,scoreView,
  entryError:(s,text,_p,returning)=>entryError(s,text,returning),
  publicNumber:(s,p)=>seat(s,p)?.n,checkout:(s,p)=>({n:seat(s,p).n}),
  canMove:(s,p)=>!seat(s,p)?.eliminated,
  member(s,p){const w=seat(s,p);return w&&{role:w.body,level:1,detail:status(w)+' · '+impact(w.credit)+' impact'};},
  parse:(_s,text)=>parseViewer(text)?text:null,
  act:(s,text,{player})=>order(s,seat(s,player).n,text),
  commandBoss:(s,text)=>parseBoss(text)?direct(s,text):{error:'Choose a valid defence.'},
  tick:(s,{now})=>advance(s,now)
};
