import { ChangeDetectionStrategy, Component, viewChild } from '@angular/core';
import { MAX_ATTEMPTS } from '../core/scoring';
import { Dialog } from './dialog';

@Component({
  selector: 'app-help-dialog',
  imports: [Dialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-dialog heading="How to play" closeLabel="Got it">
      <ol>
        <li>Put the six players in order for the day’s stat, <strong>highest at the top</strong>.</li>
        <li>Drag a player to move them, or tap two players to swap them.</li>
        <li>
          Press <strong>Check order</strong>. Anyone in the right place turns
          <strong class="right">green</strong> and stays there.
        </li>
        <li>You have {{ attempts }} attempts. After that, all the numbers are shown.</li>
      </ol>
      <p>There’s a new puzzle every day at midnight. Solve them day after day to build a streak.</p>
      <p class="small">
        Stats are regular season only, for retired players. SportSort isn’t connected with the NFL,
        NBA or MLB. Each result shows where its numbers came from.
      </p>
    </app-dialog>
  `,
  styles: `
    ol {
      display: grid;
      gap: 0.625rem;
      margin: 0;
      padding-left: 1.25rem;
    }
    li::marker {
      font-weight: 600;
    }
    .right {
      padding: 0 0.375rem;
      border-radius: 0.25rem;
      background: var(--right);
      color: var(--on-right);
    }
    .small {
      font-size: 0.875rem;
      color: var(--ink-soft);
    }
  `,
})
export class HelpDialog {
  protected readonly attempts = MAX_ATTEMPTS;
  private readonly dialog = viewChild.required(Dialog);

  open(): void {
    this.dialog().open();
  }
}
