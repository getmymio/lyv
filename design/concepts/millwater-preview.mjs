// Browser demo for mymio-web/assets/games/millwater/play.html. From the Lyv root:
// npx --yes esbuild@0.28.2 design/concepts/millwater-preview.mjs --bundle --define:import.meta.url=document.baseURI --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/millwater/millwater-preview.bundle.js
// Ship LICENSE and public/vendor/three/LICENSE together in licenses.txt beside the bundle.
import {millwater as game} from '../../src/games/millwater.mjs';
import {rules} from '../../src/games/millwater-rules.mjs';
import {createMillwater} from '../../public/games/millwater-stage.js';

const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text;};
const selected=name=>document.querySelector('input[name='+name+']:checked').value;
const params=new URLSearchParams(location.search);
for(const input of document.querySelectorAll('input[type=radio]')){
  if(input.value===params.get(input.name))input.checked=true;
}
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');
const frames=['wide','tall'].map(id=>createMillwater(el(id),{manual:true}));

const names=['moonTV','scone','c0ffee','pixel','ggOats','lurkMode','boba','tinyTTV','nori','chillCat'];
const jobs={B:'mill',P:'works',A:'depot',K:'kiln'};
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('main');
let state,players,owner,ready,paused,previous,lastSent,locate,menu,plan,crew;
const self=()=>state.seats.get(owner);
const clock=ms=>Math.ceil(ms/1000)+'s';
function issue(n,cmd){
  return game.act(state,cmd,{player:players[n-1]});
}

