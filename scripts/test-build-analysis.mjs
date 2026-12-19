// Usage: npm run test:build-analysis
import path from 'node:path';
import { registerHooks } from 'node:module';

// The app imports TypeScript files without extension.
registerHooks({
  resolve: (spec, ctx, next) =>
    /^\.\.?\//.test(spec) && !path.extname(spec) && ctx.parentURL?.endsWith('.ts')
      ? next(spec + '.ts', ctx)
      : next(spec, ctx),
});
const { analyzeBuild, readRolls } =
  await import('../renderer/src/web/my-character/build-analysis.ts');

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

const item = (slot, o = {}) => ({
  slot,
  equipped: true,
  name: '',
  baseName: 'Base',
  rarity: 'RARE',
  type: 'Helmet',
  raw: '+50 to maximum Life',
  ...o,
});
const fullGear = (o = {}) =>
  [
    'Weapon 1',
    'Helmet',
    'Body Armour',
    'Gloves',
    'Boots',
    'Amulet',
    'Ring 1',
    'Ring 2',
    'Belt',
  ].map((s) => item(s, o[s] || {}));
const metrics = (o = {}) => ({
  Life: 3000,
  EnergyShield: 0,
  FullDPS: 100000,
  TotalEHP: 20000,
  FireResist: 75,
  ColdResist: 75,
  LightningResist: 75,
  ChaosResist: 10,
  MissingFireResist: 0,
  MissingColdResist: 0,
  MissingLightningResist: 0,
  MissingChaosResist: 65,
  Str: 100,
  ReqStr: 90,
  Dex: 50,
  ReqDex: 40,
  Int: 20,
  ReqInt: 0,
  ...o,
});
const report = (m = {}, gear = fullGear()) => ({
  className: 'Duelist',
  ascendancy: '',
  level: 80,
  mainSkill: '',
  metrics: metrics(m),
  equipment: gear,
});

// --- readRolls ---
{
  const r = readRolls(
    'Item Class: Rings\n+64 to maximum Life\n{crafted}+30% to Fire Resistance\n+12% to all Elemental Resistances\n+17% to Cold and Lightning Resistances',
  );
  same(r.life, 64, 'vida lida');
  same(
    r.resist,
    { Fire: 42, Cold: 29, Lightning: 29, Chaos: 0 },
    'resistências lidas (todas, dupla e craftada)',
  );
  same(readRolls('').life, 0, 'texto vazio: sem vida');
  same(
    readRolls('+40 to maximum Life per Endurance Charge').life,
    0,
    'linha condicional não conta como vida',
  );
}

// --- healthy character, same as the build: nothing to do ---
{
  const a = analyzeBuild(report(), report());
  same(a.steps, [], 'personagem igual à build: plano vazio');
  ok(
    a.stats.every((s) => s.level === 'ok'),
    'painel todo verde',
  );
  ok(
    a.slots.every((s) => s.level === 'ok'),
    'checklist todo ok',
  );
  same(
    a.slots.find((s) => s.slot === 'Weapon 2').level,
    'ok',
    'mão secundária vazia nas duas builds não é problema',
  );
  ok(a.hasTarget, 'com build alvo');
}

// --- resistances: cap missing ordered by urgency ---
{
  const a = analyzeBuild(
    report({ FireResist: 55, MissingFireResist: 20, ColdResist: 70, MissingColdResist: 5 }),
    null,
  );
  same(a.resists.find((r) => r.element === 'Fire').level, 'bad', 'fogo faltando 20: ruim');
  same(a.resists.find((r) => r.element === 'Cold').level, 'warn', 'frio faltando 5: atenção');
  same(
    a.steps[0],
    { urgency: 'urgent', key: 'analysis.step.resist', params: { el: 'Fire', n: 20 } },
    'fogo primeiro e urgente',
  );
  ok(
    a.steps.some((s) => s.urgency === 'next' && s.params?.el === 'Cold'),
    'frio como próximo passo',
  );
  ok(!a.hasTarget, 'sem build alvo');
  ok(
    a.stats.every((s) => s.target === null && s.level === 'ok'),
    'sem alvo: vida e dano não são julgados',
  );
}

// --- chaos only flagged when negative ---
{
  same(analyzeBuild(report({ ChaosResist: 0 }), null).steps, [], 'caos em 0: sem passo');
  const neg = analyzeBuild(report({ ChaosResist: -20 }), null);
  same(
    neg.steps.map((s) => s.key),
    ['analysis.step.chaos'],
    'caos negativo: passo "depois"',
  );
  same(neg.steps[0].urgency, 'later', 'caos é para depois');
}

