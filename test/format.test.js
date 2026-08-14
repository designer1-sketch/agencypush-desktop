'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { formatDuration } = require('../src/shared/format');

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
