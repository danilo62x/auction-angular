import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { formatCurrency, formatDate } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Bidder } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { FilterBarComponent } from '@app/components/ui/filter-bar.component';
import { FilterSelectComponent } from '@app/components/ui/filter-select.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AvatarComponent } from '@app/components/ui/avatar.component';
import { BadgeComponent } from '@app/components/ui/badge.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';

const CONTROL =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring';

@Component({
  selector: 'app-bidders-page',
  standalone: true,
  imports: [
    FormsModule,
    TranslocoModule,
    PageHeaderComponent,
    FilterBarComponent,
    FilterSelectComponent,
    EmptyStateComponent,
    IconComponent,
    AvatarComponent,
    BadgeComponent,
    ModalComponent,
    SwitchToggleComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('bidders.title')" [subtitle]="t('bidders.subtitle')" />

      <app-filter-bar
        [search]="search()"
        (searchChange)="search.set($event)"
        [searchPlaceholder]="t('bidders.searchPlaceholder')"
      >
        <app-filter-select [value]="auctionId()" (valueChange)="auctionId.set($event)" [label]="t('bidders.filterAuction')">
          <option value="">{{ t('common.all') }}</option>
          @for (a of store.auctions(); track a.id) {
            <option [value]="a.id">{{ a.title }}</option>
          }
        </app-filter-select>
        <label class="flex items-center gap-2 text-sm text-muted">
          <span class="whitespace-nowrap">{{ t('bidders.onlyBlocked') }}</span>
          <app-switch-toggle [checked]="onlyBlocked()" (changed)="onlyBlocked.set($event)" size="sm" />
        </label>
      </app-filter-bar>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[56rem] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('bidders.columns.bidder') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('bidders.columns.document') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('bidders.columns.joined') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('bidders.columns.limit') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('bidders.columns.auctions') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('bidders.columns.status') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.bidder.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="px-5 py-3">
                      <div class="flex items-center gap-3">
                        <app-avatar [src]="row.bidder.avatar" [name]="row.bidder.name" size="sm" />
                        <div class="min-w-0 max-w-[16rem]">
                          <p class="truncate font-medium text-heading">{{ row.bidder.name }}</p>
                          <p class="truncate text-xs text-muted">{{ row.bidder.email }}</p>
                        </div>
                      </div>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3 text-muted">{{ row.bidder.document }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-muted">{{ row.joined }}</td>
                    <td class="whitespace-nowrap px-5 py-3 text-right text-body">
                      {{ row.bidder.limit === null ? t('bidders.noLimit') : row.limitText }}
                    </td>
                    <td class="px-5 py-3">
                      <span class="inline-flex items-center gap-1.5 text-xs text-muted">
                        <app-icon name="gavel" [size]="13" />
                        <span class="font-medium text-body">{{ row.bidder.auctionIds.length }}</span>
                      </span>
                    </td>
                    <td class="px-5 py-3">
                      @if (row.bidder.blocked) {
                        <app-badge color="error" [dot]="true">{{ t('bidders.blocked') }}</app-badge>
                      } @else {
                        <app-badge color="success" [dot]="true">{{ t('bidders.active') }}</app-badge>
                      }
                    </td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          (click)="openEnrollment(row.bidder)"
                          [title]="t('bidders.enrollTitle')"
                          [attr.aria-label]="t('bidders.enrollTitle')"
                          class="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                        >
                          <app-icon name="user-check" [size]="15" />
                        </button>
                        <button
                          type="button"
                          (click)="onToggleBlock(row.bidder)"
                          [title]="row.bidder.blocked ? t('bidders.unblock') : t('bidders.block')"
                          [attr.aria-label]="row.bidder.blocked ? t('bidders.unblock') : t('bidders.block')"
                          [class]="
                            'rounded-lg border border-themed p-2 transition ' +
                            (row.bidder.blocked ? 'text-error-500' : 'text-muted hover:text-error-500')
                          "
                        >
                          <app-icon name="ban" [size]="15" />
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
          <app-empty-state icon="users" [title]="t('bidders.empty')" [description]="t('bidders.emptyDesc')">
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

      <app-modal
        [open]="current() !== null"
        (closed)="editingId.set(null)"
        [title]="current()?.name"
        [subtitle]="t('bidders.enrollHint')"
        size="lg"
        [hasFooter]="true"
      >
        @if (current(); as current) {
          <div class="space-y-5">
            <div>
              <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('bidders.limitLabel') }}</label>
              <input
                type="number"
                min="0"
                step="1000"
                [ngModel]="limitValue()"
                (ngModelChange)="limitValue.set($event)"
                [ngModelOptions]="{ standalone: true }"
                [placeholder]="t('bidders.noLimit')"
                [class]="control"
              />
            </div>

            <div>
              <p class="mb-2 text-sm font-medium text-heading">{{ t('bidders.enrollTitle') }}</p>
              <ul class="divide-y divide-themed">
                @for (auction of store.auctions(); track auction.id) {
                  <li class="flex items-center justify-between gap-3 py-3">
                    <div class="min-w-0">
                      <p class="truncate text-sm font-medium text-heading">{{ auction.title }}</p>
                      <p class="truncate text-xs text-muted">
                        {{ t('status.auction.' + auction.status) }} · {{ closesAt(auction.closesAt) }}
                      </p>
                    </div>
                    <app-switch-toggle
                      [checked]="current.auctionIds.includes(auction.id)"
                      (changed)="toggleEnrollment(current.id, auction.id)"
                      size="sm"
                    />
                  </li>
                }
              </ul>
            </div>
          </div>
        }

        <ng-container modalFooter>
          <button
            type="button"
            (click)="editingId.set(null)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.close') }}
          </button>
          <button
            type="button"
            (click)="saveLimit()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class BiddersPageComponent {
  protected store = inject(AuctionService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected control = CONTROL;
  protected search = signal('');
  protected auctionId = signal('');
  protected onlyBlocked = signal(false);
  protected editingId = signal<number | null>(null);
  protected limitValue = signal('');

  protected current = computed(() => {
    const id = this.editingId();
    return id === null ? null : (this.store.bidders().find((b) => b.id === id) ?? null);
  });

  protected rows = computed(() => {
    const lang = this.lang();
    const q = this.search().trim().toLowerCase();
    return this.store
      .bidders()
      .filter((b) => {
        if (this.onlyBlocked() && !b.blocked) return false;
        if (this.auctionId() && !b.auctionIds.includes(Number(this.auctionId()))) return false;
        if (!q) return true;
        return b.name.toLowerCase().includes(q) || b.document.toLowerCase().includes(q);
      })
      .map((bidder) => ({
        bidder,
        joined: formatDate(bidder.joinedAt, lang),
        limitText: bidder.limit === null ? '' : formatCurrency(bidder.limit, lang),
      }));
  });

  protected closesAt(iso: string) {
    return formatDate(iso, this.lang());
  }

  constructor() {
    usePageTitle('bidders.title');
  }

  openEnrollment(bidder: Bidder) {
    this.editingId.set(bidder.id);
    this.limitValue.set(bidder.limit === null ? '' : String(bidder.limit));
  }

  saveLimit() {
    const current = this.current();
    if (!current) return;
    const raw = String(this.limitValue()).trim();
    this.store.saveBidder({ id: current.id, limit: raw === '' ? null : Number(raw) });
    this.ui.notifySuccess(this.transloco.translate('bidders.limitSaved'));
    this.editingId.set(null);
  }

  toggleEnrollment(bidderId: number, auctionId: number) {
    this.store.toggleEnrollment(bidderId, auctionId);
    this.ui.notifySuccess(this.transloco.translate('bidders.enrollUpdated'));
  }

  onToggleBlock(bidder: Bidder) {
    this.store.toggleBlocked(bidder.id);
    if (bidder.blocked) this.ui.notifySuccess(this.transloco.translate('bidders.unblockedToast'));
    else this.ui.notify(this.transloco.translate('bidders.blockedToast'), 'warning');
  }

  clearFilters() {
    this.search.set('');
    this.auctionId.set('');
    this.onlyBlocked.set(false);
  }
}
