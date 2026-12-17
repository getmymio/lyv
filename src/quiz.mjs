import {createHash} from 'node:crypto';

const questionLimit = 60;
const teamLimit = 12;
const scoreLimit = 10_000;
const audienceLimit = 2_000;

export function initialQuiz() {
  return {title: 'Quiz night', seconds: 25, questions: [], teams: [], game: null, visible: false, viewerAnswers: false};
}

function text(value, label, max, optional = false) {
  if (optional && value == null) return '';
  if (typeof value !== 'string' || (!optional && !value.trim()) || value.trim().length > max || /[\u0000-\u001f\u007f]/u.test(value)) {
    throw new Error(`Enter ${label} up to ${max} characters long.`);
  }
  return value.trim();
}

function integer(value, label, minimum, maximum) {
  if (!Number.isSafeInteger(value) || value < minimum || value > maximum) {
    throw new Error(`Choose ${label} from ${minimum} to ${maximum}.`);
  }
  return value;
}

const fold = value => value.normalize('NFKC').toLocaleLowerCase('en');
const readyToEdit = quiz => !quiz.game || quiz.game.phase === 'finished';

function checkEditable(quiz) {
  if (!readyToEdit(quiz)) throw new Error('Finish the current quiz before editing its questions or teams.');
}

function saveQuestion(quiz, command, {id}) {
  checkEditable(quiz);
  const index = quiz.questions.findIndex(question => question.id === command.id);
  if (command.id != null && index < 0) throw new Error('Choose a question from the bank.');
  if (index < 0 && quiz.questions.length >= questionLimit) throw new Error('Remove a question before adding another.');
  if (!Array.isArray(command.options) || command.options.length < 2 || command.options.length > 5) throw new Error('Add two to five answer options.');
  const options = command.options.map(option => text(option, 'an answer option', 80));
  if (new Set(options.map(fold)).size !== options.length) throw new Error('Give every option a different answer.');
  const question = {id: index < 0 ? null : quiz.questions[index].id,
    prompt: text(command.prompt, 'a question', 180), label: text(command.label, 'a round label', 45, true), options,
    correct: integer(command.correct, 'the correct option', 0, options.length - 1), points: integer(command.points ?? 1, 'points', 1, 20)};
  if (index >= 0) quiz.questions[index] = question;
  else quiz.questions.push({...question, id: id()});
}

function remove(quiz, kind, id) {
  checkEditable(quiz);
  const items = quiz[kind];
  const index = items.findIndex(row => row.id === id);
  if (index < 0) throw new Error('This item is no longer available.');
  items.splice(index, 1);
}

function saveTeam(quiz, command, {id}) {
  checkEditable(quiz);
  const found = quiz.teams.find(team => team.id === command.id);
  if (command.id != null && !found) throw new Error('Choose a team from the quiz.');
  if (!found && quiz.teams.length >= teamLimit) throw new Error('Remove a team before adding another.');
  const name = text(command.name, 'a team name', 40);
  if (quiz.teams.some(team => team !== found && fold(team.name) === fold(name))) throw new Error('Use a different name for each team.');
  if (found) found.name = name;
  else quiz.teams.push({id: id(), name});
}

function loadExample(quiz, _command, {id}) {
  checkEditable(quiz);
  if (quiz.questions.length || quiz.teams.length) throw new Error('The example quiz requires an empty bank and team list.');
  quiz.title = 'The workshop quiz';
  quiz.questions = [
    {label: 'Warm-up', prompt: 'A three-digit lock opens with the smallest even number made of 1, 2 and 3. Which code works?',
      options: ['123', '132', '231', '312'], correct: 1, points: 1},
    {label: 'Quick maths', prompt: 'Six people each bring two spare pencils. Three pencils break. How many spare pencils are left?',
      options: ['6', '8', '9', '12'], correct: 2, points: 1},
    {label: 'Final round', prompt: 'A sign is turned 180° twice. Where does its arrow point compared with the original?',
      options: ['The opposite way', 'To the left', 'To the right', 'The same way'], correct: 3, points: 2},
  ].map(question => ({id: id(), ...question}));
  quiz.teams = ['Copper', 'Slate'].map(name => ({id: id(), name}));
}

