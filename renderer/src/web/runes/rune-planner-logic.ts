// Pure logic of the Rune planner (Tools > Runas), tested by `npm run test:rune-planner`.
// Nothing is read from the game: the player types the runes they have.
import { plainText } from '../background/plain-text';

export interface Recipe {
  reward: string;
  qty: number;
  // Area level; maxLevel 0 = no top ("Lv70+").
  level: number;
  maxLevel: number;
  runes: string[];
}

export type Stock = Readonly<Record<string, number>>;

export interface Progress {
  have: number;
  total: number;
  // One entry per missing copy: Hinekora's Lock without Bond lists Bond twice.
  missing: string[];
}

export interface SlotPick {
  recipe: Recipe;
  value: number | null;
  // Goals that would lose runes if this recipe were made now.
  hurts: string[];
}

export const MAX_RUNE = 99;
export const MIN_SLOTS = 1;
export const MAX_SLOTS = 10;
export const DEFAULT_GOAL_REWARDS: readonly string[] = ["Hinekora's Lock", 'Mirror of Kalandra'];

export function recipeId(r: Recipe): string {
  return `${r.reward}|${r.qty}|${r.level}|${r.runes.join(',')}`;
}

export function clampCount(n: unknown): number {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) && v > 0 ? Math.min(v, MAX_RUNE) : 0;
}

export function clampSlots(n: unknown): number {
  const v = Math.floor(Number(n));
  return Number.isFinite(v) ? Math.min(Math.max(v, MIN_SLOTS), MAX_SLOTS) : MAX_SLOTS;
}

// How many of each rune the recipe takes.
export function needOf(r: Recipe): Record<string, number> {
  const need: Record<string, number> = {};
  for (const rune of r.runes) need[rune] = (need[rune] ?? 0) + 1;
  return need;
}

// Zero counts are left out, so the saved stock stays small.
export function setCount(stock: Stock, rune: string, n: unknown): Stock {
  const v = clampCount(n);
  const next: Record<string, number> = { ...stock };
  if (v) next[rune] = v;
  else delete next[rune];
  return next;
}

// "I have this recipe": the game only shows a combination when every rune is there,
// so each rune goes up to what the recipe needs (never down, never added twice).
export function withRecipe(stock: Stock, r: Recipe): Stock {
  let next = stock;
  for (const [rune, n] of Object.entries(needOf(r)))
    if ((next[rune] ?? 0) < n) next = setCount(next, rune, n);
  return next;
}

// After making the recipe its runes are gone.
export function consume(stock: Stock, r: Recipe): Stock {
  let next = stock;
  for (const [rune, n] of Object.entries(needOf(r)))
    next = setCount(next, rune, (next[rune] ?? 0) - n);
  return next;
}

export function progress(r: Recipe, stock: Stock): Progress {
  const missing: string[] = [];
  let have = 0;
  for (const [rune, n] of Object.entries(needOf(r))) {
    const got = Math.min(stock[rune] ?? 0, n);
    have += got;
    for (let i = got; i < n; i++) missing.push(rune);
  }
  return { have, total: r.runes.length, missing };
}

export function canMake(r: Recipe, stock: Stock): boolean {
  return progress(r, stock).missing.length === 0;
}

// Divine per unit, by reward name; null = no price.
export function valueOf(r: Recipe, prices: ReadonlyMap<string, number>): number | null {
  const unit = prices.get(r.reward.toLowerCase());
  return unit === undefined ? null : unit * r.qty;
}

export function priceMap(lines: readonly { name: string; div: number }[]): Map<string, number> {
  const map = new Map<string, number>();
  for (const l of lines) {
    const k = l.name.toLowerCase();
    if (Number.isFinite(l.div) && l.div > 0 && !map.has(k)) map.set(k, l.div);
  }
  return map;
}

// What fits a Remnant with this many slots and can be made now; most valuable first, unpriced last.
export function bestForSlots(
  recipes: readonly Recipe[],
  stock: Stock,
  slots: number,
  prices: ReadonlyMap<string, number>,
  goals: readonly Recipe[] = [],
): SlotPick[] {
  const picks: SlotPick[] = [];
  for (const recipe of recipes) {
    if (recipe.runes.length > slots || !canMake(recipe, stock)) continue;
    const after = consume(stock, recipe);
    const hurts = goals
      .filter(
        (g) =>
          recipeId(g) !== recipeId(recipe) && progress(g, after).have < progress(g, stock).have,
      )
      .map((g) => g.reward);
    picks.push({ recipe, value: valueOf(recipe, prices), hurts });
  }
  return picks.sort(byValue);
}

function byValue(
  a: { value: number | null; recipe: Recipe },
  b: { value: number | null; recipe: Recipe },
): number {
  if (a.value !== null && b.value !== null)
    return b.value - a.value || a.recipe.reward.localeCompare(b.recipe.reward);
  if (a.value !== null) return -1;
  if (b.value !== null) return 1;
  return a.recipe.reward.localeCompare(b.recipe.reward);
}

// Words match the reward or any rune, in English or in the game's language.
export function searchRecipes(
  recipes: readonly Recipe[],
  query: string,
  prices: ReadonlyMap<string, number>,
  gameName: (en: string) => string = (en) => en,
): Recipe[] {
  const words = plainText(query).split(/\s+/).filter(Boolean);
  const list = words.length
    ? recipes.filter((r) => {
        const hay = plainText([r.reward, gameName(r.reward), ...r.runes].join('\n'));
        return words.every((w) => hay.includes(w));
      })
    : [...recipes];
  return list
    .map((recipe) => ({ recipe, value: valueOf(recipe, prices) }))
    .sort(byValue)
    .map((x) => x.recipe);
}

// Saved data comes back through these: unknown runes, bad counts and lost recipes are dropped.
export function normalizeStock(raw: unknown, runes: readonly string[]): Stock {
  if (!raw || typeof raw !== 'object') return {};
  const known = new Set(runes);
  let stock: Stock = {};
  for (const [rune, n] of Object.entries(raw as Record<string, unknown>))
    if (known.has(rune)) stock = setCount(stock, rune, n);
  return stock;
}

export function normalizeGoals(raw: unknown, recipes: readonly Recipe[]): string[] {
  if (!Array.isArray(raw)) return defaultGoals(recipes);
  const ids = new Set(recipes.map(recipeId));
  return [...new Set(raw.filter((id): id is string => typeof id === 'string' && ids.has(id)))];
}

export function defaultGoals(recipes: readonly Recipe[]): string[] {
  return DEFAULT_GOAL_REWARDS.map((name) => recipes.find((r) => r.reward === name))
    .filter((r): r is Recipe => !!r)
    .map(recipeId);
}

export function toggleGoal(goals: readonly string[], id: string): string[] {
  return goals.includes(id) ? goals.filter((g) => g !== id) : [...goals, id];
}

export function stockTotal(stock: Stock): number {
  return Object.values(stock).reduce((s, n) => s + n, 0);
}

export function isRecipe(x: unknown): x is Recipe {
  const r = x as Recipe;
  return (
    !!r &&
    typeof r.reward === 'string' &&
    Number.isFinite(r.qty) &&
    Number.isFinite(r.level) &&
    Array.isArray(r.runes) &&
    r.runes.length > 0 &&
    r.runes.every((s) => typeof s === 'string')
  );
}
