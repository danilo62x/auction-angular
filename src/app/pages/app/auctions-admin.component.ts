import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { auctioneerById, auctionVolume, lotsOfAuction } from '@app/core/data/query';
import { formatCurrencyCompact, formatDate, fromInputDateTime, toInputDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import type { Auction, AuctionStatus } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { ModalComponent } from '@app/components/ui/modal.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { AuctionStatusPillComponent } from '@app/components/au/status-pill.component';

const STATUSES: AuctionStatus[] = ['agendado', 'aberto', 'encerrado'];

const CONTROL =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring';
const AREA =
  'w-full rounded-lg border border-themed bg-transparent p-3 text-sm text-body outline-none focus:border-brand-300 focus-ring';

interface FormState {
  id?: number;
  title: string;
  description: string;
  notice: string;
  paymentTerms: string;
  opensAt: string;
  closesAt: string;
  commissionPercent: number;
  auctioneerId: number;
  status: AuctionStatus;
  location: string;
  categoryIds: number[];
}

function toForm(auction: Auction | undefined, fallbackAuctioneer = 1): FormState {
  if (!auction) {
    const now = new Date();
    const later = new Date(Date.now() + 7 * 86_400_000);
    return {
      title: '',
      description: '',
      notice: '',
      paymentTerms: '',
      opensAt: toInputDateTime(now.toISOString()),
      closesAt: toInputDateTime(later.toISOString()),
      commissionPercent: 5,
      auctioneerId: fallbackAuctioneer,
      status: 'agendado',
      location: '',
      categoryIds: [],
    };
  }
  return {
    id: auction.id,
    title: auction.title,
    description: auction.description,
    notice: auction.notice.join('\n'),
    paymentTerms: auction.paymentTerms.join('\n'),
    opensAt: toInputDateTime(auction.opensAt),
    closesAt: toInputDateTime(auction.closesAt),
    commissionPercent: auction.commissionPercent,
    auctioneerId: auction.auctioneerId,
    status: auction.status,
    location: auction.location,
    categoryIds: [...auction.categoryIds],
  };
}

@Component({
  selector: 'app-auctions-admin-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    ModalComponent,
    EmptyStateComponent,
    IconComponent,
    AuctionStatusPillComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('auctionsAdmin.title')" [subtitle]="t('auctionsAdmin.subtitle')">
        <button
          type="button"
          (click)="openNew()"
          class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
        >
          <app-icon name="plus" [size]="18" />
          {{ t('auctionsAdmin.new') }}
        </button>
      </app-page-header>

      @if (rows().length) {
        <div class="surface-card overflow-hidden rounded-2xl border">
          <div class="overflow-x-auto">
            <table class="w-full min-w-[52rem] text-left text-sm">
              <thead>
                <tr class="border-b border-themed text-xs uppercase tracking-wider text-muted">
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.auction') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.period') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.lots') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.commission') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.auctioneer') }}</th>
                  <th class="px-5 py-3 font-medium">{{ t('auctionsAdmin.columns.status') }}</th>
                  <th class="px-5 py-3 text-right font-medium">{{ t('common.actions') }}</th>
                </tr>
              </thead>
              <tbody>
                @for (row of rows(); track row.auction.id) {
                  <tr class="border-b border-themed last:border-0">
                    <td class="max-w-[22rem] px-5 py-3">
                      <a
                        [routerLink]="['/leilao', row.auction.slug]"
                        class="block truncate font-medium text-heading hover:text-brand-600 dark:hover:text-brand-400"
                      >
                        {{ row.auction.title }}
                      </a>
                      <span class="block truncate text-xs text-muted">{{ row.auction.location }}</span>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3 text-muted">{{ row.period }}</td>
                    <td class="whitespace-nowrap px-5 py-3">
                      <span class="font-medium text-body">{{ row.lots }}</span>
                      <span class="ml-2 text-xs text-muted">{{ row.volume }}</span>
                    </td>
                    <td class="whitespace-nowrap px-5 py-3 text-body">{{ row.auction.commissionPercent }}%</td>
                    <td class="max-w-[12rem] truncate px-5 py-3 text-body">{{ row.auctioneer }}</td>
                    <td class="px-5 py-3"><au-auction-status-pill [status]="row.auction.status" /></td>
                    <td class="px-5 py-3">
                      <div class="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          (click)="openEdit(row.auction)"
                          [title]="t('common.edit')"
                          [attr.aria-label]="t('common.edit')"
                          class="rounded-lg border border-themed p-2 text-muted transition hover:text-brand-600"
                        >
                          <app-icon name="edit" [size]="15" />
                        </button>
                        <button
                          type="button"
                          (click)="remove(row.auction)"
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
          <app-empty-state icon="gavel" [title]="t('auctionsAdmin.empty')" [description]="t('auctionsAdmin.emptyDesc')">
            <button
              type="button"
              (click)="openNew()"
              class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              {{ t('auctionsAdmin.new') }}
            </button>
          </app-empty-state>
        </div>
      }

      <app-modal
        [open]="open()"
        (closed)="open.set(false)"
        size="xl"
        [title]="form().id ? t('auctionsAdmin.edit') : t('auctionsAdmin.create')"
        [hasFooter]="true"
      >
        <div class="grid gap-4 sm:grid-cols-2">
          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.title') }}</label>
            <input
              [ngModel]="form().title"
              (ngModelChange)="patch({ title: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
          </div>

          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.description') }}</label>
            <textarea
              rows="3"
              [ngModel]="form().description"
              (ngModelChange)="patch({ description: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="area"
            ></textarea>
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.opensAt') }}</label>
            <input
              type="datetime-local"
              [ngModel]="form().opensAt"
              (ngModelChange)="patch({ opensAt: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.closesAt') }}</label>
            <input
              type="datetime-local"
              [ngModel]="form().closesAt"
              (ngModelChange)="patch({ closesAt: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.commission') }}</label>
            <input
              type="number"
              min="0"
              max="30"
              step="0.5"
              [ngModel]="form().commissionPercent"
              (ngModelChange)="patch({ commissionPercent: +$event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.status') }}</label>
            <select
              [ngModel]="form().status"
              (ngModelChange)="patch({ status: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            >
              @for (status of statuses; track status) {
                <option [value]="status">{{ t('status.auction.' + status) }}</option>
              }
            </select>
          </div>

          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.auctioneer') }}</label>
            <select
              [ngModel]="form().auctioneerId"
              (ngModelChange)="patch({ auctioneerId: +$event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            >
              @for (a of store.auctioneers(); track a.id) {
                <option [value]="a.id">{{ a.name }}</option>
              }
            </select>
          </div>
          <div>
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.location') }}</label>
            <input
              [ngModel]="form().location"
              (ngModelChange)="patch({ location: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="control"
            />
          </div>

          <div class="sm:col-span-2">
            <p class="mb-1.5 text-sm font-medium text-heading">{{ t('auctionsAdmin.form.categories') }}</p>
            <div class="flex flex-wrap gap-2">
              @for (category of store.categories(); track category.id) {
                <button
                  type="button"
                  (click)="toggleCategory(category.id)"
                  [class]="
                    'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium transition ' +
                    (form().categoryIds.includes(category.id)
                      ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                      : 'border-themed text-body hover:text-heading')
                  "
                >
                  <app-icon [name]="category.icon" [size]="13" />
                  {{ category.name }}
                </button>
              }
            </div>
          </div>

          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.notice') }}</label>
            <textarea
              rows="4"
              [ngModel]="form().notice"
              (ngModelChange)="patch({ notice: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="area"
            ></textarea>
            <p class="mt-1 text-xs text-muted">{{ t('auctionsAdmin.form.noticeHint') }}</p>
          </div>

          <div class="sm:col-span-2">
            <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('auctionsAdmin.form.paymentTerms') }}</label>
            <textarea
              rows="3"
              [ngModel]="form().paymentTerms"
              (ngModelChange)="patch({ paymentTerms: $event })"
              [ngModelOptions]="{ standalone: true }"
              [class]="area"
            ></textarea>
            <p class="mt-1 text-xs text-muted">{{ t('auctionsAdmin.form.paymentTermsHint') }}</p>
          </div>
        </div>

        <ng-container modalFooter>
          <button
            type="button"
            (click)="open.set(false)"
            class="rounded-lg border border-themed px-4 py-2 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
          >
            {{ t('common.cancel') }}
          </button>
          <button
            type="button"
            (click)="submit()"
            class="rounded-lg bg-brand-500 px-4 py-2 text-sm font-medium text-white transition hover:bg-brand-600"
          >
            {{ t('common.save') }}
          </button>
        </ng-container>
      </app-modal>
    </div>
  `,
})
export class AuctionsAdminPageComponent {
  protected store = inject(AuctionService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  protected statuses = STATUSES;
  protected control = CONTROL;
  protected area = AREA;

  protected open = signal(false);
  protected form = signal<FormState>(toForm(undefined, 1));

  protected rows = computed(() => {
    const lang = this.lang();
    const lots = this.store.lots();
    const bids = this.store.bids();
    return [...this.store.auctions()]
      .sort((a, b) => b.opensAt.localeCompare(a.opensAt))
      .map((auction) => ({
        auction,
        period: `${formatDate(auction.opensAt, lang)} — ${formatDate(auction.closesAt, lang)}`,
        lots: lotsOfAuction(lots, auction.id).length,
        volume: formatCurrencyCompact(auctionVolume(lots, bids, auction.id), lang),
        auctioneer: auctioneerById(this.store.auctioneers(), auction.auctioneerId)?.name ?? '—',
      }));
  });

  constructor() {
    usePageTitle('auctionsAdmin.title');
  }

  protected patch(partial: Partial<FormState>) {
    this.form.update((f) => ({ ...f, ...partial }));
  }

  toggleCategory(id: number) {
    this.form.update((f) => ({
      ...f,
      categoryIds: f.categoryIds.includes(id) ? f.categoryIds.filter((c) => c !== id) : [...f.categoryIds, id],
    }));
  }

  openNew() {
    this.form.set(toForm(undefined, this.store.auctioneers()[0]?.id ?? 1));
    this.open.set(true);
  }

  openEdit(auction: Auction) {
    this.form.set(toForm(auction));
    this.open.set(true);
  }

  submit() {
    const form = this.form();
    this.store.saveAuction({
      id: form.id,
      title: form.title || this.transloco.translate('auctionsAdmin.new'),
      description: form.description,
      notice: form.notice
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      paymentTerms: form.paymentTerms
        .split('\n')
        .map((l) => l.trim())
        .filter(Boolean),
      opensAt: fromInputDateTime(form.opensAt),
      closesAt: fromInputDateTime(form.closesAt),
      commissionPercent: Number(form.commissionPercent) || 0,
      auctioneerId: Number(form.auctioneerId),
      status: form.status,
      location: form.location,
      categoryIds: form.categoryIds,
    });
    this.open.set(false);
    this.ui.notifySuccess(this.transloco.translate('auctionsAdmin.saved'));
  }

  remove(auction: Auction) {
    if (!window.confirm(this.transloco.translate('auctionsAdmin.confirmRemove', { title: auction.title }))) return;
    this.store.removeAuction(auction.id);
    this.ui.notify(this.transloco.translate('auctionsAdmin.removed'), 'warning');
  }
}
