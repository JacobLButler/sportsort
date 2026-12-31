import { DOCUMENT } from '@angular/common';
import { Injectable, inject, isDevMode, signal } from '@angular/core';
import { DayKey, localDay, msUntilLocalMidnight } from '../core/day';

/** Today's date on the player's clock. Updates itself at local midnight. */
@Injectable({ providedIn: 'root' })
export class DayClock {
  private readonly document = inject(DOCUMENT);

  /** During development, ?date=YYYY-MM-DD plays another day's puzzle. */
  readonly preview = this.readPreview();

  private readonly day = signal<DayKey>(this.preview ?? localDay(new Date()));
  readonly today = this.day.asReadonly();

  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    if (this.preview) return;
    this.tick();
    // Timers stop while a phone sleeps, so check again whenever the page is shown.
    this.document.addEventListener('visibilitychange', () => {
      if (this.document.visibilityState === 'visible') this.tick();
    });
  }

  private tick(): void {
    const now = new Date();
    this.day.set(localDay(now));
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.tick(), msUntilLocalMidnight(now) + 50);
  }

  private readPreview(): DayKey | null {
    if (!isDevMode()) return null;
    const date = new URLSearchParams(this.document.location.search).get('date');
    return date && /^\d{4}-\d{2}-\d{2}$/.test(date) ? date : null;
  }
}
