'use strict';

const config = require('../config');
const keytar = require('keytar');

const KEYTAR_SERVICE = 'com.agencypush.desktop';
const KEYTAR_ACCOUNT = 'auth-token';

class NotImplementedError extends Error {
  /**
   * @param {string} method
   */
  constructor(method) {
    super('HTTP API method not implemented: ' + method);
    this.name = 'NotImplementedError';
    this.method = method;
  }
}

async function authorizedHeaders() {
  const token = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
  const headers = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
  };
  if (token) {
    headers.Authorization = 'Bearer ' + token;
  }
  return headers;
}

async function login(_email, _password) {
  void config.apiBaseUrl;
  await authorizedHeaders();
  throw new NotImplementedError('login');
}

async function logout() {
  void config.apiBaseUrl;
  await authorizedHeaders();
  throw new NotImplementedError('logout');
}

async function getProjectsAndTasks() {
  void config.apiBaseUrl;
  await authorizedHeaders();
  throw new NotImplementedError('getProjectsAndTasks');
}

async function syncTimeEntries(_entries) {
  void config.apiBaseUrl;
  await authorizedHeaders();
  throw new NotImplementedError('syncTimeEntries');
}

async function getTotals() {
  void config.apiBaseUrl;
  await authorizedHeaders();
  throw new NotImplementedError('getTotals');
}

module.exports = {
  NotImplementedError,
  login,
  logout,
  getProjectsAndTasks,
  syncTimeEntries,
  getTotals,
};
