export function mountYapCore(container,{json,session,mode}){
  if(mode!=='live')return ()=>{};
  container.innerHTML=`<section class="panel stack" aria-label="Yap!">
    <div class="panel-heading">
      <div><h2>Yap! alerts and Heart AI</h2>
        <p>Connect to Yap! on this computer for this Lyv! session. Disconnecting leaves the alert settings in place.</p>
      </div>
      <button type="button" class="primary" data-yap="connect">Connect Yap!</button>
      <button type="button" class="quiet" data-yap="disconnect" hidden>Disconnect</button>
    </div>
    <p role="status" data-status></p>
    <p class="feedback" role="alert" data-error="true" hidden></p>
    <div class="stack" data-connected hidden>
      <div class="actions">
        <button type="button" data-yap="pause">Pause alerts</button>
        <button type="button" data-yap="mute">Mute alerts</button>
        <button type="button" class="quiet" data-yap="refresh">Refresh status</button>
      </div>
      <label for="yap-prompt">Private prompt
        <textarea id="yap-prompt" data-pad-focus="yap-prompt" rows="3" maxlength="1200" autocomplete="off" spellcheck="false"
          placeholder="Write a warm, one-line welcome for new viewers." aria-describedby="yap-privacy"></textarea>
      </label>
      <p id="yap-privacy" class="muted">Up to 600 characters. Heart AI drafts locally. Lyv! keeps the text on this panel and never saves, posts or reads it aloud.</p>
      <div class="actions">
        <button type="button" class="primary" data-yap="assist">Draft with Heart AI</button>
        <button type="button" class="quiet" data-yap="clear">Clear text</button>
        <span role="status" data-draft-status></span>
      </div>
      <label for="yap-draft" data-result hidden>Private draft
        <textarea id="yap-draft" data-pad-focus="yap-draft" rows="3" readonly autocomplete="off" spellcheck="false"></textarea>
      </label>
    </div>
  </section>`;
  const find=selector=>container.querySelector(selector);
  const prompt=find('#yap-prompt'),draft=find('#yap-draft'),result=find('[data-result]');
  const status=find('[data-status]'),error=find('[role="alert"]'),controls=find('[data-connected]');
  const connect=find('[data-yap="connect"]'),disconnect=find('[data-yap="disconnect"]');
  const pause=find('[data-yap="pause"]'),mute=find('[data-yap="mute"]');
  const buttons=container.querySelectorAll('button[data-yap]');
  const stop=new AbortController();
  const draftStatus=find('[data-draft-status]');
  const pending=new Map();

  function cancel(){
    for(const {controller} of pending.values())controller.abort();
    pending.clear();
  }
  function availability(){
    prompt.readOnly=pending.has('assist');
    for(const button of buttons){
      const draftButton=['assist','clear'].includes(button.dataset.yap);
      button.disabled=pending.has(draftButton?'assist':'alerts')||pending.get('alerts')?.operation==='disconnect';
    }
  }

  function clear(){
    prompt.value=draft.value='';
    draftStatus.textContent='';
    result.hidden=true;
  }
  function display(state){
    connect.hidden=state.connected;
    controls.hidden=disconnect.hidden=!state.connected;
    if(!state.connected){
      status.textContent='Disconnected';
      clear();
      return;
    }
    pause.dataset.yap=state.paused?'resume':'pause';
    pause.textContent=state.paused?'Resume alerts':'Pause alerts';
    mute.dataset.yap=state.muted?'unmute':'mute';
    mute.textContent=state.muted?'Unmute alerts':'Mute alerts';
    status.textContent='Alerts '+(state.paused?'paused':'running')+' · Sound '+(state.muted?'muted':'on');
  }
  async function run(operation){
    if(operation==='clear'){clear();prompt.focus();return}
    const assist=operation==='assist';
    if(assist&&!prompt.value.trim()){prompt.focus();return}
    if(assist&&Array.from(prompt.value).length>600){
      error.textContent='Shorten the prompt to 600 characters.';
      error.hidden=false;
      prompt.focus();
      return;
    }
    if(operation==='disconnect'){cancel();clear()}
    const group=assist?'assist':'alerts';
    if(pending.has(group))return;
    const controller=new AbortController();
    const {signal}=controller;
    pending.set(group,{controller,operation});
    if(assist){
      draftStatus.textContent='Drafting locally…';
      draft.value='';
      result.hidden=true;
    }else status.textContent='Checking connection…';
    error.hidden=true;
    availability();
    try{
      const token=await session();
      if(signal.aborted)return;
      const state=await json('/api/yap?mode=live',{
        signal,method:'POST',redirect:'error',
        headers:{'Content-Type':'application/json','X-Lyv-Action':token,'X-Lyv-Mode':'live'},
        body:JSON.stringify(assist?{operation,prompt:prompt.value.trim()}:{operation})
      });
      if(signal.aborted)return;
      if(assist&&state.connected){
        draft.value=state.draft;
        result.hidden=false;
        draftStatus.textContent='Private draft ready';
      }else display(state);
    }catch(reason){
      if(signal.aborted)return;
      if(assist)draftStatus.textContent='';
      else status.textContent='Status unavailable';
      error.textContent=reason.message||'Could not contact Yap!.';
      error.hidden=false;
    }finally{
      if(!signal.aborted){
        pending.delete(group);
        availability();
      }
    }
  }
  for(const button of buttons)button.addEventListener('click',()=>void run(button.dataset.yap),{signal:stop.signal});
  void run('status');
  return ()=>{
    stop.abort();
    cancel();
    clear();
    container.replaceChildren();
  };
}
