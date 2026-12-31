// NBA categories and data, from SportsDataverse. Totals are added up from NBA.com game logs
// and compared with ESPN's season totals.
import { addGame, downloadAll, parseCsv, range } from './data.mjs';

const RELEASES = 'https://github.com/sportsdataverse/sportsdataverse-data/releases/download';
/** Seasons are named after the year they end in, so this is 1996-97. */
const FIRST_SEASON = 1997;
const FIRST_ESPN_SEASON = 1994;
const FIRST_CROSSWALK = 2002;

// Add a row to add a category. These work as in nfl.mjs, except:
//
// columns    names from gameStats() below
// check      names from ESPN_STATS below
// counted    true for things counted game by game, such as 40-point games. ESPN has no total to
//            compare, but the player's career points and games always match in both sources
const TEMPLATES = [
  // Familiar career totals
  { key: 'points', label: 'Career points', kind: 'familiar', columns: ['points'], check: ['points'], min: 5000 },
  { key: 'rebounds', label: 'Career rebounds', kind: 'familiar', columns: ['rebounds'], check: ['rebounds'], min: 2500 },
  { key: 'assists', label: 'Career assists', kind: 'familiar', columns: ['assists'], check: ['assists'], min: 1500 },
  { key: 'steals', label: 'Career steals', kind: 'familiar', columns: ['steals'], check: ['steals'], min: 500 },
  { key: 'blocks', label: 'Career blocks', kind: 'familiar', columns: ['blocks'], check: ['blocks'], min: 400 },
  { key: 'threes', label: 'Career three-pointers made', kind: 'familiar', columns: ['threes'], check: ['threes'], min: 500 },
  { key: 'free-throws', label: 'Career free throws made', kind: 'familiar', columns: ['freeThrows'], check: ['freeThrows'], min: 1200 },
  { key: 'double-doubles', label: 'Career double-doubles', kind: 'familiar', columns: ['doubleDoubles'], check: ['doubleDoubles'], min: 50 },

  // Familiar stats against one team
  { key: 'points-vs', label: 'Career points against {team}', kind: 'familiar', columns: ['points'], check: ['points'], min: 300 },
  { key: 'rebounds-vs', label: 'Career rebounds against {team}', kind: 'familiar', columns: ['rebounds'], check: ['rebounds'], min: 150 },
  { key: 'assists-vs', label: 'Career assists against {team}', kind: 'familiar', columns: ['assists'], check: ['assists'], min: 80 },

  // Odd ones
  { key: 'turnovers', label: 'Career turnovers', kind: 'odd', columns: ['turnovers'], check: ['turnovers'], min: 700 },
  { key: 'fouls', label: 'Career fouls committed', kind: 'odd', columns: ['fouls'], check: ['fouls'], min: 1000 },
  { key: 'missed-shots', label: 'Career shots missed', kind: 'odd', columns: ['missedShots'], check: ['missedShots'], min: 3000 },
  { key: 'missed-threes', label: 'Career three-pointers missed', kind: 'odd', columns: ['missedThrees'], check: ['missedThrees'], min: 800 },
  { key: 'missed-free-throws', label: 'Career free throws missed', kind: 'odd', columns: ['missedFreeThrows'], check: ['missedFreeThrows'], min: 400 },
  { key: 'offensive-rebounds', label: 'Career offensive rebounds', kind: 'odd', columns: ['offensiveRebounds'], check: ['offensiveRebounds'], min: 800 },
  { key: 'triple-doubles', label: 'Career triple-doubles', kind: 'odd', columns: ['tripleDoubles'], check: ['tripleDoubles'], min: 3 },
  { key: 'big-threes', label: 'Career threes made by a big man', kind: 'odd', positions: ['C'], columns: ['threes'], check: ['threes'], min: 20 },
  { key: 'guard-blocks', label: 'Career blocks by a guard', kind: 'odd', positions: ['G'], columns: ['blocks'], check: ['blocks'], min: 80 },
  { key: 'center-assists', label: 'Career assists by a big man', kind: 'odd', positions: ['C'], columns: ['assists'], check: ['assists'], min: 400 },
  { key: 'games-40', label: 'Career 40-point games', kind: 'odd', columns: ['games40Points'], counted: true, min: 3 },
  { key: 'games-30', label: 'Career 30-point games', kind: 'odd', columns: ['games30Points'], counted: true, min: 15 },
  { key: 'games-20-rebounds', label: 'Career 20-rebound games', kind: 'odd', columns: ['games20Rebounds'], counted: true, min: 3 },
  { key: 'games-15-assists', label: 'Career 15-assist games', kind: 'odd', columns: ['games15Assists'], counted: true, min: 3 },
  { key: 'games-5-blocks', label: 'Career games with 5 or more blocks', kind: 'odd', columns: ['games5Blocks'], counted: true, min: 5 },
  { key: 'games-5-steals', label: 'Career games with 5 or more steals', kind: 'odd', columns: ['games5Steals'], counted: true, min: 8 },
  { key: 'games-5-threes', label: 'Career games with 5 or more threes', kind: 'odd', columns: ['games5Threes'], counted: true, min: 15 },
  { key: 'fouled-out', label: 'Times fouled out in a career', kind: 'odd', columns: ['fouledOut'], counted: true, min: 8 },
  { key: 'scoreless', label: 'Career games without scoring a point', kind: 'odd', columns: ['scoreless'], counted: true, min: 10 },
  { key: 'turnovers-vs', label: 'Career turnovers against {team}', kind: 'odd', columns: ['turnovers'], check: ['turnovers'], min: 40 },
  { key: 'fouls-vs', label: 'Career fouls against {team}', kind: 'odd', columns: ['fouls'], check: ['fouls'], min: 50 },
];

