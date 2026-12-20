// Usage: node dataParser/import-poe2db-runeshape-recipes.mjs [saved-page.html]
// Every Runeshape combination with its runes, for the Rune planner (Tools > Runas).
import fs from 'node:fs';
import path from 'node:path';

const URL_PAGE = 'https://poe2db.tw/us/Runeshape_Combinations';
const UA = {
  'User-Agent': 'baguncinhas-data-import (open source, github.com/Phlpp-vtr/baguncinhas)',
};
const OUT = path.join(
  import.meta.dirname,
  '..',
  'renderer',
  'public',
  'data',
  'runeshape-recipes.json',
);

const decode = (s) =>
  s
    .replace(/&#0?39;|&apos;/g, "'")
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

// "Divine Orb x10" -> Divine Orb, 10.
function splitReward(text) {
  const m = /^(.*?)\s+x(\d+)$/.exec(text);
  return m ? { reward: m[1], qty: Number(m[2]) } : { reward: text, qty: 1 };
}

const html = process.argv[2]
  ? fs.readFileSync(process.argv[2], 'utf8')
  : await (await fetch(URL_PAGE, { headers: UA })).text();
const cards = html.split('<div class="flex-grow-1 ms-2">').slice(1);
const HEAD = /<span>([\s\S]*?)<\/span>\s*<span class="default small">\s*Lv(\d+)(?:-(\d+)|\+)?\s*</;
const RUNE = /<a href="([A-Za-z_']+)_Rune"><img /g;

const seen = new Set();
const recipes = [];
for (const card of cards) {
  const head = HEAD.exec(card);
  if (!head) continue;
  const runes = [...card.matchAll(RUNE)].map((m) => m[1].replace(/_/g, ' '));
  if (!runes.length) continue;
  const { reward, qty } = splitReward(decode(head[1].replace(/<[^>]+>/g, '')));
  // The page lists every combination twice (two views).
  const id = `${reward}|${qty}|${head[2]}|${runes.join(',')}`;
  if (seen.has(id)) continue;
  seen.add(id);
  // Area level: "Lv70+" has no top (maxLevel 0), "Lv65-74" has one.
  recipes.push({
    reward,
    qty,
    level: Number(head[2]),
    maxLevel: head[3] ? Number(head[3]) : 0,
    runes,
  });
}
if (!recipes.length) throw new Error('page layout changed: no combination cards found');

const runes = [...new Set(recipes.flatMap((r) => r.runes))].sort((a, b) => a.localeCompare(b));
const today = new Date().toISOString().slice(0, 10);
const out = {
  _source: `poe2db.tw/us/Runeshape_Combinations (dados do jogo), lido em ${today} por dataParser/import-poe2db-runeshape-recipes.mjs.`,
  league: 'Runes of Aldur',
  generated: today,
  runes,
  recipes: [],
};
const head = JSON.stringify(out, null, 1).replace(/\[\]\n}$/, '');
const body = recipes.map((r) => '  ' + JSON.stringify(r)).join(',\n');
fs.writeFileSync(OUT, head + '[\n' + body + '\n ]\n}\n');
console.log(
  `${recipes.length} recipes, ${runes.length} runes written to ${path.relative(process.cwd(), OUT)}`,
);
