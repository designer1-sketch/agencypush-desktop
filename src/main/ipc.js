'use strict';

const { ipcMain, app } = require('electron');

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

/**
 * @param {() => Electron.BrowserWindow | null} getMainWindow
 */
function registerIpcHandlers(getMainWindow) {
  ipcMain.handle('app:getVersion', (event) => {
    if (!isTrustedSender(event, getMainWindow)) {
      throw new Error('untrusted IPC sender');
    }
    return app.getVersion();
  });
}

module.exports = { registerIpcHandlers, isTrustedSender };
