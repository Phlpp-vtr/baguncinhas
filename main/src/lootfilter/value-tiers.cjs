'use strict';
// Currency-like items get a look by their poe.ninja price, in three bands, in blocks put at the top of the written filter.
// Only stackable categories: their poe.ninja name is the in-game base type. Prices are in Divine.

const NINJA_TYPES = Object.freeze([
  'Currency',
  'Fragments',
  'Abyss',
  'Essences',
  'SoulCores',
  'Idols',
  'Runes',
  'Ritual',
  'Expedition',
  'Delirium',
  'Breach',
  'Verisium',
]);
const TIERS = Object.freeze(['high', 'mid', 'low']);
const MIN_DIV = 0.001;
const MAX_DIV = 10000;
const NAME_MAX = 80;
const MAX_PER_TIER = 250;
const DEFAULTS = Object.freeze({ enabled: false, high: 1, mid: 0.1, low: 0.02 });

const STYLE = Object.freeze({
  high: [
    'SetFontSize 45',
    'SetTextColor 255 230 160 255',
    'SetBorderColor 255 200 60 255',
    'SetBackgroundColor 90 50 0 240',
    'MinimapIcon 0 Yellow Star',
    'PlayEffect Yellow',
  ],
  mid: [
    'SetFontSize 42',
    'SetTextColor 200 225 255 255',
    'SetBorderColor 90 160 255 255',
    'SetBackgroundColor 10 30 60 230',
    'MinimapIcon 1 Blue Diamond',
    'PlayEffect Blue',
  ],
  low: [
    'SetFontSize 38',
    'SetTextColor 235 235 235 255',
    'SetBorderColor 180 180 180 255',
    'SetBackgroundColor 30 30 30 220',
    'MinimapIcon 2 White Circle',
  ],
});

const LABEL = Object.freeze({ high: 'valor alto', mid: 'valor medio', low: 'valor baixo' });

const goodNum = (n) => typeof n === 'number' && Number.isFinite(n) && n >= MIN_DIV && n <= MAX_DIV;
const cleanName = (n) =>
  typeof n === 'string' && n.trim() && n.length <= NAME_MAX && !/["\u0000-\u001f\u007f]/.test(n)
    ? n.trim()
    : null;

/** Validates what the page sends (or what the store file holds); thresholds must go down from high to low. */
function cleanValueTiers(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return DEFAULTS;
  const { high, mid, low } = raw;
  if (!goodNum(high) || !goodNum(mid) || !goodNum(low) || !(high > mid && mid > low))
    return { ...DEFAULTS, enabled: raw.enabled === true };
  return { enabled: raw.enabled === true, high, mid, low };
}

/** poe.ninja lines -> items per band, most valuable first; anything under `low` is left to the followed filter. */
function bucketize(lines, raw) {
  const tiers = cleanValueTiers(raw);
  const best = new Map();
  for (const l of Array.isArray(lines) ? lines : []) {
    const name = cleanName(l && l.name);
    const value = l && l.value;
    if (!name || typeof value !== 'number' || !Number.isFinite(value) || value <= 0) continue;
    if (!best.has(name) || best.get(name) < value) best.set(name, value);
  }
  const out = { high: [], mid: [], low: [] };
  const sorted = [...best]
    .map(([name, value]) => ({ name, value }))
    .sort((a, b) => b.value - a.value);
  for (const it of sorted) {
    const tier =
      it.value >= tiers.high
        ? 'high'
        : it.value >= tiers.mid
          ? 'mid'
          : it.value >= tiers.low
            ? 'low'
            : null;
    if (tier && out[tier].length < MAX_PER_TIER) out[tier].push(it);
  }
  return out;
}

/** Filter text for the bands that have items, or '' when none has. */
function valueBlocks(buckets, eol = '\n') {
  const parts = [];
  for (const tier of TIERS) {
    const names = (buckets && Array.isArray(buckets[tier]) ? buckets[tier] : [])
      .map((i) => cleanName(i && i.name))
      .filter(Boolean);
    if (!names.length) continue;
    parts.push(
      [
        `Show # BAGUNCINHAS: ${LABEL[tier]}`,
        `\tBaseType == ${names.map((n) => `"${n}"`).join(' ')}`,
        ...STYLE[tier].map((s) => `\t${s}`),
        '',
        '',
      ].join(eol),
    );
  }
  return parts.join('');
}

/** Every category's lines; a category that fails is skipped, all failing throws. */
async function collectLines(ninja, league) {
  const res = await Promise.allSettled(NINJA_TYPES.map((t) => ninja(league, t)));
  const ok = res.filter((r) => r.status === 'fulfilled' && r.value && r.value.lines);
  if (!ok.length) throw new Error('ninja-unavailable');
  return ok.flatMap((r) =>
    Object.values(r.value.lines).map((l) => ({ name: l.name, value: l.value })),
  );
}

Object.assign(exports, {
  cleanValueTiers,
  bucketize,
  valueBlocks,
  collectLines,
  NINJA_TYPES,
  DEFAULT_VALUE_TIERS: DEFAULTS,
});
