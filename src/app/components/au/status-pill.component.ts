import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { TranslocoModule } from '@jsverse/transloco';
import { BadgeComponent } from '@app/components/ui/badge.component';
import type { AuctionStatus, LotStatus, PaymentStatus } from '@app/core/data/types';

type Color = 'brand' | 'success' | 'warning' | 'error' | 'gray';

const AUCTION_COLOR: Record<AuctionStatus, Color> = {
  agendado: 'warning',
  aberto: 'success',
  encerrado: 'gray',
};

const LOT_COLOR: Record<LotStatus, Color> = {
  aberto: 'success',
  arrematado: 'brand',
  'sem-lance': 'gray',
  retirado: 'error',
};

/** `sem-lance` vira `semLance` para não usar hífen na chave de tradução. */
const LOT_KEY: Record<LotStatus, string> = {
  aberto: 'aberto',
  arrematado: 'arrematado',
  'sem-lance': 'semLance',
  retirado: 'retirado',
};

const PAYMENT_COLOR: Record<PaymentStatus, Color> = {
  pendente: 'warning',
  pago: 'success',
  atrasado: 'error',
};

@Component({
  selector: 'au-auction-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true">{{ 'status.auction.' + status() | transloco }}</app-badge>
  `,
})
export class AuctionStatusPillComponent {
  readonly status = input.required<AuctionStatus>();
  protected color = computed(() => AUCTION_COLOR[this.status()]);
}

@Component({
  selector: 'au-lot-status-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `<app-badge [color]="color()" [dot]="true">{{ 'status.lot.' + key() | transloco }}</app-badge>`,
})
export class LotStatusPillComponent {
  readonly status = input.required<LotStatus>();
  protected color = computed(() => LOT_COLOR[this.status()]);
  protected key = computed(() => LOT_KEY[this.status()]);
}

@Component({
  selector: 'au-payment-pill',
  standalone: true,
  imports: [TranslocoModule, BadgeComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <app-badge [color]="color()" [dot]="true">{{ 'status.payment.' + status() | transloco }}</app-badge>
  `,
})
export class PaymentPillComponent {
  readonly status = input.required<PaymentStatus>();
  protected color = computed(() => PAYMENT_COLOR[this.status()]);
}
