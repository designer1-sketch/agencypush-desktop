'use strict';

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

/** @type {Array<{ clientUuid: string, taskId: string, startedAt: string, endedAt: string }>} */
const syncedEntries = [];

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

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek() {
  const d = startOfToday();
  const day = d.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + mondayOffset);
  return d;
}

function durationSeconds(entry) {
  const start = Date.parse(entry.startedAt);
  const end = Date.parse(entry.endedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return 0;
  }
  return Math.round((end - start) / 1000);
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

  const today = startOfToday().getTime();
  const week = startOfWeek().getTime();
  let todaySeconds = 48 * 60;
  let weekSeconds = 11 * 3600 + 20 * 60;

  for (const entry of syncedEntries) {
    const ended = Date.parse(entry.endedAt);
    if (Number.isNaN(ended)) {
      continue;
    }
    const seconds = durationSeconds(entry);
    if (ended >= week) {
      weekSeconds += seconds;
    }
    if (ended >= today) {
      todaySeconds += seconds;
    }
  }

  return { todaySeconds, weekSeconds };
}

module.exports = {
  login,
  logout,
  getProjectsAndTasks,
  syncTimeEntries,
  getTotals,
};
