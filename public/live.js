import {badge, count, date, html, row, rows, section, title} from './ui.js';
import {createTwitchDesk} from './twitch-desk.js';
import {sectionJump} from './studio.js';

const button = (label, action, data = '', variant = 'small') =>
  `<button type="button" class="${variant}" data-live-action="${action}" data-live-value="${html(data)}">${html(label)}</button>`;
const badgeFor = status => badge(title(status),['ready','live','confirmed','active'].includes(status) ? 'good' :
  ['reconnecting','held','pending'].includes(status) ? 'warn' : '');

const actionLabels = {
  reply:'Reply in chat', pin:'Post and pin in Twitch chat', delete:'Delete message', timeout:'Time out viewer', ban:'Ban viewer', poll:'Start live poll',
  'poll.close':'End live poll', schedule:'Publish scheduled event', 'schedule.link':'Link existing event', route:'Change destination',
  'schedule.update':'Update scheduled event', 'schedule.cancel':'Cancel scheduled event','schedule.retry':'Retry publishing',
};

function cards(providers) {
  return providers.map(provider => {
    const linked = provider.status !== 'disconnected';
    return row(`<div class="item-meta"><strong>${html(provider.name)}</strong>${badgeFor(provider.status)}</div>
      ${provider.label ? `<p>${html(provider.label)}</p>` : ''}${provider.message ? `<small>${html(provider.message)}</small>` : ''}`,
    (provider.capabilities.includes('status') ? button('Check status','status',provider.key) : '') +
    button(linked ? 'Disconnect' : 'Connect',linked ? 'disconnect' : 'connect',provider.key));
  });
}

function displayMessages(data, mode, platform, search) {
  const providers = new Map(data.providers.map(item => [item.key,item]));
  const selected = data.messages.filter(row => (mode === 'all' ? row.status === 'visible' : row.status === 'held') &&
    (!platform || row.provider === platform) &&
    `${row.name} ${row.text} ${row.provider}`.toLowerCase().includes(search));
  return rows(selected.slice(-70).reverse().map(message => {
    const provider = providers.get(message.provider);
    const capabilities = provider?.label ? provider.capabilities : [];
    const interactive = message.status === 'held'
      ? button('Approve','approve',message.id,'primary small') + button('Dismiss','dismiss',message.id)
      : button(data.featured === message.id ? 'Clear feature' : 'Feature','feature',message.id);
    const providerActions = [['reply',message.provider === 'youtube' ? 'Mention viewer' : 'Reply'],['delete','Delete'],['timeout','Time out'],['ban','Ban']]
      .filter(([action]) => capabilities.includes(action)).map(([action,label]) => button(label,action,message.id)).join('');
    return row(`<div class="item-meta"><strong>${html(message.name)}</strong>${badge(provider?.name ?? message.provider)}
      ${data.featured === message.id ? badge('On display','good') : ''}</div><p>${html(message.text)}</p><small>${html(date(message.at))}</small>`,
    `${interactive}${providerActions ? `<details class="live-desk-actions" data-live-detail="${html(message.id)}"><summary>Channel actions</summary><div class="actions">${providerActions}</div></details>` : ''}`);
  }), search || platform ? 'No messages match these filters.' :
    mode === 'held' ? 'Messages matching your review filter appear here.' :
      data.providers.some(provider => provider.label) ? 'New chat messages appear here.' : 'Connect a provider to see live chat here.');
}

