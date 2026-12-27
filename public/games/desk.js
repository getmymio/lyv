import {champions,championFor,alternateCost} from './boss-champions.js';
import {bossController} from './boss-controller.js';
import {html,icon} from '../ui.js';
import {catalogue,artStyle,artNames,illustration,stage,subscribe,resultTitle} from './stage.js';
import {mountPlayerDesk} from './panel-desk.js';
import {createGameAudio} from './game-audio.js';
import {gameTracks} from './game-tracks.js';
import {practiceNames} from './practice.js';

const button=(action,label,style='')=>`<button type="button" class="${style}" data-gm="${action}">${html(label)}</button>`;
const check=(name,title,checked=false)=>`<label class="gm-check"><input type="checkbox" name="${name}" ${checked?'checked':''}> ${title}</label>`;

// Keep catalogue searches useful when a concept shipped under its own title.
const searchTerms={
  'ferry-hungry':'cooperative co-op cooking chefs kitchen noodles rice eggs food boat ferry harbour harbor pantry dinner restaurant rescue service',
  'borrowed-walls':'medieval politics intrigue political succession duchy claimant alliances pact houses bribe expose envoy estate horse riding strategy competitive solo hart fox boar keep abbey ford',
  millwater:'cooperative city builder economy industry housing transport railway tram planning infrastructure power mill',
  boss:'streamer versus chat boss fight signature arena Jinra Vey Brann Soryn Razek Varro Silt Morrow Orrin minion cannon slingshot warrior hook bell keyboard arcade brawler combo',
  wagons:'co-op cooperative cosy cozy caravan camp ferry rescue bell lantern hunt gift woodland stories animals journey fish forage planting habitats cottage pond garden nest',
  aisle:'co-op cooperative supermarket grocery groceries retail shop simulator cashier scanner checkout delivery dock till trolley stock milk pennybridge',
  cork:'alchemy potion tavern merchant shopkeeper grey market Prague Europe wedding Azeroth Undermine Warcraft Runeterra Piltover Zaun League of Legends',
  seal:'medieval war castle political election tactics Europe Frankfurt Stag Raven Ironforge Azeroth Warcraft Demacia Runeterra League of Legends',
  lastshop:'co-op raid forge sword shield potion runes fantasy blacksmith crafting Cinder King',
  farm:'co-op farm simulator animals crops vegetables chicken coop town quests',
  tower:'zombie infected survival horror co-op radio blackout apartment',
  village:'Life is Feudal Frostpunk',climber:'jump king survival mountain avalanche',rift:'moba minion'
};
const botFeatures={
  'ferry-hungry':'Calls menu changes, crossing warnings and final service. Use !me to find your stove.',
  'borrowed-walls':'Calls the council and reports the succession. !me finds your rider and !help shows orders.',
  millwater:'Announces the tram, census and inspections. !me locates a roof and !help lists orders.',
  boss:'Announce bells and the last 30 seconds. !me finds a fighter and !help lists the controls.',
  wagons:'Includes !me to find your wagon, !help for the current ticket and route updates.',
  aisle:'Includes !help for available jobs, !me to find your apron and urgent shop notices.',
  cork:'Includes !help for the current ticket, !me to find a stall and !score for silver.',
  seal:'Includes !court reports, battle warnings and election results.',
  climber:'Includes avalanche alerts and public !route suggestions.',
  lastshop:'Includes public !shop reports, !me bench details and raid alerts.',
  dungeon:'!scout suggests an order for the hero who asks.',
  estate:'!market 1 quotes a district. !portfolio posts your balance and landing options publicly.',
  farm:'!quest repeats a town request publicly.',
  rift:'Includes !league reports, unlocks and tower warnings.',
  village:'Includes !winter forecasts, rescue flares, shortages and storm reports.',
  tower:'Posts room details for !me and signal reports for !radio, plus infection and rescue alerts.'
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
    ${id==='boss'?`<fieldset class="gm-roster">
      <legend>Choose your fighter</legend>
      <div class="gm-portraits">${champions.map((c,i)=>`<label>
        <input type="radio" name="champion" value="${c.id}" ${i?'':'checked'} aria-describedby="gm-technique">
        <span style="--face-x:${i%3*50}%;--face-y:${Math.floor(i/3)*50}%;--accent:${c.tint}"><i></i>${c.name}</span>
      </label>`).join('')}</div>
      <div id="gm-technique" aria-live="polite"><strong></strong><span></span><small></small></div>
    </fieldset>`:''}
    ${id==='millwater'?`<label>Town rules<select name="stakes" aria-describedby="gm-stakes-note">
      <option value="crew">Cooperative</option><option value="charter">Charter · optional loans</option>
    </select></label><small id="gm-stakes-note" role="status"></small>`:''}
    ${id==='aisle'||id==='wagons'?`<label>${id==='wagons'?'Trail rules':'Stakes'}<select name="stakes" aria-describedby="gm-stakes-note">
      <option value="crew">${id==='wagons'?'Cooperative':'Crew'}</option>
      <option value="high">${id==='wagons'?'Lantern Hunt':'High Stakes'}</option>
    </select></label>
    <small id="gm-stakes-note" role="status"></small>
    <label>${id==='wagons'?'Journey':'Shift'} length<select name="pace">
      <option value="normal">Normal · 6 minutes</option>
      <option value="relaxed">Relaxed · 7½ minutes</option>
    </select></label>`:''}
    ${id==='cork'?`<label>Market<select name="campaign">
      <option value="europe">Europe · Prague wedding</option>
      <option value="undermine">Azeroth · Undermine</option>
      <option value="zaun">Runeterra · Piltover and Zaun</option>
    </select></label><small class="gm-campaign-note"></small>
    <label>Time per order<select name="pace">
      <option value="normal">30 seconds</option>
      <option value="relaxed">40 seconds · Longer stream delay</option>
    </select></label>`:''}
    ${id==='seal'?`<label>Campaign<select name="campaign">
      <option value="europe">Europe · Imperial election</option>
      <option value="ironforge">Azeroth · Ironforge</option>
      <option value="demacia">Runeterra · Demacia</option>
    </select></label><small class="gm-campaign-note">Compete in seven cities. Win four seals to claim the crown.</small>`:''}
    ${live?'<small>Connect chat in <a href="#livedesk">Live desk</a>. Only approved commands count. Hiding OBS keeps the game running.</small>':''}
    ${v.seconds?`<label>Round timer<select name="pace">
      <option value="normal">${v.seconds} seconds</option><option value="relaxed">${v.seconds+15} seconds</option>
      <option value="manual">Host closes each turn</option></select></label>
      <small>${v.individual?'Every player locks in one move. The first move starts the clock. Change it before time runs out.':'The first vote starts the clock. Each viewer can change their vote until it closes.'}</small>`:
      id==='ferry-hungry'?'<small>1–99 chefs. The first !join starts three 110-second crossings. Allow 0.8 seconds between orders.</small>':
      id==='borrowed-walls'?'<small>1–99 envoys. The first !join starts five 42-second days. Allow 3 minutes 30 seconds and leave 0.8 seconds between orders.</small>':
      id==='millwater'?'<small>1–99 owners. First !join or !build starts six minutes. Allow 0.8 seconds between orders.</small>':
      id==='boss'?'<small>1–99 warriors plus the streamer. The first fighter starts the three-minute clock. Chat orders last four volleys. Streamer keyboard controls are real time.</small>':
      id==='wagons'?'<small>1–99 wagons. The first !join or valid gift starts the clock. Allow 0.8 seconds between orders from the same chatter.</small>':
      id==='aisle'?'<small>The first worker starts the clock. Up to 99 can join. Allow 0.8 seconds between orders from the same player.</small>':
      id==='cork'?'<small>The first brewer starts the clock. Take ten orders and settle any returns. Players can join through order eight.</small>':
      id==='seal'?'<small>The first captain starts the campaign. Orders repeat. Each battle has a convoy at 25 seconds and an assault at 50.</small>':
      id==='climber'?'<small>Let chat join before climbing. The first upward move starts the storm. Each player can act every 0.8 seconds.</small>':
      id==='lastshop'?'<small>The first shopkeeper starts the raid. Each of three rounds gives chat 42 seconds to craft and 24 to fight. Up to 99 players can switch jobs every 0.8 seconds.</small>':
      id==='tower'?'<small>The first resident starts a four-minute countdown. Orders repeat every six seconds. Players can switch jobs every 0.8 seconds.</small>':
      v.realtime?'<small>Players can act every 0.8 seconds. Earlier commands are ignored.</small>':
      '<small>Each valid move plays immediately. Quiet chat pauses progress naturally.</small>'}
    ${check('visible','Show on OBS at start',!live)}
    ${check('anonymous','Replace names with player numbers')}
    ${live?check('bot','Reply in Twitch chat')+'<small>Posts help for !game and points for !score. '+(botFeatures[id]?botFeatures[id]+' ':'')+'One reply per 20 seconds across the channel. Requires Twitch chat write access.</small>':''}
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
          (['borrowed-walls','ferry-hungry'].includes(id)?'<option value="1">Effects only</option>':'<option value="1">Unavailable</option>')}
      </select></label>
      <label>Audio output<select name="output">
        ${Object.entries({landscape:'Landscape OBS',portrait:'Portrait OBS',desk:'Desk only',off:'Off'}).map(([key,name])=>
          `<option value="${key}" ${key===mix.output?'selected':''}>${name}</option>`).join('')}
      </select></label>
      ${level('music','Music')}${level('effects','Sound effects')}
    </div>
    <small>${mix.track||['borrowed-walls','ferry-hungry'].includes(id)?'':'Music unavailable. '}Set a level to 0 to mute it. Only the selected output plays audio. Monitor links stay silent.</small>
  </div>`;
}

function ferryPrompt(v){
  const {started,closed,special,hint}=v.scene.ferry;
  if(v.phase==='paused')return 'Ferry Hungry · Kitchen paused. Wait for the clock to resume.';
  if(!started)return 'Ferry Hungry · Claim a stove with !join. Try !cook egg then !finish rice. Feed the last ferry and one earlier boat!';
  return ['Ferry Hungry',closed?'Find your stove with !me.':'Claim a stove with !join.','Special · '+special,hint,'!pass safe tries a partner first, then the pantry.'].filter(Boolean).join(' · ');
}

function wallsPrompt(v){
  const {started,closed,commands,hint}=v.scene.walls;
  if(v.phase==='paused')return 'The Empty Saddle · Council paused. Hold your orders.';
  if(v.phase==='ended')return 'The Empty Saddle · '+v.scene.walls.reason;
  if(!started)return 'The Empty Saddle · The duke’s horse returned alone. Type !join, find your rider with !me and ride for your house.';
  const orders=commands.filter(cmd=>/^!(back|ride|bribe|expose|pact)\b/.test(cmd));
  return ['The Empty Saddle',closed?'Find your rider with !me.':'Join the council with !join.',hint,...orders].filter(Boolean).join(' · ');
}

function wagonPrompt(trip){
  const {ticket,closed,phase}=trip;
  if(phase==='supper'||phase==='ended')return 'Where the Wagons Were · Bring your guests to supper. Use !score to see your stamps.';
  const offer=phase==='travel'?'Gifts have closed.':
    (closed?'Use !me to find your wagon.':'Type !join to claim a wagon.')+` Give the local craft with !gift ${ticket} new or your packed tool with !gift ${ticket} pack.`;
  const path=trip.stop===1?`Row your guest across with !row ${ticket}.`:
    trip.stop===2?`Grow and harvest the tree with !water ${ticket} then !pick ${ticket}.`:
    `Use !me to find your sign and send !beam ${ticket} followed by its name.`;
  const pond=phase==='travel'?'':` Gather with !fish ${ticket} and !plant ${ticket} for a duck pond.`;
  return `Where the Wagons Were · ${offer} ${path} Or pair with someone using !lend ${ticket}. Fill the chairs at two stops to win.${pond}`;
}

function supperReport(trip){
  const feast=`${trip.wins}/3 stops won · ${trip.dishes}/3 dishes`;
  if(trip.stakes!=='high')return feast;
  const winners=trip.huntWinners;
  const names=winners.slice(0,4).map(n=>'#'+n).join(', ');
  return feast+' · Lantern Hunt · '+(names||'No winner')+(winners.length>4?' and '+(winners.length-4)+' more':'');
}

function chatCommands(v,seat){
  if(v.scene?.walls||v.scene?.ferry){
    if(seat)return seat.commands;
    const {closed,seats}=v.scene.walls||v.scene.ferry;
    return !closed||seats.some(s=>s.parked&&!s.eliminated)?['!join']:[];
  }
  if(v.scene?.results)return v.scene.results.left?v.scene.results.rows.filter(p=>!p.bot).slice(0,4).map(p=>'!honor #'+p.n):[];
  if(v.scene?.millwater){
    if(seat)return seat.commands;
    const m=v.scene.millwater;
    return m.t>=300000||m.seats.length>=99?m.seats.some(p=>p.parked)?['!join']:[]:
      ['!join','!build mill','!build depot','!build works','!build kiln'];
  }
  if(v.id==='boss')return seat?seat.commands:v.scene.boss.final||v.players>=99?[]:['!join','!cannon high hook','!sling low','!spawn spring'];
  if(v.scene?.wagons){
    if(seat)return seat.commands;
    const {closed,seats,commands}=v.scene.wagons;
    if(closed)return seats.some(w=>w.parked)?['!join']:[];
    return commands.filter(cmd=>cmd==='!join'||cmd.startsWith('!gift '));
  }
  if(v.scene?.aisle){
    if(seat)return seat.commands;
    const {closed,workers,commands}=v.scene.aisle;
    if(closed)return workers.some(w=>!w.connected)?['!join']:[];
    return commands.filter(cmd=>!cmd.startsWith('!rush '));
  }
  if(v.practiceSeats){
    if(!seat){
      if(v.scene.cork)return v.scene.cork.closed?[]:['!join',...v.scene.cork.options.slice(0,3).map(o=>o.command)];
      if(v.scene.seal)return v.players>=99||v.scene.seal.closed?[]:['!join','!guard','!escort','!flank'];
      if(v.players>=99||v.scene.storm?.escapeIn!=null)return [];
      return v.scene.tower?['!join','!power','!search']:
        v.scene.shop?['!join','!forge','!ward','!brew','!rune']:['!join','!climb left','!climb right','!route'];
    }
    if(v.scene.tower)return [...seat.commands,'!me','!radio'];
    if(v.scene.shop||v.scene.seal||v.scene.cork)return seat.commands;
    // The nearest-rival shortcut remains usable even on a crowded ledge.
    return [...seat.commands.filter(cmd=>!cmd.startsWith('!push ')),'!route'];
  }
  const commands=[...v.choices,...v.actions].map(c=>c.cmd);
  if(v.id==='farm'&&v.realtime)commands.push('!work','!quest');
  if(v.id==='dungeon')commands.push('!scout');
  if(v.scene?.league)commands.push('!class ranger','!gank bot','!skill','!dash','!ult','!rally','!league');
  if(v.id==='village'&&v.realtime)commands.push('!build sled','!build beacon','!rescue','!winter');
  return [...new Set(commands)];
}

function rehearsal(scene) {
  const numbered=scene.tower||scene.shop||scene.storm||scene.seal||scene.cork||scene.aisle||scene.wagons||scene.millwater||scene.walls||scene.ferry||scene.boss?.seats;
  return `<div class="panel gm-stack gm-practice">
    ${scene.boss?.seats?`<label class="gm-row gm-boss-legacy">Chat defence<select name="giant">
      <optgroup label="Guard">${['!catch high','!catch mid','!catch low','!bat high','!bat mid','!bat low','!stomp'].map(c=>`<option>${c}</option>`).join('')}</optgroup>
      <optgroup label="Return">${['cannon','sling','drop'].map(c=>`<option>!return ${c}</option>`).join('')}</optgroup>
      <optgroup label="Sweep">${['high','mid','low'].map(c=>`<option>!sweep ${c}</option>`).join('')}</optgroup>
    </select></label>${button('practiceBoss','Play boss move')}`:''}
    <div class="gm-row"><h2>Try a move</h2>
      <select aria-label="Simulated chatter" name="viewer">
      ${practiceNames.map(n=>`<option>${n}</option>`).join('')}</select></div>
    ${numbered?'<small class="gm-seat" role="status" aria-atomic="true"></small>':''}
    <form class="gm-chat">
      <input name="chat" aria-label="Chat command" placeholder="Try !join" maxlength="120" autocomplete="off">
      <button class="primary" type="submit">Send</button>
    </form>
    <div class="actions gm-suggestions" role="group" aria-label="Send a suggested command"></div>
    <label class="gm-row">Rehearsal size<select name="size"><option>20</option><option>50</option><option>80</option>${scene.port?'<option>120</option>':numbered?'<option>99</option>':''}</select></label>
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
  let fight,board,players,latest,selected='',layout='',busy=false,offline=false,closed=false;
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
        b.dataset.gm==='crowd'&&(latest.phase!=='open'||latest.animating||(!latest.simulated&&latest.players>=Number(find('[name=size]').value)))||
        b.dataset.gm==='interact'&&(latest.phase!=='open'||latest.animating)||
        b.dataset.gm==='fight'&&latest.phase!=='open'||
        b.dataset.gm==='practiceBoss'&&(latest.phase!=='open'||latest.scene.boss.fight.active)||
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
      fight?.destroy(); fight=null;
      board?.destroy(); board=null;
      players?.destroy(); players=null;
      find('.gm-bar h2').textContent=id?catalogue[id][0]:'Game library';
      find('.gm-bar p').textContent=id?catalogue[id][2]:'Select a game to preview and set up a '+(live?'live round.':'rehearsal.');
      find('.gm-bar a').href=id==='tower'?'/games-help.html#dead-air-tower':
        id==='ferry-hungry'?'/games-help.html#ferry-hungry':
          id==='borrowed-walls'?'/games-help.html#borrowed-walls':
        id==='millwater'?'/games-help.html#millwater':
        id==='boss'?'/games-help.html#boss-catch':
        id==='wagons'?'/games-help.html#where-the-wagons-were':
        id==='aisle'?'/games-help.html#aisle-99':
        id==='cork'?'/games-help.html#crooked-cork':
        id==='seal'?'/games-help.html#fourth-seal':
        id==='lastshop'?'/games-help.html#last-shop':
        id==='climber'?'/games-help.html#hosting-a-tower-race':'/games-help.html';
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
            ${id==='boss'&&!ended?button('fight','Fight as boss','primary'):''}
            <p class="gm-explain"></p>
            <div class="gm-host" hidden><h3>Host move</h3><div class="actions"></div><small>Choose before the first chat order.</small></div>
            ${ended?button('again','Play again','primary')+button('clear','Back to games'):
              `<div class="gm-controls">${v.seconds?button('resolve',v.individual?(v.id==='checkpoint'?'Reveal case':v.scene.port?'Close market':'Resolve turn'):'Close vote','primary'):''}${button('pause','Pause')}</div>`}
            ${button('visibility','')}
            ${ended?'':(live?button('prompt','Copy chat prompt'):'')+button('finish','End round','quiet danger')}
            <small class="gm-record"></small>
          </div>
          ${live||ended&&!v.scene?.results?.left?'':rehearsal(v.scene)}`}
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
      if(id==='boss'&&idle){
        const roster=find('.gm-portraits');
        import('./boss-faces.js').then(({faceSheet})=>{
          if(roster.isConnected)roster.style.setProperty('--faces',`url("${faceSheet}")`);
        });
      }
      if(id==='boss'&&!idle&&!ended)fight=bossController(root,v.round,championFor(v.scene.boss.champion),async packet=>{
        if(latest?.round!==packet.round||latest.phase!=='open')return;
        await json('/api/games',{method:'POST',headers:{'Content-Type':'application/json',
          'X-Lyv-Action':await session(),'X-Lyv-Mode':mode},body:JSON.stringify(packet)});
      });
    }
    if (!id) {lock();return;}
    const data=idle?{...v.preview[id],phase:'preview',id}:v;
    if(!idle&&data.mix){
      if(!editingMix&&!savingMix)refreshLevels(data.mix);
      audio.update(data,'desk');
    }
    if(idle&&id==='boss'){
      const champ=championFor(find('[name=champion]:checked').value);
      find('#gm-technique strong').textContent=champ.name+' · '+champ.arena;
      find('#gm-technique span').textContent=champ.lore;
      find('#gm-technique small').textContent='E · '+champ.signature+' at 40 meter. '+champ.effect+
        ' R · '+champ.alternate+' at '+alternateCost+'. '+champ.alternateEffect;
      board.update({...data,scene:{...data.scene,boss:{...data.scene.boss,champion:champ.id,
        fight:{...data.scene.boss.fight,champion:champ.id}}}});
    }else if(idle&&id==='millwater'){
      const stakes=find('[name=stakes]').value;
      find('#gm-stakes-note').textContent=stakes==='charter'?
        'Owners can borrow against a loft. Two missed payments can cost them their block.':
        'Keep the town lit and finish the tram together. Everyone keeps their block.';
      board.update({...data,scene:{...data.scene,millwater:{...data.scene.millwater,stakes}}});
    }else if(idle&&(id==='aisle'||id==='wagons')){
      const stakes=find('[name=stakes]').value;
      const pace=find('[name=pace]').value;
      const note=find('#gm-stakes-note');
      const rule=id==='wagons'?(stakes==='high'?'One trail guess per stop. Two misses end your hunt. You can still give and lend.':'Everyone can retry a missed trail. Fill the chairs at two stops to win together.'):
        stakes==='high'?'Workers can take optional rush tickets. Dropping two accepted tickets ends their shift.':'Everyone can finish the shift. No rush tickets or dismissals.';
      if(note.textContent!==rule)note.textContent=rule;
      const preview={...data.scene[id],stakes,rate:pace==='relaxed' ? .8 : 1};
      board.update({...data,pace,scene:{...data.scene,[id]:preview}});
    }else if(idle&&id==='cork'){
      const campaign=find('[name=campaign]').value;
      find('.gm-campaign-note').textContent={
        europe:'A wedding courier needs silence. What happens when he has to ring the bell?',
        undermine:'From order six, spend your inspection stamp to insure a risky shipment for two silver.',
        zaun:'On order six, sell a filter upstairs for seven or help a regular who can save your next bottle.'
      }[campaign];
      const pace=find('[name=pace]').value;
      const cork={...data.scene.cork,...data.markets[campaign],remainingMs:data.windows[pace]};
      board.update({...data,scene:{...data.scene,cork}});
    }else if(idle&&id==='seal'){
      const campaign=find('[name=campaign]').value;
      const note=find('.gm-campaign-note');
      const campaignText={
        europe:'Compete in seven cities. Win four seals to claim the crown.',
        ironforge:'Use !lift to save a stalled convoy at the cost of your one pardon.',
        demacia:'Use !magic to heal a wound. The rival court gains the tie-break.'
      };
      if(note.textContent!==campaignText[campaign])note.textContent=campaignText[campaign];
      // Preview scenery locally without changing a live game or its rules.
      const city={europe:data.scene.seal.city,ironforge:'High Seat',demacia:'High Silvermere'}[campaign];
      board.update({...data,scene:{...data.scene,seal:{...data.scene.seal,campaign,city}}});
    }else board.update(data);
    fight?.update(v);
    players.update(data);
    find('.gm-instructions p').textContent=id==='ferry-hungry'?
      'Send !join, then !me to find your stove. Try !cook egg then !finish rice. With friends, send !pass 12 to the open rice or noodles at stove 12. !pass safe tries a partner, then the pantry. Match the special for a lunch box. Use !cool before a rush burns. Feed the last ferry and at least one earlier boat.':
      id==='borrowed-walls'?
      'Join with !join. Find your envoy with !me. Back Hart, Fox or Boar with !back fox. Ride for four seconds with !ride ford, !ride abbey or !ride keep. Each dusk the house leading the most estates earns a crown. Buy influence with !bribe or cancel all local bribes with !expose. Send !pact 17 to team up with envoy 17. They must pact back.':
      id==='millwater'?
      'Try !build mill for bread, !build works for power or !build depot for access. Use !me to find your plot. Add a loft with !floor 2 and help lay track with !works tram from 2:00. Hold enough lit floors at 5:45 and 6:00.':
      id==='boss'?
      'Click Fight as boss. Face a shot with ← or →, then strike as it reaches you. A jabs mid, S kicks high or mid, D punches high. Tap A A S for both sides, A S D to launch, S A D for a long ram or A D S to sweep both sides low and mid. F guards and G throws. Spend meter on E at 40, R at '+alternateCost+' or Q at 100. Esc returns here. Viewers type !join, !me to find their fighter, !cannon high hook or !sling low. !again reloads.':
      id==='wagons'?
      'Claim a wagon with !join. Type !me to spot it. Use the current ticket to give one tool. Row across the river, water and pick fruit, then aim a beacon. You can also lend or echo. Follow clues for dishes and build homes for animals. Win two stops for a reunion.':
      id==='aisle'?
      'Type !join to clock in and !me to find your apron. Five baskets block the milk delivery. Choose !till 2 express to clear the crossing or !stock 4 long to take the detour. Make a profit, sell at least 75% of ordered units and clear every notice.':
      id==='cork'?
      'Type !join to open a stall and !me to find it. Copy the current recipe. Back room sales pay more but can cause trouble two orders later. Recall your bottle or mend someone else’s. Two citations close a stall.':
      id==='seal'?
      'Type !join to lead a regiment. Find your banner with !me. Cover the gate with !guard, move grain with !escort or strike with !flank. Send !ransom and a captive’s number to claim their next point.':
      id==='lastshop'?
      'Send !join and use !me to spot your shopkeeper. Choose !forge for blades, !ward for shields, !brew for potions or !rune to pierce armour. Work repeats every six seconds. Spend three sparks with !rush to double your next two actions.':
      id==='tower'?
      'Send !join to power the radio and !me to find your room. Use !board on your door or !cover followed by a neighbour’s room number. Send !search to restock. If you turn, !howl hunts the weakest marked door.':
      [data.prompt,data.hint].filter(Boolean).join(' ');
    if (!idle) {
      const tower=v.scene?.tower;
      const shop=v.scene?.shop;
      const city=v.scene?.millwater;
      const ferry=v.scene?.ferry;
      const walls=v.scene?.walls;
      const giant=id==='boss'?v.scene.boss:null;
      if(giant&&!live&&!ended){
        find('.gm-boss-legacy').hidden=giant.fight.active;
        find('[data-gm=practiceBoss]').hidden=giant.fight.active;
      }
      const wagons=v.scene?.wagons;
      const aisle=v.scene?.aisle;
      const cork=v.scene?.cork;
      const court=v.scene?.seal;
      const storm=id==='climber'&&v.scene?.storm;
      const shopTitle=shop?.outcome&&({victory:'Cinder King defeated',fallen:'Party defeated',escaped:'Cinder King escaped'})[shop.outcome];
      const title=walls?.winner?walls.winner[0].toUpperCase()+walls.winner.slice(1)+' takes the saddle':giant?.ending?v.prompt:wagons&&ended&&wagons.ending?wagons.ending:aisle&&ended&&aisle.ending?aisle.ending:court?.winner>=0&&court?.winner!=null?['Stag wins','Raven wins'][court.winner]:
        shopTitle||(tower?.outcome?(tower.outcome==='sent'?'Survivors win':'Infected win'):ended?resultTitle(v):'');
      find('.gm-phase').textContent=title||(paused?'Paused':v.realtime?'Round running':v.individual?(v.id==='checkpoint'?'Inspecting':'Orders'):v.seconds?'Voting':'Playing');
      const active=v.scene?.active;
      const summary=Array.isArray(active)&&v.scene.league&&!ended?['Ruby','Azure'].map((team,i)=>
        team+' '+active[i]+(active[i]<active[1-i]?' + '+v.scene.substitutes+' CPU':'')).join(' / '):'';
      find('.gm-players').textContent=summary||(ferry?`${ferry.seats.length}/99 stoves · ${ferry.seats.filter(s=>!s.eliminated&&!s.parked).length} cooking`:
        walls?`${walls.seats.length}/99 envoys · ${walls.seats.filter(p=>!p.parked).length} active`:
        city?`${city.seats.length}/99 plots · ${city.stakes==='charter'?'Charter':'Cooperative'}`:wagons?`${wagons.seats.length}/99 wagons · ${wagons.stakes==='high'?'Lantern Hunt':'Cooperative'}`:
        aisle?`${v.players}/99 workers · ${aisle.stakes==='high'?'High Stakes':'Crew'}`:
        cork?cork.slots.length+'/99 stalls · '+cork.warnings.length+' returns':storm?`${v.scene.units.filter(m=>!m.safe).length} climbing · ${storm.safe} escaped`:shop?`${v.players}/99 shopkeepers`:
        tower&&v.players?
        `${tower.survivors} alive · ${tower.infected} infected · ${v.players}/99 rooms`:v.players+' player'+(v.players===1?'':'s'));
      find('.gm-state').textContent=v.visible?'OBS on':'OBS hidden';
      find('.gm-state').classList.toggle('good',v.visible);
      find('[data-gm="visibility"]').textContent=v.visible?'Hide from OBS':'Show on OBS';
      find('.gm-explain').textContent=ended?(wagons?.ending?supperReport(wagons):v.note):paused?'Play and timers are frozen.':v.animating?
        'Showing the result…':
        ferry?(!ferry.started?'Send !join to start breakfast.':`Boat ${ferry.boat}/3 · ${ferry.special} · ${ferry.manifest.served}/${ferry.manifest.target} fed. ${ferry.hint}`):
        walls?(!walls.started?'Send !join to open the council.':`Day ${walls.day}/5 · ${walls.card.title}. ${walls.hint}`):
        city?(!city.started?'Send !join or !build mill to start the clock.':v.stats.join(' · ')+'. '+v.hint):
        giant?(!giant.started?'Send !join to begin. ':v.stats.join(' · ')+'. ')+(giant.fight.active?'Keyboard fight · Resume with Fight as boss.':live?'Click Fight as boss, then face the shot.':'Add a crowd, then select Fight as boss.'):
        wagons?!wagons.started?'Send !join to start the journey.':
          wagons.phase==='supper'?'Supper · '+supperReport(wagons):
          `${wagons.title} · Ticket ${wagons.ticket} · ${Math.ceil(wagons.stopMs/wagons.rate/1000)}s to departure · ${wagons.chairs}/${wagons.target} chairs${wagons.phase==='travel'?' · Last favours':''}`:
        aisle?!aisle.started?'Send !join to start the shift.':
          [`${aisle.receipt.sold} sold · target ${aisle.receipt.required}`,aisle.notices.length?'Open notices · '+aisle.notices.length:'No notices',
            aisle.notices[0]?.command||aisle.lastEvent?.text].filter(Boolean).join(' · '):
        cork?cork.phase==='waiting'?'Send !join to open the tavern.':
          `Ticket ${cork.ticket} · ${Math.ceil(cork.remainingMs/1000)}s · ${cork.request||'Last returns'}${cork.lastEvent?' · '+cork.lastEvent.text:''}`:
        court?!v.players?'Send !join to begin the election.':
          `${court.city} · ${court.impactIn}s to ${court.phase} · Stag ${court.seals[0]} · Raven ${court.seals[1]}. ${court.tip}`:
        storm?storm.escapeIn!=null?`Rescue closes in ${storm.escapeIn}s. Reach ledge ${v.scene.summit} to share the win.`:
          storm.riseIn==null?'Send !join to get ready. Start with !climb left or !climb right.':
          `Safe from ledge ${storm.nextCut} in ${storm.riseIn}s. ${storm.side?'Right':'Left'} ridge avalanche in ${storm.avalancheIn}s.`:
        shop?!v.players?'Send !join to open the shop.':
          `Round ${shop.round}/3 · ${shop.phase==='craft'?'Craft':'Clash'} ${shop.phaseIn}s · Party ${shop.party}% · King ${shop.boss}% · ${shop.tip}`:
        tower?!v.players?'Send !join to start the four-minute countdown.':
          `Radio ${Math.floor(tower.power)}% · ${tower.attackIn}s to attack · ${tower.seconds}s to blackout`:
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
      leaders.innerHTML=v.leaders.map(p=>`<li class="gm-row"><span>${html(p.label)}</span><b>${p.score} pts</b></li>`).join('')||
        (ferry?'<li>Claim a stove with !join</li>':walls?'<li>Join the council with !join</li>':'<li>Join with any move</li>');
      const host=find('.gm-host');
      host.hidden=ended||!v.hostChoices?.length;
      if(!host.hidden){
        host.querySelector('.actions').innerHTML=v.hostChoices.map(c=>`<button data-gm="host" data-host="${html(c.cmd)}" class="small">${html(c.label)}</button>`).join('');
      }
      const suggestions=find('.gm-suggestions');
      if (suggestions) {
        find('[data-gm="interact"]').hidden=!v.simulated||!v.jobs;
        find('[data-gm="interact"]').textContent=ferry?'Send kitchen orders':walls?'Send envoy orders':city?'Send building orders':giant?'Change fighter orders':wagons?'Send caravan orders':storm?'Equip the crowd':v.scene.port?'Check market prices':'Send crowd to work';
        find('[data-gm="crowd"]').textContent=reserveRoom(v)?'Add 99 including '+find('[name=viewer]').value:!v.simulated?'Add players':
          v.seconds?'Submit crowd orders':v.realtime?'Play crowd actions':'Play four crowd moves';
        const rescue=ferry?.closed||walls?.closed||city?.t>=300000||giant?.final||storm?.escapeIn!=null||court?.closed||aisle?.closed||wagons?.closed;
        find('[data-gm="crowd"]').hidden=rescue&&!v.simulated;
        find('[name=size]').parentElement.hidden=!!v.simulated||rescue;
        if(ended){
          const panel=suggestions.closest('.panel');
          panel.hidden=!v.scene.results.left;
          panel.querySelector('h2').textContent='Honor a player';
          panel.querySelector('small').textContent='Use a chatter from this match. Send !honor #number or !honor @username.';
          for(const field of panel.querySelectorAll('label,[data-gm]'))field.hidden=true;
        }
        const viewer=find('[name=viewer]').value;
        const selectedSeat=v.practiceSeats?.[viewer];
        const me=selectedSeat&&(ferry?.seats||walls?.seats||city?.seats||giant?.seats||wagons?.seats||aisle?.workers||cork?.slots||tower?.rooms||shop?.crew||court?.units||v.scene.units)?.find(person=>person.n===selectedSeat.number);
        if(ferry){
          find('.gm-seat').textContent=me?
            ['Stove '+me.address,me.eliminated?'Shuttered':me.parked?'Away':me.pan?me.pan.ingredient+' · '+me.pan.phase:'Ready to cook',
             me.scorches+'/2 burns',me.dishes+' served',me.feedback?.text].filter(Boolean).join(' · '):
            rescue?'New stoves closed. Select a current chef.':'Send !join to claim a stove for '+viewer+'.';
        }
        if(walls){
          const slot=find('.gm-seat');
          const message=me?[
            'Envoy '+me.address,me.house,
            me.arriveAt>walls.t?'Riding to '+me.site:me.site,
            me.exposing?'Exposing bribes':me.bribed?'Bribe paid':'',
            me.pact?'Pact #'+me.pact:'',me.coins+' coins',me.points+' renown'
          ].filter(Boolean).join(' · '):
            rescue?'Entry closed. Select an existing envoy.':'Send !join to seat '+viewer+' at court.';
          if(slot.textContent!==message)slot.textContent=message;
        }
        if(city){
          find('.gm-seat').textContent=me?
            [me.address,me.eliminated?'Municipal':me.business??'Cottage',me.lit+'/'+me.floors+' lit',
              me.missing?'Needs '+me.missing:'',me.job?.cmd,me.queued?'Next '+me.queued:''].filter(Boolean).join(' · '):
            rescue||city.seats.length>=99?'New plots closed. Select a current owner.':'Send !join or choose a business for '+viewer+'.';
        }
        if(giant){
          find('.gm-seat').textContent=me?'#'+me.n+' · '+(me.eliminated?'Out':me.body+' · '+me.launcher+' '+me.zone+' · '+me.remaining+' shots')+(me.last?' · '+me.last:''):
            giant.final||v.players>=99?'Entry closed. Select a fighter who already joined.':'Send !join or choose a shot for '+viewer+'.';
        }
        if(wagons){
          const slot=find('.gm-seat');
          const job=me&&({rowing:'Rowing across',growing:'Tree growing',queued:'Harvest queued',ripe:'Ready to pick',beaming:'Beacon lit'})[me.task];
          const message=me?[`Wagon #${me.n}`,'Packed '+me.pack,me.gift?'Gave '+me.gift:'',
            me.rescued?'Guest aboard':me.echoMs!=null?'Echo rigged':job||me.signal&&'Aim at '+me.signal||(me.gift?'Ready to rescue':''),
            me.found?'Found at '+me.found:me.clue,me.nature?.action&&'Busy · '+me.nature.action,
            me.nature?.items.join(' + '),me.nature?.homes.join(', '),me.out?'Retired from hunt':''].filter(Boolean).join(' · '):
            wagons.phase==='supper'?'The guests have arrived.':wagons.closed?'No new wagons. Returning keepers can use !join.':'Send !join to claim a wagon for '+viewer+'.';
          if(slot.textContent!==message)slot.textContent=message;
        }
        if(aisle){
          const slot=find('.gm-seat');
          const message=me?`Apron #${String(me.n).padStart(2,'0')} · ${me.fired?'Spectating':me.resting?'Resting':me.role||me.job} · ${me.marks} marks`:
            aisle.closed?'No new aprons. Returning workers can use !join.':'Send !join to clock in as '+viewer+'.';
          if(slot.textContent!==message)slot.textContent=message;
        }
        if(cork){
          const slot=find('.gm-seat');
          const message=me?`Stall ${me.n} · ${me.silver} silver · ${me.citations}/2 citations · ${me.status==='closed'?'Closed':me.warning?'Bottle returned':me.saleQueued?'Dose queued':'Awaiting order'}`:
            cork.closed?'Enrolment closed. Choose an existing brewer.':'Send !join to open a stall for '+viewer+'.';
          if(slot.textContent!==message)slot.textContent=message;
        }
        if(court){
          const slot=find('.gm-seat');
          const message=me?`#${me.n} · ${me.team?'Raven':'Stag'} · ${me.status} · !${me.job}${me.debt?' · owes #'+me.debt:''}`:
            rescue?'Final battle. Join the next election.':
            v.players===99?'Field full. Select a captain who joined.':'Send !join to give '+viewer+' a banner.';
          if(slot.textContent!==message)slot.textContent=message;
        }
        if(shop){
          const seat=find('.gm-seat');
          const message=me?`Bench ${me.id} · !${me.job} · ${me.rush?me.rush+' boosted':me.sparks+'/3 sparks'} · ${me.score} pts`:
            v.players===99?'Shop full. Select a chatter who already joined.':
            'Send !join to open a bench for '+viewer+'.';
          if(seat.textContent!==message)seat.textContent=message;
        }else if(tower){
          const seat=find('.gm-seat');
          const message=me?`Room ${me.id} · ${me.infected?'Infected':'Survivor'} · !${me.job}${me.target?' '+me.target:''}`:
            v.players===99?'Tower full. Select a chatter who already joined.':
            'Send !join to claim a room for '+viewer+'.';
          if(seat.textContent!==message)seat.textContent=message;
        }
        if(storm){
          const seat=find('.gm-seat');
          const message=me?.safe?'Safe at the summit.':me?
            `#${me.n} · ${me.side?'Right':'Left'} ridge · Ledge ${me.level} · ${me.energy} stamina · ${me.frost}/3 frost`:
            selectedSeat?'Out of the climb. Join again next round.':
            rescue?'Rescue is open for existing climbers only.':
            v.players===99?'Climb full. Select a chatter who already joined.':'Send !join to enter as '+viewer+'.';
          if(seat.textContent!==message)seat.textContent=message;
        }
        const commands=chatCommands(v,selectedSeat);
        if(suggestions.dataset.moves!==commands.join('|')){
          suggestions.dataset.moves=commands.join('|');
          suggestions.innerHTML=commands.map(cmd=>`<button type="button" class="small" data-move="${html(cmd)}">${html(cmd)}</button>`).join('');
        }
      }
    }
    lock();
  }
  // The largest crowd would otherwise leave no room for a local player pass.
  function reserveRoom(v){
    return !!v.practiceSeats&&!v.players&&!v.simulated&&find('[name=size]').value==='99';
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
    if(action==='prompt'&&latest.scene?.ferry)return copy(ferryPrompt(latest),'Chat prompt');
    if(action==='prompt'&&latest.scene?.walls)return copy(wallsPrompt(latest),'Chat prompt');
    if(action==='prompt') return copy(latest.id==='millwater'?'Millwater · Claim a plot with !build mill, !build works or !build depot. Find it with !me. Add !floor 2 and help with !works tram from 2:00. Keep the city lit!':latest.id==='boss'?'Boss, Catch! · Ring all three bells. Try !cannon high hook, !sling low or !spawn fuse. !again renews four volleys. Find your number with !me.':latest.scene?.wagons?wagonPrompt(latest.scene.wagons):latest.scene?.aisle?
      'Aisle 99 · '+(latest.scene.aisle.closed?'Intake closed. Use !me to find your apron.':'Type !join to clock in and !me to find your apron.')+
      ' Choose a job with '+latest.scene.aisle.commands.filter(cmd=>!['!join','!me','!help'].includes(cmd)).join(' or ')+
      '. Make a profit, sell at least 75% and clear every notice!':
      latest.scene?.cork?
      'The Crooked Cork · !join to open a stall, !me to find it. Follow the current ticket. Sell safe or risk a lasting dose. Mend a rival’s bottle for two silver. Keep your licence and finish richest!':
      latest.scene?.seal?
      'The Fourth Seal · !join and !me to find your banner. !guard the gate, !escort grain or !flank the enemy. Use !ransom with a captive’s number to win their next point. First court to four seals wins.':
      latest.id==='climber'&&latest.scene?.storm?
      (latest.scene.storm.escapeIn!=null?'Rage Climber · Rescue is open! Reach ledge 28 before the countdown ends to share the win. Use !route for your next move.':
      'Rage Climber · !join then !climb left or !climb right for three hops. Stay above the red line. Switch ridges or !brace before the avalanche. At 3 frost you freeze out. !rest clears 1 frost. Use !route for a tip. Reach ledge 28 to escape.'):
      latest.scene?.shop?
      'Last Shop Before the Boss · !join the crew. !me finds you. !forge attacks, !ward blocks, !brew heals and !rune pierces armour. !rush spends three sparks to double your next two actions. Type !shop for a raid report.':
      latest.scene?.tower?
      'Dead Air Tower · !join to crank the radio. !me finds your room. !board protects your door. !search restocks supplies. Use !cover with a neighbour’s room number to help them. If you turn, hunt with !howl.':
      latest.prompt+' '+chatCommands(latest).join(' / '),'Chat prompt');
    if(offline || !latest) return;
    const v=latest;
    if(action==='fight'){
      fight.open();
      fight.update(v);
      return;
    }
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
      else if(action==='practiceBoss'&&!live)await control({action,cmd:find('[name=giant]').value,...round});
      else if(action==='host') await control({action,cmd:move,...round});
      else if(action==='crowd'){
        const size=Number(find('[name=size]').value);
        if(!live&&reserveRoom(v))await send({type:'audience.submit',platform:'local',name:find('[name=viewer]').value,text:'!join'});
        await control({action,...round,size});
      }
      else if(action==='start') await control({action,id:selected,mix:readMix(),pace:find('[name=pace]')?.value??'normal',
        champion:find('[name=champion]:checked')?.value,campaign:find('[name=campaign]')?.value,stakes:find('[name=stakes]')?.value,
        anonymous:find('[name=anonymous]').checked,visible:find('[name=visible]').checked,bot:!!find('[name=bot]')?.checked});
      else if(action==='again'){
        await control({action:'clear',...round});
        if(!closed) await control({action:'start',id:v.id,champion:v.scene?.boss?.champion,campaign:v.scene?.cork?.campaign??v.scene?.seal?.campaign,stakes:v.scene?.millwater?.stakes??v.scene?.wagons?.stakes??v.scene?.aisle?.stakes,pace:v.pace,anonymous:v.anonymous,visible:v.visible,bot:v.bot});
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
    if(e.target.matches('[name=campaign],[name=champion],[name=pace],[name=stakes]')&&latest?.phase==='idle')render(latest);
    if(e.target.matches('[name=size],[name=viewer]')&&!offline&&latest){
      if(latest.practiceSeats)render(latest);
      else lock();
    }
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
    fight?.leave();
    stopExample();
    editingMix=false;
    pendingMix=null;
    feedback('Game controls disconnected. Trying again…',true);
    lock();
  });
  return ()=>{closed=true;fight?.destroy();stopExample();stop();board?.destroy();players?.destroy();};
}
