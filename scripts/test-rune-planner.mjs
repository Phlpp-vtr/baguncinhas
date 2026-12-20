// Usage: npm run test:rune-planner
import fs from 'node:fs';
import path from 'node:path';
import { registerHooks } from 'node:module';

// The app imports TypeScript files without extension (also from the parent folder).
registerHooks({
  resolve: (spec, ctx, next) =>
    /^\.\.?\//.test(spec) && !path.extname(spec) && ctx.parentURL?.endsWith('.ts')
      ? next(spec + '.ts', ctx)
      : next(spec, ctx),
});
const rp = await import('../renderer/src/web/runes/rune-planner-logic.ts');

const root = path.resolve(import.meta.dirname, '..');
let errors = 0;
let checked = 0;
const ok = (cond, msg) => {
  checked++;
  if (!cond && ++errors <= 30) console.log('ERRO: ' + msg);
};
const same = (a, b, msg) =>
  ok(
    JSON.stringify(a) === JSON.stringify(b),
    `${msg}: ${JSON.stringify(a)} != ${JSON.stringify(b)}`,
  );

const lock = {
  reward: "Hinekora's Lock",
  qty: 1,
  level: 70,
  maxLevel: 0,
  runes: ['Opulent', 'Power', 'Ward', 'Rebirth', 'Bond', 'Life', 'Time', 'Death', 'Bond'],
};
const mirror = {
  reward: 'Mirror of Kalandra',
  qty: 1,
  level: 70,
  maxLevel: 0,
  runes: ['Power', 'Opulent', 'Time', 'Oath', 'Death', 'Soul', 'Bond', 'Earth', 'Stone'],
};
const divines = {
  reward: 'Divine Orb',
  qty: 10,
  level: 70,
  maxLevel: 0,
  runes: ['Death', 'Soul', 'Power'],
};
const cheap = { reward: 'Chaos Orb', qty: 2, level: 15, maxLevel: 16, runes: ['Life', 'Ward'] };
const unpriced = { reward: 'Some Gem', qty: 1, level: 15, maxLevel: 16, runes: ['Ward'] };
const prices = rp.priceMap([
  { name: 'Mirror of Kalandra', div: 800 },
  { name: "Hinekora's Lock", div: 40 },
  { name: 'Divine Orb', div: 1 },
  { name: 'Chaos Orb', div: 0.03 },
  { name: 'Broken', div: 0 },
]);

// Counting runes
same(rp.needOf(lock).Bond, 2, 'Lock pede Bond duas vezes');
same(rp.clampCount(-3), 0, 'negativo vira 0');
same(rp.clampCount('7'), 7, 'texto numérico');
same(rp.clampCount(500), rp.MAX_RUNE, 'teto');
same(rp.clampSlots(0), 1, 'mínimo de espaços');
same(rp.clampSlots(42), 10, 'máximo de espaços');
same(rp.setCount({ Bond: 2 }, 'Bond', 0), {}, 'zero some do estoque');

// "Tenho essa receita"
const fromLock = rp.withRecipe({}, lock);
same(fromLock.Bond, 2, 'receita marca Bond ×2');
same(rp.stockTotal(fromLock), 9, 'receita marca as 9 runas');
same(rp.withRecipe(fromLock, lock), fromLock, 'marcar de novo não soma');
same(rp.withRecipe({ Power: 5 }, lock).Power, 5, 'não diminui o que já tinha');
ok(rp.canMake(lock, fromLock), 'com a receita marcada dá para fazer');

// Progress toward a goal
const p = rp.progress(lock, { Opulent: 1, Power: 1, Bond: 1 });
same([p.have, p.total], [3, 9], 'progresso 3/9');
same(p.missing.filter((r) => r === 'Bond').length, 1, 'falta um Bond');
same(
  rp.progress(mirror, fromLock).missing.sort(),
  ['Earth', 'Oath', 'Soul', 'Stone'],
  'o que falta para o Mirror depois do Lock',
);

// Using a recipe
same(rp.consume(fromLock, lock), {}, 'fazer a receita gasta as runas');
same(rp.consume({ Ward: 3 }, cheap).Ward, 2, 'gasta só o necessário');

