import assert from 'node:assert/strict';
import { test } from 'node:test';
import { isRecentDay } from '../netlify/functions/visit.mjs';
import { countVisits } from './visits.mjs';

test('counts visitors per day, newest first', () => {
  assert.deepEqual(countVisits(['2027-01-01/new/a', '2027-01-02/returning/b', '2027-01-02/new/c']), [
    { day: '2027-01-02', visitors: 2, new: 1, returning: 1 },
    { day: '2027-01-01', visitors: 1, new: 1, returning: 0 },
  ]);
});

test('accepts today anywhere in the world, and nothing else', () => {
  const now = Date.parse('2027-01-10T11:00:00Z');
  for (const day of ['2027-01-09', '2027-01-10', '2027-01-11']) assert.ok(isRecentDay(day, now), day);
  for (const day of ['2027-01-07', '2027-01-13', 'x', '2027-13-45', null]) assert.ok(!isRecentDay(day, now), String(day));
});
