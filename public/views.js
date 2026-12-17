import {badge, button, command, count, date, detail, editor, html, row, rows, section, timecode, title} from './ui.js';
import {renderAutomation} from './automation.js';

const activeShow = (room) => room.schedule.find(session => session.status === 'live' || session.status === 'running' || session.status === 'on_air');
const approved = item => item.status === 'visible';
const pending = item => item.status === 'held' || item.status === 'pending' || item.status === 'review';
const currentPlan = show => show.plans.find(plan => plan.id === (show.run?.planId ?? show.planId));
const timers = (seconds, key, end = '') => `<span data-timer="${key}" data-end="${html(end)}" data-seconds="${html(seconds)}">${timecode(seconds)}</span>`;
const link = (label, to) => `<a href="#${to}" class="button quiet small">${label}</a>`;
const metrics = items => `<div class="metrics">${items.map(([label, value]) => `<div class="metric"><strong>${count(value)}</strong><span class="legend">${html(label)}</span></div>`).join('')}</div>`;
const activityLabels = {
  'audience.submit':'Simulated message received', 'audience.review':'Message reviewed', 'audience.feature':'Featured message changed',
  'audience.filters':'Message filter saved', 'automation.switch':'Chat rules updated', 'automation.save':'Chat rule saved',
  'automation.remove':'Chat rule removed', 'automation.toggle':'Chat rule status changed',
  'broadcast.start':'Rehearsal started', 'broadcast.end':'Rehearsal completed', 'schedule.save':'Session scheduled',
  'schedule.delete':'Session removed', 'schedule.load-setup':'Scheduled show setup loaded', 'destination.set':'Destination status changed',
  'cue.start':'Cue run started', 'cue.end':'Cue run ended', 'cue.next':'Moved to the next cue',
  'cue.previous':'Moved to the previous cue', 'cue.reset':'Cue timer reset',
  'plan.save':'Cue plan saved', 'plan.select':'Cue plan selected', 'plan.delete':'Cue plan removed',
  'board.save':'Board saved', 'board.select':'Board selected', 'board.delete':'Board removed', 'tile.press':'Launchpad button used',
  'setup.save':'Show setup saved', 'setup.apply':'Show setup applied', 'setup.restore':'Previous setup restored', 'setup.delete':'Show setup deleted',
  'checklist.toggle':'Rehearsal checklist updated', 'checklist.reset':'Rehearsal checklist reset',
  'widget.update':'Widget settings saved', 'widget.toggle':'Widget visibility changed', 'goal.adjust':'Goal total changed',
  'poll.create':'Poll opened', 'poll.vote':'Simulated vote received', 'poll.close':'Poll closed', 'timer.control':'Countdown updated',
};

