import {showArt} from './show-art.js';
import {badge, button, command, count, date, detail, editor, html, row, rows, section, timecode, title} from './ui.js';
import {renderAutomation} from './automation.js';
import {streamWidgets} from './stream-widgets.js';

const activeShow = (room) => room.schedule.find(session => session.status === 'live' || session.status === 'running' || session.status === 'on_air');
const approved = item => item.status === 'visible';
const pending = item => item.status === 'held' || item.status === 'pending' || item.status === 'review';
const currentPlan = show => show.plans.find(plan => plan.id === (show.run?.planId ?? show.planId));
const timers = (seconds, key, end = '') => `<span data-timer="${key}" data-end="${html(end)}" data-seconds="${html(seconds)}">${timecode(seconds)}</span>`;
const link = (label, to,style='quiet small') => `<a href="#${to}" class="button ${style}">${label}</a>`;
const activityLabels = {
  'mymio.import':'Mymio settings imported', 'counter.import':'Stream counters imported',
  'counter.create':'Stream counter created','counter.remove':'Stream counter removed','counter.toggle':'Counter visibility changed',
  'counter.rename':'Stream counter renamed','counter.adjust':'Counter value updated','chatFeed.save':'Rolling chat settings saved',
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
  const running = session || live?.show;
  const name=session?.title || live?.show || next?.title || plan?.name || setup?.name || 'Your next show';
  const lead=rehearsal
    ? session ? command('End rehearsal','broadcast.end',{id:session.id},'danger')
      : next ? command('Start rehearsal','broadcast.start',{id:next.id},'primary')
        : editor('Schedule a show','schedule','','primary')
    : link('Open live desk','livedesk','primary');
  const message=cue ? 'Current cue: '+cue.title : running ? rehearsal ? 'Your simulation is private.' : 'Show log running.'
    : next ? 'Scheduled for '+date(next.at) : rehearsal ? 'Practice privately before you go live.' : 'Connect channels and manage your broadcast.';
  const program=`<section class="show-feature">${showArt(plan)}
    <div class="show-heading"><h2>${html(name)}</h2><p>${html(message)}</p></div>
    <div class="actions">${lead}${link(cue?'Continue cues':'Open cue cards','cues')}</div>
  </section>`;
  const total=show.checklist.length;
  const ready=`<section class="panel readiness">
    <div class="panel-heading"><h2>Show checklist</h2>${done?button('Reset','checklist.reset',{},'quiet small'):''}</div>
    ${total?`<div class="check-progress"><progress aria-label="Show checklist" value="${done}" max="${total}"></progress><span>${done} of ${total}</span></div>
    <ul class="checklist">${show.checklist.map(item=>`<li><label class="check">
      <input type="checkbox" data-checklist="${html(item.id)}"${item.done?' checked':''}><span>${html(item.label)}</span></label></li>`).join('')}</ul>`:
       '<p class="muted">Choose a show setup to load its checklist.</p>'}
  </section>`;
  const first=cue ? show.run.index : 0;
  const items=plan?.cues??[];
  const rundown=section('Run of show',items.length?`<ol class="rundown">${items.slice(first,first+4).map((item,i)=>
    `<li${cue&&i===0?' aria-current="step"':''}><span>${String(first+i+1).padStart(2,'0')}</span>
      <div><strong>${html(item.title)}</strong>${item.script?`<p>${html(item.script)}</p>`:''}</div>
      <span>${item.seconds?timecode(item.seconds):'Manual'}</span></li>`).join('')}</ol>
      ${items.length>first+4?link('All '+items.length+' cues','cues'):''}`:
      '<p class="muted">Add cues to plan the order of your show.</p>',{
    actions:cue?button(first+1<items.length?'Next cue':'Finish run',first+1<items.length?'cue.next':'cue.end',{}):
        items.length?command('Start cues','cue.start',{planId:plan.id},'small'):editor('Create plan','plan','','small'),
    id:'rundown'});
  const onAir=rehearsal?room.messages.find(item=>item.id===room.featured&&approved(item)):live?.message;
  const displayItems=[room.widgets.lowerThird.visible&&room.widgets.lowerThird.text,
    room.widgets.timer.visible&&room.widgets.timer.title,room.widgets.goal.visible&&room.widgets.goal.title,
    room.widgets.sponsor?.visible&&room.widgets.sponsor.title,room.widgets.clock?.visible&&room.widgets.clock.title,
    room.graphics?.program?.title,room.quiz?.visible&&'Quiz',rehearsal?room.poll?.question:live?.poll,
    ...(room.counters??[]).filter(c=>c.visible).map(c=>c.name)].filter(Boolean);
  const waiting=rehearsal?room.messages.filter(pending).length:live?.waiting;
  const channels=rehearsal?room.destinations:live?.providers??[];
  const routes=section(rehearsal?'Simulated channels':'Live connections',rows(channels.map(item=>
    row(`<strong>${html(item.name)}</strong>`,badge(title(item.status),item.status==='ready'?'good':item.status==='offline'||item.status==='disconnected'?'':'warn'))),
    'Waiting for connection status.'),{actions:rehearsal?link('Manage','schedule'):link('Live desk','livedesk'),id:'channel-state'});
  const output=section('On the display',(onAir?`<p class="script">${html(onAir.text)}</p><p class="helper">From ${html(onAir.name)}</p>`:'')+
    (displayItems.length?`<div class="inline">${displayItems.map(label=>badge(label)).join('')}</div>`:onAir?'':'<p class="muted">Feature a message or turn on a widget to show it here.</p>')+
    (waiting==null?'':`<a class="review-link" href="#${rehearsal?'audience':'livedesk'}">${waiting?count(waiting)+' waiting for review':'No messages waiting for review'}</a>`),
    {actions:link('Widgets','widgets')});
  const setups=section('Show setup',rows(show.setups.map(item=>row(`<strong>${html(item.name)}</strong>`,
    (show.setupId===item.id?badge('Active','good'):button('Apply','setup.apply',{setupId:item.id}))+editor('Edit','setup',item.id,'small'))),
    'Save a setup with your preferred plan and board.'),{actions:editor('New setup','setup','','small')+(show.prior?button('Restore previous','setup.restore'):'')});
  const activity=section('Recent activity',rows((audit??[]).slice(0,7).map(item=>row(
    `<strong>${html(item.message??item.label??activityLabels[item.type]??title(item.type??item.action??'Update'))}</strong>`,
    `<small>${html(date(item.at??item.timestamp))}</small>`)),'Your workspace changes will appear here.'));
  return `<div class="home"><div class="home-lead">${program}${ready}</div>
    <div class="home-main"><div class="stack">${rundown}${setups}</div>
    <div class="stack">${routes}${output}</div></div>${activity}</div>`;
}

