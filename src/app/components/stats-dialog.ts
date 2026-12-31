import { ChangeDetectionStrategy, Component, computed, inject, viewChild } from '@angular/core';
import { winRate } from '../core/stats';
import { GameStore } from '../state/game-store';
import { Dialog } from './dialog';

@Component({
  selector: 'app-stats-dialog',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog heading="Your stats">
      <dl>
        @for (row of rows(); track row.label) {
          <div>
            <dt>{{ row.label }}</dt>
            <dd>{{ row.value }}</dd>
          </div>
        }
      </dl>
    </app-dialog>
  `,
  styles: `
    dl {
      margin: 0;
    }
    dl div {
      display: flex;
      align-items: baseline;
      justify-content: space-between;
      padding: 0.375rem 0;
      border-bottom: 1px solid var(--rail);
    }
    dd {
      margin: 0;
      font: 700 1.5rem/1 var(--display);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class StatsDialog {
  private readonly store = inject(GameStore);
  private readonly dialog = viewChild.required(Dialog);

  protected readonly rows = computed(() => {
    const stats = this.store.stats();
    return [
      { label: 'Current streak', value: this.store.streak() },
      { label: 'Best streak', value: stats.bestStreak },
      { label: 'Played', value: stats.played },
      { label: 'Solved', value: `${winRate(stats)}%` },
      ...stats.wins.map((n, i) => ({ label: `Solved on attempt ${i + 1}`, value: n })),
    ];
  });

  open(): void {
    this.dialog().open();
  }
}
