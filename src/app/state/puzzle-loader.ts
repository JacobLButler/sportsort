import { Injectable, inject } from '@angular/core';
import { DayKey } from '../core/day';
import { Puzzle, PuzzleFile } from '../core/puzzle';
import { DayClock } from './day-clock';

@Injectable({ providedIn: 'root' })
export class PuzzleLoader {
  private readonly clock = inject(DayClock);

  /** The puzzle for a day, or null if none is scheduled. Rejects if loading fails. */
  async load(day: DayKey): Promise<Puzzle | null> {
    // Previews are development-only and can show puzzles that aren't approved yet.
    const puzzles = await this.loadAll(this.clock.preview !== null);
    return puzzles.find((p) => p.date === day) ?? null;
  }

  async loadAll(includeDrafts: boolean): Promise<Puzzle[]> {
    const published = await this.fetchPuzzles('puzzles.json');
    if (!includeDrafts) return published;
    // There may be no drafts, and the drafts file is only served in development.
    const drafts = await this.fetchPuzzles('drafts/drafts.json').catch(() => []);
    return [...published, ...drafts];
  }

  private async fetchPuzzles(path: string): Promise<Puzzle[]> {
    // no-cache revalidates each time, so newly added puzzles show up.
    const response = await fetch(path, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`Could not load ${path}: HTTP ${response.status}`);
    return ((await response.json()) as PuzzleFile).puzzles;
  }
}
