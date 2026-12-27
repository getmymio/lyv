// The operator sees a shareable link. Only the local rehearsal can show a player's code here.
const endpoint='/api/game-panel';

function playerLink(value,id,live) {
  if (!value) return '';
  const url=new URL(value);
  const allowed=live ? url.protocol==='https:' :
    url.protocol==='http:' && ['localhost','127.0.0.1','[::1]'].includes(url.hostname);
  if (!allowed || url.username || url.password || url.search || url.hash ||
      url.pathname.replace(/\/$/,'')!=='/play/'+encodeURIComponent(id)) {
    throw new Error('The player link does not match this game. Refresh its status.');
  }
  return url.href;
}

const liveTools=`
  <div class="gm-chat" data-link hidden>
    <input readonly aria-label="Shareable player link">
    <div class="actions">
      <a class="button quiet" target="_blank" rel="noopener noreferrer">Open player page</a>
      <button type="button" data-panel="copy">Copy player link</button>
    </div>
  </div>
  <p class="gm-warning" data-whispers hidden>Twitch whispers are unavailable. Browser pairing still works. Check whisper access in <a href="#livedesk">Live desk</a>.</p>
  <p class="gm-explain" data-notice hidden></p>
  <details hidden>
    <summary>Use an existing HTTPS address</summary>
    <form>
      <small>Forward your HTTPS address to the player listener at <strong data-listener></strong>. Keep the Lyv! control room private.</small>
      <div class="gm-chat">
        <input type="url" required autocomplete="off" placeholder="https://play.example.com" aria-label="Public HTTPS address">
        <button type="submit" data-panel="address">Enable address</button>
      </div>
    </form>
  </details>`;

const rehearsalTools=`
  <div class="actions" data-inbox hidden>
    <strong></strong>
    <code></code>
    <a class="button small" target="_blank" rel="noopener noreferrer" hidden>Open local player page</a>
  </div>`;

