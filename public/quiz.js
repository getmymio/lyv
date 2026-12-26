import {badge, button, count, detail, html, row, rows, section, timecode} from './ui.js';

const letters = ['A', 'B', 'C', 'D', 'E'];
const questionKey = 'quiz-question:';
const teamKey = 'quiz-team:';
const answerKey = 'quiz-answer:';

function answerOptions(options, selected) {
  const number = selected === null || selected === '' ? -1 : Number(selected);
  return options.map((label,index) => `<option value="${index}"${index === number ? ' selected' : ''}>${letters[index]}${label ? ` · ${html(label)}` : ''}</option>`).join('');
}

function questionForm(question, field) {
  const key = questionKey + (question?.id ?? '');
  const saved = question?.options ?? [];
  const options = letters.map((_,index) => field(key,`option${index}`,saved[index] ?? ''));
  const correct = field(key, 'correct', question?.correct ?? '');
  return `<form data-form="${html(key)}" class="editor-form">
    <label>Question<input name="prompt" value="${html(field(key,'prompt',question?.prompt ?? ''))}" maxlength="180" required></label>
    <div class="field-row">
      <label>Round label <small>Optional</small><input name="label" value="${html(field(key,'label',question?.label ?? ''))}" maxlength="45"></label>
      <label>Points for a correct answer<input name="points" type="number" min="1" max="20" value="${html(field(key,'points',question?.points ?? 1))}" required></label>
    </div>
    <fieldset><legend>Answer options</legend><div class="field-row">
      ${options.map((label,index) => `<label>Option ${letters[index]}${index >= 2 ? ' <small>Optional</small>' : ''}
        <input name="option${index}" value="${html(label)}" maxlength="80"${index < 2 ? ' required' : ''}></label>`).join('')}
      <label>Correct option<select name="correct" required>
        <option value="">Choose an answer</option>${answerOptions(letters.map(() => ''),correct)}</select></label>
    </div></fieldset>
    <div class="actions"><button class="primary">${question ? 'Save question' : 'Add question'}</button></div></form>`;
}

function teamForm(team, field) {
  const key = teamKey + (team?.id ?? '');
  return `<form data-form="${html(key)}" class="editor-form"><label>Team name
    <input name="name" value="${html(field(key,'name',team?.name ?? ''))}" maxlength="40" required></label>
    <div class="actions"><button>${team ? 'Save team' : 'Add team'}</button></div></form>`;
}

function questionBank(quiz, field, playing) {
  const list = quiz.questions.map((question,index) => row(
    `<strong>${index + 1}. ${html(question.prompt)}</strong><small>${html(question.label || 'Quiz round')} · ${count(question.points)} ${question.points === 1 ? 'point' : 'points'}</small>
      ${playing ? '' : detail(`Edit question ${index + 1}`,`${questionForm(question,field)}<div class="actions">${button('Remove question','quiz.question.delete',{id:question.id},'small danger')}</div>`)}`,
    playing ? '' : `<div class="actions">
      ${index > 0 ? button('Move up','quiz.question.move',{id:question.id,direction:-1}) : ''}
      ${index + 1 < quiz.questions.length ? button('Move down','quiz.question.move',{id:question.id,direction:1}) : ''}
    </div>`));
  const editor = playing ? '<p class="muted">Finish the quiz to edit the bank.</p>' :
    detail('Add a question',questionForm(null,field));
  return section('Question bank', `${editor}${rows(list,'Add a question to get started.')}`, {
    detail: 'Questions play in the order shown.', actions: !playing && !quiz.questions.length && !quiz.teams.length ? button('Load example quiz','quiz.example') : '',
  });
}

function teamsPanel(quiz, field, playing) {
  if (playing) return '';
  const teams = quiz.teams.map(team => row(`<strong>${html(team.name)}</strong>${detail(`Edit ${team.name}`,
    `${teamForm(team,field)}<div class="actions">${button('Remove team','quiz.team.delete',{id:team.id},'small danger')}</div>`)}`));
  return section('Teams', `${detail('Add a team',teamForm(null,field))}${rows(teams,'You can run a quiz without teams.')}`);
}

function scoreRows(game, editable) {
  return rows([...game.teams].sort((left,right) => right.score - left.score).map(team => row(
    `<strong>${html(team.name)}</strong><small class="score">${count(team.score)} ${team.score === 1 ? 'point' : 'points'}</small>`,
    editable ? `${button(`−1 for ${team.name}`,'quiz.score',{teamId:team.id,delta:-1})}${button(`+1 for ${team.name}`,'quiz.score',{teamId:team.id,delta:1})}` : '',
  )), 'There are no teams in this game.');
}

