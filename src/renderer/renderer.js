'use strict';

const views = window.AgencyPushViews;
const api = window.agencyPush;

/** @type {{ user: { id: string, name: string, email: string } } | null} */
let session = null;

/** @type {{ taskId: string, startedAtMs: number } | null} */
let runningTimer = null;

/** @type {(() => void) | null} */
let cleanupView = null;

function $(id) {
  return document.getElementById(id);
}

function failIfNotOk(result, fallback) {
  if (!result || result.ok === false) {
    throw new Error((result && result.error) || fallback);
  }
  return result;
}

async function showVersion() {
  const el = $('app-version');
  if (!el) {
    return;
  }
  try {
    const version = await api.getVersion();
    el.textContent = 'v' + version;
  } catch (err) {
    console.error('Failed to read app version via IPC', { err });
    el.textContent = 'v?';
  }
}

function show(viewFn, props) {
  const root = $('view-root');
  if (cleanupView) {
    cleanupView();
    cleanupView = null;
  }
  const maybeCleanup = viewFn(root, props);
  if (typeof maybeCleanup === 'function') {
    cleanupView = maybeCleanup;
  }
}

function showLogin() {
  show(views.login, {
    onSubmit: async (email, password) => {
      const result = failIfNotOk(await api.login(email, password), 'Sign in failed');
      session = { user: result.user };
      showTaskList();
    },
  });
}

function showTaskList() {
  show(views.taskList, {
    user: session && session.user,
    loadProjects: async () => {
      return failIfNotOk(await api.getProjectsAndTasks(), 'Could not load tasks');
    },
    onPickTask: ({ project, task }) => {
      showTimer(project, task);
    },
    onLogout: async () => {
      try {
        failIfNotOk(await api.logout(), 'Sign out failed');
      } catch (err) {
        console.error('Logout failed', { err });
      }
      session = null;
      runningTimer = null;
      showLogin();
    },
  });
}

function showTimer(project, task) {
  show(views.timer, {
    project,
    task,
    getTimer: () => runningTimer,
    loadTotals: async () => {
      return failIfNotOk(await api.getTotals(), 'Could not load totals');
    },
    onStart: async (selectedTask) => {
      runningTimer = {
        taskId: selectedTask.id,
        startedAtMs: Date.now(),
      };
    },
    onStop: async () => {
      if (!runningTimer) {
        return;
      }
      const startedAt = new Date(runningTimer.startedAtMs).toISOString();
      const endedAt = new Date().toISOString();
      const entry = {
        clientUuid: crypto.randomUUID(),
        taskId: runningTimer.taskId,
        startedAt,
        endedAt,
      };
      failIfNotOk(await api.syncTimeEntries([entry]), 'Could not save time entry');
      runningTimer = null;
    },
    onBack: () => {
      showTaskList();
    },
  });
}

(async function boot() {
  await showVersion();
  try {
    const result = failIfNotOk(await api.getSession(), 'Could not read session');
    if (result.user) {
      session = { user: result.user };
      showTaskList();
      return;
    }
  } catch (err) {
    console.error('Session check failed', { err });
  }
  showLogin();
})();
