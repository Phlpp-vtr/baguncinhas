import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { I18n, TPipe } from '../../i18n/i18n';
import { pickDivRate } from '../header/div-rate';
import { PriceService } from '../trade/price.service';
import type { RitualEntry } from './ritual-rank';
import { RitualStore } from './ritual.store';

@Component({
  selector: 'app-ritual-list',
  imports: [TPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './ritual-list.component.html',
  styleUrl: './ritual-list.component.scss',
})
export class RitualListComponent {
  protected readonly store = inject(RitualStore);
  private readonly svc = inject(PriceService);
  private readonly i18n = inject(I18n);

  private readonly rate = computed(() => {
    const r = this.svc.divRates();
    return r && r.league === this.svc.league() ? pickDivRate(r.rates, this.svc.core()) : null;
  });

  // A Divine or more shows in Divine; less shows in the low currency (Exalted or Chaos), like the trade site.
  protected price(e: RitualEntry): string {
    const r = this.rate();
    if (e.div >= 1 || !r) return `${this.num(e.div, e.div >= 10 ? 0 : 2)} div`;
    const amount = e.div * r.value;
    return `${this.num(amount, amount >= 10 ? 0 : 2)} ${r.currency === 'chaos' ? 'c' : 'ex'}`;
  }

  private num(n: number, digits: number): string {
    return n.toLocaleString(this.i18n.locale(), { maximumFractionDigits: digits });
  }
}
