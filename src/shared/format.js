'use strict';

/**
 * Format a duration as H:MM:SS (hours unpadded).
 * Examples: 0:00:00, 0:07:42, 11:20:00, 25:01:02
 *
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatDuration(totalSeconds) {
  const n = Number(totalSeconds);
  const seconds = Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = seconds % 60;
  return h + ':' + String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0');
}

/**
 * Per-task times for the list. Zero on both today and week → null (show nothing).
 *
 * @param {{ todaySeconds?: number, weekSeconds?: number } | null | undefined} row
 * @returns {{ today: string, week: string } | null}
 */
function formatTaskTimes(row) {
  const today = row && Number.isFinite(Number(row.todaySeconds)) ? Number(row.todaySeconds) : 0;
  const week = row && Number.isFinite(Number(row.weekSeconds)) ? Number(row.weekSeconds) : 0;
  if (today <= 0 && week <= 0) {
    return null;
  }
  return {
    today: formatDuration(today),
    week: formatDuration(week),
  };
}

/**
 * Display-only: add in-progress elapsed seconds to a stored per-task row.
 * Does not persist, does not re-bucket midnight or week boundaries, and
 * must not be used as input to summarizeTotals.
 *
 * @param {{ todaySeconds?: number, weekSeconds?: number } | null | undefined} row
 * @param {number} runningSeconds
 */
function overlayRunningTask(row, runningSeconds) {
  const extra = Number.isFinite(Number(runningSeconds)) ? Math.max(0, Number(runningSeconds)) : 0;
  const today = row && Number.isFinite(Number(row.todaySeconds)) ? Number(row.todaySeconds) : 0;
  const week = row && Number.isFinite(Number(row.weekSeconds)) ? Number(row.weekSeconds) : 0;
  return {
    todaySeconds: today + extra,
    weekSeconds: week + extra,
  };
}

/**
 * Personal (all-tasks) hours for the labeled "Your working hours" block.
 * Uses todaySeconds / weekSeconds / tasksThisWeek only — never byTask.
 *
 * @param {{ todaySeconds?: number, weekSeconds?: number, tasksThisWeek?: number } | null | undefined} totals
 * @returns {{ heading: string, today: string, week: string, tasksThisWeek: number }}
 */
function formatPersonalHours(totals) {
  const tasks = totals && Number.isFinite(Number(totals.tasksThisWeek))
    ? Math.max(0, Math.floor(Number(totals.tasksThisWeek)))
    : 0;
  return {
    heading: 'Your working hours',
    today: formatDuration(totals && totals.todaySeconds),
    week: formatDuration(totals && totals.weekSeconds),
    tasksThisWeek: tasks,
  };
}

/**
 * Timer "Time on this task" block. Missing byTask row → 0:00:00.
 * runningSeconds is the display-only live overlay (never persisted).
 *
 * @param {{ todaySeconds?: number, weekSeconds?: number } | null | undefined} row
 * @param {number} [runningSeconds]
 * @returns {{ heading: string, today: string, week: string }}
 */
function formatTaskHoursBlock(row, runningSeconds) {
  const overlaid = overlayRunningTask(row, runningSeconds);
  return {
    heading: 'Time on this task',
    today: formatDuration(overlaid.todaySeconds),
    week: formatDuration(overlaid.weekSeconds),
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    formatDuration,
    formatTaskTimes,
    overlayRunningTask,
    formatPersonalHours,
    formatTaskHoursBlock,
  };
}

if (typeof window !== 'undefined') {
  window.AgencyPushFormat = {
    formatDuration,
    formatTaskTimes,
    overlayRunningTask,
    formatPersonalHours,
    formatTaskHoursBlock,
  };
}
