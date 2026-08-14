'use strict';

const { app, BrowserWindow } = require('electron');
const path = require('path');
const Store = require('electron-store');
const { registerIpcHandlers } = require('./ipc');
const { createApi } = require('../shared/api/adapter');
const { createQueue } = require('../shared/queue');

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
    focusMainWindow();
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

  app.whenReady().then(() => {
    registerIpcHandlers(() => mainWindow, { api, queue });
    queue.startLoop();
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
    queue.stopLoop();
  });
}
