// Checks public/puzzles.json. Usage: npm run validate [-- path/to/file.json]
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const PLAYER_COUNT = 6;
const isText = (v) => typeof v === 'string' && v.trim() !== '';

function isDate(v) {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const date = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(v);
}

function parseUrl(v) {
  try {
    const url = new URL(v);
    return ['http:', 'https:'].includes(url.protocol) ? url : null;
  } catch {
    return null;
  }
}

/** Returns { errors, warnings }, each a list of messages. */
export function validatePuzzles(file) {
  const errors = [];
  const warnings = [];
  if (!Array.isArray(file?.puzzles)) {
    return { errors: ['The file must contain a "puzzles" array.'], warnings };
  }

  const ids = new Set();
  const dates = new Set();

  file.puzzles.forEach((puzzle, i) => {
    const label = isText(puzzle?.id) ? puzzle.id : `puzzle #${i + 1}`;
    const fail = (message) => errors.push(`${label}: ${message}`);
    if (typeof puzzle !== 'object' || puzzle === null) return fail('is not an object');

    for (const key of ['id', 'sport', 'stat']) {
      if (!isText(puzzle[key])) fail(`missing "${key}"`);
    }
    if (isText(puzzle.id)) {
      if (ids.has(puzzle.id)) fail('duplicate id');
      ids.add(puzzle.id);
    }

    for (const key of ['date', 'asOf']) {
      if (!isDate(puzzle[key])) fail(`"${key}" must be a real date as YYYY-MM-DD`);
    }
    if (isDate(puzzle.date)) {
      if (dates.has(puzzle.date)) fail(`duplicate date ${puzzle.date}`);
      dates.add(puzzle.date);
      if (isDate(puzzle.asOf) && puzzle.asOf > puzzle.date) {
        fail('"asOf" is later than the puzzle date');
      }
    }

    if (!isText(puzzle.source)) {
      fail('missing "source"');
    } else {
      const url = parseUrl(puzzle.source);
      if (!url) fail('"source" must be an http(s) URL');
      else if (url.hostname === 'example.com' && puzzle.sample !== true) {
        fail('"source" is still the example.com placeholder');
      }
    }
    for (const key of ['sourceName', 'credit']) {
      if (key in puzzle && !isText(puzzle[key])) fail(`"${key}" is empty`);
    }
    if ('sample' in puzzle && typeof puzzle.sample !== 'boolean') {
      fail('"sample" must be true or false');
    }

    if (!Array.isArray(puzzle.players)) return fail('missing "players"');
    if (puzzle.players.length !== PLAYER_COUNT) {
      fail(`needs exactly ${PLAYER_COUNT} players, has ${puzzle.players.length}`);
    }

    const names = new Set();
    const byValue = new Map();
    puzzle.players.forEach((player, j) => {
      const who = isText(player?.name) ? player.name : `player #${j + 1}`;
      if (!isText(player?.name)) fail(`${who} is missing "name"`);
      else if (names.has(player.name)) fail(`${who} is listed twice`);
      else names.add(player.name);
      if (!isText(player?.context)) fail(`${who} is missing "context"`);
      if (!Number.isFinite(player?.value)) return fail(`${who} needs a numeric "value"`);
      if (byValue.has(player.value)) {
        fail(`tie: ${byValue.get(player.value)} and ${who} both have ${player.value}`);
      } else {
        byValue.set(player.value, who);
      }
    });
  });

  const sorted = [...dates].sort();
  for (let i = 1; i < sorted.length; i++) {
    const days = (Date.parse(sorted[i]) - Date.parse(sorted[i - 1])) / 86_400_000;
    if (days > 1) {
      warnings.push(`No puzzle between ${sorted[i - 1]} and ${sorted[i]}: this breaks every streak.`);
    }
  }
  return { errors, warnings };
}

function main() {
  const path = process.argv[2] ?? new URL('../public/puzzles.json', import.meta.url);
  let file;
  try {
    file = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    console.error(`Could not read puzzles: ${error.message}`);
    process.exitCode = 1;
    return;
  }
  const { errors, warnings } = validatePuzzles(file);
  warnings.forEach((w) => console.warn(`Warning: ${w}`));
  errors.forEach((e) => console.error(`Error: ${e}`));
  if (errors.length) {
    console.error(`\n${errors.length} error(s) found.`);
    process.exitCode = 1;
  } else {
    console.log(`${file.puzzles.length} puzzle(s) OK.`);
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();