export function mountPlayerDesk(root,{json,session,mode}) {
  const live=mode==='live';
  const viewer=()=>document.querySelector('.gm-desk [name=viewer]')?.value || 'Cedar';
  root.innerHTML=`<section class="panel gm-stack" aria-label="Private player stats">
    <div class="gm-row">
      <div class="actions"><h2>Private player stats</h2><span class="badge" role="status"></span></div>
      <div class="actions">${live?`
        <button class="small quiet" type="button" data-panel="refresh" hidden>Refresh status</button>
        <button class="primary" type="button" data-panel="start" hidden>Open temporary HTTPS link</button>
        <button class="danger" type="button" data-panel="stop" hidden>Close link and revoke codes</button>`:
        '<button type="button" data-panel="inbox" hidden></button>'}
      </div>
    </div>
    <p class="gm-explain" data-guide></p>
    ${live?liveTools:rehearsalTools}
    <p role="status" data-feedback hidden></p>
  </section>`;
  const find=selector=>root.querySelector(selector);
  const control=action=>find('[data-panel="'+action+'"]');
  let game, state, busy=false, timer, request, destroyed=false;

  function feedback(message='',error=false) {
    const line=find('[data-feedback]');
    line.textContent=message;
    line.classList.toggle('danger',error);
    line.hidden=!message;
  }
  function badge(text,tone='') {
    const mark=find('.badge');
    mark.className='badge '+tone;
    mark.textContent=text;
  }
  function lock() {
    for (const button of root.querySelectorAll('button')) button.disabled=busy;
  }
  function clearInbox() {
    const row=find('[data-inbox]');
    row.hidden=true;
    row.querySelector('code').textContent='';
    row.querySelector('a').removeAttribute('href');
    control('inbox').textContent='Check '+viewer()+'’s inbox';
  }
  function render() {
    const guide=find('[data-guide]');
    const preview=game.phase==='preview', ended=game.phase==='ended';
    if (!live) {
      badge('Local rehearsal');
      control('inbox').hidden=preview;
      guide.textContent=ended?'Check the local inbox for a code from this round.':game.id==='ferry-hungry'?
        (preview?'Start a rehearsal. ':'')+'Send !join in Try a move. Use the local inbox code to check your stove. Copy orders back into chat.':
        game.id==='borrowed-walls'?
        (preview?'Start a rehearsal. ':'')+'Send !join in Try a move. Check that chatter’s inbox for a code to see their allegiance, coins and pact. Keep playing in chat.':
        game.id==='millwater'?'Claim a plot with !join and check your rehearsal inbox for the code.':game.id==='boss'?'Use Try a move to send !join, then check the rehearsal inbox for your fighter’s code.':game.id==='wagons'?
        (preview?'Start a rehearsal. ':'')+'Send !join in Try a move. Check the local inbox for the code to your wagon journal. Send !password for a replacement.':
        game.id==='aisle'?
        (preview?'Start a rehearsal. ':'')+'Send !join in Try a move. Check that worker’s inbox for a local code. Once on shift, use !password for a replacement.':
        (preview?'Start a rehearsal. ':'')+'Choose a chatter in Try a move and send !join or !password. Check their inbox here for a local code. No Twitch messages are sent.';
      return;
    }
    const enable=!preview && !ended;
    const starting=state?.tunnel==='starting';
    const failed=state?.tunnel==='error';
    const link=state?.url || '';
    const connected=Boolean(link || state?.publicOrigin || state?.tunnel==='ready');
    const canOpen=enable && state && !connected && !starting;
    control('refresh').hidden=preview || starting;
    control('start').hidden=!canOpen || !state.tunnelAvailable;
    control('stop').hidden=!connected && !starting;
    control('stop').textContent=starting?'Cancel tunnel':'Close link and revoke codes';
    find('[data-link]').hidden=!link;
    const field=find('[data-link] input');
    if (field.value!==link) field.value=link;
    if (link) find('[data-link] a').href=link;
    else find('[data-link] a').removeAttribute('href');
    find('[data-whispers]').hidden=!state || state.canWhisper || ended;
    find('details').hidden=!canOpen;
    find('[data-listener]').textContent=state?.listenerAddress || 'http://127.0.0.1:8784';
    const notice=find('[data-notice]');
    notice.textContent=[state?.tunnelError,state?.notice].filter(Boolean).join(' ');
    notice.classList.toggle('danger',failed);
    notice.hidden=!notice.textContent;
    if (preview) badge('Optional');
    else if (!state) badge('Checking…');
    else if (failed) badge('Tunnel error','bad');
    else if (starting) badge('Opening tunnel…','warn');
    else if (link) badge('Link active','good');
    else badge('Link off');
    if (ended) {
      guide.textContent=connected?'Clearing this round closes access to its player stats.':'Start a new round to share player stats.';
    } else {
      const action=preview?'Start the round to set up a temporary player link.':
        link?'Share the player link in chat.':starting?'Waiting for the temporary HTTPS address.':
        state && !state.tunnelAvailable?'The temporary tunnel is unavailable. You can use your own HTTPS address below.':
        'Opening a link shares only this game’s player page.';
      const delivery=game.id==='ferry-hungry'?' Claim your stove with !join before pairing or requesting a code. Send orders in Twitch chat.':
        game.id==='borrowed-walls'?' Send !join to enter the council before pairing or requesting a code. Send all orders in Twitch chat.':
        game.id==='millwater'?' Claim your plot with !join before pairing. Place orders in Twitch chat.':game.id==='boss'?' Fighters join with !join before pairing. Use Twitch chat for moves.':game.id==='wagons'?' Claim your wagon with !join before requesting a code or pairing.':
        game.id==='aisle'?' Clock in with !join before requesting a code or pairing.':
        state && !state.canWhisper?'':' With the link open, Lyv! whispers a code on the first move, !join or !password.';
      const fallback=state && !state.canWhisper?'Players':'If whispers are unavailable or hit the daily limit of 40, players';
      guide.textContent=action+delivery+' '+fallback+' can open the shared page and paste the !link command from their browser into chat.';
    }
  }

  // Replace in-flight status reads when a control is pressed. Never keep a poll alive across rounds.
  async function run(action) {
    if (destroyed || busy || !game || game.phase==='preview') return;
    const reading=action==='refresh' || action==='poll';
    const name=viewer();
    clearTimeout(timer);
    request?.abort();
    const {signal}=request=new AbortController();
    busy=!reading;
    lock();
    if (action!=='poll') feedback();
    try {
      let result;
      if (reading) {
        result=await json(endpoint+'?mode='+mode,{signal});
      } else {
        const body={action};
        if (action==='inbox') {
          clearInbox();
          body.name=name;
        } else if (action==='address') {
          body.address=find('input[type=url]').value.trim();
          if (!/^https:\/\//i.test(body.address)) throw new Error('Enter a public HTTPS address.');
        }
        const token=await session();
        if (signal.aborted) return;
        result=await json(endpoint,{method:'POST',signal,headers:{'Content-Type':'application/json',
          'X-Lyv-Action':token,'X-Lyv-Mode':mode},body:JSON.stringify(body)});
      }
      if (signal.aborted) return;
      const url=playerLink(result.url,game.id,live);
      if (live) {
        state={...result,url};
        if (action==='poll') feedback();
        render();
        if (action==='stop') feedback('Player access closed. Codes revoked.');
      } else if (viewer()===name) {
        const row=find('[data-inbox]'), link=row.querySelector('a');
        row.querySelector('strong').textContent=name+'’s rehearsal inbox';
        row.querySelector('code').textContent=result.code || 'No code yet. Send !join in Try a move.';
        if (url) link.href=url;
        link.hidden=!url;
        row.hidden=false;
      }
    } catch (error) {
      if (!signal.aborted) {
        feedback(error.message,true);
        if (live) badge('Check status','warn');
      }
    } finally {
      if (!signal.aborted) {
        busy=false;
        lock();
        if (live && (state?.tunnel==='starting'||state?.publicOrigin)) timer=setTimeout(()=>run('poll'),state.tunnel==='starting'?1200:10000);
      }
    }
  }

  async function copy() {
    const field=find('[data-link] input'), text=field.value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (!destroyed && field.value===text) feedback('Player link copied.');
    } catch {
      if (destroyed || field.value!==text) return;
      field.focus();
      field.select();
      feedback('Copy the selected link.');
    }
  }
  if (live) {
    for (const action of ['refresh','start','stop']) control(action).onclick=()=>run(action);
    control('copy').onclick=copy;
    find('form').onsubmit=event=>{
      event.preventDefault();
      event.stopPropagation();
      void run('address');
    };
  } else {
    control('inbox').onclick=()=>run('inbox');
    clearInbox();
  }
  const chooser=live?null:document.querySelector('.gm-desk [name=viewer]');
  chooser?.addEventListener('change',clearInbox);
  return {
    update(v) {
      if (destroyed || game && v.id===game.id && v.round===game.round && v.phase===game.phase) return;
      const reset=!game || v.id!==game.id || v.round!==game.round || game.phase==='preview' || v.phase==='preview';
      game=v;
      if (reset) {
        clearTimeout(timer);
        request?.abort();
        busy=false;
        state=null;
        feedback();
        if (!live) clearInbox();
      }
      render();
      if (live && v.phase!=='preview' && (reset || v.phase==='ended')) void run('refresh');
    },
    destroy() {
      destroyed=true;
      request?.abort();
      clearTimeout(timer);
      chooser?.removeEventListener('change',clearInbox);
      root.replaceChildren();
    }
  };
}
