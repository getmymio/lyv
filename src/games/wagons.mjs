import {route,STOP,GIFTS,SUPPER,END,open,advance,order,goals,partnerFor,canHunt,
  ticket,phase,elapsed,closed,parse,entryError,arrive,park} from './wagons-route.mjs';
import {natureOrders,natureVerbs} from './wagons-nature.mjs';

const seat=(s,p)=>s.seats.get(s.people.get(p?.key));
const choice=cmd=>({cmd,label:cmd.slice(1)});
const role={lamp:'Light the table',bell:'Ring for supper',kite:'Raise the banner',scope:'Spot the last guest'};
const gift=(s,side)=>'!gift '+ticket(s)+' '+side;
const sites=s=>route[s.index].sites;
const goodTrail=p=>p.stamps.filter(stamp=>stamp.found).length;

function projectSeat(s,p){
  const {n,parked,pack,gift,side,guest,rescued,partner,clue,found,marks,misses,out,loaned}=p;
  return {n,parked,pack,gift,side,guest,rescued,partner,clue,found,marks,misses,out,loaned,
    task:p.task,taskAt:p.taskAt,taskMs:p.task==='ripe'?0:p.taskDue===null?null:p.taskDue-s.t,signal:p.signal,
    giftAt:p.giftAt,rescueAt:p.rescueAt,foundAt:p.foundAt,
    nature:{...p.nature,items:[...p.nature.items],homes:[...p.nature.homes],visitors:[...p.nature.visitors]},
    echoMs:p.echoAt===null?null:p.echoAt-s.t,retryMs:Math.max(0,p.retryAt-s.t),
    stamps:p.stamps.map(stamp=>({...stamp})),missed:p.missed,trailReady:canHunt(s,p),job:role[pack]};
}

function rescueCommands(s){
  const id=ticket(s);
  return [['!row '+id],['!water '+id,'!pick '+id],sites(s).map(([place])=>'!beam '+id+' '+place)][s.index];
}
function publicCommands(s){
  if(s.t>=SUPPER)return ['!me','!score'];
  const id=ticket(s),cmd=[];
  if(!closed(s))cmd.push('!join');
  if(elapsed(s)<GIFTS)cmd.push(gift(s,s.index?'new':'bell'),gift(s,s.index?'pack':'lamp'));
  cmd.push('!lend '+id,'!echo '+id);
  cmd.push(...(s.index===2?['!beam '+id+' <place>']:rescueCommands(s)));
  if(s.chairs)cmd.push('!trail '+id+' <place>');
  if(elapsed(s)<GIFTS)cmd.push('!fish '+id,'!forage '+id,'!plant '+id,'!build '+id+' <home>');
  return [...cmd,'!me','!help'];
}

export function project(s){
  const {title,craft}=route[s.index];
  const seats=Array.from(s.seats.values(),p=>projectSeat(s,p));
  const eligible=s.stakes==='high'&&s.t>=SUPPER?seats.filter(p=>!p.out&&goodTrail(p)):[];
  const most=Math.max(0,...eligible.map(goodTrail));
  return {
    started:s.origin!==null,closed:closed(s),stakes:s.stakes,rate:s.rate,elapsedMs:s.t,remainingMs:END-s.t,
    stop:s.index+1,ticket:ticket(s),title,phase:phase(s),giftMs:Math.max(0,GIFTS-elapsed(s)),
    stopMs:Math.max(0,STOP-elapsed(s)),craft,sites:sites(s).map(([place,clue])=>({place,clue,found:s.sites.has(place)})),
    seats,habitats:seats.reduce((n,p)=>n+p.nature.homes.length,0),
    chairs:s.chairs,...goals(s),wins:s.stops.filter(x=>x.won).length,dishes:s.stops.filter(x=>x.dish).length,
    stops:s.stops.map(x=>({...x})),commands:publicCommands(s),lastEvent:s.lastEvent&&{...s.lastEvent},
    ending:s.ending,legacy:structuredClone(s.legacy),showHelp:false,
    huntWinners:eligible.filter(p=>goodTrail(p)===most).map(p=>p.n)
  };
}

