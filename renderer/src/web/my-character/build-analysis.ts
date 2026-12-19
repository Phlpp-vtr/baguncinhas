import type { PobBuildReport, PobReportItem } from '../background/bridge';

// Reads PoB's own numbers for the character (and, when there is one, the build it follows) and turns them into
// the three parts of My character › Analysis: health panel, step-by-step plan and per-slot checklist.
// Everything here is plain data with i18n keys, so it runs in tests without Angular.

export type Level = 'ok' | 'warn' | 'bad';
export type Urgency = 'urgent' | 'next' | 'later';
export type Element = 'Fire' | 'Cold' | 'Lightning' | 'Chaos';

export interface Stat {
  key: string;
  value: number;
  // The followed build's value, when known.
  target: number | null;
  level: Level;
}

export interface Resist {
  element: Element;
  value: number;
  max: number;
  missing: number;
  level: Level;
}

export interface Line {
  key: string;
  params?: Record<string, string | number>;
}

export interface Step extends Line {
  urgency: Urgency;
  slot?: string;
}

export interface SlotCheck {
  slot: string;
  level: Level;
  item: string;
  target: string;
  hints: Line[];
}

export interface Analysis {
  hasTarget: boolean;
  stats: Stat[];
  resists: Resist[];
  steps: Step[];
  slots: SlotCheck[];
}

const ELEMENTAL: readonly Element[] = ['Fire', 'Cold', 'Lightning'];

// Gear the checklist lists, in the order of the in-game equipment window.
export const GEAR_SLOTS = [
  'Weapon 1',
  'Weapon 2',
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Amulet',
  'Ring 1',
  'Ring 2',
  'Belt',
] as const;
// Slots where a life roll is expected on a life build.
const LIFE_SLOTS: ReadonlySet<string> = new Set([
  'Helmet',
  'Body Armour',
  'Gloves',
  'Boots',
  'Amulet',
  'Ring 1',
  'Ring 2',
  'Belt',
]);

// Below these shares of the followed build the stat is a problem (bad) or worth a look (warn).
const POOL_BAD = 0.7;
const POOL_WARN = 0.9;
const DPS_BAD = 0.5;
const DPS_WARN = 0.8;
// Missing elemental resistance from this much on is urgent.
const RESIST_BAD = 15;
const ATTRIBUTES = ['Str', 'Dex', 'Int'] as const;

const num = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const has = (m: Record<string, number>, k: string): boolean =>
  typeof m[k] === 'number' && Number.isFinite(m[k]);
const isUnique = (it: PobReportItem | undefined): boolean => !!it && /unique/i.test(it.rarity);

function share(value: number, target: number | null, bad: number, warn: number): Level {
  if (!target || target <= 0) return 'ok';
  const r = value / target;
  return r < bad ? 'bad' : r < warn ? 'warn' : 'ok';
}

function dpsOf(m: Record<string, number>): number {
  return num(m['FullDPS']) || num(m['CombinedDPS']) || num(m['TotalDPS']);
}

function poolOf(m: Record<string, number>): number {
  return num(m['Life']) + num(m['EnergyShield']);
}

export interface ItemRolls {
  life: number;
  resist: Record<Element, number>;
}

const ELEMENT_NAME: Record<string, Element> = {
  fire: 'Fire',
  cold: 'Cold',
  lightning: 'Lightning',
  chaos: 'Chaos',
};

// Rolls read from PoB's item text. "+12% to all Elemental Resistances" counts for each of the three.
export function readRolls(raw: string): ItemRolls {
  const resist: Record<Element, number> = { Fire: 0, Cold: 0, Lightning: 0, Chaos: 0 };
  let life = 0;
  for (const line of String(raw || '').split(/\r?\n/)) {
    const text = line.replace(/\{[^}]*\}/g, '').trim();
    const lifeM = /^\+(\d+) to maximum Life$/i.exec(text);
    if (lifeM) life += Number(lifeM[1]);
    const allM = /^\+(\d+)% to all Elemental Resistances$/i.exec(text);
    if (allM) for (const e of ELEMENTAL) resist[e] += Number(allM[1]);
    const resM =
      /^\+(\d+)% to (Fire|Cold|Lightning|Chaos)(?: and (Fire|Cold|Lightning|Chaos))? Resistances?$/i.exec(
        text,
      );
    if (resM) {
      for (const e of [resM[2], resM[3]].filter(Boolean))
        resist[ELEMENT_NAME[e.toLowerCase()]] += Number(resM[1]);
    }
  }
  return { life, resist };
}