function timer(seconds, now) {
  return seconds === 0 ? null : {endsAt: now + seconds * 1000, pausedMs: null};
}

function remainingMs(value, now) {
  return value.endsAt === null ? value.pausedMs : Math.max(0, value.endsAt - now);
}

function audienceRound(id, question) {
  return {id:id(), counts:Array(question.options.length).fill(0), voters:[]};
}

export function viewerQuizCommand(quiz,{text,viewerId,now = Date.now()} = {}) {
  const game = quiz?.game;
  if (game?.phase !== 'question' || !game.audience || game.timer && remainingMs(game.timer,now) <= 0 ||
      typeof viewerId !== 'string' || !viewerId || typeof text !== 'string') return null;
  const answer = /^!answer\s+([a-e])\s*$/iu.exec(text.trim());
  if (!answer) return null;
  const choice = answer[1].toLowerCase().charCodeAt(0) - 97;
  if (choice >= game.audience.counts.length || game.audience.voters.length >= audienceLimit) return null;
  const viewer = createHash('sha256').update(`${game.audience.id}\0${viewerId}`).digest('hex');
  if (game.audience.voters.includes(viewer)) return null;
  return {type:'quiz.viewer-answer',round:game.audience.id,viewer,choice};
}

function run(quiz, phase) {
  if (!quiz.game || (phase && quiz.game.phase !== phase)) {
    throw new Error(phase === 'reveal' ? 'Reveal the current answer before moving on.' : 'Open a quiz question before using this control.');
  }
  return quiz.game;
}

function teamIn(game, teamId) {
  const team = game.teams.find(item => item.id === teamId);
  if (!team) throw new Error('Choose a team from the current quiz.');
  return team;
}

