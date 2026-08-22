import { ChangeDetectionStrategy, Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { AuctionService } from '@app/core/services/auction.service';
import { NowService } from '@app/core/services/now.service';
import { UiService } from '@app/core/services/ui.service';
import { WatchService } from '@app/core/services/watch.service';
import { VISITOR_BIDDER_ID } from '@app/core/data/mock';
import {
  auctionById,
  awardOfLot,
  bidCount,
  bidderById,
  commissionOf,
  currentPrice,
  minimumBid,
  reserveUnmet,
  timeLeft,
  topBid,
} from '@app/core/data/query';
import { formatCurrency, formatDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Lot } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { CountdownComponent } from './countdown.component';
import { WatchButtonComponent } from './watch-button.component';

const CONTROL =
  'h-12 w-full rounded-lg border border-themed bg-transparent px-3 text-base font-semibold text-heading outline-none focus:border-brand-300 focus-ring';

/**
 * Caixa de lance do lote.
 *
 * Concentra as regras que este template precisa acertar: preço derivado do
 * maior lance válido, incremento mínimo obrigatório, cronômetro em tempo real,
 * lance automático com teto e comissão calculada sobre o arremate.
 */
@Component({
  selector: 'au-bid-box',
  standalone: true,
  imports: [FormsModule, TranslocoModule, IconComponent, SwitchToggleComponent, CountdownComponent, WatchButtonComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <aside class="surface-card rounded-2xl border p-5 shadow-theme-md" *transloco="let t">
      <!-- ---- Preço atual, sempre derivado do maior lance ---- -->
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div class="min-w-0">
          <p class="text-xs text-muted">{{ count() ? t('lot.currentPrice') : t('lot.startPrice') }}</p>
          <p class="truncate text-3xl font-bold text-heading">{{ priceText() }}</p>
          <p class="mt-1 text-xs text-muted">
            {{ count() ? (pl('common.bidsCount', count()) | transloco: { count: count() }) : t('lot.noBidsYet') }}
          </p>
        </div>
        <div class="text-right">
          @if (live()) {
            <p class="text-xs text-muted">{{ t('countdown.endsIn') }}</p>
            <au-countdown [target]="lot().closesAt" size="lg" />
          } @else if (scheduled()) {
            <p class="text-xs text-muted">{{ t('countdown.opensIn') }}</p>
            <au-countdown [target]="auction()!.opensAt" size="lg" mode="opens" />
          } @else {
            <p class="text-sm font-medium text-muted">{{ t('countdown.ended') }}</p>
          }
        </div>
      </div>

      @if (live() && left().urgent) {
        <p
          class="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-error-50 px-3 py-1.5 text-xs font-medium text-error-600 dark:bg-error-500/15 dark:text-error-500"
        >
          <app-icon name="timer" [size]="14" />
          {{ t('countdown.finalSeconds') }}
        </p>
      }

      <!-- ---- Situação do participante ---- -->
      @if (iBid() && live()) {
        <p
          [class]="
            'mt-4 rounded-lg px-3 py-2 text-sm font-medium ' +
            (winning()
              ? 'bg-success-50 text-success-700 dark:bg-success-500/15 dark:text-success-500'
              : 'bg-warning-50 text-warning-700 dark:bg-warning-500/15 dark:text-warning-500')
          "
        >
          {{ winning() ? t('bid.winning') : t('bid.outbid') }}
        </p>
      }

      <!-- ---- Caixa de lance ----
           "ngNoForm" + "novalidate": a validação do lance é nossa — a mensagem
           precisa dizer o mínimo exato em vez do balão nativo do navegador. -->
      @if (live()) {
        <form ngNoForm novalidate (submit)="submit($event)" class="mt-5 space-y-4">
          <div class="grid grid-cols-2 gap-3 text-sm">
            <div class="min-w-0">
              <p class="text-xs text-muted">{{ t('lot.increment') }}</p>
              <p class="truncate font-medium text-body">{{ incrementText() }}</p>
            </div>
            <div class="min-w-0 text-right">
              <p class="text-xs text-muted">{{ t('lot.minimumNext') }}</p>
              <p class="truncate font-semibold text-brand-600 dark:text-brand-400">{{ minimumText() }}</p>
            </div>
          </div>

          <div>
            <label for="bid-amount" class="mb-1.5 block text-sm font-medium text-heading">{{ t('bid.yourBid') }}</label>
            <input
              id="bid-amount"
              type="number"
              inputmode="numeric"
              [attr.min]="minimum()"
              [attr.step]="lot().increment"
              [ngModel]="amount()"
              (ngModelChange)="amount.set($event)"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
            <p class="mt-1 text-xs text-muted">{{ t('bid.minimum', { value: minimumText() }) }}</p>
          </div>

          <div class="flex flex-wrap gap-2">
            <span class="text-xs text-muted">{{ t('bid.quickBid') }}</span>
            @for (step of quickSteps; track step) {
              <button
                type="button"
                (click)="amount.set(String(minimum() + lot().increment * (step - 1)))"
                class="rounded-full border border-themed px-3 py-1 text-xs font-medium text-body transition hover:border-brand-300 hover:text-brand-600"
              >
                {{ quickLabel(step) }}
              </button>
            }
          </div>

          @if (error()) {
            <p
              class="flex items-start gap-2 rounded-lg bg-error-50 px-3 py-2 text-sm text-error-600 dark:bg-error-500/15 dark:text-error-500"
            >
              <app-icon name="alert-triangle" [size]="16" class="mt-0.5" />
              <span>{{ error() }}</span>
            </p>
          }

          <button
            type="submit"
            class="focus-ring flex h-12 w-full items-center justify-center gap-2 rounded-lg bg-brand-500 text-sm font-semibold text-white transition hover:bg-brand-600"
          >
            <app-icon name="gavel" [size]="18" />
            {{ t('bid.placeBid') }}
          </button>

          <!-- ---- Lance automático ---- -->
          <div class="rounded-xl border border-dashed border-themed p-4">
            <div class="flex items-start justify-between gap-3">
              <div class="min-w-0">
                <p class="text-sm font-medium text-heading">{{ t('bid.autoTitle') }}</p>
                <p class="mt-0.5 text-xs text-muted">{{ t('bid.autoHint') }}</p>
              </div>
              <app-switch-toggle [checked]="autoOn()" (changed)="autoOn.set($event)" size="sm" />
            </div>

            @if (autoOn()) {
              <div class="mt-3">
                <label for="bid-max" class="mb-1.5 block text-xs font-medium text-heading">{{ t('bid.autoMax') }}</label>
                <input
                  id="bid-max"
                  type="number"
                  inputmode="numeric"
                  [attr.min]="minimum()"
                  [attr.step]="lot().increment"
                  [ngModel]="maxAmount()"
                  (ngModelChange)="maxAmount.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [placeholder]="String(minimum() + lot().increment * 5)"
                  class="h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring"
                />
              </div>
            }

            @if (myAuto()) {
              <div
                class="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg bg-brand-50 px-3 py-2 dark:bg-brand-500/10"
              >
                <span class="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400">
                  <app-icon name="zap" [size]="13" />
                  {{ t('bid.autoActive', { value: autoMaxText() }) }}
                </span>
                <button
                  type="button"
                  (click)="turnAutoOff()"
                  class="text-xs font-medium text-error-500 hover:text-error-600"
                >
                  {{ t('bid.autoCancel') }}
                </button>
              </div>
            }
          </div>
        </form>
      } @else {
        <div class="mt-5 space-y-3">
          @if (scheduled()) {
            <p
              class="rounded-lg bg-warning-50 px-3 py-2 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
            >
              {{ t('lot.auctionScheduled', { date: opensAtText() }) }}
            </p>
          } @else if (lot().status === 'arrematado' && award()) {
            <div class="rounded-xl bg-success-50 p-4 dark:bg-success-500/10">
              <p class="inline-flex items-center gap-2 text-sm font-semibold text-success-700 dark:text-success-500">
                <app-icon name="award" [size]="16" />
                {{ t('lot.sold', { value: awardAmountText() }) }}
              </p>
              <p class="mt-1 text-xs text-muted">{{ t('lot.soldBy', { name: winner()?.name ?? '—' }) }}</p>
              <dl class="mt-3 space-y-1 text-xs">
                <div class="flex justify-between gap-3">
                  <dt class="text-muted">{{ t('myBids.commission') }}</dt>
                  <dd class="font-medium text-body">{{ awardCommissionText() }}</dd>
                </div>
                <div class="flex justify-between gap-3">
                  <dt class="text-muted">{{ t('myBids.totalDue') }}</dt>
                  <dd class="font-semibold text-heading">{{ awardTotalText() }}</dd>
                </div>
              </dl>
            </div>
          } @else if (lot().status === 'retirado') {
            <p class="rounded-lg bg-gray-100 px-3 py-2 text-sm text-body dark:bg-gray-800">{{ t('lot.withdrawn') }}</p>
          } @else if (reserveMissed()) {
            <div class="rounded-xl bg-warning-50 p-4 dark:bg-warning-500/10">
              <p class="inline-flex items-center gap-2 text-sm font-semibold text-warning-700 dark:text-warning-500">
                <app-icon name="shield" [size]="16" />
                {{ t('lot.reserveNotMet') }}
              </p>
              <p class="mt-1 text-xs text-muted">{{ t('lot.reserveNotMetDesc') }}</p>
            </div>
          } @else {
            <p class="rounded-lg bg-gray-100 px-3 py-2 text-sm text-body dark:bg-gray-800">{{ t('lot.noSale') }}</p>
          }
        </div>
      }

      <!-- ---- Reserva e comissão ---- -->
      <div class="mt-5 space-y-2 border-t border-themed pt-4 text-xs text-muted">
        @if (lot().reservePrice !== null && live()) {
          <p class="flex items-start gap-2">
            <app-icon name="shield" [size]="14" class="mt-0.5" />
            <span>{{ t('lot.reserve') }} {{ t('lot.reserveHint') }}</span>
          </p>
        }
        @if (auction()) {
          <p class="flex items-start gap-2">
            <app-icon name="percent" [size]="14" class="mt-0.5" />
            <span>{{ t('bid.commissionNote', { percent: auction()!.commissionPercent }) }}</span>
          </p>
        }
        @if (live() && auction()) {
          <p class="flex items-start gap-2">
            <app-icon name="calculator" [size]="14" class="mt-0.5" />
            <span>
              {{ t('myBids.totalDue') }}:
              <strong class="font-semibold text-body">{{ totalWithCommissionText() }}</strong>
            </span>
          </p>
        }
      </div>

      <div class="mt-4">
        <au-watch-button [lotId]="lot().id" variant="full" />
      </div>
    </aside>
  `,
})
export class BidBoxComponent {
  private store = inject(AuctionService);
  private ui = inject(UiService);
  private watch = inject(WatchService);
  private transloco = inject(TranslocoService);
  private nowService = inject(NowService);
  private now = this.nowService.attach();
  private lang = activeLang();

  readonly lot = input.required<Lot>();

  protected control = CONTROL;
  protected quickSteps = [1, 2, 5];
  protected String = String;
  protected pl = usePlural(this.lang);

  protected auction = computed(() => auctionById(this.store.auctions(), this.lot().auctionId));
  protected price = computed(() => currentPrice(this.lot(), this.store.bids()));
  protected minimum = computed(() => minimumBid(this.lot(), this.store.bids()));
  protected count = computed(() => bidCount(this.store.bids(), this.lot().id));
  protected leading = computed(() => topBid(this.store.bids(), this.lot().id));
  protected winning = computed(() => this.leading()?.bidderId === VISITOR_BIDDER_ID);
  protected iBid = computed(() =>
    this.store
      .bids()
      .some((b) => b.lotId === this.lot().id && b.bidderId === VISITOR_BIDDER_ID && !b.canceled)
  );
  protected myAuto = computed(() =>
    this.store.autoBids().find((a) => a.lotId === this.lot().id && a.bidderId === VISITOR_BIDDER_ID)
  );
  protected award = computed(() => awardOfLot(this.store.awards(), this.lot().id));
  protected winner = computed(() => {
    const a = this.award();
    return a ? bidderById(this.store.bidders(), a.bidderId) : undefined;
  });

  protected left = computed(() => timeLeft(this.lot().closesAt, this.now()));
  protected live = computed(
    () => this.lot().status === 'aberto' && this.auction()?.status === 'aberto' && !this.left().expired
  );
  protected scheduled = computed(() => this.auction()?.status === 'agendado');
  protected reserveMissed = computed(() => reserveUnmet(this.lot(), this.store.bids()));

  // `linkedSignal`: quando alguém cobre o lance, o mínimo muda e o campo
  // acompanha — sem perder o que o participante digitou entre um lance e outro.
  protected amount = linkedSignal<string>(() => String(this.minimum()));
  protected autoOn = signal(false);
  protected maxAmount = signal('');
  protected error = signal('');

  // Formatação segue o idioma ativo.
  protected priceText = computed(() => formatCurrency(this.price(), this.lang()));
  protected minimumText = computed(() => formatCurrency(this.minimum(), this.lang()));
  protected incrementText = computed(() => formatCurrency(this.lot().increment, this.lang()));
  protected autoMaxText = computed(() => formatCurrency(this.myAuto()?.maxAmount ?? 0, this.lang()));
  protected opensAtText = computed(() => formatDateTime(this.auction()?.opensAt ?? '', this.lang()));
  protected awardAmountText = computed(() => formatCurrency(this.award()?.amount ?? 0, this.lang()));
  protected awardCommissionText = computed(() => formatCurrency(this.award()?.commission ?? 0, this.lang()));
  protected awardTotalText = computed(() =>
    formatCurrency((this.award()?.amount ?? 0) + (this.award()?.commission ?? 0), this.lang())
  );
  protected totalWithCommissionText = computed(() => {
    const auction = this.auction();
    const price = this.price();
    return formatCurrency(price + (auction ? commissionOf(price, auction.commissionPercent) : 0), this.lang());
  });

  protected quickLabel(step: number) {
    return formatCurrency(this.minimum() + this.lot().increment * (step - 1), this.lang());
  }

  submit(e: Event) {
    e.preventDefault();
    this.error.set('');

    const lang = this.lang();
    const value = Number(this.amount());
    if (!Number.isFinite(value) || value <= 0) {
      this.error.set(this.transloco.translate('bid.errorInvalid'));
      return;
    }

    const ceiling = this.autoOn() ? Number(this.maxAmount()) : NaN;
    const result = this.store.placeBid({
      lotId: this.lot().id,
      bidderId: VISITOR_BIDDER_ID,
      amount: value,
      maxAmount: this.autoOn() && Number.isFinite(ceiling) && ceiling >= value ? ceiling : null,
    });

    if (!result.ok) {
      switch (result.error) {
        case 'below-minimum':
          this.error.set(
            this.transloco.translate('bid.errorBelow', {
              value: formatCurrency(result.minimum ?? this.minimum(), lang),
            })
          );
          break;
        case 'blocked':
          this.error.set(this.transloco.translate('bid.errorBlocked'));
          break;
        case 'over-limit':
          this.error.set(
            this.transloco.translate('bid.errorLimit', { value: formatCurrency(result.limit ?? 0, lang) })
          );
          break;
        case 'not-enabled':
          this.error.set(this.transloco.translate('bid.errorNotEnabled'));
          break;
        default:
          this.error.set(this.transloco.translate('bid.errorClosed'));
      }
      return;
    }

    if (result.bid) this.watch.rememberBid(result.bid.id);
    this.ui.notifySuccess(this.transloco.translate('bid.success', { value: formatCurrency(value, lang) }));

    // O robô de outro participante pode ter coberto na mesma hora.
    const covered = result.autoBids?.filter((b) => b.bidderId !== VISITOR_BIDDER_ID) ?? [];
    if (covered.length) {
      const last = covered[covered.length - 1];
      this.ui.notifyWarning(
        this.transloco.translate('bid.outbidByAuto', { value: formatCurrency(last.amount, lang) })
      );
    }
  }

  turnAutoOff() {
    this.store.setAutoBid(this.lot().id, VISITOR_BIDDER_ID, null);
    this.autoOn.set(false);
    this.maxAmount.set('');
    this.ui.notify(this.transloco.translate('bid.autoCanceled'), 'info');
  }
}
