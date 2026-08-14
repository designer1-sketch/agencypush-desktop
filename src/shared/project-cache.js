'use strict';

/**
 * Session cache for the project/task list.
 * A successful fetch is reused until clear() or a forced reload.
 * Failed fetches do not overwrite a previous success.
 *
 * @returns {{
 *   peek: () => Array | null,
 *   clear: () => void,
 *   load: (fetchProjects: () => Promise<{ projects?: Array }>, options?: { force?: boolean }) => Promise<{ projects: Array, fromCache: boolean }>
 * }}
 */
function createProjectListCache() {
  let cached = null;

  return {
    peek() {
      return cached;
    },
    clear() {
      cached = null;
    },
    async load(fetchProjects, options) {
      const force = Boolean(options && options.force);
      if (!force && cached) {
        return { projects: cached, fromCache: true };
      }

      const result = await fetchProjects();
      const projects = result && Array.isArray(result.projects) ? result.projects : [];
      cached = projects;
      return { projects, fromCache: false };
    },
  };
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { createProjectListCache };
}

if (typeof window !== 'undefined') {
  window.AgencyPushProjectCache = { createProjectListCache };
}
