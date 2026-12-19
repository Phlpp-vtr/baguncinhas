// Usage: npm run test:value-tiers
import { createRequire } from 'node:module';

const { cleanValueTiers, bucketize, valueBlocks, collectLines, DEFAULT_VALUE_TIERS } =
  createRequire(import.meta.url)('../main/src/lootfilter/value-tiers.cjs');
const { estimateDiv, withEntry, withoutEntry, ritualName, ritualKey, RITUAL_MAX } =
  await import('../renderer/src/web/price-check/ritual/ritual-rank.ts');

let errors = 0;
let checked = 0;
const ok = (cond, msg) => {
  checked++;
  if (!cond && ++errors <= 30) console.log('ERRO: ' + msg);
};

// --- thresholds ---
ok(
  JSON.stringify(cleanValueTiers(null)) === JSON.stringify(DEFAULT_VALUE_TIERS),
  'entrada vazia vira o padrão',
);
ok(
  cleanValueTiers({ enabled: true, high: 2, mid: 0.5, low: 0.05 }).high === 2,
  'faixas válidas ficam',
);
ok(
  cleanValueTiers({ enabled: true, high: 0.1, mid: 0.5, low: 0.05 }).high ===
    DEFAULT_VALUE_TIERS.high,
  'alto menor que médio volta ao padrão',
);
ok(
  cleanValueTiers({ enabled: true, high: 0.1, mid: 0.5, low: 0.05 }).enabled === true,
  'mas continua ligado',
);
ok(
  cleanValueTiers({ enabled: 'yes', high: 2, mid: 1, low: 0.5 }).enabled === false,
  'só true liga',
);
ok(
  cleanValueTiers({ enabled: true, high: Infinity, mid: 1, low: 0.5 }).high === 1,
  'infinito não passa',
);
ok(
  cleanValueTiers({ enabled: true, high: 2, mid: 1, low: 0 }).low === DEFAULT_VALUE_TIERS.low,
  'zero não passa',
);

