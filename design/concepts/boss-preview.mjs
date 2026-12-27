// Browser demo for mymio-web/assets/games/boss/play.html. From the Lyv root:
// npx --yes esbuild@0.28.2 design/concepts/boss-preview.mjs --bundle --format=iife --minify --legal-comments=inline --outfile=../mymio-web/assets/games/boss/boss-preview.bundle.js
// Copy LICENSE to licenses.txt beside the bundle. Art and controls are included offline.
import {boss} from '../../src/games/boss.mjs';
import {keyboard} from '../../src/games/boss-show.mjs';
import {period, settleMs, showMs, zones} from '../../src/games/boss-rules.mjs';
import {createBoss} from '../../public/games/boss-stage.js';
import {bindBossKeys} from '../../public/games/boss-keys.js';
import {champions,championFor,alternateCost} from '../../public/games/boss-champions.js';
import {faceSheet} from '../../public/games/boss-faces.js';

const costs={e:40,r:alternateCost,q:100};
const el=id=>document.getElementById(id);
const show=(id,text)=>{if(el(id).textContent!==text)el(id).textContent=text;};
const selected=name=>document.querySelector('input[name='+name+']:checked').value;
const params=new URLSearchParams(location.search);
let champion=championFor(params.get('champion'));
// Reuse the game's three-by-three portrait atlas in roster order.
document.documentElement.style.setProperty('--faces','url('+faceSheet+')');
function facePosition(fighter){
  const index=champions.indexOf(fighter);
  return (index%3)*50+'% '+Math.floor(index/3)*50+'%';
}
for(const input of document.querySelectorAll('input[type=radio]')){
  if(input.value===params.get(input.name))input.checked=true;
}
if([...el('speed').options].some(o=>o.value===params.get('speed')))el('speed').value=params.get('speed');
const frames=['wide','tall'].map(id=>createBoss(el(id),{manual:true}));
const nick=['lofi','clutch','oat','gg','nori','pixel','twitchy','speedy','dizzy','boba','snacc'];
const bodies=['rubber','hook','spring','fuse'];
const personal=shot=>shot.n===1||shot.loader===1;
const seconds=ms=>Math.ceil(ms/1000)+'s';
let state,players,ready,paused,previous,nextPlan,lastSent,locate,menu,lastResult,bossMode,botReady;
const pads=[...el('pad').querySelectorAll('[data-key]')];
const touches=new Map();
let held=[],physical=[],lastHeld=0,feedbackUntil=0;

// Both roles share the live simulation. Only the opposite side is scripted.
function act(n,command){
  return boss.act(state,command,{player:players[n-1]});
}
function plan(circuit){
  const live=zones.filter(z=>state.bells[z]<3);
  if(!live.length)return;
  for(let n=bossMode?1:2;n<=players.length;n++){
    const target=live[(n+circuit)%live.length];
    const launcher=(n+circuit)%4===0?'sling':'cannon';
    act(n,'!'+launcher+' '+target+' '+bodies[(n*3+circuit)%4]);
  }
  if(!bossMode&&players.length>1){
    if(state.offers.has(1))act(2,'!fire 1');
    else act(2,'!offer');
  }
}
function advance(to){
  // Viewer mode uses ordinary fighting keys too. Stop at each decision even
  // when fast-forwarding, so the first hook can always reverse the catch.
  const run=at=>boss.tick(state,{now:state.origin+at});
  if(bossMode||to===0)return run(to);
  while(state.now<state.origin+to&&!state.ending){
    const shot=state.flights.find(f=>!f.resolved&&f.contactAt-160>=Math.max(state.t,botReady));
    const next=shot?shot.contactAt-160:state.t+500;
    run(Math.min(to,next));
    if(!shot||state.ending||state.t!==next)continue;
    botReady=next+2200;
    if(shot.id%3===0)continue;
    const face=shot.side<0?'left':'right';
    const press=shot.id%3===1?'g':shot.zone==='high'?'d':shot.zone==='mid'?'a':'s';
    keyboard(state,{held:[face],press:face});
    keyboard(state,{held:press==='s'?['down','s']:[press],press});
    keyboard(state,null);
  }
}
function tick(to){
  while(nextPlan<=to&&!state.ending){
    advance(nextPlan);
    if(!state.ending)plan(Math.ceil(nextPlan/period));
    nextPlan+=period;
  }
  if(!state.ending)advance(to);
  const landed=!bossMode&&state.events.findLast(personal);
  if(landed&&landed.id!==lastResult){
    lastResult=landed.id;
    const reversal=['hook','rubber','fuse'].includes(landed.reason);
    const result=reversal?landed.reason+' reversal!':landed.applied?'Hit!':'Defended';
    show('outcome','#1 · '+result+' · '+state.seats.get(1).last);
  }
  if(state.ending){
    el('outcome').setAttribute('aria-live','polite');
    show('outcome',state.ending==='won'?'Chat wins! All three bells rang.':champion.name+' wins! A bell stayed silent.');
    show('feedback','Choose Play again to reset, or switch sides.');
    clearInput();
  }
}