// Prices
same(rp.valueOf(divines, prices), 10, 'valor multiplica a quantidade');
same(rp.valueOf(unpriced, prices), null, 'sem preço');
ok(!prices.has('broken'), 'preço zero é ignorado');

// Best recipe for a Remnant
const stock = { Death: 1, Soul: 1, Power: 1, Life: 1, Ward: 1 };
const best = rp.bestForSlots([lock, divines, cheap, unpriced], stock, 3, prices, [lock]);
same(
  best.map((b) => b.recipe.reward),
  ['Divine Orb', 'Chaos Orb', 'Some Gem'],
  'mais valiosa primeiro, sem preço por último',
);
same(best[0].hurts, ["Hinekora's Lock"], 'avisa que gasta runas da meta');
same(
  rp.bestForSlots([lock, divines], stock, 2, prices).length,
  0,
  'receita maior que os espaços fica de fora',
);
same(
  best.find((b) => b.recipe.reward === 'Some Gem').hurts,
  ["Hinekora's Lock"],
  'Ward também é da meta',
);

// Search
same(
  rp.searchRecipes([cheap, mirror, divines], '', prices).map((r) => r.reward),
  ['Mirror of Kalandra', 'Divine Orb', 'Chaos Orb'],
  'sem busca: por valor',
);
same(
  rp.searchRecipes([cheap, mirror, divines], 'soul', prices).map((r) => r.reward),
  ['Mirror of Kalandra', 'Divine Orb'],
  'busca por runa',
);
same(
  rp.searchRecipes([cheap, mirror], 'espelho', prices, (en) =>
    en === 'Mirror of Kalandra' ? 'Espelho de Kalandra' : en,
  ).length,
  1,
  'busca no nome traduzido',
);

// Saved data
same(
  rp.normalizeStock({ Bond: '2', Fake: 3, Ward: -1 }, ['Bond', 'Ward']),
  { Bond: 2 },
  'estoque salvo é limpo',
);
same(rp.normalizeStock('lixo', ['Bond']), {}, 'estoque inválido');
same(
  rp.normalizeGoals(undefined, [lock, mirror]),
  [rp.recipeId(lock), rp.recipeId(mirror)],
  'metas padrão: Lock e Mirror',
);
same(
  rp.normalizeGoals(['x', rp.recipeId(mirror), rp.recipeId(mirror)], [lock, mirror]),
  [rp.recipeId(mirror)],
  'metas salvas são limpas',
);
same(rp.toggleGoal([], 'a'), ['a'], 'liga meta');
same(rp.toggleGoal(['a'], 'a'), [], 'desliga meta');

// The shipped data file
const data = JSON.parse(
  fs.readFileSync(path.join(root, 'renderer/public/data/runeshape-recipes.json'), 'utf8'),
);
ok(Array.isArray(data.recipes) && data.recipes.length > 100, 'arquivo tem as receitas');
ok(data.recipes.every(rp.isRecipe), 'toda receita é válida');
const known = new Set(data.runes);
ok(
  data.recipes.every((r) => r.runes.every((x) => known.has(x))),
  'toda runa da receita está na lista de runas',
);
ok(
  data.recipes.every((r) => r.runes.length <= rp.MAX_SLOTS),
  'nenhuma receita passa de 10 runas',
);
const fileLock = data.recipes.find((r) => r.reward === "Hinekora's Lock");
same(fileLock && [...fileLock.runes].sort(), [...lock.runes].sort(), 'Lock no arquivo');
const fileMirror = data.recipes.find((r) => r.reward === 'Mirror of Kalandra');
same(fileMirror && [...fileMirror.runes].sort(), [...mirror.runes].sort(), 'Mirror no arquivo');
same(new Set(data.recipes.map(rp.recipeId)).size, data.recipes.length, 'sem receitas repetidas');

console.log(
  errors
    ? `${errors} erro(s) em ${checked} verificações.`
    : `Planejador de runas: ${checked} verificações ok.`,
);
process.exit(errors ? 1 : 0);
