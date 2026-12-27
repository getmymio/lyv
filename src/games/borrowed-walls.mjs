import {RULES as r,CARDS,goods,sites,address,seat,deadlines,slots} from './borrowed-walls-rules.mjs';
import {open,claim,park,closed,advance} from './borrowed-walls-time.mjs';
import {parseOrder,quote,issue,productive,totals} from './borrowed-walls-orders.mjs';

const intro='Claim a house with !join. Watch for the scout flags.';
const help='!join claims a cottage · !make chain, stakes or bread · !watch a marked site · !strip sends your own roof permanently · !mend rebuilds · !host 17 shelters house 17 · !host self asks the abbey when alone · !me locates you · !score · !leave';
const labels={make:'Change trade',watch:'Send or redirect a guard',strip:'Spend your roof permanently',
  host:'Offer a bed and pause work',mend:'Rebuild your roof',me:'Find my cottage',help:'Show commands',join:'Claim a cottage'};
const choices=['!make stakes','!make bread','!make chain'];
const choice=cmd=>({cmd,label:cmd==='!host self'?'Ask the abbey':labels[cmd.slice(1).split(' ')[0]]});
const active=s=>s.raid&&!s.raid.resolved;
const alive=s=>[...s.seats.values()].filter(h=>!h.eliminated);
const exposed=s=>[...s.seats.values()].filter(h=>h.coldAt).sort((a,b)=>a.coldAt-b.coldAt);
const seconds=ms=>Math.max(0,Math.ceil(ms/1000))+'s';
const score=h=>h.points+h.rescues;

function publicSeat(s,h){
  const {n,address,trade,parked,eliminated,roof,coldAt,mendAt,host,guest,points,rescues}=h;
  let dispatch=null;
  if(h.dispatch){
    const {kind,frontId,sentAt,dueAt,strength,favour}=h.dispatch;
    dispatch={kind,frontId,sentAt,dueAt,strength,favour};
  }
  const pulseAt=h.pulseAt!==null&&s.t<h.pulseAt+6000?h.pulseAt:null;
  return {n,address,trade,parked,eliminated,roof,coldAt,mendAt,host,guest,points,rescues,pulseAt,dispatch,
    working:productive(h)&&h.hostUntil<=s.t,hostUntil:h.hostUntil>s.t?h.hostUntil:null};
}

function publicFronts(s){
  if(!s.raid)return [];
  return s.raid.fronts.map(f=>{
    const {id,good,need}=f;
    if(s.raid.resolved)return {...f,braces:[...f.braces],decisive:[...f.decisive]};
    return {id,good,...(s.t>=s.raid.hornAt?{need}:{}),...totals(s,id)};
  });
}

function guidance(s,fronts){
  if(!s.seats.size)return {hint:intro,commands:['!join','!help']};
  if(s.ending)return {hint:s.reason,commands:[]};
  const commands=[],owners=alive(s).filter(h=>!h.parked);
  function offer(cmd){
    if(commands.length>=3||commands.includes(cmd))return;
    const order=parseOrder(cmd);
    if(!owners.some(h=>quote(s,h.n,order).ok))return false;
    commands.push(cmd);
    return true;
  }
  const danger=exposed(s)[0];
  let hint='Prepare the workshops for the next attack.';
  if(danger){
    hint=danger.address+' needs shelter · '+seconds(danger.coldAt-s.t)+' left';
    offer('!host '+danger.address);
    offer('!host self');
    offer('!mend');
  }
  if(active(s)){
    const targets=fronts.filter(f=>f.need===undefined||f.committed<f.need);
    const f=targets[0];
    if(!danger)hint=!f?'All approaches covered.':f.need===undefined?'Scout flags up. Prepare '+f.good+' for '+f.id+'.':
      s.t>s.raid.safeAt?'Safe send time passed.':f.id+' needs '+(f.need-f.committed)+'. A strip spends your own roof.';
    // A third target must not push the workshop or the roof decision off screen.
    targets.some(target=>offer('!watch '+target.id));
    if(s.phase==='watch'&&s.t<=s.raid.safeAt)targets.some(target=>offer('!strip '+target.id));
    else if(s.phase==='scout'&&s.t+r.firstCraftMs<=s.raid.safeAt)targets.some(target=>offer('!make '+target.good));
    for(const target of targets)offer('!watch '+target.id);
    if(s.raid.hit===CARDS.length)hint='Answer the final bell · '+hint;
  }else if(!danger){
    offer('!mend');
    for(const cmd of choices)offer(cmd);
  }
  if(commands.length<3)commands.push('!me');
  if(!closed(s)&&commands.length<3)commands.push('!join');
  return {commands,hint};
}

