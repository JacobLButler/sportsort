import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { DayKey } from '../core/day';
import { Order, Puzzle, solutionOf, startingOrder } from '../core/puzzle';
import {
  MAX_ATTEMPTS,
  Marks,
  moveSlot,
  outcomeOf,
  scoreAttempt,
  swapSlots,
} from '../core/scoring';
import { currentStreak, recordGame } from '../core/stats';
import { DayClock } from './day-clock';
import { PuzzleLoader } from './puzzle-loader';
import { GameStorage } from './storage';

export type LoadState = 'loading' | 'ready' | 'none' | 'error';

@Injectable({ providedIn: 'root' })
export class GameStore {
  private readonly clock = inject(DayClock);
  private readonly loader = inject(PuzzleLoader);
  private readonly storage = inject(GameStorage);

  readonly loadState = signal<LoadState>('loading');
  readonly puzzle = signal<Puzzle | null>(null);
  readonly order = signal<Order>([]);
  readonly attempts = signal<readonly Order[]>([]);
  readonly stats = signal(this.storage.loadStats());
  /** True only when the game ended on this visit, so a reload skips the count-up. */
  readonly endedNow = signal(false);

  readonly solution = computed<Order>(() => {
    const puzzle = this.puzzle();
    return puzzle ? solutionOf(puzzle) : [];
  });
  readonly marks = computed(() => this.attempts().map((a) => scoreAttempt(a, this.solution())));
  readonly outcome = computed(() => outcomeOf(this.marks()));
  readonly locked = computed<Marks>(() => this.marks().at(-1) ?? this.solution().map(() => false));
  readonly attemptsLeft = computed(() => MAX_ATTEMPTS - this.attempts().length);
  readonly streak = computed(() => currentStreak(this.stats(), this.clock.today()));

  /** Re-sending the last wrong order would only waste an attempt. */
  readonly canSubmit = computed(
    () => this.outcome() === 'playing' && !sameOrder(this.order(), this.attempts().at(-1)),
  );

  /** Midnight passed while a game was on screen; the player chooses when to move on. */
  readonly newPuzzleReady = computed(() => {
    const puzzle = this.puzzle();
    return puzzle !== null && puzzle.date !== this.clock.today();
  });

  constructor() {
    effect(() => {
      const today = this.clock.today();
      untracked(() => {
        if (!this.started()) void this.open(today);
      });
    });
  }

  openToday(): Promise<void> {
    return this.open(this.clock.today());
  }

  swap(a: number, b: number): void {
    this.setOrder(swapSlots(this.order(), this.locked(), a, b));
  }

  move(from: number, to: number): void {
    this.setOrder(moveSlot(this.order(), this.locked(), from, to));
  }

  submit(): void {
    const puzzle = this.puzzle();
    if (!puzzle || !this.canSubmit()) return;
    this.attempts.update((attempts) => [...attempts, this.order()]);
    this.save();
    if (this.outcome() !== 'playing') {
      this.endedNow.set(true);
      this.record(puzzle.date);
    }
  }

  private async open(day: DayKey): Promise<void> {
    this.puzzle.set(null);
    this.loadState.set('loading');
    let puzzle: Puzzle | null;
    try {
      puzzle = await this.loader.load(day);
    } catch {
      if (day === this.clock.today()) this.loadState.set('error');
      return;
    }
    if (day !== this.clock.today()) return; // Midnight passed; a newer load is running.

    const saved = puzzle && this.savedGameFor(puzzle);
    this.order.set(saved ? saved.order : puzzle ? startingOrder(puzzle) : []);
    this.attempts.set(saved ? saved.attempts : []);
    this.endedNow.set(false);
    this.puzzle.set(puzzle);
    this.loadState.set(puzzle ? 'ready' : 'none');
  }

  private started(): boolean {
    const puzzle = this.puzzle();
    if (!puzzle) return false;
    return this.attempts().length > 0 || !sameOrder(this.order(), startingOrder(puzzle));
  }

  private savedGameFor(puzzle: Puzzle) {
    const saved = this.storage.loadGame();
    if (saved?.puzzleId !== puzzle.id) return null;
    // Start over if the puzzle's players were edited after the game was saved.
    const names = solutionOf(puzzle);
    const valid = [saved.order, ...saved.attempts].every(
      (o) => Array.isArray(o) && o.length === names.length && names.every((n) => o.includes(n)),
    );
    return valid ? saved : null;
  }

  private setOrder(order: Order): void {
    if (this.outcome() !== 'playing' || sameOrder(order, this.order())) return;
    this.order.set(order);
    this.save();
  }

  private save(): void {
    const puzzle = this.puzzle();
    if (!puzzle) return;
    this.storage.saveGame({
      puzzleId: puzzle.id,
      day: puzzle.date,
      order: this.order(),
      attempts: [...this.attempts()],
    });
  }

  private record(day: DayKey): void {
    // Read from storage again in case another tab has saved since.
    const stats = recordGame(
      this.storage.loadStats(),
      day,
      this.outcome() === 'won',
      this.attempts().length,
    );
    this.stats.set(stats);
    this.storage.saveStats(stats);
  }
}

function sameOrder(a: Order, b: Order | undefined): boolean {
  return b !== undefined && a.length === b.length && a.every((name, i) => name === b[i]);
}
