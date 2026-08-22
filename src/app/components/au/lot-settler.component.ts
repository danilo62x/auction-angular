import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toObservable, takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AuctionService } from '@app/core/services/auction.service';
import { NowService } from '@app/core/services/now.service';

/**
 * Fecha os lotes cujo cronômetro zerou — sem recarregar a página.
 *
 * Fica montado uma única vez, no `AppComponent`, e reaproveita o mesmo relógio
 * de 1 segundo dos cronômetros dos cards.
 */
@Component({
  selector: 'au-lot-settler',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: '',
})
export class LotSettlerComponent {
  private store = inject(AuctionService);
  private nowService = inject(NowService);
  private now = this.nowService.attach();

  constructor() {
    // Fora de um `effect`, para poder escrever nos sinais do domínio sem
    // disparar leitura/escrita recursiva na mesma passagem.
    toObservable(this.now)
      .pipe(takeUntilDestroyed())
      .subscribe((now) => this.store.settleDue(now));
  }
}
