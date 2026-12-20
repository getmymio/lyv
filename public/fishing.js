import {html,icon,timecode,navigation} from './ui.js';

const fishIcon = icon(navigation.fishing[1]);
const commands = [
  ['!fish','Cast a line'], ['!chair','Sit or stand'], ['!reel','Land the fish'],
  ['!bucket','Check score'], ['!leave','Leave dock'],
];
const baits = ['worm','fly','lure'];
const sample = ['River','Sky','Fern'].map((label,index) =>
  ({label,slot:index+1,chair:index!==1,bait:baits[index],state:index===1?'waiting':'idle',score:0,catch:null}));

function subscribe(live, update, offline) {
  const source = new EventSource('/api/events?view=' + (live ? 'live-fishing' : 'fishing'));
  source.addEventListener('state', event => update(JSON.parse(event.data)));
  source.onerror = offline;
  return () => source.close();
}

// Both the control room preview and the dedicated OBS source watch the same round.
function mountLake(container) {
  container.innerHTML = `<div class="lake-frame">
    <canvas width="1280" height="720" aria-label="Anglers fishing from a dock by the campfire"></canvas>
    <div class="lake-hud"><div><span>${fishIcon}</span><strong></strong></div><b></b></div>
    <div class="lake-info"></div>
  </div>`;
  const find = selector => container.querySelector(selector);
  const frame = find('.lake-frame');
  const clock = find('.lake-hud b');
  const title = find('.lake-hud strong');
  const info = find('.lake-info');
  let art, state, synced, disposed = false;
  import('./fishing-art.js').then(({createFishingArt}) => {
    if (disposed) return;
    art = createFishingArt(find('canvas'));
    if (state) art.update(state);
  });
  function refreshClock() {
    if (!state) return;
    const {phase,minutes,remaining,anglers,waiting} = state;
    const elapsed = phase === 'open' ? performance.now()-synced : 0;
    const label = minutes ? timecode((remaining-elapsed)/1000) : anglers.length+'/12 on dock';
    const text = phase === 'idle' ? 'Preview' : phase === 'ended' ? 'Final scores' :
      label + (waiting ? ' · '+waiting+' waiting' : '');
    if (clock.textContent !== text) clock.textContent = text;
  }
  const timer = setInterval(refreshClock,250);
  return {
    update(value) {
      const {phase,autoReel,anonymous,notice,leaderboard,anglers} = value;
      state = phase === 'idle' ? {...value,anglers:sample} : value;
      synced = performance.now();
      frame.dataset.phase = phase;
      art?.update(state);
      refreshClock();
      const winner = leaderboard[0];
      const results = leaderboard.slice(0,3).map((row,i) => (i+1)+'. '+row.label+' · '+row.score).join('     ');
      const bites = anglers.filter(p=>p.state==='bite');
      const entry = anonymous ? 'Angler numbers on screen' : 'Your chat name appears on screen';
    const prompt = autoReel ? 'Auto reel' : 'Bite? Type !reel';
      title.textContent = {
        idle:'Campfire lake', open:'!fish to cast   ·   !chair to sit   ·   '+prompt,
        paused:'Fishing paused', ended:winner ? winner.label+' wins with '+winner.score+' pts' : 'Round over'
      }[phase];
      if (phase === 'idle') info.textContent = 'Start a round to open the dock';
      else if (phase === 'ended') info.textContent = results || 'No fish landed this round';
      else if (phase === 'paused') info.textContent = 'Bites and the clock are on hold · !leave to exit';
      else if (notice) info.textContent = notice;
    else if (bites.length && !autoReel) info.textContent = 'Type !reel now  ·  '+
        bites.slice(0,3).map(p=>p.label).join(', ')+(bites.length>3?' +'+(bites.length-3):'');
      else info.textContent = !anglers.length ? 'Free to join  ·  '+entry+'  ·  !leave to exit' :
        '!bait worm / fly / lure   ·   !bucket for points   ·   !leave to exit';
    },
    destroy() { disposed = true; clearInterval(timer); art?.destroy(); }
  };
}