function locate(s,p){
  const h=seat(s,p);
  if(!h||s.ending)return;
  if(h.pulseAt===null||s.t-h.pulseAt>=r.actionMs)h.pulseAt=s.t;
  s.locate=(s.locate??0)+1;
  s.locator={n:h.n,label:p.label,hit:active(s)?s.raid.hit:null,until:h.pulseAt+6000};
}
function locator(s){
  const a=s.locator;
  if(!a||a.until<=s.t||s.ending)return null;
  const h=s.seats.get(a.n);
  if(h.parked||h.eliminated)return null;
  const targets=active(s)&&a.hit===s.raid.hit?s.raid.fronts
    .filter(f=>h.dispatch?h.dispatch.frontId===f.id:h.shelf.some(x=>x.good===f.good)).map(f=>f.id):[];
  return {n:a.n,label:a.label,targets,until:a.until};
}

export function project(s){
  const fronts=publicFronts(s);
  const {t,phase,bolts,held,attempted,ending,reason}=s;
  const seats=[...s.seats.values()].map(h=>publicSeat(s,h));
  const timing=deadlines(s.raid?.hit??1);
  return {started:s.origin!==null,closed:closed(s),t,phase,...timing,bolts,held,attempted,
    alive:alive(s).length,seats,fronts,locator:locator(s),events:s.events.map(e=>({...e})),
    ending,reason,chronicle:[...s.chronicle],perfect:!!s.perfect,mastery:!!s.mastery,showHelp:false,
    ...guidance(s,fronts)};
}

function view(s){
  const a=project(s);
  const first=a.seats.length===1?a.seats[0].trade:null;
  return {scene:{now:s.now,started:a.started,realtime:true,elapsed:s.t,locate:s.locate??0,walls:a},
    choices:choices.filter(cmd=>cmd!=='!make '+first).map(choice),actions:a.commands.map(choice),
    seconds:0,prompt:a.ending?a.reason:'Keep Rookford standing until dawn',hint:a.hint,help,
    stats:[a.bolts+' bolts',a.held+'/'+a.attempted+' held',a.alive+'/'+a.seats.length+' families']};
}

function playerChoices(s,p){
  const h=seat(s,p);
  if(!h||s.ending||h.eliminated)return [];
  const targets=active(s)?s.raid.fronts.map(f=>f.id):[];
  const roofs=s.t<=s.raid?.safeAt?targets.map(id=>'!strip '+id):[];
  const orders=['!mend','!host self',...exposed(s).map(h=>'!host '+h.n),
    ...targets.map(id=>'!watch '+id),...choices,...roofs];
  return [...orders.filter(cmd=>quote(s,h.n,parseOrder(cmd)).ok),'!me'].map(choice);
}

function next(s,p){
  const h=seat(s,p);
  if(!h)return null;
  const list=playerChoices(s,p);
  const legal=cmd=>list.find(c=>c.cmd===cmd);
  const rescue=list.find(c=>c.cmd==='!mend'||c.cmd.startsWith('!host '));
  if(rescue)return rescue;
  if(active(s)){
    if(h.dispatch)return null;
    const equip=s.raid.fronts.find(f=>h.shelf.some(x=>x.good===f.good)&&legal('!watch '+f.id));
    if(equip)return legal('!watch '+equip.id);
    const target=s.raid.fronts.find(f=>legal('!watch '+f.id));
    if(target){
      if(s.t+r.firstCraftMs<=s.raid.safeAt&&h.roof==='intact'&&!h.favour){
        if(h.trade===target.good&&productive(h))return null;
        const make=legal('!make '+target.good);
        if(make)return make;
      }
      return legal('!watch '+target.id);
    }
  }
  return list.find(c=>c.cmd.startsWith('!make '))??null;
}

