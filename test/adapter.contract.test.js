'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const mock = require('../src/shared/api/mock');
const http = require('../src/shared/api/http');

const METHODS = [
  ['login', 2],
  ['logout', 0],
  ['getProjectsAndTasks', 0],
  ['syncTimeEntries', 1],
  ['getTotals', 0],
];

test('mock adapter implements the same methods as http.js', () => {
  for (const [name, arity] of METHODS) {
    assert.equal(typeof mock[name], 'function', 'mock missing ' + name);
    assert.equal(typeof http[name], 'function', 'http missing ' + name);
    assert.equal(mock[name].length, arity, 'mock ' + name + ' arity');
    assert.equal(http[name].length, arity, 'http ' + name + ' arity');
    assert.equal(mock[name].length, http[name].length);
  }
});
