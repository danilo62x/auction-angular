import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { auImage, VISITOR_BIDDER_ID } from '@app/core/data/mock';
import { auctionById, awardOfLot, myLots, myLotsByGroup } from '@app/core/data/query';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { MyBidGroup } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { CountdownComponent } from '@app/components/au/countdown.component';
import { LotStatusPillComponent } from '@app/components/au/status-pill.component';

const GROUPS: { value: MyBidGroup; icon: string }[] = [
  { value: 'ganhando', icon: 'trending-up' },
  { value: 'coberto', icon: 'trending-down' },
  { value: 'arrematado', icon: 'award' },
];

const ACCENT: Record<MyBidGroup, string> = {
  ganhando: 'text-success-600',
  coberto: 'text-warning-600',
  arrematado: 'text-brand-600 dark:text-brand-400',
};

@Component({
  selector: 'app-my-bids-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, EmptyStateComponent, CountdownComponent, LotStatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-6">
        <h1 class="text-title-sm font-bold text-heading">{{ t('myBids.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('myBids.subtitle') }}</p>
        <p class="mt-2 text-xs text-muted">
          {{ pl('myBids.summary', rows().length) | transloco: { count: rows().length } }}
        </p>
      </header>

      <div class="mb-6 flex flex-wrap gap-2">
        @for (item of groups; track item.value) {
          <button
            type="button"
            (click)="group.set(item.value)"
            [class]="
              'inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-medium transition ' +
              (group() === item.value
                ? 'bg-brand-500 text-white'
                : 'surface-card border border-themed text-body hover:text-heading')
            "
          >
            <app-icon [name]="item.icon" [size]="15" />
            {{ t('myBids.tabs.' + item.value) }}
            <span
              [class]="
                'rounded-full px-1.5 text-xs font-semibold ' +
                (group() === item.value ? 'bg-white/20' : 'bg-gray-100 dark:bg-gray-800')
              "
            >
              {{ countOf(item.value) }}
            </span>
          </button>
        }
      </div>

      @if (visible().length) {
        <ul class="flex flex-col gap-4">
          @for (row of visible(); track row.lot.id) {
            <li class="surface-card rounded-2xl border p-4">
              <div class="flex flex-col gap-4 sm:flex-row">
                <a [routerLink]="['/lote', row.lot.slug]" class="shrink-0">
                  <img
                    [src]="row.image"
                    [alt]="row.lot.title"
                    loading="lazy"
                    class="h-24 w-full rounded-xl object-cover sm:w-36"
                  />
                </a>

                <div class="min-w-0 flex-1">
                  <p class="truncate text-xs text-muted">{{ row.auctionTitle }}</p>
                  <a
                    [routerLink]="['/lote', row.lot.slug]"
                    class="mt-0.5 block truncate font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
                  >
                    {{ row.lot.title }}
                  </a>

                  <div class="mt-3 grid gap-3 sm:grid-cols-3">
                    <div class="min-w-0">
                      <p class="text-xs text-muted">{{ t('myBids.yourBid') }}</p>
                      <p class="truncate text-sm font-semibold text-heading">{{ row.myBidText }}</p>
                    </div>
                    <div class="min-w-0">
                      <p class="text-xs text-muted">{{ t('myBids.leadingBid') }}</p>
                      <p [class]="'truncate text-sm font-semibold ' + row.accent">{{ row.leadingText }}</p>
                    </div>
                    <div class="min-w-0">
                      @if (row.group === 'arrematado' && row.award) {
                        <p class="text-xs text-muted">{{ t('myBids.totalDue') }}</p>
                        <p class="truncate text-sm font-semibold text-heading">{{ row.totalDueText }}</p>
                      } @else if (row.group === 'coberto') {
                        <p class="text-xs text-muted">{{ t('myBids.behind') }}</p>
                        <p class="truncate text-sm font-semibold text-warning-600">{{ row.behindText }}</p>
                      } @else {
                        <p class="text-xs text-muted">{{ t('common.status') }}</p>
                        <p class="truncate text-sm font-semibold text-success-600">{{ t('bid.winning') }}</p>
                      }
                    </div>
                  </div>

                  @if (row.group === 'arrematado' && row.award) {
                    <p class="mt-2 text-xs text-muted">{{ t('myBids.commission') }}: {{ row.commissionText }}</p>
                  }
                </div>

                <div class="flex shrink-0 flex-row items-center justify-between gap-3 sm:flex-col sm:items-end sm:justify-center">
                  @if (row.live) {
                    <au-countdown [target]="row.lot.closesAt" size="sm" [withIcon]="true" />
                  } @else {
                    <au-lot-status-pill [status]="row.lot.status" />
                  }
                  <a
                    [routerLink]="['/lote', row.lot.slug]"
                    class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    {{ row.group === 'coberto' && row.live ? t('myBids.coverIt') : t('common.details') }}
                    <app-icon name="arrow-right" [size]="15" />
                  </a>
                </div>
              </div>
            </li>
          }
        </ul>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="gavel" [title]="t('myBids.empty')" [description]="t('myBids.emptyDesc')">
            <a
              routerLink="/leiloes"
              class="inline-flex h-11 items-center rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('myBids.emptyCta') }}
            </a>
          </app-empty-state>
        </div>
      }
    </div>
  `,
})
export class MyBidsPageComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  protected groups = GROUPS;
  protected group = signal<MyBidGroup>('ganhando');
  protected pl = usePlural(this.lang);

  protected rows = computed(() => myLots(this.store.lots(), this.store.bids(), VISITOR_BIDDER_ID));

  protected visible = computed(() => {
    const lang = this.lang();
    return myLotsByGroup(this.rows(), this.group()).map((row) => {
      const auction = auctionById(this.store.auctions(), row.lot.auctionId);
      const award = awardOfLot(this.store.awards(), row.lot.id);
      const behind = Math.max(0, row.leading.amount + row.lot.increment - row.myBid.amount);
      return {
        ...row,
        auctionTitle: auction?.title ?? '',
        award,
        live: row.lot.status === 'aberto' && auction?.status === 'aberto',
        accent: ACCENT[row.group],
        image: auImage(row.lot.seeds[0] ?? row.lot.slug, 240, 200),
        myBidText: formatCurrency(row.myBid.amount, lang),
        leadingText: formatCurrency(row.leading.amount, lang),
        behindText: formatCurrency(behind, lang),
        totalDueText: award ? formatCurrency(award.amount + award.commission, lang) : '',
        commissionText: award ? formatCurrency(award.commission, lang) : '',
      };
    });
  });

  protected countOf(group: MyBidGroup) {
    return myLotsByGroup(this.rows(), group).length;
  }

  constructor() {
    usePageTitle('myBids.title');
  }
}
