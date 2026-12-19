import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  linkedSignal,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import type { LootfilterValueItem, LootfilterValueTiers } from '../../../../ipc/types';
import { bridge } from '../background/bridge';
import { I18n, TPipe } from '../i18n/i18n';
import { IconComponent } from '../ui/icon.component';
import { LootfilterState } from './lootfilter.state';

type Tier = 'high' | 'mid' | 'low';
const TIERS: Tier[] = ['high', 'mid', 'low'];
const DEFAULTS: LootfilterValueTiers = { enabled: false, high: 1, mid: 0.1, low: 0.02 };
// Names shown per band in the preview; the rest is counted.
const SHOW_PER_TIER = 14;

const isDefault = (t: LootfilterValueTiers) =>
  !t.enabled && t.high === DEFAULTS.high && t.mid === DEFAULTS.mid && t.low === DEFAULTS.low;

@Component({
  selector: 'app-lootfilter-value',
  imports: [TPipe, IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './value-tiers.component.html',
  styleUrl: './value-tiers.component.scss',
})
export class LootfilterValueComponent {
  private readonly i18n = inject(I18n);
  private readonly state = inject(LootfilterState);

  private readonly saved = resource({ loader: () => bridge.lootfilter.valueTiers() });
  private readonly savedTiers = computed(() => {
    const v = this.saved.hasValue() ? this.saved.value() : null;
    return v && !('error' in v) ? v : DEFAULTS;
  });

  // Never set up yet: the switch starts on, so the first Save turns the bands on.
  protected readonly enabled = linkedSignal(
    () => this.savedTiers().enabled || isDefault(this.savedTiers()),
  );
  protected readonly high = linkedSignal(() => this.savedTiers().high);
  protected readonly mid = linkedSignal(() => this.savedTiers().mid);
  protected readonly low = linkedSignal(() => this.savedTiers().low);
  protected readonly saving = signal(false);

  protected readonly current = computed<LootfilterValueTiers>(() => ({
    enabled: this.enabled(),
    high: Number(this.high()),
    mid: Number(this.mid()),
    low: Number(this.low()),
  }));
  protected readonly valid = computed(() => {
    const { high, mid, low } = this.current();
    return (
      [high, mid, low].every((n) => Number.isFinite(n) && n >= 0.001 && n <= 10000) &&
      high > mid &&
      mid > low
    );
  });

  // Re-read when the thresholds change; poe.ninja prices come from the app's memory, so this is cheap.
  private readonly preview = resource({
    params: () =>
      this.valid()
        ? { high: this.current().high, mid: this.current().mid, low: this.current().low }
        : undefined,
    loader: ({ params }) => bridge.lootfilter.valuePreview({ ...params, enabled: true }),
  });
  protected readonly loading = computed(() => this.preview.isLoading());
  private readonly result = computed(() => {
    const v = this.preview.hasValue() ? this.preview.value() : null;
    return v && !('error' in v) ? v : null;
  });
  protected readonly failed = computed(() => this.preview.hasValue() && !this.result());
  protected readonly league = computed(() => this.result()?.league ?? '');
  protected readonly bands = computed(() => {
    const b = this.result()?.buckets ?? { high: [], mid: [], low: [] };
    return TIERS.map((tier) => ({
      tier,
      items: b[tier].slice(0, SHOW_PER_TIER),
      more: Math.max(0, b[tier].length - SHOW_PER_TIER),
    }));
  });

  protected fmt(item: LootfilterValueItem): string {
    const n = item.value;
    const digits = n >= 10 ? 0 : n >= 1 ? 1 : n >= 0.1 ? 2 : 3;
    return n.toLocaleString(this.i18n.locale(), { maximumFractionDigits: digits });
  }

  protected async save(): Promise<void> {
    if (this.saving() || !this.valid()) return;
    this.saving.set(true);
    try {
      const res = await bridge.lootfilter.setValueTiers(this.current());
      if ('error' in res) {
        this.state.say(this.i18n.t('lf.value.failed'));
        return;
      }
      this.saved.set(res);
      this.state.say(this.i18n.t(res.enabled ? 'lf.value.saved' : 'lf.value.savedOff'));
      await this.state.refresh();
    } catch {
      this.state.say(this.i18n.t('lf.value.failed'));
    } finally {
      this.saving.set(false);
    }
  }
}
