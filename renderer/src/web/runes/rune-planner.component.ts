import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { NgTemplateOutlet } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { bridge } from '../background/bridge';
import { ConfigService } from '../background/config.service';
import { DataService } from '../background/data.service';
import { IconsService } from '../background/icons.service';
import { I18n, TPipe } from '../i18n/i18n';
import { IconComponent } from '../ui/icon.component';
import { ToastService } from '../ui/toast.service';
import { RUNES_DEMO_LINES, RUNES_DEMO_RATES } from './runes-demo';
import { formatAmount, toCore, type PriceLine } from './runes-logic';
import {
  MAX_SLOTS,
  MIN_SLOTS,
  bestForSlots,
  clampSlots,
  consume,
  isRecipe,
  normalizeGoals,
  normalizeStock,
  priceMap,
  progress,
  recipeId,
  searchRecipes,
  setCount,
  stockTotal,
  toggleGoal,
  valueOf,
  withRecipe,
  type Recipe,
  type Stock,
} from './rune-planner-logic';

const STOCK_KEY = 'bagun.runes.stock';
const GOALS_KEY = 'bagun.runes.goals';
const SLOTS_KEY = 'bagun.runes.slots';
const PAGE = 40;
const CORE_NAMES: Record<string, string> = {
  exalted: 'Exalted Orb',
  chaos: 'Chaos Orb',
  divine: 'Divine Orb',
};
// poe.ninja pages that hold Runeshape rewards.
const PRICE_TYPES = ['Currency', 'Runes', 'UncutGems', 'Expedition', 'Ritual', 'Verisium'];
const DEMO_EXTRA: PriceLine[] = [
  { name: 'Mirror of Kalandra', cat: 'Currency', div: 820, image: '' },
];

interface PriceView {
  text: string;
  icon: string;
  cur: string;
}