const TEAMS = {
  ATL: 'Hawks', BOS: 'Celtics', BKN: 'Nets', CHA: 'Hornets', CHI: 'Bulls', CLE: 'Cavaliers',
  DAL: 'Mavericks', DEN: 'Nuggets', DET: 'Pistons', GSW: 'Warriors', HOU: 'Rockets', IND: 'Pacers',
  LAC: 'Clippers', LAL: 'Lakers', MEM: 'Grizzlies', MIA: 'Heat', MIL: 'Bucks', MIN: 'Timberwolves',
  NOP: 'Pelicans', NYK: 'Knicks', OKC: 'Thunder', ORL: 'Magic', PHI: '76ers', PHX: 'Suns',
  POR: 'Trail Blazers', SAC: 'Kings', SAS: 'Spurs', SEA: 'SuperSonics', TOR: 'Raptors', UTA: 'Jazz',
  WAS: 'Wizards', BOB: 'Bobcats', NOH: 'Hornets',
};
/** Left out because the name has belonged to two teams, or the team has changed its name. */
const UNCLEAR_OPPONENTS = ['CHA', 'BOB', 'NOH', 'NOP', 'SEA'];

/** Teams that kept their name when they moved share a code. */
export function teamCode(code, season) {
  if (code === 'CHA' && season <= 2014) return 'BOB';
  return { NJN: 'BKN', VAN: 'MEM', CHH: 'CHA', NOK: 'NOH' }[code] ?? code;
}

/** ESPN's stat names. Some seasons store made and attempted together as "5-9". */
const ESPN_STATS = {
  gamesPlayed: 'games', points: 'points', totalRebounds: 'rebounds', offensiveRebounds: 'offensiveRebounds',
  assists: 'assists', steals: 'steals', blocks: 'blocks', turnovers: 'turnovers', fouls: 'fouls',
  doubleDouble: 'doubleDoubles', tripleDouble: 'tripleDoubles',
  fieldGoalsMade: 'fgm', fieldGoalsAttempted: 'fga',
  threePointFieldGoalsMade: 'threes', threePointFieldGoalsAttempted: 'fg3a',
  freeThrowsMade: 'freeThrows', freeThrowsAttempted: 'fta',
};

