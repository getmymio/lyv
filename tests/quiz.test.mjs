import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyQuiz, initialQuiz, projectQuiz, viewerQuizCommand} from '../src/quiz.mjs';
import {quizFormCommand, renderQuiz, renderQuizOutput} from '../public/quiz.js';

function desk() {
  const room = {};
  let now = 10_000, number = 0;
  const id = () => `quiz-${++number}`;
  return {room, clock: () => now, advance: milliseconds => { now += milliseconds; },
    send: (type, data = {}) => applyQuiz(room, {type, ...data}, {now, id}),
    output: () => projectQuiz(room.quiz, now)};
}

function addQuestion(desk, prompt, options = ['Yes', 'No'], correct = 0, points = 1) {
  desk.send('quiz.question.save', {prompt, options, correct, points});
}

test('an older workspace starts empty and can explicitly add an example quiz', () => {
  const setup = desk();
  assert.equal(setup.send('audience.submit'), false);
  assert.equal(setup.send('quiz.unknown'), false);
  assert.equal(setup.room.quiz, undefined);
  assert.deepEqual(initialQuiz().questions, []);
  assert.equal(setup.output(), null);
  assert.equal(setup.send('quiz.example'), true);
  assert.equal(setup.room.quiz.questions.length, 3);
  assert.equal(setup.room.quiz.teams.length, 2);
  assert.throws(() => setup.send('quiz.example'), /empty bank/u);
});

test('only the active question is public and revealing scores each answer once', () => {
  const setup = desk();
  addQuestion(setup, 'The first question', ['One','Two','Three'], 1, 2);
  addQuestion(setup, 'Private next question', ['New','Next'], 0);
  setup.send('quiz.team.save', {name: 'Amber'});
  setup.send('quiz.team.save', {name: 'Pine'});
  const [amber,pine] = setup.room.quiz.teams;
  setup.send('quiz.start', {title: 'Quiz desk', seconds: 0});
  assert.equal(setup.output(), null);
  setup.send('quiz.visibility', {visible: true});
  assert.equal(setup.output().timer, undefined);
  assert.equal(Object.hasOwn(setup.output().question, 'correct'), false);
  assert.doesNotMatch(JSON.stringify(setup.output()), /Private next question/u);
  setup.send('quiz.answer',{teamId:amber.id,choice:1});
  setup.send('quiz.answer',{teamId:pine.id,choice:0});
  assert.deepEqual(setup.output().scores, [{name:'Amber',score:0},{name:'Pine',score:0}]);
  assert.doesNotMatch(JSON.stringify(setup.output()), /"answer"/u);
  assert.throws(() => setup.send('quiz.next'), /Reveal/u);
  assert.throws(() => addQuestion(setup, 'Do not edit active game'), /Finish/u);
  setup.send('quiz.reveal');
  assert.equal(setup.output().question.correct,1);
  assert.deepEqual(setup.output().scores, [{name:'Amber',score:2},{name:'Pine',score:0}]);
  assert.throws(() => setup.send('quiz.reveal'), /Open a quiz question/u);
  setup.send('quiz.score',{teamId:pine.id,delta:1});
  setup.send('quiz.next');
  assert.equal(setup.output().question.prompt, 'Private next question');
  assert.equal(Object.hasOwn(setup.output().question, 'correct'), false);
  assert.ok(setup.room.quiz.game.teams.every(team => team.answer === null));
  setup.send('quiz.reveal');
  setup.send('quiz.next');
  assert.equal(setup.output().phase,'finished');
  assert.equal(setup.output().question,undefined);
  assert.equal(setup.output().rounds,2);
  addQuestion(setup, 'Saved for next time');
  assert.equal(setup.output().rounds,2);
});

