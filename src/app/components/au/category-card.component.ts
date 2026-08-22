import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { IconComponent } from '@app/components/ui/icon-base.component';
import type { Category } from '@app/core/data/types';
import { usePlural } from '@app/lib/i18n';

@Component({
  selector: 'au-category-card',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a
      routerLink="/leiloes"
      [queryParams]="{ categoria: category().slug }"
      class="surface-card group flex items-center gap-4 rounded-2xl border p-4 transition hover:shadow-theme-md"
    >
      <span
        class="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl"
        [style.backgroundColor]="tint()"
        [style.color]="category().color"
      >
        <app-icon [name]="category().icon" [size]="22" />
      </span>
      <span class="min-w-0 flex-1">
        <span
          class="block truncate font-semibold text-heading transition group-hover:text-brand-600 dark:group-hover:text-brand-400"
        >
          {{ category().name }}
        </span>
        <span class="block text-xs text-muted">{{
          pl('home.categories.lots', count()) | transloco: { count: count() }
        }}</span>
      </span>
      <app-icon name="chevron-right" [size]="16" class="shrink-0 text-gray-400" />
    </a>
  `,
})
export class CategoryCardComponent {
  readonly category = input.required<Category>();
  readonly count = input(0);

  protected pl = usePlural();
  protected tint = computed(() => `${this.category().color}1f`);
}
