import assert from 'node:assert/strict';
import { test } from 'node:test';
import { validatePuzzles } from '../validate-puzzles.mjs';
import { parseCsv } from './data.mjs';
import { RULES, addDays, candidates, contextLine, daysBetween, describe, isFair, makePuzzle } from './generate.mjs';
import { LEAGUES, allCategories } from './leagues.mjs';
import { addEspnSeason, addSeason as addNbaSeason, gameStats, nba, teamCode, usualPosition } from './nba.mjs';
import { addSeason as addNflSeason, nfl } from './nfl.mjs';

const player = (changes = {}) => ({
  name: 'Test Player', position: 'QB', group: 'QB', wholeCareer: true, known: true, fame: 4,
  first: 2005, last: 2015, games: 150, teams: { DAL: 20, NE: 130 }, against: {},
  stats: { passing_tds: 100 }, check: { pass_tds: 100 }, ...changes,
});
const passTds = allCategories().find((c) => c.key === 'nfl-pass-tds');
const accepted = (changes) =>
  candidates({ latestSeason: 2026, players: [player(changes)] }, passTds).length === 1;

/** Made-up leagues big enough to fill months of puzzles. */
function fakeData() {
  return Object.fromEntries(
    LEAGUES.map((league) => {
      const groups = [...new Set(league.templates.flatMap((t) => t.positions ?? ['F']))];
      const smallest = {};
      const checkFor = {};
      for (const t of league.templates) {
        t.columns.forEach((c, i) => {
          smallest[c] = Math.max(smallest[c] ?? 0, t.min);
          if (t.check) checkFor[t.check[i]] = c;
        });
      }
      const players = groups.flatMap((group, g) =>
        Array.from({ length: 60 }, (_, i) => {
          const stats = Object.fromEntries(
            Object.entries(smallest).map(([c, min], k) => [
              c,
              Math.round(min * (1 + ((i * 7 + k * 11 + g) % 60) / 6)),
            ]),
          );
          return player({
            name: `${league.name} ${group} ${i}`, position: group, group, stats,
            games: 80 + ((i * 13) % 97),
            teams: { [league.opponents[0]]: 1 },
            against: Object.fromEntries(league.opponents.map((t) => [t, stats])),
            check: Object.fromEntries(Object.entries(checkFor).map(([d, c]) => [d, stats[c]])),
          });
        }),
      );
      return [league.key, { fetched: '2026-12-28', latestSeason: 2026, players }];
    }),
  );
}

test('only uses well-known, retired players whose totals match', () => {
  assert.ok(accepted());
  assert.ok(!accepted({ check: { pass_tds: 101 } }), 'sources disagree');
  assert.ok(!accepted({ check: null }), 'no second source');
  assert.ok(!accepted({ wholeCareer: false }), 'career starts before the data');
  assert.ok(!accepted({ last: 2025 }), 'may still be playing');
  assert.ok(!accepted({ known: false }), 'not well known');
});

test('judges whether a group is fair', () => {
  const group = (values, games = [100, 150, 90, 120, 110, 95]) =>
    values.map((value, i) => ({ value, player: { games: games[i] } }));
  assert.ok(isFair(group([100, 80, 60, 45, 35, 25])));
  assert.ok(!isFair(group([100, 95, 60, 45, 35, 25])), 'too close');
  assert.ok(!isFair(group([100, 50, 40, 30, 20, 15])), 'too far apart');
  assert.ok(!isFair(group([9, 7, 5, 4, 3, 2])), 'differences of one');
  assert.ok(!isFair(group([100, 80, 60, 45, 35, 25], [6, 5, 4, 3, 2, 1])), 'career length gives it away');
});

test('follows the variety rules over 90 days, with leagues taking turns', () => {
  const data = fakeData();
  const puzzles = [];
  for (let i = 0; i < 90; i++) puzzles.push(makePuzzle(data, addDays('2027-01-01', i), puzzles));
  assert.deepEqual(validatePuzzles({ puzzles }), { errors: [], warnings: [] });

  const history = puzzles.map((p) => describe(p));
  for (const [i, a] of history.entries()) {
    if (i) assert.notEqual(a.category.league, history[i - 1].category.league);
    if (i > 1) assert.notEqual(a.category.kind, history[i - 2].category.kind);
    for (const b of history.slice(0, i)) {
      const days = daysBetween(a.date, b.date);
      if (days < RULES.categoryDays) assert.notEqual(a.category.key, b.category.key);
      if (days < RULES.templateDays) assert.notEqual(a.category.template, b.category.template);
      if (days < RULES.playerDays) assert.ok(!a.names.some((n) => b.names.includes(n)));
    }
  }
});

