// Picks the bases worth highlighting in the loot filter for a class at a level: weapons by base damage,
// armour by defence (life implicit first) in the class's attributes, and jewellery with useful implicits.
// Plain data over data/craft/*.json, so it runs in tests without Angular.

export interface CraftBase {
  name: string;
  img?: string;
  props: string[];
  lvl: number;
  implicit: string[];
  pt?: string;
}

export type Group = 'damage' | 'defence' | 'jewellery';

export interface PickedBase {
  name: string;
  pt: string;
  img: string;
  lvl: number;
  group: Group;
  // Craft slug the base came from (weapon kind or armour slot).
  slug: string;
  // Why it was picked: base DPS, total defence or the implicit.
  why: string;
}

export interface ClassProfile {
  weapons: string[];
  offhands: string[];
  attrs: string[];
}

// Craft slugs per class. Armour comes from the class's attribute files (hybrid first).
export const CLASS_PROFILES: Record<string, ClassProfile> = {
  Warrior: {
    weapons: ['One_Hand_Maces', 'Two_Hand_Maces'],
    offhands: ['Tower_Shields'],
    attrs: ['str'],
  },
  Marauder: {
    weapons: ['One_Hand_Axes', 'Two_Hand_Axes'],
    offhands: ['Tower_Shields'],
    attrs: ['str'],
  },
  Duelist: {
    weapons: ['One_Hand_Swords', 'Two_Hand_Swords'],
    offhands: ['Bucklers'],
    attrs: ['str_dex', 'str', 'dex'],
  },
  Mercenary: { weapons: ['Crossbows'], offhands: [], attrs: ['str_dex', 'str', 'dex'] },
  Huntress: { weapons: ['Spears'], offhands: ['Bucklers'], attrs: ['str_dex', 'dex'] },
  Ranger: { weapons: ['Bows'], offhands: ['Quivers'], attrs: ['dex'] },
  Monk: { weapons: ['Quarterstaves'], offhands: [], attrs: ['dex_int', 'dex', 'int'] },
  Shadow: { weapons: ['Daggers', 'Claws'], offhands: [], attrs: ['dex_int', 'dex', 'int'] },
  Witch: { weapons: ['Wands', 'Sceptres', 'Staves'], offhands: ['Foci'], attrs: ['int'] },
  Sorceress: { weapons: ['Staves', 'Wands'], offhands: ['Foci'], attrs: ['int'] },
  Druid: { weapons: ['Talismans', 'Staves'], offhands: [], attrs: ['str_int', 'str', 'int'] },
  Templar: {
    weapons: ['Flails', 'Sceptres'],
    offhands: ['Crest_Shields'],
    attrs: ['str_int', 'str', 'int'],
  },
};

export const ARMOUR_SLOTS = ['Helmets', 'Body_Armours', 'Gloves', 'Boots'] as const;
export const JEWELLERY = ['Amulets', 'Rings', 'Belts'] as const;

// Bases up to this many levels above the character still show: the next upgrade drops soon.
export const LEVEL_AHEAD = 5;
const WEAPONS_PER_KIND = 3;
const ARMOUR_PER_SLOT = 2;
const JEWELLERY_PER_KIND = 3;
const ATTR_NAME: Record<string, string> = {
  str: 'Strength',
  dex: 'Dexterity',
  int: 'Intelligence',
};

/** Craft files to load for a class (weapons, off hands, armour by attribute, jewellery). */
export function slugsFor(cls: string): string[] {
  const p = CLASS_PROFILES[cls];
  if (!p) return [];
  const armour = ARMOUR_SLOTS.flatMap((s) => p.attrs.map((a) => `${s}_${a}`));
  return [...p.weapons, ...p.offhands, ...armour, ...JEWELLERY];
}

const prop = (b: CraftBase, re: RegExp): number => {
  for (const p of b.props) {
    const m = re.exec(p);
    if (m) return Number(m[1]);
  }
  return 0;
};

function avgDamage(b: CraftBase): number {
  let sum = 0;
  for (const p of b.props) {
    const m = /^(?:Physical|Fire|Cold|Lightning|Chaos) Damage: ([\d.]+)-([\d.]+)/.exec(p);
    if (m) sum += (Number(m[1]) + Number(m[2])) / 2;
  }
  return sum;
}

