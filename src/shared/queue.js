'use strict';

/**
 * Offline journal for time entries.
 * Complete events (startedAt + endedAt) are flushed to syncTimeEntries.
 * Incomplete events (endedAt null) stay local until stopped.
 * Idempotent on clientUuid: retries and duplicate appends do not duplicate rows.
 *
 * @param {object} options
 * @param {{ load: () => unknown, save: (entries: object[]) => void }} options.store
 * @param {(entries: object[]) => Promise<{ accepted: string[] }>} options.syncTimeEntries
 * @param {(ms: number) => Promise<void>} [options.sleep]
 * @param {number[]} [options.backoffMs]
 * @param {number} [options.idlePollMs]
 * @param {Pick<Console, 'error'>} [options.log]
 */
function createQueue(options) {
  if (!options || !options.store || typeof options.syncTimeEntries !== 'function') {
    throw new Error('createQueue requires store and syncTimeEntries');
  }

  const store = options.store;
  const syncTimeEntries = options.syncTimeEntries;
  const sleep = options.sleep || ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  const backoffMs = options.backoffMs || [1000, 2000, 4000, 8000, 16000, 30000];
  const idlePollMs = options.idlePollMs || 15000;
  const log = options.log || console;

  let failCount = 0;
  let inFlight = false;
  let stopped = true;
  let loop = null;
  let interruptWait = null;

  function loadEntries() {
    const entries = store.load();
    return Array.isArray(entries) ? entries.slice() : [];
  }

  function saveEntries(entries) {
    store.save(entries.slice());
  }

  function append(event) {
    if (!event || !event.clientUuid || !event.taskId || !event.startedAt) {
      throw new Error('queue.append requires clientUuid, taskId, and startedAt');
    }

    const incoming = {
      clientUuid: String(event.clientUuid),
      taskId: String(event.taskId),
      startedAt: String(event.startedAt),
      endedAt: event.endedAt ? String(event.endedAt) : null,
    };

    const entries = loadEntries();
    const index = entries.findIndex((item) => item.clientUuid === incoming.clientUuid);
    if (index === -1) {
      entries.push(incoming);
      saveEntries(entries);
      return incoming;
    }

    const prev = entries[index];
    const merged = {
      clientUuid: incoming.clientUuid,
      taskId: incoming.taskId || prev.taskId,
      startedAt: prev.startedAt || incoming.startedAt,
      endedAt: incoming.endedAt || prev.endedAt || null,
    };
    entries[index] = merged;
    saveEntries(entries);
    return merged;
  }

  function all() {
    return loadEntries();
  }

  function pending() {
    return loadEntries().filter((item) => Boolean(item.endedAt));
  }

  function incomplete() {
    return loadEntries().filter((item) => !item.endedAt);
  }

  function currentBackoff() {
    const index = Math.min(Math.max(failCount, 1), backoffMs.length) - 1;
    return backoffMs[index];
  }

  async function flush() {
    if (inFlight) {
      return { accepted: [], skipped: true };
    }

    const batch = pending();
    if (batch.length === 0) {
      failCount = 0;
      return { accepted: [] };
    }

    inFlight = true;
    try {
      const payload = batch.map((item) => ({
        clientUuid: item.clientUuid,
        taskId: item.taskId,
        startedAt: item.startedAt,
        endedAt: item.endedAt,
      }));
      const result = await syncTimeEntries(payload);
      const accepted = Array.isArray(result && result.accepted)
        ? result.accepted.map(String)
        : [];
      const acceptedSet = new Set(accepted);
      const remaining = loadEntries().filter((item) => {
        if (!item.endedAt) {
          return true;
        }
        return !acceptedSet.has(item.clientUuid);
      });
      saveEntries(remaining);
      failCount = 0;
      return { accepted };
    } catch (err) {
      failCount += 1;
      log.error('Queue flush failed', {
        failCount,
        pending: batch.length,
        message: err && err.message,
      });
      throw err;
    } finally {
      inFlight = false;
    }
  }

  function wait(ms) {
    return new Promise((resolve) => {
      interruptWait = resolve;
      Promise.resolve()
        .then(() => sleep(ms))
        .then(resolve)
        .catch((err) => {
          log.error('Queue sleep failed', { message: err && err.message });
          resolve();
        });
    }).finally(() => {
      interruptWait = null;
    });
  }

  async function runLoop() {
    while (!stopped) {
      try {
        await flush();
      } catch (err) {
        log.error('Queue flush loop tick failed', { message: err && err.message });
      }
      if (stopped) {
        break;
      }
      const delay = pending().length > 0 && failCount > 0 ? currentBackoff() : idlePollMs;
      await wait(delay);
    }
  }

  function startLoop() {
    if (!stopped) {
      return;
    }
    stopped = false;
    loop = runLoop();
  }

  async function stopLoop() {
    stopped = true;
    if (interruptWait) {
      interruptWait();
    }
    if (loop) {
      try {
        await loop;
      } catch (err) {
        log.error('Queue loop stop failed', { message: err && err.message });
      }
      loop = null;
    }
  }

  return {
    append,
    all,
    pending,
    incomplete,
    flush,
    startLoop,
    stopLoop,
    getFailCount: () => failCount,
    currentBackoff,
  };
}

module.exports = { createQueue };
