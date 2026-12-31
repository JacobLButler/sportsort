// MLB categories and data, from Retrosheet. Totals are added up game by game and compared with
// the season totals in the Lahman Baseball Database.
import { addGame, downloadAll, downloadZip, parseCsv, zipLines } from './data.mjs';

const RETROSHEET = 'https://www.retrosheet.org/downloads';
const LAHMAN = 'https://cran.r-universe.dev/Lahman/data';
/** Only players whose whole career is since this season. Earlier names mean less to most people. */
const FIRST_SEASON = 1970;

// Add a row to add a category. These work as in nba.mjs. `columns` and `check` share the names in
// battingStats() and pitchingStats() below. Pitching stats start with "p".
const familiar = (key, label, column, min) => ({ key, label, kind: 'familiar', columns: [column], check: [column], min });
const odd = (key, label, column, min, extra) => ({ key, label, kind: 'odd', columns: [column], check: [column], min, ...extra });
/** Counted game by game. Lahman has no total to compare, so its total for `basis` must match. */
const feat = (key, label, column, basis, min) => ({ key, label, kind: 'odd', columns: [column], counted: true, basis, min });

const TEMPLATES = [
  // Familiar career totals
  familiar('home-runs', 'Career home runs', 'homeRuns', 100),
  familiar('hits', 'Career hits', 'hits', 900),
  familiar('rbi', 'Career runs batted in', 'rbi', 400),
  familiar('runs', 'Career runs scored', 'runs', 400),
  familiar('steals', 'Career stolen bases', 'steals', 100),
  familiar('doubles', 'Career doubles', 'doubles', 150),
  familiar('walks', 'Career walks', 'walks', 300),
  familiar('wins', 'Career pitching wins', 'pWins', 60),
  familiar('pitcher-strikeouts', 'Career strikeouts by a pitcher', 'pStrikeouts', 700),
  familiar('saves', 'Career saves', 'pSaves', 60),

  // Familiar stats against one team
  familiar('home-runs-vs', 'Career home runs against {team}', 'homeRuns', 8),
  familiar('hits-vs', 'Career hits against {team}', 'hits', 60),
  familiar('rbi-vs', 'Career runs batted in against {team}', 'rbi', 30),
  familiar('pitcher-strikeouts-vs', 'Career strikeouts by a pitcher against {team}', 'pStrikeouts', 50),

  // Odd ones
  odd('triples', 'Career triples', 'triples', 25),
  odd('strikeouts', 'Career times struck out while batting', 'strikeouts', 600),
  odd('hit-by-pitch', 'Career times hit by a pitch', 'hitByPitch', 30),
  odd('double-plays', 'Career double plays grounded into', 'doublePlays', 90),
  odd('caught-stealing', 'Career times caught stealing', 'caughtStealing', 40),
  odd('intentional-walks', 'Career intentional walks as a batter', 'intentionalWalks', 40),
  odd('sacrifice-flies', 'Career sacrifice flies', 'sacrificeFlies', 35),
  odd('sacrifice-bunts', 'Career sacrifice bunts', 'sacrificeBunts', 25),
  odd('pitcher-home-runs', 'Career home runs hit by a pitcher', 'homeRuns', 3, { positions: ['P'] }),
  odd('pitcher-hits', 'Career hits by a pitcher while batting', 'hits', 40, { positions: ['P'] }),
  odd('losses', 'Career pitching losses', 'pLosses', 60),
  odd('home-runs-allowed', 'Career home runs allowed', 'pHomeRuns', 100),
  odd('walks-allowed', 'Career walks allowed by a pitcher', 'pWalks', 300),
  odd('hit-batters', 'Career batters hit by a pitcher', 'pHitBatters', 30),
  odd('wild-pitches', 'Career wild pitches', 'pWildPitches', 30),
  odd('balks', 'Career balks', 'pBalks', 5),
  odd('complete-games', 'Career complete games', 'pCompleteGames', 15),
  odd('shutouts', 'Career shutouts by a pitcher', 'pShutouts', 6),
  feat('games-2-homers', 'Career games with 2 or more home runs', 'games2Homers', 'homeRuns', 10),
  feat('games-4-hits', 'Career games with 4 or more hits', 'games4Hits', 'hits', 10),
  feat('games-5-rbi', 'Career games with 5 or more runs batted in', 'games5Rbi', 'rbi', 6),
  feat('games-4-strikeouts', 'Career games striking out 4 or more times', 'games4Strikeouts', 'strikeouts', 5),
  feat('games-10-strikeouts', 'Career 10-strikeout games by a pitcher', 'pGames10Strikeouts', 'pStrikeouts', 8),
  odd('strikeouts-vs', 'Career times struck out by {team}', 'strikeouts', 40),
  odd('home-runs-allowed-vs', 'Career home runs allowed to {team}', 'pHomeRuns', 8),
  odd('walks-allowed-vs', 'Career walks allowed to {team}', 'pWalks', 20),
];

