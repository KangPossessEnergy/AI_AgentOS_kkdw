/**
 * 飞书实况中的命令、路径搜索和可见补丁统计。
 * @author Codex
 * @date 2026-12-21
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';

import { readPatch } from '../src/pages/Activity/utils/patch';
import { filterRuns } from '../src/pages/Activity/utils/activity';
import { DEMO_RUN } from '../src/pages/Activity/components/demo-data';

test('统一补丁按原、新文件行号展示，文件头和标记行不计入增删', () => {
  const diff = [
    '--- a/src/main.ts',
    '+++ b/src/main.ts',
    '@@ -4,2 +4,3 @@',
    ' first',
    '-before',
    '+after',
    '+',
    '@@ -17 +18 @@',
    '--- old',
    '+++ new',
    '\\ No newline at end of file',
  ].join('\r\n');
  const patch = readPatch({ kind: 'update', path: 'src/main.ts', diff });
  assert.ok(patch);
  assert.equal(patch.added, 3);
  assert.equal(patch.removed, 2);
  assert.deepEqual(
    patch.lines.slice(3, 7).map((row) => [row.before, row.after]),
    [
      [4, 4],
      [5, undefined],
      [undefined, 5],
      [undefined, 6],
    ],
  );
  assert.equal(patch.lines[8].before, 17);
  assert.equal(patch.lines[9].after, 18);
});

test('无行号的补丁保留缩进与原文，不从文件位置推测行号或缺失内容', () => {
  const file = { kind: 'update' as const, path: 'README.md' };
  const diff = '@@\n # 示例\n+  <!-- 示例 -->\n+\n';
  const patch = readPatch({ ...file, diff, truncated: true });
  assert.ok(patch);
  assert.equal(patch.added, 2);
  assert.equal(patch.lines[2].text, '+  <!-- 示例 -->');
  assert.ok(patch.lines.every((row) => row.before == null && row.after == null));
  assert.equal(readPatch(file), undefined);
  assert.equal(readPatch({ ...file, diff, hidden: true }), undefined);
});

test('可搜索命令、旧路径、新路径和代码文本，隐藏的补丁不参与匹配', () => {
  const run = {
    ...DEMO_RUN,
    steps: [
      {
        at: DEMO_RUN.receivedAt,
        text: '修改文件',
        kind: 'tool_start' as const,
        command: 'pnpm test\ngit diff --check',
        files: [
          {
            path: 'docs/after.md',
            previousPath: 'docs/before.md',
            kind: 'move' as const,
            diff: '@@\n+<script>示例</script>',
          },
          { path: 'private.txt', kind: 'update' as const, diff: '+hidden-value', hidden: true },
        ],
      },
    ],
  };
  for (const query of ['GIT DIFF', 'before.md', 'after.md', '<script>示例']) {
    assert.equal(filterRuns([run], query, '').length, 1);
  }
  assert.equal(filterRuns([run], 'hidden-value', '').length, 0);
  assert.equal(filterRuns([run], 'pnpm test', 'failed').length, 0);
  assert.equal(filterRuns([DEMO_RUN], 'pnpm test', '').length, 0);
});
