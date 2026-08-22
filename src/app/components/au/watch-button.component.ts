import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoService } from '@jsverse/transloco';
import { UiService } from '@app/core/services/ui.service';
import { WatchService } from '@app/core/services/watch.service';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { activeLang } from '@app/lib/lang';

/** Liga e desliga o acompanhamento do lote (lista do visitante). */
@Component({
  selector: 'au-watch-button',
  standalone: true,
  imports: [IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (variant() === 'full') {
      <button
        type="button"
        (click)="toggle($event)"
        [attr.aria-pressed]="active()"
        [class]="
          'focus-ring inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg border px-4 text-sm font-medium transition ' +
          (active()
            ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
            : 'border-themed text-body hover:bg-gray-50 dark:hover:bg-gray-800')
        "
      >
        <app-icon name="bookmark" [size]="16" />
        {{ label() }}
      </button>
    } @else {
      <button
        type="button"
        (click)="toggle($event)"
        [attr.aria-pressed]="active()"
        [attr.aria-label]="label()"
        [title]="label()"
        [class]="
          'flex h-9 w-9 items-center justify-center rounded-full backdrop-blur transition ' +
          (active()
            ? 'bg-brand-500 text-white'
            : 'bg-white/85 text-gray-700 hover:bg-white dark:bg-gray-900/80 dark:text-gray-200')
        "
      >
        <app-icon name="bookmark" [size]="16" />
      </button>
    }
  `,
})
export class WatchButtonComponent {
  private watch = inject(WatchService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  // Mantém o rótulo reativo à troca de idioma.
  private lang = activeLang();

  readonly lotId = input.required<number>();
  /** `icon` fica sobre a foto do card; `full` mostra o texto ao lado. */
  readonly variant = input<'icon' | 'full'>('icon');

  protected active = computed(() => this.watch.watched().includes(this.lotId()));
  protected label = computed(() => {
    this.lang();
    return this.active() ? this.transloco.translate('lot.watching') : this.transloco.translate('lot.watch');
  });

  toggle(e: Event) {
    e.preventDefault();
    e.stopPropagation();
    const wasActive = this.active();
    this.watch.toggleWatch(this.lotId());
    this.ui.notify(
      this.transloco.translate(wasActive ? 'lot.watchRemoved' : 'lot.watchAdded'),
      wasActive ? 'info' : 'success'
    );
  }
}
