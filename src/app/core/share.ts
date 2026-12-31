import { DayKey, formatDay } from './day';
import { Marks, MAX_ATTEMPTS, outcomeOf } from './scoring';

/** Spoiler-free result: no sport, stat, names or values. */
export function shareText(day: DayKey, marks: readonly Marks[], locale?: string): string {
  const score = outcomeOf(marks) === 'won' ? marks.length : 'X';
  const rows = marks.map((row) => row.map((ok) => (ok ? '🟩' : '⬜')).join(''));
  return [`SportSort, ${formatDay(day, locale)}: ${score}/${MAX_ATTEMPTS}`, ...rows].join('\n');
}