const commands = {
  'quiz.example': loadExample,
  'quiz.question.save': saveQuestion,
  'quiz.question.delete': (quiz, command) => remove(quiz, 'questions', command.id),
  'quiz.question.move': (quiz, command) => {
    checkEditable(quiz);
    const source = quiz.questions.findIndex(question => question.id === command.id);
    if (source < 0 || ![-1, 1].includes(command.direction)) throw new Error('Choose a question and a direction.');
    const target = source + command.direction;
    if (target < 0 || target >= quiz.questions.length) throw new Error('This question is already at the edge of the bank.');
    [quiz.questions[source], quiz.questions[target]] = [quiz.questions[target], quiz.questions[source]];
  },
  'quiz.team.save': saveTeam,
  'quiz.team.delete': (quiz, command) => remove(quiz, 'teams', command.id),
  'quiz.start': (quiz, command, {now,id}) => {
    checkEditable(quiz);
    if (!quiz.questions.length) throw new Error('Add a question before starting a quiz.');
    const title = text(command.title ?? quiz.title, 'a quiz title', 80);
    const seconds = integer(command.seconds ?? quiz.seconds, 'seconds per question', 0, 600);
    if (command.visible !== undefined && typeof command.visible !== 'boolean') throw new Error('Choose whether to show the quiz on the local display.');
    if (command.viewerAnswers !== undefined && typeof command.viewerAnswers !== 'boolean') throw new Error('Choose whether to accept viewer answers.');
    const viewerAnswers = command.viewerAnswers === true;
    Object.assign(quiz, {title, seconds, viewerAnswers, visible: command.visible ?? false, game: {
      phase: 'question', index: 0, rounds: quiz.questions.length, timer: timer(seconds, now),
      teams: quiz.teams.map(team => ({...team, score: 0, answer: null})),
      ...(viewerAnswers ? {audience:audienceRound(id,quiz.questions[0])} : {}),
    }});
  },
  'quiz.visibility': (quiz, command) => {
    run(quiz);
    if (typeof command.visible !== 'boolean') throw new Error('Choose Show or Hide.');
    quiz.visible = command.visible;
  },
  'quiz.answer': (quiz, command, {now}) => {
    const game = run(quiz, 'question');
    if (game.timer && remainingMs(game.timer, now) <= 0) throw new Error('Time is up. Reveal the answer to continue.');
    const team = teamIn(game, command.teamId);
    const count = quiz.questions[game.index].options.length;
    team.answer = command.choice === null ? null : integer(command.choice, 'an answer', 0, count - 1);
  },
  'quiz.viewer-answer': (quiz,command,{now}) => {
    const game = run(quiz,'question');
    const audience = game.audience;
    if (!audience || audience.id !== command.round || game.timer && remainingMs(game.timer,now) <= 0) {
      throw new Error('This question is closed to viewer answers.');
    }
    if (typeof command.viewer !== 'string' || !/^[a-f0-9]{64}$/u.test(command.viewer) ||
        audience.voters.length >= audienceLimit || audience.voters.includes(command.viewer)) {
      throw new Error('This viewer answer is already recorded or the round has reached its limit.');
    }
    const choice = integer(command.choice,'an answer',0,audience.counts.length - 1);
    audience.voters.push(command.viewer);
    audience.counts[choice]++;
  },
  'quiz.timer': (quiz, command, {now}) => {
    const game = run(quiz, 'question');
    if (!game.timer || remainingMs(game.timer, now) <= 0) throw new Error('There is no active round timer.');
    if (command.operation === 'pause' && game.timer.endsAt !== null) {
      game.timer = {endsAt: null, pausedMs: remainingMs(game.timer, now)};
    } else if (command.operation === 'resume' && game.timer.endsAt === null) {
      game.timer = {endsAt: now + game.timer.pausedMs, pausedMs: null};
    } else throw new Error('Choose the current timer control.');
  },
  'quiz.reveal': quiz => {
    const game = run(quiz, 'question');
    const question = quiz.questions[game.index];
    for (const team of game.teams) if (team.answer === question.correct) team.score = Math.min(scoreLimit, team.score + question.points);
    game.phase = 'reveal';
    game.timer = null;
    if (game.audience) game.audience.voters = [];
  },
  'quiz.score': (quiz, command) => {
    const game = run(quiz);
    if (game.phase === 'question') throw new Error('Reveal the answer before adjusting scores.');
    const team = teamIn(game, command.teamId);
    team.score = Math.min(scoreLimit, Math.max(0, team.score + integer(command.delta, 'a score adjustment', -20, 20)));
  },
  'quiz.next': (quiz, _command, {now,id}) => {
    const game = run(quiz, 'reveal');
    if (game.index + 1 === quiz.questions.length) {
      game.phase = 'finished';
      return;
    }
    game.index++;
    game.phase = 'question';
    game.timer = timer(quiz.seconds, now);
    if (quiz.viewerAnswers) game.audience = audienceRound(id,quiz.questions[game.index]);
    for (const team of game.teams) team.answer = null;
  },
  'quiz.stop': quiz => {
    const game = run(quiz);
    game.phase = 'finished';
    game.timer = null;
    if (game.audience) game.audience.voters = [];
  },
};

export function applyQuiz(room, command, context) {
  if (!command || !Object.hasOwn(commands, command.type)) return false;
  const quiz = room.quiz ?? initialQuiz();
  commands[command.type](quiz, command, context);
  room.quiz = quiz;
  return true;
}

export function projectQuiz(quiz, clock = Date.now()) {
  if (!quiz?.visible || !quiz.game) return null;
  const {game} = quiz;
  const output = {title: quiz.title, phase: game.phase, round: game.index + 1, rounds: game.rounds ?? quiz.questions.length,
    scores: game.teams.map(({name, score}) => ({name, score})).sort((left, right) => right.score - left.score)};
  if (game.phase !== 'finished') {
    const {prompt, label, options, correct, points} = quiz.questions[game.index];
    output.question = {prompt, label, options: [...options], points, ...(game.phase === 'reveal' ? {correct} : {})};
  }
  if (game.timer) output.timer = {remaining: Math.ceil(remainingMs(game.timer, clock) / 1000), endsAt: game.timer.endsAt};
  if (game.audience && game.phase !== 'finished') output.audience = {
    total:game.audience.counts.reduce((total,count) => total + count,0),
    ...(game.phase === 'reveal' ? {counts:[...game.audience.counts]} : {}),
  };
  return output;
}