function hint(){
  if(bossMode){
    if(ready)return 'Select Start. E · '+champion.signature+' · '+champion.effect;
    if(paused)return 'Paused. Select Resume to fight.';
    return 'Face the shot. Guard just before impact to parry. Click the arena to refocus.';
  }
  return ready?'Ring all three bells. Choose !cannon high hook to reverse the opening catch.'
    :'Choose a launch to renew four volleys. !me shows your fighter.';
}
function updateMenu(b){
  const items=b.ending?[]:boss.playerChoices(state,players[0]).map(x=>x.cmd),key=items.join();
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

// Mirror the small stream timers beside the private pad. Pick a move that
// covers this height without feeding the attacker's reversal.
function coach(b){
  const tips=[];
  if(!paused&&!b.ending&&b.t>=feedbackUntil&&frames.some(x=>x.canvas===document.activeElement)){
    for(const side of [-1,1]){
      const shot=b.flights.find(s=>!s.resolved&&s.side===side&&s.contactAt>b.t);
      if(!shot)continue;
      const key=shot.zone==='low'?(shot.launcher==='sling'?'↓ + F':'↓ + S'):
        shot.zone==='mid'?(shot.body==='rubber'?'S':'A'):shot.body==='fuse'?'S':'D';
      tips.push((side<0?'← ':'→ ')+shot.zone.toUpperCase()+' '+((shot.contactAt-b.t)/1000).toFixed(1)+'s · '+key);
    }
  }
  show('incoming',tips.join('     /     '));
  el('incoming').hidden=!tips.length;
  el('feedback').hidden=!!tips.length;
}
function render(){
  const view=boss.view(state);
  const b=view.scene.boss,p=b.seats[0],f=b.fight;
  const move=f.move?.label||(f.guard?(f.crouch?'Low guard':'Guard'):f.y>0?'Jump':f.crouch?'Crouch':f.vx?'Step':'Ready');
  frames.forEach((frame,index)=>frame.update({...view,phase:b.ending?'ended':paused?'paused':'open',
    scene:{...view.scene,focus:bossMode?null:1,locate,viewport:{portrait:index===1}}}));
  show('pause',ready?'Start':paused?'Resume':'Pause');
  el('pause').disabled=el('skip').disabled=!!b.ending;
  show('reset',b.ending?'Play again':'Reset');
  if(bossMode){
    coach(b);
    show('identity','You · '+champion.name);
    show('location',b.ending?'Match over':(f.facing<0?'← ':'→ ')+move);
    show('status',ready?'Keep one bell silent for three minutes.':[view.stats[0],'Stamina '+Math.round(f.stamina),'Meter '+Math.floor(f.meter),
      'Combo '+f.combo,'Best '+f.best].join(' · '));
    if(!b.ending&&f.last&&f.last.id!==lastResult){
      lastResult=f.last.id;
      const label=f.last.result==='hit'?f.last.label+' hit':f.last.label;
      show('outcome','#'+f.last.n+' · '+f.last.zone+' · '+label);
    }
    for(const button of pads){
      button.disabled=!!b.ending||paused&&!ready;
      const key=button.dataset.key;
      if(costs[key])button.classList.toggle('charged',f.meter>=costs[key]);
    }
    return;
  }
  show('identity','You · Fighter #1');
  const shot=b.flights.find(personal);
  const next=shot?'In flight':p.eliminated?'Out':p.nextAt!=null?'Launch in '+seconds(p.nextAt-b.t):p.active?'Loading':'Renew with !again';
  show('location',b.ending?'Match over':'#1 · '+p.body+' · '+p.launcher+' '+p.target+' · '+next);
  show('status',view.stats[0]+' · '+champion.name+' · '+move);
  updateMenu(b);
}
function send(raw){
  const cmd=raw.trim().toLowerCase().replace(/\s+/g,' ');
  if(bossMode||!cmd||state.ending)return;
  if(cmd==='!help')return show('feedback',boss.query(state,players[0],cmd));
  if(['!me','!score'].includes(cmd)){
    locate++;
    show('feedback',boss.query(state,players[0],cmd));
    return render();
  }
  if(performance.now()-lastSent<800)return show('feedback','Wait a moment between commands (0.8s).');
  const result=act(1,cmd);
  if(result.error)return show('feedback',result.error);
  lastSent=performance.now();
  if(ready){ready=paused=false;previous=performance.now();}
  locate++;
  show('feedback',result.note+(paused?' · Resume to play.':''));
  render();
}
let finishAt=null;
function reset(){
  finishAt=null;
  clearInput();
  bossMode=selected('role')==='boss';
  feedbackUntil=0;
  el('incoming').hidden=true;
  el('feedback').hidden=false;
  document.querySelector('main').classList.toggle('boss',bossMode);
  el('fighter').hidden=!bossMode;
  el('skip').hidden=el('chat').hidden=el('choices').hidden=bossMode;
  // A 99-player crowd can generate eight collisions a second.
  el('outcome').setAttribute('aria-live',bossMode?'off':'polite');
  for(const {canvas} of frames){
    canvas.tabIndex=bossMode?0:-1;
    canvas.setAttribute('role',bossMode?'application':'img');
    canvas.setAttribute('aria-describedby',bossMode?'feedback pad combos':'feedback');
    if(bossMode)canvas.setAttribute('aria-keyshortcuts','ArrowLeft ArrowRight ArrowUp ArrowDown A S D F G E R Q Escape');
    else canvas.removeAttribute('aria-keyshortcuts');
  }
  state=boss.create({now:0,champion:champion.id});
  state.giantName=champion.name;
  show('champion-name',champion.name);
  show('arena',champion.arena);
  el('portrait').style.backgroundPosition=facePosition(champion);
  for(const [key,name,effect] of [['e',champion.signature,champion.effect],['r',champion.alternate,champion.alternateEffect]]){
    const skill=document.querySelector('[data-key='+key+']');
    skill.title=name+' · '+costs[key]+' meter · '+effect;
    skill.setAttribute('aria-label',key.toUpperCase()+' · '+skill.title);
    show(key==='e'?'signature':'alternate',name+' at '+costs[key]);
  }
  show('power-tips','E · '+champion.effect+' R · '+champion.alternateEffect);
  el('choose-fighter').setAttribute('aria-label','Choose fighter. '+champion.name+' · '+champion.arena);
  for(const button of el('fighters').children)button.setAttribute('aria-pressed',String(button.dataset.id===champion.id));
  players=Array.from({length:Number(selected('players'))},(_,i)=>{
    const p={key:'local-'+i,label:i?nick[i%nick.length]+(12+i):'FighterOne'};
    boss.join(state,p);
    return p;
  });
  for(let n=1;n<=players.length;n++)act(n,'!cannon '+zones[n%3]+' '+bodies[n%4]);
  lastResult=null;
  if(!bossMode){
    act(1,'!cannon high hook');
    if(players.length>1)act(2,'!offer');
  }
  // Enter keyboard mode before the crowd is scheduled. Start facing left.
  keyboard(state,{held:[],press:null,activate:true});
  nextPlan=period-1000;
  botReady=0;
  tick(0);
  ready=paused=true;
  lastSent=-Infinity;
  locate=0;
  el('message').value='';
  show('outcome','');
  show('feedback',hint());
  render();
}

// The private keyboard and touch pad feed the same input packet as the desk.
// Touch needs its own held set for chords such as crouch + kick.
function clearInput(){
  touches.clear();
  physical=[];
  held=[];
  for(const button of pads)button.classList.remove('active');
  if(bossMode&&!state.ending)keyboard(state,null);
}
function sendKeys(press){
  lastHeld=state.t;
  const result=keyboard(state,{held,press});
  if(press){
    feedbackUntil=result?.error?state.t+1300:0;
    show('feedback',result?.error||hint());
  }
}
function input(press){
  if(!bossMode||state.ending||paused&&(!ready||!press))return;
  if(ready){ready=paused=false;previous=performance.now();}
  held=[...new Set([...physical,...touches.values()])];
  for(const button of pads)button.classList.toggle('active',held.includes(button.dataset.key));
  sendKeys(press);
}
for(const {canvas} of frames){
  canvas.addEventListener('focus',()=>{
    if(!bossMode)return;
    const dispose=bindBossKeys(canvas,event=>{
      physical=event.held;
      input(event.press);
    });
    canvas.addEventListener('blur',()=>{dispose();clearInput();},{once:true});
  });
}
for(const button of pads){
  const key=button.dataset.key;
  button.onpointerdown=event=>{
    if(event.button!==0||button.disabled)return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    frames[0].canvas.focus({preventScroll:true});
    touches.set(event.pointerId,key);
    input(key);
  };
  button.onlostpointercapture=event=>{
    if(touches.delete(event.pointerId))input(null);
  };
  button.onclick=event=>{
    if(event.detail!==0)return;
    touches.set('click',key);
    input(key);
    touches.delete('click');
    input(null);
  };
}
window.addEventListener('blur',clearInput);

// Keep the same actor in both views. Opening the picker freezes the rules
// clock. Closing it without a change preserves the match, including a pause.
const roster=el('roster');
for(const fighter of champions){
  const button=document.createElement('button');
  button.type='button';
  button.dataset.id=fighter.id;
  const portrait=document.createElement('span');
  portrait.className='boss-face';
  portrait.style.backgroundPosition=facePosition(fighter);
  button.append(portrait);
  for(const [tag,text] of [['strong',fighter.name],['small',fighter.arena],['span',fighter.signature]]){
    const part=document.createElement(tag);
    part.textContent=text;
    button.append(part);
  }
  const description=fighter.lore+' E · '+fighter.signature+' at '+costs.e+'. '+fighter.effect+
    ' R · '+fighter.alternate+' at '+costs.r+'. '+fighter.alternateEffect;
  button.onfocus=button.onpointerenter=()=>show('fighter-info',description);
  button.setAttribute('aria-description',description);
  button.onclick=()=>{
    if(champion.id!==fighter.id){
      champion=fighter;
      reset();
      if(location.protocol==='http:'||location.protocol==='https:'){
        const url=new URL(location.href);
        url.searchParams.set('champion',champion.id);
        history.replaceState(history.state,'',url);
      }
    }
    roster.close();
  };
  el('fighters').append(button);
}
el('choose-fighter').onclick=()=>{
  clearInput();
  roster.showModal();
  el('fighters').querySelector('[aria-pressed=true]').focus();
};
el('fighters').onkeydown=event=>{
  const buttons=el('fighters').children;
  const cols=getComputedStyle(el('fighters')).gridTemplateColumns.split(' ').length;
  const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-cols,ArrowDown:cols}[event.key];
  if(!step)return;
  event.preventDefault();
  const i=Array.prototype.indexOf.call(buttons,event.target);
  buttons[(i+step+buttons.length)%buttons.length].focus();
};
el('close-roster').onclick=()=>roster.close();
roster.onclose=()=>{
  previous=performance.now();
  if(ready)el('pause').focus({preventScroll:true});
  else if(bossMode&&!paused&&!state.ending)frames[0].canvas.focus({preventScroll:true});
};

