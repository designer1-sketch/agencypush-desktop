'use strict';

const { createQueue } = require('../src/shared/queue');
const fs = require('fs');
const os = require('os');
const path = require('path');
const test = require('node:test');
const assert = require('node:assert/strict');

function memoryStore(seed) {
  let entries = seed ? seed.slice() : [];
  return {
    load() {
      return entries.slice();
    },
    save(next) {
      entries = next.slice();
    },
  };
}

function fileStore(filePath) {
  return {
    load() {
      if (!fs.existsSync(filePath)) {
        return [];
      }
      return JSON.parse(fs.readFileSync(filePath, 'utf8'));
    },
    save(entries) {
      fs.writeFileSync(filePath, JSON.stringify(entries));
    },
  };
}

function entry(overrides) {
  return Object.assign(
    {
      clientUuid: 'uuid-1',
      taskId: 'task-excl1',
      startedAt: '2026-08-14T12:00:00.000Z',
      endedAt: '2026-08-14T12:15:00.000Z',
    },
    overrides
  );
}

test('append stores a complete event', () => {
  const queue = createQueue({
    store: memoryStore(),
    syncTimeEntries: async () => ({ accepted: [] }),
  });
  queue.append(entry());
  assert.equal(queue.pending().length, 1);
  assert.equal(queue.pending()[0].clientUuid, 'uuid-1');
});

test('append upserts by clientUuid (idempotent)', () => {
  const queue = createQueue({
    store: memoryStore(),
    syncTimeEntries: async () => ({ accepted: [] }),
  });
  queue.append(entry({ endedAt: null }));
  queue.append(entry({ endedAt: '2026-08-14T12:15:00.000Z' }));
  assert.equal(queue.all().length, 1);
  assert.equal(queue.pending().length, 1);
  assert.equal(queue.pending()[0].endedAt, '2026-08-14T12:15:00.000Z');
});

test('incomplete events are not flushed', async () => {
  let synced = 0;
  const queue = createQueue({
    store: memoryStore(),
    syncTimeEntries: async () => {
      synced += 1;
      return { accepted: [] };
    },
  });
  queue.append(entry({ endedAt: null }));
  const result = await queue.flush();
  assert.deepEqual(result.accepted, []);
  assert.equal(synced, 0);
  assert.equal(queue.incomplete().length, 1);
});

test('survives re-instantiation from the same store', () => {
  const filePath = path.join(os.tmpdir(), 'ap-queue-' + Date.now() + '.json');
  const first = createQueue({
    store: fileStore(filePath),
    syncTimeEntries: async () => ({ accepted: [] }),
  });
  first.append(entry());
  const second = createQueue({
    store: fileStore(filePath),
    syncTimeEntries: async () => ({ accepted: [] }),
  });
  assert.equal(second.pending().length, 1);
  assert.equal(second.pending()[0].taskId, 'task-excl1');
  fs.unlinkSync(filePath);
});

test('flush removes only accepted clientUuids', async () => {
  const queue = createQueue({
    store: memoryStore(),
    syncTimeEntries: async (entries) => ({
      accepted: [entries[0].clientUuid],
    }),
  });
  queue.append(entry({ clientUuid: 'a' }));
  queue.append(entry({ clientUuid: 'b' }));
  await queue.flush();
  assert.equal(queue.pending().length, 1);
  assert.equal(queue.pending()[0].clientUuid, 'b');
});

test('flush retry uses exponential backoff', async () => {
  const waits = [];
  let calls = 0;
  const queue = createQueue({
    store: memoryStore(),
    backoffMs: [10, 20, 40],
    idlePollMs: 1000,
    log: { error() {} },
    sleep: async (ms) => {
      waits.push(ms);
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
    syncTimeEntries: async (entries) => {
      calls += 1;
      if (calls < 3) {
        throw new Error('transient ' + calls);
      }
      return { accepted: entries.map((item) => item.clientUuid) };
    },
  });
  queue.append(entry());
  queue.startLoop();
  const deadline = Date.now() + 2000;
  while (queue.pending().length > 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  await queue.stopLoop();
  assert.equal(queue.pending().length, 0);
  assert.equal(calls, 3);
  assert.deepEqual(waits.slice(0, 2), [10, 20]);
});

test('no event loss when flush fails mid-batch', async () => {
  const queue = createQueue({
    store: memoryStore(),
    log: { error() {} },
    syncTimeEntries: async () => {
      throw new Error('network down');
    },
  });
  queue.append(entry({ clientUuid: 'a' }));
  queue.append(entry({ clientUuid: 'b' }));
  queue.append(entry({ clientUuid: 'c' }));
  await assert.rejects(() => queue.flush(), /network down/);
  assert.deepEqual(
    queue.pending().map((item) => item.clientUuid),
    ['a', 'b', 'c']
  );
});

test('second flush after success does not resend accepted ids', async () => {
  const sent = [];
  const queue = createQueue({
    store: memoryStore(),
    syncTimeEntries: async (entries) => {
      sent.push(entries.map((item) => item.clientUuid));
      return { accepted: entries.map((item) => item.clientUuid) };
    },
  });
  queue.append(entry({ clientUuid: 'same' }));
  await queue.flush();
  await queue.flush();
  assert.deepEqual(sent, [['same']]);
});
