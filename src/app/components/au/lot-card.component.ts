import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuctionService } from '@app/core/services/auction.service';
import { auImage } from '@app/core/data/mock';
import { auctionById, bidCount, categoryById, currentPrice, topBid } from '@app/core/data/query';
import { formatCurrency } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Lot } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CountdownComponent } from './countdown.component';
import { WatchButtonComponent } from './watch-button.component';
import { LotStatusPillComponent } from './status-pill.component';

@Component({
  selector: 'au-lot-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, CountdownComponent, WatchButtonComponent, LotStatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (view() === 'list') {
        <a
          [routerLink]="['/lote', lot().slug]"
          class="surface-card flex gap-4 rounded-xl border p-3 transition hover:shadow-theme-md"
        >
          <img [src]="thumb()" [alt]="lot().title" loading="lazy" class="h-24 w-28 shrink-0 rounded-lg object-cover sm:w-32" />
          <div class="flex min-w-0 flex-1 flex-col justify-between gap-2">
            <div class="min-w-0">
              <p class="text-xs text-muted">
                {{ t('lot.number', { number: lot().number }) }}{{ category() ? ' · ' + category()!.name : '' }}
              </p>
              <h3 class="mt-0.5 line-clamp-2 font-semibold text-heading">{{ lot().title }}</h3>
            </div>
            <div class="flex flex-wrap items-end justify-between gap-2">
              <div class="min-w-0">
                <p class="text-xs text-muted">{{ hasBids() ? t('lot.currentPrice') : t('lot.startPrice') }}</p>
                <p class="truncate text-lg font-bold text-heading">{{ priceText() }}</p>
              </div>
              <div class="flex flex-col items-end gap-1">
                @if (live()) {
                  <au-countdown [target]="lot().closesAt" size="sm" [withIcon]="true" />
                } @else {
                  <au-lot-status-pill [status]="lot().status" />
                }
                <span class="text-xs text-muted">{{ pl('common.bidsCount', count()) | transloco: { count: count() } }}</span>
              </div>
            </div>
          </div>
        </a>
      } @else {
        <div class="surface-card group flex flex-col overflow-hidden rounded-2xl border transition hover:shadow-theme-lg">
          <a [routerLink]="['/lote', lot().slug]" class="relative block">
            <img
              [src]="cover()"
              [alt]="lot().title"
              loading="lazy"
              class="aspect-[4/3] w-full object-cover transition duration-300 group-hover:scale-[1.02]"
            />
            <span class="absolute left-3 top-3">
              @if (live()) {
                <span
                  class="inline-flex items-center gap-1.5 rounded-full bg-gray-900/75 px-2.5 py-1 text-xs font-medium text-white backdrop-blur"
                >
                  <app-icon name="gavel" [size]="12" />
                  {{ t('lot.number', { number: lot().number }) }}
                </span>
              } @else {
                <au-lot-status-pill [status]="lot().status" />
              }
            </span>
            <span class="absolute right-3 top-3">
              <au-watch-button [lotId]="lot().id" />
            </span>
          </a>

          <div class="flex min-w-0 flex-1 flex-col p-4">
            @if (showAuction() && auction()) {
              <p class="truncate text-xs text-muted">{{ auction()!.title }}</p>
            }
            <a [routerLink]="['/lote', lot().slug]" class="min-w-0">
              <h3
                class="line-clamp-2 font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
              >
                {{ lot().title }}
              </h3>
            </a>
            @if (category()) {
              <p class="mt-1 inline-flex items-center gap-1.5 text-xs text-muted">
                <app-icon [name]="category()!.icon" [size]="13" />
                <span class="truncate">{{ category()!.name }}</span>
              </p>
            }

            <div class="mt-4 flex items-end justify-between gap-3">
              <div class="min-w-0">
                <p class="text-xs text-muted">{{ hasBids() ? t('lot.currentPrice') : t('lot.startPrice') }}</p>
                <p class="truncate text-lg font-bold text-heading">{{ priceText() }}</p>
              </div>
              <span class="shrink-0 text-xs text-muted">{{
                pl('common.bidsCount', count()) | transloco: { count: count() }
              }}</span>
            </div>

            <div class="mt-4 flex items-center justify-between gap-2 border-t border-themed pt-3">
              @if (live()) {
                <au-countdown [target]="lot().closesAt" size="sm" [withIcon]="true" />
              } @else if (lot().status === 'arrematado') {
                <span class="inline-flex items-center gap-1.5 text-xs font-medium text-brand-600 dark:text-brand-400">
                  <app-icon name="award" [size]="14" />
                  {{ soldText() }}
                </span>
              } @else {
                <span class="text-xs text-muted">{{ t('countdown.ended') }}</span>
              }
              <a
                [routerLink]="['/lote', lot().slug]"
                class="inline-flex items-center gap-1 text-xs font-medium text-brand-500 transition hover:text-brand-600"
              >
                {{ t('common.details') }}
                <app-icon name="chevron-right" [size]="13" />
              </a>
            </div>
          </div>
        </div>
      }
    </ng-container>
  `,
})
export class LotCardComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  readonly lot = input.required<Lot>();
  /** Mostra o nome do pregão acima do título. */
  readonly showAuction = input(false);
  readonly view = input<'grid' | 'list'>('grid');

  protected pl = usePlural(this.lang);

  protected category = computed(() => categoryById(this.store.categories(), this.lot().categoryId));
  protected auction = computed(() => auctionById(this.store.auctions(), this.lot().auctionId));
  protected price = computed(() => currentPrice(this.lot(), this.store.bids()));
  protected count = computed(() => bidCount(this.store.bids(), this.lot().id));
  protected hasBids = computed(() => this.count() > 0);
  protected live = computed(() => this.lot().status === 'aberto' && this.auction()?.status === 'aberto');
  protected cover = computed(() => auImage(this.lot().seeds[0] ?? this.lot().slug, 640, 480));
  protected thumb = computed(() => auImage(this.lot().seeds[0] ?? this.lot().slug, 240, 200));
  protected priceText = computed(() => formatCurrency(this.price(), this.lang()));
  protected soldText = computed(() =>
    formatCurrency(topBid(this.store.bids(), this.lot().id)?.amount ?? this.price(), this.lang())
  );
}
