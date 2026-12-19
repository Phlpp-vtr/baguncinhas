import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  resource,
  signal,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { bridge } from '../background/bridge';
import { CHARACTER_PROFILE_ID, PobService } from '../background/pob.service';
import { slotLabel } from '../compare/compare-text';
import { I18n, TPipe } from '../i18n/i18n';
import { IconComponent } from '../ui/icon.component';
import { PobUpgradeStore } from '../upgrader/pob-upgrade.store';
import { analyzeBuild, type Analysis, type Line, type Step } from './build-analysis';
import { CharacterService } from './character.service';

// Default budget per item for "cheap" searches, in the Upgrader's currency.
const DEFAULT_BUDGET = 5;

interface Loaded {
  analysis: Analysis | null;
  error: string;
  targetName: string;
}

@Component({
  selector: 'app-build-analysis',
  imports: [TPipe, IconComponent, FormsModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './build-analysis.component.html',
  styleUrl: './build-analysis.component.scss',
})
export class BuildAnalysisComponent {
  private readonly pob = inject(PobService);
  private readonly character = inject(CharacterService);
  private readonly store = inject(PobUpgradeStore);
  private readonly router = inject(Router);
  private readonly i18n = inject(I18n);

  protected readonly budget = signal<number>(DEFAULT_BUDGET);

  // Re-read when the code is pasted again or the followed build changes.
  private readonly data = resource({
    params: () => {
      if (!this.character.active() || !bridge.isElectron) return undefined;
      const target = this.pob.followedProfile();
      return {
        pastedAt: this.character.info()?.pastedAt ?? 0,
        targetId: target?.id ?? '',
        targetName: target?.name ?? '',
      };
    },
    loader: async ({ params }): Promise<Loaded> => {
      const mine = await bridge.pob.report(CHARACTER_PROFILE_ID);
      if (!mine.ok)
        return {
          analysis: null,
          error: mine.error || this.i18n.t('analysis.failed'),
          targetName: '',
        };
      const theirs = params.targetId ? await bridge.pob.report(params.targetId) : null;
      const target = theirs?.ok ? theirs.data : null;
      return {
        analysis: analyzeBuild(mine.data, target),
        error: '',
        targetName: target ? params.targetName : '',
      };
    },
  });

  protected readonly loaded = computed(() => (this.data.hasValue() ? this.data.value() : null));
  protected readonly loading = computed(() => this.data.isLoading());
  protected readonly analysis = computed(() => this.loaded()?.analysis ?? null);
  protected readonly groups = computed(() => {
    const steps = this.analysis()?.steps ?? [];
    return (['urgent', 'next', 'later'] as const)
      .map((u) => ({ urgency: u, steps: steps.filter((s) => s.urgency === u) }))
      .filter((g) => g.steps.length);
  });

  protected reload(): void {
    this.data.reload();
  }

  protected slot(name: string): string {
    return slotLabel(this.i18n, name);
  }

  protected stepText(s: Step): string {
    const params: Record<string, string | number> = { ...(s.params ?? {}) };
    if (s.slot) params['slot'] = this.slot(s.slot);
    if (typeof params['el'] === 'string') params['el'] = this.i18n.t('analysis.el.' + params['el']);
    if (typeof params['attr'] === 'string')
      params['attr'] = this.i18n.t('analysis.attr.' + params['attr']);
    return this.i18n.t(s.key, params);
  }

  // A cheap way to fix the step, when there is a usual one.
  protected tip(s: Step): string {
    const key = 'analysis.tip.' + s.key.split('.').pop();
    const text = this.i18n.t(key);
    return text === key ? '' : text;
  }

  protected hintText(h: Line): string {
    return this.i18n.t(h.key, h.params);
  }

  protected fmt(n: number): string {
    return Math.round(n).toLocaleString(this.i18n.locale());
  }

  // Opens the Upgrader on this slot. Cheap: sorted by gain per price, under the budget.
  protected search(slot: string, cheap: boolean): void {
    this.store.selectedSlot.set(slot);
    this.store.selectedNodeId.set(null);
    if (cheap) {
      const b = Number(this.budget());
      this.store.maxPrice.set(Number.isFinite(b) && b > 0 ? b : DEFAULT_BUDGET);
      this.store.sortMode.set('statValuePrice');
    } else {
      this.store.maxPrice.set(null);
      this.store.sortMode.set('statValue');
    }
    void this.router.navigate(['/upgrader'], { queryParams: { sub: 'upgrade' } });
  }
}
