'use strict';

const { ipcMain, app } = require('electron');
const session = require('./session');
const { sumTotals } = require('../shared/totals');

/**
 * @param {Electron.IpcMainInvokeEvent} event
 * @param {() => Electron.BrowserWindow | null} getMainWindow
 */
function isTrustedSender(event, getMainWindow) {
  const win = getMainWindow();
  if (!win || win.isDestroyed()) {
    return false;
  }
  if (event.sender !== win.webContents || event.sender.isDestroyed()) {
    return false;
  }

  const frame = event.senderFrame;
  if (!frame) {
    return false;
  }

  try {
    const url = new URL(frame.url);
    return url.protocol === 'file:';
  } catch (err) {
    console.error('IPC sender URL parse failed', { err });
    return false;
  }
}

function assertTrusted(event, getMainWindow) {
  if (!isTrustedSender(event, getMainWindow)) {
    throw new Error('untrusted IPC sender');
  }
}

function publicError(err) {
  const message = err && err.message ? String(err.message) : 'Request failed';
  console.error('API error', { code: err && err.code, message });
  return { ok: false, error: message };
}

/**
 * @param {() => Electron.BrowserWindow | null} getMainWindow
 * @param {{ api: object, queue: object, onQueueChanged?: () => void }} deps
 */
function registerIpcHandlers(getMainWindow, deps) {
  const api = deps.api;
  const queue = deps.queue;
  const onQueueChanged = deps.onQueueChanged || (() => {});

  ipcMain.handle('app:getVersion', (event) => {
    assertTrusted(event, getMainWindow);
    return app.getVersion();
  });

  ipcMain.handle('auth:session', async (event) => {
    assertTrusted(event, getMainWindow);
    try {
      const user = await session.getSessionUser();
      return { ok: true, user };
    } catch (err) {
      console.error('Failed to read session', { err });
      return publicError(err);
    }
  });

  ipcMain.handle('auth:login', async (event, payload) => {
    assertTrusted(event, getMainWindow);
    const email = payload && payload.email ? String(payload.email) : '';
    const password = payload && payload.password ? String(payload.password) : '';
    try {
      const result = await api.login(email, password);
      await session.saveSession(result.user, result.token);
      return { ok: true, user: result.user };
    } catch (err) {
      return publicError(err);
    }
  });

  ipcMain.handle('auth:logout', async (event) => {
    assertTrusted(event, getMainWindow);
    try {
      await api.logout();
      await session.clearSession();
      return { ok: true };
    } catch (err) {
      try {
        await session.clearSession();
      } catch (clearErr) {
        console.error('Failed to clear session after logout error', { clearErr });
      }
      return publicError(err);
    }
  });

  ipcMain.handle('api:getProjectsAndTasks', async (event) => {
    assertTrusted(event, getMainWindow);
    try {
      const data = await api.getProjectsAndTasks();
      return { ok: true, ...data };
    } catch (err) {
      return publicError(err);
    }
  });

  ipcMain.handle('api:getTotals', async (event) => {
    assertTrusted(event, getMainWindow);
    try {
      const data = await api.getTotals();
      const pending = sumTotals(queue.pending());
      return {
        ok: true,
        todaySeconds: data.todaySeconds + pending.todaySeconds,
        weekSeconds: data.weekSeconds + pending.weekSeconds,
      };
    } catch (err) {
      return publicError(err);
    }
  });

  ipcMain.handle('queue:append', async (event, payload) => {
    assertTrusted(event, getMainWindow);
    const entry = payload && payload.entry ? payload.entry : payload;
    try {
      const saved = queue.append(entry);
      onQueueChanged();
      let synced = false;
      try {
        const flushed = await queue.flush();
        synced = Array.isArray(flushed.accepted) && flushed.accepted.includes(saved.clientUuid);
      } catch (err) {
        console.error('Queue flush after append failed', { message: err && err.message });
      }
      return { ok: true, entry: saved, synced };
    } catch (err) {
      return publicError(err);
    }
  });

  ipcMain.handle('queue:incomplete', (event) => {
    assertTrusted(event, getMainWindow);
    return { ok: true, entries: queue.incomplete() };
  });

  ipcMain.handle('prefs:setLastTask', (event, payload) => {
    assertTrusted(event, getMainWindow);
    try {
      session.setLastTask(payload && payload.task);
      onQueueChanged();
      return { ok: true };
    } catch (err) {
      return publicError(err);
    }
  });
}

module.exports = { registerIpcHandlers, isTrustedSender };