/** Well known means 400 games and a place among the leaders in one of these. */
const MIN_GAMES = 400;
const LEADERS = { points: 130, rebounds: 45, assists: 45, blocks: 25, steals: 25, threes: 30 };

const LOG_COLUMNS = [
  'player_id', 'player_name', 'team_abbreviation', 'matchup', 'season_type', 'pts', 'reb', 'oreb',
  'ast', 'stl', 'blk', 'tov', 'pf', 'fgm', 'fga', 'fg3m', 'fg3a', 'ftm', 'fta',
];

/** Everything one game adds to a player's totals. */
export function gameStats(row) {
  const n = (column) => Number(row[column]) || 0;
  const tens = ['pts', 'reb', 'ast', 'stl', 'blk'].filter((c) => n(c) >= 10).length;
  return {
    points: n('pts'), rebounds: n('reb'), offensiveRebounds: n('oreb'), assists: n('ast'),
    steals: n('stl'), blocks: n('blk'), turnovers: n('tov'), fouls: n('pf'),
    threes: n('fg3m'), freeThrows: n('ftm'),
    missedShots: n('fga') - n('fgm'),
    missedThrees: n('fg3a') - n('fg3m'),
    missedFreeThrows: n('fta') - n('ftm'),
    doubleDoubles: Number(tens >= 2),
    tripleDoubles: Number(tens >= 3),
    games40Points: Number(n('pts') >= 40),
    games30Points: Number(n('pts') >= 30),
    games20Rebounds: Number(n('reb') >= 20),
    games15Assists: Number(n('ast') >= 15),
    games5Blocks: Number(n('blk') >= 5),
    games5Steals: Number(n('stl') >= 5),
    games5Threes: Number(n('fg3m') >= 5),
    fouledOut: Number(n('pf') >= 6),
    scoreless: Number(n('pts') === 0),
  };
}

async function build() {
  // Seasons start in October.
  const now = new Date();
  const latest = now.getMonth() >= 9 ? now.getFullYear() + 1 : now.getFullYear();
  const file = (folder, name, season) => ({
    url: `${RELEASES}/${folder}/${name}_${season}.csv`,
    season,
    optional: season === latest,
  });
  const logFiles = range(FIRST_SEASON, latest).map((s) => file('nba_stats_player_game_logs', 'player_game_logs', s));
  const espnFiles = range(FIRST_ESPN_SEASON, latest).map((s) => file('espn_nba_player_season_stats', 'player_season_stats', s));
  const idFiles = range(FIRST_CROSSWALK, latest).map((s) => file('nba_crosswalk', 'nba_player_crosswalk', s));
  const rosterFiles = range(FIRST_SEASON, latest).map((s) => file('nba_stats_rosters', 'rosters', s));
  const texts = await downloadAll([...logFiles, ...espnFiles, ...rosterFiles, ...idFiles]);
  const logs = texts.splice(0, logFiles.length);
  const espnTexts = texts.splice(0, espnFiles.length);
  const rosters = texts.splice(0, rosterFiles.length);

  const totals = {};
  const names = {};
  logs.forEach((text, i) => {
    if (text) addSeason(totals, names, text, logFiles[i].season);
  });

  const espn = {};
  espnTexts.forEach((text, i) => {
    if (text) addEspnSeason(espn, text, espnFiles[i].season);
  });

  // Positions come from team rosters. ESPN's and the crosswalk's are wrong for some stars.
  const positions = {};
  for (const text of rosters) {
    if (!text) continue;
    for (const { player_id: id, position } of parseCsv(text, ['player_id', 'position'])) {
      if (!position) continue;
      const counts = (positions[id] ??= {});
      counts[position] = (counts[position] ?? 0) + 1;
    }
  }

  const espnIds = {};
  for (const text of texts) {
    if (!text) continue;
    for (const row of parseCsv(text, ['nba_player_id', 'espn_athlete_id'])) {
      if (row.nba_player_id && row.espn_athlete_id) {
        (espnIds[row.nba_player_id] ??= new Set()).add(row.espn_athlete_id);
      }
    }
  }

  const ranks = {};
  for (const stat of Object.keys(LEADERS)) {
    Object.entries(totals)
      .sort(([, a], [, b]) => (b.stats[stat] ?? 0) - (a.stats[stat] ?? 0))
      .forEach(([id], i) => ((ranks[id] ??= {})[stat] = i + 1));
  }

  const players = [];
  for (const [id, total] of Object.entries(totals)) {
    // Skip players whose identity in the other source is missing or unclear.
    if (espnIds[id]?.size !== 1) continue;
    const other = espn[[...espnIds[id]][0]];
    if (!other) continue;
    const position = usualPosition(positions[id] ?? {});
    const leader = Object.entries(LEADERS).some(([stat, top]) => ranks[id][stat] <= top);
    const player = {
      ...total,
      name: names[id],
      position,
      // Anyone who plays some center counts as C. Otherwise "G-F" is mainly a guard.
      group: position.includes('C') ? 'C' : position[0],
      wholeCareer: other.first >= FIRST_SEASON,
      known: total.games >= MIN_GAMES && leader,
      // 8 for the top scorer down to 0, to match the scale used for the NFL.
      fame: 8 * Math.max(0, 1 - ranks[id].points / 200),
      check: checkStats(other.stats),
    };
    const matches = player.games === player.check.games && player.stats.points === player.check.points;
    if (player.known && player.wholeCareer && player.group && matches) players.push(player);
  }
  return { latestSeason: latest, players };
}

