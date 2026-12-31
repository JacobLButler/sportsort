// NFL categories and data, from nflverse.
import { addGame, downloadAll, parseCsv, range } from './data.mjs';

const RELEASES = 'https://github.com/nflverse/nflverse-data/releases/download';
const FIRST_SEASON = 1999;

// Add a row to add a category; nothing else needs to change.
//
// key        used in puzzle ids and to avoid repeats, so don't rename it once published
// label      shown to players. {team} is filled in once per team, making 32 categories
// kind       'familiar' or 'odd'; the generator alternates between them
// positions  position groups from the nflverse player list
// columns    weekly stat columns that are added together
// check      matching columns in the draft file (compiled separately). Players whose career
//            totals differ between the two are skipped. Without it, puzzles are flagged for review.
//            Always use one for yards, which are often a few yards out in the weekly data
// min        smallest value worth asking about
const QB = ['QB'];
const RB = ['RB'];
const WR = ['WR'];
const TE = ['TE'];
const DB = ['DB'];
const FRONT = ['DL', 'LB'];
const K = ['K'];

const TEMPLATES = [
  // Familiar career totals
  { key: 'pass-yards', label: 'Career passing yards', kind: 'familiar', positions: QB, columns: ['passing_yards'], check: ['pass_yards'], min: 10000 },
  { key: 'pass-tds', label: 'Career touchdown passes', kind: 'familiar', positions: QB, columns: ['passing_tds'], check: ['pass_tds'], min: 60 },
  { key: 'pass-ints', label: 'Career interceptions thrown', kind: 'familiar', positions: QB, columns: ['passing_interceptions'], check: ['pass_ints'], min: 50 },
  { key: 'rush-yards', label: 'Career rushing yards', kind: 'familiar', positions: RB, columns: ['rushing_yards'], check: ['rush_yards'], min: 3000 },
  { key: 'rush-tds', label: 'Career rushing touchdowns', kind: 'familiar', positions: RB, columns: ['rushing_tds'], check: ['rush_tds'], min: 20 },
  { key: 'rb-catches', label: 'Career catches by a running back', kind: 'familiar', positions: RB, columns: ['receptions'], check: ['receptions'], min: 100 },
  { key: 'wr-catches', label: 'Career catches by a wide receiver', kind: 'familiar', positions: WR, columns: ['receptions'], check: ['receptions'], min: 300 },
  { key: 'wr-yards', label: 'Career receiving yards', kind: 'familiar', positions: WR, columns: ['receiving_yards'], check: ['rec_yards'], min: 4000 },
  { key: 'wr-tds', label: 'Career touchdown catches', kind: 'familiar', positions: WR, columns: ['receiving_tds'], check: ['rec_tds'], min: 25 },
  { key: 'te-catches', label: 'Career catches by a tight end', kind: 'familiar', positions: TE, columns: ['receptions'], check: ['receptions'], min: 200 },
  { key: 'te-tds', label: 'Career touchdown catches by a tight end', kind: 'familiar', positions: TE, columns: ['receiving_tds'], check: ['rec_tds'], min: 15 },
  { key: 'db-ints', label: 'Career interceptions', kind: 'familiar', positions: DB, columns: ['def_interceptions'], check: ['def_ints'], min: 12 },
  { key: 'sacks', label: 'Career sacks', kind: 'familiar', positions: FRONT, columns: ['def_sacks'], check: ['def_sacks'], min: 30 },

  // Familiar stats against one team
  { key: 'pass-tds-vs', label: 'Career touchdown passes against {team}', kind: 'familiar', positions: QB, columns: ['passing_tds'], check: ['pass_tds'], min: 5 },
  { key: 'catches-vs', label: 'Career catches against {team}', kind: 'familiar', positions: [...WR, ...TE], columns: ['receptions'], check: ['receptions'], min: 15 },
  { key: 'rec-yards-vs', label: 'Career receiving yards against {team}', kind: 'familiar', positions: WR, columns: ['receiving_yards'], check: ['rec_yards'], min: 200 },

  // Odd ones
  { key: 'sacked', label: 'Times sacked in a career', kind: 'odd', positions: QB, columns: ['sacks_suffered'], min: 100 },
  { key: 'qb-fumbles-lost', label: 'Career fumbles lost by a quarterback', kind: 'odd', positions: QB, columns: ['fumbles_lost_total'], min: 10 },
  { key: 'qb-rush-tds', label: 'Career rushing touchdowns by a quarterback', kind: 'odd', positions: QB, columns: ['rushing_tds'], check: ['rush_tds'], min: 4 },
  { key: 'qb-penalties', label: 'Career accepted penalties on a quarterback', kind: 'odd', positions: QB, columns: ['penalties'], min: 10 },
  { key: 'rb-fumbles-lost', label: 'Career fumbles lost by a running back', kind: 'odd', positions: RB, columns: ['fumbles_lost_total'], min: 5 },
  { key: 'wr-rush-yards', label: 'Career rushing yards by a wide receiver', kind: 'odd', positions: WR, columns: ['rushing_yards'], check: ['rush_yards'], min: 60 },
  { key: 'wr-penalties', label: 'Career accepted penalties on a wide receiver', kind: 'odd', positions: WR, columns: ['penalties'], min: 10 },
  { key: 'catches-40', label: 'Career catches of 40 yards or more', kind: 'odd', positions: WR, columns: ['receiving_40'], min: 8 },
  { key: 'db-penalties', label: 'Career accepted penalties on a defensive back', kind: 'odd', positions: DB, columns: ['penalties'], min: 15 },
  { key: 'ol-penalties', label: 'Career accepted penalties on an offensive lineman', kind: 'odd', positions: ['OL'], columns: ['penalties'], min: 15 },
  { key: 'front-ints', label: 'Career interceptions by a defensive lineman or linebacker', kind: 'odd', positions: FRONT, columns: ['def_interceptions'], check: ['def_ints'], min: 4 },
  { key: 'forced-fumbles', label: 'Career fumbles forced', kind: 'odd', positions: FRONT, columns: ['def_fumbles_forced'], min: 8 },
  { key: 'fg-missed', label: 'Career field goals missed', kind: 'odd', positions: K, columns: ['fg_missed', 'fg_blocked'], min: 15 },
  { key: 'fg-50', label: 'Career field goals from 50 yards or more', kind: 'odd', positions: K, columns: ['fg_made_50_59', 'fg_made_60_'], min: 8 },
  { key: 'qb-rush-yards', label: 'Career rushing yards by a quarterback', kind: 'odd', positions: QB, columns: ['rushing_yards'], check: ['rush_yards'], min: 200 },
  { key: 'pass-40', label: 'Career completions of 40 yards or more', kind: 'odd', positions: QB, columns: ['passing_40'], min: 20 },
  { key: 'rb-td-catches', label: 'Career touchdown catches by a running back', kind: 'odd', positions: RB, columns: ['receiving_tds'], check: ['rec_tds'], min: 4 },
  { key: 'rush-20', label: 'Career runs of 20 yards or more', kind: 'odd', positions: RB, columns: ['rushing_20'], min: 15 },
  { key: 'te-penalties', label: 'Career accepted penalties on a tight end', kind: 'odd', positions: TE, columns: ['penalties'], min: 10 },
  { key: 'fumble-recoveries', label: 'Career opponent fumbles recovered', kind: 'odd', positions: FRONT, columns: ['fumble_recovery_opp'], min: 5 },
  { key: 'wr-fumbles-lost', label: 'Career fumbles lost by a wide receiver', kind: 'odd', positions: WR, columns: ['fumbles_lost_total'], min: 3 },
  { key: 'db-forced-fumbles', label: 'Career fumbles forced by a defensive back', kind: 'odd', positions: DB, columns: ['def_fumbles_forced'], min: 3 },
  { key: 'passes-defended', label: 'Career passes broken up', kind: 'odd', positions: DB, columns: ['def_pass_defended'], min: 40 },
  { key: 'front-penalties', label: 'Career accepted penalties on a defensive lineman or linebacker', kind: 'odd', positions: FRONT, columns: ['penalties'], min: 15 },
  { key: 'xp-missed', label: 'Career extra points missed', kind: 'odd', positions: K, columns: ['pat_missed', 'pat_blocked'], min: 3 },
  { key: 'rush-yards-vs', label: 'Career rushing yards against {team}', kind: 'odd', positions: RB, columns: ['rushing_yards'], check: ['rush_yards'], min: 200 },
  { key: 'sacked-vs', label: 'Career times sacked by {team}', kind: 'odd', positions: QB, columns: ['sacks_suffered'], min: 8 },
];

