import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { auImage } from '@app/core/data/mock';
import { auctionById, bidCount, categoryById, currentPrice, searchLots } from '@app/core/data/query';
import { formatCurrency, formatDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Lot, LotStatus } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { CountdownComponent } from '@app/components/au/countdown.component';
import { LotStatusPillComponent } from '@app/components/au/status-pill.component';

const STATUSES: LotStatus[] = ['aberto', 'arrematado', 'sem-lance', 'retirado'];
const STATUS_KEY: Record<LotStatus, string> = {
  aberto: 'aberto',
  arrematado: 'arrematado',
  'sem-lance': 'semLance',
  retirado: 'retirado',
};

@Component({
  selector: 'app-lots-admin-page',
  standalone: true,
  imports: [
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    CountdownComponent,
    LotStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('lotsAdmin.title')" [subtitle]="t('lotsAdmin.subtitle')">
        <button
          type="button"
          (click)="createLot()"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="18" />
          {{ t('lotsAdmin.new') }}
        </button>
      </app-page-header>

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('lotsAdmin.searchPlaceholder')"
      >
        <app-filter-select [value]="auctionId()" (valueChange)="auctionId.set($event)" [label]="t('common.auction')">
          <option value="">{{ t('common.all') }}</option>
          @for (a of store.auctions(); track a.id) {
            <option [value]="a.id">{{ a.title }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="categoryId()" (valueChange)="categoryId.set($event)" [label]="t('common.category')">
          <option value="">{{ t('common.all') }}</option>
          @for (c of store.categories(); track c.id) {
            <option [value]="c.id">{{ c.name }}</option>
          }
        </app-filter-select>
        <app-filter-select [value]="status()" (valueChange)="status.set($event)" [label]="t('common.status')">
          <option value="">{{ t('common.all') }}</option>
          @for (s of statuses; track s) {
            <option [value]="s">{{ t('status.lot.' + statusKey(s)) }}</option>
          }
        </app-filter-select>
      </app-filter-bar>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[64rem] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('lotsAdmin.columns.lot') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('lotsAdmin.columns.auction') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('lotsAdmin.columns.start') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('lotsAdmin.columns.increment') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('lotsAdmin.columns.reserve') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('lotsAdmin.columns.current') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('lotsAdmin.columns.bids') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('lotsAdmin.columns.closes') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('lotsAdmin.columns.status') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.lot.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <img [src]="row.image" alt="" loading="lazy" class="h-10 w-10 shrink-0 rounded-lg object-cover" />
                        <div class="min-w-0 max-w-[18rem]">
                          <a
                            [routerLink]="['/app/lotes', row.lot.id]"
                            class="block truncate font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                          >
                            {{ row.lot.number }}. {{ row.lot.title }}
                          </a>
                          <span class="block truncate text-xs text-muted">{{ row.category }}</span>
                        </div>
                      </div>
                    </td>
                    <td class="max-w-[14rem] truncate px-5 py-3 text-muted">{{ row.auctionTitle }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-muted">{{ row.startPrice }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-muted">{{ row.increment }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-muted">{{ row.reserve }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right font-semibold text-heading">{{ row.current }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-body">{{ row.bids }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-muted">
                      @if (row.live) {
                        <au-countdown [target]="row.lot.closesAt" size="sm" />
                      } @else {
                        {{ row.closesAt }}
                      }
                    </td>
                    <td class="px-5 py-3"><au-lot-status-pill [status]="row.lot.status" /></td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        @if (row.live) {
                          <button
                            type="button"
                            (click)="close(row.lot)"
                            [title]="t('lotsAdmin.closeNow')"
                            [attr.aria-label]="t('lotsAdmin.closeNow')"
                            class="rounded-lg border border-themed p-2 text-muted transition hover:text-warning-600"
                          >
                            <app-icon name="flag" [size]="15" />
                          </button>
                        }
                        <a
                          [routerLink]="['/app/lotes', row.lot.id]"
                          [title]="t('common.edit')"
                          [attr.aria-label]="t('common.edit')"
                          class="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                        >
                          <app-icon name="edit" [size]="15" />
                        </a>
                        <button
                          type="button"
                          (click)="remove(row.lot)"
                          [title]="t('common.remove')"
                          [attr.aria-label]="t('common.remove')"
                          class="rounded-lg border border-themed p-2 text-muted transition hover:border-error-300 hover:text-error-500"
                        >
                          <app-icon name="trash" [size]="15" />
                        </button>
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
          <app-empty-state icon="package" [title]="t('lotsAdmin.empty')" [description]="t('lotsAdmin.emptyDesc')">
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
export class LotsAdminPageComponent {
  protected store = inject(AuctionService);
  private ui = inject(UiService);
  private router = inject(Router);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected statuses = STATUSES;
  protected search = signal('');
  protected auctionId = signal('');
  protected categoryId = signal('');
  protected status = signal('');

  protected statusKey(status: LotStatus) {
    return STATUS_KEY[status];
  }

  protected rows = computed(() => {
    const lang = this.lang();
    const bids = this.store.bids();
    let list = [...this.store.lots()];
    if (this.auctionId()) list = list.filter((l) => String(l.auctionId) === this.auctionId());
    if (this.categoryId()) list = list.filter((l) => String(l.categoryId) === this.categoryId());
    if (this.status()) list = list.filter((l) => l.status === this.status());
    list = searchLots(list, this.search());
    return list
      .sort((a, b) => a.auctionId - b.auctionId || a.number - b.number)
      .map((lot) => {
        const auction = auctionById(this.store.auctions(), lot.auctionId);
        const category = categoryById(this.store.categories(), lot.categoryId);
        return {
          lot,
          auctionTitle: auction?.title ?? '—',
          category: category?.name ?? '—',
          live: lot.status === 'aberto' && auction?.status === 'aberto',
          image: auImage(lot.seeds[0] ?? lot.slug, 96, 96),
          startPrice: formatCurrency(lot.startPrice, lang),
          increment: formatCurrency(lot.increment, lang),
          reserve: lot.reservePrice === null ? '—' : formatCurrency(lot.reservePrice, lang),
          current: formatCurrency(currentPrice(lot, bids), lang),
          bids: bidCount(bids, lot.id),
          closesAt: formatDateTime(lot.closesAt, lang),
        };
      });
  });

  constructor() {
    usePageTitle('lotsAdmin.title');
  }

  createLot() {
    const target = this.auctionId() ? Number(this.auctionId()) : this.store.auctions()[0]?.id;
    const lot = this.store.saveLot({ auctionId: target, title: this.transloco.translate('lotsAdmin.new') });
    this.ui.notifySuccess(this.transloco.translate('lotsAdmin.created'));
    this.router.navigate(['/app/lotes', lot.id]);
  }

  remove(lot: Lot) {
    if (!window.confirm(this.transloco.translate('lotsAdmin.confirmRemove', { title: lot.title }))) return;
    this.store.removeLot(lot.id);
    this.ui.notify(this.transloco.translate('lotsAdmin.removed'), 'warning');
  }

  close(lot: Lot) {
    this.store.closeLot(lot.id);
    this.ui.notifySuccess(this.transloco.translate('lotsAdmin.closed'));
  }

  clearFilters() {
    this.search.set('');
    this.auctionId.set('');
    this.categoryId.set('');
    this.status.set('');
  }
}
