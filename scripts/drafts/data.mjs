// Shared download, CSV and caching helpers for the league files.
import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { Readable } from 'node:stream';
import { createInflateRaw, gunzipSync } from 'node:zlib';

const CACHE_DIR = new URL('../../.cache/drafts/', import.meta.url);
const CACHE_DAYS = 7;
const PARALLEL = 8;

/** Parses CSV into objects holding only the named columns; fails if one is missing. */
export function parseCsv(text, columns) {
  const lines = text.trim().split(/\r?\n/);
  const header = splitRow(lines[0]);
  const wanted = columns.map((name) => {
    const index = header.indexOf(name);
    if (index < 0) throw new Error(`The data no longer has a "${name}" column.`);
    return [name, index];
  });
  return lines.slice(1).map((line) => {
    const cells = splitRow(line);
    return Object.fromEntries(wanted.map(([name, index]) => [name, cells[index] ?? '']));
  });
}

function splitRow(line) {
  if (!line.includes('"')) return line.split(',');
  const cells = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (c === '"' && quoted && line[i + 1] === '"') {
      cell += '"';
      i++;
    } else if (c === '"') quoted = !quoted;
    else if (c === ',' && !quoted) {
      cells.push(cell);
      cell = '';
    } else cell += c;
  }
  return [...cells, cell];
}

/** Downloads text files a few at a time. Optional files that don't exist come back as null. */
export async function downloadAll(files) {
  const results = [];
  const queue = files.map((file, i) => ({ ...file, i }));
  const worker = async () => {
    for (let file = queue.shift(); file; file = queue.shift()) {
      results[file.i] = await download(file);
    }
  };
  await Promise.all(Array.from({ length: PARALLEL }, worker));
  return results;
}

async function download({ url, optional = false }) {
  const response = await fetch(url, { signal: AbortSignal.timeout(120_000) });
  if (response.status === 404 && optional) return null;
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  return (url.endsWith('.gz') ? gunzipSync(bytes) : bytes).toString('utf8');
}

/** Downloads a zip file, which may be large. */
export async function downloadZip(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(600_000) });
  if (!response.ok) throw new Error(`${url}: HTTP ${response.status}`);
  return Buffer.from(await response.arrayBuffer());
}

/** Streams the lines of the first file in a zip. Unzipped, some are too big to hold as text. */
export function zipLines(zip) {
  if (zip.readUInt32LE(0) !== 0x04034b50 || zip.readUInt16LE(8) !== 8) {
    throw new Error('The download is not the kind of zip file expected.');
  }
  const start = 30 + zip.readUInt16LE(26) + zip.readUInt16LE(28);
  // The compressed data marks its own end, so what follows it in the zip is ignored.
  const input = Readable.from([zip.subarray(start)]).pipe(createInflateRaw());
  return createInterface({ input, crlfDelay: Infinity });
}

export function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/** Adds one game to a player's running totals. */
export function addGame(totals, id, { season, team, opponent, stats }) {
  const player = (totals[id] ??= {
    first: season, last: season, games: 0, teams: {}, stats: {}, against: {},
  });
  player.last = season;
  player.games++;
  player.teams[team] = (player.teams[team] ?? 0) + 1;
  const against = (player.against[opponent] ??= {});
  for (const [name, value] of Object.entries(stats)) {
    if (!value) continue;
    player.stats[name] = (player.stats[name] ?? 0) + value;
    against[name] = (against[name] ?? 0) + value;
  }
}

export function localToday() {
  const now = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/** A league's career totals. Downloaded again after a week, or when its file changes. */
export async function loadLeague(league, { refresh = false } = {}) {
  const file = new URL(`${league.key}.json`, CACHE_DIR);
  const signature = readFileSync(new URL(`${league.key}.mjs`, import.meta.url), 'utf8');
  if (!refresh && existsSync(file) && Date.now() - statSync(file).mtimeMs < CACHE_DAYS * 86_400_000) {
    const cached = JSON.parse(readFileSync(file, 'utf8'));
    if (cached.signature === signature) return cached;
  }
  console.log(`Downloading ${league.name} data...`);
  const data = { signature, fetched: localToday(), ...(await league.build()) };
  mkdirSync(CACHE_DIR, { recursive: true });
  writeFileSync(file, JSON.stringify(data));
  return data;
}