export function cues({show,mode}) {
  const plan = currentPlan(show);
  const cue = show.run && plan?.cues[show.run.index];
  const next = show.run && plan?.cues[show.run.index + 1];
  const elapsed = cue && show.run.enteredAt ? (Date.now() - new Date(show.run.enteredAt)) / 1000 : 0;
  const running = cue ? `<div class="stack">
    <div class="inline">${badge(`Cue ${show.run.index + 1} of ${plan.cues.length}`,'good')}
    ${cue.seconds ? `<strong>${timers(Math.max(0,cue.seconds-elapsed),'cue',+new Date(show.run.enteredAt)+cue.seconds*1000)}</strong>` : ''}</div>
    <div><h2 class="reading">${html(cue.title)}</h2>${cueInfo(cue)}${cue.script ? `<p class="script">${html(cue.script)}</p>` : ''}</div>
    <div class="actions">${show.run.index ? button('Previous','cue.previous',{}) : ''}${button(next ? 'Next cue' : 'Finish run', next ? 'cue.next' : 'cue.end',{},'primary')}
    ${cue.seconds ? button('Reset timer','cue.reset',{}) : ''}${next ? button('End run','cue.end',{}) : ''}</div>
    ${next ? `<p class="muted">Up next · ${html(next.title)}</p>` : ''}
  </div>` : plan?.cues.length ? `<div class="cue-intro">
    <div><h3>${html(plan.name)}</h3><p>${plan.cues.length} ${plan.cues.length===1?'cue':'cues'}${plan.cues.every(c=>c.seconds)?' lasting '+timecode(plan.cues.reduce((s,c)=>s+c.seconds,0)):''}</p></div>
    <div class="cue-sample"><strong>${html(plan.cues[0].title)}</strong><p class="script">${html(plan.cues[0].script)}</p></div>
    <div class="actions">${command('Start cues','cue.start',{planId:plan.id},'primary')}${editor('Edit plan','plan',plan.id,'quiet')}</div></div>`:
    `<div class="empty"><p>Create a plan to start your first cue.</p>${editor('Create a plan','plan','','primary')}</div>`;
  const plans = rows(show.plans.map(item => row(`<strong>${html(item.name)}</strong><p>${item.cues.length} ${item.cues.length === 1 ? 'cue' : 'cues'}</p>`,
    (item.id === plan?.id ? badge('Selected','good') : button('Select','plan.select',{planId:item.id})) +
    editor('Edit','plan',item.id,'small') +
    `<button type="button" class="small quiet" data-export="${html(item.id)}">Export</button>`)));
  const prompter = `<a class="button small" href="/teleprompter.html${mode === 'live' ? '?mode=live' : ''}" target="_blank" rel="noopener">Open teleprompter</a>`;
  return `<div class="layout"><div class="stack">${section(cue ? 'Current cue' : 'Run of show',running,{actions:prompter})}
    ${plan?.cues.length ? section('Cue order',rows(plan.cues.map((item,index) => row(
      `<strong>${index+1}. ${html(item.title)}</strong>${cueInfo(item)}${item.script ? `<p>${html(item.script)}</p>` : ''}`,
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

function cueInfo(cue){
  return (cue.scene?`<p>OBS scene · ${html(cue.scene)} (manual)</p>`:'')+
    (cue.notes?`<p class="script muted">Producer notes · ${html(cue.notes)}</p>`:'');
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
  return `${streamWidgets(room,field)}${graphicStage}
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
    }), rehearsal ? 'Schedule your first show to test the opening, destinations and closing cues in private.' : 'Save a show and choose where to publish it in Live desk.'),{actions:editor('New session','schedule','','primary') + (rehearsal ? '' : link('Live desk','livedesk'))})}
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
