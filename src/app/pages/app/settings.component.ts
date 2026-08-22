import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TranslocoModule, TranslocoService } from '@jsverse/transloco';
import { usePageTitle } from '@app/core/page-title';
import { AuctionService } from '@app/core/services/auction.service';
import { AuthService } from '@app/core/services/auth.service';
import { UiService } from '@app/core/services/ui.service';
import { LANGUAGES } from '@app/core/transloco-loader';
import { activeLang } from '@app/lib/lang';
import { PageHeaderComponent } from '@app/components/app/page-header.component';
import { TabsComponent } from '@app/components/ui/tabs.component';
import { SwitchToggleComponent } from '@app/components/ui/switch-toggle.component';
import { IconComponent } from '@app/components/ui/icon-base.component';

const CONTROL =
  'h-11 w-full rounded-lg border border-themed bg-transparent px-3 text-sm text-body outline-none focus:border-brand-300 focus-ring';

type RuleKey = 'autoExtend' | 'requireDocs' | 'hideReserve';

@Component({
  selector: 'app-settings-page',
  standalone: true,
  imports: [FormsModule, TranslocoModule, PageHeaderComponent, TabsComponent, SwitchToggleComponent, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div *transloco="let t">
      <app-page-header [title]="t('settings.title')" [subtitle]="t('settings.subtitle')" />

      <div class="surface-card rounded-2xl border p-5">
        <app-tabs [tabs]="tabs()" [value]="tab()" (onChange)="tab.set($event)">
          <!-- ---- Perfil ---- -->
          @if (tab() === 0) {
            <div class="grid gap-4 sm:grid-cols-2">
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.profile.name') }}</label>
                <input [ngModel]="name()" (ngModelChange)="name.set($event)" [ngModelOptions]="{ standalone: true }" [class]="control" />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.profile.email') }}</label>
                <input
                  type="email"
                  [ngModel]="email()"
                  (ngModelChange)="email.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.profile.role') }}</label>
                <input [ngModel]="role()" (ngModelChange)="role.set($event)" [ngModelOptions]="{ standalone: true }" [class]="control" />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.profile.registration') }}</label>
                <input
                  [ngModel]="registration()"
                  (ngModelChange)="registration.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.profile.phone') }}</label>
                <input [ngModel]="phone()" (ngModelChange)="phone.set($event)" [ngModelOptions]="{ standalone: true }" [class]="control" />
              </div>
              <div class="sm:col-span-2">
                <button
                  type="button"
                  (click)="saveProfile()"
                  class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="check" [size]="16" />
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }

          <!-- ---- Casa de leilões ---- -->
          @if (tab() === 1) {
            <div class="grid gap-4 sm:grid-cols-2">
              <div class="sm:col-span-2">
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.house.name') }}</label>
                <input
                  [ngModel]="houseName()"
                  (ngModelChange)="houseName.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.house.document') }}</label>
                <input
                  [ngModel]="houseDocument()"
                  (ngModelChange)="houseDocument.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.house.city') }}</label>
                <input
                  [ngModel]="houseCity()"
                  (ngModelChange)="houseCity.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div class="sm:col-span-2">
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.house.address') }}</label>
                <input
                  [ngModel]="houseAddress()"
                  (ngModelChange)="houseAddress.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div>
                <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.house.site') }}</label>
                <input
                  [ngModel]="houseSite()"
                  (ngModelChange)="houseSite.set($event)"
                  [ngModelOptions]="{ standalone: true }"
                  [class]="control"
                />
              </div>
              <div class="sm:col-span-2">
                <button
                  type="button"
                  (click)="notifySaved()"
                  class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
                >
                  <app-icon name="check" [size]="16" />
                  {{ t('common.save') }}
                </button>
              </div>
            </div>
          }

          <!-- ---- Regras padrão ---- -->
          @if (tab() === 2) {
            <div class="space-y-5">
              <div class="grid gap-4 sm:grid-cols-2">
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.rules.commission') }}</label>
                  <input
                    type="number"
                    min="0"
                    max="30"
                    step="0.5"
                    [ngModel]="ruleCommission()"
                    (ngModelChange)="ruleCommission.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.rules.increment') }}</label>
                  <input
                    type="number"
                    min="1"
                    step="50"
                    [ngModel]="ruleIncrement()"
                    (ngModelChange)="ruleIncrement.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.rules.paymentDays') }}</label>
                  <input
                    type="number"
                    min="0"
                    [ngModel]="rulePaymentDays()"
                    (ngModelChange)="rulePaymentDays.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
                <div>
                  <label class="mb-1.5 block text-sm font-medium text-heading">{{ t('settings.rules.withdrawalDays') }}</label>
                  <input
                    type="number"
                    min="0"
                    [ngModel]="ruleWithdrawalDays()"
                    (ngModelChange)="ruleWithdrawalDays.set(+$event)"
                    [ngModelOptions]="{ standalone: true }"
                    [class]="control"
                  />
                </div>
              </div>

              <ul class="divide-y divide-themed">
                @for (key of ruleKeys; track key) {
                  <li class="flex items-center justify-between gap-4 py-3">
                    <span class="min-w-0 text-sm text-body">{{ t('settings.rules.' + key) }}</span>
                    <app-switch-toggle [checked]="toggles()[key]" (changed)="setToggle(key, $event)" />
                  </li>
                }
              </ul>

              <button
                type="button"
                (click)="notifySaved()"
                class="inline-flex h-11 items-center gap-2 rounded-lg bg-brand-500 px-5 text-sm font-medium text-white transition hover:bg-brand-600"
              >
                <app-icon name="check" [size]="16" />
                {{ t('common.save') }}
              </button>
            </div>
          }

          <!-- ---- Preferências ---- -->
          @if (tab() === 3) {
            <div class="space-y-6">
              <div class="flex items-center justify-between gap-4">
                <div class="min-w-0">
                  <p class="text-sm font-medium text-heading">{{ t('settings.preferences.darkMode') }}</p>
                  <p class="mt-0.5 text-xs text-muted">{{ t('settings.preferences.darkModeHint') }}</p>
                </div>
                <app-switch-toggle [checked]="ui.darkMode()" (changed)="ui.setDarkMode($event)" />
              </div>

              <div>
                <p class="mb-2 text-sm font-medium text-heading">{{ t('settings.preferences.language') }}</p>
                <div class="flex flex-wrap gap-2">
                  @for (language of languages; track language.code) {
                    <button
                      type="button"
                      (click)="setLanguage(language.code)"
                      [class]="
                        'inline-flex items-center gap-2 rounded-lg border px-4 py-2 text-sm font-medium transition ' +
                        (lang() === language.code
                          ? 'border-brand-500 bg-brand-50 text-brand-600 dark:bg-brand-500/15 dark:text-brand-400'
                          : 'border-themed text-body hover:text-heading')
                      "
                    >
                      <span aria-hidden="true">{{ language.flag }}</span>
                      {{ language.label }}
                    </button>
                  }
                </div>
              </div>

              <div class="flex items-center justify-between gap-4 border-t border-themed pt-5">
                <span class="min-w-0 text-sm text-body">{{ t('settings.preferences.emailAlerts') }}</span>
                <app-switch-toggle [checked]="emailAlerts()" (changed)="emailAlerts.set($event)" />
              </div>

              <div class="border-t border-themed pt-5">
                <button
                  type="button"
                  (click)="ui.openCookieBanner()"
                  class="inline-flex h-11 items-center gap-2 rounded-lg border border-themed px-4 text-sm font-medium text-body transition hover:bg-gray-50 dark:hover:bg-gray-800"
                >
                  <app-icon name="cookie" [size]="16" />
                  {{ t('settings.preferences.cookieBanner') }}
                </button>
              </div>

              <div class="rounded-xl border border-error-200 bg-error-50 p-5 dark:border-error-500/30 dark:bg-error-500/10">
                <p class="text-sm font-semibold text-error-700 dark:text-error-500">{{ t('settings.danger.title') }}</p>
                <p class="mt-1 text-xs text-muted">{{ t('settings.danger.text') }}</p>
                <button
                  type="button"
                  (click)="resetData()"
                  class="mt-4 inline-flex h-10 items-center gap-2 rounded-lg bg-error-500 px-4 text-sm font-medium text-white transition hover:bg-error-600"
                >
                  <app-icon name="refresh-cw" [size]="16" />
                  {{ t('settings.danger.button') }}
                </button>
              </div>
            </div>
          }
        </app-tabs>
      </div>
    </div>
  `,
})
export class SettingsPageComponent {
  private auth = inject(AuthService);
  protected ui = inject(UiService);
  private store = inject(AuctionService);
  private transloco = inject(TranslocoService);
  protected lang = activeLang();

  protected control = CONTROL;
  protected languages = LANGUAGES;
  protected ruleKeys: RuleKey[] = ['autoExtend', 'requireDocs', 'hideReserve'];

  protected tab = signal(0);

  protected name = signal(this.auth.user()?.name ?? '');
  protected email = signal(this.auth.user()?.email ?? '');
  protected role = signal(this.auth.user()?.role ?? '');
  protected registration = signal(this.auth.user()?.registration ?? '');
  protected phone = signal('(11) 3255-4180');

  protected houseName = signal('Martelo Leilões Ltda.');
  protected houseDocument = signal('18.***.***/0001-92');
  protected houseAddress = signal('Rua Boa Vista, 254 — conjunto 91');
  protected houseCity = signal('São Paulo/SP');
  protected houseSite = signal('martelo.com.br');

  protected ruleCommission = signal(5);
  protected ruleIncrement = signal(500);
  protected rulePaymentDays = signal(2);
  protected ruleWithdrawalDays = signal(10);
  protected toggles = signal<Record<RuleKey, boolean>>({
    autoExtend: true,
    requireDocs: true,
    hideReserve: true,
  });

  protected emailAlerts = signal(true);

  protected tabs = computed(() => {
    this.lang();
    return [
      { label: this.transloco.translate('settings.tabs.profile'), icon: 'user' },
      { label: this.transloco.translate('settings.tabs.house'), icon: 'briefcase' },
      { label: this.transloco.translate('settings.tabs.rules'), icon: 'shield' },
      { label: this.transloco.translate('settings.tabs.preferences'), icon: 'settings' },
    ];
  });

  constructor() {
    usePageTitle('settings.title');
  }

  setToggle(key: RuleKey, value: boolean) {
    this.toggles.update((t) => ({ ...t, [key]: value }));
  }

  setLanguage(code: string) {
    this.transloco.setActiveLang(code);
    try {
      localStorage.setItem('lang', code);
    } catch {}
  }

  saveProfile() {
    this.auth.updateProfile({
      name: this.name(),
      email: this.email(),
      role: this.role(),
      registration: this.registration(),
    });
    this.notifySaved();
  }

  notifySaved() {
    this.ui.notifySuccess(this.transloco.translate('settings.saved'));
  }

  resetData() {
    this.store.reset();
    this.ui.notify(this.transloco.translate('settings.danger.done'), 'warning');
  }
}