export function dashboard({room, show, audit, mode, live, clock}) {
  const rehearsal = mode !== 'live';
  const session = rehearsal ? activeShow(room) : null;
  const plan = currentPlan(show);
  const cue = show.run && plan?.cues[show.run.index];
  const setup = show.setups.find(item => item.id === show.setupId);
  const next = room.schedule.filter(item => item.status === 'planned' && Date.parse(item.at) >= (clock ?? Date.now()))
    .slice().sort((first, second) => new Date(first.at) - new Date(second.at))[0];
  const done = show.checklist.filter(item => item.done).length;
  const program = `<div class="program">
    <div class="program-head">${badge(rehearsal ? session ? 'Rehearsal running' : 'No rehearsal running' : live?.show ? 'Show log running' : 'Live workspace', session || live?.show ? 'good' : '')}<span class="legend">${html(setup?.name || 'Show setup')}</span></div>
    <div><h2>${html(session?.title || live?.show || next?.title || plan?.name || 'Ready for your show')}</h2>
    <p>${html(cue ? 'Current cue · ' + cue.title : next ? 'Scheduled · ' + date(next.at) : 'Set up your show and connect the channels you want to operate.')}</p>
    <div class="program-control">${link('Open live desk','livedesk')}${link(session ? 'Open schedule' : 'Schedule a show', 'schedule')}${link('Open cue cards','cues')}</div></div>
  </div>`;
  const checklist = show.checklist.length
    ? `<ul class="checklist">${show.checklist.map(item => `<li><label class="check"><input type="checkbox" data-checklist="${html(item.id)}"${item.done ? ' checked' : ''}><span>${html(item.label)}</span></label></li>`).join('')}</ul>`
    : '<p class="muted">Choose a show setup to load its checklist.</p>';
  const onAir = rehearsal ? room.messages.find(item => item.id === room.featured && approved(item)) : live?.message;
  const displayItems = [room.widgets.lowerThird.visible && room.widgets.lowerThird.text,
    room.widgets.timer.visible && room.widgets.timer.title, room.widgets.goal.visible && room.widgets.goal.title,
    room.widgets.sponsor?.visible && room.widgets.sponsor.title, room.widgets.clock?.visible && room.widgets.clock.title,
    room.graphics?.program?.title, room.quiz?.visible && 'Quiz', rehearsal ? room.poll?.question : live?.poll].filter(Boolean);
  const channelCount = live?.providers.filter(provider => provider.status === 'ready').length;
  return `<div class="layout"><div class="stack">${program}
    ${metrics(rehearsal ? [['Waiting for review',room.messages.filter(pending).length],['Checks complete',done],['Destinations ready',room.destinations.filter(item => item.status === 'ready').length]] : [['Checks complete',done],...(live ? [['Waiting for review',live.waiting],['Channels connected',channelCount]] : [])])}
    ${section('Show setup', rows(show.setups.map(item => row(`<strong>${html(item.name)}</strong>`,
      (show.setupId === item.id ? badge('Active','good') : button('Apply','setup.apply',{setupId:item.id})) + editor('Edit','setup',item.id,'small'))), 'Save a setup with your preferred plan and board.'), {
      actions: editor('New setup','setup','', 'small') + (show.prior ? button('Restore previous','setup.restore') : ''),
    })}
    ${section('Recent activity', rows((audit ?? []).slice(0,7).map(item => row(
      `<strong>${html(item.message ?? item.label ?? activityLabels[item.type] ?? title(item.type ?? item.action ?? 'Update'))}</strong>`,
      `<small>${html(date(item.at ?? item.timestamp))}</small>`)), 'Actions taken in this workspace appear here.'))}
  </div><div class="stack">
    ${section('Readiness checklist', checklist, {actions: done ? button('Reset','checklist.reset') : '',
      detail: show.checklist.length ? `${done} of ${show.checklist.length} complete` : ''})}
    ${section('On the display', (onAir ? `<p class="script">${html(onAir.text)}</p><p class="helper">From ${html(onAir.name)}</p>` : '') +
      (displayItems.length ? `<div class="inline">${displayItems.map(label => badge(label)).join('')}</div>` : onAir ? '' :
        '<p class="muted">Feature a message or turn on a widget to show it on the local display.</p>'),
      {actions:link('Widgets','widgets')})}
    ${rehearsal ? section('Simulated destinations', rows(room.destinations.map(item =>
      row(`<strong>${html(item.name)}</strong>`,badge(title(item.status),item.status === 'ready' ? 'good' : 'warn')))),
      {actions:link('Settings','schedule')}) : section('Live connections', rows((live?.providers ?? []).map(item =>
        row(`<strong>${html(item.name)}</strong>`,badge(title(item.status),item.status === 'ready' ? 'good' : item.status === 'disconnected' ? '' : 'warn'))),
      'Waiting for connection status.'), {actions:link('Live desk','livedesk')})}
  </div></div>`;
}