export function mountFishingDisplay(display,{liveMode,monitor,status}) {
  document.body.classList.add('lake-output');
  let lake, close;
  function clear(message) {
    lake?.destroy();
    lake = undefined;
    status(message);
  }
  function connect() {
    close = subscribe(liveMode, value => {
      if (value.phase === 'idle' && !monitor) return clear('');
      lake ??= mountLake(display);
      lake.update(value);
    }, () => clear('Reconnecting to the lake…'));
  }
  window.addEventListener('pagehide',() => { close(); clear(''); });
  window.addEventListener('pageshow',event => { if (event.persisted) connect(); });
  connect();
}

function commandPanel(live) {
  return `<section class="panel lake-chat">
    <div class="lake-row"><h2>${live?'Chat commands':'Try a viewer command'}</h2>
      ${live ? '<a href="#livedesk">Connect chat ↗</a>' :
        '<label class="lake-player">Play as <select aria-label="Simulated viewer"><option>River</option><option>Sky</option><option>Fern</option><option>Cedar</option></select></label>'}
    </div>
    <div class="lake-commands">${commands.map(([cmd,hint]) => live ?
      `<div><strong>${cmd}</strong><small>${hint}</small></div>` :
      `<button type="button" data-play="${cmd}"><strong>${cmd}</strong><small>${hint}</small></button>`).join('')}</div>
    <div class="lake-bait"><span>Next cast</span>${baits.map(bait=>live ?
      `<strong>!bait ${bait}</strong>` : `<button class="small" data-play="!bait ${bait}">!bait ${bait}</button>`).join('')}</div>
    <p class="muted" data-hint aria-live="polite"></p>
  </section>`;
}

function guide(species) {
  return `<p>Earn the base points plus 1 point per full 100 g. A 650 g perch earns 16 points. If scores tie, the best catch wins, then the first to join.</p>
    <table><thead><tr><th>Fish</th><th>Base</th><th>Weight</th><th>Worm</th><th>Fly</th><th>Lure</th></tr></thead>
    <tbody>${species.map(({fish,base,min,max,rarity,odds}) => `<tr><th data-rarity="${rarity}">${fish}<small>${rarity}</small></th><td>${base}</td><td>${min/1000}–${max/1000} kg</td>${odds.map(chance=>'<td>'+chance+'%</td>').join('')}</tr>`).join('')}</tbody></table>
    <p>There are 12 dock spots and 48 waiting places. A queued cast starts when a spot opens. After 90 seconds of inactivity the seat opens up. Rejoin to keep scoring in the same round.</p>
    <p>Points stay in this round until you clear the results or stop the Lyv! server. No points are spent to play.</p>`;
}

function template(live, url) {
  return `<div class="lake-tools">
    <div class="lake-main">
      <section class="lake-preview panel">
        <div data-lake></div>
        <div class="lake-row lake-under">
          <span data-status class="badge">Connecting</span>
          <span data-totals class="muted"></span>
          <div class="actions"><button class="small" data-copy>Copy OBS link</button><a class="small button quiet" href="${url}&amp;monitor=1" target="_blank" rel="noopener">Open preview ↗</a></div>
        </div>
        <input data-link aria-label="Fishing browser source URL" readonly hidden value="${url}">
      </section>
      ${commandPanel(live)}
      <details class="panel lake-guide"><summary>Fish guide &amp; scoring</summary><div data-guide></div></details>
    </div>
    <aside class="lake-side">
      <section class="panel lake-controls">
        <h2 data-heading>Set up a round</h2>
        <div data-config>
          <label>Round length<select data-minutes><option value="0">Until I finish</option>
          ${[5,10,15,30].map(n=>'<option value="'+n+'">'+n+' minutes</option>').join('')}</select></label>
          <label class="check"><input type="checkbox" data-auto checked><span>Automatic reeling<small>Recommended for stream delay</small></span></label>
          <label class="check"><input type="checkbox" data-hide${live?' checked':''}>Hide chat names with angler numbers</label>
        </div>
        <p class="muted" data-settings></p>
        <div class="lake-buttons">
          <button class="primary" data-round="start" disabled>Start fishing</button>
          <button data-round="pause" hidden>Pause</button>
          <button class="primary" data-round="resume" hidden>Resume</button>
          <button class="quiet" data-round="finish" hidden>Finish round</button>
          <button data-round="clear" hidden>Clear results</button>
        </div>
        <small data-explain></small>
        <div role="status" data-message hidden></div>
      </section>
      <section class="panel lake-scores">
        <div class="lake-row"><h2>Leaderboard</h2><small>Points</small></div>
        <div data-ranks></div>
      </section>
      <section class="panel lake-catches" hidden><h2>Recent catches</h2><div data-catches></div></section>
    </aside>
  </div>`;
}