function teamAnswers(game, question, field, expired) {
  if (!game.teams.length) return '';
  const revealed = game.phase === 'reveal';
  return `<fieldset><legend>Team answers</legend>${rows(game.teams.map(team => {
    const answer = team.answer !== null ? `${letters[team.answer]} · ${question.options[team.answer]}` : 'No answer';
    const result = revealed && team.answer === question.correct ? badge(`+${question.points} points`,'good') : '';
    const key = answerKey + team.id;
    const selected = field(key,'choice',team.answer ?? '');
    return row(`<strong>${html(team.name)}</strong><small>${html(answer)}</small>${result}`, revealed || expired ? '' :
      `<form data-form="${html(key)}" data-quiz-time-sensitive class="actions">
        <select aria-label="Answer for ${html(team.name)}" name="choice"><option value="">No answer</option>${answerOptions(question.options,selected)}</select>
        <button class="small">Record answer</button></form>`);
  }))}</fieldset>`;
}

function runEditor(quiz, clock, field, mode) {
  const game = quiz.game;
  const display = `<a class="button small" href="/display?${mode === 'live' ? 'source=live&amp;' : ''}widget=quiz" target="_blank" rel="noreferrer">Open quiz output</a>`;
  const visibility = game ? button(quiz.visible ? 'Hide quiz' : 'Show quiz on display','quiz.visibility',{visible:!quiz.visible}) : '';
  if (!game || game.phase === 'finished') {
    const key = 'quiz-start';
    const start = quiz.questions.length ? `<form data-form="${key}" class="editor-form">
      <div class="field-row"><label>Quiz title<input name="title" maxlength="80" value="${html(field(key,'title',quiz.title))}" required></label>
      <label>Seconds per question<input name="seconds" type="number" min="0" max="600" value="${html(field(key,'seconds',quiz.seconds))}" required><small>Enter 0 for an untimed quiz.</small></label></div>
      <label class="check"><input name="viewerAnswers" type="checkbox"${field(key,'viewerAnswers',quiz.viewerAnswers) ? ' checked' : ''}>Accept viewer answers in chat</label>
      <p class="muted">Viewers type <code>!answer A</code>, <code>!answer B</code>, and so on. Each person can answer once per question. Team scoring stays separate.</p>
      <div class="actions"><button class="primary">${game ? 'Start another quiz' : 'Start quiz'}</button></div></form>` :
      '<p class="muted">Add your first question below or load the example quiz to practice. Teams are optional.</p>';
    return section(game ? 'Quiz finished' : 'Run quiz', `${game?.teams.length ? scoreRows(game,true) : ''}${start}`, {actions:display+visibility});
  }
  const question = quiz.questions[game.index];
  const revealed = game.phase === 'reveal';
  const final = game.index + 1 === quiz.questions.length;
  const timer = game.timer;
  const left = timer && (timer.endsAt === null ? timer.pausedMs : timer.endsAt - clock);
  const expired = Boolean(timer && left <= 0);
  const clockTag = timer ? `<span class="badge"><strong data-timer data-end="${timer.endsAt ?? ''}">${timecode(left / 1000)}</strong>
    ${timer.endsAt === null ? 'Paused' : ''}</span>` : '';
  const pause = timer && !expired ? button(timer.endsAt === null ? 'Resume timer' : 'Pause timer','quiz.timer',
    {operation:timer.endsAt === null ? 'resume' : 'pause'}) : '';
  const next = revealed ? button(final ? 'Finish quiz' : 'Next question','quiz.next',{},'primary') :
    button('Reveal answer','quiz.reveal',{},'primary');
  const choices = rows(question.options.map((option,index) => row(`<strong>${letters[index]} · ${html(option)}</strong>`,
    revealed && question.correct === index ? badge('Correct','good') : '')));
  const audience = game.audience ? `<p class="muted">${count(game.audience.counts.reduce((total,value) => total + value,0))} viewer answers${revealed
    ? ' · '+game.audience.counts.map((value,index) => `${letters[index]}: ${count(value)}`).join(' · ')
    : ' · Viewers answer with !answer and a letter'}</p>` : '';
  return section(`Question ${game.index + 1} of ${quiz.questions.length}`,`<div${timer?.endsAt ? ` data-quiz-deadline="${timer.endsAt}"` : ''}><h3>${html(question.prompt)}</h3>${choices}${audience}
    ${teamAnswers(game,question,field,expired)}${game.teams.length ? `<h3>Scores</h3>${scoreRows(game,revealed)}` : ''}
    <div class="actions">${pause ? `<span data-quiz-time-sensitive>${pause}</span>` : ''}${next}</div>
    <p data-quiz-expired role="status"${expired ? '' : ' hidden'}>Time is up. Reveal the answer to continue.</p>
    ${detail('End quiz early',`<p>Keep the current team scores and finish this quiz.</p>${button('End quiz now','quiz.stop')}`)}</div>`, {
    detail: question.label || (revealed ? 'Answer revealed' : expired ? 'Time is up' : 'Record team answers before revealing.'),
    actions: clockTag+display+visibility,
  });
}