function playerChoices(s,p){
  const w=seat(s,p),id=ticket(s);
  if(!w||w.parked||s.t>=SUPPER)return [];
  const nature=elapsed(s)<GIFTS?natureOrders(w,id):[];
  if(!w.gift)return elapsed(s)>=GIFTS?[]:[gift(s,route[s.index].craft),gift(s,w.pack),...nature].map(choice);
  const commands=[];
  const partner=partnerFor(s,w);
  if(partner)commands.push('!lend '+id+' '+partner.n);
  if(!w.rescued&&w.echoAt===null){
    if(w.task==='growing'||w.task==='ripe')commands.push('!pick '+id);
    if(w.task===null){
      if(w.signal)commands.push('!beam '+id+' '+w.signal,...sites(s).filter(([place])=>place!==w.signal).map(([place])=>'!beam '+id+' '+place));
      else commands.push(rescueCommands(s)[0]);
    }
    if(!w.task||w.task==='growing'||w.task==='ripe')commands.push('!echo '+id);
  }
  if(canHunt(s,w))for(const [place] of sites(s))commands.push('!trail '+id+' '+place);
  return [...commands,...nature].map(choice);
}
function next(s,p){
  const w=seat(s,p);
  if(!w||s.t>=SUPPER)return null;
  if(!w.gift&&elapsed(s)<GIFTS)return choice(gift(s,w.n%2?route[s.index].craft:w.pack));
  return playerChoices(s,p)[0]??null;
}
function view(s){
  const a=project(s),id=a.ticket;
  const prompt=a.ending||(!a.started?'Help the guests get home for supper':
    a.phase==='travel'?'Finish a favour before departure':a.title+' · '+a.chairs+'/'+a.target+' seated');
  const choices=(s.t>=SUPPER?[]:elapsed(s)<GIFTS?[gift(s,'new'),gift(s,'pack')]:['!lend '+id,'!echo '+id]).map(choice);
  const actions=['!lend '+id,'!echo '+id,...rescueCommands(s),...a.sites.map(x=>'!trail '+id+' '+x.place),
    ...(a.phase==='travel'?[]:['!fish '+id,'!forage '+id,'!plant '+id])].map(choice);
  const hint='Give one tool, keep the other. Answer a neighbour or echo your own gift.';
  const help=s.t>=SUPPER?a.ending+' · !me for your guests':
    [a.title+' #'+id,elapsed(s)<GIFTS?'!gift '+id+' new gives '+a.craft+', !gift '+id+' pack gives your tool':'Gifts closed',
     '!lend '+id+' [wagon] or !echo '+id,rescueCommands(s).join(' / '),'!trail '+id+' '+a.sites.map(x=>x.place).join('/'),
     '!fish '+id+' → reed, !forage '+id+' → berry, !plant '+id+' → bloom. !build '+id+' pond, nest or garden',
     '!me to find your wagon','!game leave to park'].join(' · ');
  return {scene:{now:s.now,realtime:true,started:a.started,elapsed:s.t,locate:s.locate,wagons:a},
    choices,actions:s.t>=SUPPER?[]:actions,prompt,hint,help,seconds:0,
    stats:[a.chairs+'/'+a.target+' chairs',a.wins+'/3 stops',a.dishes+'/3 dishes']};
}

