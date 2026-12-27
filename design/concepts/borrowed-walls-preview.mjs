// Browser demo for mymio-web/assets/games/borrowed-walls/play.html. From the Lyv root:
// npx --yes esbuild@0.28.2 design/concepts/borrowed-walls-preview.mjs --bundle --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/borrowed-walls/borrowed-walls-preview.bundle.js
// Ship LICENSE and public/vendor/three/LICENSE together in licenses.txt beside the bundle.
import {walls as game} from '../../src/games/borrowed-walls.mjs';
import {RULES as r, CARDS, goods, deadlines} from '../../src/games/borrowed-walls-rules.mjs';
import {quote, parseOrder, productive} from '../../src/games/borrowed-walls-orders.mjs';
import {createWalls} from '../../public/games/borrowed-walls-stage.js';

const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text};
const params=new URLSearchParams(location.search);
for(const radio of document.querySelectorAll('[name=players]')){
  if(radio.value===params.get('players'))radio.checked=true;
}
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');

const frames=['wide','tall'].map(id=>createWalls(el(id),{manual:true}));
const names=['moonTV','scone','c0ffee','pixel','ggOats','lurkMode','boba','loafFPS','nori','chillCat'];
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
const root=document.querySelector('main');
let state,players,owner,crew,paused,ready,lastSent,previous,plan,menu;
const self=()=>state.seats.get(owner);
const player=()=>players[owner-1];
const issue=(n,cmd)=>game.act(state,cmd,{player:players[n-1]});
const seconds=t=>Math.ceil(t/1000)+'s';

// The other families get ordinary orders, never free stock or guaranteed wins.
// Leave a real gap on the first approach. On raid two it's the beam in the film.
function sendNeighbours(){
  const raid=state.raid;
  const available=[...state.seats.values()].filter(h=>h.n!==owner&&!(raid.hit===4&&h.n===4));
  for(const [index,f] of raid.fronts.entries()){
    const reserve=index===0?[2,3,1,2,2][raid.hit-1]:index===1&&raid.hit===4?3:0;
    const cmd='!watch '+f.id,order=parseOrder(cmd);
    let left=f.need-reserve;
    while(left>0){
      let choice,points=0;
      for(const h of available){
        if(h.dispatch)continue;
        const q=quote(state,h.n,order);
        if(q.ok&&q.strength<=left&&q.strength>points){
          choice=h;points=q.strength;
          if(points===left||q.favour)break;
        }
      }
      if(!choice||issue(choice.n,cmd).error)break;
      left-=points;
    }
  }
}

