import {html} from '../ui.js';
import {catalogue,packs,artStyle,artNames,illustration,stage,subscribe,resultTitle} from './stage.js';
import {mountPlayerDesk} from './panel-desk.js';

const button=(action,label,style='')=>`<button type="button" class="${style}" data-gm="${action}">${html(label)}</button>`;
const check=(name,title,checked=false)=>`<label class="gm-check"><input type="checkbox" name="${name}" ${checked?'checked':''}> ${title}</label>`;

// Keep catalogue searches useful when a concept shipped under its own title.
const searchTerms={
  arena:'Path of Exile 2 PoE kill-scaling PvP',corners:'Warcraft III Corner wave wars',
  horde:'Vampire Survivors',trade:'Anno 1602',temple:'Zeus Greek city pantheon',
  regiment:'Total War',village:'Life is Feudal Frostpunk',air:'Oxygen Not Included',chaser:'The Wandering Village',climber:'jump king'
};
function library(v) {
  return `<div class="gm-filter">
    <input type="search" placeholder="Find a game" aria-label="Find a game" maxlength="64">
    <select aria-label="Game collection">
      <option value="">All games</option><option value="added">New games</option><option value="classic">First ten</option>
      <option value="neighbours">Neighbourhood</option><option value="cities">Cities and trade</option>
      <option value="rivals">Contests</option><option value="armies">Tactical battles</option><option value="expeditions">Expeditions</option>
    </select>
    <span aria-live="polite"></span>
    </div><div class="gm-library">${Object.entries(catalogue).map(([id,[name,type,story,accent]])=>{
    const {scene,seconds,individual}=v.preview[id];
    return `<button class="gm-card" data-game="${id}" style="--tone:${accent}" type="button">
      <span class="gm-art">${illustration(id)}</span>
      <span class="gm-card-info">
        <span class="gm-kind">${type} · ${artNames[artStyle(id)]} <span>${seconds?seconds+(individual?'s turn':'s vote'):'Instant'}</span></span>
        <strong>${html(name)}</strong><span>${html(story)}</span>
        ${v.records[id]?`<small>${v.records[id]} won</small>`:''}
      </span></button>`;
  }).join('')}</div>`;
}

function settings(v,live){
  return `<div class="panel gm-stack">
    <h2>Round setup</h2>
    ${live?'<small>Connect chat in <a href="#livedesk">Live desk</a>. Only approved commands count. Hiding OBS keeps the game running.</small>':''}
    ${v.seconds?`<label>Round timer<select name="pace">
      <option value="normal">${v.seconds} seconds</option><option value="relaxed">${v.seconds+15} seconds</option>
      <option value="manual">Host closes each turn</option></select></label>
      <small>${v.individual?'Every player locks in one move. The first move starts the clock. Change it before time runs out.':'The first vote starts the clock. Each viewer can change their vote until it closes.'}</small>`:
      '<small>Each valid move plays immediately. Quiet chat pauses progress naturally.</small>'}
    ${check('visible','Show on OBS at start',!live)}
    ${check('anonymous','Replace names with player numbers')}
    ${live?check('bot','Reply in Twitch chat')+'<small>Posts help for !game and points for !score. One reply per 20 seconds across the channel. Requires Twitch chat write access.</small>':''}
    ${button('start',live?'Start live round':'Start rehearsal','primary')}
    ${button('back','Back to games','quiet')}
  </div>`;
}

function rehearsal() {
  return `<div class="panel gm-stack">
    <div class="gm-row"><h2>Try a move</h2>
      <select aria-label="Simulated chatter" name="viewer">
      ${['Cedar','Moss','River','Sky'].map(n=>`<option>${n}</option>`).join('')}</select></div>
    <div class="actions gm-suggestions"></div>
    <form class="gm-chat">
      <input name="chat" aria-label="Chat command" placeholder="Type a command" maxlength="120" autocomplete="off">
      <button class="primary" type="submit">Send</button>
    </form>
    <label class="gm-row">Rehearsal size<select name="size"><option>20</option><option>50</option><option>80</option></select></label>
    ${button('crowd','Add players')}
    ${button('interact','Send crowd to work')}
    <small>Rehearsal chat stays local. Try !game for help, !score for points or !game leave to drop out.</small>
  </div>`;
}