/** nflverse uses today's abbreviation for every season, so moved teams are one team. */
const TEAMS = {
  ARI: 'Cardinals', ATL: 'Falcons', BAL: 'Ravens', BUF: 'Bills', CAR: 'Panthers', CHI: 'Bears',
  CIN: 'Bengals', CLE: 'Browns', DAL: 'Cowboys', DEN: 'Broncos', DET: 'Lions', GB: 'Packers',
  HOU: 'Texans', IND: 'Colts', JAX: 'Jaguars', KC: 'Chiefs', LA: 'Rams', LAC: 'Chargers',
  LV: 'Raiders', MIA: 'Dolphins', MIN: 'Vikings', NE: 'Patriots', NO: 'Saints', NYG: 'Giants',
  NYJ: 'Jets', PHI: 'Eagles', PIT: 'Steelers', SEA: 'Seahawks', SF: '49ers', TB: 'Buccaneers',
  TEN: 'Titans', WAS: 'Washington',
};

const STATS = [...new Set(TEMPLATES.flatMap((t) => t.columns))];
const CHECKS = [...new Set(TEMPLATES.flatMap((t) => t.check ?? []))];

/** Well known means 80 games, plus 3 Pro Bowls or a place among the most productive at the position. */
const MIN_GAMES = 80;
const MIN_PRO_BOWLS = 3;
/** Since 1999, including active players. */
const PRODUCTIVE = {
  QB: { column: 'passing_yards', top: 75 },
  RB: { column: 'rushing_yards', top: 60 },
  WR: { column: 'receiving_yards', top: 60 },
  TE: { column: 'receiving_yards', top: 30 },
  K: { column: 'fg_made', top: 45 },
};
const COLUMNS = [...new Set([...STATS, ...Object.values(PRODUCTIVE).map((p) => p.column)])];

