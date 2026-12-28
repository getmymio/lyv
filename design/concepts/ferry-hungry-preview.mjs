// Browser demo for mymio-web/assets/games/ferry-hungry/play.html. From the Lyv root:
// npx --yes esbuild@0.28.2 design/concepts/ferry-hungry-preview.mjs --bundle --define:import.meta.url=document.baseURI --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/ferry-hungry/ferry-hungry-preview.bundle.js
// Ship LICENSE and public/vendor/three/LICENSE together in licenses.txt beside the bundle.
import {ferry as game} from '../../src/games/ferry-hungry.mjs';
import {RULES as r,RECIPES} from '../../src/games/ferry-hungry-rules.mjs';
import {parseOrder,quote} from '../../src/games/ferry-hungry-orders.mjs';
import {createFerry} from '../../public/games/ferry-hungry-stage.js';

const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text};
const params=new URLSearchParams(location.search);
for(const radio of document.querySelectorAll('[name=players]')){
  if(radio.value===params.get('players'))radio.checked=true;
}
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');

const frames=['wide','tall'].map(id=>createFerry(el(id),{manual:true}));
const names=['moonTV','scone','c0ffee','pixel','ggOats','lurkMode','boba','loafFPS','nori','chillCat'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('main');
let state,players,owner,crew,paused,ready,lastSent,previous,plan,menu;
const self=()=>state.seats.get(owner);
const player=()=>players[owner-1];
const issue=(n,cmd)=>game.act(state,cmd,{player:players[n-1]});
const address=n=>String(n).padStart(2,'0');

// The tutorial starts at the exact 35-passenger choice earned through normal orders.
// The visitor decides what to do with 17's open pan from that point forward.
function schedule(){
  const events=[];
  const at=(t,run)=>events.push({t,run});
  const order=(t,n,cmd)=>at(t,()=>issue(n,cmd));
  const count=players.length;
  if(count===20){
    for(let n=1;n<=20;n++){
      order(13000,n,n%2?'!cook egg':'!cook rice');
      if(n>18)order(34000,n,'!finish');
      else if(n%2)order(34000,n,'!pass '+(n+1));
      if(n<=6){
        order(42000,n,'!cook egg');
        order(45000,n,'!finish rice');
      }
    }
    order(52000,8,'!cook rice');
    order(52000,12,'!rush noodles');
    order(60000,17,'!cook egg');
    at(81000);
    order(84700,11,'!cook egg');
    order(96000,11,'!pass safe');
  }
  at(r.NOODLES_AT);at(r.PRAWN_AT);
  for(const [i,{a,b}] of RECIPES.entries()){
    const start=i*r.LEG;
    at(start+r.LEG);
    if(count===1||(!i&&count===20))continue;
    // Leave a partner open for the visitor. Two pantry servings can also fill the gap.
    const partner=count===20?12:98;
    const others=players.map((_,j)=>j+1).filter(n=>n!==owner&&n!==partner);
    const pairs=Math.floor(others.length/2);
    order(start+5000,partner,'!cook '+b);
    for(let j=0;j<2*pairs;j++){
      order(start+13000,others[j],'!cook '+(j%2?b:a));
      if(!(j%2))order(start+34000,others[j],'!pass '+others[j+1]);
    }
    const remaining=2*count-3*pairs-2-others.length%2;
    for(let j=0;j<remaining;j++){
      order(start+57000,others[j],'!cook '+a+' hold');
      order(start+78000,others[j],'!finish '+b);
    }
    if(others.length%2){
      const extra=others.at(-1);
      order(start+15000,extra,'!cook '+a+' hold');
      order(start+34000,extra,'!finish '+b);
    }
  }
  return events.sort((a,b)=>a.t-b.t);
}
function tick(to){
  while(plan.length&&plan[0].t<=to&&!state.ending){
    const {t,run}=plan.shift();
    game.tick(state,{now:t});
    if(!state.ending)run?.();
  }
  if(!state.ending)game.tick(state,{now:to});
}
function options(){
  const list=game.playerChoices(state,player());
  // The broadcast reserves time for delayed chat. An instant pass still works at 1:21 here.
  if(owner===17&&state.sailing===1&&self().pan?.phase==='open'&&
    !list.some(x=>x.cmd==='!pass 12')&&!quote(state,owner,parseOrder('!pass 12')).error){
    list.unshift({cmd:'!pass 12',label:'Pass to stove 12'});
  }
  let numbered=0;
  return list.filter(x=>!/^!pass \d/.test(x.cmd)||++numbered<=3);
}
function hint(f,list,stats){
  if(f.ending)return 'Play again to try another shift.';
  if(self().eliminated)return 'Two burns closed your stove. Watch the crew finish or reset to play again.';
  const pan=self().pan;
  if(pan?.phase==='committed')return 'Delivery in progress. A partner catches automatically.';
  if(pan?.rush)return 'Deliver before the burn or give up this batch with !cool.';
  if(pan?.intent)return 'Queued '+pan.intent.text+'. A new order during prep replaces it.';
  if(owner===17&&list.some(o=>o.cmd==='!pass 12')&&f.boat===1)
    return 'Pass to 12 for noodles or 08 for the special. '+(f.t<81000?'Use Next event to try the last-second rescue.':'Send !pass 12 now for a rescue.');
  if(list.some(o=>o.cmd==='!garnish '+f.guest.garnish))
    return f.guest.name+' wants '+f.guest.dish+'. Use !garnish '+f.guest.garnish+' before delivery for an extra tip.';
  if(pan?.phase==='prep')return 'Ready in '+stats.Ready+'. Queue a finish now or wait for a partner.';
  if(pan)return players.length===1?'Use the pantry. Each ferry needs at least two actual meals.':
    'Pass to an open partner for two meals. A pantry finish feeds one.';
  if(players.length===1&&f.manifest.real===1)return 'One more dish needed. A bonus box feeds a passenger but cannot replace your second meal.';
  if(f.manifest.served>=f.manifest.target&&f.manifest.real>=2)return 'This boat is fed. Keep cooking for gold or step to departure.';
  return 'Feed the last ferry and one earlier boat. Cook '+RECIPES[f.boat-1].a+' for the '+f.special+' special.';
}
function choices(list){
  const key=list.map(c=>c.cmd).join(',');
  if(menu===key)return;
  menu=key;
  const current=document.activeElement,inside=el('choices').contains(current);
  const buttons=list.map(({cmd,label})=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=cmd;button.title=label;
    if(cmd.startsWith('!rush'))button.dataset.risk='true';
    button.onclick=()=>send(cmd);
    return button;
  });
  el('choices').replaceChildren(...buttons);
  if(inside)(buttons.find(b=>b.textContent===current.textContent)||buttons[0]||el('reset')).focus({preventScroll:true});
  el('message').placeholder=list[0]?.cmd||'Reset to retry';
  for(const field of el('chat').elements)field.disabled=!list.length;
}
function render(){
  const view=game.view(state),f=view.scene.ferry,h=self(),stats=game.stats(state,player()).personal;
  root.dataset.ms=f.t;
  frames.forEach((frame,i)=>frame.update({...view,phase:f.ending?'ended':'open',
    scene:{...view.scene,crew,viewport:{portrait:i===1}}}));
  show('identity','You · Stove '+address(owner));
  show('location',h.pan?.phase==='committed'?stats.Arrival:stats.Pan+(h.pan?.rush?' · '+stats.Heat:''));
  const progress=players.length===1&&f.manifest.real<2?f.manifest.real+'/2 meals':view.stats[1];
  show('status',view.stats[0]+' · '+progress+' · Tips '+stats.Tips+' · Burns '+stats.Scorches+'/2');
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!f.ending;
  show('reset',f.ending?'Play again':'Reset');
  const list=options();
  show('advice',hint(f,list,stats));
  if(f.ending){
    show('outcome',f.reason+' · '+f.history.filter(b=>b.success).length+'/3 ferries fed');
    show('feedback','Meals '+h.dishes+' · Rescues '+h.rescues+' · Partners '+h.partners.size);
  }
  choices(list);
}
function send(raw){
  if(state.ending)return;
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  const response=game.query(state,player(),cmd);
  if(response||cmd==='!join'){
    if(cmd==='!join')game.locate(state,player());
    show('feedback',response||'You already own stove '+address(owner)+'.');
    return render();
  }
  if(!game.parse(state,cmd))return show('feedback','Choose a command below or type !help.');
  if(performance.now()-lastSent<r.COOLDOWN)return show('feedback','Wait 0.8 seconds between orders.');
  const result=issue(owner,cmd);
  if(result.error)return show('feedback',result.error);
  lastSent=performance.now();
  if(ready){ready=paused=false;previous=performance.now()}
  game.locate(state,player());
  show('feedback',self().feedback.text+' · '+cmd+(paused?' Resume or step ahead.':''));
  render();
}
let shift=0;
function reset(){
  state=game.create({seed:shift});
  const size=Number(document.querySelector('[name=players]:checked').value);
  owner=size===20?17:size;
  players=Array.from({length:size},(_,i)=>{
    const p={key:'local-'+i,label:i+1===owner?'You':names[i%names.length]+(i+11)};
    game.join(state,p,{});
    return p;
  });
  crew=players.map((p,i)=>({number:i+1,label:p.label}));
  plan=schedule();tick(size===20?68000:0);game.locate(state,player());
  ready=paused=true;lastSent=-Infinity;
  el('message').value='';
  show('outcome','');
  show('feedback','You have joined. Press Start to run the clock or Next event to play at your own pace.');
  render();
}
el('chat').onsubmit=event=>{
  event.preventDefault();
  send(el('message').value);
  el('message').value='';el('message').focus();
};
el('reset').onclick=()=>{shift++;reset();};
for(const input of document.querySelectorAll('[name=players]'))input.onchange=reset;
el('pause').onclick=()=>{
  ready=false;paused=!paused;previous=performance.now();
  show('feedback',paused?'Paused. Give an order or step to the next event.':'Feed the last ferry and one earlier boat.');
  render();
};
el('skip').onclick=()=>{
  ready=false;paused=true;
  const times=[plan[0]?.t,...[...state.bookings.values()].map(b=>b.dueAt),
    ...[...state.seats.values()].flatMap(s=>[s.pan?.burnAt,s.pan?.readyAt])].filter(t=>t>state.t);
  if(times.length)tick(Math.min(...times));
  show('feedback','Paused. Give an order, resume or step to the next event.');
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
    tick(state.t+delta);
    render();
  }
  requestAnimationFrame(loop);
}
reset();
requestAnimationFrame(loop);