/** Base DPS of a weapon (damage × attacks per second); 0 for caster weapons. */
export function baseDps(b: CraftBase): number {
  return Math.round(avgDamage(b) * prop(b, /^Attacks per Second: ([\d.]+)/) * 10) / 10;
}

/** Armour + evasion + energy shield (ES counted double: it is the smaller number). */
export function defence(b: CraftBase): number {
  return (
    prop(b, /^Armour: (\d+)/) +
    prop(b, /^Evasion Rating: (\d+)/) +
    2 * prop(b, /^Energy Shield: (\d+)/)
  );
}

const hasLife = (b: CraftBase) => b.implicit.some((i) => /maximum Life/i.test(i));

function usable(list: CraftBase[], level: number): CraftBase[] {
  const seen = new Set<string>();
  return list.filter((b) => {
    if (b.lvl > level + LEVEL_AHEAD || seen.has(b.name)) return false;
    seen.add(b.name);
    return true;
  });
}

const pick = (b: CraftBase, group: Group, slug: string, why: string): PickedBase => ({
  name: b.name,
  pt: b.pt || b.name,
  img: b.img || '',
  lvl: b.lvl,
  group,
  slug,
  why,
});

function weapons(slug: string, list: CraftBase[]): PickedBase[] {
  const withDps = list.map((b) => ({ b, dps: baseDps(b) }));
  // Caster weapons have no damage line: the newest bases are the best ones.
  const ranked = withDps.some((x) => x.dps > 0)
    ? withDps.sort((x, y) => y.dps - x.dps || y.b.lvl - x.b.lvl)
    : withDps.sort((x, y) => y.b.lvl - x.b.lvl);
  return ranked
    .slice(0, WEAPONS_PER_KIND)
    .map((x) => pick(x.b, 'damage', slug, x.dps ? `dps:${x.dps}` : `lvl:${x.b.lvl}`));
}

function armour(slot: string, list: CraftBase[]): PickedBase[] {
  const ranked = list
    .map((b) => ({ b, life: hasLife(b), def: defence(b) }))
    .sort((x, y) => Number(y.life) - Number(x.life) || y.def - x.def || y.b.lvl - x.b.lvl);
  return ranked
    .slice(0, ARMOUR_PER_SLOT)
    .map((x) => pick(x.b, 'defence', slot, x.life ? 'life' : `def:${x.def}`));
}

function jewellery(slug: string, list: CraftBase[], attrs: string[]): PickedBase[] {
  const wanted = attrs.flatMap((a) => a.split('_')).map((a) => ATTR_NAME[a]);
  const score = (b: CraftBase): number => {
    const text = b.implicit.join(' ');
    if (/maximum Life/i.test(text)) return 3;
    if (wanted.some((w) => text.includes(w)) || /all Attributes/i.test(text)) return 2;
    if (/Resistance/i.test(text)) return 1;
    return 0;
  };
  return list
    .map((b) => ({ b, s: score(b) }))
    .filter((x) => x.s > 0)
    .sort((x, y) => y.s - x.s || y.b.lvl - x.b.lvl)
    .slice(0, JEWELLERY_PER_KIND)
    .map((x) => pick(x.b, 'jewellery', slug, `imp:${x.b.implicit[0] ?? ''}`));
}

/** Bases to highlight for the class at the level. `data` maps craft slug → its bases. */
export function pickBases(
  cls: string,
  level: number,
  data: Record<string, CraftBase[]>,
): PickedBase[] {
  const p = CLASS_PROFILES[cls];
  if (!p) return [];
  const lvl = Math.max(1, Math.min(100, Math.round(level) || 1));
  const out: PickedBase[] = [];
  for (const slug of [...p.weapons, ...p.offhands]) {
    const list = usable(data[slug] ?? [], lvl);
    out.push(...(p.weapons.includes(slug) ? weapons(slug, list) : armour(slug, list)));
  }
  for (const slot of ARMOUR_SLOTS) {
    const list = usable(
      p.attrs.flatMap((a) => data[`${slot}_${a}`] ?? []),
      lvl,
    );
    out.push(...armour(slot, list));
  }
  for (const slug of JEWELLERY)
    out.push(...jewellery(slug, usable(data[slug] ?? [], lvl), p.attrs));
  const seen = new Set<string>();
  return out.filter((b) => (seen.has(b.name) ? false : (seen.add(b.name), true)));
}
