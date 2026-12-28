import { test } from 'node:test';
import assert from 'node:assert/strict';
import { publishedDate, postedWithin } from './lib/published-date.mjs';

test('publication dates from every source become ISO strings', () => {
  const now = Date.parse('2026-12-16T12:00:00Z');
  assert.equal(publishedDate('2026-12-14', now), '2026-12-14T00:00:00.000Z');
  assert.equal(publishedDate('Posted 6 Days Ago', now), '2026-12-10T12:00:00.000Z');
  assert.equal(publishedDate('Posted 30+ Days Ago', now), '2026-11-16T12:00:00.000Z');
  assert.equal(publishedDate('Posted Today', now), '2026-12-16T12:00:00.000Z');
  assert.equal(publishedDate('Posted Yesterday', now), '2026-12-15T12:00:00.000Z');
  assert.equal(publishedDate('20261214T215703', now), '2026-12-14T21:57:03.000Z');
  assert.equal(publishedDate({}, now), null);
  assert.equal(publishedDate('soon', now), null);
  // Luxoft states 1 January for roles already open: a day still to come is no publication date. Time zones may run a few hours ahead.
  assert.equal(publishedDate('2027-01-01 00:00:00', now), null);
  assert.equal(publishedDate('2026-12-17T02:00:00Z', now), '2026-12-17T02:00:00.000Z');
});

test('a LinkedIn role counts as open for 30 days after it was posted', () => {
  const now = Date.parse('2026-12-21T12:00:00Z');
  assert.equal(postedWithin('2026-12-18', 30, now), true);
  assert.equal(postedWithin('2026-11-21T12:00:00.000Z', 30, now), true);
  assert.equal(postedWithin('2026-11-20', 30, now), false);
  assert.equal(postedWithin('2026-08-08T00:00:00.000Z', 30, now), false);
  assert.equal(postedWithin('', 30, now), false);
  assert.equal(postedWithin(undefined, 30, now), false);
});
