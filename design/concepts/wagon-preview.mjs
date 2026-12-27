// Rebuild from the Lyv root using the command in where-the-wagons-were.html.
import {wagons} from '../../src/games/wagons.mjs';
import {STOP,GIFTS,SUPPER,END,route} from '../../src/games/wagons-route.mjs';
import {createWagons} from '../../public/games/wagons-stage.js';

const el = id => document.getElementById(id);
function show(id,text) {
  const target=el(id);
  if(target.textContent!==text) target.textContent=text;
}
const me = {key:'local-1'};
const frames = ['wide','tall'].map(id => createWagons(el(id)));
// Drive both renderers from one playhead, including pause and fast forward.
globalThis.__wagonsCapture = true;
let state, crew, orders, paused = false, turn = 0, previous, lastChoices;
const names = ['puddle','birch','koala','soup','sprout','toast','pebble','fern','taco','pixel','maple'];
const recipes = [['fish','plant','pond'],['fish','forage','nest'],['plant','forage','garden']];

// Other wagons make ordinary chat moves. No mutating seats or manufacturing results.
function schedule(count) {
  const queue = [];
  for (let n=2; n<=count; n++) {
    const player = {key:'local-'+n};
    route.forEach((stop,i) => {
      const t = i*STOP, ticket = state.ticketBase+i;
      const start = n===2 ? 0 : n===3 ? 700 : (n*7919+i*6101)%60500;
      function send(at,verb,arg='') {
        queue.push({at:t+at,player,n,verb,command:('!'+verb+' '+ticket+' '+arg).trim()});
      }
      send(start,'gift',(n+i)%2?'pack':'new');
      const act = start + 1600 + n*193%4000;
      if(n%9===0) send(act,'echo');
      else if(i===0) send(act,'row');
      else if(i===1) {
        send(act,'water');
        send(act+(n%2?3400:8000),'pick');
      } else send(act,'beam');
      send(act+14900+n*317%8500,'trail');
      const [a,b,home] = recipes[(n+i)%3];
      const gather = n===3 ? 1800 : (n*3923+i*2131)%(GIFTS-29000);
      send(gather,a);
      send(gather+9200+n*119%4000,b);
      send(gather+24000, 'build',home);
    });
  }
  return queue.sort((a,b)=>b.at-a.at);
}

function advance(to) {
  const before=state.seats.get(1);
  const {rescued,task}=before;
  const gathering=before.nature.action;
  const stop=state.index;
  while (orders.length && orders.at(-1).at<=to) {
    const {at,verb,n,command,player} = orders.pop();
    wagons.tick(state,{now:at});
    const w=state.seats.get(n);
    let text=command;
    if(verb==='beam') text+=' '+w.signal;
    if(verb==='trail') text+=' '+route[state.index].sites.find(x=>x[1]===w.clue)?.[0];
    if(wagons.parse(state,text)) wagons.act(state,text,{player});
  }
  wagons.tick(state,{now:to});
  if(state.ending) {
    show('feedback',state.ending+' · '+state.stops.filter(s=>s.won).length+' of 3 stops won. Reset for a new trip.');
  } else if(stop!==state.index) {
    el('message').value='';
    show('feedback','New stop. Give one tool and keep the other.');
  } else if(!rescued&&before.rescued) {
    show('feedback','Your '+before.guest+' is safe. Match “'+before.clue+'” to a landmark on the map.');
  } else if(task!=='ripe'&&before.task==='ripe') {
    show('feedback','Your fruit is ripe. Pick it to bring your guest home.');
  } else if(gathering&&!before.nature.action) {
    show('feedback','You brought back a '+before.nature.items.at(-1)+'. Collect another material to build a home.');
  }
}

