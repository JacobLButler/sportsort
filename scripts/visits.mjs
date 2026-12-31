// Shows visitors per day. Usage: npm run visits
// Needs the Netlify command-line tool, logged in, with this folder linked to the site.
import { execSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Counts entries named "<day>/<new or returning>/<id>", newest day first. */
export function countVisits(keys) {
  const days = {};
  for (const key of keys) {
    const [day, kind] = key.split('/');
    const count = (days[day] ??= { day, visitors: 0, new: 0, returning: 0 });
    count.visitors++;
    count[kind]++;
  }
  return Object.values(days).sort((a, b) => (a.day < b.day ? 1 : -1));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const output = execSync('netlify blobs:list visits --json', { encoding: 'utf8', maxBuffer: 1 << 28 });
  const days = countVisits((JSON.parse(output).blobs ?? []).map((blob) => blob.key));
  if (days.length) console.table(Object.fromEntries(days.map(({ day, ...counts }) => [day, counts])));
  else console.log('No visits yet.');
}
