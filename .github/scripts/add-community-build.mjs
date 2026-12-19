// Turns an approved "Indicar uma build" issue into an entry of community/builds.json.
// Run by .github/workflows/aprovar-build.yml with ISSUE_BODY and ISSUE_NUMBER set.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const FILE = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '..',
  '..',
  'community',
  'builds.json',
);
const CLASSES = [
  'Warrior',
  'Ranger',
  'Huntress',
  'Witch',
  'Sorceress',
  'Mercenary',
  'Monk',
  'Druid',
  'Duelist',
  'Shadow',
];
const LINK_TYPES = ['mobalytics', 'maxroll', 'pob', 'video'];
const LINK_LABEL = {
  mobalytics: 'Mobalytics',
  maxroll: 'Maxroll',
  pob: 'Path of Building',
  video: 'Vídeo',
};
const LINK_LABEL_EN = {
  mobalytics: 'Mobalytics',
  maxroll: 'Maxroll',
  pob: 'Path of Building',
  video: 'Video',
};

const clean = (s, max) =>
  String(s ?? '')
    .replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, max);

export const slug = (s) =>
  clean(s, 60)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** Splits an issue-form body ("### Label\n\nvalue") into label -> value; "_No response_" becomes ''. */
export function sections(body) {
  const out = {};
  for (const part of String(body ?? '')
    .split(/^###\s+/m)
    .slice(1)) {
    const nl = part.indexOf('\n');
    const label = (nl < 0 ? part : part.slice(0, nl)).trim();
    const value = nl < 0 ? '' : part.slice(nl + 1).trim();
    out[label] = value === '_No response_' ? '' : value;
  }
  return out;
}

const pick = (s, prefix) => Object.entries(s).find(([k]) => k.startsWith(prefix))?.[1] ?? '';

/** Builds the catalog entries from an issue body; throws with a message the workflow log shows. */
export function buildFromIssue(body, number) {
  const s = sections(body);
  const name = clean(pick(s, 'Nome da build'), 80);
  const cls = clean(pick(s, 'Classe'), 40);
  const skill = clean(pick(s, 'Skill principal'), 80);
  const summary = clean(pick(s, 'Resumo'), 240);
  const type = clean(pick(s, 'Tipo do link'), 20);
  const url = clean(pick(s, 'Link da build'), 400);
  const author = clean(pick(s, 'Quem está indicando'), 60);
  const purposesText = pick(s, 'Serve para');
  if (!name || !skill || !summary || !author) throw new Error('faltam campos obrigatórios');
  if (!CLASSES.includes(cls)) throw new Error(`classe desconhecida "${cls}"`);
  if (!LINK_TYPES.includes(type)) throw new Error(`tipo de link desconhecido "${type}"`);
  if (!/^https:\/\/\S+$/.test(url)) throw new Error('o link precisa começar com https://');
  const purposes = [];
  if (/\[x\]\s*Começo de liga/i.test(purposesText)) purposes.push('league-start');
  if (/\[x\]\s*Endgame/i.test(purposesText)) purposes.push('endgame');
  const creatorId = `amigo-${slug(author) || number}`.slice(0, 40);
  return {
    creator: { id: creatorId, name: author, youtube: '', twitch: '', mobalytics: '', maxroll: '' },
    build: {
      id: `${slug(name) || 'build'}-${number}`.slice(0, 60),
      name,
      class: cls,
      ascendancy: clean(pick(s, 'Ascendência'), 60),
      skill,
      summary,
      purposes,
      languages: ['pt-BR'],
      creator: creatorId,
      image: '',
      links: [{ type, label: LINK_LABEL[type], labelEn: LINK_LABEL_EN[type], url }],
    },
  };
}

/** Returns a new catalog with the entry added (same build id = replaced). */
export function addToCatalog(catalog, { creator, build }) {
  const creators = Array.isArray(catalog?.creators) ? catalog.creators : [];
  const builds = Array.isArray(catalog?.builds) ? catalog.builds : [];
  return {
    creators: creators.some((c) => c.id === creator.id) ? creators : [...creators, creator],
    builds: [...builds.filter((b) => b.id !== build.id), build],
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const entry = buildFromIssue(process.env.ISSUE_BODY, Number(process.env.ISSUE_NUMBER) || 0);
  const current = fs.existsSync(FILE) ? JSON.parse(fs.readFileSync(FILE, 'utf8')) : {};
  fs.writeFileSync(FILE, JSON.stringify(addToCatalog(current, entry), null, 1) + '\n');
  console.log(`build adicionada: ${entry.build.id}`);
}
