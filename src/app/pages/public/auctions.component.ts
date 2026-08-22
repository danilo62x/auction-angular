import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { categoryBySlug } from '@app/core/data/query';
import type { AuctionStatus } from '@app/core/data/types';
import { IconComponent } from '@app/components/ui/icon-base.component';
import { EmptyStateComponent } from '@app/components/ui/empty-state.component';
import { AuctionCardComponent } from '@app/components/au/auction-card.component';

type Filter = 'all' | AuctionStatus;

const FILTERS: Filter[] = ['all', 'aberto', 'agendado', 'encerrado'];
const ORDER: Record<AuctionStatus, number> = { aberto: 0, agendado: 1, encerrado: 2 };

@Component({
  selector: 'app-auctions-page',
  standalone: true,
  imports: [TranslocoModule, IconComponent, EmptyStateComponent, AuctionCardComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-8">
        <h1 class="text-title-sm font-bold text-heading">{{ t('auctions.title') }}</h1>
        <p class="mt-1 text-sm text-muted">{{ t('auctions.subtitle') }}</p>
      </header>

      <div class="mb-6 flex flex-wrap items-center gap-2">
        @for (value of filters; track value) {
          <button
            type="button"
            (click)="filter.set(value)"
            [class]="
              'rounded-full px-4 py-2 text-sm font-medium transition ' +
              (filter() === value
                ? 'bg-brand-500 text-white'
                : 'surface-card border border-themed text-body hover:text-heading')
            "
          >
            {{ value === 'all' ? t('auctions.filterAll') : t('status.auction.' + value) }}
          </button>
        }

        @if (category(); as cat) {
          <button
            type="button"
            (click)="clearCategory()"
            class="ml-auto inline-flex items-center gap-2 rounded-full border border-brand-300 bg-brand-50 px-4 py-2 text-sm font-medium text-brand-600 dark:bg-brand-500/15 dark:text-brand-400"
          >
            <app-icon [name]="cat.icon" [size]="14" />
            {{ cat.name }}
            <app-icon name="x" [size]="14" />
          </button>
        }
      </div>

      @if (list().length) {
        <div class="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          @for (auction of list(); track auction.id) {
            <au-auction-card [auction]="auction" />
          }
        </div>
      } @else {
        <div class="surface-card rounded-2xl border">
          <app-empty-state icon="gavel" [title]="t('auctions.empty')" [description]="t('auctions.emptyDesc')">
            <button
              type="button"
              (click)="clearAll()"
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
export class AuctionsPageComponent {
  private store = inject(AuctionService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);

  protected filters = FILTERS;
  protected filter = signal<Filter>('all');

  private params = toSignal(this.route.queryParamMap, { initialValue: this.route.snapshot.queryParamMap });
  protected categorySlug = computed(() => this.params().get('categoria') ?? '');
  protected category = computed(() => {
    const slug = this.categorySlug();
    return slug ? categoryBySlug(this.store.categories(), slug) : undefined;
  });

  protected list = computed(() => {
    let out = [...this.store.auctions()];
    const filter = this.filter();
    const category = this.category();
    if (filter !== 'all') out = out.filter((a) => a.status === filter);
    if (category) out = out.filter((a) => a.categoryIds.includes(category.id));
    return out.sort((a, b) => ORDER[a.status] - ORDER[b.status] || a.closesAt.localeCompare(b.closesAt));
  });

  constructor() {
    usePageTitle('auctions.title');
  }

  clearCategory() {
    this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
  }

  clearAll() {
    this.filter.set('all');
    this.clearCategory();
  }
}
