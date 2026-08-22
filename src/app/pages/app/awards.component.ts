import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { awardRows } from '@app/core/data/query';
import { formatCurrency, formatCurrencyCompact, formatDate, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { PaymentStatus } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { KpiCardComponent } from '@app/components/au/kpi-card.component';
import { PaymentPillComponent } from '@app/components/au/status-pill.component';

const PAYMENTS: PaymentStatus[] = ['pendente', 'pago', 'atrasado'];

@Component({
  selector: 'app-awards-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    KpiCardComponent,
    PaymentPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('awards.title')" [subtitle]="t('awards.subtitle')" />

      <div class="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <au-kpi-card [title]="t('awards.kpi.sold')" [value]="soldText()" icon="award" accent="brand" />
        <au-kpi-card [title]="t('awards.kpi.revenue')" [value]="revenueText()" icon="dollar" accent="success" />
        <au-kpi-card [title]="t('awards.kpi.commission')" [value]="commissionText()" icon="percent" accent="info" />
        <au-kpi-card [title]="t('awards.kpi.pending')" [value]="pendingText()" icon="wallet" accent="warning" />
      </div>

      <app-filter-bar [search]="search()" (searchChange)="search.set($event)" [searchPlaceholder]="t('common.search')">
        <app-filter-select [value]="payment()" (valueChange)="payment.set($event)" [label]="t('awards.filterPayment')">
          <option value="">{{ t('common.all') }}</option>
          @for (p of payments; track p) {
            <option [value]="p">{{ t('status.payment.' + p) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[58rem] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('awards.columns.lot') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('awards.columns.buyer') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('awards.columns.amount') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('awards.columns.commission') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('awards.columns.total') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('awards.columns.date') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('awards.columns.payment') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.lot.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="max-w-[20rem] px-5 py-3">
                      <a
                        [routerLink]="['/app/lotes', row.lot.id]"
                        class="block truncate font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {{ row.lot.title }}
                      </a>
                      <span class="block truncate text-xs text-muted">{{ row.auction.title }}</span>
                    </td>
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-2">
                        <app-avatar [src]="row.bidder?.avatar" [name]="row.bidder?.name" size="xs" />
                        <span class="min-w-0 max-w-[11rem] truncate text-body">{{ row.bidder?.name ?? '—' }}</span>
                      </div>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-body">{{ row.amountText }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-muted">{{ row.commissionText }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right font-semibold text-heading">{{ row.totalText }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-muted">
                      {{ row.dateText }}
                      @if (row.award.paidAt) {
                        <span class="block text-xs">{{ t('awards.paidAt', { date: row.paidAtText }) }}</span>
                      }
                    </td>
                    <td class="px-5 py-3"><au-payment-pill [status]="row.award.payment" /></td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        @if (row.award.payment !== 'pago') {
                          <button
                            type="button"
                            (click)="updatePayment(row.lot.id, 'pago')"
                            [title]="t('awards.markPaid')"
                            [attr.aria-label]="t('awards.markPaid')"
                            class="rounded-lg border border-themed p-2 text-muted transition hover:text-success-600"
                          >
                            <app-icon name="check-circle" [size]="15" />
                          </button>
                        }
                        @if (row.award.payment !== 'atrasado') {
                          <button
                            type="button"
                            (click)="updatePayment(row.lot.id, 'atrasado')"
                            [title]="t('awards.markLate')"
                            [attr.aria-label]="t('awards.markLate')"
                            class="rounded-lg border border-themed p-2 text-muted transition hover:text-error-500"
                          >
                            <app-icon name="alert-triangle" [size]="15" />
                          </button>
                        }
                        @if (row.award.payment !== 'pendente') {
                          <button
                            type="button"
                            (click)="updatePayment(row.lot.id, 'pendente')"
                            [title]="t('awards.markPending')"
                            [attr.aria-label]="t('awards.markPending')"
                            class="rounded-lg border border-themed p-2 text-muted transition hover:text-warning-600"
                          >
                            <app-icon name="clock" [size]="15" />
                          </button>
                        }
                      </div>
                    </td>
                  </tr>
                }
              </tbody>
            </table>
          </div>
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="award" [title]="t('awards.empty')" [description]="t('awards.emptyDesc')">
            <button
              type="button"
              (click)="clearFilters()"
              class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('common.clearFilters') }}
            </button>
          </app-empty-state>
        </div>
      }
    </div>
  `,
})
export class AwardsPageComponent {
  private store = inject(AuctionService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected payments = PAYMENTS;
  protected search = signal('');
  protected payment = signal('');

  private all = computed(() =>
    awardRows(this.store.awards(), this.store.lots(), this.store.auctions(), this.store.bidders())
  );

  protected rows = computed(() => {
    const lang = this.lang();
    const q = this.search().trim().toLowerCase();
    const payment = this.payment();
    return this.all()
      .filter((row) => {
        if (payment && row.award.payment !== payment) return false;
        if (!q) return true;
        return row.lot.title.toLowerCase().includes(q) || (row.bidder?.name.toLowerCase().includes(q) ?? false);
      })
      .map((row) => ({
        ...row,
        amountText: formatCurrency(row.award.amount, lang),
        commissionText: formatCurrency(row.award.commission, lang),
        totalText: formatCurrency(row.total, lang),
        dateText: formatDate(row.award.at, lang),
        paidAtText: row.award.paidAt ? formatDate(row.award.paidAt, lang) : '',
      }));
  });

  protected soldText = computed(() => formatNumber(this.all().length, this.lang()));
  protected revenueText = computed(() =>
    formatCurrencyCompact(
      this.all().reduce((sum, r) => sum + r.award.amount, 0),
      this.lang()
    )
  );
  protected commissionText = computed(() =>
    formatCurrencyCompact(
      this.all().reduce((sum, r) => sum + r.award.commission, 0),
      this.lang()
    )
  );
  protected pendingText = computed(() =>
    formatCurrencyCompact(
      this.all()
        .filter((r) => r.award.payment !== 'pago')
        .reduce((sum, r) => sum + r.total, 0),
      this.lang()
    )
  );

  constructor() {
    usePageTitle('awards.title');
  }

  updatePayment(lotId: number, status: PaymentStatus) {
    this.store.setPayment(lotId, status);
    this.ui.notifySuccess(this.transloco.translate('awards.updated'));
  }

  clearFilters() {
    this.search.set('');
    this.payment.set('');
  }
}