function livePolls(data) {
  return rows(data.providers.filter(provider => provider.capabilities.includes('poll') ||
    data.polls?.some(poll => poll.provider === provider.key)).map(provider => {
    const poll = data.polls?.find(item => item.provider === provider.key);
    const featured = poll && data.featuredPoll?.provider === provider.key && data.featuredPoll.id === poll.id;
    const control = provider.capabilities.includes('poll') ?
      (poll?.open ? button('End poll','poll.close',provider.key) : button('Start poll','poll',provider.key)) : '';
    const output = poll ? button(featured ? 'Clear poll from display' : 'Show poll on display',
      featured ? 'poll.hide' : 'poll.feature',provider.key) : '';
    const labels = poll?.options.map(option => `<li>${html(option.label)} <strong>${
      option.votes === null ? 'Waiting for votes' : count(option.votes)}</strong></li>`).join('') ?? '';
    return row(`<div class="item-meta"><strong>${html(provider.name)}</strong>${poll ?
      badgeFor(poll.open ? 'active' : poll.final ? 'results' : 'closed') : ''}${featured ? badge('On display','good') : ''}</div>
      ${poll ? `<p>${html(poll.question)}</p><ul class="list">${labels}</ul>
        ${poll.open && poll.endsAt ? `<small>Ends ${html(date(poll.endsAt))}</small>` : ''}` : ''}`,control+output);
  }), 'Connect Twitch or YouTube to run supported channel polls.');
}

function recapDetails(item) {
  const names = {messages:'received',held:'held',approved:'approved',featured:'featured',posts:'posted',moderated:'moderated'};
  const totals = Object.entries(names).map(([key,label]) => `${count(item.totals?.[key] ?? 0)} ${label}`).join(' · ');
  const destinations = (item.destinations ?? []).flatMap(entry => entry.destinations?.length ?
    entry.destinations.map(destination => `${entry.provider} · ${destination.name} · ${title(destination.status)}`) :
    [`${entry.provider} · ${title(entry.status)}`]);
  return `<p>${totals}</p>${destinations.length ? `<ul class="list">${destinations.map(value => `<li>${html(value)}</li>`).join('')}</ul>` : ''}`;
}

function operators(data, workspace) {
  const messages = [];
  const destinations = [];
  for (const provider of data.providers) {
    if (!provider.label) continue;
    const controls = [provider.capabilities.includes('reply') ? button('Post message','compose',provider.key) : '',
      provider.capabilities.includes('pin') ? button('Post and pin','pin',provider.key) : '',
      provider.capabilities.includes('schedule') ? button('Publish schedule','schedule',provider.key) : '',
      provider.capabilities.includes('schedule.link') ? button('Link event','schedule.link',provider.key) : ''].join('');
    if (controls) messages.push(row(`<strong>${html(provider.name)}</strong>`,controls));
    for (const destination of provider.destinations) {
      const canRoute = provider.capabilities.includes('route') && typeof destination.enabled === 'boolean';
      destinations.push(row(`<div class="item-meta"><strong>${html(destination.name)}</strong>${badgeFor(destination.status)}</div>
        <small>${html(provider.name)}</small>`, canRoute
        ? button(destination.enabled ? 'Disable' : 'Enable','route',`${provider.key}:${destination.id}`) : ''));
    }
  }
  const publications = (data.publications ?? []).map(result => {
    const event = workspace?.room?.schedule.find(row => row.id === result.eventId);
    const provider = data.providers.find(row => row.key === result.provider);
    const controls = (event && result.status === 'confirmed' && result.editable !== false && provider) ?
      [['schedule.update','Push changes'],['schedule.cancel','Cancel event']].filter(([action]) => provider.capabilities.includes(action))
        .map(([action,label]) => button(label,action,`${provider.key}:${event.id}`)).join('') : '';
    const pending = result.status === 'pending' && event && provider;
    const recover = pending ? (provider.capabilities.includes('schedule.link')
      ? button('Link existing event','link.pending',`${provider.key}:${event.id}`) : '') +
      (provider.capabilities.includes('schedule') ? button('Retry publishing','schedule.retry',`${provider.key}:${event.id}`) : '') : '';
    return row(`<strong>${html(event?.title ?? result.eventId)}</strong><small>${html(title(result.provider))}${
      result.id ? ` · ${html(result.id)}` : ''}</small>${pending ? '<p>Check for this show on the provider’s schedule.</p>' : ''}`,
    (pending ? badge('Confirm on platform','warn') : badgeFor(result.status))+controls+recover);
  });
  const recaps = (data.recaps ?? []).map(item => row(`<details data-live-detail="${html(item.id)}"><summary>${html(item.title)} · ${html(date(item.endedAt))}</summary>
    ${recapDetails(item)}</details>`));
  return `${section('Channel controls',rows(messages,'Connect a provider with the scopes for posting or scheduling.'))}
    ${section('Native polls',livePolls(data),{detail:'Viewers vote on the streaming platform. Choose Show poll on display to add it to Lyv!.'})}
    ${destinations.length ? section('Connected destinations',rows(destinations)) : ''}
    ${publications.length ? section('Scheduled events',rows(publications),{detail:'Save title and time changes in Schedule, then push them here.'}) : ''}
    ${section('Show recap',data.activity ? `<strong>${html(data.activity.title)}</strong>${recapDetails(data.activity)}` + rows(recaps,'') :
      rows(recaps,'Start a show log to keep activity totals and final destination states.'),{actions:data.activity
        ? button('Finish show log','recap.finish') : button('Start show log','recap.start')})}`;
}

