import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { AuctionService } from '@app/core/services/auction.service';
import { IconComponent } from '@app/components/ui/icon-base.component';

@Component({
  selector: 'app-public-footer',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <footer class="surface-card border-t border-themed" *transloco="let t">
      <div class="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div class="flex flex-col items-start justify-between gap-8 lg:flex-row">
          <div class="max-w-sm">
            <a routerLink="/" class="flex items-center gap-2.5">
              <span class="flex h-9 w-9 items-center justify-center rounded-xl bg-brand-500 text-white">
                <app-icon name="gavel" [size]="18" />
              </span>
              <span class="text-lg font-bold text-heading">{{ t('brand') }}</span>
            </a>
            <p class="mt-4 text-sm text-muted">{{ t('footer.tagline') }}</p>
          </div>

          <div class="flex flex-wrap gap-x-10 gap-y-2 text-sm">
            <a routerLink="/leiloes" class="text-muted transition hover:text-brand-600">{{ t('nav.auctions') }}</a>
            @for (category of topCategories(); track category.id) {
              <a
                routerLink="/leiloes"
                [queryParams]="{ categoria: category.slug }"
                class="text-muted transition hover:text-brand-600"
              >
                {{ category.name }}
              </a>
            }
            <a routerLink="/como-funciona" class="text-muted transition hover:text-brand-600">{{
              t('nav.howItWorks')
            }}</a>
            <a routerLink="/meus-lances" class="text-muted transition hover:text-brand-600">{{ t('nav.myBids') }}</a>
          </div>
        </div>

        <div class="mt-10 flex flex-col items-center justify-between gap-4 border-t border-themed pt-6 sm:flex-row">
          <p class="text-xs text-muted">© {{ year }} {{ t('brand') }}. {{ t('footer.rights') }}</p>
          <div class="flex flex-wrap items-center justify-center gap-4 text-xs text-muted">
            <a routerLink="/como-funciona" class="hover:text-brand-500">{{ t('footer.notice') }}</a>
            <a href="#" class="hover:text-brand-500">{{ t('footer.privacy') }}</a>
            <a href="#" class="hover:text-brand-500">{{ t('footer.terms') }}</a>
          </div>
        </div>
      </div>
    </footer>
  `,
})
export class PublicFooterComponent {
  private store = inject(AuctionService);
  protected year = new Date().getFullYear();
  protected topCategories = computed(() => this.store.categories().slice(0, 4));
}