function schedule(){
  const events=[];
  const at=(t,run)=>events.push({t,run});
  for(let i=0;i<CARDS.length;i++){
    const {scoutAt,hornAt,impactAt}=deadlines(i+1);
    at(scoutAt);
    at(hornAt);
    at(impactAt);
    if(players.length===1)continue;
    if(i)at(scoutAt-9000,()=>{
      for(const h of state.seats.values()){
        if(h.n!==owner)issue(h.n,'!make '+goods[(h.n+i-1)%goods.length]);
      }
    });
    at(hornAt-4000,sendNeighbours);
    if(i===3){
      at(hornAt+2000,()=>issue(4,'!strip G4'));
      at(impactAt+20000,()=>issue(4,'!mend'));
    }
    at(impactAt+12000,()=>{
      if(self().coldAt)issue(8,'!host '+owner);
    });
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
function recommendation(w,list){
  const h=self(),suggest=cmd=>list.some(c=>c.cmd===cmd);
  if(w.ending)return ['','Play again to try a different defence.'];
  if(h.eliminated)return ['','Your household was lost. Reset to try again.'];
  if(h.mendAt)return ['!me','Your family is repairing the cottage. Watch for the roof to return.'];
  const host=list.find(c=>c.cmd.startsWith('!host '));
  if(host)return [host.cmd,host.cmd==='!host self'?'Ask the abbey for shelter, then repair in 18 seconds.':
    'Offer your bed to a neighbour. Work pauses for 24 seconds. Your next watch gains one defender.'];
  if(h.coldAt)return ['!mend','You have '+seconds(h.coldAt-state.t)+' to get inside. Start a repair or wait for house 08 to offer shelter.'];
  if(h.roof==='hosted')return ['!mend','Your family is safe. Mend the roof to free the bed and start making supplies again.'];
  if(h.dispatch?.kind==='strip')return ['!me','Your beam is committed to '+h.dispatch.frontId+'. Get inside after the attack.'];
  if(w.phase==='prep')return ['!me','Check your house, then advance to the next scout flags.'];
  const f=w.fronts[0];
  if(!f)return ['!me',w.hint];
  const watch='!watch '+f.id,strip='!strip '+f.id,make='!make '+f.good;
  if(suggest(strip)&&w.hit===2&&players.length>1)return [strip,'The gate needs three points. Sacrifice your roof with '+strip+' or risk a broken bolt.'];
  if(h.dispatch)return ['!me','Your guard is bound for '+h.dispatch.frontId+'. Each missed site breaks a bolt.'];
  if(!suggest(watch))return ['!me',w.hint];
  if(w.hit===2&&players.length>1&&!h.roofUsed&&w.phase==='scout')return ['!me','Wait for the horn to see how many beams the gate needs. Use Next event to step ahead.'];
  if(!h.shelf.some(x=>x.good===f.good)&&w.t+r.firstCraftMs<=w.safeAt&&productive(h)&&h.trade===f.good)
    return ['!me','Let the workshop finish '+f.good+' before sending a guard to '+f.id+'.'];
  if(!h.shelf.some(x=>x.good===f.good)&&w.t+r.firstCraftMs<=w.safeAt&&suggest(make))
    return [make,'Make '+f.good+' for '+f.id+'. A matching supply adds a point to your guard.'];
  return [watch,'Send a guard to '+f.id+'. Travel takes eight seconds. Keep at least one bolt through the fifth assault.'];
}
function choices(list,recommend){
  list.sort((a,b)=>Number(b.cmd===recommend)-Number(a.cmd===recommend));
  const key=list.map(c=>c.cmd).join(',');
  if(menu===key)return;
  menu=key;
  const current=document.activeElement,inside=el('choices').contains(current);
  const buttons=list.map(({cmd,label})=>{
    const button=document.createElement('button');
    button.type='button';button.textContent=cmd;button.title=label;
    if(cmd.startsWith('!strip'))button.dataset.roof='true';
    button.onclick=()=>send(cmd);
    return button;
  });
  el('choices').replaceChildren(...buttons);
  if(inside)(buttons.find(b=>b.textContent===current.textContent)||buttons[0]||el('reset')).focus({preventScroll:true});
  el('message').placeholder=list[0]?.cmd||'Reset to retry';
  for(const field of el('chat').elements)field.disabled=!list.length;
}
function render(){
  const view=game.view(state),w=view.scene.walls,h=self(),stats=game.stats(state,player()).personal;
  root.dataset.ms=w.t;
  frames.forEach((frame,i)=>frame.update({...view,phase:w.ending?'ended':'open',
    scene:{...view.scene,crew,viewport:{portrait:i===1}}}));
  show('identity','You · House '+h.address);
  const work=h.mendAt?'Repair '+stats.Repair:h.coldAt?'Cold '+stats.Cold:h.host?'Sheltered by '+(h.host==='abbey'?'abbey':String(h.host).padStart(2,'0')):
    h.dispatch?stats.Order:h.eliminated?'Lost':h.trade+' · '+stats.Production;
  show('location',work);
  show('status',view.stats.slice(0,2).join(' · ')+(stats.Shelf?' · Shelf '+stats.Shelf:''));
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!w.ending;
  show('reset',w.ending?'Play again':'Reset');
  const list=game.playerChoices(state,player());
  const [recommend,advice]=recommendation(w,list);
  show('advice',advice);
  if(w.ending){
    show('outcome',w.reason+' · '+view.stats.join(' · '));
    show('feedback',h.points+' defence · '+h.rescues+' rescues');
  }
  choices(list,recommend);
}
function send(raw){
  if(state.ending)return;
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  const response=game.query(state,player(),cmd)?.replace(' · !leave','');
  if(response||cmd==='!join'){
    if(cmd==='!join')game.locate(state,player());
    show('feedback',response||'You already own house '+self().address+'.');
    return render();
  }
  if(!game.parse(state,cmd))return show('feedback','Choose a command below or type !help.');
  if(performance.now()-lastSent<r.actionMs)return show('feedback','Wait 0.8 seconds between orders.');
  const result=issue(owner,cmd);
  if(result.error)return show('feedback',result.error);
  lastSent=performance.now();
  if(ready){ready=paused=false;previous=performance.now()}
  game.locate(state,player());
  show('feedback',result.note+(paused?' Resume or step ahead.':''));
  render();
}
function reset(){
  state=game.create({random:()=>0});
  const size=Number(document.querySelector('[name=players]:checked').value);
  owner=size===20?17:size;
  players=Array.from({length:size},(_,i)=>{
    const p={key:'local-'+i,label:i+1===owner?'You':names[i%names.length]+(i+11)};
    game.join(state,p,{});
    return p;
  });
  crew=players.map((p,i)=>({number:i+1,label:p.label}));
  plan=schedule();tick(deadlines(1).scoutAt);game.locate(state,player());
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
el('reset').onclick=reset;
for(const input of document.querySelectorAll('[name=players]'))input.onchange=reset;
el('pause').onclick=()=>{
  ready=false;paused=!paused;previous=performance.now();
  show('feedback',paused?'Paused. Give an order or step to the next event.':'Defend Rookford until dawn.');
  render();
};
el('skip').onclick=()=>{
  ready=false;paused=true;
  const h=self();
  const work=productive(h)?Math.max(h.hostUntil,state.t)+h.nextWorkMs-h.workMs:null;
  const times=[plan[0]?.t,work,h.dispatch?.dueAt,h.coldAt,h.mendAt].filter(t=>t>state.t);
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
