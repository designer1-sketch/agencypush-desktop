'use strict';

const views = window.AgencyPushViews;
const api = window.agencyPush;
const projectCache = window.AgencyPushProjectCache.createProjectListCache();

/** @type {{ user: { id: string, name: string, email: string } } | null} */
let session = null;

/** @type {{ clientUuid: string, taskId: string, startedAtMs: number } | null} */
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

function showTaskList(options) {
  const forceRefresh = Boolean(options && options.refresh);
  show(views.taskList, {
    user: session && session.user,
    loadProjects: async () => {
      const result = await projectCache.load(async () => {
        return failIfNotOk(await api.getProjectsAndTasks(), 'Could not load tasks');
      }, { force: forceRefresh });
      return { projects: result.projects };
    },
    loadTotals: async () => {
      return failIfNotOk(await api.getTotals(), 'Could not load totals');
    },
    onRetry: () => {
      showTaskList({ refresh: true });
    },
    onPickTask: ({ project, task }) => {
      api.setLastTask({
        id: task.id,
        name: task.name,
        projectName: project.name,
      }).catch((err) => {
        console.error('Failed to remember last task', { err });
      });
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
      projectCache.clear();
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
      const startedAtMs = Date.now();
      const clientUuid = crypto.randomUUID();
      failIfNotOk(
        await api.enqueueTimeEntry({
          clientUuid,
          taskId: selectedTask.id,
          startedAt: new Date(startedAtMs).toISOString(),
          endedAt: null,
        }),
        'Could not start timer'
      );
      runningTimer = {
        clientUuid,
        taskId: selectedTask.id,
        startedAtMs,
      };
    },
    onStop: async () => {
      if (!runningTimer) {
        return;
      }
      const result = failIfNotOk(
        await api.enqueueTimeEntry({
          clientUuid: runningTimer.clientUuid,
          taskId: runningTimer.taskId,
          startedAt: new Date(runningTimer.startedAtMs).toISOString(),
          endedAt: new Date().toISOString(),
        }),
        'Could not save time entry'
      );
      runningTimer = null;
      if (!result.synced) {
        console.error('Time entry saved offline; flush will retry', {
          clientUuid: result.entry && result.entry.clientUuid,
        });
      }
    },
    onBack: () => {
      showTaskList();
    },
  });
}

(async function boot() {
  await showVersion();

  api.onTimerChanged((payload) => {
    try {
      if (!payload || !payload.running) {
        runningTimer = null;
        return;
      }
      runningTimer = {
        clientUuid: payload.running.clientUuid,
        taskId: payload.running.taskId,
        startedAtMs: payload.running.startedAtMs,
      };
      const task = payload.running.task;
      if (task) {
        showTimer(
          { name: task.projectName || '' },
          { id: task.id, name: task.name }
        );
      }
    } catch (err) {
      console.error('Failed to apply tray timer change', { err });
    }
  });

  try {
    const result = failIfNotOk(await api.getSession(), 'Could not read session');
    if (result.user) {
      session = { user: result.user };
      try {
        const incomplete = failIfNotOk(
          await api.incompleteEntries(),
          'Could not read running timer'
        );
        const row = incomplete.entries && incomplete.entries[0];
        if (row) {
          runningTimer = {
            clientUuid: row.clientUuid,
            taskId: row.taskId,
            startedAtMs: Date.parse(row.startedAt),
          };
        }
      } catch (err) {
        console.error('Failed to restore running timer', { err });
      }
      showTaskList();
      return;
    }
  } catch (err) {
    console.error('Session check failed', { err });
  }
  showLogin();
})();
