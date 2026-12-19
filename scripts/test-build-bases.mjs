// Usage: npm run test:build-bases
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const root = path.resolve(import.meta.dirname, '..');
const { pickBases, slugsFor, baseDps, CLASS_PROFILES } =
  await import('../renderer/src/web/lootfilter/build-bases.ts');
const { cleanHighlight, highlightBlock } = createRequire(import.meta.url)(
  '../main/src/lootfilter/build-highlight.cjs',
);

let errors = 0;
let checked = 0;
const ok = (cond, msg) => {
  checked++;
  if (!cond && ++errors <= 30) console.log('ERRO: ' + msg);
};

const craftDir = path.join(root, 'renderer/public/data/craft');
const load = (cls) => {
  const out = {};
  for (const slug of slugsFor(cls)) {
    const file = path.join(craftDir, slug + '.json');
    ok(fs.existsSync(file), `${cls}: arquivo de bases ${slug}.json existe`);
    out[slug] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')).bases : [];
  }
  return out;
};

// --- every class gets weapons, armour and jewellery from the real data ---
for (const cls of Object.keys(CLASS_PROFILES)) {
  const picks = pickBases(cls, 80, load(cls));
  for (const g of ['damage', 'defence', 'jewellery'])
    ok(
      picks.some((b) => b.group === g),
      `${cls}: tem bases de ${g}`,
    );
  ok(new Set(picks.map((b) => b.name)).size === picks.length, `${cls}: sem base repetida`);
  ok(picks.length <= 60, `${cls}: cabe no limite do filtro (${picks.length})`);
  ok(
    picks.every((b) => !/"/.test(b.name)),
    `${cls}: nomes sem aspas`,
  );
}

// --- Duelist: swords first, by base DPS, and str/dex armour ---
{
  const data = load('Duelist');
  const picks = pickBases('Duelist', 80, data);
  const swords = picks.filter((b) => b.slug === 'One_Hand_Swords');
  ok(swords.length === 3, 'duelista: 3 espadas de uma mão');
  const best = Math.max(...data.One_Hand_Swords.filter((b) => b.lvl <= 85).map(baseDps));
  ok(
    swords[0] && swords[0].why === `dps:${best}`,
    `duelista: a primeira espada tem o maior DPS base (${best})`,
  );
  ok(
    picks.some((b) => b.slug === 'Body_Armours'),
    'duelista: tem armadura de corpo',
  );
}

// --- level limits: a level 10 character does not see level 70 bases ---
{
  const picks = pickBases('Duelist', 10, load('Duelist'));
  ok(picks.length > 0 && picks.every((b) => b.lvl <= 15), 'nível 10: só bases até o nível 15');
}

ok(pickBases('Unknown', 80, {}).length === 0, 'classe desconhecida: nenhuma base');

// --- highlight block ---
{
  ok(highlightBlock({ enabled: false, bases: ['Golden Blade'] }) === '', 'desligado: sem bloco');
  ok(highlightBlock({ enabled: true, bases: [] }) === '', 'sem bases: sem bloco');
  const text = highlightBlock({
    enabled: true,
    cls: 'Duelist',
    bases: ['Golden Blade', 'Energy Blade'],
  });
  ok(text.startsWith('Show # BAGUNCINHAS'), 'bloco começa com Show');
  ok(text.includes('BaseType == "Golden Blade" "Energy Blade"'), 'bloco lista as bases');
  ok(text.includes('Rarity Normal Magic Rare'), 'bloco não pega únicos');
  ok(!/Continue/.test(text), 'bloco sem Continue');
  ok(
    highlightBlock({ enabled: true, bases: ['A'] }, '\r\n').includes('\r\n'),
    'segue o fim de linha do filtro',
  );
  const bad = cleanHighlight({
    enabled: true,
    cls: 'Duel ist',
    bases: ['ok', 'bad"quote', 'x\ny', 'ok', 'a'.repeat(90)],
  });
  ok(
    JSON.stringify(bad.bases) === '["ok"]',
    'aspas, quebra de linha, repetidas e nomes longos saem',
  );
  ok(bad.cls === '', 'classe inválida sai');
  ok(
    cleanHighlight({ enabled: true, bases: Array.from({ length: 80 }, (_, i) => 'B' + i) }).bases
      .length === 60,
    'no máximo 60 bases',
  );
  ok(
    cleanHighlight(null).enabled === false && cleanHighlight([1]).enabled === false,
    'entrada estranha vira vazio',
  );
}

console.log(
  errors
    ? `bases da build: ${errors} de ${checked} testes falharam.`
    : `bases da build: ${checked} testes ok`,
);
process.exit(errors ? 1 : 0);
