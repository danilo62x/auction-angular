import { ChangeDetectionStrategy, Component, computed, effect, inject, input, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { setLiteralTitle, usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { UiService } from '@app/core/services/ui.service';
import { auImage } from '@app/core/data/mock';
import { auctionById, bidCount, commissionOf, currentPrice, lotById } from '@app/core/data/query';
import { formatCurrency, fromInputDateTime, toInputDateTime } from '@app/lib/format';
import { activeLang } from '@app/lib/lang';
import { usePlural } from '@app/lib/i18n';
import type { Bid, LotStatus } from '@app/core/data/types';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent } from '@app/components/ui/tabs.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { BidHistoryComponent } from '@app/components/au/bid-history.component';
import { LotStatusPillComponent } from '@app/components/au/status-pill.component';
import { NotFoundPageComponent } from './not-found.component';
import type { Crumb } from '@app/components/ui/breadcrumb.component';

const STATUSES: LotStatus[] = ['aberto', 'arrematado', 'sem-lance', 'retirado'];
const STATUS_KEY: Record<LotStatus, string> = {
  aberto: 'aberto',
  arrematado: 'arrematado',
  'sem-lance': 'semLance',
  retirado: 'retirado',
};

const CONTROL =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring';
const AREA =
  'w-full rounded-lg border border-themed bg-transparent p-3 text-sm leading-relaxed text-body outline-none focus:border-brand-300 focus-ring';

@Component({
  selector: 'app-lot-editor-page',
  standalone: true,
  imports: [
    FormsModule,
    RouterLink,
    TranslocoModule,
    PageHeaderComponent,
    TabsComponent,
    EmptyStateComponent,
    IconComponent,
    SwitchToggleComponent,
    BidHistoryComponent,
    LotStatusPillComponent,
    NotFoundPageComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (lot(); as lot) {
      <div *transloco="let t">
        <app-page-header [title]="title() || lot.title" [subtitle]="auction()?.title" [crumbs]="crumbs()">
          <div class="flex items-center gap-2">
            <a
              routerLink="/app/lotes"
              class="inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
            >
              <app-icon name="chevron-left" [size]="16" />
              {{ t('lotEditor.backToList') }}
            </a>
            <button
              type="button"
              (click)="save()"
              class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
            >
              <app-icon name="check" [size]="16" />
              {{ t('common.save') }}
            </button>
          </div>
        </app-page-header>

        <div class="mb-5 flex flex-wrap items-center gap-3">
          <au-lot-status-pill [status]="lot.status" />
          <a
            [routerLink]="['/lote', lot.slug]"
            class="inline-flex items-center gap-1.5 text-xs font-medium text-brand-500 hover:text-brand-600"
          >
            <app-icon name="external-link" [size]="13" />
            {{ t('appNav.viewSite') }}
          </a>
        </div>

        <div class="surface-card rounded-2xl border p-5">
          <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
            <!-- ---- Dados ---- -->
            @if (tab() === 0) {
              <div class="grid gap-4 sm:grid-cols-2">
                <div class="sm:col-span-2">
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.title') }}</label>
                  <input
                    [ngModel]="title()"
                    (ngModelChange)="title.set($event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.description') }}</label>
                  <textarea
                    rows="4"
                    [ngModel]="description()"
                    (ngModelChange)="description.set($event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="area"
                  ></textarea>
                </div>
                <div class="sm:col-span-2">
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.report') }}</label>
                  <textarea
                    rows="4"
                    [ngModel]="report()"
                    (ngModelChange)="report.set($event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="area"
                  ></textarea>
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.category') }}</label>
                  <select
                    [ngModel]="categoryId()"
                    (ngModelChange)="categoryId.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  >
                    @for (c of store.categories(); track c.id) {
                      <option [value]="c.id">{{ c.name }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.auction') }}</label>
                  <select
                    [ngModel]="auctionId()"
                    (ngModelChange)="auctionId.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  >
                    @for (a of store.auctions(); track a.id) {
                      <option [value]="a.id">{{ a.title }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.status') }}</label>
                  <select
                    [ngModel]="status()"
                    (ngModelChange)="status.set($event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  >
                    @for (s of statuses; track s) {
                      <option [value]="s">{{ t('status.lot.' + statusKey(s)) }}</option>
                    }
                  </select>
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.data.closesAt') }}</label>
                  <input
                    type="datetime-local"
                    [ngModel]="closesAt()"
                    (ngModelChange)="closesAt.set($event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
              </div>
            }

            <!-- ---- Fotos ---- -->
            @if (tab() === 1) {
              <div>
                <div class="flex flex-wrap items-end justify-between gap-3">
                  <div class="min-w-0">
                    <h3 class="text-sm font-medium text-heading">{{ t('lotEditor.photos.title') }}</h3>
                    <p class="mt-0.5 text-xs text-muted">{{ t('lotEditor.photos.hint') }}</p>
                  </div>
                  <div class="flex items-end gap-2">
                    <div>
                      <label class="mb-1.5 block text-xs font-medium text-heading">{{ t('lotEditor.photos.seed') }}</label>
                      <input
                        [ngModel]="newSeed()"
                        (ngModelChange)="newSeed.set($event)"
                        [ngModelOptions]="{ standalone: true }"
                        placeholder="lote-foto-nova"
                        class="h-10 w-44 rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring"
                      />
                    </div>
                    <button
                      type="button"
                      (click)="addSeed()"
                      class="inline-flex h-10 items-center gap-2 rounded-lg bg-brand-500 px-4 text-sm font-medium text-white transition hover:bg-brand-600"
                    >
                      <app-icon name="upload" [size]="16" />
                      {{ t('lotEditor.photos.add') }}
                    </button>
                  </div>
                </div>

                @if (seeds().length) {
                  <div class="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    @for (seed of seeds(); track seed + $index; let i = $index) {
                      <figure class="surface-card overflow-hidden rounded-xl border">
                        <img [src]="photo(seed)" [alt]="seed" class="aspect-[3/2] w-full object-cover" />
                        <figcaption class="flex items-center justify-between gap-2 p-3">
                          <span class="min-w-0 truncate text-xs text-muted">{{ seed }}</span>
                          <span class="flex shrink-0 items-center gap-1">
                            @if (i === 0) {
                              <span
                                class="rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
                              >
                                {{ t('lotEditor.photos.cover') }}
                              </span>
                            }
                            <button
                              type="button"
                              (click)="removeSeed(i)"
                              [title]="t('lotEditor.photos.remove')"
                              [attr.aria-label]="t('lotEditor.photos.remove')"
                              class="rounded-lg border border-themed p-1.5 text-muted transition hover:border-error-300 hover:text-error-500"
                            >
                              <app-icon name="trash" [size]="14" />
                            </button>
                          </span>
                        </figcaption>
                      </figure>
                    }
                  </div>
                } @else {
                  <app-empty-state
                    icon="image"
                    [title]="t('lotEditor.photos.empty')"
                    [description]="t('lotEditor.photos.emptyDesc')"
                  />
                }
              </div>
            }

            <!-- ---- Preço ---- -->
            @if (tab() === 2) {
              <div class="grid gap-5 lg:grid-cols-2">
                <div class="space-y-4">
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.price.start') }}</label>
                    <input
                      type="number"
                      min="0"
                      step="100"
                      [ngModel]="startPrice()"
                      (ngModelChange)="startPrice.set(+$event)"
                      [ngModelOptions]="{ standalone: true }"
                      [class]="control"
                    />
                  </div>
                  <div>
                    <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('lotEditor.price.increment') }}</label>
                    <input
                      type="number"
                      min="1"
                      step="50"
                      [ngModel]="increment()"
                      (ngModelChange)="increment.set(+$event)"
                      [ngModelOptions]="{ standalone: true }"
                      [class]="control"
                    />
                  </div>

                  <div class="rounded-xl border border-dashed border-themed p-4">
                    <div class="flex items-start justify-between gap-3">
                      <div class="min-w-0">
                        <p class="text-sm font-medium text-heading">{{ t('lotEditor.price.reserveOn') }}</p>
                        <p class="mt-0.5 text-xs text-muted">{{ t('lotEditor.price.reserveHint') }}</p>
                      </div>
                      <app-switch-toggle [checked]="hasReserve()" (changed)="hasReserve.set($event)" size="sm" />
                    </div>
                    @if (hasReserve()) {
                      <div class="mt-3">
                        <label class="mb-1.5 block text-xs font-medium text-heading">{{ t('lotEditor.price.reserve') }}</label>
                        <input
                          type="number"
                          min="0"
                          step="100"
                          [ngModel]="reservePrice()"
                          (ngModelChange)="reservePrice.set(+$event)"
                          [ngModelOptions]="{ standalone: true }"
                          [class]="control"
                        />
                      </div>
                    }
                  </div>
                </div>

                <div class="surface-card rounded-xl border p-5">
                  <p class="text-xs text-muted">{{ t('lotEditor.price.current') }}</p>
                  <p class="mt-1 text-2xl font-bold text-heading">{{ priceText() }}</p>
                  <p class="mt-1 text-xs text-muted">{{ t('lotEditor.price.currentHint') }}</p>

                  <dl class="mt-5 space-y-3 text-sm">
                    <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                      <dt class="text-muted">{{ pl('common.bidsCount', bids()) | transloco: { count: bids() } }}</dt>
                      <dd class="font-medium text-body">{{ startPriceText() }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                      <dt class="text-muted">{{ t('lotEditor.price.commission') }}</dt>
                      <dd class="font-medium text-body">{{ auction()?.commissionPercent ?? 0 }}% · {{ commissionText() }}</dd>
                    </div>
                    <div class="flex items-center justify-between gap-3 border-t border-themed pt-3">
                      <dt class="text-muted">{{ t('lotEditor.price.estimate') }}</dt>
                      <dd class="font-semibold text-heading">{{ estimateText() }}</dd>
                    </div>
                  </dl>
                </div>
              </div>
            }

            <!-- ---- Lances ---- -->
            @if (tab() === 3) {
              <div>
                <div class="flex flex-wrap items-center justify-between gap-2">
                  <h3 class="text-sm font-medium text-heading">{{ t('lotEditor.bids.title') }}</h3>
                  <span class="text-xs text-muted">{{ pl('common.bidsCount', bids()) | transloco: { count: bids() } }}</span>
                </div>
                <div class="mt-2">
                  <au-bid-history
                    [lotId]="lot.id"
                    [mask]="false"
                    [withCanceled]="true"
                    [cancelable]="true"
                    (cancel)="onCancelBid($event)"
                  />
                </div>
              </div>
            }
          </app-tabs>
        </div>
      </div>
    } @else {
      <app-not-found-page />
    }
  `,
})
export class LotEditorPageComponent {
  protected store = inject(AuctionService);
  private ui = inject(UiService);
  private transloco = inject(TranslocoService);
  private lang = activeLang();

  /** Ligado por `withComponentInputBinding()`. */
  readonly id = input('');

  protected statuses = STATUSES;
  protected control = CONTROL;
  protected area = AREA;
  protected pl = usePlural(this.lang);

  protected tab = signal(0);
  protected title = signal('');
  protected description = signal('');
  protected report = signal('');
  protected categoryId = signal(1);
  protected auctionId = signal(1);
  protected status = signal<LotStatus>('aberto');
  protected closesAt = signal('');
  protected seeds = signal<string[]>([]);
  protected newSeed = signal('');
  protected startPrice = signal(0);
  protected increment = signal(0);
  protected hasReserve = signal(false);
  protected reservePrice = signal(0);

  protected lot = computed(() => lotById(this.store.lots(), Number(this.id())));
  protected auction = computed(() => {
    const lot = this.lot();
    return lot ? auctionById(this.store.auctions(), lot.auctionId) : undefined;
  });
  protected price = computed(() => {
    const lot = this.lot();
    return lot ? currentPrice(lot, this.store.bids()) : 0;
  });
  protected commission = computed(() => {
    const auction = this.auction();
    return auction ? commissionOf(this.price(), auction.commissionPercent) : 0;
  });
  protected bids = computed(() => (this.lot() ? bidCount(this.store.bids(), this.lot()!.id) : 0));

  protected priceText = computed(() => formatCurrency(this.price(), this.lang()));
  protected startPriceText = computed(() => formatCurrency(this.lot()?.startPrice ?? 0, this.lang()));
  protected commissionText = computed(() => formatCurrency(this.commission(), this.lang()));
  protected estimateText = computed(() => formatCurrency(this.price() + this.commission(), this.lang()));

  protected tabs = computed(() => {
    this.lang();
    return [
      { label: this.transloco.translate('lotEditor.tabs.data'), icon: 'file-text' },
      { label: this.transloco.translate('lotEditor.tabs.photos'), icon: 'image' },
      { label: this.transloco.translate('lotEditor.tabs.price'), icon: 'dollar' },
      { label: this.transloco.translate('lotEditor.tabs.bids'), icon: 'gavel' },
    ];
  });

  protected crumbs = computed<Crumb[]>(() => {
    this.lang();
    return [
      { label: this.transloco.translate('appNav.lots'), href: '/app/lotes' },
      { label: this.transloco.translate('lotEditor.title', { number: this.lot()?.number ?? 0 }) },
    ];
  });

  private loadedId = -1;

  constructor() {
    usePageTitle();
    effect(() => {
      const lot = this.lot();
      if (!lot || lot.id === this.loadedId) return;
      this.loadedId = lot.id;
      setLiteralTitle(lot.title);
      this.title.set(lot.title);
      this.description.set(lot.description);
      this.report.set(lot.report);
      this.categoryId.set(lot.categoryId);
      this.auctionId.set(lot.auctionId);
      this.status.set(lot.status);
      this.closesAt.set(toInputDateTime(lot.closesAt));
      this.seeds.set([...lot.seeds]);
      this.startPrice.set(lot.startPrice);
      this.increment.set(lot.increment);
      this.hasReserve.set(lot.reservePrice !== null);
      this.reservePrice.set(lot.reservePrice ?? 0);
    });
  }

  protected statusKey(status: LotStatus) {
    return STATUS_KEY[status];
  }

  protected photo(seed: string) {
    return auImage(seed, 480, 320);
  }

  addSeed() {
    const seed = this.newSeed().trim();
    if (!seed) return;
    this.seeds.update((list) => [...list, seed]);
    this.newSeed.set('');
  }

  removeSeed(index: number) {
    this.seeds.update((list) => list.filter((_, i) => i !== index));
  }

  save() {
    const lot = this.lot();
    if (!lot) return;
    this.store.saveLot({
      id: lot.id,
      title: this.title(),
      description: this.description(),
      report: this.report(),
      categoryId: Number(this.categoryId()),
      auctionId: Number(this.auctionId()),
      status: this.status(),
      closesAt: fromInputDateTime(this.closesAt()),
      seeds: this.seeds(),
      startPrice: Number(this.startPrice()) || 0,
      increment: Number(this.increment()) || 1,
      reservePrice: this.hasReserve() ? Number(this.reservePrice()) || 0 : null,
    });
    this.ui.notifySuccess(this.transloco.translate('lotEditor.saved'));
  }

  onCancelBid(bid: Bid) {
    const value = formatCurrency(bid.amount, this.lang());
    if (!window.confirm(this.transloco.translate('lotEditor.bids.confirmCancel', { value }))) return;
    this.store.cancelBid(bid.id);
    this.ui.notify(this.transloco.translate('lotEditor.bids.canceled'), 'warning');
  }
}
