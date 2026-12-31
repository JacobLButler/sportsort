import { ChangeDetectionStrategy, Component, ElementRef, input, viewChild } from '@angular/core';

let nextId = 0;

/** A titled pop-up with a Close button. Escape and clicking outside also close it. */
@Component({
  selector: 'app-dialog',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <dialog #dialog [attr.aria-labelledby]="titleId" (click)="closeOnBackdrop($event)">
      <div class="body">
        <h2 [id]="titleId">{{ heading() }}</h2>
        <ng-content />
        <button type="button" class="button" autofocus (click)="dialog.close()">
          {{ closeLabel() }}
        </button>
      </div>
    </dialog>
  `,
  styles: `
    dialog {
      width: min(24rem, calc(100vw - 2rem));
      max-height: calc(100dvh - 2rem);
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
  `,
})
export class Dialog {
  readonly heading = input.required<string>();
  readonly closeLabel = input('Close');

  protected readonly titleId = `dialog-title-${nextId++}`;
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  open(): void {
    this.dialog().nativeElement.showModal();
  }

  protected closeOnBackdrop(event: MouseEvent): void {
    if (event.target === this.dialog().nativeElement) this.dialog().nativeElement.close();
  }
}
