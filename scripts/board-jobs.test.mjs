import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedJobs, mergeBoardJobs, uniqueVacancies } from './lib/board-jobs.mjs';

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
  const lastChecked = new Date().toISOString();
  const board = { id: 'ergodotisi-a', company: 'KairosTek', title: 'QA Analyst', lastChecked };
  const boardCopy = { id: 'ergodotisi-b', company: 'Libertex Europe', title: 'System Quality Assurance Tester', lastChecked };
  const ownCard = { id: 'career-libertex', company: 'Libertex Europe', title: 'QA Engineer', lastChecked };
  const previous = [board, boardCopy, ownCard];
  // The board's cards carry the employers' names, not "ergodotisi.com".
  assert.deepEqual(cachedJobs({ type: 'ergodotisi', company: 'ergodotisi.com' }, previous), [board, boardCopy]);
  // An employer's failed page must not bring back the board's copy of its ad.
  assert.deepEqual(cachedJobs({ type: 'career', company: 'libertex europe' }, previous), [ownCard]);
});

test('a card nobody could confirm for 30 days is dropped, not kept forever', () => {
  const card = (id, lastChecked) => ({ id, company: 'Global Payments', title: 'QA Engineer', lastChecked });
  const previous = [card('confirmed', '2026-12-26T12:00:00.000Z'), card('silent', '2026-11-15T12:00:00.000Z'), card('undated')];
  assert.deepEqual(cachedJobs({ type: 'workday', company: 'Global Payments' }, previous, Date.parse('2026-12-28T00:00:00Z')).map(j => j.id), ['confirmed']);
});

test('one vacancy link stays one card, even when two tracked companies share the board', () => {
  const job = (company, url, title = 'QA Engineer') => ({ company, url, title, location: 'Riga' });
  const cards = uniqueVacancies([
    job('SEB Lietuvoje', 'https://jobs.lever.co/seb/1'),
    job('SEB Latvija', 'https://jobs.lever.co/seb/1'),
    job('SEB Latvija', 'https://jobs.lever.co/seb/2'),
    job('Acme', undefined, 'QA Lead'),
    job('Acme', undefined, 'QA Engineer')
  ]);
  assert.deepEqual(cards.map(j => [j.company, j.url ?? j.title]), [['SEB Lietuvoje', 'https://jobs.lever.co/seb/1'], ['SEB Latvija', 'https://jobs.lever.co/seb/2'], ['Acme', 'QA Lead'], ['Acme', 'QA Engineer']]);
  // An old name or acquired brand whose career link points at the parent's board gives the card to the company named in the link.
  const gev = 'https://gevernova.wd5.myworkdayjobs.com/job/Bucharest/QA_R1';
  assert.deepEqual(uniqueVacancies([job('GE Vernova', gev), job('Alstom Grid', gev)]).map(j => j.company), ['GE Vernova']);
  assert.deepEqual(uniqueVacancies([job('Protection Game', 'https://job-boards.greenhouse.io/veeamsoftware/jobs/1'), job('Veeam Software', 'https://job-boards.greenhouse.io/veeamsoftware/jobs/1')]).map(j => j.company), ['Veeam Software']);
});

test('one vacancy on every language version of a site stays one card', () => {
  const job = url => ({ company: 'TGW Logistics', title: 'System Test Manager', location: 'Germany', url });
  const cards = urls => uniqueVacancies(urls.map(job)).map(j => j.url);
  assert.deepEqual(cards(['https://www.tgw-group.com/en/jobs/1195/', 'https://www.tgw-group.com/uk/jobs/1195/', 'https://www.tgw-group.com/en-us/jobs/1195/', 'https://www.tgw-group.com/en/jobs/1196/']), ['https://www.tgw-group.com/en/jobs/1195/', 'https://www.tgw-group.com/en/jobs/1196/']);
  assert.deepEqual(cards(['https://bloom.dk/jobs/qa-423/', 'https://bloom.dk/en/jobs/qa-423/']), ['https://bloom.dk/jobs/qa-423/']);
});