export function cues({show,mode}) {
  const plan = currentPlan(show);
  const cue = show.run && plan?.cues[show.run.index];
  const next = show.run && plan?.cues[show.run.index + 1];
  const elapsed = cue && show.run.enteredAt ? (Date.now() - new Date(show.run.enteredAt)) / 1000 : 0;
  const running = cue ? `<div class="stack">
    <div class="inline">${badge(`Cue ${show.run.index + 1} of ${plan.cues.length}`,'good')}
    ${cue.seconds ? `<strong>${timers(Math.max(0,cue.seconds-elapsed),'cue',+new Date(show.run.enteredAt)+cue.seconds*1000)}</strong>` : ''}</div>
    <div><h2 class="reading">${html(cue.title)}</h2>${cue.script ? `<p class="script">${html(cue.script)}</p>` : ''}</div>
    <div class="actions">${show.run.index ? button('Previous','cue.previous',{}) : ''}${button(next ? 'Next cue' : 'Finish run', next ? 'cue.next' : 'cue.end',{},'primary')}
    ${cue.seconds ? button('Reset timer','cue.reset',{}) : ''}${next ? button('End run','cue.end',{}) : ''}</div>
    ${next ? `<p class="muted">Up next · ${html(next.title)}</p>` : ''}
  </div>` : `<div class="empty"><div><h2>Ready when you are</h2><p>Start the selected run of show to see its first cue.</p></div>
    ${plan?.cues.length ? command('Start ' + plan.name,'cue.start',{planId:plan.id},'primary') : editor('Create a plan','plan','','primary')}</div>`;
  const plans = rows(show.plans.map(item => row(`<strong>${html(item.name)}</strong><p>${item.cues.length} ${item.cues.length === 1 ? 'cue' : 'cues'}</p>`,
    (item.id === plan?.id ? badge('Selected','good') : button('Select','plan.select',{planId:item.id})) +
    editor('Edit','plan',item.id,'small') +
    `<button type="button" class="small quiet" data-export="${html(item.id)}">Export</button>`)));
  const prompter = `<a class="button small" href="/teleprompter.html${mode === 'live' ? '?mode=live' : ''}" target="_blank" rel="noopener">Open teleprompter ↗</a>`;
  return `<div class="layout"><div class="stack">${section(cue ? 'Current cue' : 'Run of show',running,{actions:prompter})}
    ${plan?.cues.length ? section('Cue order',rows(plan.cues.map((item,index) => row(
      `<strong>${index+1}. ${html(item.title)}</strong>${item.script ? `<p>${html(item.script)}</p>` : ''}`,
      item.seconds ? badge(timecode(item.seconds)) : '',show.run?.index === index)))) : ''}
  </div><div class="stack">${section('Saved plans',plans,{actions:editor('New plan','plan','','small')})}
    ${section('Import a plan','<label class="muted">Choose an exported JSON plan<input id="import-plan" type="file" accept=".json,application/json"></label>')}
  </div></div>`;
}

export {renderLaunchpad as launchpad} from './launchpad.js';
export {renderQuiz as quiz} from './quiz.js';

const rowMessage = (item, room) => {
  const actions = approved(item)
    ? [button(room.featured === item.id ? 'Clear' : 'Feature','audience.feature',{id:room.featured === item.id ? null : item.id})]
    : pending(item) ? [button('Approve','audience.review',{id:item.id,decision:'approve'},'primary small'),
      button('Dismiss','audience.review',{id:item.id,decision:'dismiss'})] : [];
  return row(`<div class="item-meta"><strong>${html(item.name)}</strong>${badge(title(item.platform))}
    ${pending(item) ? badge('Needs review','warn') : ''}${room.featured === item.id ? badge('On display','good') : ''}</div>
    <p>${html(item.text)}</p>`, actions.join(''));
};

export function audience({room,mode}, field) {
  const review = room.messages.filter(pending);
  const filters = field('filters','words',room.filters.words.join('\n'));
  const filterEditor = section('Message filter',`<form data-form="filters"><label>Words or phrases, one per line<textarea name="words" rows="3">${html(filters)}</textarea></label>
      <div><button type="submit">Save filter</button></div></form>`);
  if (mode === 'live') return `<div class="stack">${section('Live audience',
    '<p>Review live chat, feature messages, and open supported channel polls from Live desk.</p>', {actions:link('Open Live desk','livedesk')})}
    ${filterEditor}${renderAutomation(room,mode)}</div>`;
  const poll = room.poll;
  const pollCreation = `<form data-form="poll">
    <label>Question<input name="question" value="${html(field('poll','question',''))}" required></label>
    <label>Choices, one per line<textarea name="options" required placeholder="First option&#10;Second option">${html(field('poll','options',''))}</textarea></label>
    <label>Correct choice number, optional<input name="correct" type="number" min="1" value="${html(field('poll','correct',''))}"></label>
    <div><button type="submit" class="primary">Open poll</button></div>
  </form>`;
  const livePoll = poll ? `<div><h3>${html(poll.question)}</h3>
    ${poll.options.map(option => `<div class="option-meter"><span>${html(option.label)}</span><strong class="score">${count(option.votes)}</strong>
      <progress aria-label="${html(option.label)} votes" value="${Number(option.votes) || 0}" max="${Math.max(1,poll.options.reduce((sum,item) => sum + item.votes,0))}"></progress></div>`).join('')}
    ${poll.open ? detail('Add a simulated vote',`<form data-form="vote" class="split-line">
      <label>Viewer<select name="voter" aria-label="Viewer" required><option value="">Choose a fictional viewer</option>
      ${(room.viewers ?? []).filter(name => !poll.voters.includes(name)).map(name => `<option value="${html(name)}"${field('vote','voter','') === name ? ' selected' : ''}>${html(name)}</option>`).join('')}</select></label>
      <label>Choice<select aria-label="Choice" name="id">${poll.options.map(option => `<option value="${html(option.id)}"${option.id === field('vote','id',poll.options[0]?.id) ? ' selected' : ''}>${html(option.label)}</option>`).join('')}</select></label>
      <div><button type="submit">Submit vote</button></div></form>`) : ''}
  </div>` : '';
  return `<div class="layout"><div class="stack">
    ${section('Review queue',rows(review.slice().reverse().map(item => rowMessage(item,room)), 'Messages caught by your filters appear here.'), {
      actions: badge(count(review.length) + ' waiting',review.length ? 'warn' : ''),
    })}
    ${section('Audience messages',rows(room.messages.filter(item => !pending(item) && item.status !== 'dismissed').slice(-18).reverse().map(item => rowMessage(item,room)),
      'Add a simulated message to check how review and featuring work.'))}
  </div><div class="stack">
    ${section('Simulate chat',`<form data-form="message">
      <div class="field-row"><label>Viewer name<input name="name" maxlength="32" value="${html(field('message','name',''))}" required></label>
      <label>Platform<select name="platform">${['local','twitch','kick','youtube'].map(platform => `<option value="${platform}"${field('message','platform','local') === platform ? ' selected' : ''}>${title(platform)}</option>`).join('')}</select></label></div>
      <label>Message<input name="text" required maxlength="400" value="${html(field('message','text',''))}"></label>
      <div><button type="submit" class="primary">Send test message</button></div></form>`)}
    ${section('Poll', (poll ? livePoll : '') + (!poll?.open ? `<div class="${poll ? 'split-line' : ''}">${pollCreation}</div>` : ''),
      {actions:poll?.open ? button('Close poll','poll.close',{}) : ''})}
    ${filterEditor}
    ${renderAutomation(room,mode)}
  </div></div>`;
}

