import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedJobs, mergeBoardJobs } from './lib/board-jobs.mjs';

const salary = { min: 52100, max: 66100, currency: 'EUR', period: 'year' };
const own = { id: 'career-https-libertex-com', company: 'Libertex Europe', title: 'System Quality Assurance Tester', url: 'https://libertex.com/', salary: null };

test('a vacancy on both the employer page and ergodotisi stays once, as the employer\'s, with the board salary', () => {
  const board = { id: 'ergodotisi-https-ergodotisi-com-x', company: 'libertex europe', title: 'System Quality Assurance Tester', url: 'https://ergodotisi.com/x', salary };
  assert.deepEqual(mergeBoardJobs([own, board]), [{ ...own, salary }]);
});

test('the employer\'s own salary wins and board-only vacancies stay', () => {
  const paid = { ...own, salary: { min: 1, max: 2, currency: 'EUR', period: 'month' } };
  const board = { id: 'ergodotisi-a', company: 'Libertex Europe', title: 'System Quality Assurance Tester', url: 'https://ergodotisi.com/a', salary };
  const onlyBoard = { id: 'ergodotisi-b', company: 'KairosTek', title: 'QA Analyst', url: 'https://career.kairostek.ai/b', salary };
  assert.deepEqual(mergeBoardJobs([paid, board, onlyBoard]), [paid, onlyBoard]);
});

test('a failed source keeps only its own cards from yesterday', () => {
  const board = { id: 'ergodotisi-a', company: 'KairosTek', title: 'QA Analyst' };
  const boardCopy = { id: 'ergodotisi-b', company: 'Libertex Europe', title: 'System Quality Assurance Tester' };
  const ownCard = { id: 'career-libertex', company: 'Libertex Europe', title: 'QA Engineer' };
  const previous = [board, boardCopy, ownCard];
  // The board's cards carry the employers' names, not "ergodotisi.com".
  assert.deepEqual(cachedJobs({ type: 'ergodotisi', company: 'ergodotisi.com' }, previous), [board, boardCopy]);
  // An employer's failed page must not bring back the board's copy of its ad.
  assert.deepEqual(cachedJobs({ type: 'career', company: 'libertex europe' }, previous), [ownCard]);
});
