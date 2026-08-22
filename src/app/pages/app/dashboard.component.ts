import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { auImage } from '@app/core/data/mock';
import {
  bidCount,
  bidderById,
  bidsByDay,
  bidsToday,
  closingSoon,
  currentPrice,
  hottestLots,
  liveLots,
  lotById,
  recentBids,
  sellThroughRate,
  valueInDispute,
} from '@app/core/data/query';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDateTime,
  formatDayMonth,
  formatNumber,
  formatPercent,
} from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ApexChartComponent } from '@app/components/ui/apex-chart.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { KpiCardComponent } from '@app/components/au/kpi-card.component';
import { CountdownComponent } from '@app/components/au/countdown.component';

const DAYS = 14;

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ApexChartComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    KpiCardComponent,
    CountdownComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('dashboard.title')" [subtitle]="t('dashboard.subtitle')" />

      <div class="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <au-kpi-card
          [title]="t('dashboard.kpi.openLots')"
          [value]="openLotsText()"
          [hint]="t('dashboard.kpi.openLotsHint')"
          icon="package"
          accent="brand"
        />
        <au-kpi-card
          [title]="t('dashboard.kpi.bidsToday')"
          [value]="bidsTodayText()"
          [hint]="t('dashboard.kpi.bidsTodayHint')"
          icon="gavel"
          accent="info"
        />
        <au-kpi-card
          [title]="t('dashboard.kpi.inDispute')"
          [value]="inDisputeText()"
          [hint]="t('dashboard.kpi.inDisputeHint')"
          icon="dollar"
          accent="success"
        />
        <au-kpi-card
          [title]="t('dashboard.kpi.sellRate')"
          [value]="sellRateText()"
          [hint]="t('dashboard.kpi.sellRateHint')"
          icon="trending-up"
          accent="warning"
        />
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-3">
        <!-- ---- Lances por dia ---- -->
        <section class="surface-card min-w-0 rounded-2xl border p-5 xl:col-span-2">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.chart.title') }}</h2>
            <p class="text-xs text-muted">{{ pl('dashboard.chart.hint', days) | transloco: { count: days } }}</p>
          </div>
          <div class="mt-4">
            <app-apex-chart
              type="area"
              [height]="280"
              [series]="[{ name: t('dashboard.chart.series'), data: chartData() }]"
              [options]="chartOptions()"
            />
          </div>
        </section>

        <!-- ---- Lotes mais disputados ---- -->
        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <h2 class="text-base font-semibold text-heading">{{ t('dashboard.hottest') }}</h2>
          @if (hottest().length) {
            <ul class="mt-4 space-y-4">
              @for (row of hottest(); track row.lot.id) {
                <li class="min-w-0">
                  <div class="flex items-center justify-between gap-3">
                    <a
                      [routerLink]="['/app/lotes', row.lot.id]"
                      class="min-w-0 truncate text-sm font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {{ row.lot.title }}
                    </a>
                    <span class="shrink-0 text-xs font-semibold text-muted">{{ row.count }}</span>
                  </div>
                  <div class="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-gray-100 dark:bg-gray-800">
                    <span class="block h-full rounded-full bg-brand-500" [style.width.%]="row.percent"></span>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <app-empty-state icon="gavel" [title]="t('dashboard.recent.empty')" [description]="t('dashboard.recent.emptyDesc')" />
          }
        </section>
      </div>

      <div class="mt-6 grid gap-6 xl:grid-cols-2">
        <!-- ---- Encerrando primeiro ---- -->
        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h2 class="text-base font-semibold text-heading">{{ t('dashboard.closing.title') }}</h2>
            <a routerLink="/app/lotes" class="text-xs font-medium text-brand-500 hover:text-brand-600">{{
              t('common.viewAll')
            }}</a>
          </div>

          @if (closing().length) {
            <ul class="mt-4 divide-y divide-themed">
              @for (row of closing(); track row.lot.id) {
                <li class="flex items-center gap-3 py-3">
                  <img [src]="row.image" alt="" loading="lazy" class="h-11 w-11 shrink-0 rounded-lg object-cover" />
                  <div class="min-w-0 flex-1">
                    <a
                      [routerLink]="['/app/lotes', row.lot.id]"
                      class="block truncate text-sm font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                    >
                      {{ row.lot.title }}
                    </a>
                    <p class="truncate text-xs text-muted">
                      {{ row.priceText }} · {{ pl('common.bidsCount', row.count) | transloco: { count: row.count } }}
                    </p>
                  </div>
                  <au-countdown [target]="row.lot.closesAt" size="sm" class="shrink-0" />
                </li>
              }
            </ul>
          } @else {
            <app-empty-state icon="timer" [title]="t('dashboard.closing.empty')" [description]="t('dashboard.closing.emptyDesc')" />
          }
        </section>

        <!-- ---- Lances recentes ---- -->
        <section class="surface-card min-w-0 rounded-2xl border p-5">
          <h2 class="text-base font-semibold text-heading">{{ t('dashboard.recent.title') }}</h2>

          @if (recent().length) {
            <ul class="mt-4 divide-y divide-themed">
              @for (row of recent(); track row.bid.id) {
                <li class="flex items-center gap-3 py-3">
                  <app-avatar [src]="row.avatar" [name]="row.bidderName" size="sm" />
                  <div class="min-w-0 flex-1">
                    <p class="truncate text-sm font-medium text-heading">{{ row.bidderName ?? '—' }}</p>
                    <p class="truncate text-xs text-muted">{{ row.lotTitle }}</p>
                  </div>
                  <div class="shrink-0 text-right">
                    <p class="text-sm font-semibold text-heading">{{ row.amountText }}</p>
                    <p class="text-xs text-muted">
                      @if (row.bid.auto) {
                        <span class="mr-1 inline-flex items-center"><app-icon name="zap" [size]="11" /></span>
                      }
                      {{ row.atText }}
                    </p>
                  </div>
                </li>
              }
            </ul>
          } @else {
            <app-empty-state icon="gavel" [title]="t('dashboard.recent.empty')" [description]="t('dashboard.recent.emptyDesc')" />
          }
        </section>
      </div>
    </div>
  `,
})
export class DashboardPageComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  protected days = DAYS;
  protected pl = usePlural(this.lang);

  protected openLotsText = computed(() =>
    formatNumber(liveLots(this.store.lots(), this.store.auctions()).length, this.lang())
  );
  protected bidsTodayText = computed(() => formatNumber(bidsToday(this.store.bids()), this.lang()));
  protected inDisputeText = computed(() =>
    formatCurrencyCompact(valueInDispute(this.store.lots(), this.store.auctions(), this.store.bids()), this.lang())
  );
  protected sellRateText = computed(() => formatPercent(sellThroughRate(this.store.lots()), this.lang()));

  private series = computed(() => bidsByDay(this.store.bids(), DAYS));
  protected chartData = computed(() => this.series().map((p) => p.value));
  protected chartOptions = computed(() => {
    const lang = this.lang();
    return {
      xaxis: {
        categories: this.series().map((p) => formatDayMonth(p.label, lang)),
        labels: { rotate: 0, hideOverlappingLabels: true },
        tickAmount: 6,
      },
      yaxis: { labels: { formatter: (v: number) => String(Math.round(v)) } },
      fill: { type: 'gradient', gradient: { opacityFrom: 0.35, opacityTo: 0.05 } },
    };
  });

  protected hottest = computed(() => {
    const bids = this.store.bids();
    const lots = hottestLots(liveLots(this.store.lots(), this.store.auctions()), bids, 5);
    const max = Math.max(1, ...lots.map((l) => bidCount(bids, l.id)));
    return lots.map((lot) => {
      const count = bidCount(bids, lot.id);
      return { lot, count, percent: (count / max) * 100 };
    });
  });

  protected closing = computed(() => {
    const lang = this.lang();
    const bids = this.store.bids();
    return closingSoon(this.store.lots(), this.store.auctions(), 5).map((lot) => ({
      lot,
      image: auImage(lot.seeds[0] ?? lot.slug, 120, 120),
      priceText: formatCurrency(currentPrice(lot, bids), lang),
      count: bidCount(bids, lot.id),
    }));
  });

  protected recent = computed(() => {
    const lang = this.lang();
    return recentBids(this.store.bids(), 6).map((bid) => {
      const lot = lotById(this.store.lots(), bid.lotId);
      const bidder = bidderById(this.store.bidders(), bid.bidderId);
      return {
        bid,
        avatar: bidder?.avatar,
        bidderName: bidder?.name,
        lotTitle: lot?.title ?? '—',
        amountText: formatCurrency(bid.amount, lang),
        atText: formatDateTime(bid.at, lang),
      };
    });
  });

  constructor() {
    usePageTitle('dashboard.title');
  }
}