// --- bands ---
const lines = [
  { name: 'Divine Orb', value: 1 },
  { name: 'Mirror of Kalandra', value: 900 },
  { name: 'Exalted Orb', value: 0.15 },
  { name: 'Regal Orb', value: 0.03 },
  { name: 'Orb of Transmutation', value: 0.001 },
  { name: 'Exalted Orb', value: 0.12 },
  { name: 'Bad "quote', value: 5 },
  { name: 'line\nbreak', value: 5 },
  { name: 'Zero', value: 0 },
  { name: 'NaN', value: NaN },
  null,
];
const b = bucketize(lines, { enabled: true, high: 1, mid: 0.1, low: 0.02 });
ok(
  b.high.map((i) => i.name).join() === 'Mirror of Kalandra,Divine Orb',
  'alto: Mirror e Divine, o mais caro primeiro',
);
ok(
  b.mid.length === 1 && b.mid[0].name === 'Exalted Orb' && b.mid[0].value === 0.15,
  'médio: Exalted uma vez, com o maior preço',
);
ok(b.low.map((i) => i.name).join() === 'Regal Orb', 'baixo: Regal');
ok(
  ![...b.high, ...b.mid, ...b.low].some((i) => /"|\n|Zero|NaN|Transmutation/.test(i.name)),
  'aspas, quebras, zero, NaN e baratos saem',
);
ok(bucketize('x', {}).high.length === 0, 'linhas estranhas: nada');
const many = Array.from({ length: 400 }, (_, i) => ({ name: 'C' + i, value: 2 }));
ok(bucketize(many, DEFAULT_VALUE_TIERS).high.length === 250, 'no máximo 250 por faixa');

// --- filter text ---
const text = valueBlocks(b, '\r\n');
ok(text.startsWith('Show # BAGUNCINHAS: valor alto'), 'começa pela faixa alta');
ok(text.includes('BaseType == "Mirror of Kalandra" "Divine Orb"'), 'lista as bases da faixa alta');
ok(
  text.includes('MinimapIcon 0 Yellow Star') &&
    text.includes('MinimapIcon 1 Blue Diamond') &&
    text.includes('MinimapIcon 2 White Circle'),
  'um ícone por faixa',
);
ok(text.split('Show #').length - 1 === 3, 'três blocos');
ok(
  text.includes('\r\n') && !text.replace(/\r\n/g, '').includes('\n'),
  'segue o fim de linha pedido',
);
ok(!/Continue/.test(text), 'sem Continue');
ok(valueBlocks({ high: [], mid: [], low: [] }) === '', 'sem itens: sem bloco');
ok(
  valueBlocks({ high: [{ name: 'A' }], mid: [], low: [] }).split('Show #').length - 1 === 1,
  'só as faixas com itens',
);

// --- reading poe.ninja ---
const fake = async (league, type) => {
  if (type === 'Currency') return { lines: { divine: { name: 'Divine Orb', value: 1 } } };
  if (type === 'Runes') throw new Error('down');
  return { lines: {} };
};
const got = await collectLines(fake, 'Liga');
ok(got.length === 1 && got[0].name === 'Divine Orb', 'categoria que falha é pulada');
let threw = false;
try {
  await collectLines(async () => {
    throw new Error('down');
  }, 'Liga');
} catch {
  threw = true;
}
ok(threw, 'tudo falhando: erro');

// --- Ritual mode ---
ok(
  estimateDiv({
    reference: { div: 2.5 },
    listings: [{ div: 9, mine: false, gone: false }],
    bulk: [],
  }) === 2.5,
  'poe.ninja primeiro',
);
ok(
  estimateDiv({
    reference: null,
    listings: [
      { div: 0.1, mine: true, gone: false },
      { div: 1, mine: false, gone: false },
      { div: 3, mine: false, gone: false },
      { div: 2, mine: false, gone: true },
      { div: 5, mine: false, gone: false },
    ],
    bulk: [],
  }) === 3,
  'meio dos anúncios, sem os meus e os vendidos',
);
ok(
  estimateDiv({
    reference: null,
    listings: [],
    bulk: [
      { div: null, mine: false },
      { div: 0.4, mine: false },
    ],
  }) === 0.4,
  'troca em lote quando não há anúncios',
);
ok(estimateDiv({ reference: { div: 0 }, listings: [], bulk: [] }) === null, 'sem preço: nada');

let list = [];
list = withEntry(list, { key: 'a', name: 'A', div: 1, at: 1 });
list = withEntry(list, { key: 'b', name: 'B', div: 5, at: 2 });
list = withEntry(list, { key: 'c', name: 'C', div: 0.2, at: 3 });
ok(list.map((e) => e.key).join() === 'b,a,c', 'mais caro no topo');
const before = list;
list = withEntry(list, { key: 'a', name: 'A', div: 9, at: 4 });
ok(
  list.map((e) => e.key).join() === 'a,b,c' && list.length === 3,
  'checar de novo atualiza o preço sem repetir',
);
ok(before.map((e) => e.key).join() === 'b,a,c', 'a lista antiga não muda');
ok(
  withoutEntry(list, 'b')
    .map((e) => e.key)
    .join() === 'a,c',
  'tirar da lista',
);
let big = [];
for (let i = 0; i < 20; i++) big = withEntry(big, { key: 'k' + i, name: 'K', div: i, at: i });
ok(
  big.length === RITUAL_MAX && big[0].div === 19,
  `no máximo ${RITUAL_MAX}, mantendo os mais caros`,
);

ok(
  ritualName({ rarity: 'Unique', name: 'Wraeclast', base: 'Ultimate Life Flask' }) === 'Wraeclast',
  'único mostra o nome',
);
ok(
  ritualName({ rarity: 'Rare', name: 'Doom Grasp', base: 'Plate Belt' }) === 'Plate Belt',
  'raro mostra a base',
);
ok(
  ritualKey({ itemClass: 'Belts', rarity: 'Rare', name: 'Doom Grasp', base: 'Plate Belt' }) ===
    ritualKey({ itemClass: 'Belts', rarity: 'Rare', name: 'Other Name', base: 'Plate Belt' }),
  'raros da mesma base contam como um',
);

console.log(
  errors
    ? `destaque por valor e Ritual: ${errors} de ${checked} testes falharam.`
    : `destaque por valor e Ritual: ${checked} testes ok`,
);
process.exit(errors ? 1 : 0);
