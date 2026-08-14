'use strict';

const { app, BrowserWindow } = require('electron');
const path = require('path');
const { randomUUID } = require('crypto');
const Store = require('electron-store');
const { registerIpcHandlers } = require('./ipc');
const { createApi } = require('../shared/api/adapter');
const { createQueue } = require('../shared/queue');
const { createAppTray } = require('./tray');
const { createUpdater } = require('./updater');
const session = require('./session');

/** @type {Electron.BrowserWindow | null} */
let mainWindow = null;

function focusMainWindow() {
  if (!mainWindow) {
    return;
  }
  if (mainWindow.isMinimized()) {
    mainWindow.restore();
  }
  mainWindow.show();
  mainWindow.focus();
}

function showMainWindow() {
  if (!mainWindow) {
    createWindow();
    return;
  }
  focusMainWindow();
}

function broadcastTimerChanged(payload) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('timer:changed', payload);
  }
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 440,
    height: 740,
    minWidth: 380,
    minHeight: 560,
    title: 'AgencyPush Desktop',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      webSecurity: true,
      allowRunningInsecureContent: false,
    },
  });

  mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));

  mainWindow.once('ready-to-show', () => {
    if (mainWindow) {
      mainWindow.show();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

const gotTheLock = app.requestSingleInstanceLock();
if (!gotTheLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    showMainWindow();
  });

  const api = createApi(process.env.AGENCYPUSH_API === 'http' ? 'http' : 'mock');
  const queueStore = new Store({ name: 'time-entry-queue' });
  const queue = createQueue({
    store: {
      load() {
        const entries = queueStore.get('entries', []);
        return Array.isArray(entries) ? entries : [];
      },
      save(entries) {
        queueStore.set('entries', entries);
      },
    },
    syncTimeEntries: (entries) => api.syncTimeEntries(entries),
  });

  /** @type {{ refresh: () => void, destroy: () => void } | null} */
  let tray = null;

  const updater = createUpdater({
    onStateChange: () => {
      if (tray) {
        tray.refresh();
      }
    },
  });

  async function toggleTimerFromTray() {
    try {
      const user = await session.getSessionUser();
      if (!user) {
        showMainWindow();
        return;
      }

      const current = queue.incomplete()[0];
      if (current) {
        queue.append({
          clientUuid: current.clientUuid,
          taskId: current.taskId,
          startedAt: current.startedAt,
          endedAt: new Date().toISOString(),
        });
        queue.flush().catch((err) => {
          console.error('Tray stop flush failed', { message: err && err.message });
        });
        broadcastTimerChanged({ running: null });
        if (tray) {
          tray.refresh();
        }
        return;
      }

      const task = session.getLastTask();
      if (!task) {
        showMainWindow();
        return;
      }

      const saved = queue.append({
        clientUuid: randomUUID(),
        taskId: task.id,
        startedAt: new Date().toISOString(),
        endedAt: null,
      });
      broadcastTimerChanged({
        running: {
          clientUuid: saved.clientUuid,
          taskId: saved.taskId,
          startedAtMs: Date.parse(saved.startedAt),
          task,
        },
      });
      if (tray) {
        tray.refresh();
      }
    } catch (err) {
      console.error('Tray timer toggle failed', { message: err && err.message });
    }
  }

  app.whenReady().then(() => {
    tray = createAppTray({
      queue,
      getLastTask: () => session.getLastTask(),
      updateMenuLabel: () => updater.menuLabel(),
      onOpen: () => showMainWindow(),
      onToggleTimer: () => {
        toggleTimerFromTray();
      },
      onCheckUpdates: () => {
        updater.onCheckUpdatesClick();
      },
      onQuit: () => {
        app.quit();
      },
    });

    registerIpcHandlers(() => mainWindow, {
      api,
      queue,
      onQueueChanged: () => {
        if (tray) {
          tray.refresh();
        }
      },
    });
    queue.startLoop();
    updater.start();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      } else {
        focusMainWindow();
      }
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') {
      app.quit();
    }
  });

  app.on('before-quit', () => {
    updater.stop();
    queue.stopLoop();
    if (tray) {
      tray.destroy();
      tray = null;
    }
  });
}
