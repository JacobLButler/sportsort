/** A calendar date as YYYY-MM-DD. These compare correctly as plain strings. */
export type DayKey = string;

/** The calendar date on the player's own clock (not UTC). */
export function localDay(now: Date): DayKey {
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** Works on days that are 23 or 25 hours long because of daylight saving. */
export function msUntilLocalMidnight(now: Date): number {
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return midnight.getTime() - now.getTime();
}

export function previousDay(day: DayKey): DayKey {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d - 1)).toISOString().slice(0, 10);
}

/** For example "28 Dec 2026", in the player's language. */
export function formatDay(day: DayKey, locale?: string): string {
  return new Date(`${day}T00:00:00Z`).toLocaleDateString(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}
