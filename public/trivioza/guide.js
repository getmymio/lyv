import { stage } from './stage.js';
import { rehearsal } from './rehearsal.js';

const welcomeKey = 'trivioza.quick-guide.v1.seen';

// Use the same renderer as the broadcast, but only ever give it local examples.
// Seeking reconstructs the viewer's guess and scores without posting any commands.
export function practiceTour(example, timed = false) {
  const seconds = timed ? Number(example.config.seconds) || 20 : 6;
  const test = rehearsal({ ...example, config: { ...example.config, seconds } });
  const steps = [];
  function add(phase, name, title, caption, duration) {
    steps.push({ phase, name, title, caption, duration });
  }
  if (!test.answer) {
    add('intro', 'Setup', 'Choose a saved price', 'In Show settings, choose a market and category with a saved price. Then try the round again.', 0);
  } else {
    const board = example.phase === 'board';
    if (board) add('board', 'Clue', 'Choose a clue', 'After Start show, pick an unused value on the board to reveal its question.', 3200);
    add('intro', 'Read', board ? 'Read the clue' : 'Start show',
      board ? 'Give chat a moment to read. Viewers can answer after you open chat.' :
      'Read the first question aloud. In Guided mode you decide when answers open.', 3800);
    add('open', 'Chat', 'Open chat', 'Watch the clock while a practice viewer sends a guess.', seconds * 1000);
    add('locked', 'Lock', 'Lock answers', 'Close entries early or let the timer run out. Late guesses no longer count.', 3400);
    add('reveal', 'Reveal', 'Reveal answer', 'Check the answer and points with your viewers before moving on.', 3800);
    add('scoreboard', 'Scores', 'Show scoreboard', 'Next question continues the show. Try Guided to call each step or Autopilot for hands-free hosting.', 0);
  }

  const guessAt = Math.min(1600, seconds * 500);
  return {
    steps, answer: test.answer, guessAt,
    frame(index, elapsed) {
      const { phase, duration } = steps[index];
      const answered = phase === 'open' ? elapsed >= guessAt :
        ['locked', 'reveal', 'scoreboard'].includes(phase);
      // Use relative time for the demo clock. stage.tick receives the same origin.
      return test.state(phase, answered, duration);
    },
  };
}

