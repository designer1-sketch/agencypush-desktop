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

/**
 * Sum completed entries into today/week totals.
 * Incomplete rows (no endedAt) are ignored.
 *
 * @param {Array<{ startedAt?: string, endedAt?: string }>} entries
 * @param {{ seedTodaySeconds?: number, seedWeekSeconds?: number, now?: Date }} [options]
 */
function sumTotals(entries, options) {
  const opts = options || {};
  const now = opts.now || new Date();
  const today = startOfToday(now).getTime();
  const week = startOfWeek(now).getTime();
  let todaySeconds = opts.seedTodaySeconds || 0;
  let weekSeconds = opts.seedWeekSeconds || 0;
  const list = Array.isArray(entries) ? entries : [];

  for (const entry of list) {
    if (!entry || !entry.endedAt) {
      continue;
    }
    const ended = Date.parse(entry.endedAt);
    if (Number.isNaN(ended)) {
      continue;
    }
    const seconds = durationSeconds(entry);
    if (ended >= week) {
      weekSeconds += seconds;
    }
    if (ended >= today) {
      todaySeconds += seconds;
    }
  }

  return { todaySeconds, weekSeconds };
}

module.exports = { durationSeconds, startOfToday, startOfWeek, sumTotals };
