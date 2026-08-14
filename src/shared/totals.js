'use strict';

/**
 * @param {{ startedAt?: string, endedAt?: string }} entry
 */
function durationSeconds(entry) {
  const start = Date.parse(entry.startedAt);
  const end = Date.parse(entry.endedAt);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) {
    return 0;
  }
  return Math.round((end - start) / 1000);
}

function startOfToday(now) {
  const d = new Date(now.getTime());
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOfWeek(now) {
  const d = startOfToday(now);
  const day = d.getDay();
  const mondayOffset = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + mondayOffset);
  return d;
}

function emptyRow() {
  return { todaySeconds: 0, weekSeconds: 0 };
}

function rowFor(byTask, taskId) {
  if (!byTask[taskId]) {
    byTask[taskId] = emptyRow();
  }
  return byTask[taskId];
}

function pruneEmptyTasks(byTask) {
  for (const taskId of Object.keys(byTask)) {
    const row = byTask[taskId];
    if (!row.todaySeconds && !row.weekSeconds) {
      delete byTask[taskId];
    }
  }
}

/**
 * Personal (current-user) totals plus per-task breakdown.
 *
 * Bucket by where the entry STARTED, not where it ended.
 * An entry that spans local midnight or the week boundary counts entirely
 * in the start bucket. The Laravel API must use the same rule.
 *
 * Week starts Monday 00:00 local time. Today starts at local midnight.
 * Incomplete rows (no endedAt) are ignored.
 *
 * @param {Array<{ taskId?: string, startedAt?: string, endedAt?: string }>} entries
 * @param {{ now?: Date }} [options]
 * @returns {{
 *   todaySeconds: number,
 *   weekSeconds: number,
 *   tasksThisWeek: number,
 *   byTask: Record<string, { todaySeconds: number, weekSeconds: number }>
 * }}
 */
function summarizeTotals(entries, options) {
  const opts = options || {};
  const now = opts.now || new Date();
  const today = startOfToday(now).getTime();
  const week = startOfWeek(now).getTime();
  let todaySeconds = 0;
  let weekSeconds = 0;
  const byTask = Object.create(null);
  const weekTaskIds = new Set();
  const list = Array.isArray(entries) ? entries : [];

  for (const entry of list) {
    if (!entry || !entry.endedAt || !entry.startedAt || !entry.taskId) {
      continue;
    }
    const started = Date.parse(entry.startedAt);
    if (Number.isNaN(started)) {
      continue;
    }
    const seconds = durationSeconds(entry);
    const taskId = String(entry.taskId);
    const inWeek = started >= week;
    const inToday = started >= today;

    if (inWeek) {
      weekSeconds += seconds;
      weekTaskIds.add(taskId);
      rowFor(byTask, taskId).weekSeconds += seconds;
    }
    if (inToday) {
      todaySeconds += seconds;
      rowFor(byTask, taskId).todaySeconds += seconds;
    }
  }

  pruneEmptyTasks(byTask);

  return {
    todaySeconds,
    weekSeconds,
    tasksThisWeek: weekTaskIds.size,
    byTask,
  };
}

/**
 * Add two summarizeTotals payloads. Same taskId is summed, not duplicated.
 * tasksThisWeek is the unique task count with weekSeconds > 0 after merge.
 *
 * @param {ReturnType<typeof summarizeTotals>} [left]
 * @param {ReturnType<typeof summarizeTotals>} [right]
 */
function mergeTotals(left, right) {
  const byTask = Object.create(null);
  let todaySeconds = 0;
  let weekSeconds = 0;

  function absorb(part) {
    if (!part) {
      return;
    }
    todaySeconds += Number(part.todaySeconds) || 0;
    weekSeconds += Number(part.weekSeconds) || 0;
    const rows = part.byTask || {};
    for (const taskId of Object.keys(rows)) {
      const row = rows[taskId] || emptyRow();
      const dest = rowFor(byTask, taskId);
      dest.todaySeconds += Number(row.todaySeconds) || 0;
      dest.weekSeconds += Number(row.weekSeconds) || 0;
    }
  }

  absorb(left);
  absorb(right);
  pruneEmptyTasks(byTask);

  let tasksThisWeek = 0;
  for (const taskId of Object.keys(byTask)) {
    if (byTask[taskId].weekSeconds > 0) {
      tasksThisWeek += 1;
    }
  }

  return { todaySeconds, weekSeconds, tasksThisWeek, byTask };
}

module.exports = {
  durationSeconds,
  startOfToday,
  startOfWeek,
  summarizeTotals,
  mergeTotals,
};
