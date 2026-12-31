// Counts visitors: one empty entry per device per day, with nothing that identifies anyone.
// Separate entries can't overwrite each other when people arrive at the same moment.
// Read the totals with `npm run visits`.
import { getStore } from '@netlify/blobs';

/** The visitor's own date, which can be a day either side of UTC. */
export function isRecentDay(day, now = Date.now()) {
  if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  return Math.abs(Date.parse(`${day}T12:00:00Z`) - now) < 48 * 3_600_000;
}

export default async (request, context) => {
  const visit = await request.json().catch(() => null);
  if (!isRecentDay(visit?.day)) return new Response(null, { status: 400 });
  // Deploy previews don't count.
  if (context.deploy?.context === 'production') {
    const kind = visit.returning === true ? 'returning' : 'new';
    await getStore('visits').set(`${visit.day}/${kind}/${crypto.randomUUID()}`, '1');
  }
  return new Response(null, { status: 204 });
};

export const config = {
  path: '/api/visit',
  method: 'POST',
  rateLimit: { action: 'rate_limit', aggregateBy: ['ip', 'domain'], windowSize: 60, windowLimit: 30 },
};
