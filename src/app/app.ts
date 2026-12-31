import {
  ChangeDetectionStrategy,
  Component,
  afterNextRender,
  computed,
  inject,
  isDevMode,
  viewChild,
} from '@angular/core';
import { AttemptGrid } from './components/attempt-grid';
import { Board } from './components/board';
import { Result } from './components/result';
import { DevTools } from './components/dev-tools';
import { HelpDialog } from './components/help-dialog';
import { Logo } from './components/logo';
import { Reveal } from './components/reveal';
import { StatsDialog } from './components/stats-dialog';
import { GameStore } from './state/game-store';
import { GameStorage } from './state/storage';
import { VisitCounter } from './state/visit-counter';

@Component({
  selector: 'app-root',
  imports: [AttemptGrid, Board, DevTools, HelpDialog, Logo, Result, Reveal, StatsDialog],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './app.html',
  styleUrl: './app.css',
})
export class App {
  protected readonly store = inject(GameStore);

  private readonly storage = inject(GameStorage);

  protected readonly helpDialog = viewChild.required(HelpDialog);

  constructor() {
    inject(VisitCounter);
    // First visit: explain the game.
    afterNextRender(() => {
      if (this.storage.hasSeenHelp()) return;
      this.storage.saveSeenHelp();
      this.helpDialog().open();
    });
  }

  protected readonly devMode = isDevMode();

  protected readonly status = computed(() => {
    const left = this.store.attemptsLeft();
    const remaining = `${left} ${left === 1 ? 'attempt' : 'attempts'} left`;
    const last = this.store.marks().at(-1);
    return last ? `${last.filter(Boolean).length} of ${last.length} correct. ${remaining}.` : `${remaining}.`;
  });
}