export function setupGuide(getExample, mode) {
  const byId = id => document.getElementById(id);
  const guide = byId('guide');
  const preview = document.querySelector('.preview-panel');
  const triggers = [...document.querySelectorAll('[data-open-guide]')];
  const demo = stage(byId('guide-screen'));
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const timeline = byId('guide-chapters');
  const playback = byId('guide-playback');
  const dismiss = byId('guide-dismiss');
  const back = byId('guide-back');
  const next = byId('guide-advance');
  let seen = false;
  let running = false;
  let opener, tour, step, elapsed, started, clock, replied;

  function remember() {
    seen = true;
    try { localStorage.setItem(welcomeKey, '1'); } catch { /* Session only. */ }
  }

  function stop() {
    clearInterval(clock);
    clock = undefined;
  }

  function close(target) {
    if (guide.hidden) return;
    stop();
    demo.clear();
    guide.hidden = true;
    preview.hidden = false;
    for (const button of triggers) button.setAttribute('aria-expanded', 'false');
    target?.focus({ preventScroll: false });
  }

  function render() {
    const { title, caption, duration } = tour.steps[step];
    const state = tour.frame(step, elapsed);
    replied = state.answered;
    demo.render(state);
    demo.tick(elapsed);
    byId('guide-number').textContent = String(step + 1).padStart(2, '0');
    byId('guide-action').textContent = title;
    const hint = byId('guide-step');
    if (state.phase === 'open' && replied) {
      if (!hint.querySelector('.guide-guess')) {
        const bubble = document.createElement('span');
        bubble.className = 'guide-guess';
        const viewer = document.createElement('b');
        viewer.textContent = 'Practice viewer';
        bubble.append(viewer, tour.answer);
        hint.replaceChildren(bubble, ' One guess received.');
      }
    } else hint.textContent = caption;
    guide.dataset.phase = state.phase;
    for (const [index, button] of [...timeline.children].entries()) {
      button.setAttribute('aria-current', index === step ? 'step' : 'false');
      button.classList.toggle('past', index < step);
      if (index !== step || !elapsed) button.style.removeProperty('--elapsed');
    }
    dismiss.textContent = duration ? 'Skip' : 'Done';
    byId('guide-setup').hidden = Boolean(duration);
    timeline.hidden = playback.parentElement.hidden = !tour.answer;
    if (!step && document.activeElement === back) playback.focus({preventScroll:true});
    back.disabled = step === 0;
    next.textContent = duration ? 'Next' : 'Done';
    playback.textContent = !duration ? 'Replay' : clock ? 'Pause' : elapsed || step ? 'Resume' : 'Play';
  }

  function enter(index, play) {
    stop();
    elapsed = 0;
    step = index;
    if (play && tour.steps[step].duration && !document.hidden) start();
    render();
  }

  function tick() {
    const { duration, phase } = tour.steps[step];
    elapsed = Math.min(duration, performance.now() - started);
    if (elapsed >= duration) return enter(step + 1, true);
    timeline.children[step].style.setProperty('--elapsed', elapsed / duration);
    if (phase === 'open') {
      if (!replied && elapsed >= tour.guessAt) render();
      else demo.tick(elapsed);
    }
  }

  function start() {
    started = performance.now() - elapsed;
    clock = setInterval(tick, 80);
  }

  function pause() {
    if (!clock) return;
    stop();
    render();
  }

  function open(button) {
    remember();
    opener = button ?? byId('guide-open');
    const timed = button?.id === 'browser-test';
    tour = practiceTour(getExample(), timed);
    guide.hidden = false;
    preview.hidden = !running;
    byId('guide-heading').textContent = timed ? 'Timed practice' : 'Host your first round';
    for (const trigger of triggers) trigger.setAttribute('aria-expanded', 'true');
    timeline.replaceChildren(...tour.steps.map(({name, title}, index) => {
      const chapter = document.createElement('button');
      chapter.type = 'button';
      chapter.textContent = name;
      chapter.setAttribute('aria-label', (index + 1) + '. ' + name + ' — ' + title);
      chapter.addEventListener('click', () => enter(index, false));
      return chapter;
    }));
    enter(0, !motion.matches);
    if (button) {
      byId('guide-heading').focus({preventScroll:true});
      guide.scrollIntoView({block:'start'});
    }
  }

  for (const button of triggers) button.addEventListener('click', () => open(button));
  back.addEventListener('click', () => enter(step - 1, false));
  next.addEventListener('click', () => {
    if (step === tour.steps.length - 1) close(opener);
    else enter(step + 1, Boolean(clock));
  });
  playback.addEventListener('click', () => {
    if (clock) return pause();
    if (step === tour.steps.length - 1) return enter(0, true);
    start();
    render();
  });
  dismiss.addEventListener('click', () => close(opener));
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.defaultPrevented || guide.hidden) return;
    if (guide.contains(event.target)) close(opener);
    else if (event.target === document.body) close();
  });
  for (const link of document.querySelectorAll('#guide-setup a, .studio-links a, a.skip')) {
    link.addEventListener('click', () => close(byId(link.hash.slice(1))));
  }
  byId('settings').addEventListener('input', () => close());
  document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); });
  motion.addEventListener('change', () => { if (motion.matches) pause(); });

  return (active, ready) => {
    if (active !== running) {
      running = active;
      close();
    }
    if (seen || !ready || mode !== 'rehearsal') return;
    seen = true;
    if (active || location.hash) return;
    try {
      if (localStorage.getItem(welcomeKey) === '1' || localStorage.getItem('lyv.guides.auto') === 'off') return;
    } catch { /* The tour still works without storage. */ }
    open();
  };
}
