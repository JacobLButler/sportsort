import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  viewChild,
} from '@angular/core';
import { winRate } from '../core/stats';
import { GameStore } from '../state/game-store';

@Component({
  selector: 'app-stats-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog aria-labelledby="stats-title" (click)="closeOnBackdrop($event)">
      <div class="body">
        <h2 id="stats-title">Your stats</h2>
        <dl>
          @for (row of rows(); track row.label) {
            <div>
              <dt>{{ row.label }}</dt>
              <dd>{{ row.value }}</dd>
            </div>
          }
        </dl>
        <button type="button" class="button" (click)="dialog.close()">Close</button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(22rem, calc(100vw - 2rem));
      padding: 0;
      border: 0;
      border-radius: 0.75rem;
      background: var(--card);
      color: var(--ink);
    }
    dialog::backdrop {
      background: rgb(0 0 0 / 0.5);
    }
    .body {
      display: grid;
      gap: 1rem;
      padding: 1.25rem;
    }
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
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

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
    this.dialog().nativeElement.showModal();
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
