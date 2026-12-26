import {html,icon} from '../ui.js';
import {catalogue,artStyle,artNames,illustration,stage,subscribe,resultTitle} from './stage.js';
import {mountPlayerDesk} from './panel-desk.js';
import {createGameAudio} from './game-audio.js';
import {gameTracks} from './game-tracks.js';

const button=(action,label,style='')=>`<button type="button" class="${style}" data-gm="${action}">${html(label)}</button>`;
const check=(name,title,checked=false)=>`<label class="gm-check"><input type="checkbox" name="${name}" ${checked?'checked':''}> ${title}</label>`;

// Keep catalogue searches useful when a concept shipped under its own title.
const searchTerms={
  farm:'co-op farm simulator animals crops vegetables chicken coop town quests',
  village:'Life is Feudal Frostpunk',climber:'jump king',rift:'moba minion'
};
const symbols={
  search:icon('<circle cx="10" cy="10" r="6.5"/><path d="m15 15 6 6"/>'),
  sources:icon('<rect x="2" y="4" width="15" height="12" rx="2"/><path d="M6 20h6m-3 0v-4"/><rect x="14" y="9" width="8" height="12" rx="1.5" fill="var(--surface-raised)"/>'),
  guide:icon('<path d="m12 6-3-1H3v14h6l3 1 3-1h6V5h-6l-3 1v14"/>'),
  time:icon('<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 2"/>'),
  instant:icon('<path d="M14 2 4 14h7l-1 8 10-12h-7Z"/>'),
  compact:icon('<path d="M8 5h13M8 12h13M8 19h13M3 5h1m-1 7h1m-1 7h1"/>')
};
const speed=({seconds,individual})=>seconds?seconds+(individual?'s turns':'s votes'):'Instant';
function library(v) {
  return `<div class="gm-filter">
    <label class="gm-search">${symbols.search}<input type="search" placeholder="Find a game" aria-label="Find a game" maxlength="64"></label>
    <select aria-label="Filter games by pace" name="timing">
      <option value="">All speeds</option><option value="instant">Instant actions</option><option value="timed">Timed turns</option>
    </select>
    <output aria-live="polite"></output>
    <button type="button" class="small" data-gm="compact" aria-pressed="false">${symbols.compact}Compact</button>
    </div><div class="gm-library">${Object.entries(v.preview).filter(([id])=>Object.hasOwn(catalogue,id)).map(([id,{seconds,individual}])=>{
    const [name,type,story]=catalogue[id];
    return `<button class="gm-card" data-game="${id}" type="button" aria-label="${html(name)}" aria-describedby="gm-details-${id}">
      <span class="gm-art" aria-hidden="true">${illustration(id)}</span>
      <span class="gm-card-info">
        <strong>${html(name)}</strong>
        <span id="gm-details-${id}">
          <span class="gm-kind">${html(type)} <span>${seconds?symbols.time:symbols.instant} ${speed({seconds,individual})}</span></span>
          <span class="gm-story">${html(story)}</span>
        </span>
        ${v.records[id]?`<small>${v.records[id]} won</small>`:''}
      </span></button>`;
  }).join('')}</div>
  <div class="gm-no-match" hidden><h3>No matching games</h3>
    <p>Try a different title or show all speeds.</p>${button('reset','Clear filters')}</div>`;
}

function settings(v,live,id){
  return `<div class="panel gm-stack gm-round">
    <h2>Round setup</h2>
    ${live?'<small>Connect chat in <a href="#livedesk">Live desk</a>. Only approved commands count. Hiding OBS keeps the game running.</small>':''}
    ${v.seconds?`<label>Round timer<select name="pace">
      <option value="normal">${v.seconds} seconds</option><option value="relaxed">${v.seconds+15} seconds</option>
      <option value="manual">Host closes each turn</option></select></label>
      <small>${v.individual?'Every player locks in one move. The first move starts the clock. Change it before time runs out.':'The first vote starts the clock. Each viewer can change their vote until it closes.'}</small>`:
      v.realtime?'<small>Players can act every 0.8 seconds. Earlier commands are ignored.</small>':
      '<small>Each valid move plays immediately. Quiet chat pauses progress naturally.</small>'}
    ${check('visible','Show on OBS at start',!live)}
    ${check('anonymous','Replace names with player numbers')}
    ${live?check('bot','Reply in Twitch chat')+'<small>Posts help for !game and points for !score.'+(id==='dungeon'?' !scout suggests an order for the hero who asks.':id==='estate'?' !market 1 quotes a district. !portfolio posts your balance and landing options publicly.':id==='farm'?' !quest repeats a town request publicly.':id==='rift'?' Includes !league reports, unlocks and tower warnings.':id==='village'?' Includes !winter forecasts, rescue flares, shortages and storm reports.':'')+' One reply per 20 seconds across the channel. Requires Twitch chat write access.</small>':''}
    ${button('start',live?'Start live round':'Start rehearsal','primary')}
    ${button('back','Back to games','quiet')}
  </div>`;
}