function itemLabel(it: PobReportItem | undefined): string {
  if (!it?.equipped) return '';
  if (isUnique(it)) return it.name || it.baseName;
  return !it.name || it.name === it.baseName ? it.baseName : `${it.name} (${it.baseName})`;
}

function buildStats(me: Record<string, number>, tg: Record<string, number> | null): Stat[] {
  const pool = poolOf(me);
  const tPool = tg ? poolOf(tg) : null;
  const dps = dpsOf(me);
  const tDps = tg ? dpsOf(tg) : null;
  const stats: Stat[] = [
    {
      key: 'analysis.stat.pool',
      value: pool,
      target: tPool,
      level: share(pool, tPool, POOL_BAD, POOL_WARN),
    },
    {
      key: 'analysis.stat.dps',
      value: dps,
      target: tDps,
      level: share(dps, tDps, DPS_BAD, DPS_WARN),
    },
  ];
  if (has(me, 'TotalEHP')) {
    const t = tg && has(tg, 'TotalEHP') ? tg['TotalEHP'] : null;
    stats.push({
      key: 'analysis.stat.ehp',
      value: me['TotalEHP'],
      target: t,
      level: share(me['TotalEHP'], t, POOL_BAD, POOL_WARN),
    });
  }
  return stats;
}

function buildResists(me: Record<string, number>): Resist[] {
  const out: Resist[] = [];
  for (const e of [...ELEMENTAL, 'Chaos'] as Element[]) {
    if (!has(me, `${e}Resist`)) continue;
    const value = me[`${e}Resist`];
    const missing = Math.max(0, num(me[`Missing${e}Resist`]));
    const max = has(me, `${e}ResistMax`) ? me[`${e}ResistMax`] : value + missing;
    // Chaos below cap is normal early on: only a negative value is worth flagging.
    const level: Level =
      e === 'Chaos'
        ? value < 0
          ? 'warn'
          : 'ok'
        : missing >= RESIST_BAD
          ? 'bad'
          : missing > 0
            ? 'warn'
            : 'ok';
    out.push({ element: e, value, max, missing, level });
  }
  return out;
}

function checkSlot(
  slot: string,
  mine: PobReportItem | undefined,
  theirs: PobReportItem | undefined,
  lifeBuild: boolean,
): SlotCheck {
  const item = itemLabel(mine);
  const target = itemLabel(theirs);
  if (!mine?.equipped) {
    // The off hand stays empty on purpose when the followed build (or a two-hander with no build) leaves it empty.
    if (slot === 'Weapon 2' && !theirs?.equipped)
      return { slot, level: 'ok', item, target, hints: [] };
    return { slot, level: 'bad', item, target, hints: [{ key: 'analysis.hint.empty' }] };
  }
  const hints: Line[] = [];
  let level: Level = 'ok';
  if (isUnique(theirs) && theirs && theirs.name !== mine.name) {
    hints.push({ key: 'analysis.hint.unique', params: { name: theirs.name } });
    level = 'warn';
  } else if (
    theirs?.equipped &&
    slot.startsWith('Weapon') &&
    theirs.type &&
    mine.type &&
    theirs.type !== mine.type
  ) {
    hints.push({ key: 'analysis.hint.weaponType', params: { type: theirs.type } });
    level = 'warn';
  }
  if (lifeBuild && LIFE_SLOTS.has(slot) && !isUnique(mine) && readRolls(mine.raw).life === 0) {
    hints.push({ key: 'analysis.hint.noLife' });
    level = 'warn';
  }
  return { slot, level, item, target, hints };
}

