'use strict';

/**
 * AgencyPush API adapter interface.
 *
 * login(email, password)
 *   => Promise<{ user: { id: string, name: string, email: string }, token: string }>
 *
 * logout()
 *   => Promise<void>
 *
 * getProjectsAndTasks()
 *   => Promise<{
 *        projects: Array<{
 *          id: string,
 *          name: string,
 *          tasks: Array<{ id: string, code: string, name: string }>
 *        }>
 *      }>
 *
 * syncTimeEntries(entries)
 *   entries: Array<{ clientUuid: string, taskId: string, startedAt: string, endedAt: string }>
 *   => Promise<{ accepted: string[] }>   // accepted clientUuids
 *
 * getTotals()
 *   => Promise<{
 *        todaySeconds: number,
 *        weekSeconds: number,
 *        tasksThisWeek: number,
 *        byTask: Record<string, { todaySeconds: number, weekSeconds: number }>
 *      }>
 *   Current user only. byTask omits tasks with 0/0.
 *
 * Mock is the default. HTTP is a stub until the Laravel API exists.
 *
 * @param {'mock' | 'http'} [kind]
 */
function createApi(kind) {
  if (kind === 'http') {
    return require('./http');
  }
  return require('./mock');
}

module.exports = { createApi };
