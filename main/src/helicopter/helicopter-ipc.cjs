'use strict';
// Channels of the Helicóptero screen and of the friends' build tips (community/builds.json in this app's repo).
const { ipcMain } = require('electron');
const shared = require('../app/shared.cjs');
const overlays = require('../windowing/overlays.cjs');
const { dlog } = require('../app/debug-log.cjs');
const { Helicopter } = require('./helicopter.cjs');

const APP_REPO = 'Phlpp-vtr/baguncinhas';
const COMMUNITY_URL = `https://raw.githubusercontent.com/${APP_REPO}/main/community/builds.json`;
const COMMUNITY_TIMEOUT_MS = 10000;
const COMMUNITY_MAX_BYTES = 512 * 1024;

let heli = null;
const helicopter = () =>
  (heli ??= new Helicopter((st) => overlays.send(shared.mainWin, 'helicopter:status', st), dlog));

/** The friends' build tips; null when offline (the screen then shows only the bundled list). */
async function communityBuilds() {
  try {
    const res = await fetch(`${COMMUNITY_URL}?t=${Math.floor(Date.now() / 60000)}`, {
      signal: AbortSignal.timeout(COMMUNITY_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const text = await res.text();
    if (text.length > COMMUNITY_MAX_BYTES) return null;
    return JSON.parse(text);
  } catch (err) {
    dlog('builds da comunidade: falhou', { msg: String(err.message || err) });
    return null;
  }
}

function registerHelicopterIpc() {
  ipcMain.handle('helicopter:get', () => helicopter().status);
  ipcMain.handle('helicopter:check', () => helicopter().check());
  ipcMain.handle('helicopter:install', () => helicopter().install());
  ipcMain.handle('helicopter:launch', () => helicopter().launch());
  ipcMain.handle('helicopter:info', () => helicopter().info());
  ipcMain.handle('helicopter:openFolder', (_e, which) =>
    helicopter().openFolder(String(which ?? '')),
  );
  ipcMain.handle('helicopter:showGameFile', (_e, file) =>
    helicopter().showGameFile(String(file ?? '')),
  );
  ipcMain.handle('builds:community', () => communityBuilds());
}

module.exports = { registerHelicopterIpc, APP_REPO };
