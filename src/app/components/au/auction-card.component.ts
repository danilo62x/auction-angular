import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuctionService } from '@app/core/services/auction.service';
import { auImage } from '@app/core/data/mock';
import { auctioneerById, lotsOfAuction } from '@app/core/data/query';
import { formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Auction } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CountdownComponent } from './countdown.component';
import { AuctionStatusPillComponent } from './status-pill.component';

@Component({
  selector: 'au-auction-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent, CountdownComponent, AuctionStatusPillComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div
      class="surface-card group flex flex-col overflow-hidden rounded-2xl border transition hover:shadow-theme-lg"
      *transloco="let t"
    >
      <a [routerLink]="['/leilao', auction().slug]" class="relative block">
        <img [src]="cover()" [alt]="auction().title" loading="lazy" class="aspect-[16/9] w-full object-cover" />
        <span class="absolute left-3 top-3">
          <au-auction-status-pill [status]="auction().status" />
        </span>
      </a>

      <div class="flex min-w-0 flex-1 flex-col p-5">
        <a [routerLink]="['/leilao', auction().slug]" class="min-w-0">
          <h3
            class="line-clamp-2 text-lg font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
          >
            {{ auction().title }}
          </h3>
        </a>
        <p class="mt-2 line-clamp-2 text-sm text-muted">{{ auction().description }}</p>

        <dl class="mt-4 grid grid-cols-2 gap-3 text-xs">
          <div class="min-w-0">
            <dt class="text-muted">{{ t('auctions.opensAt') }}</dt>
            <dd class="truncate font-medium text-body">{{ opensAt() }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-muted">{{ t('auctions.closesAt') }}</dt>
            <dd class="truncate font-medium text-body">{{ closesAt() }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-muted">{{ t('auctions.auctioneer') }}</dt>
            <dd class="truncate font-medium text-body">{{ auctioneer()?.name ?? '—' }}</dd>
          </div>
          <div class="min-w-0">
            <dt class="text-muted">{{ t('auctions.commission') }}</dt>
            <dd class="truncate font-medium text-body">{{ auction().commissionPercent }}%</dd>
          </div>
        </dl>

        <div class="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-themed pt-4">
          <span class="inline-flex items-center gap-1.5 text-xs text-muted">
            <app-icon name="package" [size]="14" />
            {{ pl('common.lotsCount', count()) | transloco: { count: count() } }}
          </span>
          @if (auction().status === 'aberto') {
            <au-countdown [target]="auction().closesAt" size="sm" [withIcon]="true" />
          } @else if (auction().status === 'agendado') {
            <au-countdown [target]="auction().opensAt" size="sm" mode="opens" [withIcon]="true" />
          } @else {
            <span class="text-xs text-muted">{{ closesAt() }}</span>
          }
        </div>

        <a
          [routerLink]="['/leilao', auction().slug]"
          class="mt-4 inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          {{ t('auctions.view') }}
          <app-icon name="arrow-right" [size]="15" />
        </a>
      </div>
    </div>
  `,
})
export class AuctionCardComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  readonly auction = input.required<Auction>();

  protected pl = usePlural(this.lang);
  protected count = computed(() => lotsOfAuction(this.store.lots(), this.auction().id).length);
  protected auctioneer = computed(() => auctioneerById(this.store.auctioneers(), this.auction().auctioneerId));
  protected cover = computed(() => auImage(this.auction().coverSeed, 800, 450));
  protected opensAt = computed(() => formatDate(this.auction().opensAt, this.lang()));
  protected closesAt = computed(() => formatDate(this.auction().closesAt, this.lang()));
}