function audioControls(id,mix,idle){
  if(!mix)return '';
  const level=(key,label)=>`<label><span>${label}<b aria-hidden="true">${mix[key]}%</b></span>
    <input type="range" min="0" max="100" name="${key}" value="${mix[key]}" ${key==='music'&&!mix.track?'disabled':''}>
  </label>`;
  return `<div class="panel gm-stack gm-audio">
    <div class="gm-row"><h3>Game audio</h3>${idle?button('listen','Test on desk','small'):''}</div>
    <div class="gm-audio-levels">
      <label>Music track<select name="song" ${mix.track?'':'disabled'}>
        ${mix.songs.map(n=>`<option value="${n}" ${n===mix.song?'selected':''}>${html(gameTracks[id][n-1])}</option>`).join('')||
          '<option value="1">Unavailable</option>'}
      </select></label>
      <label>Audio output<select name="output">
        ${Object.entries({landscape:'Landscape OBS',portrait:'Portrait OBS',desk:'Desk only',off:'Off'}).map(([key,name])=>
          `<option value="${key}" ${key===mix.output?'selected':''}>${name}</option>`).join('')}
      </select></label>
      ${level('music','Music')}${level('effects','Sound effects')}
    </div>
    <small>${mix.track?'':'Music unavailable. '}Set a level to 0 to mute it. Only the selected output plays audio. Monitor links stay silent.</small>
  </div>`;
}

function chatCommands(v){
  if(v.scene?.results)return v.scene.results.left?v.scene.results.rows.filter(p=>!p.bot).slice(0,4).map(p=>'!honor #'+p.n):[];
  const commands=[...v.choices,...v.actions].map(c=>c.cmd);
  if(v.id==='farm'&&v.realtime)commands.push('!work','!quest');
  if(v.id==='dungeon')commands.push('!scout');
  if(v.scene?.league)commands.push('!class ranger','!gank bot','!skill','!dash','!ult','!rally','!league');
  if(v.id==='village'&&v.realtime)commands.push('!build sled','!build beacon','!rescue','!winter');
  return [...new Set(commands)];
}

function rehearsal(port) {
  return `<div class="panel gm-stack gm-practice">
    <div class="gm-row"><h2>Try a move</h2>
      <select aria-label="Simulated chatter" name="viewer">
      ${['Cedar','Moss','River','Sky'].map(n=>`<option>${n}</option>`).join('')}</select></div>
    <form class="gm-chat">
      <input name="chat" aria-label="Chat command" placeholder="Try !join" maxlength="120" autocomplete="off">
      <button class="primary" type="submit">Send</button>
    </form>
    <div class="actions gm-suggestions" role="group" aria-label="Send a suggested command"></div>
    <label class="gm-row">Rehearsal size<select name="size"><option>20</option><option>50</option><option>80</option>${port?'<option>120</option>':''}</select></label>
    ${button('crowd','Add players')}
    ${button('interact','Send crowd to work')}
    <small>Rehearsal chat stays local. Use !game for help, !score for points or !game leave to drop out.</small>
  </div>`;
}

