import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { PLAYERS_PER_PUZZLE } from '../core/puzzle';
import { Marks, MAX_ATTEMPTS } from '../core/scoring';

/** One row of squares per attempt. Unused attempts show as outlines. */
@Component({
  selector: 'app-attempt-grid',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @for (row of rows(); track $index) {
      <div class="row">
        @for (state of row; track $index) {
          <span [class]="state"></span>
        }
      </div>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 0.25rem;
    }
    .row {
      display: flex;
      gap: 0.25rem;
    }
    span {
      width: 0.875rem;
      height: 0.875rem;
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

  protected readonly rows = computed(() =>
    Array.from({ length: MAX_ATTEMPTS }, (_, i) =>
      Array.from({ length: PLAYERS_PER_PUZZLE }, (_, j) => {
        const row = this.marks()[i];
        return !row ? 'unused' : row[j] ? 'right' : 'wrong';
      }),
    ),
  );
}