export function widgets({room}, field) {
  const {lowerThird,timer,goal}=room.widgets;
  const sponsor = room.widgets.sponsor ?? {title:'Sponsor',text:'',visible:false};
  const clock = room.widgets.clock ?? {title:'Local time',visible:false};
  const graphic = room.graphics?.draft;
  const program = room.graphics?.program;
  const visibility = (id, visible) => button(visible ? 'Hide' : 'Show','widget.toggle',{id,visible:!visible});
  const graphicStage = section('Graphics preview', `<form data-form="graphic">
    <label>Title<input name="title" required maxlength="80" value="${html(field('graphic','title',graphic?.title ?? ''))}"></label>
    <label>Message<input name="text" required maxlength="220" value="${html(field('graphic','text',graphic?.text ?? ''))}"></label>
    <label>Theme<select name="theme">${['paper','forest','amber'].map(theme => `<option value="${theme}"${field('graphic','theme',graphic?.theme ?? 'paper') === theme ? ' selected' : ''}>${title(theme)}</option>`).join('')}</select></label>
    <button type="submit">Stage graphic</button></form>
    ${graphic ? `<div class="display-card live-graphic ${html(graphic.theme)}"><h3>${html(graphic.title)}</h3><p>${html(graphic.text)}</p></div>` : '<p class="muted">Stage a graphic to preview it here.</p>'}`,{
    actions:(graphic ? button('Take live','graphic.take',{},'primary small') : '') + (program ? button('Clear live graphic','graphic.clear') : ''),
    detail:program ? `${program.title} is live.` : 'Stage a text card before publishing it to the displays.',
  });
  return `${graphicStage}
  <div class="widget-list">
    ${section('Lower third',`<p class="reading">${html(lowerThird.text || 'No text')}</p><form data-form="lowerThird">
      <label>Text<input name="text" maxlength="120" required value="${html(field('lowerThird','text',lowerThird.text))}"></label>
      <div><button type="submit">Save text</button></div></form>`,{actions:visibility('lowerThird',lowerThird.visible)})}
    ${section('Countdown',`<p class="reading">${timers(timer.remaining ?? timer.duration,'widget',timer.endsAt ?? '')}</p>
      <div class="actions" data-countdown-deadline="${html(timer.endsAt ?? '')}"><span data-countdown-toggle>${button(timer.endsAt ? 'Pause' : 'Start','timer.control',{operation:timer.endsAt ? 'pause' : 'start'})}</span>
      ${button('Reset','timer.control',{operation:'reset'})}</div>
      <form data-form="timer" class="split-line"><label>Title<input name="title" required value="${html(field('timer','title',timer.title))}"></label>
      <label>Duration in seconds<input name="duration" type="number" min="1" max="7200" required value="${html(field('timer','duration',timer.duration))}"></label>
      <div><button type="submit">Save countdown</button></div></form>`,{actions:visibility('timer',timer.visible)})}
    ${section('Goal',`<p class="reading">${count(goal.value)} / ${count(goal.target)}</p>
      <progress class="full-progress" aria-label="Goal progress" max="${Math.max(1,goal.target)}" value="${Math.min(goal.value,goal.target)}"></progress>
      <div class="actions">${button('−1','goal.adjust',{delta:-1})}${button('+1','goal.adjust',{delta:1})}${button('+5','goal.adjust',{delta:5})}</div>
      <form data-form="goal" class="split-line"><label>Title<input name="title" required value="${html(field('goal','title',goal.title))}"></label>
      <label>Target<input name="target" type="number" min="1" required value="${html(field('goal','target',goal.target))}"></label>
      <div><button type="submit">Save goal</button></div></form>`,{actions:visibility('goal',goal.visible)})}
    ${section('Sponsor card',`<form data-form="sponsor">
      <label>Sponsor<input name="title" required maxlength="60" value="${html(field('sponsor','title',sponsor.title))}"></label>
      <label>Message<input name="text" required maxlength="160" value="${html(field('sponsor','text',sponsor.text))}"></label>
      <div><button type="submit">Save sponsor</button></div></form>`,{actions:visibility('sponsor',sponsor.visible)})}
    ${section('Clock',`<form data-form="clock"><label>Title<input name="title" required maxlength="60" value="${html(field('clock','title',clock.title))}"></label>
      <div><button type="submit">Save clock</button></div></form>`,{actions:visibility('clock',clock.visible)})}
  </div>`;
}

