import test from 'node:test';
import assert from 'node:assert/strict';
import { checkLinkedin, linkedinId, linkedinState } from './lib/linkedin-checks.mjs';

const vacancy = (id, publishedAt) => ({ id, publishedAt, url: `https://uk.linkedin.com/jobs/view/qa-at-acme-${id}` });
async function run(answers, checks = {}, options = {}) {
  const asked = [];
  const vacancies = Object.keys(answers).map((id, n) => vacancy(id, `2026-12-0${n + 1}`));
  const next = await checkLinkedin(vacancies, checks, { ask: async url => { asked.push(linkedinId(url)); return answers[linkedinId(url)]; }, go: () => true, gap: 0, refusedGap: 0, today: '2026-12-30', ...options });
  return { next, asked };
}

test('the vacancy number is read from any LinkedIn address', () => {
  assert.equal(linkedinId('https://www.linkedin.com/jobs/view/quality-assurance-engineer-at-trucordia-4507054457?position=1&refId=ZPp'), '4507054457');
  assert.equal(linkedinId('https://uk.linkedin.com/jobs/view/4504461209/'), '4504461209');
  assert.equal(linkedinId(undefined), '');
});

test('a LinkedIn page says whether the vacancy is open', () => {
  assert.equal(linkedinState('<h1 class="top-card-layout__title">QA Engineer</h1><button>Apply</button>'), 'open');
  assert.equal(linkedinState('<h1 class="top-card-layout__title">QA Engineer</h1><figcaption>No longer accepting applications</figcaption>'), 'closed');
  assert.equal(linkedinState('<h1>Sign in</h1>'), null); // a login wall says nothing
});

test('closed vacancies are remembered, open ones get the day of the check', async () => {
  const { next } = await run({ 1000001: 'closed', 1000002: 'open', 1000003: null });
  assert.deepEqual(next, { 1000001: 'closed', 1000002: '2026-12-30' });
});

test('the longest unchecked go first; closed ones and those checked today are not asked again', async () => {
  const { asked } = await run({ 1000001: 'open', 1000002: 'open', 1000003: 'open', 1000004: 'open' }, { 1000001: '2026-12-29', 1000002: 'closed', 1000004: '2026-12-30' });
  assert.deepEqual(asked, ['1000003', '1000001']);
});

test('when LinkedIn starts to answer "not found" to everything, no vacancy is closed by it', async () => {
  const { next } = await run({ 1000001: 'closed', 1000002: 'open', 1000003: 'closed', 1000004: 'closed' });
  assert.deepEqual(next, { 1000001: 'closed', 1000002: '2026-12-30' }); // no open one after the last two: asked again next time
});

test('ten refusals in a row or the end of the reading stop the check', async () => {
  const refused = Object.fromEntries(Array.from({ length: 15 }, (_, n) => [1000010 + n, null]));
  assert.equal((await run(refused)).asked.length, 10);
  let left = 2;
  assert.equal((await run({ 1000001: 'open', 1000002: 'open', 1000003: 'open' }, {}, { go: () => left-- > 0 })).asked.length, 2);
});
