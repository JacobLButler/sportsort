import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, signal } from '@angular/core';
import { DayClock } from '../state/day-clock';
import { PuzzleLoader } from '../state/puzzle-loader';
import { GameStorage } from '../state/storage';

/** Testing shortcuts. Only shown in development; see App. */
@Component({
  selector: 'app-dev-tools',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <p>Development only: {{ clock.today() }}{{ clock.preview ? ' (preview)' : '' }}</p>
    <div>
      <button type="button" class="button" (click)="replay()">Replay</button>
      <button type="button" class="button" (click)="next()">Next puzzle</button>
      <button type="button" class="button" (click)="clearStats()">Clear stats</button>
    </div>
    <p role="status">{{ message() }}</p>
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.5rem;
      margin-top: 2rem;
      padding-top: 0.75rem;
      border-top: 2px dashed var(--rail);
      font-size: 0.875rem;
      color: var(--ink-soft);
    }
    div {
      display: flex;
      flex-wrap: wrap;
      gap: 0.5rem;
    }
    .button {
      min-height: 2.75rem;
      padding: 0 0.875rem;
      font-size: 0.9375rem;
    }
  `,
})
export class DevTools {
  protected readonly clock = inject(DayClock);
  private readonly loader = inject(PuzzleLoader);
  private readonly storage = inject(GameStorage);
  private readonly location = inject(DOCUMENT).location;

  protected readonly message = signal('');

  protected replay(): void {
    this.storage.clearGame();
    this.location.reload();
  }

  /** Opens the next date that has a puzzle, going back to the first after the last. */
  protected async next(): Promise<void> {
    try {
      const dates = (await this.loader.loadAll(true)).map((p) => p.date).sort();
      const date = dates.find((d) => d > this.clock.today()) ?? dates[0];
      if (!date) throw new Error('No puzzles');
      this.storage.clearPreviewGame();
      this.location.search = `?date=${date}`;
    } catch {
      this.message.set('Could not load the puzzles.');
    }
  }

  protected clearStats(): void {
    this.storage.clearStats();
    this.location.reload();
  }
}
