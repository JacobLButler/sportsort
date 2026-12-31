import { CdkDrag, CdkDragEnd, CdkDragMove } from '@angular/cdk/drag-drop';
import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  Injector,
  afterNextRender,
  computed,
  inject,
  input,
  signal,
} from '@angular/core';
import { Puzzle } from '../core/puzzle';
import { moveSlot, nearestFreeSlot, nextFreeSlot } from '../core/scoring';
import { GameStore } from '../state/game-store';

/**
 * The movable players. Uses free CDK dragging rather than a CDK drop list,
 * because a drop list pushes locked rows out of place while dragging past them.
 */
@Component({
  selector: 'app-board',
  imports: [CdkDrag],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ol class="ladder" [class.dragging]="drag()" aria-label="Your order, highest first">
      @for (player of players(); track player.name; let i = $index) {
        <li class="rung">
          <span class="rank" aria-hidden="true">{{ i + 1 }}</span>
          <div class="shift" [class.lifted]="drag()?.from === i" [style.transform]="shifts()[i]">
            <button
              type="button"
              class="card"
              cdkDrag
              cdkDragLockAxis="y"
              cdkDragBoundary=".ladder"
              [cdkDragDisabled]="locked()[i]"
              [class.right]="locked()[i]"
              [class.picked]="picked() === player.name"
              [attr.data-name]="player.name"
              [attr.aria-disabled]="locked()[i] || null"
              [attr.aria-pressed]="locked()[i] ? null : picked() === player.name"
              (click)="tap(i)"
              (keydown)="key($event, i)"
              (cdkDragStarted)="dragStart(i)"
              (cdkDragMoved)="dragMove($event)"
              (cdkDragEnded)="dragEnd($event)"
            >
              <span class="who">
                <span class="visually-hidden">Position {{ i + 1 }}: </span>
                <span class="name">{{ player.name }}</span>
                <span class="context">{{ player.context }}</span>
              </span>
              @if (locked()[i]) {
                <span aria-hidden="true">✓</span>
                <span class="visually-hidden">Correct, locked</span>
              } @else {
                <span class="grip" aria-hidden="true"></span>
              }
            </button>
          </div>
        </li>
      }
    </ol>
    <p class="visually-hidden" role="status">{{ message() }}</p>
  `,
  styles: `
    .shift {
      position: relative;
    }
    .dragging .shift {
      transition: transform 0.15s ease-out;
    }
    .lifted {
      z-index: 1;
    }
    .card {
      cursor: grab;
      user-select: none;
      -webkit-user-select: none;
    }
    .card.right {
      cursor: default;
    }
    .card.picked {
      background: var(--pick);
      color: var(--on-pick);
    }
    .picked .context {
      color: inherit;
    }
    .lifted .card {
      cursor: grabbing;
      box-shadow: 0 6px 18px rgb(0 0 0 / 0.3);
    }
    .grip {
      width: 1.125rem;
      height: 0.75rem;
      border-block: 2px solid;
      opacity: 0.45;
    }
    @media (prefers-reduced-motion: reduce) {
      .dragging .shift {
        transition: none;
      }
    }
  `,
})
export class Board {
  private readonly store = inject(GameStore);
  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly puzzle = input.required<Puzzle>();

  protected readonly locked = this.store.locked;
  protected readonly picked = signal<string | null>(null);
  protected readonly drag = signal<{ from: number; to: number; rowHeight: number } | null>(null);
  protected readonly message = signal('');

  protected readonly players = computed(() => {
    const byName = new Map(this.puzzle().players.map((p) => [p.name, p]));
    return this.store.order().map((name) => byName.get(name)!);
  });

  /** While dragging, how far each other row moves to preview the new order. */
  protected readonly shifts = computed<(string | null)[]>(() => {
    const order = this.store.order();
    const drag = this.drag();
    if (!drag) return order.map(() => null);
    const preview = moveSlot(order, this.locked(), drag.from, drag.to);
    return order.map((name, i) => {
      const rows = preview.indexOf(name) - i;
      return i === drag.from || rows === 0 ? null : `translateY(${rows * drag.rowHeight}px)`;
    });
  });

  /** Set while a drag is being released, because browsers may then send a click. */
  private ignoreClick = false;

  protected tap(i: number): void {
    if (this.ignoreClick || this.locked()[i]) return;
    const order = this.store.order();
    const picked = this.picked();
    if (picked === null) {
      this.picked.set(order[i]);
      this.message.set(`${order[i]} picked up. Choose another player to swap, or use the arrow keys.`);
    } else if (picked === order[i]) {
      this.putDown();
    } else {
      this.animate(() => this.store.swap(order.indexOf(picked), i), order[i]);
      this.picked.set(null);
      this.message.set(`Swapped ${picked} and ${order[i]}.`);
    }
  }

  protected key(event: KeyboardEvent, i: number): void {
    if (event.key === 'Escape' && this.picked() !== null) {
      this.putDown();
    } else if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault();
      const order = this.store.order();
      const to = nextFreeSlot(order, this.locked(), i, event.key === 'ArrowUp' ? -1 : 1);
      if (to === i) return;
      if (this.picked() === order[i]) {
        this.animate(() => this.store.swap(i, to), order[i]);
        this.message.set(`${order[i]}, position ${to + 1}.`);
      } else {
        this.card(order[to])?.focus();
      }
    }
  }

  protected dragStart(from: number): void {
    const rows = this.host.nativeElement.querySelectorAll('.rung');
    const rowHeight = rows[1].getBoundingClientRect().top - rows[0].getBoundingClientRect().top;
    this.picked.set(null);
    this.ignoreClick = true;
    this.drag.set({ from, to: from, rowHeight });
  }

  protected dragMove(event: CdkDragMove): void {
    this.drag.update((drag) => {
      if (!drag) return drag;
      const position = drag.from + event.distance.y / drag.rowHeight;
      const to = nearestFreeSlot(this.store.order(), this.locked(), position);
      return to === drag.to ? drag : { ...drag, to };
    });
  }

  protected dragEnd(event: CdkDragEnd): void {
    setTimeout(() => (this.ignoreClick = false));
    const drag = this.drag();
    if (!drag) return;
    const name = this.store.order()[drag.from];
    this.animate(() => {
      event.source.reset();
      this.drag.set(null);
      this.store.move(drag.from, drag.to);
    });
    if (drag.to !== drag.from) this.message.set(`${name}, position ${drag.to + 1}.`);
  }

  private putDown(): void {
    this.message.set(`${this.picked()} put down.`);
    this.picked.set(null);
  }

  /** Make a change, then slide each card from where it was to where it is now. */
  private animate(change: () => void, focus?: string): void {
    const cards = [...this.host.nativeElement.querySelectorAll<HTMLElement>('.card')];
    const before = new Map(cards.map((card) => [card, card.getBoundingClientRect().top]));
    change();
    afterNextRender(
      () => {
        // Reordering moves elements in the page, which can drop keyboard focus.
        if (focus) this.card(focus)?.focus();
        if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        for (const [card, top] of before) {
          const offset = top - card.getBoundingClientRect().top;
          if (Math.abs(offset) < 1) continue;
          card.animate([{ transform: `translateY(${offset}px)` }, { transform: 'none' }], {
            duration: 180,
            easing: 'ease-out',
          });
        }
      },
      { injector: this.injector },
    );
  }

  private card(name: string): HTMLElement | undefined {
    const cards = this.host.nativeElement.querySelectorAll<HTMLElement>('.card');
    return [...cards].find((card) => card.dataset['name'] === name);
  }
}
