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

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { formatDuration };
}

if (typeof window !== 'undefined') {
  window.AgencyPushFormat = { formatDuration };
}