test('gives the same puzzle again, but not after it is rejected', () => {
  const data = fakeData();
  const first = makePuzzle(data, '2027-01-01', []);
  assert.deepEqual(makePuzzle(data, '2027-01-01', []), first);
  assert.notEqual(makePuzzle(data, '2027-01-01', [], [first.id]).id, first.id);
});

test('describes a player by the team they played most for', () => {
  assert.equal(contextLine(player(), nfl), 'QB, Patriots, 2005–2015');
  const guard = player({ position: 'G', teams: { LAL: 9 }, first: 1997, last: 2016 });
  assert.equal(contextLine(guard, nba), 'G, Lakers, 1996–2016');
});

test('NFL: adds up regular-season weeks, in total and by opponent', () => {
  const csv = [
    'player_id,season_type,team,opponent_team,note,passing_tds',
    '1,REG,NE,NYJ,"a, ""b""",3',
    '1,REG,NE,BUF,,2',
    '1,POST,NE,NYJ,,4',
  ].join('\n');
  const totals = {};
  addNflSeason(totals, csv, 2007, ['passing_tds']);
  addNflSeason(totals, csv, 2008, ['passing_tds']);
  assert.equal(totals[1].stats.passing_tds, 10);
  assert.equal(totals[1].against.NYJ.passing_tds, 6);
  assert.deepEqual([totals[1].first, totals[1].last, totals[1].games], [2007, 2008, 4]);
  assert.throws(() => parseCsv(csv, ['gone']), /no longer has a "gone" column/);
});

test('NBA: counts single-game feats', () => {
  const big = gameStats({ pts: '41', reb: '10', ast: '10', stl: '2', blk: '0', pf: '6', fga: '30', fgm: '14', fta: '12', ftm: '9' });
  assert.deepEqual(
    [big.games40Points, big.tripleDoubles, big.doubleDoubles, big.fouledOut, big.missedShots, big.missedFreeThrows, big.scoreless],
    [1, 1, 1, 1, 16, 3, 0],
  );
  assert.equal(gameStats({ pts: '0' }).scoreless, 1);
});

test('NBA: skips the playoffs and finds the opponent at home and away', () => {
  const header = 'player_id,player_name,team_abbreviation,matchup,season_type,pts,reb,oreb,ast,stl,blk,tov,pf,fgm,fga,fg3m,fg3a,ftm,fta';
  const row = (matchup, type, pts) => `1,A,NJN,${matchup},${type},${pts}${',0'.repeat(13)}`;
  const totals = {};
  const csv = [header, row('NJN vs. SEA', 'regular-season', 20), row('NJN @ MIA', 'regular-season', 5), row('NJN @ MIA', 'playoffs', 50)];
  addNbaSeason(totals, {}, csv.join('\n'), 2003);
  assert.equal(totals[1].stats.points, 25);
  assert.equal(totals[1].against.MIA.points, 5);
  assert.deepEqual(totals[1].teams, { BKN: 2 });
  assert.equal(teamCode('CHA', 2010), 'BOB');
  assert.equal(teamCode('CHA', 2016), 'CHA');
});

test('NBA: reads ESPN totals in both formats', () => {
  const espn = {};
  addEspnSeason(
    espn,
    [
      'athlete_id,stat_name,display_value',
      '7,points,"1,204"',
      '7,freeThrowsMade-freeThrowsAttempted,300-400',
      '7,freeThrowsMade,20',
    ].join('\n'),
    2010,
  );
  assert.deepEqual(espn[7].stats, { points: 1204, freeThrows: 320, fta: 400 });
  assert.equal(usualPosition({ F: 2, 'G-F': 3, G: 9 }), 'G');
});
