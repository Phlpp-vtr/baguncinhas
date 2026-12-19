// Ritual mode: every reward checked with the price key goes into a list, most valuable first.
// One key press = one check, as the game's rules ask; nothing here reads the game.

export interface RitualEntry {
  key: string;
  name: string;
  div: number;
  at: number;
}

interface PriceRows {
  reference: { div: number } | null;
  listings: readonly { div: number | null; mine: boolean; gone: boolean }[];
  bulk: readonly { div: number | null; mine: boolean }[];
}

export const RITUAL_MAX = 12;
// Cheapest listings that make the estimate (the very cheapest is often a price fixer).
const LISTINGS_USED = 5;

/** One value in Divine for the checked item: poe.ninja first, then the middle of the cheapest listings. */
export function estimateDiv(rows: PriceRows): number | null {
  const ref = rows.reference?.div;
  if (typeof ref === 'number' && Number.isFinite(ref) && ref > 0) return ref;
  const divs = rows.listings
    .filter((r) => !r.mine && !r.gone && typeof r.div === 'number' && r.div > 0)
    .map((r) => r.div as number)
    .slice(0, LISTINGS_USED)
    .sort((a, b) => a - b);
  if (divs.length) return divs[Math.floor(divs.length / 2)];
  const bulk = rows.bulk.find((r) => !r.mine && typeof r.div === 'number' && r.div > 0);
  return bulk ? (bulk.div as number) : null;
}

/** The same item checked again takes its new price; the list stays sorted and short. */
export function withEntry(list: readonly RitualEntry[], entry: RitualEntry): RitualEntry[] {
  return [...list.filter((e) => e.key !== entry.key), entry]
    .sort((a, b) => b.div - a.div || b.at - a.at)
    .slice(0, RITUAL_MAX);
}

export function withoutEntry(list: readonly RitualEntry[], key: string): RitualEntry[] {
  return list.filter((e) => e.key !== key);
}

/** Name shown in the list: a unique's own name, otherwise its base. */
export function ritualName(item: { rarity: string; name: string; base: string }): string {
  return (item.rarity === 'Unique' ? item.name : item.base) || item.name || item.base;
}

export function ritualKey(item: {
  itemClass: string;
  rarity: string;
  name: string;
  base: string;
}): string {
  return [item.itemClass, item.rarity, item.rarity === 'Unique' ? item.name : '', item.base].join(
    '|',
  );
}
