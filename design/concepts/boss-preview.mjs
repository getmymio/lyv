// Browser demo for mymio-web/assets/games/boss/play.html. From the Lyv root:
// npx --yes esbuild@0.28.2 design/concepts/boss-preview.mjs --bundle --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/boss/boss-preview.bundle.js
// Ship LICENSE and public/vendor/three/LICENSE together in licenses.txt beside the bundle.
import {boss} from '../../src/games/boss.mjs';
import {period, settleMs, showMs, zones} from '../../src/games/boss-rules.mjs';
import {createBoss} from '../../public/games/boss-stage.js';

const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text;};
const selected=name=>document.querySelector('input[name='+name+']:checked').value;
const params=new URLSearchParams(location.search);
for(const input of document.querySelectorAll('input[type=radio]')){
  if(input.value===params.get(input.name))input.checked=true;
}
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');
const frames=['wide','tall'].map(id=>createBoss(el(id),{manual:true}));
const nick=['lofi','clutch','oat','gg','nori','pixel','twitchy','speedy','dizzy','boba','snacc'];
const bodies=['rubber','hook','spring','fuse'];
const controlsBoss=()=>selected('role')==='boss';
const personal=shot=>shot.n===1||shot.loader===1;
const seconds=ms=>Math.ceil(ms/1000)+'s';
let state,players,ready,paused,previous,nextPlan,lastSent,locate,menu,lastResult;

// Only ordinary game inputs. The opening runs through one circuit to put #1
// four seconds from launch, just enough time for a boss to change the return.
function act(n,command){
  return boss.act(state,command,{player:players[n-1]});
}
function plan(circuit){
  const live=zones.filter(z=>state.bells[z]<3);
  if(!live.length)return;
  for(let n=controlsBoss()?1:2;n<=players.length;n++){
    const target=live[(n+circuit)%live.length];
    const launcher=(n+circuit)%4===0?'sling':'cannon';
    act(n,'!'+launcher+' '+target+' '+bodies[(n*3+circuit)%4]);
  }
  if(!controlsBoss()){
    const zone=live[circuit%live.length];
    boss.commandBoss(state,zone==='low'?'!stomp':(circuit%2?'!bat ':'!catch ')+zone);
    boss.commandBoss(state,'!return '+['cannon','sling','drop'][circuit%3]);
    if(players.length>1){
      if(state.offers.has(1))act(2,'!fire 1');
      else act(2,'!offer');
    }
  }
}
function tick(to){
  while(nextPlan<=to&&!state.ending){
    boss.tick(state,{now:state.origin+nextPlan});
    if(!state.ending)plan(Math.floor(nextPlan/period));
    nextPlan+=period;
  }
  if(!state.ending)boss.tick(state,{now:state.origin+to});
  const landed=state.events.findLast(personal);
  if(landed&&landed.id!==lastResult){
    lastResult=landed.id;
    const reversal=['hook','rubber','fuse'].includes(landed.reason);
    const result=reversal?landed.reason+' reversal!':landed.applied?'Hit!':'Defended';
    show('outcome','#1 · '+result+' · '+state.seats.get(1).last);
  }
  if(state.ending){
    show('outcome',state.ending==='won'?'Chat wins! All three bells rang.':'Boss wins! A bell stayed silent.');
    show('feedback','Reset to play again or switch sides and retry.');
  }
}

function hint(){
  if(ready)return controlsBoss()
    ?'Stop the hook. Choose !return drop before #1 launches. Keep one bell silent to win.'
    :'Ring all three bells. Choose !cannon high hook to reverse the boss’s cannon return.';
  return controlsBoss()?'Watch #1. A defence takes at least 3 seconds to change.':'Choose a launch to renew four shots. !me shows your fighter.';
}
function choices(b){
  const live=zones.filter(z=>b.bells[z]<3);
  if(b.ending)return [];
  if(controlsBoss())return ['!return drop','!return cannon','!return sling',
    ...live.flatMap(z=>['!catch '+z,'!bat '+z,'!sweep '+z]),...(live.includes('low')?['!stomp']:[])];
  return boss.playerChoices(state,players[0]).map(x=>x.cmd);
}
function updateMenu(b){
  const items=choices(b),key=items.join();
  if(menu===key)return;
  menu=key;
  const current=document.activeElement,inside=el('choices').contains(current);
  const buttons=items.map(cmd=>{
    const button=document.createElement('button');
    button.type='button';
    button.textContent=cmd;
    button.onclick=()=>send(cmd);
    return button;
  });
  el('choices').replaceChildren(...buttons);
  if(inside)(buttons.find(btn=>btn.textContent===current.textContent)||buttons[0]||el('reset')).focus({preventScroll:true});
  el('message').placeholder=items[0]||'Reset to retry';
  for(const field of el('chat').elements)field.disabled=!items.length;
}