async function build() {
  // The season is named after the year it starts in, and starts in September.
  const now = new Date();
  const latest = now.getMonth() >= 8 ? now.getFullYear() : now.getFullYear() - 1;
  const seasons = range(FIRST_SEASON, latest);
  const [playersCsv, draftCsv, ...weekly] = await downloadAll([
    { url: `${RELEASES}/players/players.csv` },
    { url: `${RELEASES}/draft_picks/draft_picks.csv` },
    // The newest season's file may not exist in the first days of September.
    ...seasons.map((s) => ({
      url: `${RELEASES}/stats_player/stats_player_week_${s}.csv.gz`,
      optional: s === latest,
    })),
  ]);

  const totals = {};
  weekly.forEach((text, i) => {
    if (text) addSeason(totals, text, seasons[i]);
  });

  const drafted = new Map(
    parseCsv(draftCsv, ['gsis_id', 'probowls', 'games', ...CHECKS]).map((row) => [row.gsis_id, row]),
  );
  const players = [];
  const info = ['gsis_id', 'display_name', 'position', 'position_group', 'rookie_season'];
  for (const row of parseCsv(playersCsv, info)) {
    const total = totals[row.gsis_id];
    if (!total) continue;
    const pick = drafted.get(row.gsis_id);
    players.push({
      ...total,
      name: row.display_name,
      position: row.position,
      group: row.position === 'K' ? 'K' : row.position_group,
      // Weekly files skip games without a stat, which is most games for linemen.
      games: Math.max(total.games, Number(pick?.games) || 0),
      wholeCareer: Number(row.rookie_season) >= FIRST_SEASON,
      fame: Math.min(Number(pick?.probowls) || 0, 8),
      check: pick ? Object.fromEntries(CHECKS.map((c) => [c, Number(pick[c]) || 0])) : null,
    });
  }

  const productive = new Set();
  for (const [group, { column, top }] of Object.entries(PRODUCTIVE)) {
    players
      .filter((p) => p.group === group)
      .sort((a, b) => (b.stats[column] ?? 0) - (a.stats[column] ?? 0))
      .slice(0, top)
      .forEach((p) => productive.add(p));
  }
  for (const player of players) {
    player.known =
      player.games >= MIN_GAMES && (player.fame >= MIN_PRO_BOWLS || productive.has(player));
  }
  return { latestSeason: latest, players: players.filter((p) => p.known && p.wholeCareer) };
}

/** Adds one season's weekly rows to the running totals. */
export function addSeason(totals, text, season, columns = COLUMNS) {
  const base = ['player_id', 'season_type', 'team', 'opponent_team'];
  for (const row of parseCsv(text, [...base, ...columns])) {
    if (row.season_type !== 'REG' || !row.player_id) continue;
    addGame(totals, row.player_id, {
      season,
      team: row.team,
      opponent: row.opponent_team,
      stats: Object.fromEntries(columns.map((c) => [c, Number(row[c]) || 0])),
    });
  }
}

export const nfl = {
  key: 'nfl',
  name: 'NFL',
  sport: 'NFL regular season',
  source: 'https://github.com/nflverse/nflverse-data/releases/tag/stats_player',
  sourceName: 'nflverse, CC BY 4.0',
  templates: TEMPLATES,
  teams: TEAMS,
  opponents: Object.keys(TEAMS),
  years: (player) => `${player.first}–${player.last}`,
  build,
};
