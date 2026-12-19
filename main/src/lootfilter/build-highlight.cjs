'use strict';
// Bases good for the player's build, shown with their own look in a block put at the top of the written filter.
// The followed filter's tiers are not touched: this block only wins for normal, magic and rare items of these bases.

const MAX_BASES = 60;
const BASE_MAX = 80;
const EMPTY = Object.freeze({ enabled: false, cls: '', bases: [] });

const cleanBase = (b) =>
  typeof b === 'string' && b.trim() && b.length <= BASE_MAX && !/["\u0000-\u001f\u007f]/.test(b)
    ? b.trim()
    : null;

/** Validates what the page sends (or what the store file holds); anything off becomes the empty highlight. */
function cleanHighlight(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return EMPTY;
  const cls = typeof raw.cls === 'string' && /^[A-Za-z]{1,40}$/.test(raw.cls) ? raw.cls : '';
  const list = Array.isArray(raw.bases) ? raw.bases.map(cleanBase).filter(Boolean) : [];
  const bases = [...new Set(list)].slice(0, MAX_BASES);
  return { enabled: raw.enabled === true && bases.length > 0, cls, bases };
}

/** Filter text for the block, or '' when the highlight is off. */
function highlightBlock(h, eol = '\n') {
  const hl = cleanHighlight(h);
  if (!hl.enabled) return '';
  return [
    `Show # BAGUNCINHAS: bases da build${hl.cls ? ` (${hl.cls})` : ''}`,
    `\tRarity Normal Magic Rare`,
    `\tBaseType == ${hl.bases.map((b) => `"${b}"`).join(' ')}`,
    `\tSetFontSize 42`,
    `\tSetTextColor 255 214 140 255`,
    `\tSetBorderColor 255 170 60 255`,
    `\tSetBackgroundColor 50 30 8 235`,
    `\tMinimapIcon 1 Orange Diamond`,
    `\tPlayEffect Orange`,
    '',
    '',
  ].join(eol);
}

Object.assign(exports, { cleanHighlight, highlightBlock, MAX_BASES, EMPTY_HIGHLIGHT: EMPTY });