export function renderQuiz({room, clock = Date.now(),mode}, field = (_form,_name,value) => value) {
  const quiz = room?.quiz ?? {title:'Quiz night',seconds:25,questions:[],teams:[],game:null,visible:false};
  const playing = Boolean(quiz.game && quiz.game.phase !== 'finished');
  const trivioza = section('Trivioza','<p class="muted">Seven game shows with built-in questions and OBS output.</p>',{
    actions:`<a class="button ${quiz.questions.length?'':'primary'}" href="/live/trivioza/?mode=${mode === 'live' ? 'live' : 'rehearsal'}">Open Trivioza</a>`,
  });
  return `<div class="stack">${trivioza}${runEditor(quiz,clock,field,mode)}${questionBank(quiz,field,playing)}${teamsPanel(quiz,field,playing)}</div>`;
}

export function quizFormCommand(key, values) {
  if (key === 'quiz-start') return {type:'quiz.start',title:values.title,seconds:Number(values.seconds),viewerAnswers:values.viewerAnswers === 'on'};
  if (key?.startsWith(questionKey)) {
    const options = letters.map((_,index) => ({index,label:values[`option${index}`]})).filter(row => row.label?.trim());
    const correct = options.findIndex(row => row.index === Number(values.correct) && values.correct !== '');
    if (correct < 0) throw new Error('Choose a correct option with an answer entered.');
    return {type:'quiz.question.save', id:key.slice(questionKey.length) || null,prompt:values.prompt,label:values.label,
      options:options.map(row=>row.label),correct,points:Number(values.points)};
  }
  if (key?.startsWith(teamKey)) return {type:'quiz.team.save',id:key.slice(teamKey.length) || null,name:values.name};
  if (key?.startsWith(answerKey)) return {type:'quiz.answer',teamId:key.slice(answerKey.length),choice:values.choice === '' ? null : Number(values.choice)};
  return null;
}

export function renderQuizOutput(quiz) {
  if (!quiz) return '';
  const {question,timer,audience} = quiz;
  const round = quiz.phase === 'finished' ? 'Final scores' : `${question.label ? html(question.label)+' · ' : ''}Question ${quiz.round} of ${quiz.rounds}`;
  const clock = timer ? `<strong data-quiz-timer data-end="${timer.endsAt ?? ''}">${timecode(timer.remaining)}</strong>` : '';
  const entries = question ? rows(question.options.map((option,index) => row(`<span>${letters[index]} · ${html(option)}</span>`,
    (question.correct === index ? badge('Correct','good') : '') + (audience?.counts ? `<small>${count(audience.counts[index])} votes</small>` : '')))) : '';
  const scores = quiz.scores.length ? rows(quiz.scores.map(team => row(`<span>${html(team.name)}</span>`,
    `<span class="score">${count(team.score)}</span>`))) : '';
  return `<section class="display-card" aria-label="Quiz"><h2>${html(quiz.title)}</h2><small>${round}</small>
    ${question ? `<strong>${html(question.prompt)}</strong>` : ''}${clock}${entries}${audience ? `<small>${count(audience.total)} viewer answers${audience.counts ? '' : ' · Type !answer and a letter in chat'}</small>` : ''}${scores}</section>`;
}

export function updateQuizOutputClock(container, now = Date.now()) {
  const display = container.querySelector('[data-quiz-timer][data-end]:not([data-end=""])');
  if (display) display.textContent = timecode((Number(display.dataset.end) - now) / 1000);
}

export function refreshTimedControls(container, now = Date.now()) {
  const countdown = container.querySelector('[data-countdown-deadline]');
  if (countdown && countdown.dataset.countdownDeadline && Number(countdown.dataset.countdownDeadline) <= now) {
    const start = countdown.querySelector('[data-countdown-toggle] button');
    start.textContent = 'Start';
    start.dataset.command = JSON.stringify({type:'timer.control',operation:'start'});
    delete countdown.dataset.countdownDeadline;
  }
  const question = container.querySelector('[data-quiz-deadline]');
  if (question && Number(question.dataset.quizDeadline) <= now) {
    for (const item of question.querySelectorAll('[data-quiz-time-sensitive]')) item.hidden = true;
    question.querySelector('[data-quiz-expired]').hidden = false;
    delete question.dataset.quizDeadline;
  }
}