const TEAMS = {
  ANA: 'Angels', ARI: 'Diamondbacks', ATH: 'Athletics', ATL: 'Braves', BAL: 'Orioles', BOS: 'Red Sox',
  CHA: 'White Sox', CHN: 'Cubs', CIN: 'Reds', CLE: 'Cleveland', COL: 'Rockies', DET: 'Tigers',
  HOU: 'Astros', KCA: 'Royals', LAN: 'Dodgers', MIA: 'Marlins', MIL: 'Brewers', MIN: 'Twins',
  MON: 'Expos', NYA: 'Yankees', NYN: 'Mets', PHI: 'Phillies', PIT: 'Pirates', SDN: 'Padres',
  SEA: 'Mariners', SFN: 'Giants', SLN: 'Cardinals', TBA: 'Rays', TEX: 'Rangers', TOR: 'Blue Jays',
  WAS: 'Nationals', WS2: 'Senators',
};
/** Left out because the team has changed its name or no longer exists. */
const UNCLEAR_OPPONENTS = ['MON', 'TBA', 'WAS', 'WS2'];

/** Teams that kept their name when they moved share a code. */
export function teamCode(code) {
  return { CAL: 'ANA', LAA: 'ANA', OAK: 'ATH', FLO: 'MIA' }[code] ?? code;
}

/** Fathers and sons with the same name, and players always known as Jr. */
const NAMES = {
  grifk001: 'Ken Griffey Sr.', grifk002: 'Ken Griffey Jr.', ripkc001: 'Cal Ripken Jr.',
};

/** Well known means a place among the leaders in one of these. */
const LEADERS = { homeRuns: 110, hits: 110, steals: 40, pWins: 70, pStrikeouts: 70, pSaves: 30 };

const BATTING = {
  homeRuns: ['b_hr', 'HR'], hits: ['b_h', 'H'], doubles: ['b_d', 'X2B'], triples: ['b_t', 'X3B'],
  runs: ['b_r', 'R'], rbi: ['b_rbi', 'RBI'], steals: ['b_sb', 'SB'], caughtStealing: ['b_cs', 'CS'],
  walks: ['b_w', 'BB'], strikeouts: ['b_k', 'SO'], hitByPitch: ['b_hbp', 'HBP'],
  intentionalWalks: ['b_iw', 'IBB'], sacrificeFlies: ['b_sf', 'SF'], sacrificeBunts: ['b_sh', 'SH'],
  doublePlays: ['b_gdp', 'GIDP'],
};
const PITCHING = {
  pWins: ['wp', 'W'], pLosses: ['lp', 'L'], pSaves: ['save', 'SV'], pStrikeouts: ['p_k', 'SO'],
  pWalks: ['p_w', 'BB'], pHomeRuns: ['p_hr', 'HR'], pHitBatters: ['p_hbp', 'HBP'],
  pWildPitches: ['p_wp', 'WP'], pBalks: ['p_bk', 'BK'], pCompleteGames: ['p_cg', 'CG'],
};

