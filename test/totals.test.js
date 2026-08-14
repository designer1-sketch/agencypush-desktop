'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createQueue } = require('../src/shared/queue');
const { summarizeTotals, mergeTotals } = require('../src/shared/totals');
const { buildMockSeedEntries } = require('../src/shared/api/mock');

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

function entry(overrides) {
  return Object.assign(
    {
      clientUuid: 'uuid-1',
      taskId: 'task-excl1',
      startedAt: '2026-08-15T08:00:00.000Z',
      endedAt: '2026-08-15T08:00:42.000Z',
    },
    overrides
  );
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

  const before = summarizeTotals([], { now });
  const after = summarizeTotals(queue.pending(), { now });

  assert.equal(before.todaySeconds, 0);
  assert.equal(before.weekSeconds, 0);
  assert.equal(after.todaySeconds, 42);
  assert.equal(after.weekSeconds, 42);
  assert.equal(after.byTask['task-excl1'].todaySeconds, 42);
});

test('per-task breakdown splits across tasks and sums to personal totals', () => {
  const now = new Date(2026, 7, 15, 12, 0, 0);
  const totals = summarizeTotals(
    [
      entry({
        taskId: 'task-excl1',
        startedAt: new Date(2026, 7, 15, 9, 0, 0).toISOString(),
        endedAt: new Date(2026, 7, 15, 9, 10, 0).toISOString(),
      }),
      entry({
        clientUuid: 'uuid-2',
        taskId: 'task-excl2',
        startedAt: new Date(2026, 7, 15, 10, 0, 0).toISOString(),
        endedAt: new Date(2026, 7, 15, 10, 5, 0).toISOString(),
      }),
    ],
    { now }
  );

  assert.equal(totals.byTask['task-excl1'].todaySeconds, 10 * 60);
  assert.equal(totals.byTask['task-excl2'].todaySeconds, 5 * 60);
  assert.equal(totals.todaySeconds, 15 * 60);
  assert.equal(totals.weekSeconds, 15 * 60);
  assert.equal(totals.tasksThisWeek, 2);
});

test('last-week entry is excluded; today counts in both today and week', () => {
  const now = new Date(2026, 7, 15, 12, 0, 0);
  const totals = summarizeTotals(
    [
      entry({
        clientUuid: 'last-week',
        taskId: 'task-excl3',
        startedAt: new Date(2026, 7, 7, 10, 0, 0).toISOString(),
        endedAt: new Date(2026, 7, 7, 11, 0, 0).toISOString(),
      }),
      entry({
        clientUuid: 'today',
        taskId: 'task-excl1',
        startedAt: new Date(2026, 7, 15, 9, 0, 0).toISOString(),
        endedAt: new Date(2026, 7, 15, 9, 8, 0).toISOString(),
      }),
    ],
    { now }
  );

  assert.equal(totals.byTask['task-excl3'], undefined);
  assert.equal(totals.todaySeconds, 8 * 60);
  assert.equal(totals.weekSeconds, 8 * 60);
  assert.equal(totals.tasksThisWeek, 1);
});

test('entry spanning midnight counts in the startedAt bucket', () => {
  const now = new Date(2026, 7, 15, 12, 0, 0);
  const totals = summarizeTotals(
    [
      entry({
        startedAt: new Date(2026, 7, 14, 23, 30, 0).toISOString(),
        endedAt: new Date(2026, 7, 15, 0, 30, 0).toISOString(),
      }),
    ],
    { now }
  );

  assert.equal(totals.todaySeconds, 0);
  assert.equal(totals.weekSeconds, 60 * 60);
  assert.equal(totals.byTask['task-excl1'].todaySeconds, 0);
  assert.equal(totals.byTask['task-excl1'].weekSeconds, 60 * 60);
});

test('incomplete rows are ignored', () => {
  const now = new Date(2026, 7, 15, 12, 0, 0);
  const totals = summarizeTotals(
    [entry({ endedAt: null }), entry({ startedAt: null, endedAt: new Date().toISOString() })],
    { now }
  );
  assert.equal(totals.todaySeconds, 0);
  assert.equal(totals.tasksThisWeek, 0);
  assert.equal(Object.keys(totals.byTask).length, 0);
});

test('mock seed yields exactly four tasks this week including today tasks', () => {
  const now = new Date(2026, 7, 15, 12, 0, 0);
  const totals = summarizeTotals(buildMockSeedEntries(now), { now });

  assert.equal(totals.todaySeconds, 48 * 60);
  assert.equal(totals.weekSeconds, 11 * 3600 + 20 * 60);
  assert.equal(totals.tasksThisWeek, 4);
  assert.equal(totals.byTask['task-excl1'].todaySeconds, 32 * 60);
  assert.equal(totals.byTask['task-excl2'].todaySeconds, 16 * 60);
  assert.equal(totals.byTask['task-rle1'].weekSeconds, 2 * 3600 + 32 * 60);
  assert.equal(totals.byTask['task-pw1'].weekSeconds, 8 * 3600);
  assert.equal(totals.byTask['task-excl3'], undefined);
});

test('mergeTotals sums the same task and unions distinct tasks', () => {
  const left = {
    todaySeconds: 60,
    weekSeconds: 60,
    tasksThisWeek: 1,
    byTask: { 'task-excl1': { todaySeconds: 60, weekSeconds: 60 } },
  };
  const right = {
    todaySeconds: 30,
    weekSeconds: 90,
    tasksThisWeek: 2,
    byTask: {
      'task-excl1': { todaySeconds: 10, weekSeconds: 10 },
      'task-rle1': { todaySeconds: 20, weekSeconds: 80 },
    },
  };
  const merged = mergeTotals(left, right);
  assert.equal(merged.todaySeconds, 90);
  assert.equal(merged.weekSeconds, 150);
  assert.equal(merged.byTask['task-excl1'].todaySeconds, 70);
  assert.equal(merged.byTask['task-rle1'].weekSeconds, 80);
  assert.equal(merged.tasksThisWeek, 2);
});