function render() {
  const view=wagons.view(state);
  const b=view.scene.wagons, done=b.phase==='ended';
  frames.forEach((frame,i)=>frame.update({...view,turn,phase:paused?'paused':done?'ended':'open',
    scene:{...view.scene,crew,focus:1,viewport:{portrait:i===1}}}));
  show('pause',paused?'Resume':'Pause');
  el('pause').disabled=done;
  el('skip').disabled=state.t>=SUPPER;
  show('skip',b.stop===3?'Go to supper':'Next stop');
  show('location',b.ending||b.title+' · Ticket '+b.ticket);
  const w=b.seats[0],job=wagons.stats(state,me,view).personal;
  show('status',[job.Guest,'Packed '+job.Pack,w.clue&&!w.found?'Clue · '+w.clue:'',w.signal?'Signal · '+w.signal:'',
    w.nature.action?job.Nature:'',...w.nature.items,...w.nature.homes].filter(Boolean).join('  /  '));
  const choices=[...wagons.playerChoices(state,me).map(x=>x.cmd),'!me','!help'];
  const key=choices.join(',');
  if(lastChoices!==key) {
    lastChoices=key;
    el('message').placeholder=choices[0];
    const buttons=choices.map(cmd=>{
      const button=document.createElement('button');
      button.type='button';
      button.textContent=cmd;
      button.onclick=()=>chat(cmd);
      return button;
    });
    const current=document.activeElement;
    const inside=el('choices').contains(current);
    el('choices').replaceChildren(...buttons);
    if(inside)(buttons.find(btn=>btn.textContent===current.textContent)||buttons[0]).focus({preventScroll:true});
  }
}
function chat(text) {
  const cmd=text.trim().toLowerCase().replace(/\s+/g,' ');
  if(!cmd)return;
  const query=wagons.query(state,me,cmd);
  let answer=query;
  if(!answer) {
    if(cmd==='!join') answer='You already have wagon #1.';
    else if(!wagons.parse(state,cmd)) answer='Unknown command. Try an action below or type !help.';
    else {
      const result=wagons.act(state,cmd,{player:me});
      answer=result.error||result.note;
    }
  }
  turn++;
  el('feedback').textContent=answer;
  render();
}
function reset() {
  const count=Number(document.querySelector('[name=players]:checked').value);
  state=wagons.create({now:0,random:()=>.48});
  crew=Array.from({length:count},(_,i)=>{
    wagons.join(state,{key:'local-'+(i+1)});
    return {number:i+1,label:i?names[i%names.length]+(i+13):'You'};
  });
  orders=schedule(count);
  advance(count>1?4800:0);
  paused=false;
  previous=performance.now();
  el('message').value='';
  el('feedback').textContent='Give the bell for a dog or the lamp for a duck. Choose a command or type your own.';
  render();
}
el('chat').onsubmit=event=>{
  event.preventDefault();
  chat(el('message').value);
  el('message').value='';
  el('message').focus();
};
el('reset').onclick=reset;
document.querySelectorAll('[name=players]').forEach(control=>control.onchange=reset);
el('pause').onclick=()=>{
  paused=!paused;
  previous=performance.now();
  render();
};
el('skip').onclick=()=>{
  advance((state.index+1)*STOP);
  previous=performance.now();
  render();
};
document.querySelectorAll('[data-expand]').forEach(button=>{
  button.onclick=async()=>{
    const canvas=el(button.dataset.expand).firstElementChild;
    try { await canvas.requestFullscreen(); }
    catch { canvas.classList.add('expanded'); el('close').hidden=false; el('close').focus(); }
  };
});
el('close').onclick=()=>{
  document.querySelector('.expanded')?.classList.remove('expanded');
  el('close').hidden=true;
};
document.addEventListener('keydown',e=>{if(e.key==='Escape')el('close').click()});
document.addEventListener('visibilitychange',()=>previous=performance.now());
function loop(now) {
  const dt=now-previous;
  if(!document.hidden&&!paused&&state.t<END&&dt>=32){
    previous=now;
    advance(Math.min(END,state.now+Math.min(dt,250)*Number(el('speed').value)));
    render();
  }
  requestAnimationFrame(loop);
}
reset();
requestAnimationFrame(loop);
