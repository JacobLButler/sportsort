import { DayKey, previousDay } from './day';
import { MAX_ATTEMPTS } from './scoring';

export interface Stats {
  played: number;
  /** wins[0] counts puzzles solved on the first attempt, and so on. */
  wins: number[];
  streak: number;
  bestStreak: number;
  lastPlayed: DayKey | null;
}

export const EMPTY_STATS: Stats = {
  played: 0,
  wins: Array(MAX_ATTEMPTS).fill(0),
  streak: 0,
  bestStreak: 0,
  lastPlayed: null,
};

/**
 * Add a finished game. A streak counts days in a row solved; a loss or a missed
 * day ends it. Days already counted, or earlier than the last one, are ignored.
 */
export function recordGame(stats: Stats, day: DayKey, won: boolean, attempts: number): Stats {
  if (stats.lastPlayed !== null && day <= stats.lastPlayed) return stats;
  const streak = won ? currentStreak(stats, day) + 1 : 0;
  return {
    played: stats.played + 1,
    wins: stats.wins.map((n, i) => (won && i === attempts - 1 ? n + 1 : n)),
    streak,
    bestStreak: Math.max(stats.bestStreak, streak),
    lastPlayed: day,
  };
}

/** The streak to show today: still alive until a whole day has been missed. */
export function currentStreak(stats: Stats, today: DayKey): number {
  return stats.lastPlayed !== null && stats.lastPlayed >= previousDay(today) ? stats.streak : 0;
}

export function winRate(stats: Stats): number {
  const wins = stats.wins.reduce((a, b) => a + b, 0);
  return stats.played ? Math.round((100 * wins) / stats.played) : 0;
}

/** Checks data read back from localStorage, which could be anything. */
export function isStats(value: unknown): value is Stats {
  const s = value as Stats | null;
  return (
    typeof s === 'object' &&
    s !== null &&
    [s.played, s.streak, s.bestStreak].every(Number.isInteger) &&
    Array.isArray(s.wins) &&
    s.wins.length === MAX_ATTEMPTS &&
    s.wins.every(Number.isInteger) &&
    (s.lastPlayed === null || typeof s.lastPlayed === 'string')
  );
}
