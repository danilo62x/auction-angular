import { ChangeDetectionStrategy, Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoModule } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { IconComponent } from '@app/components/ui/icon-base.component';

const STEPS = [
  { key: 's1', icon: 'user-check' },
  { key: 's2', icon: 'search' },
  { key: 's3', icon: 'gavel' },
  { key: 's4', icon: 'timer' },
  { key: 's5', icon: 'wallet' },
];

const FEES = [
  { key: 'commission', icon: 'percent' },
  { key: 'payment', icon: 'credit-card' },
  { key: 'withdrawal', icon: 'truck' },
  { key: 'giveUp', icon: 'alert-triangle' },
];

const FAQ = ['q1', 'q2', 'q3', 'q4', 'q5', 'q6'];

@Component({
  selector: 'app-how-it-works-page',
  standalone: true,
  imports: [RouterLink, TranslocoModule, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8" *transloco="let t">
      <header class="mb-10">
        <h1 class="text-title-sm font-bold text-heading">{{ t('howItWorks.title') }}</h1>
        <p class="mt-2 text-base text-muted">{{ t('howItWorks.subtitle') }}</p>
      </header>

      <!-- ---- Passo a passo ---- -->
      <section>
        <h2 class="text-xl font-bold text-heading">{{ t('howItWorks.stepsTitle') }}</h2>
        <ol class="mt-5 space-y-4">
          @for (step of steps; track step.key; let i = $index) {
            <li class="surface-card flex gap-4 rounded-2xl border p-5">
              <span class="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-500 dark:bg-brand-500/15">
                <app-icon [name]="step.icon" [size]="20" />
              </span>
              <div class="min-w-0">
                <p class="text-xs font-semibold uppercase tracking-wider text-brand-500">{{ pad(i + 1) }}</p>
                <h3 class="mt-1 font-semibold text-heading">{{ t('howItWorks.steps.' + step.key + '.title') }}</h3>
                <p class="mt-1.5 text-sm leading-relaxed text-muted">{{ t('howItWorks.steps.' + step.key + '.text') }}</p>
              </div>
            </li>
          }
        </ol>
      </section>

      <!-- ---- Taxas e prazos ---- -->
      <section class="mt-12">
        <h2 class="text-xl font-bold text-heading">{{ t('howItWorks.feesTitle') }}</h2>
        <dl class="mt-5 grid gap-4 sm:grid-cols-2">
          @for (fee of fees; track fee.key) {
            <div class="surface-card rounded-2xl border p-5">
              <dt class="flex items-center gap-2 font-semibold text-heading">
                <app-icon [name]="fee.icon" [size]="16" class="text-brand-500" />
                {{ t('howItWorks.fees.' + fee.key) }}
              </dt>
              <dd class="mt-2 text-sm text-muted">{{ t('howItWorks.fees.' + fee.key + 'Value') }}</dd>
            </div>
          }
        </dl>
      </section>

      <!-- ---- Perguntas frequentes ---- -->
      <section class="mt-12">
        <h2 class="text-xl font-bold text-heading">{{ t('howItWorks.faqTitle') }}</h2>
        <div class="surface-card mt-5 divide-y divide-themed overflow-hidden rounded-2xl border">
          @for (key of faq; track key) {
            <div>
              <button
                type="button"
                (click)="toggle(key)"
                [attr.aria-expanded]="open() === key"
                class="flex w-full items-center justify-between gap-4 px-5 py-4 text-left"
              >
                <span class="min-w-0 text-sm font-medium text-heading">{{ t('howItWorks.faq.' + key) }}</span>
                <app-icon [name]="open() === key ? 'chevron-up' : 'chevron-down'" [size]="18" class="shrink-0 text-muted" />
              </button>
              @if (open() === key) {
                <p class="px-5 pb-5 text-sm leading-relaxed text-muted">{{ t('howItWorks.faq.' + answer(key)) }}</p>
              }
            </div>
          }
        </div>
      </section>

      <!-- ---- Chamada final ---- -->
      <section class="mt-12 overflow-hidden rounded-2xl bg-brand-500 px-6 py-10 text-center">
        <h2 class="text-2xl font-bold text-white">{{ t('howItWorks.ctaTitle') }}</h2>
        <p class="mt-2 text-sm text-white/80">{{ t('howItWorks.ctaText') }}</p>
        <a
          routerLink="/leiloes"
          class="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-white px-6 text-sm font-semibold text-brand-600 transition hover:bg-brand-50"
        >
          <app-icon name="gavel" [size]="16" />
          {{ t('howItWorks.ctaButton') }}
        </a>
      </section>
    </div>
  `,
})
export class HowItWorksPageComponent {
  protected steps = STEPS;
  protected fees = FEES;
  protected faq = FAQ;
  protected open = signal<string | null>('q1');

  protected pad(n: number) {
    return String(n).padStart(2, '0');
  }

  protected answer(key: string) {
    return key.replace('q', 'a');
  }

  toggle(key: string) {
    this.open.set(this.open() === key ? null : key);
  }

  constructor() {
    usePageTitle('howItWorks.title');
  }
}
