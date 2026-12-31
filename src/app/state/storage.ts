import { Injectable, inject } from '@angular/core';
import { DayKey } from '../core/day';
import { Order } from '../core/puzzle';
import { EMPTY_STATS, Stats, isStats } from '../core/stats';
import { DayClock } from './day-clock';

export interface SavedGame {
  puzzleId: string;
  day: DayKey;
  order: Order;
  attempts: Order[];
}

const PREVIEW_PREFIX = 'sportsort-preview';

/** localStorage access. The game still works, unsaved, if storage is blocked or full. */
@Injectable({ providedIn: 'root' })
export class GameStorage {
  // Previewing other dates must not touch real progress or streaks.
  private readonly prefix = inject(DayClock).preview ? PREVIEW_PREFIX : 'sportsort';

  loadStats(): Stats {
    const stats = this.read('stats');
    return isStats(stats) ? stats : EMPTY_STATS;
  }

  saveStats(stats: Stats): void {
    this.write('stats', stats);
  }

  loadGame(): SavedGame | null {
    const game = this.read('game') as SavedGame | null;
    return game && Array.isArray(game.order) && Array.isArray(game.attempts) ? game : null;
  }

  saveGame(game: SavedGame): void {
    this.write('game', game);
  }

  /** The last day this device was counted as a visitor. */
  lastVisit(): DayKey | null {
    const day = this.read('visit');
    return typeof day === 'string' ? day : null;
  }

  saveLastVisit(day: DayKey): void {
    this.write('visit', day);
  }

  hasSeenHelp(): boolean {
    return this.read('seen-help') === true;
  }

  saveSeenHelp(): void {
    this.write('seen-help', true);
  }

  clearGame(): void {
    this.remove(`${this.prefix}:game`);
  }

  clearPreviewGame(): void {
    this.remove(`${PREVIEW_PREFIX}:game`);
  }

  clearStats(): void {
    this.remove(`${this.prefix}:stats`);
  }

  private remove(key: string): void {
    try {
      localStorage.removeItem(key);
    } catch {
      // Storage is blocked, so there is nothing to clear.
    }
  }

  private read(key: string): unknown {
    try {
      return JSON.parse(localStorage.getItem(`${this.prefix}:${key}`) ?? 'null');
    } catch {
      return null;
    }
  }

  private write(key: string, value: unknown): void {
    try {
      localStorage.setItem(`${this.prefix}:${key}`, JSON.stringify(value));
    } catch {
      // Private browsing or a full disk: carry on without saving.
    }
  }
}
