import test from 'node:test';
import assert from 'node:assert/strict';
import { editorialPath } from './lib/career-urls.mjs';

// Career pages link employee stories and news from their jobs sections; a story titled "The art of test automation" is not a vacancy.
test('stories, blogs and news are not vacancies', () => {
  for (const u of ['https://www.cegeka.com/en/be/jobs/our-stories/the-art-of-test-automation-kevin-boutsen', 'https://x.com/careers/blog/qa-at-x', 'https://x.com/news/2026/qa-team', 'https://x.com/jobs/customer-stories/test'])
    assert.ok(editorialPath.test(new URL(u).pathname), u);
  for (const u of ['https://x.com/jobs/qa-engineer-12345', 'https://x.com/careers/news-editor', 'https://x.com/vacancies/senior-tester'])
    assert.ok(!editorialPath.test(new URL(u).pathname), u);
});
