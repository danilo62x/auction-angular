import { ChangeDetectionStrategy, Component, computed, inject, input, output } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { AuctionService } from '@app/core/services/auction.service';
import { VISITOR_BIDDER_ID } from '@app/core/data/mock';
import { allBidsOfLot, bidderById, bidsOfLot, topBid } from '@app/core/data/query';
import { formatCurrency, formatDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Bid } from '@app/core/data/types';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';

interface Row {
  bid: Bid;
  name: string;
  avatar: string | undefined;
  fullName: string | undefined;
  mine: boolean;
  leading: boolean;
  amount: string;
  at: string;
}

/** "Marina Duarte" vira "M***a D***e" na vitrine pública. */
function maskName(name: string): string {
  return name
    .split(' ')
    .map((part) => (part.length <= 2 ? part : `${part[0]}***${part[part.length - 1]}`))
    .join(' ');
}

@Component({
  selector: 'au-bid-history',
  standalone: true,
  imports: [TranslocoModule, AvatarComponent, BadgeComponent, EmptyStateComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <ng-container *transloco="let t">
      @if (rows().length === 0) {
        <app-empty-state icon="gavel" [title]="t('lot.historyEmpty')" [description]="t('lot.historyEmptyDesc')" />
      } @else {
        <ul class="divide-y divide-themed">
          @for (row of rows(); track row.bid.id) {
            <li class="flex items-center gap-3 py-3">
              <app-avatar [src]="row.avatar" [name]="row.fullName" size="sm" />
              <div class="min-w-0 flex-1">
                <p class="flex flex-wrap items-center gap-1.5 text-sm font-medium text-heading">
                  <span class="truncate">{{ row.name }}</span>
                  @if (row.mine) {
                    <app-badge color="brand">{{ t('lot.you') }}</app-badge>
                  }
                  @if (row.bid.auto) {
                    <span class="inline-flex items-center gap-1 text-xs font-normal text-muted">
                      <app-icon name="zap" [size]="12" />
                      {{ t('lot.auto') }}
                    </span>
                  }
                </p>
                <p class="text-xs text-muted">{{ row.at }}</p>
              </div>
              <div class="shrink-0 text-right">
                <p [class]="'text-sm font-semibold ' + (row.bid.canceled ? 'text-muted line-through' : 'text-heading')">
                  {{ row.amount }}
                </p>
                @if (row.bid.canceled) {
                  <span class="text-xs text-error-500">{{ t('lot.canceled') }}</span>
                } @else if (row.leading) {
                  <span class="text-xs font-medium text-success-600">{{ t('lot.leading') }}</span>
                }
              </div>
              @if (cancelable() && !row.bid.canceled) {
                <button
                  type="button"
                  (click)="cancel.emit(row.bid)"
                  [title]="t('lotEditor.bids.cancel')"
                  [attr.aria-label]="t('lotEditor.bids.cancel')"
                  class="shrink-0 rounded-lg border border-themed p-2 text-muted transition hover:border-error-300 hover:text-error-500"
                >
                  <app-icon name="ban" [size]="15" />
                </button>
              }
            </li>
          }
        </ul>
      }
    </ng-container>
  `,
})
export class BidHistoryComponent {
  private store = inject(AuctionService);
  private lang = activeLang();

  readonly lotId = input.required<number>();
  /** Esconde o nome completo dos outros participantes (site público). */
  readonly mask = input(true);
  /** Inclui lances cancelados (área do leiloeiro). */
  readonly withCanceled = input(false);
  readonly limit = input<number | undefined>(undefined);
  /** Liga o botão de cancelar lance (área do leiloeiro). */
  readonly cancelable = input(false);

  readonly cancel = output<Bid>();

  protected rows = computed<Row[]>(() => {
    const bids = this.store.bids();
    const bidders = this.store.bidders();
    const list = this.withCanceled() ? allBidsOfLot(bids, this.lotId()) : bidsOfLot(bids, this.lotId());
    const max = this.limit();
    const visible = max ? list.slice(0, max) : list;
    const leadingId = topBid(bids, this.lotId())?.id;
    const lang = this.lang();

    return visible.map((bid) => {
      const bidder = bidderById(bidders, bid.bidderId);
      const mine = bid.bidderId === VISITOR_BIDDER_ID;
      const name = bidder ? (this.mask() && !mine ? maskName(bidder.name) : bidder.name) : '—';
      return {
        bid,
        name,
        avatar: bidder?.avatar,
        fullName: bidder?.name,
        mine,
        leading: bid.id === leadingId,
        amount: formatCurrency(bid.amount, lang),
        at: formatDateTime(bid.at, lang),
      };
    });
  });
}
