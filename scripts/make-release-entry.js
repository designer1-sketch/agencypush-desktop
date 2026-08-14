'use strict';

const fs = require('fs');
const path = require('path');
const readline = require('readline');

const root = path.join(__dirname, '..');
const distDir = path.join(root, 'dist');
const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const version = pkg.version;

function listDist() {
  if (!fs.existsSync(distDir)) {
    return [];
  }
  return fs.readdirSync(distDir).filter((name) => {
    const full = path.join(distDir, name);
    return fs.statSync(full).isFile();
  });
}

function pickMac(files) {
  const dmgs = files.filter((name) => name.endsWith('.dmg') && name.startsWith('AgencyPush-'));
  const arm = dmgs.find((name) => name.includes('-arm64.'));
  return arm || dmgs[0] || null;
}

function pickWin(files) {
  return (
    files.find((name) => name.startsWith('AgencyPush-Setup-') && name.endsWith('.exe')) || null
  );
}

function readChangelog() {
  const headings = ['Added', 'Fixed', 'Changed'];
  const keys = ['added', 'fixed', 'changed'];
  const sections = { added: [], fixed: [], changed: [] };
  let index = 0;

  process.stderr.write(headings[0] + ' (one per line, empty line to finish)\n');

  return new Promise((resolve) => {
    const rl = readline.createInterface({
      input: process.stdin,
      output: process.stderr,
      terminal: Boolean(process.stdin.isTTY),
    });

    const finish = () => {
      rl.removeAllListeners('line');
      rl.close();
      resolve(sections);
    };

    rl.on('line', (line) => {
      if (line.trim() === '') {
        index += 1;
        if (index >= keys.length) {
          finish();
          return;
        }
        process.stderr.write(headings[index] + ' (one per line, empty line to finish)\n');
        return;
      }
      sections[keys[index]].push(line.trim());
    });

    rl.on('close', () => {
      resolve(sections);
    });
  });
}

async function main() {
  const files = listDist();
  const macName = pickMac(files);
  const winName = pickWin(files);

  if (!macName && !winName) {
    console.error(
      'No AgencyPush artifacts in dist/. Build first (npm run build:mac and/or build:win).'
    );
    process.exit(1);
  }

  if (!macName) {
    console.error('WARN: no mac .dmg in dist/; mac.url will use the conventional arm64 name.');
  }
  if (!winName) {
    console.error('WARN: no Windows .exe in dist/; win.url will use the conventional Setup name.');
  }

  const now = new Date();
  const today =
    now.getFullYear() +
    '-' +
    String(now.getMonth() + 1).padStart(2, '0') +
    '-' +
    String(now.getDate()).padStart(2, '0');
  const changes = await readChangelog();

  const entry = {
    version,
    date: today,
    mac: { url: macName || 'AgencyPush-' + version + '-arm64.dmg' },
    win: { url: winName || 'AgencyPush-Setup-' + version + '.exe' },
    changes,
  };

  process.stdout.write(JSON.stringify(entry, null, 2) + '\n');
}

main().catch((err) => {
  console.error('release:entry failed', { message: err && err.message });
  process.exit(1);
});
