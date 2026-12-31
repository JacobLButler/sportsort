// Chooses categories and players. Pure functions: no files, network or clock.
import { LEAGUES, allCategories } from './leagues.mjs';

export const RULES = {
  players: 6,
  /** Seasons without a game before a player counts as retired, so totals can't change. */
  retiredSeasons: 2,
  /** Each value is this much smaller than the one above it. */
  minGap: 0.1,
  maxGap: 0.4,
  /** Smallest difference between neighbours. Single-source stats can be off by one or two. */
  minStep: { checked: 2, unchecked: 3 },
  categoryDays: 60,
  templateDays: 5,
  playerDays: 14,
};

const SAMPLES = 20000;
const SHORTLIST = 60;
const TEAM_WEIGHT = 2;

const sum = (stats, columns) => columns.reduce((total, c) => total + (stats?.[c] ?? 0), 0);
const dayNumber = (day) => Math.round(Date.parse(day) / 86_400_000);

export function daysBetween(a, b) {
  return Math.abs(dayNumber(a) - dayNumber(b));
}

export function addDays(day, n) {
  return new Date(Date.parse(day) + n * 86_400_000).toISOString().slice(0, 10);
}

/** Players who can appear in a category, with their value. */
export function candidates(data, category) {
  return data.players
    .filter(
      (p) =>
        (!category.positions || category.positions.includes(p.group)) &&
        p.known &&
        p.wholeCareer &&
        p.last <= data.latestSeason - RULES.retiredSeasons &&
        // For things counted game by game, the sources must agree on the stat they're counted from.
        (!category.basis || p.stats[category.basis] === p.check[category.basis]) &&
        // Both sources must agree on the career total.
        (!category.check ||
          (p.check !== null && sum(p.stats, category.columns) === sum(p.check, category.check))),
    )
    .map((player) => ({
      player,
      value: sum(category.opponent ? player.against[category.opponent] : player.stats, category.columns),
    }))
    .filter(({ value }) => value >= category.min);
}

/** Entries, highest first, are fair if gaps are right and career length isn't a giveaway. */
export function isFair(entries, minStep = RULES.minStep.checked) {
  for (let i = 1; i < entries.length; i++) {
    const [above, below] = [entries[i - 1].value, entries[i].value];
    const gap = (above - below) / above;
    if (gap < RULES.minGap || gap > RULES.maxGap || above - below < minStep) return false;
  }
  return !entries.every((e, i) => i === 0 || entries[i - 1].player.games >= e.player.games);
}

/** Picks a fair group, leaning towards the best-known players. Null if none is found. */
export function pickPlayers(pool, random, minStep = RULES.minStep.checked) {
  if (pool.length < RULES.players) return null;
  let best = null;
  let bestFame = -1;
  let found = 0;
  for (let n = 0; n < SAMPLES && found < SHORTLIST; n++) {
    const chosen = new Set();
    while (chosen.size < RULES.players) chosen.add(pool[Math.floor(random() * pool.length)]);
    const group = [...chosen].sort((a, b) => b.value - a.value);
    if (!isFair(group, minStep)) continue;
    if (new Set(group.map((e) => e.player.name)).size < RULES.players) continue;
    found++;
    const fame = group.reduce((total, e) => total + e.player.fame, 0);
    if (fame > bestFame) [best, bestFame] = [group, fame];
  }
  return best;
}

/** What an earlier puzzle used. Read from its id, so published puzzles need no extra fields. */
export function describe(puzzle, categories = allCategories()) {
  const category = categories.find((c) => puzzle.id === `${puzzle.date}-${c.key}`);
  return { date: puzzle.date, category, names: puzzle.players.map((p) => p.name) };
}

/**
 * Makes the puzzle for one date. `data` holds each league's totals by key, `existing` is every
 * other puzzle, before or after it, and `rejected` lists puzzle ids not to offer again.
 * `checkedOnly` leaves out stats that only one source has.
 */
export function makePuzzle(data, date, existing, rejected = [], { checkedOnly = false } = {}) {
  const categories = allCategories();
  const history = existing.map((p) => describe(p, categories)).filter((h) => h.category);
  const within = (days) => history.filter((h) => daysBetween(h.date, date) < days);

  const usedCategories = new Set(within(RULES.categoryDays).map((h) => h.category.key));
  const usedTemplates = new Set(within(RULES.templateDays).map((h) => h.category.template));
  const usedPlayers = new Set(within(RULES.playerDays).flatMap((h) => h.names));

  // Leagues take turns, and each alternates familiar and odd. Working from the calendar means
  // replacing one puzzle never breaks the pattern. These are preferences: if nothing fits,
  // the other kind is used, then the other league.
  const day = dayNumber(date);
  const league = LEAGUES[day % LEAGUES.length];
  const kind = Math.floor(day / LEAGUES.length) % 2 ? 'odd' : 'familiar';

  const random = seededRandom(`${date}/${rejected.length}`);
  const open = categories.filter(
    (c) =>
      !usedCategories.has(c.key) &&
      !usedTemplates.has(c.template) &&
      (!checkedOnly || c.check || c.counted) &&
      !rejected.includes(`${date}-${c.key}`),
  );
  // A weighted shuffle of templates. Ones with a version per team come up more often, so the
  // one-off categories last until they can be used again, but not 30 times as often.
  const sizes = new Map();
  for (const c of open) sizes.set(c.template, (sizes.get(c.template) ?? 0) + 1);
  const order = new Map(
    [...sizes].map(([template, size]) => [template, -Math.log(1 - random()) / Math.min(size, TEAM_WEIGHT)]),
  );
  const queue = shuffle(open, random).sort(
    (a, b) =>
      (a.league !== league) - (b.league !== league) ||
      (a.kind !== kind) - (b.kind !== kind) ||
      order.get(a.template) - order.get(b.template),
  );

  for (const category of queue) {
    const leagueData = data[category.league.key];
    const pool = candidates(leagueData, category).filter(({ player }) => !usedPlayers.has(player.name));
    const solid = category.check || category.counted;
    const group = pickPlayers(pool, random, RULES.minStep[solid ? 'checked' : 'unchecked']);
    if (group) return toPuzzle(leagueData, date, category, group);
  }
  throw new Error(`No puzzle fits ${date}. Add templates or relax RULES in scripts/drafts/generate.mjs.`);
}

function toPuzzle(data, date, category, group) {
  const { league } = category;
  return {
    id: `${date}-${category.key}`,
    date,
    sport: league.sport,
    stat: category.label,
    asOf: data.fetched,
    source: league.source,
    sourceName: league.sourceName,
    ...(league.credit && { credit: league.credit }),
    // Alphabetical, so the file doesn't give the order away at a glance.
    players: group
      .map(({ player, value }) => ({ name: player.name, context: contextLine(player, league), value }))
      .sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/** For example "QB, Patriots, 2000–2022". Uses the team they played most games for. */
export function contextLine(player, league) {
  const [team] = Object.entries(player.teams).sort((a, b) => b[1] - a[1])[0];
  return `${player.position}, ${league.teams[team]}, ${league.years(player)}`;
}

function shuffle(items, random) {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

function seededRandom(seed) {
  let state = 0x811c9dc5;
  for (const c of seed) state = Math.imul(state ^ c.charCodeAt(0), 0x01000193);
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
