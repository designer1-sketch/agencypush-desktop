'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agencyPush', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  getSession: () => ipcRenderer.invoke('auth:session'),
  login: (email, password) => ipcRenderer.invoke('auth:login', { email, password }),
  logout: () => ipcRenderer.invoke('auth:logout'),
  getProjectsAndTasks: () => ipcRenderer.invoke('api:getProjectsAndTasks'),
  getTotals: () => ipcRenderer.invoke('api:getTotals'),
  enqueueTimeEntry: (entry) => ipcRenderer.invoke('queue:append', { entry }),
  incompleteEntries: () => ipcRenderer.invoke('queue:incomplete'),
  setLastTask: (task) => ipcRenderer.invoke('prefs:setLastTask', { task }),
  onTimerChanged: (callback) => {
    const listener = (_event, payload) => {
      callback(payload);
    };
    ipcRenderer.on('timer:changed', listener);
  },
});