const pick = (row, columns, side) =>
  Object.fromEntries(Object.entries(columns).map(([name, pair]) => [name, Number(row[pair[side]]) || 0]));

/** Everything one game at bat adds to a player's totals. */
export function battingStats(row) {
  const stats = pick(row, BATTING, 0);
  return {
    ...stats,
    games2Homers: Number(stats.homeRuns >= 2),
    games4Hits: Number(stats.hits >= 4),
    games5Rbi: Number(stats.rbi >= 5),
    games4Strikeouts: Number(stats.strikeouts >= 4),
  };
}

/** Everything one game pitched adds to a player's totals. */
export function pitchingStats(row) {
  const stats = pick(row, PITCHING, 0);
  return {
    ...stats,
    pShutouts: Number(stats.pCompleteGames === 1 && !Number(row.p_r)),
    pGames10Strikeouts: Number(stats.pStrikeouts >= 10),
  };
}

/** Adds up a file of regular-season games. `lines` starts with the header. */
export async function addGames(totals, lines, columns, gameStats) {
  const wanted = ['id', 'team', 'stattype', 'date', 'opp', 'gametype', ...columns];
  let indexes;
  for await (const line of lines) {
    const cells = line.split(',');
    if (!indexes) {
      indexes = wanted.map((name) => {
        const index = cells.indexOf(name);
        if (index < 0) throw new Error(`The data no longer has a "${name}" column.`);
        return index;
      });
      continue;
    }
    const [id, team, type, date, opponent, game] = indexes.slice(0, 6).map((i) => cells[i]);
    const season = Number(date?.slice(0, 4));
    if (type !== 'value' || game !== 'regular' || season < FIRST_SEASON) continue;
    const codes = [teamCode(team), teamCode(opponent)];
    for (const code of codes) {
      if (!TEAMS[code]) throw new Error(`Unknown MLB team code: ${code}`);
    }
    const row = Object.fromEntries(wanted.map((name, i) => [name, cells[indexes[i]]]));
    addGame(totals, id, { season, team: codes[0], opponent: codes[1], stats: gameStats(row) });
  }
}

/** Adds Lahman's season totals to each player's career, by Lahman id. */
export function addLahman(careers, text, columns) {
  const names = Object.values(columns).map(([, name]) => name);
  for (const row of parseCsv(text, ['playerID', 'yearID', ...names])) {
    const career = (careers[row.playerID] ??= { first: Infinity, stats: {} });
    career.first = Math.min(career.first, Number(row.yearID));
    for (const [name, value] of Object.entries(pick(row, columns, 1))) {
      career.stats[name] = (career.stats[name] ?? 0) + value;
    }
  }
}

/** The position played most, with outfield spots together and pitchers split by role. */
export function usualPosition(games) {
  if (games.P > games.fielding) return games.SP * 2 >= games.P ? 'SP' : 'RP';
  const spots = ['C', '1B', '2B', '3B', 'SS', 'OF', 'DH'];
  return spots.reduce((best, spot) => (games[spot] > games[best] ? spot : best));
}