export function mountFishing(root,{mode,json,session,send}) {
  const live = mode === 'live';
  const url = new URL('/display?widget=fishing',location.origin);
  if (live) url.searchParams.set('source','live');
  root.innerHTML = template(live,html(url.href));
  const panel = root.firstElementChild;
  const find = key => panel.querySelector('[data-'+key+']');
  const lake = mountLake(find('lake'));
  const simulated = panel.querySelector('.lake-player select');
  const actions = Array.from(panel.querySelectorAll('[data-round]'));
  const plays = Array.from(panel.querySelectorAll('[data-play]'));
  let current, busy = false, online = false, messageTimer;
  function feedback(text, error = false) {
    clearTimeout(messageTimer);
    const field = find('message');
    field.hidden = !text;
    field.textContent = text;
    field.classList.toggle('lake-error',error);
    if (!error) messageTimer = setTimeout(()=> { field.hidden = true; },3000);
  }
  function activePlayer() {
    return simulated && !current?.anonymous && current?.anglers.find(p=>p.label===simulated.value);
  }
  function syncButtons() {
    const phase = current?.phase;
    const allowed = {idle:['start'],open:['pause','finish'],paused:['resume','finish'],ended:['clear']};
    for (const button of actions) {
      button.hidden = !(allowed[phase] ?? ['start']).includes(button.dataset.round);
      button.disabled = busy || !online;
    }
    const player = activePlayer();
    for (const button of plays) {
      const cmd = button.dataset.play;
      const pending = player?.state === 'waiting' || player?.state === 'bite';
      button.disabled = busy || !online || (phase !== 'open' && !(phase === 'paused' && cmd === '!leave')) ||
        (cmd === '!fish' && pending) || (cmd === '!reel' && !current?.anonymous && player?.state !== 'bite');
      if (cmd === '!reel') button.classList.toggle('lake-hook',player?.state === 'bite');
      if (cmd === '!chair' || cmd.startsWith('!bait')) {
        const selected = player && (cmd === '!chair' ? player.chair : cmd === '!bait '+player.bait);
        button.setAttribute('aria-pressed',String(Boolean(selected)));
      }
    }
  }
  function describe() {
    if (!current) return;
    const {phase,autoReel,anonymous,minutes} = current;
    const auto = phase === 'idle' ? find('auto').checked : autoReel;
    const hint = auto ? 'Each bite lands automatically after 2 seconds.' : 'Type !reel within 18 seconds of a bite.';
    find('settings').textContent = phase === 'idle' ? hint : phase === 'ended' ? 'Results stay on the fishing display until cleared.' :
      (minutes ? minutes+' min' : 'Untimed')+' · '+(anonymous?'Angler numbers':'Chat names')+' · '+(auto?'Automatic':'Manual')+' reeling';
    find('explain').textContent = phase === 'ended' ? 'Clear these scores to set up another round.' :
      live ? 'Use the fishing link in OBS at 1280 × 720. Approved commands from connected chats play here.' :
        'Rehearsal has its own OBS link. Live chat and scores stay separate.';
    const player = activePlayer();
    const tip = player && {
      idle:'Press !fish to cast with '+player.bait+'.',
      waiting:'Waiting for a bite on '+player.castBait+' bait. '+(auto?'Reeling is automatic.':'Watch for the yellow !reel sign.'),
      bite:auto?'A bite! Your angler will reel it in.':'A bite! Press !reel before the fish escapes.',
      caught:'Landed a '+player.catch?.fish+' for '+player.catch?.points+' points. Press !fish to cast again.',
      missed:'That fish got away. Press !fish to try again.'
    }[player.state];
    find('hint').textContent = {
      idle:live?'Connect chat, then start fishing. Viewers join by casting or pulling up a chair.':'Start fishing, then pick a viewer and press !fish to try it here.',
      open:tip || hint+' Cast again with !fish.',
      paused:'Fishing is paused. Players can still leave.',
      ended:'This round has finished.'
    }[phase];
  }
  function update(value) {
    if (online && value.revision < current.revision) return;
    if (!online) feedback('');
    online = true;
    current = value;
    lake.update(value);
    const {phase,anglers,total,waiting,leaderboard,history} = value;
    find('status').textContent = {idle:'Preview',open:'Fishing',paused:'Paused',ended:'Finished'}[phase];
    find('status').classList.toggle('good',phase==='open');
    find('totals').textContent = phase === 'idle' ? 'Sample players' :
      anglers.length+'/12 anglers · '+total+' caught'+(waiting?' · '+waiting+' waiting':'');
    find('heading').textContent = {idle:'Set up a round',open:'Round in progress',paused:'Round paused',ended:'Round complete'}[phase];
    find('config').hidden = phase !== 'idle';
    find('ranks').innerHTML = leaderboard.length ? leaderboard.map(({label,score,count,best},index)=>
      `<div class="lake-rank"><span>${index+1}</span><div>${html(label)}<small>${count} caught · Best ${best} pts</small></div><b>${score}</b></div>`).join('') :
      `<p class="lake-empty">${fishIcon}${phase === 'ended'?'No fish this round.':'Land a fish to get on the board.'}</p>`;
    find('catches').parentElement.hidden = !history.length;
    find('catches').innerHTML = history.map(row =>
      `<div class="lake-rank" data-rarity="${row.rarity}">${fishIcon}<div>${html(row.label)}<small>${row.fish} · ${row.grams} g</small></div><b>+${row.points}</b></div>`).join('');
    if (!find('guide').firstChild) find('guide').innerHTML = guide(value.species);
    describe();
    syncButtons();
  }
  async function control(action) {
    if (action === 'clear' && !confirm('Clear the leaderboard and hide the fishing display?')) return;
    const body = action === 'start' ? {action,minutes:Number(find('minutes').value),
      autoReel:find('auto').checked,anonymous:find('hide').checked} : {action};
    const state = await json('/api/fishing',{method:'POST',headers:{
      'Content-Type':'application/json','X-Lyv-Action':await session(),'X-Lyv-Mode':mode
    },body:JSON.stringify(body)});
    update(state);
  }
  async function onClick(event) {
    const button = event.target.closest('button');
    if (!button) return;
    if (button === find('copy')) {
      try {
        await navigator.clipboard.writeText(url.href);
        feedback('Fishing link copied for OBS.');
      } catch {
        const field = find('link');
        field.hidden = false; field.focus(); field.select();
      }
      return;
    }
    if (busy || !online) return;
    busy = true;
    syncButtons();
    feedback('');
    try {
      if (button.dataset.round) await control(button.dataset.round);
      else if (!live && button.dataset.play) {
        await send({type:'audience.submit',platform:'local',name:simulated.value,text:button.dataset.play});
      }
    } catch (error) { feedback(error.message,true); }
    finally { busy = false; syncButtons(); }
  }
  syncButtons();
  panel.addEventListener('click',onClick);
  find('auto').addEventListener('change',describe);
  simulated?.addEventListener('change',()=>{ syncButtons(); describe(); });
  const close = subscribe(live,update,() => {
    online = false;
    find('status').textContent = 'Offline';
    feedback('Reconnecting to the lake…',true);
    syncButtons();
  });
  return () => { close(); clearTimeout(messageTimer); lake.destroy(); };
}
