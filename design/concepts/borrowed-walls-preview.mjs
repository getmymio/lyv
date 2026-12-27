// Browser rehearsal for mymio-web/assets/games/empty-saddle/play.html. From Lyv:
// npx --yes esbuild@0.28.2 design/concepts/borrowed-walls-preview.mjs --bundle --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/empty-saddle/empty-saddle-preview.bundle.js
// Ship the bundled licences in licenses.txt beside the demo.
import {walls as game} from '../../src/games/borrowed-walls.mjs';
import {address, dusk, RULES, split, title, travel} from '../../src/games/borrowed-walls-rules.mjs';
import {createWalls} from '../../public/games/borrowed-walls-stage.js';

const el=id=>document.getElementById(id);
const show=(id,value)=>{
  const node=el(id);
  if(node.textContent!==value)node.textContent=value;
};
const root=document.querySelector('main');
const params=new URLSearchParams(location.search);
const sizes=document.querySelectorAll('[name=players]');
const layouts=document.querySelectorAll('button[data-layout]');
const phone=matchMedia('(max-width:820px)');
const short=matchMedia('(min-width:690px) and (max-height:490px)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const views=['wide','tall'].map(id=>createWalls(el(id),{manual:true}));
const names=['moonTV','scone','c0ffee','pixel','ggOats','lurkMode','boba','loafFPS','nori','chillCat'];
const me={key:'envoy1',label:'You'};
let state,crew,envoys,schedule,ready,paused,previous,lastSent,menu,loaded=false;
const rider=()=>state.seats.get(1);
const seconds=ms=>Math.ceil(ms/1000)+'s';

for(const radio of sizes)if(radio.value===params.get('players'))radio.checked=true;
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');

// Start with a reproducible market fair. Reset draws another five-day calendar.
function reset(randomize){
  const size=Number(document.querySelector('[name=players]:checked').value);
  state=game.create({now:0,random:randomize?Math.random:()=>0});
  envoys=Array.from({length:size},(_,i)=>{
    const p=i?{key:'envoy'+(i+1),label:names[i%names.length]+(i+11)}:me;
    game.join(state,p,{});
    return p;
  });
  crew=envoys.map((p,i)=>({number:i+1,label:p.label,name:p.label}));
  // Stagger decisions so the crowd moves throughout the day, even at 99.
  schedule=envoys.slice(1).map((player,i)=>({player,n:i+2,at:1800+i*71}));
  ready=paused=true;lastSent=-Infinity;previous=performance.now();
  el('message').value='';
  show('outcome','');
  show('feedback','You’re envoy 01. Send an order to start.');
  game.locate(state,me);
  render();
}

function tick(to){
  // Step and real time execute the same choices, in the same order.
  while(!state.ending){
    const next=schedule.reduce((first,p)=>p.at<(first?.at??Infinity)?p:first,null);
    if(!next||next.at>to)break;
    game.tick(state,{now:next.at});
    if(state.ending)break;
    const offered=rider().offer===next.n;
    const order=offered?'!pact 1':game.next(state,next.player)?.cmd;
    if(order)game.act(state,order,{player:next.player});
    next.at+=6100+(next.n*503+state.day*191)%4600;
  }
  if(!state.ending)game.tick(state,{now:to});
}

function choices(list){
  const key=list.map(c=>c.cmd).join(',');
  if(menu===key)return;
  menu=key;
  const current=document.activeElement,refocus=el('choices').contains(current);
  const buttons=list.map(({cmd,label})=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=cmd;button.title=label;
    if(cmd==='!bribe'||cmd==='!expose')button.dataset.intrigue='';
    button.onclick=()=>send(cmd);
    return button;
  });
  el('choices').replaceChildren(...buttons);
  if(refocus)(buttons.find(b=>b.textContent===current.textContent)||buttons[0]||el('reset')).focus({preventScroll:true});
  for(const field of el('chat').elements)field.disabled=!buttons.length;
}

function explain(w,h){
  if(w.ending)return 'Reset for a fresh set of decrees and local nobles.';
  const left=w.duskAt-w.t;
  if(left<=RULES.rideMs)return 'Stay put. Your horse cannot reach another estate by dusk.';
  if(left<RULES.sealMs)return 'The clerk has sealed oaths, pacts and bribes. You may still expose a plot.';
  if(travel(state,h))return 'Your influence counts on arrival. An intrigue now applies at '+title(h.site)+'.';
  if(h.pact&&!split(state,h))return 'Ride to separate estates with #'+address(h.pact)+' to activate your pact. Neither ally can be an auditor.';
  if(h.offer)return 'Awaiting #'+address(h.offer)+'. If both envoys stay loyal, split up to gain influence.';
  const estate=w.sites.find(s=>s.id===h.site);
  if(estate.bribes&&!estate.exposed&&!h.intrigueAt)return 'A coin changed hands at '+title(h.site)+'. Exposing every bribe here costs your vote today.';
  return w.card.title+' · '+w.card.detail+'.'+(w.bid?' Council backs '+title(w.bid.house)+' at '+title(w.bid.site)+' (+'+w.bid.strength+').':'');
}

