import { DayKey, formatDay } from './day';
import { Marks, MAX_ATTEMPTS, outcomeOf } from './scoring';

/** Spoiler-free result with a link to play: no sport, stat, names or values. */
export function shareText(day: DayKey, marks: readonly Marks[], url: string, locale?: string): string {
  const score = outcomeOf(marks) === 'won' ? marks.length : 'X';
  const rows = marks.map((row) => row.map((ok) => (ok ? '🟩' : '⬜')).join(''));
  return [`SportSort, ${formatDay(day, locale)}: ${score}/${MAX_ATTEMPTS}`, ...rows, url].join('\n');
}
