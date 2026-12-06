'use strict';

const test = require('node:test');
const assert = require('node:assert');
const { spawnSync } = require('node:child_process');
const path = require('node:path');

const CLI = path.join(__dirname, '..', 'bin', 'cli.js');
const run = (args) => spawnSync(process.execPath, [CLI, ...args], { encoding: 'utf8', env: { ...process.env, NO_COLOR: '1' } });

test('example file: exits 1 and reports findings', () => {
  const r = run([path.join(__dirname, '..', 'examples', 'messages.json')]);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /오류 \d+ · 경고 \d+/);
});

test('--text clean string exits 0', () => {
  const r = run(['--text', '저장했어요']);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /문제 없음/);
});

test('--format json outputs an array', () => {
  const r = run(['--text', '안 되요', '--format', 'json']);
  const data = JSON.parse(r.stdout);
  assert.ok(Array.isArray(data));
  assert.strictEqual(data[0].rule, 'spelling');
});

test('--strict fails on warnings', () => {
  assert.strictEqual(run(['--text', '완료!!']).status, 0);
  assert.strictEqual(run(['--text', '완료!!', '--strict']).status, 1);
});
