import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PLAYERS_PER_PUZZLE } from '../core/puzzle';
import { Marks, MAX_ATTEMPTS } from '../core/scoring';

/** One column of squares per attempt, top to bottom like the players. Unused attempts show as outlines. */
@Component({
  selector: 'app-attempt-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (column of columns(); track $index) {
      <div class="column">
        @for (state of column; track $index) {
          <span [class]="state"></span>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: flex;
      gap: 0.25rem;
    }
    .column {
      display: grid;
      gap: 0.1875rem;
    }
    span {
      width: 0.6875rem;
      height: 0.6875rem;
      border: 2px solid var(--rail);
      border-radius: 0.1875rem;
    }
    .right {
      background: var(--right);
      border-color: var(--right);
    }
    .wrong {
      background: var(--rail);
    }
  `,
  host: { 'aria-hidden': 'true' },
})
export class AttemptGrid {
  readonly marks = input.required<readonly Marks[]>();

  protected readonly columns = computed(() =>
    Array.from({ length: MAX_ATTEMPTS }, (_, i) =>
      Array.from({ length: PLAYERS_PER_PUZZLE }, (_, j) => {
        const attempt = this.marks()[i];
        return !attempt ? 'unused' : attempt[j] ? 'right' : 'wrong';
      }),
    ),
  );
}
