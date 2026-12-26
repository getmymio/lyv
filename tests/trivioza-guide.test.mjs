import test from 'node:test';
import assert from 'node:assert/strict';
import { practiceTour } from '../public/trivioza/guide.js';

const example = {
  phase: 'intro', config: { format: 'millionaire', language: 'en', seconds: 45 },
  question: { id: 'demo', prompt: 'Which planet has rings?', options: ['Mercury', 'Saturn', 'Mars', 'Venus'] },
};

test('the short walkthrough condenses the clock, while timed practice uses the chosen duration', () => {
  const tour = practiceTour(example);
  assert.deepEqual(tour.steps.map(step => step.phase), ['intro', 'open', 'locked', 'reveal', 'scoreboard']);
  assert.ok(tour.steps.reduce((sum, step) => sum + step.duration, 0) <= 20000);
  assert.equal(practiceTour(example, true).steps[1].duration, 45000);
  assert.equal(example.config.seconds, 45);
});

test('seeking forward and back simulates a single guess and never leaks the answer early', () => {
  const tour = practiceTour(example);
  assert.equal(tour.frame(4,0).leaderboard[0].detail, 'Saturn');
  assert.equal(tour.frame(1, 2500).answered, 1);
  assert.equal(tour.frame(1, 0).answered, 0);
  assert.equal(tour.frame(0, 0).question.answer, undefined);
  assert.equal(tour.frame(2, 0).question.answer, undefined);
  assert.equal(tour.frame(3, 0).question.answer, 'Saturn');
  assert.equal(example.question.answer, undefined);
});

test('board rounds start with a clue, and no price means no fabricated score', () => {
  const board = practiceTour({ phase:'board', config:{format:'jeopardy'}, question:{}, board:[{category:'Worlds',cells:[{points:200}]}] });
  assert.equal(board.steps[0].phase, 'board');
  assert.equal(board.frame(1,0).question.points, 200);
  const price = practiceTour({ phase:'intro', config:{format:'price'}, question:{} });
  assert.equal(price.steps.length, 1);
  assert.equal(price.frame(0,0).answered, 0);
  assert.equal(price.frame(0,0).leaderboard.length, 0);
});
