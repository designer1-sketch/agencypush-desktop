'use strict';

const { Tray, Menu, nativeImage } = require('electron');
const path = require('path');

function formatElapsed(startedAt) {
  const start = Date.parse(startedAt);
  if (Number.isNaN(start)) {
    return '00:00:00';
  }
  const seconds = Math.max(0, Math.floor((Date.now() - start) / 1000));
  const h = String(Math.floor(seconds / 3600)).padStart(2, '0');
  const m = String(Math.floor((seconds % 3600) / 60)).padStart(2, '0');
  const s = String(seconds % 60).padStart(2, '0');
  return h + ':' + m + ':' + s;
}

/**
 * @param {object} options
 * @param {{ incomplete: () => Array<{ startedAt: string }> }} options.queue
 * @param {() => { id: string, name: string, projectName: string } | null} options.getLastTask
 * @param {() => void} options.onOpen
 * @param {() => void} options.onToggleTimer
 * @param {() => string} [options.updateMenuLabel]
 * @param {() => void} options.onCheckUpdates
 * @param {() => void} options.onQuit
 */
function createAppTray(options) {
  const iconPath = path.join(__dirname, 'assets', 'trayTemplate.png');
  let image = nativeImage.createFromPath(iconPath);
  if (image.isEmpty()) {
    console.error('Tray icon missing or empty', { iconPath });
    image = nativeImage.createFromDataURL(
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAAGElEQVR4nO3BMQEAAADCoPVPbQwfoAAAAAAA4G8B8gABfbkVFgAAAABJRU5ErkJggg=='
    );
  }
  if (!image.isEmpty()) {
    image.setTemplateImage(true);
  }

  const tray = new Tray(image);

  function running() {
    const list = options.queue.incomplete();
    return list[0] || null;
  }

  function taskName() {
    const task = options.getLastTask();
    return task && task.name ? task.name : '';
  }

  function tooltip() {
    const current = running();
    if (!current) {
      return 'AgencyPush';
    }
    const name = taskName();
    const elapsed = formatElapsed(current.startedAt);
    return name ? 'AgencyPush — ' + elapsed + ' · ' + name : 'AgencyPush — ' + elapsed;
  }

  function rebuildMenu() {
    const current = running();
    const lastTask = options.getLastTask();
    const template = [
      { label: 'Open', click: () => options.onOpen() },
      { type: 'separator' },
      {
        label: current ? 'Stop timer' : 'Start timer',
        enabled: Boolean(current) || Boolean(lastTask),
        click: () => options.onToggleTimer(),
      },
      { type: 'separator' },
      {
        label: options.updateMenuLabel ? options.updateMenuLabel() : 'Check for Updates',
        click: () => options.onCheckUpdates(),
      },
      { type: 'separator' },
      { label: 'Quit', click: () => options.onQuit() },
    ];
    tray.setContextMenu(Menu.buildFromTemplate(template));
    tray.setToolTip(tooltip());
  }

  tray.on('click', () => {
    if (process.platform !== 'darwin') {
      options.onOpen();
    }
  });

  const tick = setInterval(() => {
    try {
      rebuildMenu();
    } catch (err) {
      console.error('Tray refresh failed', { message: err && err.message });
    }
  }, 1000);
  rebuildMenu();

  return {
    refresh: rebuildMenu,
    destroy() {
      clearInterval(tick);
      tray.destroy();
    },
  };
}

module.exports = { createAppTray, formatElapsed };
