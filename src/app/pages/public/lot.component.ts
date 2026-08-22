import { ChangeDetectionStrategy, Component, computed, effect, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle, usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import {
  auctionById,
  bidCount,
  bidderCount,
  categoryById,
  lotBySlug,
  similarLots,
} from '@app/core/data/query';
import { formatDateTime, formatNumber } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { BreadcrumbComponent, type Crumb } from '@app/components/ui/breadcrumb.component';
import { BidBoxComponent } from '@app/components/au/bid-box.component';
import { BidHistoryComponent } from '@app/components/au/bid-history.component';
import { LotCardComponent } from '@app/components/au/lot-card.component';
import { LotGalleryComponent } from '@app/components/au/lot-gallery.component';
import { LotStatusPillComponent } from '@app/components/au/status-pill.component';
import { NotFoundPageComponent } from '@app/pages/app/not-found.component';

@Component({
  selector: 'app-lot-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    BreadcrumbComponent,
    BidBoxComponent,
    BidHistoryComponent,
    LotCardComponent,
    LotGalleryComponent,
    LotStatusPillComponent,
    NotFoundPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lot(); as lot) {
      <div class="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8" *transloco="let t">
        <app-breadcrumb [items]="crumbs()" />

        <div class="mt-6 grid gap-8 lg:grid-cols-[1fr_380px]">
          <!-- ---- Conteúdo do lote ---- -->
          <div class="min-w-0">
            <div class="flex flex-wrap items-center gap-3">
              <au-lot-status-pill [status]="lot.status" />
              @if (category(); as category) {
                <a
                  routerLink="/leiloes"
                  [queryParams]="{ categoria: category.slug }"
                  class="inline-flex items-center gap-1.5 rounded-full border border-themed px-3 py-1 text-xs font-medium text-body transition hover:border-brand-300 hover:text-brand-600"
                >
                  <app-icon [name]="category.icon" [size]="12" />
                  {{ category.name }}
                </a>
              }
              <span class="text-xs text-muted">{{ t('lot.number', { number: lot.number }) }}</span>
            </div>

            <h1 class="mt-3 text-2xl font-bold text-heading sm:text-title-sm">{{ lot.title }}</h1>

            <div class="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-muted">
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="eye" [size]="14" />
                {{ pl('common.viewsCount', lot.views) | transloco: { count: lot.views } }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="bookmark" [size]="14" />
                {{ pl('common.watchersCount', lot.watchers) | transloco: { count: lot.watchers } }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="users" [size]="14" />
                {{ pl('common.biddersCount', bidders()) | transloco: { count: bidders() } }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="clock" [size]="14" />
                {{ closesAtText() }}
              </span>
            </div>

            <div class="mt-6">
              <au-lot-gallery [seeds]="lot.seeds" [alt]="lot.title" />
            </div>

            <section class="surface-card mt-6 rounded-2xl border p-5">
              <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                <app-icon name="file-text" [size]="16" />
                {{ t('lot.description') }}
              </h2>
              <p class="mt-3 text-sm leading-relaxed text-body">{{ lot.description }}</p>
            </section>

            <section class="surface-card mt-5 rounded-2xl border p-5">
              <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                <app-icon name="shield-check" [size]="16" />
                {{ t('lot.report') }}
              </h2>
              <p class="mt-3 text-sm leading-relaxed text-body">{{ lot.report }}</p>
            </section>

            <section class="surface-card mt-5 rounded-2xl border p-5">
              <div class="flex flex-wrap items-center justify-between gap-2">
                <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                  <app-icon name="gavel" [size]="16" />
                  {{ t('lot.history') }}
                </h2>
                <span class="text-xs text-muted">{{ pl('common.bidsCount', count()) | transloco: { count: count() } }}</span>
              </div>
              <div class="mt-2">
                <au-bid-history [lotId]="lot.id" />
              </div>
            </section>
          </div>

          <!-- ---- Caixa de lance ---- -->
          <div class="min-w-0 lg:sticky lg:top-24 lg:self-start">
            <au-bid-box [lot]="lot" />

            @if (auction(); as auction) {
              <div class="surface-card mt-5 rounded-2xl border p-5">
                <p class="text-xs text-muted">{{ t('common.auction') }}</p>
                <a
                  [routerLink]="['/leilao', auction.slug]"
                  class="mt-1 block font-semibold text-heading transition hover:text-brand-600 dark:hover:text-brand-400"
                >
                  {{ auction.title }}
                </a>
                <p class="mt-2 inline-flex items-center gap-1.5 text-xs text-muted">
                  <app-icon name="map-pin" [size]="13" />
                  {{ auction.location }}
                </p>
                <p class="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                  <app-icon name="eye" [size]="13" />
                  {{ viewsText() }}
                </p>
              </div>
            }
          </div>
        </div>

        <!-- ---- Lotes parecidos ---- -->
        @if (similar().length > 0) {
          <section class="mt-12">
            <h2 class="text-xl font-bold text-heading">{{ t('lot.similar') }}</h2>
            <div class="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              @for (item of similar(); track item.id) {
                <au-lot-card [lot]="item" [showAuction]="true" />
              }
            </div>
          </section>
        }
      </div>
    } @else {
      <app-not-found-page />
    }
  `,
})
export class LotPageComponent {
  private store = inject(AuctionService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  /** Ligado por `withComponentInputBinding()`. */
  readonly slug = input('');

  protected pl = usePlural(this.lang);

  protected lot = computed(() => lotBySlug(this.store.lots(), this.slug()));
  protected auction = computed(() => {
    const lot = this.lot();
    return lot ? auctionById(this.store.auctions(), lot.auctionId) : undefined;
  });
  protected category = computed(() => {
    const lot = this.lot();
    return lot ? categoryById(this.store.categories(), lot.categoryId) : undefined;
  });
  protected count = computed(() => (this.lot() ? bidCount(this.store.bids(), this.lot()!.id) : 0));
  protected bidders = computed(() => (this.lot() ? bidderCount(this.store.bids(), this.lot()!.id) : 0));
  protected similar = computed(() => {
    const lot = this.lot();
    return lot ? similarLots(this.store.lots(), lot, 4) : [];
  });
  protected closesAtText = computed(() => formatDateTime(this.lot()?.closesAt ?? '', this.lang()));
  protected viewsText = computed(() => formatNumber(this.lot()?.views ?? 0, this.lang()));

  protected crumbs = computed<Crumb[]>(() => {
    const lot = this.lot();
    const auction = this.auction();
    return [
      { label: this.tr('nav.home'), href: '/' },
      { label: auction?.title ?? this.tr('nav.auctions'), href: `/leilao/${auction?.slug ?? ''}` },
      { label: this.tr('lot.number', { number: lot?.number ?? 0 }) },
    ];
  });

  private tr(key: string, params?: Record<string, unknown>) {
    this.lang();
    return this.transloco.translate(key, params);
  }

  constructor() {
    usePageTitle();
    effect(() => {
      const lot = this.lot();
      if (lot) setLiteralTitle(lot.title);
    });
  }
}