function render(){
  const view=game.view(state),w=view.scene.walls,h=rider();
  // Only name and number cross into the two broadcast layouts.
  const seats=w.seats.map(p=>({...p,label:crew[p.n-1].label}));
  root.dataset.ms=w.t;
  views.forEach((frame,i)=>{
    if(root.dataset.layout===(i?'wide':'tall'))return;
    // The demo controls its own clock. Keep the court readable when stepping
    // through a tally, without the live host's "Waiting for the host" curtain.
    frame.update({...view,phase:w.ending?'ended':'open',
      scene:{...view.scene,walls:{...w,seats},crew,viewport:{portrait:i===1}}});
  });
  show('identity','01 · House '+title(h.house));
  show('location',travel(state,h)?'To '+title(h.site)+' in '+seconds(h.arriveAt-w.t):title(h.site));
  show('status',[h.points+' renown',h.coins+(h.coins===1?' coin':' coins'),
    h.pact?'Pact #'+address(h.pact):h.offer?'Offer #'+address(h.offer):'',
    h.intrigueAt?(h.bribed?'Bribe at ':'Audit at ')+title(h.intrigueAt):''].filter(Boolean).join(' · '));
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!w.ending;
  show('reset',w.ending?'Play again':'Reset');
  show('advice',explain(w,h));
  if(w.ending){
    show('outcome',w.reason);
    show('feedback','You earned '+h.points+' renown.'+(w.mvp?' Top envoy #'+address(w.mvp)+'.':''));
  }
  choices(w.ending?[]:game.playerChoices(state,me));
}

function send(raw){
  if(!loaded||state.ending)return;
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  if(cmd==='!join'){
    game.locate(state,me);
    show('feedback','You already ride as envoy 01.');
    return render();
  }
  const reply=game.query(state,me,cmd);
  if(reply){
    show('feedback',reply);
    return render();
  }
  const order=game.parse(state,cmd);
  if(!order)return show('feedback','Choose an order above or type !help.');
  if(performance.now()-lastSent<800)return show('feedback','Wait 0.8 seconds between orders.');
  const result=game.act(state,order,{player:me});
  if(result.error)return show('feedback',result.error);
  lastSent=performance.now();
  // A practice envoy may reply, but still submits a real reciprocal pact.
  const target=schedule.find(bot=>bot.n===rider().offer);
  if(target)target.at=Math.min(target.at,state.t+1400);
  if(ready){ready=paused=false;previous=performance.now();}
  game.locate(state,me);
  show('feedback',result.note+(paused?' · Paused. Resume or advance to dusk.':''));
  render();
}

function setLayout(which){
  root.dataset.layout=which;
  for(const button of layouts)button.setAttribute('aria-pressed',String(which===button.dataset.layout));
  if(state)render();
}
for(const button of layouts)button.onclick=()=>setLayout(button.dataset.layout);
const initialLayout=()=>setLayout(short.matches?'wide':phone.matches?'tall':'both');
initialLayout();
phone.addEventListener('change',initialLayout);
short.addEventListener('change',initialLayout);
el('chat').onsubmit=e=>{
  e.preventDefault();send(el('message').value);
  el('message').value='';el('message').focus();
};
el('reset').onclick=()=>reset(true);
for(const input of sizes)input.onchange=()=>reset(false);
el('pause').onclick=()=>{
  ready=false;paused=!paused;previous=performance.now();
  show('feedback',paused?'Paused. Issue an order or advance to dusk.':'The court is in session.');
  render();
};
el('skip').onclick=()=>{
  ready=false;paused=true;
  tick(dusk(state));
  const last=state.chronicle.at(-1);
  if(last)show('feedback','Day '+last.day+' · '+(last.winner?'House '+title(last.winner)+' earned the crown.':'No crown awarded.')+' Paused at dawn.');
  render();
};
document.addEventListener('visibilitychange',()=>previous=performance.now());
document.addEventListener('keydown',e=>{
  if(e.repeat&&e.key==='Enter'&&e.target.matches('input,button'))e.preventDefault();
});
function loop(now){
  if(!paused&&!state.ending&&!document.hidden&&now-previous>=(reduced.matches?180:40)){
    const dt=Math.round(Math.min(250,now-previous)*Number(el('speed').value));
    previous=now;
    tick(state.t+dt);
    render();
  }
  requestAnimationFrame(loop);
}
root.inert=true;
Promise.all(views.map(v=>v.ready)).then(()=>{
  loaded=true;
  reset(false);
  el('loading').hidden=true;
  root.inert=false;
  requestAnimationFrame(loop);
}).catch(error=>{
  show('loading','Could not load the court. Reload this page to try again.');
  console.error(error);
});
