'use strict';

const keytar = require('keytar');
const Store = require('electron-store');

const KEYTAR_SERVICE = 'com.agencypush.desktop';
const KEYTAR_ACCOUNT = 'auth-token';

const prefs = new Store({
  name: 'prefs',
  defaults: {
    lastUser: null,
  },
});

/**
 * @param {{ id: string, name: string, email: string }} user
 * @param {string} token
 */
async function saveSession(user, token) {
  await keytar.setPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT, token);
  prefs.set('lastUser', {
    id: user.id,
    name: user.name,
    email: user.email,
  });
}

async function clearSession() {
  try {
    await keytar.deletePassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
  } catch (err) {
    console.error('Failed to delete keychain token', { err });
    throw err;
  }
  prefs.delete('lastUser');
}

async function getSessionUser() {
  const token = await keytar.getPassword(KEYTAR_SERVICE, KEYTAR_ACCOUNT);
  if (!token) {
    return null;
  }
  const lastUser = prefs.get('lastUser');
  if (!lastUser || !lastUser.email) {
    return { id: 'user-unknown', name: 'Staff', email: '' };
  }
  return lastUser;
}

module.exports = {
  KEYTAR_SERVICE,
  KEYTAR_ACCOUNT,
  saveSession,
  clearSession,
  getSessionUser,
};