export function schedule({room,show,mode}) {
  const rehearsal = mode !== 'live';
  const live = rehearsal ? activeShow(room) : null;
  return `<div class="layout">
    ${section('Scheduled sessions', rows(room.schedule.slice().sort((first,second) => new Date(first.at) - new Date(second.at)).map(item => {
      const isLive = item.id === live?.id;
      const finished = item.status === 'done';
      const setup = show.setups.find(row => row.id === item.setupId);
      const openCues = !finished && setup ? button('Load setup and open cues','schedule.load-setup',{id:item.id}) : '';
      return row(`<div class="item-meta"><strong>${html(item.title)}</strong>${badge(isLive ? 'Simulated live' : title(item.status), isLive ? 'good' : '')}</div>
        <p>${html(date(item.at))}${rehearsal ? ' · '+html(item.destinations.map(id => room.destinations.find(destination => destination.id === id)?.name ?? id).join(', ')) : ` · ${Math.round((item.seconds ?? 3600)/60)} min`}${setup ? ' · '+html(setup.name) : ''}</p>`,
        openCues + (isLive ? command('End simulation','broadcast.end',{id:item.id},'small danger') :
          finished ? button('Remove from schedule','schedule.delete',{id:item.id}) : editor('Edit','schedule',item.id,'small') + (!rehearsal || live ? '' : command('Start simulation','broadcast.start',{id:item.id},'small primary'))));
    }), rehearsal ? 'Save a show and run a private rehearsal.' : 'Save a show and choose where to publish it in Live desk.'),{actions:editor('New session','schedule','','small') + (rehearsal ? '' : link('Live desk','livedesk'))})}
    ${rehearsal ? `<div class="stack">${section('Destination readiness',rows(room.destinations.map(item => row(
      `<strong>${html(item.name)}</strong>`,
      `<label class="output-destination"><span class="legend">Simulated status</span><select aria-label="${html(item.name)} simulated status" data-destination="${html(item.id)}">
      ${['ready','offline','reconnecting'].map(status => `<option value="${status}"${item.status === status ? ' selected' : ''}>${title(status)}</option>`).join('')}
      </select></label>`))),{detail:'Use these status switches to rehearse routing decisions.'})}
    ${section('Rehearsal recap',rows((room.recap ?? []).slice(0,6).map(item => row(
      `<strong>${html(item.title)}</strong><p>${html(date(item.endedAt))} · ${count(item.totals.received)} messages · ${count(item.totals.votes)} votes</p>`,
      `<small>${count(item.totals.approved)} approved</small>`)), 'Completed rehearsals appear here.'))}</div>` : ''}
  </div>`;
}
