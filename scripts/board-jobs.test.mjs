import test from 'node:test';
import assert from 'node:assert/strict';
import { cachedJobs, cardsOfOthers, mergeBoardJobs, newestOfSame, uniqueVacancies } from './lib/board-jobs.mjs';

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

test('a vacancy from Telegram gives way to the employer\'s own card with the same link, and survives a failure of Telegram only', () => {
  const lastChecked = new Date().toISOString();
  const fxpro = { id: 'gh-5084641101', company: 'FxPro', title: 'Senior QA Engineer', url: 'https://job-boards.eu.greenhouse.io/fxpro/jobs/5084641101', lastChecked };
  const copy = { id: 'telegram-fxpro', company: 'FxPro', title: 'Senior QA Engineer (Backend & Mobile Applications)', url: fxpro.url, lastChecked };
  const solant = { id: 'telegram-solant', company: 'Solant', title: 'Mobile QA Engineer', url: 'https://solant.hiringarea.com/jobs/mobile-qa-engineer', lastChecked };
  assert.deepEqual(mergeBoardJobs([copy, solant, fxpro]), [solant, fxpro]);
  assert.deepEqual(cachedJobs({ type: 'telegram', company: 'Telegram' }, [fxpro, copy, solant]), [copy, solant]);
  assert.deepEqual(cachedJobs({ type: 'ergodotisi', company: 'ergodotisi.com' }, [fxpro, copy, solant]), []);
  assert.deepEqual(cachedJobs({ type: 'greenhouse', company: 'FxPro' }, [fxpro, copy, solant]), [fxpro]);
});

test('a card nobody could confirm for 14 days is dropped, not kept forever', () => {
  const card = (id, lastChecked) => ({ id, company: 'Global Payments', title: 'QA Engineer', lastChecked });
  const previous = [card('confirmed', '2026-12-26T12:00:00.000Z'), card('silent', '2026-12-13T12:00:00.000Z'), card('undated')];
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

test('one vacancy posted several times in one city stays one card, the newest', () => {
  const job = (url, rest) => ({ company: 'ClickHouse', title: 'QA Engineer', location: 'EMEA', publishedAt: null, salary: null, url, ...rest });
  const urls = jobs => newestOfSame(jobs).map(j => j.url);
  assert.deepEqual(urls([job('old', { publishedAt: '2026-10-06T00:00:00.000Z' }), job('new', { title: 'QA engineer ', publishedAt: '2026-12-17T00:00:00.000Z' }), job('undated')]), ['new']);
  // Equally fresh: the one that states a salary, else the first.
  assert.deepEqual(urls([job('a'), job('paid', { salary }), job('b')]), ['paid']);
  assert.deepEqual(urls([job('a'), job('b')]), ['a']);
  // Another city, title or company is another vacancy.
  assert.deepEqual(urls([job('a'), job('b', { location: 'Berlin, Germany' }), job('c', { title: 'QA Lead' }), job('d', { company: 'Acme' })]), ['a', 'b', 'c', 'd']);
});

test('cards whose city is unknown are never taken for one vacancy', () => {
  for (const location of ['Remote, Global', 'Official QA search, Global', 'Not specified', '2 Locations']) {
    assert.equal(newestOfSame(['a', 'b'].map(url => ({ company: 'Inetum', title: 'QA', location, url }))).length, 2, location);
  }
  // QESTIT's cards for Austria, Germany and Switzerland all showed the company's own Stockholm.
  const qestit = ['at', 'de', 'ch'].map(url => ({ company: 'QESTIT', title: 'Test Engineer', location: 'Stockholm, Sweden', url }));
  assert.equal(newestOfSame(qestit, new Map([['qestit', 'Stockholm, Sweden']])).length, 3);
  assert.equal(newestOfSame(qestit, new Map([['qestit', 'Malmo, Sweden']])).length, 1);
});

test('a quick run of chosen companies leaves the cards of all others as they are', () => {
  const siemens = { id: 'career-1', company: 'Siemens' };
  const old = { id: 'career-2', company: 'RINA', lastChecked: '2020-01-01' };
  const board = { id: 'ergodotisi-3', company: 'Siemens' }; // the job board's own card, read from another source
  assert.deepEqual(cardsOfOthers([{ type: 'career', company: 'SIEMENS' }], [siemens, old, board]), [old, board]);
  assert.deepEqual(cardsOfOthers([{ type: 'ergodotisi', company: 'ergodotisi.com' }], [siemens, old, board]), [siemens, old]);
});