el('chat').onsubmit=event=>{
  event.preventDefault();
  send(el('message').value);
  el('message').value='';
  el('message').focus();
};
el('reset').onclick=reset;
for(const input of document.querySelectorAll('input[type=radio]'))input.onchange=reset;
el('pause').onclick=()=>{
  ready=false;
  paused=!paused;
  previous=performance.now();
  if(paused)clearInput();
  else if(bossMode)frames[0].canvas.focus({preventScroll:true});
  show('feedback',paused&&!bossMode?'Paused. Queue a command or step to the next result.':hint());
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
  if(bossMode)canvas.focus({preventScroll:true});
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
document.addEventListener('visibilitychange',()=>{
  previous=performance.now();
  if(document.hidden&&bossMode&&!paused&&!state.ending)el('pause').click();
});
function loop(now){
  if(state.ending&&!document.hidden&&finishAt!==Infinity){
    finishAt??=now;
    const elapsed=Math.min(900,now-finishAt);
    for(const frame of frames)frame.drawAt(state.t+elapsed);
    if(elapsed===900)finishAt=Infinity;
  }
  if(!paused&&!state.ending&&!document.hidden&&!roster.open&&now-previous>=15){
    const dt=Math.min(bossMode?100:250,now-previous)*Number(el('speed').value);
    previous=now;
    if(held.length&&state.t+dt-lastHeld>=180)sendKeys(null);
    tick(Math.min(showMs,state.now-state.origin+dt));
    render();
  }
  requestAnimationFrame(loop);
}
const controls=document.querySelectorAll('.tools,.views,#fighter');
for(const group of controls)group.inert=true;
Promise.all(frames.map(frame=>frame.ready)).then(()=>{
  reset();
  for(const group of controls)group.inert=false;
  requestAnimationFrame(loop);
}).catch(error=>{
  show('feedback','The arena could not load. Reload this page to try again.');
  console.error(error);
});