function attributeSteps(me: Record<string, number>): Step[] {
  const steps: Step[] = [];
  for (const a of ATTRIBUTES) {
    const lack = num(me[`Req${a}`]) - num(me[a]);
    if (has(me, `Req${a}`) && lack > 0)
      steps.push({
        urgency: 'urgent',
        key: 'analysis.step.attr',
        params: { attr: a, n: Math.ceil(lack) },
      });
  }
  return steps;
}

function resistSteps(resists: Resist[]): Step[] {
  const low = resists.filter((r) => r.element !== 'Chaos' && r.missing > 0);
  const steps: Step[] = low.map((r) => ({
    urgency: r.missing >= RESIST_BAD ? 'urgent' : 'next',
    key: 'analysis.step.resist',
    params: { el: r.element, n: Math.ceil(r.missing) },
  }));
  const chaos = resists.find((r) => r.element === 'Chaos');
  if (chaos && chaos.level !== 'ok')
    steps.push({
      urgency: 'later',
      key: 'analysis.step.chaos',
      params: { n: Math.round(chaos.value) },
    });
  return steps;
}

function statSteps(stats: Stat[], slots: SlotCheck[]): Step[] {
  const steps: Step[] = [];
  const pool = stats.find((s) => s.key === 'analysis.stat.pool');
  if (pool && pool.level !== 'ok' && pool.target) {
    steps.push({
      urgency: pool.level === 'bad' ? 'urgent' : 'next',
      key: 'analysis.step.pool',
      params: { n: Math.round(pool.target - pool.value) },
    });
  }
  const noLife = slots.filter((s) => s.hints.some((h) => h.key === 'analysis.hint.noLife')).length;
  if (noLife)
    steps.push({ urgency: 'next', key: 'analysis.step.lifeRolls', params: { n: noLife } });
  const dps = stats.find((s) => s.key === 'analysis.stat.dps');
  if (dps && dps.level !== 'ok' && dps.target) {
    steps.push({
      urgency: dps.level === 'bad' ? 'next' : 'later',
      key: 'analysis.step.dps',
      params: { pct: Math.round((dps.value / dps.target) * 100) },
    });
  }
  return steps;
}

function slotSteps(slots: SlotCheck[]): Step[] {
  const steps: Step[] = [];
  for (const s of slots) {
    if (s.hints.some((h) => h.key === 'analysis.hint.empty'))
      steps.push({ urgency: 'urgent', key: 'analysis.step.empty', slot: s.slot });
    const u = s.hints.find(
      (h) => h.key === 'analysis.hint.unique' || h.key === 'analysis.hint.weaponType',
    );
    if (u)
      steps.push({
        urgency: 'later',
        key: u.key === 'analysis.hint.unique' ? 'analysis.step.unique' : 'analysis.step.weapon',
        slot: s.slot,
        params: u.params,
      });
  }
  return steps;
}

const ORDER: Record<Urgency, number> = { urgent: 0, next: 1, later: 2 };

export function analyzeBuild(mine: PobBuildReport, target: PobBuildReport | null): Analysis {
  const me = mine.metrics || {};
  const tg = target?.metrics || null;
  const stats = buildStats(me, tg);
  const resists = buildResists(me);
  // ES builds (pool mostly shield) are not asked for life rolls.
  const lifeBuild = num(me['Life']) >= num(me['EnergyShield']);
  const bySlot = (list: PobReportItem[] | undefined, slot: string) =>
    (list || []).find((e) => e.slot === slot);
  const slots = GEAR_SLOTS.map((slot) =>
    checkSlot(slot, bySlot(mine.equipment, slot), bySlot(target?.equipment, slot), lifeBuild),
  );
  const steps = [
    ...attributeSteps(me),
    ...resistSteps(resists),
    ...statSteps(stats, slots),
    ...slotSteps(slots),
  ]
    .map((s, i) => ({ s, i }))
    .sort((a, b) => ORDER[a.s.urgency] - ORDER[b.s.urgency] || a.i - b.i)
    .map((x) => x.s);
  return { hasTarget: !!target, stats, resists, steps, slots };
}
