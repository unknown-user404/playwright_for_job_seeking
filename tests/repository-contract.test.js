const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');

// 求人データを誤ってコミットしないよう、.gitignoreに除外ルールがあることを確認します。
test('generated job results remain excluded from Git', () => {
  const gitignorePath = path.join(__dirname, '..', '.gitignore');
  const ignoreRules = fs.readFileSync(gitignorePath, 'utf8')
    .split(/\r?\n/)
    .map(rule => rule.trim());

  assert.ok(ignoreRules.includes('jobs.json'));
});
