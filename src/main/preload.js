'use strict';

const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('agencyPush', {
  getVersion: () => ipcRenderer.invoke('app:getVersion'),
  getSession: () => ipcRenderer.invoke('auth:session'),
  login: (email, password) => ipcRenderer.invoke('auth:login', { email, password }),
  logout: () => ipcRenderer.invoke('auth:logout'),
  getProjectsAndTasks: () => ipcRenderer.invoke('api:getProjectsAndTasks'),
  syncTimeEntries: (entries) => ipcRenderer.invoke('api:syncTimeEntries', { entries }),
  getTotals: () => ipcRenderer.invoke('api:getTotals'),
});
