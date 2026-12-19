// Tests the issue -> community/builds.json conversion used by the "aprovar-build" workflow.
import assert from 'node:assert/strict';
import { buildFromIssue, addToCatalog, sections } from '../.github/scripts/add-community-build.mjs';

const body = `### Nome da build

Lich de Chaos DoT

### Classe

Witch

### Ascendência (nome em inglês, como no jogo)

Lich

### Skill principal

Essence Drain

### Resumo (até 240 letras)

Mata tudo de longe e é barata.

### Serve para

- [X] Começo de liga (league start)
- [ ] Endgame

### Tipo do link

mobalytics

### Link da build (precisa começar com https://)

https://mobalytics.gg/poe-2/builds/exemplo

### Quem está indicando (seu apelido)

Zé Bagunça`;

let n = 0;
const t = (name, fn) => {
  fn();
  n++;
  console.log('ok', name);
};

t('reads an issue form', () => {
  const { build, creator } = buildFromIssue(body, 7);
  assert.equal(build.id, 'lich-de-chaos-dot-7');
  assert.equal(build.class, 'Witch');
  assert.equal(build.ascendancy, 'Lich');
  assert.deepEqual(build.purposes, ['league-start']);
  assert.equal(build.links[0].url, 'https://mobalytics.gg/poe-2/builds/exemplo');
  assert.equal(creator.id, 'amigo-ze-bagunca');
  assert.equal(build.creator, creator.id);
});

t('empty answers become empty strings', () => {
  assert.equal(sections('### A\n\n_No response_')['A'], '');
});

t('refuses a link that is not https', () => {
  assert.throws(
    () => buildFromIssue(body.replace('https://mobalytics', 'javascript://x'), 1),
    /https/,
  );
});

t('refuses an unknown class', () => {
  assert.throws(() => buildFromIssue(body.replace('\nWitch\n', '\nHacker\n'), 1), /classe/);
});

t('removes invisible direction and control characters', () => {
  const { build } = buildFromIssue(body.replace(/(### Resumo[^\n]*\n\n)/, '$1\u202Eevil\u200B\u0007 '), 1);
  assert.match(build.summary, /evil/);
  assert.doesNotMatch(build.summary, /[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069]/);
});

t('adds without duplicating the creator and replaces the same build', () => {
  const e = buildFromIssue(body, 7);
  const once = addToCatalog({}, e);
  const twice = addToCatalog(once, e);
  assert.equal(once.builds.length, 1);
  assert.equal(twice.creators.length, 1);
  assert.equal(twice.builds.length, 1);
});

console.log(`${n} testes de build indicada passaram.`);
