import test from 'node:test';
import assert from 'node:assert/strict';
import { paced } from './lib/pace.mjs';

test('paced turns start one gap apart, however many callers ask at once', async () => {
  const turn = paced(50);
  const started = [];
  await Promise.all([1, 2, 3].map(async () => { await turn(); started.push(Date.now()); }));
  assert.equal(started.length, 3);
  assert.ok(started[1] - started[0] >= 45 && started[2] - started[1] >= 45, `gaps: ${started[1] - started[0]}, ${started[2] - started[1]}`);
});
