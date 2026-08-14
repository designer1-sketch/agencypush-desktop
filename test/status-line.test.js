'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createStatusLine } = require('../src/shared/status-line');

function fakeTimers() {
  const timers = [];
  let nextId = 1;
  return {
    timers,
    setTimeout(fn, ms) {
      const handle = { id: nextId, fn, ms, cancelled: false };
      nextId += 1;
      timers.push(handle);
      return handle;
    },
    clearTimeout(handle) {
      if (!handle) {
        return;
      }
      handle.cancelled = true;
      const index = timers.indexOf(handle);
      if (index >= 0) {
        timers.splice(index, 1);
      }
    },
    fire(handle) {
      if (!handle || handle.cancelled) {
        return;
      }
      const index = timers.indexOf(handle);
      if (index >= 0) {
        timers.splice(index, 1);
      }
      handle.fn();
    },
  };
}

test('Saving… persists until replaced and does not arm a clear timer', () => {
  const clock = fakeTimers();
  const line = createStatusLine({
    delayMs: 3000,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  });
  line.set('Saving…', false);
  assert.equal(line.get().text, 'Saving…');
  assert.equal(line.pending(), false);
  assert.equal(clock.timers.length, 0);
});

test('second Saved. is not cleared by the first save timeout', () => {
  const clock = fakeTimers();
  const line = createStatusLine({
    delayMs: 3000,
    setTimeout: clock.setTimeout,
    clearTimeout: clock.clearTimeout,
  });

  line.set('Saved.', false);
  const first = clock.timers[0];
  assert.ok(first);
  assert.equal(first.ms, 3000);

  line.set('Saving…', false);
  line.set('Saved.', false);
  assert.equal(first.cancelled, true);
  assert.equal(clock.timers.includes(first), false);
  assert.equal(line.get().text, 'Saved.');
  assert.equal(clock.timers.length, 1);
  assert.equal(clock.timers[0].ms, 3000);

  clock.fire(clock.timers[0]);
  assert.equal(line.get().text, '');
});
