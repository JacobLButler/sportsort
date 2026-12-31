import { Injectable, effect, inject, isDevMode } from '@angular/core';
import { DayClock } from './day-clock';
import { GameStorage } from './storage';

/** Tells the site that someone played today. Sends the date and whether they've been before. */
@Injectable({ providedIn: 'root' })
export class VisitCounter {
  private readonly clock = inject(DayClock);
  private readonly storage = inject(GameStorage);

  constructor() {
    if (isDevMode()) return;
    effect(() => void this.count(this.clock.today()));
  }

  private async count(day: string): Promise<void> {
    const last = this.storage.lastVisit();
    if (last === day) return;
    this.storage.saveLastVisit(day);
    // If storage is blocked, every reload would count again, so don't count at all.
    if (this.storage.lastVisit() !== day) return;
    try {
      await fetch('/api/visit', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ day, returning: last !== null }),
        keepalive: true,
      });
    } catch {
      // Missing a visit doesn't matter to the player.
    }
  }
}