test('a paused timer resumes from the same deadline offset and locks late answers', () => {
  const setup = desk();
  addQuestion(setup, 'Timed round');
  setup.send('quiz.team.save', {name: 'Timer team'});
  const [team] = setup.room.quiz.teams;
  setup.send('quiz.start', {seconds: 5, visible: true});
  setup.advance(2_250);
  setup.send('quiz.timer',{operation:'pause'});
  assert.deepEqual(setup.output().timer,{remaining:3,endsAt:null});
  setup.advance(50_000);
  assert.equal(setup.output().timer.remaining,3);
  setup.send('quiz.timer',{operation:'resume'});
  assert.equal(setup.output().timer.endsAt,setup.clock()+2750);
  setup.advance(2750);
  assert.equal(setup.output().timer.remaining,0);
  assert.throws(() => setup.send('quiz.answer',{teamId:team.id,choice:0}), /Time is up/u);
  setup.send('quiz.reveal');
  assert.equal(setup.output().timer,undefined);
});

test('chat answers are opt-in, deduplicated, timed and exposed only as totals', () => {
  const setup = desk();
  addQuestion(setup,'Question one');
  addQuestion(setup,'Question two');
  const viewer = (text,viewerId='twitch:private-user') => viewerQuizCommand(setup.room.quiz,{text,viewerId,now:setup.clock()});
  setup.send('quiz.start',{seconds:5,visible:true});
  assert.equal(viewer('!answer A'),null);
  setup.send('quiz.stop');
  setup.send('quiz.start',{seconds:5,visible:true,viewerAnswers:true});
  assert.equal(viewer('!answer C'),null);
  assert.equal(viewer('My answer is B'),null);
  const first = viewer('!ANSWER B');
  assert.ok(first);
  assert.doesNotMatch(JSON.stringify(first),/private-user/u);
  setup.send(first.type,first);
  assert.equal(viewer('!answer A'),null);
  assert.throws(() => setup.send(first.type,first),/already recorded/u);
  assert.deepEqual(setup.output().audience,{total:1});
  setup.advance(5_000);
  assert.equal(viewer('!answer A','youtube:second-user'),null);
  setup.send('quiz.reveal');
  assert.deepEqual(setup.output().audience,{total:1,counts:[0,1]});
  assert.deepEqual(setup.room.quiz.game.audience.voters,[]);
  setup.send('quiz.next');
  assert.notEqual(viewer('!answer A').round,first.round);
  assert.throws(() => setup.send(first.type,first),/closed/u);
});

test('the bank validates options and can reorder or remove drafts', () => {
  const setup = desk();
  assert.throws(() => addQuestion(setup, 'Duplicate', ['Yes','Ｙｅｓ']), /different/u);
  assert.throws(() => addQuestion(setup, 'One answer', ['Only']), /two to five/u);
  assert.throws(() => addQuestion(setup, 'Wrong index', ['Yes','No'], 2), /correct option/u);
  assert.equal(setup.room.quiz,undefined);
  addQuestion(setup, 'Original first');
  addQuestion(setup, 'Original second');
  const [one, two] = setup.room.quiz.questions;
  setup.send('quiz.question.move',{id:two.id,direction:-1});
  assert.equal(setup.room.quiz.questions[0].id,two.id);
  setup.send('quiz.question.delete',{id:one.id});
  assert.equal(setup.room.quiz.questions.length,1);
});

test('the browser parsers retain the chosen answer and the display escapes authored text', () => {
  const values = {prompt:'<img src=x>',label:'<round>',option0:'First',option1:'Second',option2:'',option3:'Fourth',correct:'3',points:'3'};
  const command = quizFormCommand('quiz-question:', values);
  assert.deepEqual(command.options,['First','Second','Fourth']);
  assert.equal(command.correct,2);
  const setup = desk();
  assert.equal(applyQuiz(setup.room, command, {now:10_000,id:()=> 'question-key'}),true);
  assert.match(renderQuiz({room:setup.room}),/Add a question/u);
  setup.send('quiz.start',{seconds:0,visible:true});
  const display = renderQuizOutput(setup.output());
  assert.doesNotMatch(display,/<img|Correct/u);
  assert.match(display,/&lt;img src=x&gt;/u);
  setup.send('quiz.reveal');
  assert.match(renderQuizOutput(setup.output()),/Correct/u);
  assert.equal(quizFormCommand('unrelated',{value:'test'}),null);
});