function query(s,p,text){
  if(text==='!help')return help;
  if(text!=='!me'&&text!=='!score')return null;
  const h=seat(s,p);
  if(!h)return closed(s)?'Entry closed. Use !join to reclaim a living household.':intro;
  if(text==='!me')locate(s,p);
  return [h.address,h.trade,h.roof,h.dispatch?.frontId,h.points+' defence',h.rescues+' rescues'].filter(Boolean).join(' · ');
}

function stats(s,p){
  const h=seat(s,p),d=h.dispatch;
  const production=productive(h)?seconds(Math.max(0,h.hostUntil-s.t)+h.nextWorkMs-h.workMs):
    h.shelf.length>=slots(h)?'Shelf full':'Paused';
  const shared={Assault:(s.raid?.hit??1)+'/'+CARDS.length,Bolts:s.bolts,
    Held:s.held+'/'+s.attempted,Families:alive(s).length+'/'+s.seats.size};
  if(h.eliminated)return {personal:{House:h.address,Roof:'lost',Defence:h.points,Rescues:h.rescues},shared};
  return {personal:{House:h.address,Trade:h.trade,Shelf:h.shelf.map(x=>x.good).join(' · ')||'Empty',
    Production:production,Order:d?'!'+d.kind+' '+d.frontId+' · '+(d.dueAt>s.t?seconds(d.dueAt-s.t):'Arrived'):'Home',
    Roof:h.roof,Cold:h.coldAt?seconds(h.coldAt-s.t):'Safe',Repair:h.mendAt?seconds(h.mendAt-s.t):'None',
    Guest:h.guest?address(h.guest):'None',Bed:h.host??(h.bedUsed?'Spent':'Available'),
    Favour:h.favour?'Next watch with '+address(h.favour):d?.favour?'With '+address(d.favour):'None',
    Defence:h.points,Rescues:h.rescues},shared};
}

export function wallsBulletin(scene,end,seen){
  const a=scene.walls;
  if(!a.started)return null;
  const entry=(id,text)=>seen.has(id)?null:{id,text};
  if(end)return entry('end',a.reason+' · '+a.held+'/'+a.attempted+' held · '+a.alive+'/'+a.seats.length+' families');
  const danger=a.seats.find(h=>h.coldAt>a.t);
  if(danger)return entry('rescue'+danger.n,danger.address+' needs shelter. '+a.commands.join(' '));
  if(a.phase==='watch'&&a.t<=a.safeAt){
    const f=a.fronts.find(f=>f.committed<f.need);
    if(f)return entry('warning'+a.hit,sites[f.id[0]]+' needs '+(f.need-f.committed)+'. !watch '+f.id+
      ' defends.'+(a.commands.includes('!strip '+f.id)?' !strip '+f.id+' costs your roof.':''));
  }
  if(a.t<deadlines(1).hornAt)return entry('open',intro);
  return null;
}

export const walls={
  realtime:true,individual:true,keepProgress:true,capacity:r.maxSeats,
  verbs:['make','watch','strip','host','mend','me','help'],interactions:['!make','!watch','!mend','!host'],
  create:open,closed,leave:park,join:(s,p,{returning})=>claim(s,p.key,s.now,returning?.n),
  checkout:(s,p)=>({n:seat(s,p).n}),publicNumber:(s,p)=>seat(s,p)?.n,
  canMove:(s,p)=>!!seat(s,p)&&!seat(s,p).eliminated&&!s.ending,
  entryError(s,cmd,p,returning){
    if(cmd!=='!join')return 'Type !join before giving orders.';
    if(returning)return s.seats.get(returning.n)?.eliminated?'This family was lost to the cold.':null;
    return closed(s)?'New cottages are closed. Use !join to return to your house.':null;
  },
  parse:(_s,text)=>parseOrder(text)?.canonical??null,
  act:(s,text,{player})=>issue(s,seat(s,player)?.n,parseOrder(text)),
  tick:(s,{now})=>advance(s,now),view,stats,query,locate,playerChoices,next,
  scoreView(s){return {best:s.held,byKey:new Map([...s.people].map(([key,n])=>[key,score(s.seats.get(n))]))};},
  member(s,p){
    const h=seat(s,p);
    return {role:h.address+' · '+h.trade,level:1,detail:h.roof+' · '+h.points+' defence · '+h.rescues+' rescues'};
  }
};
