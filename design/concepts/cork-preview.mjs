// Offline demo. From Lyv, copy LICENSE as licenses.txt and public/games/cork-*.webp beside the bundle.
// npx --offline --yes esbuild@0.28.2 design/concepts/cork-preview.mjs --bundle --format=iife --define:import.meta.url=document.baseURI --minify --legal-comments=inline --outfile=../mymio-web/assets/games/cork/cork-preview.bundle.js
import {cork as game} from '../../src/games/cork.mjs';
import {createCork} from '../../public/games/cork-stage.js';

const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text};
const root=document.querySelector('main');
const params=new URLSearchParams(location.search);
const views=['wide','tall'].map(id=>createCork(el(id),{manual:true}));
const me={key:'local1',label:'You'};
const names=['ggOats','pixel','misty','hexTV','lurk','ivy','m0th','crisp','briar','soup','nightowl'];
const compact=matchMedia('(max-width:820px)');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const markets=el('market'),speed=el('speed');
const sizes=[...document.querySelectorAll('[name=players]')];
for(const radio of sizes)if(radio.value===params.get('players'))radio.checked=true;
for(const select of [markets,speed])if([...select.options].some(o=>o.value===params.get(select.id)))select.value=params.get(select.id);
let state,players,crew,orders,ready,paused,previous,menu,loaded=false;
let selection=params.get('layout');
function layout(){
  const chosen=['wide','tall','both'].includes(selection)?selection:compact.matches?'tall':'both';
  root.dataset.layout=chosen;
  for(const button of document.querySelectorAll('button[data-layout]'))button.setAttribute('aria-pressed',String(button.dataset.layout===chosen));
  if(loaded)render();
}
function plan(){
  // Stagger the local crowd. All bots use the game's own recommendations,
  // including recalls and mends. Skipping resolves the same orders as waiting.
  orders=players.slice(1).map((player,i)=>({player,at:state.now+1300+(i*5897+state.service*773)%18600}))
    .sort((a,b)=>a.at-b.at);
}
function reset(replay){
  const n=Number(sizes.find(r=>r.checked).value);
  // On first play the courier gets the bell job, reproducing the guide.
  let draws=0;
  const firstJob=()=>draws++<2 ? .09 : Math.random();
  state=game.create({now:0,campaign:markets.value,random:replay?Math.random:firstJob});
  players=Array.from({length:n},(_,i)=>i?{key:'local'+(i+1),label:names[i%names.length]+(i+9)}:me);
  players.forEach(p=>game.join(state,p));
  crew=players.map((p,i)=>({number:i+1,label:p.label}));
  game.query(state,me,'!me');
  menu=null;previous=performance.now();ready=paused=true;
  el('message').value='';
  show('feedback','Choose a brew to begin. Your latest order counts at the bell.');
  plan();render();
}
function advance(to){
  while(!state.result&&state.now<to){
    const next=orders[0];
    const end=Math.min(to,state.deadline,next?.at??Infinity);
    const service=state.service,previousSilver=state.people.get(me.key).silver;
    game.tick(state,{now:end});
    if(state.result){show('feedback',state.result.note);break}
    if(state.service!==service){
      const delta=state.people.get(me.key).silver-previousSilver;
      show('feedback','Bell '+service+' · '+(delta>0?'+':'')+delta+' silver for you. '+(state.lastEvent?.text??''));
      plan();
    }else if(next?.at===end){
      orders.shift();
      for(let j=0;j<2;j++){
        const cmd=game.next(state,next.player)?.cmd;
        if(!cmd)break;
        game.act(state,cmd,{player:next.player});
        if(!/^!(mend|recall)/.test(cmd))break;
      }
    }
  }
}
function choices(){
  const items=game.playerChoices(state,me);
  const key=items.map(i=>i.cmd+i.label).join('|');
  if(key===menu)return;
  menu=key;
  const parent=el('choices'),focused=parent.contains(document.activeElement),cmd=document.activeElement?.dataset.cmd;
  const buttons=items.filter(item=>item.cmd!=='!help').map(item=>{
    const b=document.createElement('button'),cost=document.createElement('small');
    b.type='button';b.dataset.cmd=item.cmd;
    b.textContent=item.cmd;cost.textContent=item.label;
    b.append(cost);
    if(/^!(recall|mend)/.test(item.cmd))b.className='remedy';
    b.onclick=()=>send(item.cmd);
    return b;
  });
  parent.replaceChildren(...buttons);
  if(focused)(buttons.find(b=>b.dataset.cmd===cmd)??buttons[0]??el('reset')).focus({preventScroll:true});
  el('message').placeholder=items[0]?.cmd??'!score';
  for(const input of el('chat').elements)input.disabled=!!state.result;
}
function render(){
  const v=game.view(state),s=v.scene.cork;
  const phase=state.result?'ended':paused&&!ready?'paused':'open';
  for(const [i,view] of views.entries()){
    if(root.dataset.layout===(i?'wide':'tall'))continue;
    view.update({...v,phase,scene:{...v.scene,crew,viewport:{portrait:!!i}}});
  }
  const stats=game.stats(state,me),p=stats.personal;
  show('ticket','Ticket '+s.ticket+' · '+(s.ending||s.guest||'Final returns'));
  show('purse','01 · You · '+p.Purse+' · '+p.Citations+' citations');
  show('dose',s.slots[0].status==='closed'?'Licence lost. Watch the results or start again.':state.result?
    'Final purse · '+p.Purse:'Order · '+p['Queued dose']+'   /   Remedy · '+p.Remedy);
  show('job',state.result?s.ending:s.slots[0].warning?'Your potion interfered with a job. '+p.Liability+'. Resolve it before this bell.':
    s.jobs.length?'Next job · '+s.jobs.join(' / '):'Resolve outstanding warnings before the last bell.');
  show('goal',players.length===1?'Earn 55 silver to win.':'Earn the most silver to win.');
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!state.result;
  root.dataset.ticket=s.ticket;
  choices();
}
function send(text){
  if(state.result)return;
  const cmd=text.trim().toLowerCase();
  const reply=game.query(state,me,cmd==='!join'?'!me':cmd);
  if(reply){
    show('feedback',reply);
    if(cmd==='!help')el('rules').open=true;
  }else{
    const error=game.orderError(state,cmd,me)??game.act(state,cmd,{player:me}).error;
    if(error)show('feedback',error);
    else{
      if(ready){ready=paused=false;previous=performance.now()}
      show('feedback',cmd+' accepted. '+(paused?'Resume or advance to the next bell.':'Change it any time before the bell.'));
    }
  }
  render();
}
el('chat').onsubmit=event=>{event.preventDefault();send(el('message').value);el('message').value=''};
el('pause').onclick=()=>{paused=!paused;ready=false;previous=performance.now();render()};
el('skip').onclick=()=>{ready=false;paused=true;advance(state.deadline);render()};
el('reset').onclick=()=>reset(true);
for(const control of [...sizes,markets])control.onchange=()=>reset(true);
for(const button of document.querySelectorAll('button[data-layout]'))button.onclick=()=>{selection=button.dataset.layout;layout()};
compact.addEventListener('change',layout);
document.addEventListener('visibilitychange',()=>{
  previous=performance.now();
  if(document.hidden&&loaded&&!paused&&!state.result){paused=true;render()}
});
function loop(now){
  if(!paused&&!state.result&&!document.hidden&&now-previous>=40){
    const dt=Math.max(0,Math.min(300,now-previous))*Number(speed.value);
    previous=now;
    const sec=Math.floor(state.now/1000),pending=orders.length,turn=state.service;
    advance(state.now+dt);
    if(turn!==state.service||pending!==orders.length||state.result||sec!==Math.floor(state.now/1000))render();
    else if(!reduced.matches)views.forEach((view,i)=>{if(root.dataset.layout!==(i?'wide':'tall'))view.drawAt(state.now)});
  }
  requestAnimationFrame(loop);
}
layout();
Promise.all(views.map(v=>v.ready)).then(()=>{
  if(views.some(v=>v.canvas.dataset.ready!=='true'))throw Error('Artwork unavailable');
  loaded=true;reset(false);root.inert=false;requestAnimationFrame(loop);
}).catch(()=>{show('feedback','Could not open the workshop. Reload this page with the artwork beside it.')});
