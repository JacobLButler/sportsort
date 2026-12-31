import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnInit,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Puzzle } from '../core/puzzle';
import { Marks } from '../core/scoring';

const COUNT_MS = 900;
const PAUSE_MS = 250;

/** The correct order, with values counting up one at a time from last to 1st. */
@Component({
  selector: 'app-reveal',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="ladder" aria-label="Correct order, highest first">
      @for (player of players(); track player.name; let i = $index) {
        <li class="rung">
          <span class="rank" aria-hidden="true">{{ i + 1 }}</span>
          <div class="card" [class.right]="marks()[i]">
            @if (marks()[i] || i >= current()) {
              <span class="who">
                <span class="name">{{ player.name }}</span>
                <span class="context">{{ player.context }}</span>
              </span>
            } @else {
              <span class="who name" aria-hidden="true">?</span>
            }
            @if (i >= current()) {
              <span class="value" aria-hidden="true">{{
                format(i === current() ? counter() : player.value)
              }}</span>
              <span class="visually-hidden">{{ format(player.value) }}</span>
            }
          </div>
        </li>
      }
    </ol>
  `,
  styles: `
    .value {
      font: 700 1.875rem/1 var(--display);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export class Reveal implements OnInit {
  readonly puzzle = input.required<Puzzle>();
  /** Which slots the player had right at the end. */
  readonly marks = input.required<Marks>();
  readonly animate = input.required<boolean>();

  /** The slot being counted. Slots below it are done; 0 with a full counter is the end. */
  protected readonly current = signal(0);
  protected readonly counter = signal(0);
  protected readonly players = computed(() =>
    [...this.puzzle().players].sort((a, b) => b.value - a.value),
  );

  private readonly numbers = computed(() => {
    const decimals = this.puzzle().players.map((p) => (String(p.value).split('.')[1] ?? '').length);
    const digits = Math.max(...decimals);
    return new Intl.NumberFormat(undefined, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    });
  });

  private frame = 0;

  constructor() {
    inject(DestroyRef).onDestroy(() => cancelAnimationFrame(this.frame));
  }

  ngOnInit(): void {
    if (!this.animate() || matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.counter.set(this.players()[0].value);
      return;
    }
    const last = this.players().length - 1;
    this.current.set(last + 1);
    const start = performance.now();
    const step = (now: number) => {
      const elapsed = Math.max(0, now - start - PAUSE_MS);
      const index = Math.floor(elapsed / (COUNT_MS + PAUSE_MS));
      const slot = Math.max(0, last - index);
      const time = index > last ? 1 : (elapsed % (COUNT_MS + PAUSE_MS)) / COUNT_MS;
      const eased = 1 - (1 - Math.min(1, time)) ** 3;
      if (now - start >= PAUSE_MS) {
        this.current.set(slot);
        this.counter.set(this.players()[slot].value * eased);
      }
      if (index <= last) this.frame = requestAnimationFrame(step);
    };
    this.frame = requestAnimationFrame(step);
  }

  protected format(value: number): string {
    return this.numbers().format(value);
  }
}