export function mountGames(target,{json,session,mode,send,showGuide}){
  const live=mode==='live';
  const url=location.origin+'/display?widget=games'+(live?'&source=live':'');
  const link=portrait=>url+(portrait?'&layout=portrait':'&layout=landscape');
  target.innerHTML=`<section class="gm-desk">
    <div class="gm-bar">
      <div><h2 tabindex="-1"></h2><p class="helper"></p></div>
      <div class="actions">
        <a class="button small quiet" href="/games-help.html" target="_blank" rel="noopener">${symbols.guide}Host guide</a>
        <button type="button" class="small" data-gm="sources" aria-controls="gm-sources" aria-expanded="false">${symbols.sources}OBS sources</button>
      </div>
    </div>
    <div id="gm-sources" hidden>
      <p>Paste a link into an OBS browser source. Both layouts show the same ${live?'live round':'rehearsal'}. Previews open muted.</p>
      <div class="gm-source"><strong>Landscape</strong><span>1920 × 1080</span>
        ${button('copy','Copy 16:9 link','small')}
        <a class="button small quiet" target="_blank" rel="noopener" aria-label="Preview landscape in a new tab" data-monitor="wide">Preview</a></div>
      <div class="gm-source"><strong>Portrait</strong><span>1080 × 1920</span>
        ${button('portrait','Copy 9:16 link','small')}
        <a class="button small quiet" target="_blank" rel="noopener" aria-label="Preview portrait in a new tab" data-monitor="tall">Preview</a></div>
    </div>
    <input class="gm-copy" aria-label="Copy this text" readonly hidden>
    <p role="status" class="gm-feedback"></p><p role="alert" class="gm-warning"></p>
    <div class="gm-area">Loading game library…</div>
  </section>`;
  const root=target.firstElementChild, find=q=>root.querySelector(q), area=find('.gm-area');
  find('[data-monitor=wide]').href=link(false)+'&monitor=1';
  find('[data-monitor=tall]').href=link(true)+'&monitor=1';
  let board,players,latest,selected='',layout='',busy=false,offline=false,closed=false;
  const audio=createGameAudio();
  let listening,exampleTurn=0,editingMix=false,savingMix=false,pendingMix;
  function readMix(){
    if(!find('.gm-audio'))return;
    return {music:Number(find('[name=music]').value),effects:Number(find('[name=effects]').value),
      song:Number(find('[name=song]').value),output:find('[name=output]').value};
  }
  function refreshLevels(mix){
    for(const key of ['music','effects']){
      const slider=find('[name='+key+']');
      slider.value=mix[key];
      slider.parentElement.querySelector('b').textContent=mix[key]+'%';
      slider.setAttribute('aria-valuetext',mix[key]+'%');
    }
    find('[name=song]').value=mix.song;
    find('[name=output]').value=mix.output;
  }
  function stopExample(){
    clearInterval(listening);
    listening=null;
    const button=find('[data-gm=listen]');
    if(button)button.textContent='Test on desk';
    audio.stop();
  }
  function example(){
    audio.update({id:selected,phase:'open',turn:exampleTurn,
      mix:{...readMix(),track:latest.preview[selected].mix.track,output:'desk'}},'desk');
  }
  const feedback=(message,error=false)=>{
    find('.gm-feedback').textContent=message;
    find('.gm-feedback').classList.toggle('danger',error);
  };
  async function copy(text,what){
    const field=find('.gm-copy');
    try {
      await navigator.clipboard.writeText(text);
      feedback(what+' copied.');
    } catch {
      field.hidden=false; field.value=text; field.focus(); field.select();
      feedback('Copy the selected text.');
    }
  }
  function lock(){
    for(const el of area.querySelectorAll('.gm-audio input,.gm-audio select')){
      el.disabled=busy||offline||['music','song'].includes(el.name)&&!(latest.mix??latest.preview[selected].mix).track;
    }
    for(const b of area.querySelectorAll('button')) {
      if(b.closest('.gm-player-desk')) continue;
      b.disabled=busy||offline||b.dataset.gm==='resolve'&&!latest.votes||
        b.dataset.gm==='crowd'&&(latest.phase!=='open'||latest.animating||(!latest.simulated&&latest.players>=(latest.scene?.port?120:80)))||
        b.dataset.gm==='interact'&&(latest.phase!=='open'||latest.animating)||
        b.dataset.gm==='host'&&(latest.phase!=='open'||latest.votes>0||latest.animating)||
        b.hasAttribute('data-move')&&((latest.phase!=='open'&&!latest.scene?.results?.left)||latest.animating);
    }
  }
  let query='',timing='',previous='',compact=false;
  function setCompact(value){
    compact=value;
    find('.gm-library').classList.toggle('gm-compact',compact);
    find('[data-gm=compact]').setAttribute('aria-pressed',String(compact));
  }
  function filterLibrary(){
    let count=0;
    for(const card of area.querySelectorAll('.gm-card')){
      const id=card.dataset.game;
      const info=latest.preview[id];
      const visible=(!timing||timing===(info.seconds?'timed':'instant'))&&
        [...catalogue[id].slice(0,3),artNames[artStyle(id)],searchTerms[id]||'',speed(info)].join(' ').toLowerCase().includes(query.trim().toLowerCase());
      card.hidden=!visible;
      if(visible) count++;
    }
    find('.gm-filter output').textContent=count+' game'+(count===1?'':'s');
    find('.gm-no-match').hidden=!!count;
  }
  function focusScreen(){
    const card=previous&&find('.gm-card[data-game="'+previous+'"]');
    const focus=card&&!card.hidden?card:find('.gm-bar h2');
    focus.focus({preventScroll:true});
    focus.scrollIntoView({block:'nearest'});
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
      if(listening||idle)stopExample();
      editingMix=false;
      pendingMix=null;
      layout=next;
      showGuide?.(id||'games',mode,!idle);
      board?.destroy(); board=null;
      players?.destroy(); players=null;
      find('.gm-bar h2').textContent=id?catalogue[id][0]:'Game library';
      find('.gm-bar p').textContent=id?catalogue[id][2]:'Select a game to preview and set up a '+(live?'live round.':'rehearsal.');
      if (!id) {
        area.innerHTML=library(v);
        const search=find('.gm-filter input');
        const pace=find('[name=timing]');
        search.value=query;
        pace.value=timing;
        search.oninput=()=>{query=search.value;filterLibrary();};
        pace.onchange=()=>{timing=pace.value;filterLibrary();};
        find('[data-gm=reset]').onclick=()=>{
          query=search.value=timing=pace.value='';
          filterLibrary();
          search.focus();
        };
        setCompact(compact);
        filterLibrary();
        for(const svg of area.querySelectorAll('svg.gm-illustration')) svg.pauseAnimations?.();
        lock(); return;
      }
      area.innerHTML=`<div class="gm-layout">
        <div class="gm-preview"></div>
        <aside class="gm-stack" aria-label="Game controls">${idle?settings(v.preview[id],live,id):
          `<div class="panel gm-stack gm-round">
            <div class="gm-row"><h2 class="gm-phase"></h2><span class="badge gm-state"></span></div>
            <strong class="gm-players"></strong>
            <p class="gm-explain"></p>
            <div class="gm-host" hidden><h3>Host move</h3><div class="actions"></div><small>Choose before the first chat order.</small></div>
            ${ended?button('again','Play again','primary')+button('clear','Back to games'):
              `<div class="gm-controls">${v.seconds?button('resolve',v.individual?(v.id==='checkpoint'?'Reveal case':v.scene.port?'Close market':'Resolve turn'):'Close vote','primary'):''}${button('pause','Pause')}</div>`}
            ${button('visibility','')}
            ${ended?'':(live?button('prompt','Copy chat prompt'):'')+button('finish','End round','quiet danger')}
            <small class="gm-record"></small>
          </div>
          ${live||ended&&!v.scene?.results?.left?'':rehearsal(v.scene?.port)}`}
        </aside>
        <div class="gm-stack gm-details">
          <div class="gm-stack gm-instructions"><h3>How to play</h3><p></p></div>
          ${audioControls(id,idle?v.preview[id].mix:v.mix,idle)}
          ${idle?'':`<div class="gm-results">
            <div class="panel"><h3>Round activity</h3><ol aria-live="polite"></ol></div>
            <div class="panel"><h3>Top players</h3><ol></ol></div>
          </div>`}
        </div>
      </div>`;
      area.insertAdjacentHTML('beforeend','<div class="gm-stack gm-player-desk"></div>');
      players=mountPlayerDesk(find('.gm-player-desk'),{json,session,mode});
      board=stage(find('.gm-preview'));
    }
    if (!id) {lock();return;}
    const data=idle?{...v.preview[id],phase:'preview',id}:v;
    if(!idle&&data.mix){
      if(!editingMix&&!savingMix)refreshLevels(data.mix);
      audio.update(data,'desk');
    }
    board.update(data);
    players.update(data);
    find('.gm-instructions p').textContent=[data.prompt,data.hint].filter(Boolean).join(' ');
    if (!idle) {
      find('.gm-phase').textContent=ended?resultTitle(v):paused?'Paused':v.realtime?'Round running':v.individual?(v.id==='checkpoint'?'Inspecting':'Orders'):v.seconds?'Voting':'Playing';
      const active=v.scene?.active;
      const summary=Array.isArray(active)&&v.scene.league&&!ended?['Ruby','Azure'].map((team,i)=>
        team+' '+active[i]+(active[i]<active[1-i]?' + '+v.scene.substitutes+' CPU':'')).join(' / '):'';
      find('.gm-players').textContent=summary||v.players+' player'+(v.players===1?'':'s');
      find('.gm-state').textContent=v.visible?'OBS on':'OBS hidden';
      find('.gm-state').classList.toggle('good',v.visible);
      find('[data-gm="visibility"]').textContent=v.visible?'Hide from OBS':'Show on OBS';
      find('.gm-explain').textContent=ended?v.note:paused?'Play and timers are frozen.':v.animating?
        'Showing the result…':
        v.realtime?'One action per player every 0.8 seconds.':!v.seconds?'Moves play as they arrive.':v.individual?(v.id==='checkpoint'?'One ruling per inspector. ':'One move per player. ')+v.votes+' submitted.':
          v.pace==='manual'?'Close the vote when chat is ready.':
          !v.votes?'Waiting for the first vote to start the '+v.seconds+'s timer.':'One vote per viewer. The latest choice counts.';
      const record=find('.gm-record');
      record.textContent=(v.plays?`${v.wins} of ${v.plays} won. Best score ${v.best}. `:'')+
        (live?'Twitch replies '+(v.bot?'on':'off'):'');
      record.hidden=!record.textContent;
      if (!ended) find('[data-gm="pause"]').textContent=paused?'Resume':'Pause';
      const [activity,leaders]=root.querySelectorAll('.gm-results ol');
      const activityList=v.events.map(s=>`<li>${html(s)}</li>`).join('')||'<li>Waiting for chat</li>';
      if(activity.innerHTML!==activityList)activity.innerHTML=activityList;
      leaders.innerHTML=v.leaders.map(p=>`<li class="gm-row"><span>${html(p.label)}</span><b>${p.score} pts</b></li>`).join('')||'<li>Join with any move</li>';
      const host=find('.gm-host');
      host.hidden=ended||!v.hostChoices?.length;
      if(!host.hidden){
        host.querySelector('.actions').innerHTML=v.hostChoices.map(c=>`<button data-gm="host" data-host="${html(c.cmd)}" class="small">${html(c.label)}</button>`).join('');
      }
      const suggestions=find('.gm-suggestions');
      if (suggestions) {
        find('[data-gm="interact"]').hidden=!v.simulated||!v.jobs;
        find('[data-gm="interact"]').textContent=v.scene.port?'Check market prices':'Send crowd to work';
        find('[data-gm="crowd"]').textContent=!v.simulated?'Add players':
          v.seconds?'Submit crowd orders':v.realtime?'Play crowd actions':'Play four crowd moves';
        find('[name=size]').parentElement.hidden=!!v.simulated;
        if(ended){
          const panel=suggestions.closest('.panel');
          panel.hidden=!v.scene.results.left;
          panel.querySelector('h2').textContent='Honor a player';
          panel.querySelector('small').textContent='Use a chatter from this match. Send !honor #number or !honor @username.';
          for(const field of panel.querySelectorAll('label,[data-gm]'))field.hidden=true;
        }
        const commands=chatCommands(v);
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
  // Keep keyboard focus and coalesce successive slider edits while the previous write is pending.
  async function saveMix(){
    editingMix=false;
    pendingMix={action:'mix',round:latest.round,mix:readMix()};
    if(savingMix)return;
    savingMix=true;
    try{
      while(pendingMix&&!closed&&!offline){
        const next=pendingMix;
        pendingMix=null;
        await control(next);
      }
    }catch(error){feedback(error.message,true);}
    finally{
      savingMix=false;
      if(!closed&&!editingMix&&latest.mix)refreshLevels(latest.mix);
    }
  }
  async function run(action,move){
    if (busy || closed) return;
    if(action==='reset')return;
    if(action==='compact')return setCompact(!compact);
    feedback('');
    find('.gm-copy').hidden=true;
    if(action==='sources'){
      const panel=find('#gm-sources');
      panel.hidden=!panel.hidden;
      find('[data-gm=sources]').setAttribute('aria-expanded',String(!panel.hidden));
      return;
    }
    if(action==='copy'||action==='portrait') return copy(link(action==='portrait'),action==='portrait'?'Portrait link':'Landscape link');
    if(action==='prompt') return copy(latest.prompt+' '+chatCommands(latest).join(' / '),'Chat prompt');
    if(offline || !latest) return;
    const v=latest;
    const round={round:v.round,turn:v.turn};
    if(action==='listen'){
      if(listening)return stopExample();
      find('[data-gm=listen]').textContent='Stop test';
      exampleTurn=0;
      example();
      listening=setInterval(()=>++exampleTurn>=5?stopExample():example(),1600);
      return;
    }
    const from=document.activeElement;
    busy=true;
    lock();
    try {
      if (action==='back') {selected='';render(v);}
      else if(action==='host') await control({action,cmd:move,...round});
      else if(action==='crowd') await control({action,...round,size:Number(find('[name=size]').value)});
      else if(action==='start') await control({action,id:selected,mix:readMix(),pace:find('[name=pace]')?.value??'normal',
        anonymous:find('[name=anonymous]').checked,visible:find('[name=visible]').checked,bot:!!find('[name=bot]')?.checked});
      else if(action==='again'){
        await control({action:'clear',...round});
        if(!closed) await control({action:'start',id:v.id,pace:v.pace,anonymous:v.anonymous,visible:v.visible,bot:v.bot});
      } else if (action==='chat' && !live) {
        const field=find('[name=chat]');
        const text=move||field.value.trim();
        if (!text) return;
        if (v.scene?.results&&!/^!honor\s+/i.test(text)){
          feedback('Only !honor is available on the scoreboard.');return;
        }
        if (!v.scene?.results&&(v.phase!=='open'||v.animating)&&!/^!(join|password|link|leave|game leave)(\s|$)/i.test(text)){
          feedback('Wait for the next move. Player linking is still available.');
          return;
        }
        await send({type:'audience.submit',platform:'local',name:find('[name=viewer]').value,text});
        if(!move) field.value='';
      } else {
        if(action==='finish'){
          const scope=live?'live round':'rehearsal';
          const note=v.seconds?' The current turn will be lost.':'';
          if(!confirm('End this '+scope+' of '+catalogue[v.id][0]+'?'+note))return;
        }
        await control({action:action==='pause'&&v.phase==='paused'?'resume':action,...round,visible:!v.visible});
      }
    } catch(error){feedback(error.message,true);}
    finally{
      busy=false;lock();
      if(!closed&&document.activeElement===document.body){
        if(from?.isConnected)from.focus({preventScroll:true});
        else if(['start','again','back','finish','clear'].includes(action))focusScreen();
      }
    }
  }
  root.addEventListener('input',e=>{
    if(!e.target.closest('.gm-audio'))return;
    editingMix=true;
    refreshLevels(readMix());
    if(listening)example();
  });
  root.addEventListener('change',e=>{
    if(e.target.closest('.gm-audio')&&latest.phase!=='idle')void saveMix();
  });
  root.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if (!b || b.disabled) return;
    if (b.dataset.game) {
      previous=selected=b.dataset.game;
      render(latest);
      focusScreen();
      const guide=document.getElementById('quick-guide');
      if(guide&&!guide.hidden)guide.scrollIntoView({block:'start'});
    }
    else if(b.dataset.gm || b.dataset.move) void run(b.dataset.gm||'chat',b.dataset.host||b.dataset.move);
  });
  root.addEventListener('submit',e=>{e.preventDefault();void run('chat');});
  const stop=subscribe(live,false,render,()=>{
    offline=true;
    stopExample();
    editingMix=false;
    pendingMix=null;
    feedback('Game controls disconnected. Trying again…',true);
    lock();
  });
  return ()=>{closed=true;stopExample();stop();board?.destroy();players?.destroy();};
}