export function mountLiveDesk(content, {json, session, workspace}) {
  let desk = null;
  let mode = 'all';
  let platform = '';
  let search = '';
  let problem = '';
  let writing = false;
  let disposed = false;
  const controller = new AbortController();
  const dialog = document.createElement('dialog');
  dialog.className = 'live-desk-dialog';
  document.body.append(dialog);
  content.innerHTML = '<div class="stack" data-live-desk><section class="panel"><p>Loading provider connections…</p></section></div>';
  const root = content.firstElementChild;
  const source = new EventSource('/api/events?view=live');
  const twitchDesk = createTwitchDesk({button,request,prompt,render});

  function accept(value) {
    if (!disposed && Array.isArray(value?.providers) && Array.isArray(value.messages)) {
      desk = value;
      render();
    }
  }

  function render() {
    if (disposed) return;
    if (!desk) {
      root.innerHTML = `<section class="panel"><p role="status">${html(problem || 'Loading provider connections…')}</p>${button('Reconnect','reload')}</section>`;
      return;
    }
    const searchBox = root.querySelector('[data-live-search]');
    const hasSearch = document.activeElement === searchBox ? [searchBox.selectionStart,searchBox.selectionEnd] : null;
    const oldFeed = root.querySelector('[data-live-feed]');
    const scroll = oldFeed?.scrollTop ?? 0;
    const expanded = new Set(Array.from(root.querySelectorAll('details[data-live-detail][open]'),item => item.dataset.liveDetail));
    const active = root.contains(document.activeElement) ? document.activeElement.dataset : null;
    const jumping = active && document.activeElement.matches('.section-jump select');
    const held = desk.messages.filter(row => row.status === 'held').length;
    root.innerHTML = `<div class="panel output-note"><div><strong>Live channels</strong>
      <p>Connect your own accounts to read chat and run confirmed channel actions.</p></div>
      <a class="button primary" href="/display?source=live" target="_blank" rel="noopener">Open live display ↗</a></div>
      ${problem ? `<p role="status" class="feedback">${html(problem)}</p>` : ''}
      <div class="layout"><div class="stack">
        ${section('Live chat',`<div class="field-row live-desk-filter"><label>Message view<select data-live-mode><option value="all"${mode === 'all' ? ' selected' : ''}>Approved chat</option><option value="held"${mode === 'held' ? ' selected' : ''}>Held for review (${count(held)})</option></select></label>
          <label>Platform<select data-live-platform><option value="">All platforms</option>${desk.providers.filter(provider => provider.key !== 'restream').map(provider =>
            `<option value="${html(provider.key)}"${platform === provider.key ? ' selected' : ''}>${html(provider.name)}</option>`).join('')}</select></label>
          <label>Filter chat<input data-live-search placeholder="Viewer, message, or platform" value="${html(search)}"></label></div>
          <div class="live-desk-feed" data-live-feed>${displayMessages(desk,mode,platform,search.toLowerCase())}</div>`,{actions:button('Clear session chat','clear')})}
        ${section('Live chat rules',`<p>Use the saved rules from <a href="#audience">Audience</a> on approved live chat. Rules can control cues, widgets, and points.</p>
          ${desk.automationOptIn ? rows(desk.recentRules.map(rule => row(`<strong>${html(rule.label)}</strong><p>${html(rule.message)}</p>`,badgeFor(rule.status)))) : ''}`,
          {actions:button(desk.automationOptIn ? 'Pause live rules' : 'Enable live rules','rules')})}
      </div><div class="stack">
        ${section('Connections',rows(cards(desk.providers)),{detail:'Access tokens are kept in the running session.'})}
        ${twitchDesk.panel(desk.providers.find(item=>item.key==='twitch'))}
        ${operators(desk,workspace())}
      </div></div>`;
    sectionJump(root,root.querySelector('.layout'));
    const feed = root.querySelector('[data-live-feed]');
    if (feed) feed.scrollTop = scroll;
    for (const detail of root.querySelectorAll('details[data-live-detail]')) detail.open = expanded.has(detail.dataset.liveDetail);
    if (hasSearch) {
      const target = root.querySelector('[data-live-search]');
      target?.focus({preventScroll:true});
      target?.setSelectionRange(...hasSearch);
    } else if (jumping || active?.jump !== undefined) {
      const control = jumping ? root.querySelector('.section-jump select') :
        root.querySelectorAll('.jump-list button')[active.jump];
      control?.focus({preventScroll:true});
    } else if (active && (Object.hasOwn(active,'liveMode') || Object.hasOwn(active,'livePlatform'))) {
      root.querySelector(Object.hasOwn(active,'liveMode') ? '[data-live-mode]' : '[data-live-platform]')?.focus({preventScroll:true});
    } else if (active?.liveAction) {
      Array.from(root.querySelectorAll('[data-live-action]')).find(element =>
        element.dataset.liveAction === active.liveAction && element.dataset.liveValue === active.liveValue)?.focus({preventScroll:true});
    }
  }

  async function load() {
    try { problem = ''; accept(await json('/api/live',{signal:controller.signal})); }
    catch (error) { if (!disposed) { problem = error.message; render(); } }
  }

  source.addEventListener('state',event => {
    try {
      if (problem === 'Reconnecting to the live desk…') problem = '';
      accept(JSON.parse(event.data));
    } catch {}
  });
  source.onerror = () => { problem = 'Reconnecting to the live desk…'; render(); };

  async function request(payload) {
    if (writing) throw new Error('Wait for the current live action to finish.');
    writing = true;
    try {
      const token = await session();
      const data = await json('/api/live/commands',{method:'POST', signal:controller.signal,
        headers:{'Content-Type':'application/json','X-Lyv-Action':token},
        body:JSON.stringify({...payload,requestId:payload.requestId ?? crypto.randomUUID()})});
      problem = data.result?.message ?? '';
      accept(data);
      return data.result;
    } finally { writing = false; }
  }

  function prompt({heading, text, fields = '', submit = 'Confirm', run}) {
    dialog.innerHTML = `<form><header class="panel-heading"><h2>${html(heading)}</h2></header><p>${html(text)}</p>${fields}
      <p data-live-error role="alert" hidden></p><div class="actions"><button class="primary" type="submit">${html(submit)}</button><button type="button" data-close-live>Cancel</button></div></form>`;
    dialog.showModal();
    const form = dialog.querySelector('form');
    form.querySelector('[data-close-live]').onclick = () => dialog.close();
    form.onsubmit = async event => {
      event.preventDefault();
      const problem = form.querySelector('[data-live-error]');
      const submitButton = form.querySelector('[type=submit]');
      submitButton.disabled = true;
      try { await run(Object.fromEntries(new FormData(form))); dialog.close(); }
      catch (error) { problem.textContent = error.message; problem.hidden = false; }
      finally { submitButton.disabled = false; }
    };
  }
  dialog.addEventListener('close',() => { dialog.innerHTML = ''; });

  async function action(operation, target) {
    if (operation.startsWith('twitch.')) return twitchDesk.handle(operation,target);
    const row = desk.messages.find(item => item.id === target);
    const provider = desk.providers.find(item => item.key === (row?.provider ?? target));
    if (operation === 'connect') {
      const fields = provider.fields.map(field => field.options?.length ?
        `<label>${html(field.label)}<select name="${html(field.id)}">${field.options.map(option => `<option value="${html(option.value ?? option)}">${html(option.label ?? title(option))}</option>`).join('')}</select></label>` :
        `<label>${html(field.label)}<input type="${field.type === 'password' ? 'password' : 'text'}" name="${html(field.id)}" maxlength="4000" autocomplete="off"${field.required ? ' required' : ''} placeholder="${html(field.placeholder ?? '')}"></label>`).join('');
      prompt({heading:`Connect ${provider.name}`,text:provider.key === 'kick' && provider.webhookUrl
        ? `Configure Kick to send signed chat events to ${provider.webhookUrl}.` : 'Enter an access token with the scopes for the controls you want to use.',fields,submit:'Connect',
      run:fields => request({action:'connect',provider:provider.key,fields})});
    } else if (operation === 'disconnect') await request({action:'disconnect',provider:target});
    else if (operation === 'status') await request({action:'provider',operation,provider:target});
    else if (operation === 'clear') prompt({heading:'Clear session chat',text:'This clears the local inbox and featured message.',run:() => request({action:'clear'})});
    else if (operation === 'rules') await request({action:'rules',enabled:!desk.automationOptIn});
    else if (operation === 'recap.start') prompt({heading:'Start show log',text:'Save activity totals for this live session.',
      fields:'<label>Show name<input name="title" maxlength="100" required></label>',submit:'Start show log',
      run:values => request({action:'recap',operation:'start',title:values.title})});
    else if (operation === 'recap.finish') await request({action:'recap',operation:'finish'});
    else if (['approve','dismiss','feature'].includes(operation)) {
      await request({action:'review',operation,id:operation === 'feature' && desk.featured === target ? null : target});
    } else if (operation === 'route') {
      const separator = target.indexOf(':');
      const key = target.slice(0,separator);
      const destination = desk.providers.find(item => item.key === key)?.destinations.find(item => item.id === target.slice(separator+1));
      if (!destination) throw new Error('Refresh the destination list.');
      prompt({heading:actionLabels.route,text:`${destination.enabled ? 'Disable' : 'Enable'} ${destination.name} on the provider?`,
        run:() => request({action:'provider',provider:key,operation,id:destination.id,enabled:!destination.enabled})});
    } else if (operation === 'poll.feature' || operation === 'poll.hide') {
      const poll = desk.polls?.find(item => item.provider === target);
      await request({action:'review',operation:'poll.feature',provider:target,id:operation === 'poll.hide' ? null : poll?.id});
    } else if (['schedule.update','schedule.cancel','schedule.retry','link.pending'].includes(operation)) {
      const separator = target.indexOf(':');
      const key = target.slice(0,separator);
      const eventId = target.slice(separator+1);
      const event = workspace()?.room?.schedule.find(item => item.id === eventId);
      if (!event) throw new Error('Choose a saved event in Schedule.');
      if (operation === 'link.pending') {
        prompt({heading:'Link existing event',text:`Enter the ${title(key)} event ID for “${event.title}”.`,
          fields:'<label>Provider event ID<input name="reference" maxlength="120" required></label>',submit:'Link event',
          run:({reference}) => request({action:'provider',provider:key,operation:'schedule.link',eventId,reference})});
        return;
      }
      if (operation === 'schedule.retry') {
        prompt({heading:'Retry publishing',text:`Check ${title(key)} for “${event.title}” at ${date(event.at)}. If you find it, link the existing event.`,
          fields:'<label class="check"><input type="checkbox" name="confirm" required> I checked the provider schedule and the event is missing.</label>',
          submit:'Retry publishing',run:({confirm}) => request({action:'provider',provider:key,operation,eventId,confirmMissing:confirm === 'on'})});
        return;
      }
      const cancelling = operation === 'schedule.cancel';
      prompt({heading:actionLabels[operation],text:cancelling ?
        `Cancel “${event.title}” on ${title(key)}? The local show stays in Schedule.` :
        `Update the provider event to “${event.title}” at ${date(event.at)} for ${Math.round((event.seconds ?? 3600)/60)} minutes?`,
        submit:cancelling ? 'Cancel on provider' : 'Push changes',
        run:() => request({action:'provider',provider:key,operation,eventId})});
    } else {
      const posting = ['compose','reply','pin'].includes(operation);
      if (!provider) throw new Error('Choose a connected channel.');
      const schedules = workspace()?.room?.schedule ?? [];
      if (operation.startsWith('schedule') && !schedules.length) throw new Error('Save a show in Schedule before publishing a provider event.');
      const poll = provider.pollSettings ?? {question:120,options:5,option:60};
      const limit = provider.key === 'youtube' ? 200 : 500;
      const fields = posting ? `<label>Message<textarea name="text" rows="3" maxlength="${limit}" required></textarea></label>` :
        operation === 'timeout' ? '<label>Duration in minutes<input type="number" name="minutes" min="1" max="1440" value="10" required></label>' :
        operation === 'poll' ? `<label>Question<input name="question" required maxlength="${poll.question}"></label>
          <label>Choices, one per line<textarea name="options" rows="4" required></textarea></label>
          <small>Enter 2–${poll.options} choices, up to ${poll.option} characters each.</small>
          ${poll.duration ? `<label>Duration in seconds<input type="number" name="seconds" min="${poll.duration.min}" max="${poll.duration.max}" value="${poll.duration.default}" required></label>` :
          '<small>End this poll when voting is finished.</small>'}` :
        operation.startsWith('schedule') ? `<label>Local show<select name="eventId" required>${schedules.map(event => `<option value="${html(event.id)}">${html(event.title)} · ${html(date(event.at))}</option>`).join('')}</select></label>${operation === 'schedule.link' ? '<label>Existing provider event ID<input name="reference" maxlength="120" required></label>' : ''}` : '';
      prompt({heading:actionLabels[operation] ?? 'Post in chat',text:operation === 'pin' ? 'Twitch pins this message for 20 minutes.' :
        row ? `${provider.name} · ${row.name}` : provider.name,fields,
        submit:operation === 'pin' ? 'Post and pin' : posting ? 'Send to channel' : 'Confirm live action',run:values => {
          return request({action:'provider',operation:operation === 'compose' ? 'reply' : operation,provider:provider.key,
            id:row?.id ?? (operation === 'poll.close' ? desk.polls?.find(item => item.provider === provider.key)?.id : undefined),
            seconds:values.minutes ? Number(values.minutes)*60 : values.seconds ? Number(values.seconds) : undefined,
            options:values.options?.split('\n').map(value => value.trim()).filter(Boolean),
            text:values.text,question:values.question,eventId:values.eventId,reference:values.reference});
        }});
    }
  }

  root.addEventListener('click',event => {
    const control = event.target.closest('[data-live-action]');
    if (!control) return;
    if (control.dataset.liveAction === 'reload') { void load(); return; }
    void action(control.dataset.liveAction,control.dataset.liveValue).catch(error => { problem = error.message; render(); });
  });
  root.addEventListener('input',event => {
    if (event.target.hasAttribute('data-live-search')) { search = event.target.value; render(); }
  });
  root.addEventListener('change',event => {
    if (event.target.hasAttribute('data-live-mode')) { mode = event.target.value; render(); }
    if (event.target.hasAttribute('data-live-platform')) { platform = event.target.value; render(); }
  });
  void load();
  return () => { disposed = true; controller.abort(); source.close(); dialog.remove(); };
}
