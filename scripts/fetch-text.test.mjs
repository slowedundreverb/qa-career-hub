import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { fetchText } from './update-jobs.mjs';

// Counts the requests a site gets when it answers 429 with these headers.
async function requestsFor(headers) {
  let requests = 0;
  const server = createServer((_, response) => { requests++; response.writeHead(429, headers).end(); });
  await new Promise(ready => server.listen(0, '127.0.0.1', ready));
  const error = await fetchText(`http://127.0.0.1:${server.address().port}/`).catch(e => e);
  server.close();
  return { requests, message: error.message, retryable: error.retryable };
}

test('a bot check is a refusal: no second request, a reason in the log, yesterday\'s cards kept', async () => {
  // retryable must not be false: boardJobs would then read the source as gone and drop its cards.
  assert.deepEqual(await requestsFor({ 'cf-mitigated': 'challenge' }), { requests: 1, message: '429 bot check', retryable: undefined });
});

test('a plain 429 is still tried once more', async () => {
  assert.equal((await requestsFor({})).requests, 2);
});
