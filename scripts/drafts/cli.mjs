// Drafts puzzles for review. See "Drafting puzzles" in the README.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { validatePuzzles } from '../validate-puzzles.mjs';
import { loadLeague, localToday } from './data.mjs';
import { addDays, describe, makePuzzle } from './generate.mjs';
import { LEAGUES } from './leagues.mjs';

const PUZZLES = new URL('../../public/puzzles.json', import.meta.url);
const DRAFTS = new URL('../../drafts/drafts.json', import.meta.url);
const REVIEW = new URL('../../drafts/review.md', import.meta.url);

const readJson = (file) => JSON.parse(readFileSync(file, 'utf8'));
const writeJson = (file, value) => writeFileSync(file, JSON.stringify(value, null, 2) + '\n');
const byDate = (a, b) => (a.date < b.date ? -1 : 1);

function loadDrafts() {
  return existsSync(DRAFTS) ? readJson(DRAFTS) : { puzzles: [], rejected: [] };
}

function saveDrafts(drafts) {
  mkdirSync(new URL('.', DRAFTS), { recursive: true });
  drafts.puzzles.sort(byDate);
  writeJson(DRAFTS, drafts);
  writeFileSync(REVIEW, review(drafts.puzzles));
}

function review(puzzles) {
  const sections = puzzles.map((puzzle) => {
    const rows = [...puzzle.players]
      .sort((a, b) => b.value - a.value)
      .map((p, i) => `${i + 1}. ${p.name} (${p.context}): **${p.value.toLocaleString('en-US')}**`);
    const { check, counted } = describe(puzzle).category ?? {};
    const note = check
      ? 'Career totals match in both sources.'
      : counted
        ? 'Counted game by game. The related career totals match in both sources.'
        : '**Check by hand:** only one source has this stat.';
    return [`## ${puzzle.date}: ${puzzle.stat} (${puzzle.sport})`, '', ...rows, '', note].join('\n');
  });
  const intro = puzzles.length
    ? 'Contains answers. To replace one: `npm run reject -- <date>`. To publish: `npm run approve`.'
    : 'Nothing waiting for review.';
  return `# Puzzle drafts\n\n${intro}\n\n${sections.join('\n\n')}\n`;
}

async function loadData(options) {
  const entries = await Promise.all(
    LEAGUES.map(async (league) => [league.key, await loadLeague(league, options)]),
  );
  return Object.fromEntries(entries);
}

async function draft(args) {
  const days = Number(option(args, '--days') ?? 30);
  if (!Number.isInteger(days) || days < 1) throw new Error('--days must be a whole number above 0.');
  const published = readJson(PUZZLES).puzzles;
  const drafts = loadDrafts();
  const data = await loadData({ refresh: args.includes('--refresh') });

  // Carry on after the last puzzle, or from tomorrow if they have run out.
  const taken = [...published, ...drafts.puzzles].map((p) => p.date);
  let date = option(args, '--from') ?? addDays([localToday(), ...taken].sort().at(-1), 1);
  if (taken.includes(date)) throw new Error(`There is already a puzzle for ${date}.`);
  const options = { checkedOnly: args.includes('--checked-only') };
  const first = date;
  for (let i = 0; i < days; i++, date = addDays(date, 1)) {
    drafts.puzzles.push(
      makePuzzle(data, date, [...published, ...drafts.puzzles], drafts.rejected, options),
    );
  }
  saveDrafts(drafts);
  console.log(`Drafted ${days} puzzles from ${first}. Review them in drafts/review.md.`);
}

async function reject(dates) {
  if (!dates.length) throw new Error('Say which dates to replace: npm run reject -- 2027-01-05');
  const drafts = loadDrafts();
  const missing = dates.filter((d) => !drafts.puzzles.some((p) => p.date === d));
  if (missing.length) throw new Error(`No draft for ${missing.join(', ')}.`);
  const published = readJson(PUZZLES).puzzles;
  const data = await loadData();
  for (const date of dates) {
    const old = drafts.puzzles.find((p) => p.date === date);
    drafts.rejected.push(old.id);
    drafts.puzzles = drafts.puzzles.filter((p) => p !== old);
    const replacement = makePuzzle(data, date, [...published, ...drafts.puzzles], drafts.rejected);
    drafts.puzzles.push(replacement);
    console.log(`${date}: "${old.stat}" is now "${replacement.stat}".`);
  }
  saveDrafts(drafts);
}

function approve(args) {
  const through = option(args, '--through') ?? '9999-12-31';
  const drafts = loadDrafts();
  const approved = drafts.puzzles.filter((p) => p.date <= through);
  if (!approved.length) throw new Error('There are no drafts to approve.');
  const file = readJson(PUZZLES);
  file.puzzles = [...file.puzzles, ...approved].sort(byDate);
  const { errors } = validatePuzzles(file);
  if (errors.length) throw new Error(`Nothing was published:\n${errors.join('\n')}`);
  writeJson(PUZZLES, file);
  drafts.puzzles = drafts.puzzles.filter((p) => p.date > through);
  saveDrafts(drafts);
  console.log(`Added ${approved.length} puzzles to public/puzzles.json.`);
}

function option(args, name) {
  const i = args.indexOf(name);
  if (i < 0) return undefined;
  if (!args[i + 1]) throw new Error(`${name} needs a value.`);
  return args[i + 1];
}

const [command, ...args] = process.argv.slice(2);
try {
  if (command === 'draft') await draft(args);
  else if (command === 'reject') await reject(args);
  else if (command === 'approve') approve(args);
  else throw new Error('Use draft, reject or approve.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
