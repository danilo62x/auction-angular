import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { UiService } from './core/services/ui.service';
import { LotSettlerComponent } from './components/au/lot-settler.component';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [RouterOutlet, LotSettlerComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <!-- Um único temporizador fecha os lotes vencidos em qualquer rota. -->
    <au-lot-settler />
    <router-outlet />
  `,
})
export class AppComponent {
  // UiService aplica o tema persistido na construção.
  private ui = inject(UiService);

  constructor() {
    document.title = 'Martelo — Leilões';
  }
}