/** Adds one season of regular-season game logs to the running totals. */
export function addSeason(totals, names, text, season) {
  for (const row of parseCsv(text, LOG_COLUMNS)) {
    if (row.season_type !== 'regular-season') continue;
    const opponent = teamCode(row.matchup.split(' ').at(-1), season);
    const team = teamCode(row.team_abbreviation, season);
    for (const code of [team, opponent]) {
      if (!TEAMS[code]) throw new Error(`Unknown NBA team code: ${code}`);
    }
    names[row.player_id] = row.player_name;
    addGame(totals, row.player_id, { season, team, opponent, stats: gameStats(row) });
  }
}

/** Adds one season of ESPN totals, stored as one row per player, team and stat. */
export function addEspnSeason(espn, text, season) {
  for (const row of parseCsv(text, ['athlete_id', 'stat_name', 'display_value'])) {
    const player = (espn[row.athlete_id] ??= { first: season, stats: {} });
    const values = row.display_value.replaceAll(',', '').split('-');
    row.stat_name.split('-').forEach((name, i) => {
      const stat = ESPN_STATS[name];
      if (stat) player.stats[stat] = (player.stats[stat] ?? 0) + (Number(values[i]) || 0);
    });
  }
}

/** The position listed in the most seasons, or '' if there are none. */
export function usualPosition(counts) {
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] ?? '';
}

function checkStats(stats) {
  return {
    ...stats,
    missedShots: stats.fga - stats.fgm,
    missedThrees: stats.fg3a - stats.threes,
    missedFreeThrows: stats.fta - stats.freeThrows,
  };
}

export const nba = {
  key: 'nba',
  name: 'NBA',
  sport: 'NBA regular season',
  source: 'https://github.com/sportsdataverse/sportsdataverse-data/releases/tag/nba_stats_player_game_logs',
  sourceName: 'SportsDataverse, CC BY 4.0',
  templates: TEMPLATES,
  teams: TEAMS,
  opponents: Object.keys(TEAMS).filter((code) => !UNCLEAR_OPPONENTS.includes(code)),
  // From the year the first season started to the year the last one ended.
  years: (player) => `${player.first - 1}–${player.last}`,
  build,
};