function render(){
  const view=boss.view(state);
  const b=view.scene.boss,p=b.seats[0],g=b.guard;
  frames.forEach((frame,index)=>frame.update({...view,phase:b.ending?'ended':paused?'paused':'open',
    scene:{...view.scene,focus:1,locate,viewport:{portrait:index===1}}}));
  show('identity',controlsBoss()?'You · Boss':'You · Fighter #1');
  const shot=b.flights.find(personal);
  const next=shot?'In flight':p.eliminated?'Out':p.nextAt!=null?'Launch in '+seconds(p.nextAt-b.t):p.active?'Loading':'Renew with !again';
  show('location',b.ending?'Match over':'#1 · '+p.body+' · '+p.launcher+' '+p.target+' · '+next);
  const guard=[g.mode,g.zone,g.reply+' return',g.pending&&g.pending.mode+' '+g.pending.zone+' in '+seconds(g.pending.at-b.t),
    g.pendingReply&&g.pendingReply.reply+' in '+seconds(g.pendingReply.at-b.t)].filter(Boolean);
  show('status',view.stats[0]+' · '+guard.join(' · '));
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!b.ending;
  show('reset',b.ending?'Play again':'Reset');
  updateMenu(b);
}
function send(raw){
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  if(!cmd||state.ending)return;
  const role=selected('role');
  if(cmd==='!help')return show('feedback',controlsBoss()?hint()+' Use !catch, !bat or !sweep with high, mid or low.':boss.query(state,players[0],cmd));
  if(!controlsBoss()&&['!me','!score'].includes(cmd)){
    locate++;
    show('feedback',boss.query(state,players[0],cmd));
    return render();
  }
  if(performance.now()-lastSent[role]<800)return show('feedback','Wait a moment between commands (0.8s).');
  const result=controlsBoss()?boss.commandBoss(state,cmd):act(1,cmd);
  if(result.error)return show('feedback',result.error);
  lastSent[role]=performance.now();
  if(ready){ready=paused=false;previous=performance.now();}
  locate++;
  show('feedback',result.note+(paused?' · Resume to play.':''));
  render();
}
function reset(){
  state=boss.create({now:0});
  state.giantName=controlsBoss()?'You':'BigTopTV';
  players=Array.from({length:Number(selected('players'))},(_,i)=>{
    const p={key:'local-'+i,label:i?nick[i%nick.length]+(12+i):'FighterOne'};
    boss.join(state,p);
    return p;
  });
  boss.commandBoss(state,'!catch high');
  for(let n=1;n<=players.length;n++)act(n,'!cannon '+zones[n%3]+' '+bodies[n%4]);
  nextPlan=period+9000;
  tick(12000);
  act(1,'!cannon high hook');
  if(players.length>1)act(2,'!offer');
  ready=paused=true;
  lastSent={};
  locate=0;
  el('message').value='';
  show('outcome','');
  show('feedback',hint());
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
for(const input of document.querySelectorAll('[name=role]'))input.onchange=()=>{
  state.giantName=controlsBoss()?'You':'BigTopTV';
  el('message').value='';
  if(!state.ending)show('feedback',hint());
  render();
};
el('pause').onclick=()=>{
  ready=false;
  paused=!paused;
  previous=performance.now();
  show('feedback',paused?'Paused. Queue a command or step to the next result.':hint());
  render();
};
el('skip').onclick=()=>{
  const b=boss.view(state).scene.boss;
  const next=b.flights.find(personal)?.due??(b.seats[0].nextAt??b.t+period)+settleMs;
  ready=false;
  tick(Math.min(showMs,next));
  previous=performance.now();
  if(!state.ending)show('feedback',paused?'Paused. Resume or step to the next result.':hint());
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
  if(!paused&&!state.ending&&!document.hidden&&now-previous>=32){
    const dt=Math.min(250,now-previous)*Number(el('speed').value);
    previous=now;
    tick(Math.min(showMs,state.now-state.origin+dt));
    render();
  }
  requestAnimationFrame(loop);
}
reset();
requestAnimationFrame(loop);
