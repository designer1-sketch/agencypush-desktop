'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agencyPush', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
});
