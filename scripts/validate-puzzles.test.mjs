import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validatePuzzles } from './validate-puzzles.mjs';

function puzzle(changes = {}) {
  return {
    id: 'a',
    date: '2026-01-10',
    sport: 'Football',
    stat: 'Career red cards',
    asOf: '2026-01-01',
    source: 'https://stats.test/red-cards',
    players: [1, 2, 3, 4, 5, 6].map((n) => ({ name: `Player ${n}`, context: 'Fake', value: n })),
    ...changes,
  };
}
const check = (...puzzles) => validatePuzzles({ puzzles });
const errorsFor = (changes) => check(puzzle(changes)).errors;

test('accepts a valid puzzle', () => {
  assert.deepEqual(check(puzzle()), { errors: [], warnings: [] });
});

test('rejects ties', () => {
  const players = puzzle().players;
  players[4].value = players[0].value;
  assert.match(errorsFor({ players })[0], /tie: Player 1 and Player 5/);
});

test('rejects missing, malformed and placeholder sources', () => {
  assert.match(errorsFor({ source: undefined })[0], /missing "source"/);
  assert.match(errorsFor({ source: ' ' })[0], /missing "source"/);
  assert.match(errorsFor({ source: 'a book' })[0], /http/);
  assert.match(errorsFor({ source: 'https://example.com/x' })[0], /placeholder/);
  assert.deepEqual(errorsFor({ source: 'https://example.com/x', sample: true }), []);
});

test('rejects duplicate dates and ids', () => {
  assert.match(check(puzzle(), puzzle({ id: 'b' })).errors[0], /duplicate date/);
  assert.match(check(puzzle(), puzzle({ date: '2026-01-11' })).errors[0], /duplicate id/);
});

test('rejects any player count other than six', () => {
  const { players } = puzzle();
  assert.match(errorsFor({ players: players.slice(1) })[0], /has 5/);
  const extra = { name: 'Player 7', context: 'Fake', value: 7 };
  assert.match(errorsFor({ players: [...players, extra] })[0], /has 7/);
});

test('rejects impossible dates, repeated names and text values', () => {
  assert.match(errorsFor({ date: '2026-02-30' })[0], /real date/);
  const repeated = puzzle().players;
  repeated[1].name = repeated[0].name;
  assert.match(errorsFor({ players: repeated })[0], /listed twice/);
  const text = puzzle().players;
  text[0].value = '12';
  assert.match(errorsFor({ players: text })[0], /numeric/);
});

test('warns about gaps between dates', () => {
  const { errors, warnings } = check(puzzle(), puzzle({ id: 'b', date: '2026-01-12' }));
  assert.deepEqual(errors, []);
  assert.equal(warnings.length, 1);
});
