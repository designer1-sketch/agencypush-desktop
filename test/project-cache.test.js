'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { createProjectListCache } = require('../src/shared/project-cache');

const sample = [{ id: 'proj-1', name: 'ClientUp', tasks: [] }];

test('first load fetches and caches projects', async () => {
  const cache = createProjectListCache();
  let fetches = 0;
  const result = await cache.load(async () => {
    fetches += 1;
    return { projects: sample };
  });
  assert.equal(fetches, 1);
  assert.equal(result.fromCache, false);
  assert.equal(result.projects, sample);
  assert.equal(cache.peek(), sample);
});

test('second load uses cache and does not fetch', async () => {
  const cache = createProjectListCache();
  let fetches = 0;
  const fetchProjects = async () => {
    fetches += 1;
    return { projects: sample };
  };
  await cache.load(fetchProjects);
  const result = await cache.load(fetchProjects);
  assert.equal(fetches, 1);
  assert.equal(result.fromCache, true);
  assert.deepEqual(result.projects, sample);
});

test('failed fetch does not populate cache so retry fetches again', async () => {
  const cache = createProjectListCache();
  let fetches = 0;
  await assert.rejects(
    () =>
      cache.load(async () => {
        fetches += 1;
        throw new Error('Mock API simulated failure');
      }),
    /simulated failure/
  );
  assert.equal(cache.peek(), null);

  const result = await cache.load(async () => {
    fetches += 1;
    return { projects: sample };
  });
  assert.equal(fetches, 2);
  assert.equal(result.fromCache, false);
});

test('force reload fetches even when cache is warm', async () => {
  const cache = createProjectListCache();
  const first = [{ id: 'a', name: 'A', tasks: [] }];
  const second = [{ id: 'b', name: 'B', tasks: [] }];
  await cache.load(async () => ({ projects: first }));
  const result = await cache.load(async () => ({ projects: second }), { force: true });
  assert.equal(result.fromCache, false);
  assert.equal(result.projects, second);
});

test('clear drops the cache', async () => {
  const cache = createProjectListCache();
  let fetches = 0;
  await cache.load(async () => {
    fetches += 1;
    return { projects: sample };
  });
  cache.clear();
  await cache.load(async () => {
    fetches += 1;
    return { projects: sample };
  });
  assert.equal(fetches, 2);
});
