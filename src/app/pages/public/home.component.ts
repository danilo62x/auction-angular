import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { auImage } from '@app/core/data/mock';
import {
  auctioneerById,
  bidderCount,
  closingSoon,
  featuredAuction,
  latestAwards,
  lotsOfAuction,
  lotsOfCategory,
  sellThroughRate,
  valueInDispute,
} from '@app/core/data/query';
import {
  formatCurrency,
  formatCurrencyCompact,
  formatDate,
  formatNumber,
  formatPercent,
} from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { CountdownComponent } from '@app/components/au/countdown.component';
import { LotCardComponent } from '@app/components/au/lot-card.component';
import { CategoryCardComponent } from '@app/components/au/category-card.component';

const STEP_KEYS = ['s1', 's3', 's4'] as const;
const STEP_ICONS = ['user-check', 'gavel', 'timer'];

@Component({
  selector: 'app-home-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    IconComponent,
    EmptyStateComponent,
    CountdownComponent,
    LotCardComponent,
    CategoryCardComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <!-- ---- Pregão em destaque ----
           A camada escura fica em "absolute inset-0" e o conteúdo em
           "relative": com "-z-10" o overlay some atrás do fundo da página. -->
      @if (featured(); as auction) {
        <section class="relative overflow-hidden border-b border-themed">
          <div class="absolute inset-0">
            <img [src]="heroImage()" alt="" class="h-full w-full object-cover" />
            <div class="absolute inset-0 bg-gray-900/80 backdrop-blur-sm"></div>
          </div>

          <div class="relative mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8 lg:py-20">
            <div class="grid items-center gap-10 lg:grid-cols-[1.15fr_1fr]">
              <div class="min-w-0">
                <p
                  class="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-medium text-white/90 backdrop-blur"
                >
                  <app-icon name="gavel" [size]="13" />
                  {{ t('home.hero.eyebrow') }}
                </p>
                <h1 class="mt-5 text-3xl font-bold text-white sm:text-title-md lg:text-title-lg">
                  {{ auction.title }}
                </h1>
                <p class="mt-4 max-w-2xl text-base text-white/80">{{ auction.description }}</p>

                <div class="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-white/70">
                  <span class="inline-flex items-center gap-1.5">
                    <app-icon name="package" [size]="15" />
                    {{ pl('home.hero.openLots', openLots()) | transloco: { count: openLots() } }}
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <app-icon name="percent" [size]="15" />
                    {{ t('home.hero.commission', { percent: auction.commissionPercent }) }}
                  </span>
                  <span class="inline-flex items-center gap-1.5">
                    <app-icon name="map-pin" [size]="15" />
                    {{ auction.location }}
                  </span>
                </div>

                <div class="mt-7 flex flex-wrap items-center gap-3">
                  <a
                    [routerLink]="['/leilao', auction.slug]"
                    class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                  >
                    <app-icon name="gavel" [size]="16" />
                    {{ t('home.hero.cta') }}
                  </a>
                  <a
                    routerLink="/como-funciona"
                    class="inline-flex h-11 items-center gap-2 rounded-lg border border-white/30 px-5 text-sm font-medium text-white transition hover:bg-white/10"
                  >
                    {{ t('home.hero.secondary') }}
                  </a>
                </div>
              </div>

              <div class="min-w-0 rounded-2xl border border-white/15 bg-white/10 p-6 backdrop-blur">
                <p class="text-xs uppercase tracking-wider text-white/60">{{ t('countdown.endsIn') }}</p>
                <div class="mt-2 text-white">
                  <au-countdown [target]="auction.closesAt" size="lg" />
                </div>
                <dl class="mt-6 space-y-3 text-sm">
                  <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                    <dt class="text-white/60">{{ t('auctions.opensAt') }}</dt>
                    <dd class="font-medium text-white">{{ heroOpensAt() }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                    <dt class="text-white/60">{{ t('auctions.closesAt') }}</dt>
                    <dd class="font-medium text-white">{{ heroClosesAt() }}</dd>
                  </div>
                  <div class="flex items-center justify-between gap-3 border-t border-white/15 pt-3">
                    <dt class="text-white/60">{{ t('auctions.auctioneer') }}</dt>
                    <dd class="truncate font-medium text-white">{{ auctioneer()?.name ?? '—' }}</dd>
                  </div>
                </dl>
                <p class="mt-4 text-xs text-white/60">
                  {{ t('home.hero.byAuctioneer', { name: auctioneer()?.name ?? '—' }) }}
                </p>
              </div>
            </div>
          </div>
        </section>
      }

      <!-- ---- Encerrando primeiro ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="flex flex-wrap items-end justify-between gap-3">
          <div class="min-w-0">
            <h2 class="text-title-sm font-bold text-heading">{{ t('home.closing.title') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.closing.subtitle') }}</p>
          </div>
          <a routerLink="/leiloes" class="inline-flex items-center gap-1 text-sm font-medium text-brand-500 hover:text-brand-600">
            {{ t('common.viewAll') }}
            <app-icon name="arrow-right" [size]="15" />
          </a>
        </div>

        @if (closing().length) {
          <div class="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            @for (lot of closing(); track lot.id) {
              <au-lot-card [lot]="lot" [showAuction]="true" />
            }
          </div>
        } @else {
          <div class="surface-card mt-6 rounded-2xl border">
            <app-empty-state icon="timer" [title]="t('home.closing.empty')" [description]="t('home.closing.emptyDesc')" />
          </div>
        }
      </section>

      <!-- ---- Categorias ---- -->
      <section class="border-y border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.categories.title') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.categories.subtitle') }}</p>
          <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            @for (row of categoryRows(); track row.category.id) {
              <au-category-card [category]="row.category" [count]="row.count" />
            }
          </div>
        </div>
      </section>

      <!-- ---- Como funciona ---- -->
      <section class="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div class="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div class="min-w-0">
            <h2 class="text-title-sm font-bold text-heading">{{ t('home.how.title') }}</h2>
            <p class="mt-1 text-sm text-muted">{{ t('home.how.subtitle') }}</p>
            <a
              routerLink="/como-funciona"
              class="mt-5 inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-5 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              {{ t('home.how.cta') }}
              <app-icon name="arrow-right" [size]="15" />
            </a>
          </div>

          <ol class="grid gap-4 sm:grid-cols-3">
            @for (step of steps; track step.key) {
              <li class="surface-card rounded-2xl border p-5">
                <span class="flex h-11 w-11 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <app-icon [name]="step.icon" [size]="20" />
                </span>
                <h3 class="mt-4 font-semibold text-heading">{{ t('howItWorks.steps.' + step.key + '.title') }}</h3>
                <p class="mt-1.5 text-sm text-muted">{{ t('howItWorks.steps.' + step.key + '.text') }}</p>
              </li>
            }
          </ol>
        </div>
      </section>

      <!-- ---- Últimos arremates ---- -->
      <section class="border-t border-themed bg-gray-50 py-14 dark:bg-gray-900/40">
        <div class="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <h2 class="text-title-sm font-bold text-heading">{{ t('home.awards.title') }}</h2>
          <p class="mt-1 text-sm text-muted">{{ t('home.awards.subtitle') }}</p>

          @if (recentAwards().length) {
            <div class="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              @for (row of recentAwards(); track row.lot.id) {
                <a
                  [routerLink]="['/lote', row.lot.slug]"
                  class="surface-card group flex gap-4 rounded-2xl border p-4 transition hover:shadow-theme-md"
                >
                  <img [src]="row.image" [alt]="row.lot.title" loading="lazy" class="h-16 w-16 shrink-0 rounded-xl object-cover" />
                  <div class="min-w-0 flex-1">
                    <h3
                      class="line-clamp-2 text-sm font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
                    >
                      {{ row.lot.title }}
                    </h3>
                    <p class="mt-1 truncate text-sm font-bold text-brand-600 dark:text-brand-400">{{ row.totalText }}</p>
                    <p class="truncate text-xs text-muted">
                      {{ pl('common.bidsCount', row.bidders) | transloco: { count: row.bidders } }} · {{ row.date }}
                    </p>
                  </div>
                </a>
              }
            </div>
          } @else {
            <div class="surface-card mt-6 rounded-2xl border">
              <app-empty-state icon="award" [title]="t('home.awards.empty')" />
            </div>
          }

          <!-- ---- Números ---- -->
          <div class="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            @for (stat of stats(); track stat.key) {
              <div class="surface-card flex items-center gap-4 rounded-2xl border p-5">
                <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                  <app-icon [name]="stat.icon" [size]="20" />
                </span>
                <div class="min-w-0">
                  <p class="truncate text-xl font-bold text-heading">{{ stat.value }}</p>
                  <p class="truncate text-xs text-muted">{{ t(stat.key) }}</p>
                </div>
              </div>
            }
          </div>
        </div>
      </section>
    </div>
  `,
})
export class HomePageComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  protected pl = usePlural(this.lang);
  protected steps = STEP_KEYS.map((key, i) => ({ key, icon: STEP_ICONS[i] }));

  protected featured = computed(() => featuredAuction(this.store.auctions()));
  protected heroImage = computed(() => auImage(this.featured()?.coverSeed ?? 'pregao', 1600, 900));
  protected heroOpensAt = computed(() => formatDate(this.featured()?.opensAt ?? '', this.lang()));
  protected heroClosesAt = computed(() => formatDate(this.featured()?.closesAt ?? '', this.lang()));
  protected auctioneer = computed(() => {
    const featured = this.featured();
    return featured ? auctioneerById(this.store.auctioneers(), featured.auctioneerId) : undefined;
  });
  protected openLots = computed(() => {
    const featured = this.featured();
    return featured ? lotsOfAuction(this.store.lots(), featured.id).filter((l) => l.status === 'aberto').length : 0;
  });

  protected closing = computed(() => closingSoon(this.store.lots(), this.store.auctions(), 8));

  protected categoryRows = computed(() =>
    this.store.categories().map((category) => ({
      category,
      count: lotsOfCategory(this.store.lots(), category.id).length,
    }))
  );

  protected recentAwards = computed(() => {
    const lang = this.lang();
    return latestAwards(
      this.store.awards(),
      this.store.lots(),
      this.store.auctions(),
      this.store.bidders(),
      4
    ).map((row) => ({
      ...row,
      image: auImage(row.lot.seeds[0] ?? row.lot.slug, 160, 160),
      totalText: formatCurrency(row.total, lang),
      bidders: bidderCount(this.store.bids(), row.lot.id),
      date: formatDate(row.award.at, lang),
    }));
  });

  protected stats = computed(() => {
    const lang = this.lang();
    return [
      { key: 'home.stats.lots', icon: 'package', value: formatNumber(this.store.lots().length, lang) },
      { key: 'home.stats.bidders', icon: 'users', value: formatNumber(this.store.bidders().length, lang) },
      { key: 'home.stats.sold', icon: 'trending-up', value: formatPercent(sellThroughRate(this.store.lots()), lang) },
      {
        key: 'home.stats.volume',
        icon: 'dollar',
        value: formatCurrencyCompact(
          valueInDispute(this.store.lots(), this.store.auctions(), this.store.bids()),
          lang
        ),
      },
    ];
  });

  constructor() {
    usePageTitle();
  }
}