// Tools > Runas. Nothing is read from the game: the player marks the runes (or a whole recipe the game shows).
@Component({
  selector: 'app-rune-planner',
  imports: [FormsModule, NgTemplateOutlet, TPipe, IconComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './rune-planner.component.html',
  styleUrl: './rune-planner.component.scss',
})
export class RunePlannerComponent {
  private cfg = inject(ConfigService);
  private data = inject(DataService);
  private icons = inject(IconsService);
  private i18n = inject(I18n);
  private toast = inject(ToastService);

  protected readonly runes = signal<string[]>([]);
  protected readonly recipes = signal<Recipe[]>([]);
  protected readonly stock = signal<Stock>({});
  protected readonly goalIds = signal<string[]>([]);
  protected readonly slots = signal(clampSlots(readJson(SLOTS_KEY) ?? MAX_SLOTS));
  protected readonly query = signal('');
  protected readonly shown = signal(PAGE);
  protected readonly loadError = signal(false);
  private readonly lines = signal<PriceLine[]>([]);
  private readonly rates = signal<Record<string, number>>({});
  protected readonly league = signal('');

  protected readonly slotChoices = Array.from(
    { length: MAX_SLOTS - MIN_SLOTS + 1 },
    (_, i) => MIN_SLOTS + i,
  );
  protected readonly prices = computed(() => priceMap(this.lines()));
  protected readonly total = computed(() => stockTotal(this.stock()));
  protected readonly goals = computed(() => {
    const byId = new Map(this.recipes().map((r) => [recipeId(r), r]));
    return this.goalIds()
      .map((id) => byId.get(id))
      .filter((r): r is Recipe => !!r);
  });
  protected readonly goalCards = computed(() =>
    this.goals().map((r) => ({
      recipe: r,
      progress: progress(r, this.stock()),
      value: valueOf(r, this.prices()),
    })),
  );
  protected readonly bestNow = computed(() =>
    bestForSlots(this.recipes(), this.stock(), this.slots(), this.prices(), this.goals()).slice(
      0,
      8,
    ),
  );
  private readonly found = computed(() => {
    this.data.loaded(); // Portuguese names arrive with the data
    return searchRecipes(this.recipes(), this.query(), this.prices(), (en) =>
      this.data.gameName(en),
    );
  });
  protected readonly visible = computed(() => this.found().slice(0, this.shown()));
  protected readonly hidden = computed(() => Math.max(0, this.found().length - this.shown()));

  constructor() {
    this.data.load().catch(() => undefined);
    this.icons.load().catch(() => undefined);
    void this.loadRecipes();
    void this.loadPrices();
  }

  private async loadRecipes(): Promise<void> {
    try {
      const r = await fetch('data/runeshape-recipes.json');
      const j = (r.ok ? await r.json() : null) as { runes?: unknown; recipes?: unknown } | null;
      const runes = Array.isArray(j?.runes)
        ? j.runes.filter((x): x is string => typeof x === 'string')
        : [];
      const recipes = Array.isArray(j?.recipes) ? j.recipes.filter(isRecipe) : [];
      if (!recipes.length) throw new Error('empty');
      this.runes.set(runes);
      this.recipes.set(recipes);
      this.stock.set(normalizeStock(readJson(STOCK_KEY), runes));
      this.goalIds.set(normalizeGoals(readJson(GOALS_KEY), recipes));
    } catch {
      this.loadError.set(true);
    }
  }

  // Prices are a bonus: without them the planner still works, sorted by name.
  private async loadPrices(): Promise<void> {
    if (/[?&]demo=1\b/.test(location.hash)) {
      this.league.set('Demo');
      this.rates.set(RUNES_DEMO_RATES);
      this.lines.set([...RUNES_DEMO_LINES, ...DEMO_EXTRA]);
      return;
    }
    try {
      const l = await bridge.price.leagues();
      if (!l.ok) return;
      const wanted = this.cfg.config().price.league;
      const league = wanted && l.data.list.some((x) => x.id === wanted) ? wanted : l.data.suggested;
      this.league.set(l.data.list.find((x) => x.id === league)?.text ?? league);
      const answers = await Promise.all(
        PRICE_TYPES.map((cat) => bridge.price.ninja(league, cat).then((r) => ({ cat, r }))),
      );
      const lines: PriceLine[] = [];
      for (const { cat, r } of answers) {
        if (!r.ok || !r.data) continue;
        if (cat === 'Currency') this.rates.set(r.data.rates);
        for (const x of Object.values(r.data.lines))
          lines.push({ name: x.name, cat, div: x.value, image: '' });
      }
      this.lines.set(lines);
    } catch {
      // No prices: the list stays usable.
    }
  }

  protected runeName(rune: string): string {
    const en = `${rune} Rune`;
    const local = this.data.gameName(en);
    return local === en ? rune : local;
  }

  protected rewardName(r: Recipe): string {
    const name = this.data.gameName(r.reward);
    return r.qty > 1 ? `${r.qty}× ${name}` : name;
  }

  protected rewardIcon(r: Recipe): string {
    return this.icons.get(r.reward);
  }

  protected level(r: Recipe): string {
    return r.maxLevel ? `${r.level}–${r.maxLevel}` : `${r.level}+`;
  }

  protected owned(rune: string, r: Recipe, index: number): boolean {
    // The n-th copy of a rune is owned when the stock has at least n of it.
    const nth = r.runes.slice(0, index + 1).filter((x) => x === rune).length;
    return (this.stock()[rune] ?? 0) >= nth;
  }

  protected value(r: Recipe): number | null {
    return valueOf(r, this.prices());
  }

  protected missingText(list: readonly string[]): string {
    return list.map((r) => this.runeName(r)).join(', ');
  }

  protected isGoal(r: Recipe): boolean {
    return this.goalIds().includes(recipeId(r));
  }

  protected price(div: number | null): PriceView | null {
    if (div === null) return null;
    const core = this.cfg.config().price.coreCurrency || 'exalted';
    const inCore = toCore(div, this.rates(), core);
    const divRate = this.rates()[core];
    // Big amounts read better in Divine (the game's own habit).
    const useDiv =
      inCore === null || (Number.isFinite(divRate) && divRate > 0 && inCore >= divRate);
    const curName = CORE_NAMES[useDiv ? 'divine' : core] ?? CORE_NAMES['divine'];
    return {
      text: formatAmount(useDiv ? div : inCore, this.i18n.locale()),
      icon: this.icons.get(curName),
      cur: this.data.gameName(curName),
    };
  }

  protected step(rune: string, delta: number): void {
    this.saveStock(setCount(this.stock(), rune, (this.stock()[rune] ?? 0) + delta));
  }

  protected setRune(rune: string, n: unknown): void {
    this.saveStock(setCount(this.stock(), rune, n));
  }

  protected wheel(ev: WheelEvent, rune: string): void {
    ev.preventDefault();
    this.step(rune, ev.deltaY < 0 ? 1 : -1);
  }

  // The game shows a combination only when all its runes are there: one click marks them all.
  protected haveRecipe(r: Recipe): void {
    this.saveStock(withRecipe(this.stock(), r));
    this.toast.ok(this.i18n.t('rp.marked', { name: this.rewardName(r) }));
  }

  protected made(r: Recipe): void {
    this.saveStock(consume(this.stock(), r));
    this.toast.ok(this.i18n.t('rp.used', { name: this.rewardName(r) }));
  }

  protected toggleGoal(r: Recipe): void {
    const next = toggleGoal(this.goalIds(), recipeId(r));
    this.goalIds.set(next);
    writeJson(GOALS_KEY, next);
  }

  protected setSlots(n: number): void {
    const v = clampSlots(n);
    this.slots.set(v);
    writeJson(SLOTS_KEY, v);
  }

  protected search(q: string): void {
    this.query.set(q);
    this.shown.set(PAGE);
  }

  protected more(): void {
    this.shown.update((n) => n + PAGE);
  }

  protected reset(): void {
    this.saveStock({});
    this.toast.info(this.i18n.t('rp.cleared'));
  }

  private saveStock(next: Stock): void {
    this.stock.set(next);
    writeJson(STOCK_KEY, next);
  }
}

function readJson(key: string): unknown {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? null : JSON.parse(raw);
  } catch {
    return null;
  }
}

function writeJson(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage the planner still works for this session.
  }
}
