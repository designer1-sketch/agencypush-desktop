'use strict';

const { summarizeTotals, startOfToday, startOfWeek } = require('../totals');

const FAIL_RATE = 0.12;

const projects = [
  {
    id: 'proj-clientup',
    name: 'ClientUp Maintenance',
    tasks: [
      { id: 'task-excl1', code: 'EXCL1', name: 'EXCL1 - Website Maintenance' },
      { id: 'task-excl2', code: 'EXCL2', name: 'EXCL2 - Homepage Refresh' },
      { id: 'task-excl3', code: 'EXCL3', name: 'EXCL3 - Contact Form Fix' },
    ],
  },
  {
    id: 'proj-rlexpo',
    name: 'RL Expo',
    tasks: [
      { id: 'task-rle1', code: 'RLE1', name: 'RLE1 - Exhibitor Portal' },
      { id: 'task-rle2', code: 'RLE2', name: 'RLE2 - Email Template' },
    ],
  },
  {
    id: 'proj-pipewise',
    name: 'Pipewise Retainer',
    tasks: [
      { id: 'task-pw1', code: 'PW1', name: 'PW1 - Dashboard QA' },
      { id: 'task-pw2', code: 'PW2', name: 'PW2 - Client Onboarding' },
    ],
  },
];

function atHours(day, hours, minutes) {
  const d = new Date(day.getTime());
  d.setHours(hours, minutes || 0, 0, 0);
  return d;
}

function seedEntry(clientUuid, taskId, start, durationSeconds) {
  return {
    clientUuid,
    taskId,
    startedAt: start.toISOString(),
    endedAt: new Date(start.getTime() + durationSeconds * 1000).toISOString(),
  };
}

/**
 * Completed entries for the current mock user.
 * Headline totals stay 0:48:00 today and 11:20:00 this week (when `now`
 * is Tuesday–Sunday so Monday seed rows are not also "today").
 *
 * @param {Date} [now]
 */
function buildMockSeedEntries(now) {
  const at = now || new Date();
  const today = startOfToday(at);
  const week = startOfWeek(at);
  return [
    seedEntry('seed-excl1', 'task-excl1', atHours(today, 9, 0), 32 * 60),
    seedEntry('seed-excl2', 'task-excl2', atHours(today, 10, 0), 16 * 60),
    seedEntry('seed-rle1', 'task-rle1', atHours(week, 10, 0), 2 * 3600 + 32 * 60),
    seedEntry('seed-pw1', 'task-pw1', atHours(week, 13, 0), 8 * 3600),
  ];
}

/** @type {Array<{ clientUuid: string, taskId: string, startedAt: string, endedAt: string }>} */
const syncedEntries = buildMockSeedEntries(new Date());

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function latency() {
  return 220 + Math.floor(Math.random() * 420);
}

/**
 * @param {string} method
 */
async function maybeFail(method) {
  if (Math.random() < FAIL_RATE) {
    const err = new Error('Mock API simulated failure (' + method + ')');
    err.code = 'MOCK_TRANSIENT';
    throw err;
  }
}

function displayName(email) {
  const local = String(email).split('@')[0] || 'Staff';
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ') || 'Staff';
}

/**
 * @param {string} email
 * @param {string} password
 */
async function login(email, password) {
  await sleep(latency());
  await maybeFail('login');

  const trimmedEmail = String(email || '').trim();
  const trimmedPassword = String(password || '');
  if (!trimmedEmail.includes('@') || trimmedPassword.length < 6) {
    const err = new Error('Invalid email or password');
    err.code = 'AUTH_FAILED';
    throw err;
  }

  return {
    user: {
      id: 'user-mock-1',
      name: displayName(trimmedEmail),
      email: trimmedEmail,
    },
    token: 'mock-token-' + Date.now(),
  };
}

async function logout() {
  await sleep(120);
}

async function getProjectsAndTasks() {
  await sleep(latency());
  await maybeFail('getProjectsAndTasks');
  return {
    projects: projects.map((project) => ({
      id: project.id,
      name: project.name,
      tasks: project.tasks.map((task) => ({ ...task })),
    })),
  };
}

/**
 * @param {Array<{ clientUuid: string, taskId: string, startedAt: string, endedAt: string }>} entries
 */
async function syncTimeEntries(entries) {
  await sleep(latency());
  await maybeFail('syncTimeEntries');

  const list = Array.isArray(entries) ? entries : [];
  const accepted = [];
  for (const entry of list) {
    if (!entry || !entry.clientUuid || !entry.taskId || !entry.startedAt || !entry.endedAt) {
      continue;
    }
    syncedEntries.push({
      clientUuid: entry.clientUuid,
      taskId: entry.taskId,
      startedAt: entry.startedAt,
      endedAt: entry.endedAt,
    });
    accepted.push(entry.clientUuid);
  }
  return { accepted };
}

async function getTotals() {
  await sleep(latency());
  await maybeFail('getTotals');
  return summarizeTotals(syncedEntries);
}

module.exports = {
  login,
  logout,
  getProjectsAndTasks,
  syncTimeEntries,
  getTotals,
  buildMockSeedEntries,
};
