'use strict';
// Helicóptero: keeps PoeRedux (github.com/Gineticus/PoeRedux, MIT) downloaded inside the app and opens it.
// PoeRedux edits the game files; the screen asks for the player's consent before any of this runs.
// Only that repo's release EXE is accepted, checked by size and GitHub's SHA-256 (no SHA-256 = refused).
const { app, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { spawn } = require('node:child_process');
const { Readable, Transform } = require('node:stream');
const { pipeline } = require('node:stream/promises');
const { tr } = require('../app/lang.cjs');
const { gameFolders } = require('../host-files/poe-paths.cjs');

const REPO = 'Gineticus/PoeRedux';
const ASSET_RE = /^PoeRedux-v[\d.]+-win-x64\.exe$/i;
const CHECK_TIMEOUT_MS = 15000;
const DOWNLOAD_STALL_MS = 60 * 1000;
const PROGRESS_EVERY_MS = 250;
const RELEASE_CACHE_MS = 10 * 60 * 1000;
const HEADERS = { 'User-Agent': 'baguncinhas-helicoptero', Accept: 'application/vnd.github+json' };

const toolDir = () => path.join(app.getPath('userData'), 'helicoptero');
const metaFile = () => path.join(toolDir(), 'installed.json');
// PoeRedux keeps its settings, backups and logs here (see its README).
const reduxData = () =>
  path.join(
    process.env.LOCALAPPDATA || path.join(app.getPath('home'), 'AppData', 'Local'),
    'PoeRedux',
  );

function readMeta() {
  try {
    const m = JSON.parse(fs.readFileSync(metaFile(), 'utf8'));
    const file = path.join(toolDir(), path.basename(String(m.file || '')));
    return typeof m.version === 'string' && fs.existsSync(file)
      ? { version: m.version, file }
      : null;
  } catch {
    return null;
  }
}

const existsAsync = (p) =>
  fs.promises.access(p).then(
    () => true,
    () => false,
  );

class Helicopter {
  constructor(emit, log) {
    this.emit = emit;
    this.log = log || (() => {});
    this.busy = false;
    this.release = null;
    this.child = null;
    const meta = readMeta();
    this.status = {
      state: meta ? 'ready' : 'missing',
      installed: meta?.version ?? null,
      running: false,
    };
  }

  set(patch) {
    this.status = { ...this.status, ...patch };
    this.emit(this.status);
  }

  // GitHub allows 60 anonymous API calls an hour per IP: one answer is reused for a while.
  async fetchRelease() {
    if (this.release && Date.now() - this.release.at < RELEASE_CACHE_MS) return this.release;
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, {
      headers: HEADERS,
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
    if (res.status === 403 || res.status === 429) {
      throw new Error(
        tr(
          'O GitHub limitou as consultas por agora. Tente de novo em alguns minutos.',
          'GitHub is limiting requests right now. Try again in a few minutes.',
        ),
      );
    }
    if (!res.ok) throw new Error(tr('GitHub respondeu ', 'GitHub replied ') + res.status);
    const rel = await res.json();
    const asset = (rel.assets || []).find((a) => ASSET_RE.test(String(a.name || '')));
    if (!asset)
      throw new Error(
        tr(
          'A versão mais nova do Helicóptero não tem o EXE esperado.',
          'The latest Helicopter release has no expected EXE.',
        ),
      );
    this.release = {
      at: Date.now(),
      version: String(rel.tag_name || '').replace(/^v/i, ''),
      notes: String(rel.body || '').slice(0, 4000),
      asset,
    };
    return this.release;
  }

  async check() {
    if (this.busy) return this.status;
    try {
      const rel = await this.fetchRelease();
      const meta = readMeta();
      this.set({
        latest: rel.version,
        notes: rel.notes,
        installed: meta?.version ?? null,
        error: undefined,
        state: meta ? 'ready' : 'missing',
      });
    } catch (err) {
      this.set({ error: String(err.message || err) });
      this.log('helicoptero check erro', String(err.message || err));
    }
    return this.status;
  }

  async download(asset, dest) {
    const url = new URL(asset.browser_download_url);
    if (
      url.protocol !== 'https:' ||
      url.hostname !== 'github.com' ||
      !url.pathname.startsWith(`/${REPO}/releases/download/`)
    ) {
      throw new Error(tr('Endereço de download inesperado', 'Unexpected download address'));
    }
    const digest = String(asset.digest || '');
    if (!digest.startsWith('sha256:'))
      throw new Error(
        tr(
          'A versão não informa o SHA-256; download recusado por segurança.',
          'The release has no SHA-256; download refused for safety.',
        ),
      );
    const ctl = new AbortController();
    let stall = setTimeout(() => ctl.abort(), DOWNLOAD_STALL_MS);
    const alive = () => {
      clearTimeout(stall);
      stall = setTimeout(() => ctl.abort(), DOWNLOAD_STALL_MS);
    };
    const tmp = dest + '.part';
    try {
      const res = await fetch(url, {
        headers: { 'User-Agent': HEADERS['User-Agent'] },
        redirect: 'follow',
        signal: ctl.signal,
      });
      if (!res.ok || !res.body)
        throw new Error(tr('Falha no download (', 'Download failed (') + res.status + ')');
      const total = Number(res.headers.get('content-length')) || asset.size || 0;
      const hash = crypto.createHash('sha256');
      let done = 0;
      let lastEmit = 0;
      const meter = new Transform({
        transform: (chunk, _enc, next) => {
          alive();
          hash.update(chunk);
          done += chunk.length;
          if (Date.now() - lastEmit > PROGRESS_EVERY_MS) {
            lastEmit = Date.now();
            this.set({ state: 'downloading', progress: total ? done / total : 0 });
          }
          next(null, chunk);
        },
      });
      await pipeline(Readable.fromWeb(res.body), meter, fs.createWriteStream(tmp));
      if (asset.size && done !== asset.size)
        throw new Error(tr('Download incompleto', 'Incomplete download'));
      if (digest.slice(7).toLowerCase() !== hash.digest('hex'))
        throw new Error(
          tr('Arquivo corrompido (SHA-256 diferente)', 'Corrupted file (SHA-256 mismatch)'),
        );
      fs.renameSync(tmp, dest);
    } catch (err) {
      fs.rmSync(tmp, { force: true });
      throw err;
    } finally {
      clearTimeout(stall);
    }
  }

  /** Downloads the latest PoeRedux when missing or outdated; keeps only that one EXE. */
  async install() {
    if (this.busy) return this.status;
    if (this.child) {
      this.set({
        error: tr('Feche o Helicóptero antes de atualizar.', 'Close the Helicopter before updating.'),
      });
      return this.status;
    }
    this.busy = true;
    try {
      this.set({ state: 'downloading', progress: 0, error: undefined });
      const rel = await this.fetchRelease();
      const dir = toolDir();
      fs.mkdirSync(dir, { recursive: true });
      const name = path.basename(rel.asset.name);
      const dest = path.join(dir, name);
      if (readMeta()?.version !== rel.version || !fs.existsSync(dest))
        await this.download(rel.asset, dest);
      for (const f of fs.readdirSync(dir))
        if (f !== name && ASSET_RE.test(f)) fs.rmSync(path.join(dir, f), { force: true });
      fs.writeFileSync(metaFile(), JSON.stringify({ version: rel.version, file: name }));
      this.log('helicoptero instalado', { version: rel.version });
      this.set({
        state: 'ready',
        installed: rel.version,
        latest: rel.version,
        notes: rel.notes,
        progress: undefined,
      });
    } catch (err) {
      this.set({
        state: readMeta() ? 'ready' : 'missing',
        error: String(err.message || err),
        progress: undefined,
      });
      this.log('helicoptero erro', String(err.message || err));
    } finally {
      this.busy = false;
    }
    return this.status;
  }

  async launch() {
    if (this.child) return this.status;
    if (!readMeta()) await this.install();
    const meta = readMeta();
    if (!meta) return this.status;
    try {
      const child = spawn(meta.file, [], { cwd: toolDir(), detached: true, stdio: 'ignore' });
      await new Promise((resolve, reject) => child.once('spawn', resolve).once('error', reject));
      this.child = child;
      child.once('exit', () => {
        this.child = null;
        this.set({ running: false });
      });
      child.unref();
      this.set({ running: true, error: undefined });
    } catch (err) {
      this.set({
        error:
          tr('Não consegui abrir o Helicóptero: ', 'Could not open the Helicopter: ') +
          String(err.message || err),
      });
    }
    return this.status;
  }

  /** Where the game file PoeRedux asks for is, and whether PoeRedux holds backups (= patches applied). */
  async info() {
    const gameFiles = [];
    for (const folder of await gameFolders()) {
      for (const rel of ['Content.ggpk', path.join('Bundles2', '_.index.bin')]) {
        const file = path.join(folder, rel);
        if (await existsAsync(file)) gameFiles.push(file);
      }
    }
    const backups = path.join(reduxData(), 'Backups');
    return {
      gameFiles,
      patchedPoe2: await existsAsync(path.join(backups, 'poe2.backup.json')),
      patchedPoe1: await existsAsync(path.join(backups, 'poe1.backup.json')),
    };
  }

  /** Only PoeRedux's own folders; the page cannot name any other. */
  async openFolder(which) {
    const sub = { logs: 'Logs', backups: 'Backups' }[which];
    if (!sub) return false;
    const dir = path.join(reduxData(), sub);
    if (!(await existsAsync(dir))) return false;
    return (await shell.openPath(dir)) === '';
  }

  async showGameFile(file) {
    if (!(await this.info()).gameFiles.includes(file)) return false;
    shell.showItemInFolder(file);
    return true;
  }
}

module.exports = { Helicopter, ASSET_RE };
