import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { NowService } from '@app/core/services/now.service';
import { timeLeft } from '@app/core/data/query';
import { IconComponent } from '@app/components/ui/icon-base.component';

type Size = 'sm' | 'md' | 'lg';
type Mode = 'closes' | 'opens';

const TEXT: Record<Size, string> = {
  sm: 'text-xs',
  md: 'text-sm',
  lg: 'text-lg',
};

const pad = (n: number) => String(n).padStart(2, '0');

/**
 * Cronômetro do lote. Lê o relógio compartilhado (`NowService`), então a página
 * inteira roda com um único temporizador, não um por card.
 */
@Component({
  selector: 'au-countdown',
  standalone: true,
  imports: [TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (left().expired) {
        <span [class]="'inline-flex items-center gap-1.5 font-medium text-muted ' + text() + ' ' + class()">
          @if (withIcon()) {
            <app-icon name="clock" [size]="iconSize()" />
          }
          {{ t('countdown.ended') }}
        </span>
      } @else {
        <span
          [class]="
            'inline-flex items-center gap-1.5 font-semibold tabular-nums ' + text() + ' ' + tone() + ' ' + class()
          "
          [title]="titleText()"
        >
          @if (withIcon()) {
            <app-icon [name]="left().urgent ? 'timer' : 'clock'" [size]="iconSize()" />
          }
          @if (withLabel()) {
            <span class="font-normal text-muted">{{
              mode() === 'opens' ? t('countdown.opensIn') : t('countdown.endsIn')
            }}</span>
          }
          {{ clock(t('countdown.day'), t('countdown.hour'), t('countdown.minute')) }}
        </span>
      }
    </ng-container>
  `,
})
export class CountdownComponent {
  private nowService = inject(NowService);
  private now = this.nowService.attach();

  /** Data alvo em ISO — normalmente o `closesAt` do lote. */
  readonly target = input.required<string>();
  readonly size = input<Size>('md');
  readonly mode = input<Mode>('closes');
  /** Mostra o rótulo "Encerra em" antes do relógio. */
  readonly withLabel = input(false);
  /** Ícone de relógio à esquerda. */
  readonly withIcon = input(false);
  readonly class = input('');

  protected left = computed(() => timeLeft(this.target(), this.now()));
  protected text = computed(() => TEXT[this.size()]);
  protected iconSize = computed(() => (this.size() === 'lg' ? 18 : 14));
  protected titleText = computed(() => new Date(this.target()).toLocaleString());

  protected tone = computed(() =>
    this.mode() === 'opens'
      ? 'text-brand-600 dark:text-brand-400'
      : this.left().urgent
        ? 'text-error-500'
        : 'text-heading'
  );

  protected clock(day: string, hour: string, minute: string) {
    const l = this.left();
    return l.days > 0
      ? `${l.days}${day} ${pad(l.hours)}${hour} ${pad(l.minutes)}${minute}`
      : `${pad(l.hours)}:${pad(l.minutes)}:${pad(l.seconds)}`;
  }
}
