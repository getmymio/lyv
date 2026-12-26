import {count,html,timecode} from './ui.js';
import {streamOutput} from './stream-widgets.js';
import {renderQuizOutput, updateQuizOutputClock} from './quiz.js';

const display = document.getElementById('display');
let output;
let connection;
let markup;
const options = new URLSearchParams(location.search);
const liveMode = options.get('source') === 'live';
const monitor = options.get('monitor') === '1';
const widget = options.get('widget') ?? 'all';
const showing = name => widget === name || (widget === 'all' && name !== 'title');
document.body.toggleAttribute('data-combined',widget === 'all');

function status(text) {
  markup = undefined;
  display.replaceChildren();
  if (!monitor) return;
  const message = document.createElement('p');
  message.className = 'display-hint';
  message.textContent = text;
  display.append(message);
}

function updateTimer() {
  if (output?.chatFeed?.some(row=>row.expiresAt<=Date.now())) {
    accept({...output,chatFeed:output.chatFeed.filter(row=>row.expiresAt>Date.now())});
    return;
  }
  const timer = output?.widgets.timer;
  const reading = display.querySelector('#output-timer');
  if (timer && reading) reading.textContent = timecode(timer.endsAt ? (timer.endsAt-Date.now())/1000 : timer.remaining);
  const clock = display.querySelector('#output-clock');
  if (clock) clock.textContent = new Date().toLocaleTimeString([], {hour:'2-digit',minute:'2-digit',second:'2-digit'});
  updateQuizOutputClock(display);
}

function accept(value) {
  if (!value?.widgets) return;
  const {widgets,featured,poll,graphic,quiz,showTitle} = value;
  output = value;
  const next = [
    streamOutput(value,showing,options),
    showing('title') && showTitle ? `<section class="display-card"><strong>${html(showTitle)}</strong></section>` : '',
    showing('quiz') && quiz ? renderQuizOutput(quiz) : '',
    showing('graphic') && graphic ? `<section class="display-card live-graphic ${html(graphic.theme)}"><h2>${html(graphic.title)}</h2><strong>${html(graphic.text)}</strong></section>` : '',
    showing('lower-third') && widgets.lowerThird.visible ? `<section class="display-card"><strong>${html(widgets.lowerThird.text)}</strong></section>` : '',
    showing('countdown') && widgets.timer.visible ? `<section class="display-card"><h2>${html(widgets.timer.title)}</h2><strong id="output-timer"></strong></section>` : '',
    showing('goal') && widgets.goal.visible ? `<section class="display-card"><h2>${html(widgets.goal.title)}</h2>
      <strong>${count(widgets.goal.value)} / ${count(widgets.goal.target)}</strong>
      <progress class="full-progress" aria-label="Goal progress" max="${Math.max(1,widgets.goal.target)}" value="${Math.min(widgets.goal.value,widgets.goal.target)}"></progress></section>` : '',
    showing('sponsor') && widgets.sponsor?.visible ? `<section class="display-card"><h2>${html(widgets.sponsor.title)}</h2><strong>${html(widgets.sponsor.text)}</strong></section>` : '',
    showing('clock') && widgets.clock?.visible ? `<section class="display-card"><h2>${html(widgets.clock.title)}</h2><strong id="output-clock"></strong></section>` : '',
    showing('chat') && featured ? `<section class="display-card"><h2>${html(featured.name)}</h2><strong>${html(featured.text)}</strong></section>` : '',
    showing('poll') && poll ? `<section class="display-card"><h2>${html(poll.question)}</h2>
      <ul class="list">${poll.options.map((option,index) => `<li class="list-row"><span>${html(option.label)}
        ${!poll.open && poll.correct === index ? ' ✓' : ''}</span><span>${option.votes == null ? '–' : count(option.votes)}</span></li>`).join('')}</ul>
      <small>${poll.total == null ? 'Votes unavailable' : `${count(poll.total)} ${poll.total === 1 ? 'vote' : 'votes'}`} · ${poll.open ? 'Open' : 'Closed'}</small></section>` : '',
  ].filter(Boolean).join('');
  if (markup !== next) {
    if (next) display.innerHTML = next;
    else status('Display ready. Publish content from the matching control mode.');
    markup = next;
  }
  updateTimer();
}

function subscribe() {
  connection?.close();
  connection = new EventSource(`/api/events?view=${liveMode ? 'live-output' : 'output'}`);
  connection.addEventListener('state',event => {
    try { accept(JSON.parse(event.data)); } catch {}
  });
  connection.onerror = () => {
    output = undefined;
    status('Reconnecting to the Lyv! control room…');
  };
}

if (widget === 'games') {
  const {mountGameDisplay} = await import('./games/stage.js');
  mountGameDisplay(display,{liveMode,monitor,status});
} else if (widget === 'fishing') {
  const {mountFishingDisplay} = await import('./fishing.js');
  mountFishingDisplay(display,{liveMode,monitor,status});
} else {
  window.addEventListener('pagehide',() => connection?.close());
  window.addEventListener('pageshow',event => { if (event.persisted) subscribe(); });
  setInterval(updateTimer,500);
  status('Connecting to the Lyv! control room…');
  subscribe();
}