function advice(s,p,w){
  if(s.t>=SUPPER)return role[w?.pack??'lamp'];
  if(w?.task==='rowing')return 'Rowing across';
  if(w?.task==='queued')return 'Harvest queued';
  if(w?.task==='beaming')return 'Lighting the beacon';
  const cmd=next(s,p)?.cmd;
  if(cmd?.startsWith('!trail '))return 'Match the clue to a landmark';
  if(cmd)return cmd;
  if(w?.echoAt)return 'Waiting for echo';
  if(w?.retryAt>s.t)return 'Wait for your next try';
  if(!w?.gift||w.missed||w.loaned)return 'Wait for the next stop';
  return 'Wait for a neighbour';
}
function query(s,p,text){
  if(text==='!help')return view(s).help;
  if(text!=='!me'&&text!=='!score')return null;
  const w=seat(s,p);
  if(!w)return closed(s)?'Intake closed.':'Type !join to take a wagon.';
  const guests=w.stamps.length;
  return ['Wagon #'+w.n,w.pack,guests+(guests===1?' guest':' guests'),w.partner?'With #'+w.partner:'',
    canHunt(s,w)?w.clue:'',w.signal?'Signal '+w.signal:'',advice(s,p,w),
    w.nature.items.join(' + '),w.nature.homes.join(' + ')].filter(Boolean).join(' · ');
}
function member(s,p){
  const w=seat(s,p);
  if(!w)return null;
  return {role:role[w.pack],level:1+w.stamps.length,detail:'#'+w.n+' · '+w.pack+' · '+w.stamps.length+' guests'};
}
function stats(s,p,v){
  const a=v.scene.wagons,w=seat(s,p);
  const clue=w?.found??(w?.missed?'Missed this stop':w?.retryAt>s.t?'Retry in '+Math.ceil((w.retryAt-s.t)/s.rate/1000)+'s':w?.clue||'Rescue first');
  const job=advice(s,p,w);
  const nature=w?.nature;
  const natureStep=nature?.action?nature.action+' · '+Math.ceil((nature.due-s.t)/s.rate/1000)+'s':
    s.t>=SUPPER?'Home':elapsed(s)>=GIFTS?'Travelling':w?natureOrders(w,a.ticket)[0]??'All done':'Join first';
  return {personal:{Pack:w?.pack??'lamp',Guest:w?.guest?w.guest+(w.partner?' + #'+w.partner:w.rescued?' seated':' waiting'):'Choose a gift',
    Supplies:nature?.items.join(', ')||'Empty',Homes:nature?.homes.join(', ')||'None yet',Nature:natureStep,
    ...(w?.signal?{Signal:w.signal}:{}),
    Stamps:w?.stamps.map(x=>x.guest).join(', ')||'None yet',Trail:clue,'Next step':job,
    ...(s.stakes==='high'?{Hunt:w?.out?'Crew only':a.huntWinners.includes(w?.n)?'Lantern winner':(w?.misses??0)+'/2 misses'}:{})},
    shared:{Stop:a.title,Chairs:a.chairs+'/'+a.target,Dishes:a.dishes+'/3',Journey:a.wins+'/3 stops',
      Departure:s.t>=SUPPER?'At supper':!a.started?'Waiting':Math.ceil(a.stopMs/s.rate/1000)+'s'}};
}

function scoreView(s){
  const byKey=new Map();
  for(const [key,n] of s.people)byKey.set(key,s.seats.get(n).marks);
  return {best:Math.max(0,...byKey.values()),byKey};
}
export function wagonsBulletin(scene,end,seen){
  const a=scene.wagons;
  if(!a.started)return null;
  const id=a.ending?'end':a.ticket+(a.phase==='travel'?'-leave':a.chairs?'-clue':'-start');
  if(seen.has(id))return null;
  let text=a.title+' · '+a.commands.join(' · ');
  if(a.ending)text=a.ending+' · '+a.wins+' stops · '+a.dishes+' dishes';
  else if(a.chairs&&a.phase==='gift')text='Match your clue with a landmark · !trail '+a.ticket+' '+a.sites.map(x=>x.place).join(' / ')+' · !me for your wagon';
  return {id,text};
}

export const wagons={
  realtime:true,individual:true,keepProgress:true,capacity:99,
  verbs:['gift','lend','echo','trail','row','water','pick','beam','me','help',...natureVerbs],
  interactions:['!gift','!lend','!echo','!trail','!row','!water','!pick','!beam'],
  create:open,join:arrive,leave:park,closed,entryError,view,query,member,stats,playerChoices,next,scoreView,
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  parse:(s,text)=>parse(text)?text:null,
  act:(s,text,{player})=>order(s,seat(s,player),text),
  tick:(s,{now})=>advance(s,now)
};