export function mountGames(target,{json,session,mode,send}){
  const live=mode==='live';
  const url=location.origin+'/display?widget=games'+(live?'&source=live':'');
  const link=portrait=>url+(portrait?'&layout=portrait':'&layout=landscape');
  target.innerHTML=`<section class="gm-desk">
    <div class="gm-bar">
      <div><h2></h2><p class="helper"></p></div>
      <div class="actions"><a class="button small quiet" href="/games-help.html" target="_blank" rel="noopener">Host guide ↗</a>
        ${button('copy','Copy 16:9 OBS','small')}
        <a class="button small quiet" target="_blank" rel="noopener" data-monitor="wide">1920 × 1080 ↗</a>
        ${button('portrait','Copy 9:16 OBS','small')}
        <a class="button small quiet" target="_blank" rel="noopener" data-monitor="tall">1080 × 1920 ↗</a></div>
    </div>
    <input class="gm-copy" aria-label="Copy this text" readonly hidden>
    <p role="status" class="gm-feedback"></p><p role="alert" class="gm-warning"></p>
    <div class="gm-area">Loading game library…</div>
  </section>`;
  const root=target.firstElementChild, find=q=>root.querySelector(q), area=find('.gm-area');
  find('[data-monitor=wide]').href=link(false)+'&monitor=1';
  find('[data-monitor=tall]').href=link(true)+'&monitor=1';
  let board,players,latest,selected='',layout='',busy=false,offline=false,closed=false;
  const feedback=(message,error=false)=>{
    find('.gm-feedback').textContent=message;
    find('.gm-feedback').classList.toggle('danger',error);
  };
  async function copy(text){
    const field=find('.gm-copy');
    try {
      await navigator.clipboard.writeText(text);
      feedback('Copied to clipboard.');
    } catch {
      field.hidden=false; field.value=text; field.focus(); field.select();
      feedback('Copy the selected text.');
    }
  }
  function lock(){
    for(const b of area.querySelectorAll('button')) {
      if(b.closest('.gm-player-desk')) continue;
      b.disabled=busy||offline||b.dataset.gm==='resolve'&&!latest.votes||
        b.dataset.gm==='crowd'&&(latest.phase!=='open'||latest.animating||(!latest.simulated&&latest.players>=80))||
        b.dataset.gm==='interact'&&(latest.phase!=='open'||latest.animating)||
        b.dataset.gm==='host'&&(latest.phase!=='open'||latest.votes>0||latest.animating)||
        b.hasAttribute('data-move')&&(latest.phase!=='open'||latest.animating);
    }
  }
  let collection='',query='';
  function filterLibrary(){
    let count=0;
    for(const card of area.querySelectorAll('.gm-card')){
      const id=card.dataset.game;
      const recent=!!catalogue[id][4];
      const visible=(!collection||(collection==='added'?recent:collection==='classic'?!recent:Object.hasOwn(packs[collection],id)))&&
        [...catalogue[id].slice(0,3),artNames[artStyle(id)],searchTerms[id]||''].join(' ').toLowerCase().includes(query.trim().toLowerCase());
      card.hidden=!visible;
      if(visible) count++;
    }
    find('.gm-filter span').textContent=count+' game'+(count===1?'':'s');
  }
  function render(v){
    if (closed || (!offline && latest && v.revision<latest.revision)) return;
    latest=v;
    if(offline) feedback('');
    offline=false;
    find('.gm-warning').textContent=v.warning||'';
    const idle=v.phase==='idle', ended=v.phase==='ended', paused=v.phase==='paused';
    if (!idle) selected='';
    const id=idle?selected:v.id;
    const next=idle?(id||'library'):v.round+(ended?'end':'run');
    if (next!==layout) {
      layout=next;
      board?.destroy(); board=null;
      players?.destroy(); players=null;
      find('.gm-bar h2').textContent=id?catalogue[id][0]:'Choose a chat game';
      find('.gm-bar p').textContent=id?catalogue[id][2]:'Play solo or with chat. Add both OBS sources to show the same round in landscape and portrait.';
      if (!id) {
        area.innerHTML=library(v);
        const search=find('.gm-filter input'),group=find('.gm-filter select');
        search.value=query;group.value=collection;
        search.oninput=()=>{query=search.value;filterLibrary();};
        group.onchange=()=>{collection=group.value;filterLibrary();};
        filterLibrary();
        for(const svg of area.querySelectorAll('svg.gm-illustration')) svg.pauseAnimations?.();
        lock(); return;
      }
      area.innerHTML=`<div class="gm-layout"><div class="gm-stack">
        <div class="gm-preview"></div>
        <div class="panel gm-stack gm-instructions"><h3>How to play</h3><p></p></div>
        ${idle?'':`<div class="gm-results">
          <div class="panel"><h3>Round activity</h3><ol aria-live="polite"></ol></div>
          <div class="panel"><h3>Top players</h3><ol></ol></div>
        </div>`}
        </div><aside class="gm-stack">${idle?settings(v.preview[id],live):
          `<div class="panel gm-stack">
            <div class="gm-row"><h2 class="gm-phase"></h2><span class="badge gm-state"></span></div>
            <p class="gm-explain"></p>
            <div class="gm-host" hidden><h3>Host move</h3><div class="actions"></div><small>Choose before the first chat order.</small></div>
            ${ended?button('again','Play again','primary')+button('clear','Back to games'):
              `<div class="gm-controls">${v.seconds?button('resolve',v.individual?(v.id==='checkpoint'?'Reveal case':'Resolve turn'):'Close vote','primary'):''}${button('pause','Pause')}</div>`}
            ${button('visibility','')}
            ${ended?'':(live?button('prompt','Copy chat prompt'):'')+button('finish','End round','quiet danger')}
            <small class="gm-record"></small>
          </div>
          ${live||ended?'':rehearsal()}`}
        </aside></div>`;
      area.insertAdjacentHTML('beforeend','<div class="gm-stack gm-player-desk"></div>');
      players=mountPlayerDesk(find('.gm-player-desk'),{json,session,mode});
      board=stage(find('.gm-preview'));
    }
    if (!id) {lock();return;}
    const data=idle?{...v.preview[id],phase:'preview',id}:v;
    board.update(data);
    players.update(data);
    find('.gm-instructions p').textContent=[data.prompt,data.hint].filter(Boolean).join(' ');
    if (!idle) {
      find('.gm-phase').textContent=ended?resultTitle(v):paused?'Paused':v.individual?(v.id==='checkpoint'?'Inspecting':'Orders'):v.seconds?'Voting':'Playing';
      find('.gm-state').textContent=v.visible?'OBS on':'OBS hidden';
      find('.gm-state').classList.toggle('good',v.visible);
      find('[data-gm="visibility"]').textContent=v.visible?'Hide from OBS':'Show on OBS';
      find('.gm-explain').textContent=ended?v.note:paused?'Play and timers are frozen.':v.animating?
        'Showing the result…':
        !v.seconds?'Moves play as they arrive.':v.individual?(v.id==='checkpoint'?'One ruling per inspector. ':'One move per player. ')+v.votes+' submitted.':
          v.pace==='manual'?'Close the vote when chat is ready.':
          !v.votes?'Waiting for the first vote to start the '+v.seconds+'s timer.':'One vote per viewer. The latest choice counts.';
      find('.gm-record').textContent=`${v.wins} wins in ${v.plays} completed · Best ${v.best} pts`+
        (live?' · Twitch replies '+(v.bot?'on':'off'):'');
      if (!ended) find('[data-gm="pause"]').textContent=paused?'Resume':'Pause';
      const [activity,leaders]=root.querySelectorAll('.gm-results ol');
      activity.innerHTML=v.events.map(s=>`<li>${html(s)}</li>`).join('')||'<li>Waiting for chat</li>';
      leaders.innerHTML=v.leaders.map(p=>`<li class="gm-row"><span>${html(p.label)}</span><b>${p.score} pts</b></li>`).join('')||'<li>Join with any move</li>';
      const host=find('.gm-host');
      host.hidden=ended||!v.hostChoices?.length;
      if(!host.hidden){
        host.querySelector('.actions').innerHTML=v.hostChoices.map(c=>`<button data-gm="host" data-host="${html(c.cmd)}" class="small">${html(c.label)}</button>`).join('');
      }
      const suggestions=find('.gm-suggestions');
      if (suggestions) {
        find('[data-gm="interact"]').hidden=!v.simulated||!v.jobs;
        find('[data-gm="crowd"]').textContent=!v.simulated?'Add players':
          v.seconds?'Submit crowd orders':v.id==='climber'?'Queue crowd jumps':'Play four crowd moves';
        find('[name=size]').parentElement.hidden=!!v.simulated;
        const commands=[...v.choices,...v.actions].map(c=>c.cmd);
        if(suggestions.dataset.moves!==commands.join('|')){
          suggestions.dataset.moves=commands.join('|');
          suggestions.innerHTML=commands.map(cmd=>`<button type="button" class="small" data-move="${html(cmd)}">${html(cmd)}</button>`).join('');
        }
      }
    }
    lock();
  }
  async function control(options) {
    const result=await json('/api/games',{method:'POST',headers:{'Content-Type':'application/json',
      'X-Lyv-Action':await session(),'X-Lyv-Mode':mode},body:JSON.stringify(options)});
    render(result);
  }
  async function run(action,move){
    if (busy || closed) return;
    feedback('');
    find('.gm-copy').hidden=true;
    if(action==='copy'||action==='portrait') return copy(link(action==='portrait'));
    if(action==='prompt') return copy(latest.prompt+' '+[...latest.choices,...latest.actions].map(c=>c.cmd).join(' / '));
    if(offline || !latest) return;
    const v=latest;
    const round={round:v.round,turn:v.turn};
    busy=true;
    lock();
    try {
      if (action==='back') {selected='';render(v);}
      else if(action==='host') await control({action,cmd:move,...round});
      else if(action==='crowd') await control({action,...round,size:Number(find('[name=size]').value)});
      else if(action==='start') await control({action,id:selected,pace:find('[name=pace]')?.value??'normal',
        anonymous:find('[name=anonymous]').checked,visible:find('[name=visible]').checked,bot:!!find('[name=bot]')?.checked});
      else if(action==='again'){
        await control({action:'clear',...round});
        if(!closed) await control({action:'start',id:v.id,pace:v.pace,anonymous:v.anonymous,visible:v.visible,bot:v.bot});
      } else if (action==='chat' && !live) {
        const field=find('[name=chat]');
        const text=move||field.value.trim();
        if (!text) return;
        if ((v.phase!=='open'||v.animating)&&!/^!(join|password|link|leave|game leave)(\s|$)/i.test(text)){
          feedback('Wait for the next move. Player linking is still available.');
          return;
        }
        await send({type:'audience.submit',platform:'local',name:find('[name=viewer]').value,text});
        if(!move) field.value='';
      } else {
        if(action==='finish' && !confirm('End this round early? The current turn will be lost.')) return;
        await control({action:action==='pause'&&v.phase==='paused'?'resume':action,...round,visible:!v.visible});
      }
    } catch(error){feedback(error.message,true);}
    finally{busy=false;lock();}
  }
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.game) {selected=b.dataset.game;render(latest);root.scrollIntoView({block:'nearest'});}
    else if(b.dataset.gm || b.dataset.move) void run(b.dataset.gm||'chat',b.dataset.host||b.dataset.move);
  });
  root.addEventListener('submit',e=>{e.preventDefault();void run('chat');});
  const stop=subscribe(live,false,render,()=>{
    offline=true;
    feedback('Game controls disconnected. Trying again…',true);
    lock();
  });
  return ()=>{closed=true;stop();board?.destroy();players?.destroy();};
}