// The neighbours use the same legal commands as the player. Nobody can
// place an order on your block. The 20-seat town follows the guide's A4 route.
function schedule(){
  const orders=[];
  const add=(t,n,cmd)=>{if(n!==owner)orders.push({t,n,cmd})};
  for(let n=1;n<=players.length;n++){
    const type=players.length===20?'BPABPABKAKBPABPABPAK'[n-1]:'BPABPABPAK'[(n-1)%10];
    add(0,n,'!build '+jobs[type]);
    add([3,6,10].includes(n)?62000:60000,n,'!floor 2');
    if(players.length===99){
      add(120000,n,'!works tram');
      if(type!=='K')add(180000,n,'!upgrade');
    }
  }
  if(players.length===20){
    add(120000,8,'!fit oven');
    for(const n of [1,2,11,12])add(150000,n,'!works tram');
    for(const n of [1,12])add(280000,n,'!upgrade');
  }
  return orders.sort((a,b)=>a.t-b.t);
}
function tick(to){
  while(plan.length&&plan[0].t<=to&&!state.ending){
    const {t,n,cmd}=plan.shift();
    game.tick(state,{now:t});
    if(!state.ending)issue(n,cmd);
  }
  if(!state.ending)game.tick(state,{now:to});
  if(!state.ending&&players.length===20&&self().mode==='power'&&state.seats.get(8).fit==='oven'
      &&state.seats.get(8).mode==='bricks'&&!state.seats.get(8).switchTo&& !plan.some(o=>o.cmd==='!mode bread')){
    // Leave the change in demand visible before the baker responds.
    plan.push({t:state.t+8000,n:8,cmd:'!mode bread'});
    plan.sort((a,b)=>a.t-b.t);
  }
}
function advice(city){
  const p=self();
  if(city.ending)return 'Play again to try a different business or town size.';
  if(!p.business&&!p.job)return 'Start with !build mill for bread. Works supply power and depots provide road access.';
  if(p.pending)return 'Your next project is queued. A new order replaces it. Use Next event to advance time.';
  if(p.floors===1&&p.job?.cmd!=='!floor 2'&&state.t<rules.freeze)return 'Queue !floor 2 for two credits. Building starts when the money arrives.';
  if(players.length===20&&p.business==='mill'&&!p.fit&&p.job?.cmd!=='!fit dynamo')
    return 'Ward A needs power. Use !fit dynamo on your mill, then !mode power.';
  if(p.fit==='dynamo'&&p.mode==='bread'&&state.grid.wards[p.index].power<0)return 'Switch your mill with !mode power. Watch what happens to the bread supply.';
  if(players.length===20&&p.mode==='power'&&state.seats.get(8).mode==='bricks')return 'Your neighbour at A8 will fire up an oven to replace the missing bread.';
  if(city.t>=rules.survey&&city.spans<city.required)return 'Help complete the tram line with !works tram. A kiln can supply bricks for a second span.';
  if(!p.upgraded&&p.business&&!p.job&&city.t>=rules.survey)return 'Use !upgrade to double output before the evening rush.';
  if(city.t<rules.survey)return 'The tram survey opens with 4:00 left. Keep building or jump ahead with Next event.';
  return 'Keep '+city.target+' floors lit at 0:15 and 0:00 on the clock. Finish all '+city.required+' spans before departure.';
}
function updateMenu(city){
  const list=game.playerChoices(state,players[owner-1]);
  const p=self();
  const recommend=!p.business&&!p.job?'!build mill':p.floors===1&&!p.pending?'!floor 2':
    players.length===20&&p.business==='mill'&&!p.fit?'!fit dynamo':
    p.fit==='dynamo'&&p.mode==='bread'?'!mode power':city.t>=rules.survey&&city.spans<city.required?'!works tram':'!upgrade';
  const rank=cmd=>cmd===recommend?0:cmd==='!me'?2:p.business&&cmd.startsWith('!build')?3:1;
  list.sort((a,b)=>rank(a.cmd)-rank(b.cmd));
  const key=JSON.stringify(list);
  if(key===menu)return;
  menu=key;
  const current=document.activeElement,inside=el('choices').contains(current);
  const buttons=list.map(({cmd,label})=>{
    const b=document.createElement('button');
    b.type='button';
    b.textContent=cmd;
    b.title=label;
    b.onclick=()=>send(cmd);
    return b;
  });
  el('choices').replaceChildren(...buttons);
  if(inside)(buttons.find(btn=>btn.textContent===current.textContent)||buttons[0]||el('reset')).focus({preventScroll:true});
  el('message').placeholder=list[0]?.cmd||'Reset to retry';
  for(const field of el('chat').elements)field.disabled=!list.length;
}
function render(){
  const v=game.view(state),city=v.scene.millwater,p=self();
  root.dataset.ms=city.t;
  frames.forEach((frame,i)=>frame.update({...v,phase:city.ending?'ended':paused?'paused':'open',
    scene:{...v.scene,crew,focus:owner,locate,viewport:{portrait:i===1}}}));
  show('identity','You · '+p.address);
  show('location',(p.mode||'Cottage')+' · '+p.wallet+' cr · '+p.lit+'/'+p.floors+' lit');
  const job=p.job?p.job.cmd+' · '+clock(p.job.end-city.t):'';
  show('status',[job,p.pending?'Queued '+p.pending.canonical:'',p.missing?'Needs '+p.missing:''].filter(Boolean).join(' · ')||v.stats.slice(0,2).join(' · '));
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!city.ending;
  show('reset',city.ending?'Play again':'Reset');
  show('advice',advice(city));
  if(city.ending){
    show('outcome',city.reason+' · '+city.lit+'/'+city.target+' lit · '+city.spans+'/'+city.required+' track');
    show('feedback',p.marks+' contribution marks'+(p.gold?' · Gold seal':''));
  }
  updateMenu(city);
}
function send(raw){
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  if(!cmd||state.ending)return;
  const response=game.query(state,players[owner-1],cmd);
  if(response||cmd==='!join'){
    locate++;
    show('feedback',response||'You already own '+self().address+'. Choose a business.');
    return render();
  }
  if(!game.parse(state,cmd))return show('feedback','Choose a command below or type !help.');
  if(performance.now()-lastSent<800)return show('feedback','Wait 0.8 seconds between orders.');
  const result=issue(owner,cmd);
  if(result.error)return show('feedback',result.error);
  lastSent=performance.now();
  if(ready){ready=paused=false;previous=performance.now()}
  locate++;
  show('feedback',result.note+(paused?' · Resume to play.':''));
  render();
}
function reset(){
  state=game.create({seed:0,stakes:'crew'});
  const size=Number(selected('players'));
  owner=size===20?4:1;
  players=Array.from({length:size},(_,i)=>{
    const p={key:'local-'+i,label:i+1===owner?'You':names[i%names.length]+(i+11)};
    game.join(state,p,{now:0});
    return p;
  });
  crew=players.map((p,i)=>({number:i+1,label:p.label}));
  plan=schedule();tick(0);
  ready=paused=true;locate=0;lastSent=-Infinity;
  el('message').value='';
  show('outcome','');
  show('feedback','Light two floors per business on average and finish the tram. Choose a command to play.');
  render();
}
el('chat').onsubmit=event=>{
  event.preventDefault();
  send(el('message').value);
  el('message').value='';
  el('message').focus();
};
el('reset').onclick=reset;
for(const input of document.querySelectorAll('[name=players]'))input.onchange=reset;
el('pause').onclick=()=>{
  ready=false;
  paused=!paused;
  previous=performance.now();
  show('feedback',paused?'Paused. Queue a command or step to the next event.':'Send a command to change your block.');
  render();
};
el('skip').onclick=()=>{
  ready=false;
  const nextGrant=(Math.floor(state.t/rules.grantEvery)+1)*rules.grantEvery;
  const times=[nextGrant,rules.duration,...rules.inspections,self().job?.end,plan[0]?.t].filter(t=>t>state.t);
  tick(Math.min(...times));
  previous=performance.now();
  show('feedback',paused?'Paused. Resume or step to the next event.':'Time advanced to the next event.');
  render();
};
for(const button of document.querySelectorAll('[data-expand]'))button.onclick=async()=>{
  const canvas=el(button.dataset.expand).firstElementChild;
  try{await canvas.requestFullscreen();}
  catch{canvas.classList.add('expanded');el('close').hidden=false;el('close').focus();}
};
el('close').onclick=()=>{
  const expanded=document.querySelector('.expanded');
  if(!expanded)return;
  expanded.classList.remove('expanded');
  el('close').hidden=true;
  document.querySelector('[data-expand='+expanded.parentElement.id+']').focus();
};
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')el('close').click();
  if(e.repeat&&e.key==='Enter'&&e.target.matches('input,button'))e.preventDefault();
});
document.addEventListener('visibilitychange',()=>previous=performance.now());

function loop(now){
  if(!paused&&!state.ending&&!document.hidden&&now-previous>=(reduced.matches?250:40)){
    const delta=Math.round(Math.min(250,now-previous)*Number(el('speed').value));
    previous=now;
    tick(Math.min(rules.duration,state.t+delta));
    render();
  }
  requestAnimationFrame(loop);
}
reset();
requestAnimationFrame(loop);
