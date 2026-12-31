import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
  viewChild,
} from '@angular/core';
import { formatDay } from '../core/day';
import { Puzzle } from '../core/puzzle';
import { shareText } from '../core/share';
import { GameStore } from '../state/game-store';
import { AttemptGrid } from './attempt-grid';

@Component({
  selector: 'app-result',
  imports: [AttemptGrid],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="summary">
      <div>
        <h2 #heading tabindex="-1">{{ title() }}</h2>
        <p>{{ streakText() }}</p>
      </div>
      <app-attempt-grid [marks]="store.marks()" />
    </div>
    <button type="button" class="button primary" (click)="share()">Share result</button>
    <p class="note" role="status">{{ shareStatus() }}</p>
    @if (manualCopy()) {
      <pre>{{ text() }}</pre>
    }
    <p class="note">
      Correct as of {{ asOf() }}.
      <a [href]="puzzle().source" target="_blank" rel="noopener">{{ sourceText() }}</a>
    </p>
    @if (puzzle().credit; as credit) {
      <p class="note">{{ credit }}</p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.75rem;
    }
    .summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 1rem;
    }
    h2:focus {
      outline: none;
    }
    .note {
      font-size: 0.875rem;
      color: var(--ink-soft);
    }
    .note:empty {
      display: none;
    }
    pre {
      margin: 0;
      padding: 0.75rem;
      border-radius: 0.5rem;
      background: var(--card);
      font: inherit;
      user-select: all;
    }
  `,
})
export class Result {
  protected readonly store = inject(GameStore);
  readonly puzzle = input.required<Puzzle>();

  /** Wherever the game is hosted, so it stays right if the address changes. */
  private readonly siteUrl = inject(DOCUMENT).location.origin;

  protected readonly shareStatus = signal('');
  protected readonly manualCopy = signal(false);
  protected readonly text = computed(() => shareText(this.puzzle().date, this.store.marks(), this.siteUrl));
  protected readonly asOf = computed(() => formatDay(this.puzzle().asOf));
  protected readonly sourceText = computed(() => {
    const name = this.puzzle().sourceName;
    return name ? `Source: ${name}` : 'Source';
  });
  protected readonly title = computed(() =>
    this.store.outcome() === 'won'
      ? ['Solved first time', 'Solved in two', 'Solved in three'][this.store.attempts().length - 1]
      : 'Out of attempts',
  );
  protected readonly streakText = computed(() => {
    const days = this.store.streak();
    const next = 'New puzzle at midnight.';
    return days ? `${days}-day streak. ${next}` : next;
  });

  private readonly heading = viewChild.required<ElementRef<HTMLElement>>('heading');

  constructor() {
    // The Check button has just gone, so move focus to the outcome.
    afterNextRender(() => {
      if (this.store.endedNow()) this.heading().nativeElement.focus({ preventScroll: true });
    });
  }

  protected async share(): Promise<void> {
    const text = this.text();
    // Phones get the share sheet. Desktop share dialogs are clumsy, so copy there.
    if (navigator.share && matchMedia('(pointer: coarse)').matches) {
      try {
        await navigator.share({ text });
        return;
      } catch (error) {
        if ((error as DOMException).name === 'AbortError') return;
      }
    }
    try {
      await navigator.clipboard.writeText(text);
      this.shareStatus.set('Copied. Paste it anywhere.');
    } catch {
      this.manualCopy.set(true);
      this.shareStatus.set('Copying is blocked here. Select the text below instead.');
    }
  }
}
