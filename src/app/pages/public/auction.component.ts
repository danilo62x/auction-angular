import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { setLiteralTitle, usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { auImage } from '@app/core/data/mock';
import {
  auctionBySlug,
  auctioneerById,
  categoryById,
  lotsOfAuction,
  searchLots,
  sortLots,
  type LotSort,
} from '@app/core/data/query';
import { formatDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { CountdownComponent } from '@app/components/au/countdown.component';
import { LotCardComponent } from '@app/components/au/lot-card.component';
import { AuctionStatusPillComponent } from '@app/components/au/status-pill.component';
import { NotFoundPageComponent } from '@app/pages/app/not-found.component';

/** `value` é a chave do seletor; `SORT_VALUE` traduz para o tipo `LotSort`. */
const SORTS = [
  { value: 'closing', key: 'auction.sort.closing' },
  { value: 'number', key: 'auction.sort.number' },
  { value: 'priceAsc', key: 'auction.sort.priceAsc' },
  { value: 'priceDesc', key: 'auction.sort.priceDesc' },
  { value: 'bids', key: 'auction.sort.bids' },
];

const SORT_VALUE: Record<string, LotSort> = {
  closing: 'closing',
  number: 'number',
  priceAsc: 'price-asc',
  priceDesc: 'price-desc',
  bids: 'bids',
};

@Component({
  selector: 'app-auction-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    AvatarComponent,
    FilterBarComponent,
    FilterSelectComponent,
    CountdownComponent,
    LotCardComponent,
    AuctionStatusPillComponent,
    NotFoundPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (auction(); as auction) {
      <div *transloco="let t">
        <!-- ---- Capa ---- -->
        <section class="relative overflow-hidden border-b border-themed">
          <div class="absolute inset-0">
            <img [src]="cover()" alt="" class="h-full w-full object-cover" />
            <div class="absolute inset-0 bg-gray-900/80"></div>
          </div>
          <div class="relative mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
            <a routerLink="/leiloes" class="inline-flex items-center gap-1.5 text-sm text-white/70 transition hover:text-white">
              <app-icon name="chevron-left" [size]="15" />
              {{ t('nav.auctions') }}
            </a>
            <div class="mt-4 flex flex-wrap items-center gap-3">
              <au-auction-status-pill [status]="auction.status" />
              @for (category of auctionCategories(); track category.id) {
                <span
                  class="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur"
                >
                  <app-icon [name]="category.icon" [size]="12" />
                  {{ category.name }}
                </span>
              }
            </div>
            <h1 class="mt-4 max-w-3xl text-3xl font-bold text-white sm:text-title-md">{{ auction.title }}</h1>
            <p class="mt-3 max-w-3xl text-base text-white/80">{{ auction.description }}</p>

            <div class="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3 text-sm text-white/75">
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="calendar" [size]="15" />
                {{ opensAtText() }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="clock" [size]="15" />
                {{ closesAtText() }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="percent" [size]="15" />
                {{ t('home.hero.commission', { percent: auction.commissionPercent }) }}
              </span>
              <span class="inline-flex items-center gap-1.5">
                <app-icon name="map-pin" [size]="15" />
                {{ auction.location }}
              </span>
              @if (auction.status === 'aberto') {
                <span class="inline-flex items-center gap-1.5 text-white">
                  <app-icon name="timer" [size]="15" />
                  <au-countdown [target]="auction.closesAt" size="sm" />
                </span>
              }
              @if (auction.status === 'agendado') {
                <span class="inline-flex items-center gap-1.5 text-white">
                  <app-icon name="timer" [size]="15" />
                  <au-countdown [target]="auction.opensAt" size="sm" mode="opens" />
                </span>
              }
            </div>
          </div>
        </section>

        <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
          @if (auction.status === 'agendado') {
            <p
              class="mb-6 rounded-xl bg-warning-50 px-4 py-3 text-sm text-warning-700 dark:bg-warning-500/15 dark:text-warning-500"
            >
              {{ t('auction.scheduled') }}
            </p>
          }
          @if (auction.status === 'encerrado') {
            <p class="mb-6 rounded-xl bg-gray-100 px-4 py-3 text-sm text-body dark:bg-gray-800">
              {{ t('auction.finished') }}
            </p>
          }

          <div class="grid gap-8 lg:grid-cols-[1fr_320px]">
            <!-- ---- Lotes ---- -->
            <div class="min-w-0 lg:order-1">
              <div class="flex flex-wrap items-center justify-between gap-3">
                <h2 class="text-xl font-bold text-heading">{{ t('auction.lots') }}</h2>
                <div class="flex items-center gap-1 rounded-lg border border-themed p-1">
                  <button
                    type="button"
                    (click)="ui.setLotView('grid')"
                    [attr.aria-label]="t('common.grid')"
                    [class]="
                      'flex h-8 w-8 items-center justify-center rounded-md transition ' +
                      (ui.lotView() === 'grid' ? 'bg-brand-500 text-white' : 'text-muted hover:text-heading')
                    "
                  >
                    <app-icon name="grid" [size]="16" />
                  </button>
                  <button
                    type="button"
                    (click)="ui.setLotView('list')"
                    [attr.aria-label]="t('common.list')"
                    [class]="
                      'flex h-8 w-8 items-center justify-center rounded-md transition ' +
                      (ui.lotView() === 'list' ? 'bg-brand-500 text-white' : 'text-muted hover:text-heading')
                    "
                  >
                    <app-icon name="list" [size]="16" />
                  </button>
                </div>
              </div>

              <div class="mt-4">
                <app-filter-bar
                  [search]="search()"
                  (searchChange)="search.set($event)"
                  [searchPlaceholder]="t('lotsAdmin.searchPlaceholder')"
                >
                  <app-filter-select
                    [value]="categoryId()"
                    (valueChange)="categoryId.set($event)"
                    [label]="t('common.category')"
                  >
                    <option value="">{{ t('common.all') }}</option>
                    @for (category of auctionCategories(); track category.id) {
                      <option [value]="category.id">{{ category.name }}</option>
                    }
                  </app-filter-select>
                  <app-filter-select [value]="sort()" (valueChange)="sort.set($event)" [label]="t('common.sortBy')">
                    @for (option of sorts; track option.value) {
                      <option [value]="option.value">{{ t(option.key) }}</option>
                    }
                  </app-filter-select>
                </app-filter-bar>
              </div>

              @if (visible().length) {
                @if (ui.lotView() === 'grid') {
                  <div class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
                    @for (lot of visible(); track lot.id) {
                      <au-lot-card [lot]="lot" />
                    }
                  </div>
                } @else {
                  <div class="flex flex-col gap-3">
                    @for (lot of visible(); track lot.id) {
                      <au-lot-card [lot]="lot" view="list" />
                    }
                  </div>
                }
              } @else {
                <div class="surface-card rounded-2xl border">
                  <app-empty-state icon="package" [title]="t('auction.empty')" [description]="t('auction.emptyDesc')">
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

            <!-- ---- Edital e condições ---- -->
            <aside class="min-w-0 space-y-6 lg:order-2">
              <section class="surface-card rounded-2xl border p-5">
                <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                  <app-icon name="user" [size]="16" />
                  {{ t('auctions.auctioneer') }}
                </h2>
                <div class="mt-4 flex items-center gap-3">
                  <app-avatar [src]="auctioneer()?.avatar" [name]="auctioneer()?.name" size="md" />
                  <div class="min-w-0">
                    <p class="truncate font-medium text-heading">{{ auctioneer()?.name ?? '—' }}</p>
                    <p class="truncate text-xs text-muted">
                      {{ t('auction.registration', { code: auctioneer()?.registration ?? '—' }) }}
                    </p>
                  </div>
                </div>
                <p class="mt-3 inline-flex items-center gap-1.5 text-sm text-muted">
                  <app-icon name="phone" [size]="14" />
                  {{ auctioneer()?.phone ?? '—' }}
                </p>
              </section>

              <section class="surface-card rounded-2xl border p-5">
                <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                  <app-icon name="file-text" [size]="16" />
                  {{ t('auction.notice') }}
                </h2>
                <ul class="mt-4 space-y-3 text-sm text-muted">
                  @for (paragraph of auction.notice; track $index) {
                    <li class="flex gap-2">
                      <span class="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-brand-500"></span>
                      <span class="min-w-0">{{ paragraph }}</span>
                    </li>
                  }
                </ul>
              </section>

              <section class="surface-card rounded-2xl border p-5">
                <h2 class="flex items-center gap-2 text-base font-semibold text-heading">
                  <app-icon name="credit-card" [size]="16" />
                  {{ t('auction.payment') }}
                </h2>
                <ul class="mt-4 space-y-3 text-sm text-muted">
                  @for (term of auction.paymentTerms; track $index) {
                    <li class="flex gap-2">
                      <app-icon name="check" [size]="15" class="mt-0.5 text-success-500" />
                      <span class="min-w-0">{{ term }}</span>
                    </li>
                  }
                </ul>
              </section>
            </aside>
          </div>
        </div>
      </div>
    } @else {
      <app-not-found-page />
    }
  `,
})
export class AuctionPageComponent {
  private store = inject(AuctionService);
  protected ui = inject(UiService);
  private lang = activeLang();

  /** Ligado por `withComponentInputBinding()`. */
  readonly slug = input('');

  protected sorts = SORTS;
  protected search = signal('');
  protected categoryId = signal('');
  protected sort = signal('closing');

  protected auction = computed(() => auctionBySlug(this.store.auctions(), this.slug()));
  protected cover = computed(() => auImage(this.auction()?.coverSeed ?? 'pregao', 1600, 700));
  protected opensAtText = computed(() => formatDateTime(this.auction()?.opensAt ?? '', this.lang()));
  protected closesAtText = computed(() => formatDateTime(this.auction()?.closesAt ?? '', this.lang()));
  protected auctioneer = computed(() => {
    const auction = this.auction();
    return auction ? auctioneerById(this.store.auctioneers(), auction.auctioneerId) : undefined;
  });
  protected auctionCategories = computed(() => {
    const auction = this.auction();
    if (!auction) return [];
    return auction.categoryIds
      .map((id) => categoryById(this.store.categories(), id))
      .filter((c): c is NonNullable<typeof c> => Boolean(c));
  });

  protected visible = computed(() => {
    const auction = this.auction();
    if (!auction) return [];
    let list = lotsOfAuction(this.store.lots(), auction.id);
    const categoryId = this.categoryId();
    if (categoryId) list = list.filter((l) => String(l.categoryId) === categoryId);
    list = searchLots(list, this.search());
    return sortLots(list, this.store.bids(), SORT_VALUE[this.sort()] ?? 'closing');
  });

  constructor() {
    usePageTitle();
    effect(() => {
      const auction = this.auction();
      if (auction) setLiteralTitle(auction.title);
    });
  }

  clearFilters() {
    this.search.set('');
    this.categoryId.set('');
  }
}
