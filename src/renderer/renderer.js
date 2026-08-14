'use strict';

(async function showVersion() {
  const el = document.getElementById('app-version');
  if (!el) {
    return;
  }

  try {
    const version = await window.agencyPush.getVersion();
    el.textContent = 'v' + version;
  } catch (err) {
    console.error('Failed to read app version via IPC', { err });
    el.textContent = 'v?';
  }
})();
