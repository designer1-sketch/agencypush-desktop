'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatDuration, formatTaskTimes, overlayRunningTask, formatPersonalHours, formatTaskHoursBlock } = require('../src/shared/format');

test('formatDuration: 0 seconds', () => {
  assert.equal(formatDuration(0), '0:00:00');
});

test('formatDuration: under one minute', () => {
  assert.equal(formatDuration(7), '0:00:07');
  assert.equal(formatDuration(42), '0:00:42');
});

test('formatDuration: under one hour', () => {
  assert.equal(formatDuration(7 * 60 + 42), '0:07:42');
  assert.equal(formatDuration(48 * 60), '0:48:00');
  assert.equal(formatDuration(3599), '0:59:59');
});

test('formatDuration: over one hour', () => {
  assert.equal(formatDuration(3600), '1:00:00');
  assert.equal(formatDuration(11 * 3600 + 20 * 60), '11:20:00');
});

test('formatDuration: over 24 hours', () => {
  assert.equal(formatDuration(25 * 3600 + 60 + 2), '25:01:02');
});

test('formatDuration: clamps invalid values', () => {
  assert.equal(formatDuration(-12), '0:00:00');
  assert.equal(formatDuration(Number.NaN), '0:00:00');
});

test('formatTaskTimes: zero or missing shows nothing', () => {
  assert.equal(formatTaskTimes(null), null);
  assert.equal(formatTaskTimes({}), null);
  assert.equal(formatTaskTimes({ todaySeconds: 0, weekSeconds: 0 }), null);
});

test('formatTaskTimes: week-only still shows today as 0:00:00', () => {
  const times = formatTaskTimes({ todaySeconds: 0, weekSeconds: 2 * 3600 + 32 * 60 });
  assert.deepEqual(times, { today: '0:00:00', week: '2:32:00' });
});

test('formatTaskTimes: today and week', () => {
  const times = formatTaskTimes({ todaySeconds: 32 * 60, weekSeconds: 32 * 60 });
  assert.deepEqual(times, { today: '0:32:00', week: '0:32:00' });
});

test('overlayRunningTask adds elapsed to today and week', () => {
  const overlaid = overlayRunningTask({ todaySeconds: 32 * 60, weekSeconds: 32 * 60 }, 7);
  assert.equal(overlaid.todaySeconds, 32 * 60 + 7);
  assert.equal(overlaid.weekSeconds, 32 * 60 + 7);
});

test('overlayRunningTask treats missing row as zero and clamps extra', () => {
  assert.deepEqual(overlayRunningTask(null, 12), { todaySeconds: 12, weekSeconds: 12 });
  assert.deepEqual(overlayRunningTask({}, -5), { todaySeconds: 0, weekSeconds: 0 });
});

test('formatPersonalHours uses personal fields and ignores byTask', () => {
  const painted = formatPersonalHours({
    todaySeconds: 48 * 60,
    weekSeconds: 11 * 3600 + 20 * 60,
    tasksThisWeek: 4,
    byTask: { 'task-excl1': { todaySeconds: 32 * 60, weekSeconds: 32 * 60 } },
  });
  assert.equal(painted.heading, 'Your working hours');
  assert.equal(painted.today, '0:48:00');
  assert.equal(painted.week, '11:20:00');
  assert.equal(painted.tasksThisWeek, 4);
});

test('formatPersonalHours zeros missing totals', () => {
  const painted = formatPersonalHours(null);
  assert.equal(painted.today, '0:00:00');
  assert.equal(painted.week, '0:00:00');
  assert.equal(painted.tasksThisWeek, 0);
});

test('formatTaskHoursBlock shows 0:00:00 when byTask row is absent', () => {
  const painted = formatTaskHoursBlock(undefined, 0);
  assert.equal(painted.heading, 'Time on this task');
  assert.equal(painted.today, '0:00:00');
  assert.equal(painted.week, '0:00:00');
});

test('formatTaskHoursBlock overlays live elapsed on stored task time', () => {
  const painted = formatTaskHoursBlock({ todaySeconds: 32 * 60, weekSeconds: 32 * 60 }, 7);
  assert.equal(painted.today, '0:32:07');
  assert.equal(painted.week, '0:32:07');
});

test('task hours and personal hours can differ in one totals payload', () => {
  const totals = {
    todaySeconds: 48 * 60,
    weekSeconds: 11 * 3600 + 20 * 60,
    tasksThisWeek: 4,
    byTask: {
      'task-excl1': { todaySeconds: 32 * 60, weekSeconds: 32 * 60 },
    },
  };
  const task = formatTaskHoursBlock(totals.byTask['task-excl1']);
  const personal = formatPersonalHours(totals);
  assert.equal(task.heading, 'Time on this task');
  assert.equal(personal.heading, 'Your working hours');
  assert.equal(task.today, '0:32:00');
  assert.equal(personal.today, '0:48:00');
  assert.equal(personal.week, '11:20:00');
  assert.notEqual(task.today, personal.today);
  assert.notEqual(task.week, personal.week);
});

test('unworked task shows Time on this task Today 0:00:00 while personal hours stay nonzero', () => {
  const totals = {
    todaySeconds: 48 * 60,
    weekSeconds: 11 * 3600 + 20 * 60,
    tasksThisWeek: 4,
    byTask: {
      'task-excl1': { todaySeconds: 32 * 60, weekSeconds: 32 * 60 },
    },
  };
  const task = formatTaskHoursBlock(totals.byTask['task-excl3']);
  const personal = formatPersonalHours(totals);
  assert.equal(task.heading, 'Time on this task');
  assert.equal(task.today, '0:00:00');
  assert.equal(task.week, '0:00:00');
  assert.equal(personal.heading, 'Your working hours');
  assert.equal(personal.today, '0:48:00');
  assert.equal(personal.week, '11:20:00');
  assert.equal(personal.tasksThisWeek, 4);
});
