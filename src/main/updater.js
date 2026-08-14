'use strict';

const { app } = require('electron');
const { autoUpdater } = require('electron-updater');
const log = require('electron-log');
const config = require('../shared/config');

const CHECK_DELAY_MS = 10 * 1000;
const CHECK_EVERY_MS = 4 * 60 * 60 * 1000;

log.transports.file.level = 'info';
log.transports.file.maxSize = 5 * 1024 * 1024;
log.transports.console.level = 'info';

/** @typedef {'idle' | 'checking' | 'upToDate' | 'downloading' | 'ready' | 'offline'} UpdaterState */

/**
 * @param {object} [options]
 * @param {(state: UpdaterState) => void} [options.onStateChange]
 */
function createUpdater(options) {
  const onStateChange = options && options.onStateChange ? options.onStateChange : () => {};

  /** @type {UpdaterState} */
  let state = 'idle';
  let startTimer = null;
  let intervalTimer = null;

  function setState(next) {
    state = next;
    try {
      onStateChange(state);
    } catch (err) {
      log.error('Updater onStateChange failed', err);
    }
  }

  function menuLabel() {
    if (state === 'checking') {
      return 'Checking for updates…';
    }
    if (state === 'downloading') {
      return 'Downloading update…';
    }
    if (state === 'ready') {
      return 'Ready — restart to update';
    }
    if (state === 'upToDate') {
      return 'Up to date';
    }
    if (state === 'offline') {
      return 'Offline — check again';
    }
    return 'Check for Updates';
  }

  autoUpdater.logger = log;
  autoUpdater.autoDownload = true;
  autoUpdater.autoInstallOnAppQuit = true;
  autoUpdater.allowPrerelease = false;
  autoUpdater.disableDifferentialDownload = true;

  try {
    autoUpdater.setFeedURL({
      provider: 'generic',
      url: config.updateFeedUrl,
    });
  } catch (err) {
    log.error('Failed to set update feed URL', { message: err && err.message, url: config.updateFeedUrl });
  }

  autoUpdater.on('checking-for-update', () => {
    log.info('Updater: checking-for-update');
    setState('checking');
  });

  autoUpdater.on('update-available', (info) => {
    log.info('Updater: update-available', { version: info && info.version });
    setState('downloading');
  });

  autoUpdater.on('update-not-available', (info) => {
    log.info('Updater: update-not-available', { version: info && info.version });
    setState('upToDate');
  });

  autoUpdater.on('download-progress', (progress) => {
    log.info('Updater: download-progress', {
      percent: progress && progress.percent,
      transferred: progress && progress.transferred,
      total: progress && progress.total,
    });
    setState('downloading');
  });

  autoUpdater.on('update-downloaded', (info) => {
    log.info('Updater: update-downloaded', { version: info && info.version });
    setState('ready');
  });

  autoUpdater.on('error', (err) => {
    log.error('Updater: error', { message: err && err.message });
    setState('offline');
  });

  async function checkForUpdates(manual) {
    if (!app.isPackaged) {
      log.info('Updater: skip check (app is not packaged)', { manual: Boolean(manual) });
      if (manual) {
        setState('upToDate');
      }
      return;
    }

    try {
      await autoUpdater.checkForUpdates();
    } catch (err) {
      log.error('Updater: checkForUpdates failed', { message: err && err.message, manual: Boolean(manual) });
      setState('offline');
    }
  }

  function start() {
    if (startTimer) {
      return;
    }
    startTimer = setTimeout(() => {
      checkForUpdates(false);
    }, CHECK_DELAY_MS);
    intervalTimer = setInterval(() => {
      checkForUpdates(false);
    }, CHECK_EVERY_MS);
    if (intervalTimer.unref) {
      intervalTimer.unref();
    }
  }

  function stop() {
    if (startTimer) {
      clearTimeout(startTimer);
      startTimer = null;
    }
    if (intervalTimer) {
      clearInterval(intervalTimer);
      intervalTimer = null;
    }
  }

  function onCheckUpdatesClick() {
    if (state === 'ready') {
      try {
        autoUpdater.quitAndInstall();
      } catch (err) {
        log.error('Updater: quitAndInstall failed', { message: err && err.message });
        setState('offline');
      }
      return;
    }
    if (state === 'checking' || state === 'downloading') {
      return;
    }
    checkForUpdates(true);
  }

  return {
    start,
    stop,
    checkForUpdates,
    onCheckUpdatesClick,
    getState: () => state,
    menuLabel,
  };
}

module.exports = { createUpdater };
