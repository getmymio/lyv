import {bindBossKeys} from './boss-keys.js';
import {alternateCost} from './boss-champions.js';

// Host-only surface. Move the existing renderer into the dialog, so opening it
// never restarts the round, creates a second camera or changes the OBS output.
export function bossController(root,round,champ,submit){
  const arena=root.querySelector('.gm-preview'), trigger=root.querySelector('[data-gm=fight]');
  const dialog=document.createElement('dialog');
  dialog.className='gm-ring';
  dialog.setAttribute('aria-label','Fight as boss');
  dialog.innerHTML=`<div class="gm-fight-seat" tabindex="0" role="application" aria-label="Boss keyboard controls" aria-describedby="gm-inputs gm-chains gm-powers gm-finisher" aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown A S D F G E R Q Escape"></div>
    <div class="gm-fight-bar">
      <span id="gm-inputs">← → move · twice to dash · ↑ jump · ↓ duck<br>A jab · S kick · D heavy · F guard · G catch</span>
      <span id="gm-chains">A A S Flurry · A S D Skybreaker<br>S A D Gatecrash · A D S Heel Wheel</span>
      <span id="gm-powers"><span title="${champ.effect}">E · ${champ.signature} at 40</span><br><span title="${champ.alternateEffect}">R · ${champ.alternate} at ${alternateCost}</span></span>
      <span id="gm-finisher">↓ S sweep · ↓ ←/→ D rush · Q at 100<br><span role="status"></span></span>
      <button type="button" class="small">Exit · Esc</button>
    </div>`;
  root.append(dialog);
  const seat=dialog.firstElementChild, message=dialog.querySelector('[role=status]');
  const marker=document.createComment('Boss preview');
  let chain=Promise.resolve(),until=0,live=true;
  // Preserve edge order even for key taps in the same browser frame. Never
  // replay stale strikes after the machine wakes or a connection stalls.
  function send(packet){
    const at=performance.now();
    chain=chain.then(async()=>{
      if(packet.held.length&&(!live||!dialog.open||performance.now()-at>400))return;
      await submit({action:'bossInput',round,...packet});
    }).catch(e=>{
      if(!live||!dialog.open)return;
      message.textContent=e.message;
      until=performance.now()+1200;
    });
  }
  const off=bindBossKeys(seat,send);
  function leave(){
    if(!dialog.open)return;
    seat.blur();
    marker.replaceWith(arena);
    dialog.close();
    trigger.focus({preventScroll:true});
  }
  dialog.querySelector('button').onclick=leave;
  dialog.oncancel=e=>{e.preventDefault();leave();};
  seat.onblur=e=>{if(!e.relatedTarget&&document.hasFocus())queueMicrotask(leave);};
  seat.onclick=()=>seat.focus();
  function open(){
    if(dialog.open)return;
    arena.before(marker);
    seat.append(arena);
    dialog.showModal();
    seat.focus({preventScroll:true});
    send({held:[],press:null,activate:true});
  }
  function update(v){
    const b=v.scene.boss;
    if(v.phase!=='open')leave();
    if(!dialog.open||performance.now()<until)return;
    const f=b.fight;
    const value=!b.started?'Waiting for !join':b.loadInMs?'Get ready':!f.active?'Press ← or → to take control':
      (f.move?.label||(f.guard?'Guard':f.crouch?'Crouching':f.y?'Airborne':f.facing<0?'Facing left':'Facing right'))+' · '+f.meter+'/100';
    if(message.textContent!==value)message.textContent=value;
  }
  return {open,update,leave,destroy(){live=false;leave();off();dialog.remove();}};
}
