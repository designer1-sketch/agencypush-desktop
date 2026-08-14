'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createQueue } = require('../src/shared/queue');
const { sumTotals } = require('../src/shared/totals');

function memoryStore() {
  let entries = [];
  return {
    load() {
      return entries.slice();
    },
    save(next) {
      entries = next.slice();
    },
  };
}

test('start then stop is included in totals even when flush fails', async () => {
  const queue = createQueue({
    store: memoryStore(),
    log: { error() {} },
    syncTimeEntries: async () => {
      throw new Error('offline');
    },
  });

  const now = new Date();
  const ended = new Date(now.getTime() - 1000);
  const started = new Date(ended.getTime() - 42000);
  const startedAt = started.toISOString();
  const endedAt = ended.toISOString();

  queue.append({
    clientUuid: 'entry-1',
    taskId: 'task-excl1',
    startedAt,
    endedAt: null,
  });
  queue.append({
    clientUuid: 'entry-1',
    taskId: 'task-excl1',
    startedAt,
    endedAt,
  });

  await assert.rejects(() => queue.flush(), /offline/);
  assert.equal(queue.pending().length, 1);

  const before = sumTotals([], { seedTodaySeconds: 48 * 60, seedWeekSeconds: 0, now });
  const after = sumTotals(queue.pending(), {
    seedTodaySeconds: 48 * 60,
    seedWeekSeconds: 0,
    now,
  });

  assert.equal(before.todaySeconds, 48 * 60);
  assert.equal(after.todaySeconds, 48 * 60 + 42);
});