async function build() {
  const [battingZip, pitchingZip, playersZip, texts] = await Promise.all([
    downloadZip(`${RETROSHEET}/batting.zip`),
    downloadZip(`${RETROSHEET}/pitching.zip`),
    downloadZip(`${RETROSHEET}/allplayers.zip`),
    downloadAll(['People', 'Batting', 'Pitching'].map((name) => ({ url: `${LAHMAN}/${name}/csv` }))),
  ]);

  const batting = {};
  const pitching = {};
  await Promise.all([
    addGames(batting, zipLines(battingZip), Object.values(BATTING).map(([c]) => c), battingStats),
    addGames(pitching, zipLines(pitchingZip), [...Object.values(PITCHING).map(([c]) => c), 'p_r'], pitchingStats),
  ]);

  const positions = {};
  const spots = { P: 'g_p', SP: 'g_sp', C: 'g_c', '1B': 'g_1b', '2B': 'g_2b', '3B': 'g_3b', SS: 'g_ss', OF: 'g_of', DH: 'g_dh' };
  let playerLines = '';
  for await (const line of zipLines(playersZip)) playerLines += `${line}\n`;
  for (const row of parseCsv(playerLines, ['id', ...Object.values(spots)])) {
    const games = (positions[row.id] ??= { fielding: 0 });
    for (const [spot, column] of Object.entries(spots)) {
      const n = Number(row[column]) || 0;
      games[spot] = (games[spot] ?? 0) + n;
      if (spot !== 'P' && spot !== 'SP') games.fielding += n;
    }
  }

  const [people, battingSeasons, pitchingSeasons] = texts;
  const lahman = {};
  addLahman(lahman, battingSeasons, BATTING);
  addLahman(lahman, pitchingSeasons, { ...PITCHING, pShutouts: [null, 'SHO'] });

  const totals = {};
  for (const id of new Set([...Object.keys(batting), ...Object.keys(pitching)])) {
    totals[id] = combine(batting[id], pitching[id], usualPosition(positions[id]));
  }

  const ranks = {};
  for (const stat of Object.keys(LEADERS)) {
    Object.entries(totals)
      .sort(([, a], [, b]) => (b.stats[stat] ?? 0) - (a.stats[stat] ?? 0))
      .forEach(([id], i) => ((ranks[id] ??= {})[stat] = i + 1));
  }

  const players = [];
  for (const row of parseCsv(people, ['playerID', 'retroID', 'nameFirst', 'nameLast'])) {
    const total = totals[row.retroID];
    const other = lahman[row.playerID];
    if (!total || !other) continue;
    const rank = ranks[row.retroID];
    const known = Object.entries(LEADERS).some(([stat, top]) => rank[stat] <= top);
    const wholeCareer = other.first >= FIRST_SEASON;
    if (!known || !wholeCareer) continue;
    players.push({
      ...total,
      name: NAMES[row.retroID] ?? `${row.nameFirst} ${row.nameLast}`.replace(/\. (?=[A-Z]\.)/, '.'),
      group: total.position.endsWith('P') ? 'P' : total.position,
      known,
      wholeCareer,
      // 8 for a leader in any of these down to 0, to match the scale used for the NFL.
      fame: 8 * Math.max(0, ...Object.entries(LEADERS).map(([stat, top]) => 1 - rank[stat] / (1.5 * top))),
      check: other.stats,
    });
  }
  const latestSeason = Math.max(...Object.values(totals).map((p) => p.last));
  return { latestSeason, players };
}

/** Joins a player's batting and pitching. Pitchers count the games they pitched. */
export function combine(batting, pitching, position) {
  const main = position.endsWith('P') ? (pitching ?? batting) : (batting ?? pitching);
  const parts = [batting, pitching].filter(Boolean);
  const against = {};
  for (const part of parts) {
    for (const [team, stats] of Object.entries(part.against)) against[team] = { ...against[team], ...stats };
  }
  return {
    ...main,
    position,
    first: Math.min(...parts.map((p) => p.first)),
    last: Math.max(...parts.map((p) => p.last)),
    stats: Object.assign({}, ...parts.map((p) => p.stats)),
    against,
  };
}

export const mlb = {
  key: 'mlb',
  name: 'MLB',
  sport: 'MLB regular season',
  source: 'https://www.retrosheet.org',
  sourceName: 'Retrosheet',
  // Retrosheet's one condition is that this appears, in these words.
  credit:
    'The information used here was obtained free of charge from and is copyrighted by Retrosheet. ' +
    'Interested parties may contact Retrosheet at "www.retrosheet.org".',
  templates: TEMPLATES,
  teams: TEAMS,
  opponents: Object.keys(TEAMS).filter((code) => !UNCLEAR_OPPONENTS.includes(code)),
  years: (player) => `${player.first}–${player.last}`,
  build,
};