// --- attributes below requirement are urgent ---
{
  const a = analyzeBuild(report({ Str: 80, ReqStr: 111 }), null);
  same(
    a.steps[0],
    { urgency: 'urgent', key: 'analysis.step.attr', params: { attr: 'Str', n: 31 } },
    'falta força',
  );
}

// --- life and DPS against the followed build ---
{
  const a = analyzeBuild(report({ Life: 1800, FullDPS: 40000 }), report());
  same(
    a.stats.find((s) => s.key === 'analysis.stat.pool').level,
    'bad',
    'vida a 60% da build: ruim',
  );
  same(
    a.stats.find((s) => s.key === 'analysis.stat.dps').level,
    'bad',
    'dano a 40% da build: ruim',
  );
  ok(
    a.steps.some(
      (s) => s.key === 'analysis.step.pool' && s.params.n === 1200 && s.urgency === 'urgent',
    ),
    'faltam 1200 de vida',
  );
  ok(
    a.steps.some((s) => s.key === 'analysis.step.dps' && s.params.pct === 40),
    'dano a 40%',
  );
  const rank = (u) => ['urgent', 'next', 'later'].indexOf(u);
  const order = a.steps.map((s) => s.urgency);
  same(
    order,
    [...order].sort((x, y) => rank(x) - rank(y)),
    'plano em ordem de urgência',
  );
  const close = analyzeBuild(report({ Life: 2800, FullDPS: 90000 }), report());
  ok(
    close.stats.every((s) => s.level === 'ok'),
    'perto da build (93%, 90%): ok',
  );
}

// --- slots: empty, no life, build unique, weapon type ---
{
  const gear = fullGear({
    Gloves: { raw: '+30% to Fire Resistance' },
    'Weapon 1': { type: 'One Handed Axe' },
  }).filter((g) => g.slot !== 'Boots');
  const target = report(
    {},
    fullGear({
      Helmet: { rarity: 'UNIQUE', name: 'Thrillsteel' },
      'Weapon 1': { type: 'One Handed Sword' },
    }),
  );
  const a = analyzeBuild(report({}, gear), target);
  const slot = (s) => a.slots.find((x) => x.slot === s);
  same(slot('Boots').level, 'bad', 'bota vazia: ruim');
  same(
    slot('Gloves').hints.map((h) => h.key),
    ['analysis.hint.noLife'],
    'luva sem vida',
  );
  same(
    slot('Helmet').hints[0],
    { key: 'analysis.hint.unique', params: { name: 'Thrillsteel' } },
    'elmo: build usa único',
  );
  same(slot('Helmet').target, 'Thrillsteel', 'alvo do elmo');
  same(
    slot('Weapon 1').hints[0],
    { key: 'analysis.hint.weaponType', params: { type: 'One Handed Sword' } },
    'arma de outro tipo',
  );
  ok(
    a.steps.some(
      (s) => s.key === 'analysis.step.empty' && s.slot === 'Boots' && s.urgency === 'urgent',
    ),
    'passo: equipar bota',
  );
  ok(
    a.steps.some((s) => s.key === 'analysis.step.lifeRolls' && s.params.n === 1),
    'passo: 1 item sem vida',
  );
  ok(
    a.steps.some((s) => s.key === 'analysis.step.unique' && s.slot === 'Helmet'),
    'passo: único da build',
  );
}

// --- ES builds are not asked for life rolls; uniques never are ---
{
  const es = analyzeBuild(
    report(
      { Life: 1000, EnergyShield: 4000 },
      fullGear({ Helmet: { raw: '+100 to maximum Energy Shield' } }),
    ),
    null,
  );
  same(
    es.slots.find((s) => s.slot === 'Helmet').level,
    'ok',
    'build de escudo: elmo sem vida está ok',
  );
  const uni = analyzeBuild(
    report({}, fullGear({ Belt: { rarity: 'UNIQUE', name: 'Headhunter', raw: '' } })),
    null,
  );
  same(uni.slots.find((s) => s.slot === 'Belt').hints, [], 'único sem vida não é cobrado');
}

// --- off hand empty while the build uses one ---
{
  const target = report({}, [...fullGear(), item('Weapon 2', { type: 'Shield' })]);
  same(
    analyzeBuild(report(), target).slots.find((s) => s.slot === 'Weapon 2').level,
    'bad',
    'build usa escudo e você não',
  );
}

console.log(
  errors
    ? `análise da build: ${errors} de ${checked} testes falharam.`
    : `análise da build: ${checked} testes ok`,
);
process.exit(errors ? 1 : 0);
